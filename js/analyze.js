/* モデル解析：指摘ルール（lint）・障害影響の伝播・実環境との差分 */
(function () {
  const INFRA = ['client', 'external', 'cdn', 'actor', 'segment'];  // segment はファイル内の区画で、台数の概念がない
  const syncLinks = m => m.links.filter(l => l.sync);

  const japanese = (ja, _en) => ja;
  const textFor = opts => opts.text || japanese;
  const statusLabel = (s, t = japanese) => t(STATUS[s], STATUS_EN[s]);
  const STATUS_EN = { fact: 'Fact', claim: 'Claim', unknown: 'Unknown', drift: 'Discrepancy' };
  const RULES = [
    { id: 'SPOF', sev: 'high', title: '単一障害点', titleEn: 'Single point of failure',
      run: (m, t = japanese) => Object.entries(m.nodes)
        .filter(([, n]) => !INFRA.includes(n.kind) && !n.parallel && (n.replicas ?? 1) < 2)
        .map(([id, n]) => ({ nodes: [id], msg: n.replicas == null
          ? t(`${n.label} の台数が書かれていない（1 台とみなす。冗長化の方針を確認）`, `${n.label} has no replica count (assumed to be 1). Check the redundancy plan.`)
          : t(`${n.label} が ${n.replicas} 台構成（${(n.evidence || [])[0]?.ref?.split('#')[1] || (n.evidence || [])[0]?.at || '根拠なし'}）`, `${n.label}: ${n.replicas} instance(s) (${(n.evidence || [])[0]?.ref?.split('#')[1] || (n.evidence || [])[0]?.at || 'no evidence'})`) })) },

    { id: 'NO_TIMEOUT', sev: 'high', title: 'タイムアウト未定義', titleEn: 'Missing timeout',
      run: (m, t = japanese) => syncLinks(m).filter(l => l.timeoutMs == null)
        .map(l => ({ links: [l.id], nodes: [l.from, l.to], msg: t(`${m.nodes[l.from].label} → ${m.nodes[l.to].label} の同期呼び出しにタイムアウトがない`, `${m.nodes[l.from].label} → ${m.nodes[l.to].label}: synchronous call has no timeout.`) })) },

    { id: 'CYCLE', sev: 'high', title: '同期呼び出しの循環', titleEn: 'Synchronous call cycle',
      run: (m, t = japanese) => {
        const out = [], adj = {}, seen = new Set();
        syncLinks(m).forEach(l => (adj[l.from] = adj[l.from] || []).push(l));
        const dfs = (n, path) => {
          for (const l of adj[n] || []) {
            const i = path.findIndex(p => p.from === l.to);
            if (l.to === path[0]?.from || i >= 0) {
              const cyc = [...path.slice(Math.max(i, 0)), l], key = cyc.map(c => c.id).sort().join();
              if (!seen.has(key)) { seen.add(key); out.push({ links: cyc.map(c => c.id), nodes: cyc.map(c => c.from),
                msg: cyc.map(c => m.nodes[c.from].label).join(' → ') + ' → ' + m.nodes[cyc[0].from].label + t(' が循環（デッドロック・連鎖タイムアウトの危険）', ' forms a cycle (risk of deadlock or cascading timeouts).') }); }
            } else if (path.length < 12) dfs(l.to, [...path, l]);
          }
        };
        Object.keys(m.nodes).forEach(n => dfs(n, []));
        return out;
      } },

    { id: 'SYNC_CHAIN', sev: 'mid', title: '長い同期チェーン', titleEn: 'Long synchronous chain',
      run: (m, t = japanese) => {
        const adj = {}; syncLinks(m).forEach(l => (adj[l.from] = adj[l.from] || []).push(l));
        let best = [];
        const walk = (n, path, vis) => {
          if (path.length > best.length) best = path;
          for (const l of adj[n] || []) if (!vis.has(l.to)) walk(l.to, [...path, l], new Set([...vis, l.to]));
        };
        Object.entries(m.nodes).filter(([, n]) => n.tier !== 'edge' && !['external', 'actor'].includes(n.kind)).forEach(([id]) => walk(id, [], new Set([id])));
        return best.length >= 3 ? [{ links: best.map(l => l.id), nodes: [best[0].from, ...best.map(l => l.to)],
          msg: t(`同期呼び出しが ${best.length} 段連鎖：`, `Chain of ${best.length} synchronous calls: `) + [best[0].from, ...best.map(l => l.to)].map(id => m.nodes[id].label).join(' → ') + t('。末端の遅延・障害がすべて上流に波及する', '. Latency or failure at the end of the chain propagates upstream.') }] : [];
      } },

    { id: 'SHARED_DB', sev: 'mid', title: '共有データベース', titleEn: 'Shared database',
      run: (m, t = japanese) => Object.entries(m.nodes).filter(([, n]) => ['db', 'cache'].includes(n.kind)).flatMap(([id, n]) => {
        const ls = m.links.filter(l => l.to === id), users = [...new Set(ls.map(l => l.from))];
        return users.length > 1 ? [{ nodes: [id, ...users], links: ls.map(l => l.id),
          msg: t(`${n.label} に ${users.map(u => m.nodes[u].label).join('・')} が直接アクセス。スキーマ変更が独立にできない`, `${users.map(u => m.nodes[u].label).join(', ')} access ${n.label} directly. Schema changes cannot be made independently.`) }] : [];
      }) },

    { id: 'RETRY_STORM', sev: 'mid', title: 'タイムアウト / リトライの不整合', titleEn: 'Timeout / retry mismatch',
      run: (m, t = japanese) => syncLinks(m).filter(up => !m.links.some(b => b.from === up.to && b.to === up.from)) // コールバック往復は除外
        .flatMap(up => syncLinks(m).filter(dn => dn.from === up.to && up.timeoutMs && dn.timeoutMs)
        .filter(dn => dn.timeoutMs * (1 + (dn.retry || 0)) > up.timeoutMs)
        .map(dn => ({ links: [up.id, dn.id], nodes: [up.from, up.to, dn.to],
          msg: t(`${m.nodes[dn.from].label} → ${m.nodes[dn.to].label} は最大 ${dn.timeoutMs * (1 + (dn.retry || 0)) / 1000} 秒かかりうるが、上流は ${up.timeoutMs / 1000} 秒で打ち切る（無駄な処理・二重決済の危険）`, `${m.nodes[dn.from].label} → ${m.nodes[dn.to].label} can take up to ${dn.timeoutMs * (1 + (dn.retry || 0)) / 1000} s, but the upstream call times out after ${up.timeoutMs / 1000} s, risking wasted work or duplicate payments.`) }))) },
  ];

  /* ---- クラウド構成向け（AWS / Google Cloud / Azure / OCI / Cloudflare / オンプレミス） ---- */
  const prov = n => {
    const p = window.Catalog?.providerOf(n);
    return window.Catalog?.PROVIDERS[p] ? p : null;
  };
  RULES.push(
    { id: 'CROSS_CLOUD_SYNC', sev: 'mid', title: 'クラウドをまたぐ同期呼び出し', titleEn: 'Cross-cloud synchronous call',
      run: (m, t = japanese) => m.links.filter(l => l.sync).map(l => [l, prov(m.nodes[l.from]), prov(m.nodes[l.to])])
        .filter(([l, a, b]) => a && b && a !== b && !['k8s'].includes(a) && !['k8s'].includes(b) && m.nodes[l.from].kind !== 'actor')
        .map(([l, a, b]) => ({ links: [l.id], nodes: [l.from, l.to],
          msg: t(`${m.nodes[l.from].label}（${window.Catalog.PROVIDERS[a].label}）→ ${m.nodes[l.to].label}（${window.Catalog.PROVIDERS[b].label}）を同期で呼ぶ。回線・相手側の障害が直接波及し、遅延と転送料金もかかる`, `${m.nodes[l.from].label} (${window.Catalog.PROVIDERS[a].label}) → ${m.nodes[l.to].label} (${window.Catalog.PROVIDERS[b].label}): synchronous cross-cloud calls propagate network and remote failures and incur latency and transfer charges.`) })) },
    { id: 'SINGLE_AZ', sev: 'high', title: '単一 AZ 配置', titleEn: 'Single-AZ placement',
      run: (m, t = japanese) => Object.entries(m.nodes).filter(([, n]) => n.az && n.az.length < 2)
        .map(([id, n]) => ({ nodes: [id], msg: t(`${n.label} が AZ ${n.az.join(',')} のみに配置。AZ 障害で停止する`, `${n.label} is deployed only in AZ ${n.az.join(', ')}. An outage in that AZ takes it offline.`) })) },
    { id: 'PUBLIC_DATA', sev: 'high', title: 'データストアがパブリック', titleEn: 'Public data store',
      run: (m, t = japanese) => Object.entries(m.nodes).filter(([, n]) => n.subnet === 'public' && (['db', 'cache'].includes(n.kind) || window.Catalog?.lookup(n.svc)?.shape === 'cyl'))
        .map(([id, n]) => ({ nodes: [id], msg: t(`${n.label} がパブリックサブネットにある`, `${n.label} is in a public subnet.`) })) },
  );

  /* ---- CI/CD パイプライン向け（for: 'pipeline'） ---- */
  const sources = m => Object.keys(m.nodes).filter(id => !m.links.some(l => l.to === id && l.sync));
  const reach = (m, avoid) => {
    const seen = new Set(sources(m)), q = [...seen];
    while (q.length) { const n = q.shift(); for (const l of m.links) if (l.sync && l.from === n && !seen.has(l.to) && !avoid(l.to)) { seen.add(l.to); q.push(l.to); } }
    return seen;
  };
  const deploys = (m, env) => Object.entries(m.nodes).filter(([, n]) => n.stage === 'deploy' && (!env || n.tier === env)).map(([id]) => id);
  RULES.push(
    { id: 'NO_APPROVAL', for: 'pipeline', sev: 'high', title: '承認なしで本番に到達', titleEn: 'Production reachable without approval',
      run: (m, t = japanese) => { const r = reach(m, id => m.nodes[id].stage === 'approval');
        return deploys(m, 'prod').filter(id => r.has(id)).map(id => ({ nodes: [id], links: m.links.filter(l => l.to === id && m.nodes[l.from].stage !== 'approval').map(l => l.id),
          msg: t(`${m.nodes[id].label} に手動承認を経ずに到達できる経路がある`, `A path reaches ${m.nodes[id].label} without manual approval.`) })); } },
    { id: 'NO_TEST', for: 'pipeline', sev: 'high', title: 'テストを経ないデプロイ', titleEn: 'Deployment without tests',
      run: (m, t = japanese) => { const r = reach(m, id => m.nodes[id].stage === 'test');
        return deploys(m).filter(id => r.has(id)).map(id => ({ nodes: [id], msg: t(`${m.nodes[id].label} にテストを通らずに到達できる経路がある`, `A path reaches ${m.nodes[id].label} without passing through tests.`) })); } },
    { id: 'NO_ROLLBACK', for: 'pipeline', sev: 'mid', title: '自動ロールバックなし', titleEn: 'No automatic rollback',
      run: (m, t = japanese) => deploys(m, 'prod').filter(id => !m.links.some(l => l.to === id && l.kind === 'rollback' && m.nodes[l.from].kind !== 'actor'))
        .map(id => { const man = m.links.find(l => l.to === id && l.kind === 'rollback');
          return { nodes: [id, ...(man ? [man.from] : [])], links: man ? [man.id] : [],
            msg: man ? t(`${m.nodes[id].label} のロールバックは ${m.nodes[man.from].label} の手作業のみ。夜間・休日の検知から復旧までが人に依存する`, `Only ${m.nodes[man.from].label} can manually roll back ${m.nodes[id].label}. Detection and recovery after hours depend on a person.`) : t(`${m.nodes[id].label} に監視アラームからのロールバック経路がない`, `${m.nodes[id].label} has no rollback path from a monitoring alarm.`) }; }) },
    { id: 'SOD', for: 'any', sev: 'high', title: '職務分掌の欠如', titleEn: 'Missing separation of duties',
      run: (m, t = japanese) => Object.entries(m.nodes).filter(([, n]) => n.kind === 'actor').flatMap(([id, n]) => {
        const tgt = m.links.filter(l => l.from === id).map(l => m.nodes[l.to].stage), team = n.team;
        const self = tgt.includes('source') && tgt.includes('approval');
        const sameTeam = team && tgt.includes('approval') && Object.entries(m.nodes).some(([j, o]) => j !== id && o.kind === 'actor' && o.team === team && m.links.some(l => l.from === j && m.nodes[l.to].stage === 'source'));
        return self || sameTeam ? [{ nodes: [id], msg: t(`${n.label} が${self ? '自分のコード' : '同じチーム（' + team + '）のコード'}を本番リリース承認できる`, `${n.label} can approve a production release of ${self ? 'their own code' : 'their team’s code (' + team + ')' }.`) }] : [];
      }) },
    { id: 'SINGLE_PERSON', for: 'any', sev: 'mid', title: '属人化', titleEn: 'Single-person dependency',
      run: (m, t = japanese) => Object.entries(m.nodes).filter(([, n]) => n.kind === 'actor' && n.role !== 'user' && (n.headcount ?? 1) < 2)
        .map(([id, n]) => ({ nodes: [id], msg: t(`${n.label} の担当が ${n.headcount ?? 1} 名。不在時に${m.links.filter(l => l.from === id).map(l => m.nodes[l.to].label).join('・')}への作業が誰もできなくなる`, `${n.label} has ${n.headcount ?? 1} person(s) assigned. If absent, no one can handle work for ${m.links.filter(l => l.from === id).map(l => m.nodes[l.to].label).join(', ') || 'their responsibilities'}.`) })) },
    { id: 'SLOW_PIPELINE', for: 'pipeline', sev: 'mid', title: 'リードタイムが長い', titleEn: 'Long lead time',
      run: (m, t = japanese) => {
        const memo = {}, best = id => memo[id] ?? (memo[id] = (m.nodes[id].metrics?.duration || 0) + Math.max(0, ...m.links.filter(l => l.sync && l.from === id).map(l => best(l.to))));
        const total = Math.max(...sources(m).map(best)), limit = m.leadTimeLimit || 30;
        return total > limit ? [{ nodes: Object.entries(m.nodes).filter(([, n]) => (n.metrics?.duration || 0) >= 10).map(([id]) => id),
          msg: t(`push から本番まで最長 ${total} 分（目標 ${limit} 分）。10 分以上のステージがボトルネック`, `Up to ${total} minutes from push to production (target: ${limit}). Stages lasting 10 minutes or more are bottlenecks.`) }] : [];
      } },
  );

  /* モデルの種類に当てはまるルール（opts.disabled で個別に無効化できる） */
  const rulesFor = (m, opts = {}) => RULES.filter(r => (r.for === 'any' || (r.for || 'system') === (m.type || 'system')) && !(opts.disabled || []).includes(r.id));
  function lint(m, opts = {}) {
    return rulesFor(m, opts).flatMap(r => r.run(m, textFor(opts)).map(x => ({ rule: r.id, title: textFor(opts)(r.title, r.titleEn), sev: r.sev, nodes: [], links: [], ...x })));
  }

  /* 障害伝播：同期で依存しているノードは影響を受ける（非同期は滞留のみ） */
  function impact(m, down) {
    if (m.type === 'pipeline') { // パイプラインは下流へ伝播（実行されない）
      // join: 'all'（既定：前段が1つでも失敗したら実行されない）/ 'any'（別経路が生きていれば実行される）
      const skip = new Set(), bad = id => down.includes(id) || skip.has(id);
      let changed = true;
      while (changed) {
        changed = false;
        for (const id of Object.keys(m.nodes)) {
          if (bad(id)) continue;
          const pre = m.links.filter(l => l.sync && l.to === id).map(l => l.from);
          if (pre.length && (m.nodes[id].join === 'any' ? pre.every(bad) : pre.some(bad))) { skip.add(id); changed = true; }
        }
      }
      const broken = (m.scenarios || []).filter(s => s.steps.some(st => st.links.some(id => { const l = m.links.find(x => x.id === id); return l && bad(l.from); })));
      return { impacted: [...skip], delayed: [], brokenScenarios: broken };
    }
    const hit = new Set(down), delayed = new Set();
    let changed = true;
    while (changed) {
      changed = false;
      for (const l of m.links) {
        if (!hit.has(l.to)) continue;
        if (l.sync && !hit.has(l.from)) { hit.add(l.from); changed = true; }
        if (!l.sync) delayed.add(l.from);
      }
    }
    m.links.filter(l => !l.sync && hit.has(l.from)).forEach(l => delayed.add(l.to));
    down.forEach(d => hit.delete(d));
    const brokenScenarios = (m.scenarios || []).filter(s => s.steps.some(st => st.links.some(id => {
      const l = m.links.find(x => x.id === id); return l && l.sync && (down.includes(l.to) || down.includes(l.from));
    })));
    return { impacted: [...hit], delayed: [...delayed].filter(x => !down.includes(x) && !hit.has(x)), brokenScenarios };
  }

  /* 設計（MODEL）と実環境（ACTUAL）の差分 */
  /* 設計の部品 → 実環境の部品の対応。同じ ID、または根拠に書いた IaC の参照（aws_ecs_service.api / deployment/cart など）で引く */
  function matchActual(m, a) {
    const match = {};
    for (const [id, n] of Object.entries(m.nodes)) {
      if (a.nodes[id]) { match[id] = id; continue; }
      const ref = (n.evidence || []).filter(e => e.type === 'iac' || e.type === 'actual').map(e => e.ref).find(r => a.nodes[r]);
      if (ref) match[id] = ref;
    }
    return match;
  }

  /* 設計（MODEL）と実環境（ACTUAL）の差分。actual.links がないときは接続を比べない */
  function diff(m, a, t = japanese) {
    if (!a) return { nodes: {}, links: {}, extraNodes: {}, extraLinks: [], items: [], match: {} };
    const nodes = {}, links = {}, items = [], extraNodes = {}, extraLinks = [];
    const match = matchActual(m, a), back = Object.fromEntries(Object.entries(match).map(([k, v]) => [v, k]));
    const toModel = k => back[k] || k;
    const actor = id => m.nodes[id]?.kind === 'actor';
    for (const [id, n] of Object.entries(m.nodes)) {
      if (n.kind === 'actor' || n.kind === 'external') continue;
      const x = a.nodes[match[id]];
      if (!x) { nodes[id] = 'missing'; items.push({ kind: 'missing', nodes: [id], msg: t(`${n.label} が実環境に存在しない`, `${n.label} is missing from the actual environment.`) }); }
      else if (n.replicas != null && x.replicas != null && x.replicas !== n.replicas) {
        nodes[id] = 'replicas'; items.push({ kind: 'replicas', nodes: [id], msg: t(`${n.label}：設計 ${n.replicas} 台 → 実環境 ${x.replicas} 台`, `${n.label}: ${n.replicas} in the design → ${x.replicas} in the actual environment`) });
      }
    }
    // 設計にない実環境の部品は、所属フロアの右側に並べて表示する
    const lastTier = (m.tiers.filter(t => !t.origin).at(-1) || m.tiers.at(-1)).id;
    const slot = {};
    for (const [key, x] of Object.entries(a.nodes)) if (!back[key]) {
      const tier = m.tiers.some(t => t.id === x.tier) ? x.tier : lastTier;
      const layoutTier = m.tiers.find(z => z.id === tier), i = slot[tier] = (slot[tier] ?? -1) + 1;
      const w = (layoutTier.size || [10, 4])[0];
      extraNodes[key] = { ...x, label: x.label || key, tier, x: x.x ?? w + 1 + Math.floor(i / 3) * 2.2, y: x.y ?? (i % 3) * 1.6 };
      items.push({ kind: 'extra', nodes: [key], msg: t(`${x.label || key} が設計書にない（実環境のみ）`, `${x.label || key} is present only in the actual environment, not the design.`) });
    }
    if (a.links) {
      const al = a.links.map(l => Array.isArray(l) ? l : [l.from, l.to]).map(([f, t]) => [toModel(f), toModel(t)]);
      for (const l of m.links) if (!actor(l.from) && !actor(l.to) && m.nodes[l.to]?.kind !== 'external' && !al.some(([f, t]) => f === l.from && t === l.to)) {
        links[l.id] = 'missing';
        if (!nodes[l.from] && !nodes[l.to]) items.push({ kind: 'missing', links: [l.id], msg: t(`${m.nodes[l.from].label} → ${m.nodes[l.to].label} の接続が実環境にない`, `${m.nodes[l.from].label} → ${m.nodes[l.to].label} is missing from the actual environment.`) });
      }
      al.filter(([f, t]) => !m.links.some(l => l.from === f && l.to === t)).forEach(([f, dest]) => {
        const id = `x_${f}_${dest}`; extraLinks.push({ id, from: f, to: dest, sync: true });
        const lab = k => (m.nodes[k] || extraNodes[k] || {}).label || k;
        items.push({ kind: 'extra', links: [id], msg: t(`${lab(f)} → ${lab(dest)} の接続が設計書にない`, `${lab(f)} → ${lab(dest)} is not in the design.`) });
      });
    }
    return { nodes, links, extraNodes, extraLinks, items, match };
  }

  /* ================= 根拠・確度（Reverse Spec Flow の考え方） =================
   * fact    : IaC / コード / 実環境で裏が取れた
   * claim   : 設計書などに書いてあるが未検証（出所の分かる主張）
   * unknown : 根拠がない
   * drift   : 根拠どうしが食い違う（設計 ≠ 実装・実環境）
   */
  const STATUS = { fact: '事実', claim: '主張', unknown: '不明', drift: 'ずれ' };

  /* Markdown の番号付き見出し → 節 ID（§3.2）。子を持つ親見出しは分母から除く */
  function parseSections(md) {
    const s = [...md.matchAll(/^#{2,4}\s+(\d+(?:\.\d+)*)\.?\s+(.+)$/gm)].map(x => ({ id: '§' + x[1], title: x[2].replace(/\s+<!-- ddd-anchor:[^\s<>]+ -->$/, '').trim() }));
    return s.filter(a => !s.some(b => b.id.startsWith(a.id + '.')));
  }

  function classify(m, a, t = japanese) {
    const d = diff(m, a, t), out = { nodes: {}, links: {}, reqs: {}, drifts: [] };
    const fromEv = (el, label) => {
      if (el.status) return { status: el.status, why: t('明示', 'Explicit') };
      const ev = el.evidence || [];
      for (const e of ev) if (e.says) for (const [k, v] of Object.entries(e.says)) if (el[k] != null && el[k] !== v) {
        out.drifts.push({ label, msg: t(`${label}：設計 ${k}=${el[k]} ／ ${e.type === 'iac' ? 'IaC' : 'コード'}（${e.at || e.ref}）${k}=${v}`, `${label}: design ${k}=${el[k]} / ${e.type === 'iac' ? 'IaC' : 'code'} (${e.at || e.ref}) ${k}=${v}`) });
        return { status: 'drift', why: t(`${k} が一致しない`, `${k} differs`) };
      }
      if (ev.some(e => e.type === 'iac' || e.type === 'code' || e.type === 'actual')) return { status: 'fact', why: t('実装で確認', 'Verified in the implementation') };
      if (ev.some(e => e.type === 'doc')) return { status: 'claim', why: t('設計書の記述のみ', 'Design document only') };
      return { status: 'unknown', why: t('根拠なし', 'No evidence') };
    };
    for (const [id, n] of Object.entries(m.nodes)) {
      let r = fromEv(n, n.label);
      if (a && n.kind !== 'actor' && r.status !== 'drift') {
        if (d.nodes[id]) { r = { status: 'drift', why: d.nodes[id] === 'missing' ? t('実環境に存在しない', 'Missing from the actual environment') : t('台数が一致しない', 'Replica count differs') }; out.drifts.push({ label: n.label, msg: d.items.find(i => i.nodes?.includes(id))?.msg }); }
        else if (d.match[id]) r = { status: 'fact', why: t('実環境で確認', 'Verified in the actual environment') };
      }
      out.nodes[id] = r;
    }
    for (const l of m.links) {
      const lab = `${m.nodes[l.from].label} → ${m.nodes[l.to].label}`;
      let r = fromEv(l, lab);
      if (a && r.status !== 'drift' && ![l.from, l.to].some(x => m.nodes[x].kind === 'actor')) {
        if (d.links[l.id]) r = { status: 'drift', why: t('実環境に接続がない', 'Connection missing from the actual environment') };
        else if (out.nodes[l.from].status === 'fact' && out.nodes[l.to].status === 'fact') r = { status: 'fact', why: t('実環境で確認', 'Verified in the actual environment') };
      }
      out.links[l.id] = r;
    }
    for (const x of d.items.filter(i => i.kind === 'extra')) out.drifts.push({ label: t('実環境のみ', 'Actual environment only'), msg: x.msg });
    for (const x of d.items.filter(i => i.kind === 'missing' && i.links)) out.drifts.push({ label: t('設計のみ', 'Design only'), msg: x.msg });
    for (const u of a?.unresolved || []) out.drifts.push({ label: u.from, msg: t(`${u.from} の ${u.env}=${u.value} の接続先が実環境にない（${u.reason}）`, `The target for ${u.from} (${u.env}=${u.value}) is missing from the actual environment (${u.reason}).`) });
    for (const q of m.requirements || []) out.reqs[q.id] = fromEv(q, q.title);
    return out;
  }

  /* 根拠の参照先 → 正規化したキー（ファイル#節 / IaC リソース / ファイル） */
  const refKey = e => e.ref;
  function evidenceOwners(m, t = japanese) {
    const own = [];
    const push = (id, kind, label, ev) => (ev || []).forEach(e => own.push({ id, kind, label, e }));
    push('model', 'model', m.name, m.evidence);
    Object.entries(m.nodes).forEach(([id, n]) => push(id, 'node', n.label, n.evidence));
    m.links.forEach(l => push(l.id, 'link', `${m.nodes[l.from].label} → ${m.nodes[l.to].label}`, l.evidence));
    (m.scenarios || []).forEach(s => push(s.id, 'scenario', s.label, s.evidence));
    (m.requirements || []).forEach(q => push(q.id, 'req', q.title, q.evidence));
    (m.implementations || []).forEach(i => Object.entries(i.nodes || {}).forEach(([id, n]) => push(id, 'impl', t(`実装例 ${i.label}：${n.label}`, `Implementation example ${i.label}: ${n.label}`), n.evidence)));
    return own;
  }

  /* 網羅：設計書の節 + IaC 在庫 + 実環境の部品 を分母にする */
  function coverage(m, a, docs, t = japanese) {
    const own = evidenceOwners(m, t), refs = new Set(own.map(o => refKey(o.e))), items = [];
    for (const src of m.sources || []) for (const s of docs[src] || []) items.push({ kind: 'doc', ref: `${src}#${s.id}`, label: `${s.id} ${s.title}`, ok: refs.has(`${src}#${s.id}`) });
    // 在庫：モデルに書いたもの + 取り込んだ実環境スナップショットの在庫（重複は除く）
    const inv = [...(m.inventory || []), ...(a?.inventory || [])].filter((x, i, arr) => arr.findIndex(y => y.ref === x.ref) === i);
    for (const x of inv) items.push({ kind: x.type || 'iac', ref: x.ref, label: x.ref, ok: refs.has(x.ref) });
    if (a) {
      const matched = new Set(Object.values(matchActual(m, a)));
      for (const [id, x] of Object.entries(a.nodes)) if (!inv.some(y => y.ref === id)) items.push({ kind: 'actual', ref: `actual:${id}`, label: x.label || id, ok: matched.has(id) });
    }
    const broken = own.filter(o => o.e.type === 'doc').filter(o => { const [f, s] = o.e.ref.split('#'); return docs[f] && s && !docs[f].some(x => x.id === s); })
      .map(o => ({ id: o.id, label: o.label, ref: o.e.ref }));
    return { items, total: items.length, covered: items.filter(i => i.ok).length, missing: items.filter(i => !i.ok), broken };
  }

  /* 実装例（implementations）の点検：公式資料があり、すべての機能に担い手がいて、参照先が存在する */
  function implementationProblems(m, t = japanese) {
    const bad = [], linkIds = new Set((m.links || []).map(l => l.id));
    for (const impl of m.implementations) {
      const tag = t(`実装例 ${impl.id}`, `Implementation example ${impl.id}`), nodes = impl.nodes || {};
      if (!impl.label) bad.push(t(`${tag}：label がない`, `${tag}: missing label`));
      if (!(impl.sources || []).some(s => /^https?:\/\//.test(s.url || ''))) bad.push(t(`${tag}：公式資料（sources の url）がない`, `${tag}: no official source URL`));
      const covered = new Set();
      for (const [id, n] of Object.entries(nodes)) {
        if (m.nodes[id]) bad.push(t(`${tag}：部品 ID ${id} が機能配置の部品と重なる`, `${tag}: node ID ${id} is also used by the functional model`));
        for (const p of [].concat(n.realizes || [])) { if (!m.nodes[p]) bad.push(t(`${tag}：${id} の realizes ${p} が機能配置にない`, `${tag}: ${id} realizes ${p}, which is not in the functional model`)); covered.add(p); }
      }
      for (const id of Object.keys(m.nodes)) if (!covered.has(id)) bad.push(t(`${tag}：機能 ${id}（${m.nodes[id].label}）を担う部品がない`, `${tag}: no node implements ${id} (${m.nodes[id].label})`));
      for (const l of impl.links || []) {
        if (!nodes[l.from] || !nodes[l.to]) bad.push(t(`${tag}：接続 ${l.id} の端点が実装例の部品にない`, `${tag}: link ${l.id} has an endpoint missing from the example`));
        if (l.replace && ![].concat(l.realizes || []).length) bad.push(t(`${tag}：接続 ${l.id} の置き換え先（realizes）がない`, `${tag}: replacement link ${l.id} does not specify realizes`));
        for (const r of [].concat(l.realizes || [])) if (!linkIds.has(r)) bad.push(t(`${tag}：接続 ${l.id} の realizes ${r} が機能配置にない`, `${tag}: link ${l.id} realizes ${r}, which is not in the functional model`));
      }
    }
    return bad;
  }

  /* 点検（gates）：合否は AI の報告ではなくこの判定で決める */
  function gates(m, a, docs, opts = {}) {
    const t = textFor(opts), cls = classify(m, a, t), cov = coverage(m, a, docs, t), issues = lint(m, opts), g = { ...(m.gates || {}), ...(opts.gates || {}) };
    const ack = new Set((m.unknowns || []).flatMap(u => u.refs || []));
    const unk = [...Object.entries(cls.nodes).map(([id, r]) => [id, m.nodes[id].label, r]), ...Object.entries(cls.links).map(([id, r]) => [id, id, r]), ...Object.entries(cls.reqs).map(([id, r]) => [id, id, r])]
      .filter(([, , r]) => r.status === 'unknown');
    const unack = unk.filter(([id]) => !ack.has(id));
    const reqNoTrace = (m.requirements || []).filter(q => !(q.nodes?.length || q.links?.length || q.scenario));
    const high = issues.filter(i => i.sev === 'high');
    const res = [
      { id: 'COVERAGE', label: t('網羅率 100%', '100% coverage'), pass: cov.covered === cov.total, detail: `${cov.covered} / ${cov.total}`, items: cov.missing.map(x => t(`${x.label}（${x.kind}）`, `${x.label} (${x.kind})`)) },
      { id: 'BROKEN_REF', label: t('根拠の参照先が存在する', 'Evidence references exist'), pass: !cov.broken.length, detail: t(`${cov.broken.length} 件`, `${cov.broken.length}`), items: cov.broken.map(b => `${b.label} → ${b.ref}`) },
      { id: 'UNKNOWN_ACK', label: t('不明はすべて unknowns に登録済み', 'All unknowns are recorded in unknowns'), pass: !unack.length, detail: t(`未登録 ${unack.length} / 不明 ${unk.length}`, `${unack.length} unrecorded / ${unk.length} unknown`), items: unack.map(([id, l]) => t(`${l}（${id}）`, `${l} (${id})`)) },
      { id: 'DRIFT', label: t(`ずれ ${g.maxDrift ?? 0} 件以下`, `At most ${g.maxDrift ?? 0} discrepancies`), pass: cls.drifts.length <= (g.maxDrift ?? 0), detail: t(`${cls.drifts.length} 件`, `${cls.drifts.length}`), items: cls.drifts.map(x => x.msg) },
      { id: 'REQ_TRACE', label: t('要件がすべて構成要素に紐付く', 'All requirements link to model elements'), pass: !reqNoTrace.length, detail: t(`${reqNoTrace.length} 件`, `${reqNoTrace.length}`), items: reqNoTrace.map(q => `${q.id} ${q.title}`) },
      { id: 'HIGH_ISSUES', label: t(`重大な指摘 ${g.maxHigh ?? 0} 件以下`, `At most ${g.maxHigh ?? 0} high-severity findings`), pass: high.length <= (g.maxHigh ?? 0), detail: t(`${high.length} 件`, `${high.length}`), items: high.map(i => i.msg) },
    ];
    if (m.implementations?.length) {
      const bad = implementationProblems(m, t);
      res.push({ id: 'IMPL', label: t('実装例が機能配置と資料に対応する', 'Implementation examples match the functional model and sources'), pass: !bad.length, detail: t(`${bad.length} 件`, `${bad.length}`), items: bad });
    }
    return { pass: res.every(r => r.pass), results: res, cls, cov, issues };
  }

  /* 索引：ID → 要素 / 参照先 → ID（逆引き） */
  function index(m) {
    const byId = {}, byRef = {};
    Object.entries(m.nodes).forEach(([id, n]) => byId[id] = { type: 'node', label: n.label });
    m.links.forEach(l => byId[l.id] = { type: 'link', label: `${m.nodes[l.from].label} → ${m.nodes[l.to].label}` });
    (m.scenarios || []).forEach(s => byId[s.id] = { type: 'scenario', label: s.label });
    (m.requirements || []).forEach(q => byId[q.id] = { type: 'requirement', kind: q.kind, label: q.title });
    (m.unknowns || []).forEach(u => byId[u.id] = { type: 'unknown', label: u.text });
    (m.implementations || []).forEach(i => Object.entries(i.nodes || {}).forEach(([id, n]) => byId[id] = { type: 'implementation', impl: i.id, label: n.label, realizes: [].concat(n.realizes || []) }));
    evidenceOwners(m).forEach(o => {
      const keys = [o.e.ref, o.e.at && o.e.at.split(':')[0], o.e.ref.split('#')[0]].filter((k, i, a) => k && a.indexOf(k) === i);
      keys.forEach(k => { (byRef[k] = byRef[k] || []).includes(o.id) || byRef[k].push(o.id); });
    });
    return { byId, byRef };
  }

  /* 2 つのモデル（旧 base → 新 cur）を比較：追加 / 削除 / 変更 */
  const FIELDS = { node: ['label', 'kind', 'svc', 'tier', 'replicas', 'az', 'subnet', 'role', 'team', 'headcount'], link: ['from', 'to', 'sync', 'timeoutMs', 'retry', 'kind'] };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  function compareModels(base, cur, t = japanese) {
    const out = { nodes: {}, links: {}, changes: [], removedNodes: {}, removedLinks: [] };
    const fieldDiff = (a, b, keys) => keys.filter(k => !same(a[k], b[k])).map(k => `${k}: ${a[k] ?? '—'} → ${b[k] ?? '—'}`);
    for (const [id, n] of Object.entries(cur.nodes)) {
      const o = base.nodes[id];
      if (!o) { out.nodes[id] = 'added'; out.changes.push({ id, type: 'node', kind: 'added', msg: t(`${n.label} を追加`, `Added ${n.label}`) }); continue; }
      const d = fieldDiff(o, n, FIELDS.node);
      if (d.length) { out.nodes[id] = 'changed'; out.changes.push({ id, type: 'node', kind: 'changed', msg: t(`${n.label}：${d.join(' / ')}`, `${n.label}: ${d.join(' / ')}`) }); }
    }
    for (const [id, n] of Object.entries(base.nodes)) if (!cur.nodes[id]) {
      out.nodes[id] = 'removed'; out.removedNodes[id] = n; out.changes.push({ id, type: 'node', kind: 'removed', msg: t(`${n.label} を削除`, `Removed ${n.label}`) });
    }
    const lab = (m, l) => `${(m.nodes[l.from] || {}).label || l.from} → ${(m.nodes[l.to] || {}).label || l.to}`;
    for (const l of cur.links) {
      const o = base.links.find(x => x.id === l.id);
      if (!o) { out.links[l.id] = 'added'; out.changes.push({ id: l.id, type: 'link', kind: 'added', msg: t(`${lab(cur, l)} を追加`, `Added ${lab(cur, l)}`) }); continue; }
      const d = fieldDiff(o, l, FIELDS.link);
      if (d.length) { out.links[l.id] = 'changed'; out.changes.push({ id: l.id, type: 'link', kind: 'changed', msg: t(`${lab(cur, l)}：${d.join(' / ')}`, `${lab(cur, l)}: ${d.join(' / ')}`) }); }
    }
    for (const l of base.links) if (!cur.links.some(x => x.id === l.id)) {
      out.links[l.id] = 'removed'; out.removedLinks.push(l); out.changes.push({ id: l.id, type: 'link', kind: 'removed', msg: t(`${lab(base, l)} を削除`, `Removed ${lab(base, l)}`) });
    }
    return out;
  }

  window.Analyze = { lint, impact, diff, RULES, rulesFor, STATUS, statusLabel, parseSections, classify, coverage, gates, index, compareModels };
})();
