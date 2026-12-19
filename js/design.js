import { ui } from './ui-language.js';
/* 要件と設計案を段階的に整理し、ビューアと同じモデル形式で保存する。 */
import { loadDesignDrafts, saveDesignDraft } from './loader.js?v=nc1';
import { AI_PROVIDERS } from './settings.js';
import { applyInterview, indexDesignDocument, isUndecided } from './design-interview.js?v=import-preview3';
import { NODE_KINDS } from './node-kinds.js';

const pendingInterviews = new Set();
// 取り込める設計書の本文の上限（文字数）
const DOCUMENT_LIMIT = 60_000;
const documentLimitMessage = () => ui("資料を6万文字以内に分けてください。", "Split the document into sections of 60,000 characters or fewer.");
let refreshInterview;
const AI_LOCAL_URL = 'http://127.0.0.1:8125/';

const STEPS = [
  ['overview', '目的・範囲'], ['interview', 'AI と対話'], ['assist', 'AI 取り込み・指摘'], ['requirements', '要件'], ['nodes', '構成部品'],
  ['links', '接続'], ['unknowns', '未決事項'], ['review', 'レビュー'],
];
const STEP_LABELS_EN = ["Purpose and scope", "AI interview", "AI import and findings", "Requirements", "Components", "Connections", "Open questions", "Review"];
const TIERS = [['entry', '利用者・入口'], ['app', 'アプリケーション'], ['data', 'データ']];
const KINDS = Object.entries(NODE_KINDS).map(([id, { label }]) => [id, label]);
const REQUIREMENTS = [['usecase', 'ユースケース'], ['rule', '業務ルール'], ['nfr', '非機能要件']];
const esc = value => String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const idFor = prefix => `${prefix}-${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
function options(items, value) {
  const choices = value && !items.some(([id]) => id === value) ? [...items, [value, value]] : items;
  return choices.map(([id, label]) =>
    `<option value="${esc(id)}"${id === value ? ' selected' : ''}>${esc(label)}</option>`).join('');
}
const select = (name, items, value, required = true) => `<select name="${name}"${required ? ' required' : ''}>${options(items, value)}</select>`;
const input = (name, value, extra = '') => `<input name="${name}" value="${esc(value)}" ${extra}>`;
const area = (name, value, required = false) => `<textarea name="${name}" rows="3"${required ? ' required' : ''}>${esc(value)}</textarea>`;
const details = (label, body) => `<details class="design-details"><summary>${label}</summary><div>${body}</div></details>`;
const requirement = (id, title, fields = {}) => ({
  id, title, kind: 'usecase', text: '', nodes: [], links: [], status: 'claim', ...fields,
});
const linesOf = notes => notes.split(/\r?\n/)
  .map(line => line.trim().replace(/^(?:[-*]\s+|[・•]\s*|\d+[.)、]\s+)/, ''))
  .map(line => line.trim()).filter(Boolean);

function newDraft() {
  return {
    id: idFor('design'), step: 'overview',
    model: {
      name: '', description: '',
      tiers: TIERS.map(([id, label], i) => ({ id, label, z: 2 - i })),
      nodes: {}, links: [], requirements: [], unknowns: [],
    },
  };
}

export function openDesign(root, { key, download, finding, base, aiProvider }) {
  const provider = aiProvider === 'codex' ? 'codex' : 'claude';
  const providerLabel = AI_PROVIDERS[provider];
  const drafts = loadDesignDrafts();
  const recent = Object.values(drafts).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  let draft = drafts[key] || recent[0] || newDraft();
  let editing = null;
  let assistBusy = false, assistPreview = null, assistError = '';
  if (finding) {
    if (!drafts[key] && base) {
      draft = newDraft();
      draft.model = structuredClone(base);
      draft.model.name += '（対応案）';
      draft.model.requirements ||= [];
      draft.model.unknowns ||= [];
    }
    draft.assistFinding = finding;
    draft.step = 'assist';
  }
  const model = () => draft.model;
  const nodeChoices = () => Object.entries(model().nodes).map(([id, n]) => [id, n.label]);
  const linkChoices = () => model().links.map(l => [l.id, `${model().nodes[l.from].label} → ${model().nodes[l.to].label}`]);
  const references = (name, items, values = []) => items.length
    ? `<fieldset><legend>${name === 'nodes' ? ui("関連する部品", "Related components") : name === 'links' ? ui("関連する接続", "Related connections") : ui("関連する項目", "Related items")}</legend>
        ${items.map(([id, label]) => `<label><input type="checkbox" name="${name}" value="${esc(id)}"${values.includes(id) ? ' checked' : ''}> ${esc(label)}</label>`).join('')}
      </fieldset>`
    : '';
  const records = step => step === 'nodes' ? Object.entries(model().nodes) : model()[step].map(e => [e.id, e]);
  const labelOf = (step, item) => {
    if (step === 'links') return `${model().nodes[item.from].label} → ${model().nodes[item.to].label}${item.sync ? ui("（同期）", " (sync)") : ui("（非同期）", " (async)")}`;
    return item.title || item.label || item.text;
  };

  function persist() {
    draft.updatedAt = Date.now();
    drafts[draft.id] = draft;
    if (!saveDesignDraft(draft)) {
      root.querySelector('[role="status"]').textContent = ui("ブラウザに保存できませんでした。データはこの画面を閉じるまで保持されます。", "Could not save in the browser. The draft remains available until you close this page.");
      return false;
    }
    return true;
  }

  function editFields(step, entry) {
    if (step === 'requirements') return `
      <label>${ui("要件名", "Requirement name")} ${input('title', entry.title, 'required')}</label>
      ${details(ui("種別・受け入れ条件・関連づけ（任意）", "Type, acceptance criteria, and related items (optional)"), `
        <label>${ui("種別", "Type")} ${select('kind', REQUIREMENTS.map(([id, label], index) => [id, ui(label, ['Use case', 'Business rule', 'Non-functional requirement'][index])]), entry.kind)}</label>
        <label>${ui("受け入れ条件", "Acceptance criteria")} ${area('text', entry.text)}</label>
        ${references('nodes', nodeChoices(), entry.nodes)}
        ${references('links', linkChoices(), entry.links)}`)}`;
    if (step === 'nodes') {
      const currentService = Catalog.lookup(entry.svc)?.id;
      const services = Object.entries(Catalog.SERVICES).flatMap(([provider, catalog]) =>
        Object.entries(catalog).map(([id, service]) => {
          const canonicalId = `${provider}:${id}`;
          return [canonicalId === currentService ? entry.svc : canonicalId, `${Catalog.PROVIDERS[provider].label} / ${service.name}`];
        }));
      return `
      <label>${ui("部品名", "Component name")} ${input('label', entry.label, 'required')}</label>
      ${details(ui("種別・配置・台数など（任意）", "Type, placement, instance count, and details (optional)"), `
      <label>${ui("種別", "Type")} ${select('kind', KINDS, entry.kind || 'service')}</label>
      <label>${ui("配置", "Placement")} ${select('tier', model().tiers.map(tier => [tier.id, tier.label]), entry.tier || model().tiers.find(t => t.id === 'app')?.id)}</label>
      <label>${ui("クラウドサービス（任意）", "Cloud service (optional)")}
        ${select('svc', [['', ui("指定なし", "None")], ...services], entry.svc, false)}
      </label>
      <label>${ui("台数（未決なら空欄）", "Instances (leave blank if undecided)")} ${input('replicas', entry.replicas, 'type="number" min="1" step="1"')}</label>
      <label>${ui("採用理由・前提（任意）", "Rationale or assumptions (optional)")} ${area('description', entry.description)}</label>`)}`;
    }
    if (step === 'links') return `
      <label>${ui("送信元", "Source")} ${select('from', nodeChoices(), entry.from)}</label>
      <label>${ui("宛先", "Destination")} ${select('to', nodeChoices(), entry.to || nodeChoices()[1]?.[0])}</label>
      ${details(ui("通信方式・タイムアウト（任意、初期値は同期）", "Communication mode and timeout (optional, defaults to synchronous)"), `
      <label>${ui("方式", "Mode")} ${select('sync', [['sync', ui("同期", "Synchronous")], ['async', ui("非同期", "Asynchronous")]], entry.sync === false ? 'async' : 'sync')}</label>
      <label>${ui("タイムアウト（ms、未決なら空欄）", "Timeout in ms (leave blank if undecided)")} ${input('timeoutMs', entry.timeoutMs, 'type="number" min="1" step="1"')}</label>
      <label>${ui("目的・通信内容（任意）", "Purpose or data exchanged (optional)")} ${input('label', entry.label)}</label>`)}`;
    return `
      <label>${ui("確認すべきこと", "What needs checking")} ${area('text', entry.text, true)}</label>
      ${details(ui("関連づけ（任意）", "Related items (optional)"), references(
        'refs', [...nodeChoices(), ...linkChoices(), ...model().requirements.map(q => [q.id, q.title])], entry.refs,
      ) || `<p class="sub">${ui("関連づけるには、先に要件や構成部品を追加してください。", "Add requirements or components before linking them here.")}</p>`)}`;
  }

  function editor(step) {
    const entries = records(step);
    const hints = {
      requirements: ui("いま分かっている要件名だけで追加できます。受け入れ条件や関連づけは後から追記できます。", "Start with the requirement name. Add criteria and related items later."),
      nodes: ui("利用者、外部システム、データの保存先など、要件を実現する部品を追加します。", "Add components that fulfill the requirements, such as users, external systems, and data stores."),
      links: ui("どの部品がどの部品に依存するか、応答を待つかを整理します。", "Record dependencies and whether each call waits for a response."),
      unknowns: ui("根拠がまだない事項や、確認が必要な判断を残します。", "Capture decisions to verify and questions you cannot yet answer."),
    };
    const locked = step === 'links' && nodeChoices().length < 2;
    const current = entries.find(([id]) => id === editing)?.[1] || {};
    return `<p>${hints[step]}</p>
      <ul class="design-records">${entries.map(([id, item]) => `
        <li><span>${esc(labelOf(step, item))}</span>
          <button type="button" class="b small" data-design-edit="${esc(id)}">${ui("編集", "Edit")}</button>
          <button type="button" class="b small" data-design-delete="${esc(id)}">${ui("削除", "Delete")}</button></li>`).join('')}</ul>
      ${locked ? `<p class="sub">${ui("接続を追加するには部品を2つ以上登録してください。", "Add at least two components to create a connection.")}</p>` : `
        <form class="design-form" data-design-form>
          ${editFields(step, current)}
          <div class="row"><button class="b on" type="submit">${editing ? ui("変更を保存", "Save changes") : ui("追加", "Add")}</button>
          ${editing ? `<button class="b" type="button" data-design-cancel>${ui("編集をキャンセル", "Cancel edit")}</button>` : ''}</div>
        </form>`}`;
  }

  function review() {
    const m = model(), gates = Analyze.gates(m, null, {});
    const missing = [
      !m.name && ui("目的・範囲で設計名を入力してください。", "Enter a design name under Purpose and scope."),
      !m.description && ui("目的と対象範囲を記録してください。", "Record the purpose and scope."),
      !m.requirements.length && ui("要件を追加してください。", "Add requirements."),
      !Object.keys(m.nodes).length && ui("構成部品を追加してください。", "Add components."),
    ].filter(Boolean);
    const withoutCriteria = m.requirements.filter(q => !q.text?.trim());
    const trace = gates.results.find(g => g.id === 'REQ_TRACE');
    const ready = Boolean(m.name && Object.keys(m.nodes).length);
    return `<h4>${ui("設計の確認", "Review the design")}</h4>
      <ul>${missing.map(x => `<li>${x}</li>`).join('')}
        <li>${ui("未紐付け要件", "Unlinked requirements")} ${trace.detail}${trace.items.length ? `（${trace.items.map(esc).join('、')}）` : ''}</li>
        ${withoutCriteria.length ? `<li>${ui("受け入れ条件が未記入", "Missing acceptance criteria:")} ${withoutCriteria.length}</li>` : ''}
        <li>${ui("未決事項", "Open questions")} ${m.unknowns.length}</li>
      </ul>
      ${m.unknowns.length ? `<ul>${m.unknowns.map(u => `<li>${esc(u.text)}</li>`).join('')}</ul>
        <button type="button" class="b small" data-design-step="unknowns">${ui("未決事項を見直す", "Review open questions")}</button>` : ''}
      <h4>${ui("構成の指摘", "Architecture findings")} (${gates.issues.length})</h4>
      ${gates.issues.length ? `<ul>${gates.issues.map((i, index) => `<li>${i.sev === 'high' ? ui("重大", "High severity") : ui("注意", "Warning")}｜${esc(i.msg)}
        <button type="button" class="b small" data-assist-finding="${index}">${ui("AI に対応を相談", "Ask AI for a proposal")}</button></li>`).join('')}</ul>` : `<p>${ui("構成の指摘はありません。", "No architecture findings.")}</p>`}
      <div class="row">
        <button type="button" class="b on" data-design-output="view" ${ready ? '' : 'disabled'}>${ui("構成図で確認", "Open architecture diagram")}</button>
        <button type="button" class="b" data-design-output="yaml" ${m.name ? '' : 'disabled'}>${ui("YAML を保存", "Save YAML")}</button>
      </div>`;
  }

  const localAI = () => ['127.0.0.1', 'localhost'].includes(location.hostname) && ['8125', '8126'].includes(location.port);
  const localAIHelp = () => `<p>${ui("起動PCで", "On the host PC, run")} <code>npm run serve:ai</code> ${ui("を実行し、", "and open the ")}<a href="${AI_LOCAL_URL}">${ui("AI 用ビューア", "AI-enabled viewer")}</a>${ui("を開いてください。", ".")}</p>`;
  async function askAI(input) {
    const response = await fetch('/api/design-interview', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...input, provider }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || ui("AI に接続できませんでした。", "Could not connect to the AI server."));
    return data;
  }

  const linkName = (m, id) => {
    const link = m.links.find(item => item.id === id);
    return link ? link.label || `${m.nodes[link.from]?.label ?? link.from} → ${m.nodes[link.to]?.label ?? link.to}` : id;
  };
  const lineRange = (start, end) => start === end ? `${start} 行` : `${start}–${end} 行`;

  function previewRows(before, after) {
    const rows = [];
    for (const section of ['requirements', 'nodes', 'links', 'unknowns']) {
      const entries = m => section === 'nodes' ? m.nodes : Object.fromEntries(m[section].map(item => [item.id, item]));
      const previous = entries(before);
      for (const [id, next] of Object.entries(entries(after))) {
        const old = previous[id];
        if (JSON.stringify(old) === JSON.stringify(next)) continue;
        const name = next.title || next.label || (section === 'links' ? `${after.nodes[next.from].label} → ${after.nodes[next.to].label}` : next.text);
        const fields = { title: ui("要件名", "Requirement name"), text: ui("内容", "Content"), label: ui("名前", "Name"), kind: ui("種別", "Type"), tier: ui("配置", "Placement"),
          description: ui("説明", "Description"), sync: ui("呼び出し", "Call mode"), replicas: ui("台数", "Instances"), az: 'AZ', subnet: ui("サブネット", "Subnet"),
          timeoutMs: ui("タイムアウト ms", "Timeout (ms)"), retry: ui("再試行", "Retry"), from: ui("送信元", "Source"), to: ui("宛先", "Destination"), nodes: ui("関連部品", "Related components"), links: ui("関連接続", "Related connections") };
        // 内部の ID や英字の値ではなく、画面で使う名前で見せる
        const kindLabels = Object.fromEntries(section === 'requirements' ? REQUIREMENTS : KINDS);
        const show = (field, value, m) => {
          if (field === 'kind') return kindLabels[value] || value;
          if (field === 'tier') return m.tiers.find(tier => tier.id === value)?.label || value;
          if (field === 'sync') return value ? ui("同期", "Synchronous") : ui("非同期", "Asynchronous");
          if (field === 'from' || field === 'to') return m.nodes[value]?.label || value;
          if (field === 'nodes') return value.map(node => m.nodes[node]?.label || node).join('、');
          if (field === 'links') return value.map(link => linkName(m, link)).join('、');
          return Array.isArray(value) ? value.join('、') : String(value);
        };
        const changes = Object.entries(fields).filter(([field]) => next[field] !== undefined &&
          JSON.stringify(next[field]) !== JSON.stringify(old?.[field])).map(([field, label]) =>
          `${label}: ${old?.[field] === undefined ? '' : `${show(field, old[field], before)} → `}${show(field, next[field], after)}`);
        rows.push({ key: section + ':' + id, section, id, item: next, name, action: old ? ui("更新", "Update") : ui("追加", "Add"), html: `${changes.length ? `<div>${changes.map(esc).join(' / ')}</div>` : ''}
          ${next.evidence?.[0]?.quote ? `<blockquote>${esc(next.evidence[0].quote)}</blockquote>` : ''}` });
      }
    }
    return rows;
  }

  function importPreview(preview) {
    const { source, rows, unresolved } = preview;
    const bySection = source.sections.map(() => []);
    const unlocated = [];
    for (const row of rows) {
      const location = source.locate(row.item.evidence?.[0]?.quote);
      const target = location ? bySection[location.section] : unlocated;
      target.push(`<li><label><input type="checkbox" data-import-candidate value="${esc(row.key)}" checked>
        ${{ requirements: ui("要件", "Requirements"), nodes: ui("構成部品", "Components"), links: ui("接続", "Connections"), unknowns: ui("確認事項", "Items to verify") }[row.section]}｜<strong>${esc(row.name)}</strong></label>
        ${row.html}
        ${location ? `<button type="button" class="b small" data-import-line="${location.start}" data-import-end="${location.end}">${ui("原文を表示", "Show source")} (${lineRange(location.start, location.end)})</button>` : ''}</li>`);
    }
    return '<p class="sub">' + esc(source.filename) + '</p>' + source.sections.map(({ title, start, end }, index) => `<section>
      <h5>${esc(title)}（${lineRange(start, end)}）</h5>
      ${bySection[index].length ? `<ul>${bySection[index].join('')}</ul>` : `<p class="sub">${ui("抽出候補なし", "No suggestions")}</p>`}
      <details class="design-details"><summary>${ui("原文", "Source text")}</summary><pre class="design-import-source">${source.lines.slice(start - 1, end).map(
        (line, offset) => `<span data-source-line="${start + offset}"><span aria-hidden="true" class="sub">${start + offset} </span>${esc(line)}</span>`
      ).join('')}</pre></details>
    </section>`).join('') +
      (unlocated.length ? `<h5>${ui("該当箇所を特定できない確認事項", "Items without a source match")}</h5><ul>${unlocated.join('')}</ul>` : '') +
      (unresolved.length ? `<h5>${ui("引用の確認が必要な候補", "Suggestions with quotations to verify")}</h5>
        <p>${ui("引用が原文にないか、複数の箇所にあります。該当箇所が分かるように資料を絞って、案を作り直せます。", "Some quotations are missing from the source or appear more than once. Narrow the source text and try again.")}</p>
        <ul>${unresolved.map(item => `<li>${esc(item.title || item.label || item.id)}${item.quote ? `<blockquote>${esc(item.quote)}</blockquote>` : ''}</li>`).join('')}</ul>` : '');
  }

  function assistEditor() {
    if (!localAI()) return localAIHelp();
    const issue = draft.assistFinding, preview = assistPreview?.id === draft.id ? assistPreview : null;
    return `<p class="sub">${ui("送信した資料または設計案の処理先：", "Submitted documents and drafts are processed by:")} ${providerLabel}</p>
      ${issue ? `<h4>${ui("対応する指摘", "Finding to address")}</h4><p>${esc(issue.title)}｜${esc(issue.msg)}</p>
        <button type="button" class="b small" data-assist-action="import">${ui("設計書の取り込みへ", "Go to document import")}</button>` : ''}
      <form class="design-form" data-assist-form>
        ${issue ? `<label>${esc(preview?.question || ui("分かっている条件・対応方針（任意）", "Known constraints and proposed response (optional)"))} ${area('decision', draft.assistDecision)}</label>` : `
          <label>${ui("設計書（テキストまたは Markdown ファイル）", "Design document (text or Markdown file)")} <input type="file" accept=".md,.txt,text/plain,text/markdown" data-assist-file></label>
          <label>${ui("設計書の本文", "Design document text")} ${area('document', draft.assistDocument, true)}</label>`}
        <button class="b on" type="submit" ${assistBusy ? 'disabled' : ''}>${issue ? ui("対応案を作る", "Generate a proposal") : ui("取り込み案を作る", "Generate import suggestions")}</button>
      </form>
      ${assistBusy ? `<p role="status">${ui("AI が案を作成しています…", "AI is drafting suggestions…")}</p>` : ''}
      ${assistError ? `<p role="status">${esc(assistError)}</p>` : ''}
      ${preview ? `<h4>${ui("反映前の確認", "Review before applying")}</h4><p>${esc(preview.summary)}</p>
        ${preview.source ? importPreview(preview) : preview.rows.length ? `<ul>${preview.rows.map(row => `<li><strong>${row.action}｜${esc(row.name)}</strong>${row.html}</li>`).join('')}</ul>` : `<p>${ui("反映できる変更はありません。", "No changes to apply.")}</p>`}
        ${issue && preview.rows.length ? `<p>${preview.remaining ? ui("再点検では同じ指摘が残ります。", "The finding remains after rechecking.") : ui("この案を反映すると、この指摘はモデルの再点検で検出されません。", "Applying this proposal resolves the finding on the next check.")}</p>` : ''}
        ${preview.rows.length ? `<p role="status" data-import-status></p><button type="button" class="b on" data-assist-action="apply">${issue ? ui("この案を下書きに反映", "Apply to draft") : ui("選択した候補を下書きに反映", "Apply selected suggestions to draft")}</button>` : ''}
      ` : ''}`;
  }

  async function generateAssistance(data) {
    if (assistBusy || !localAI()) return;
    const issue = draft.assistFinding, id = draft.id;
    const question = assistPreview?.question;
    const original = structuredClone(model()), baseline = JSON.stringify(original);
    const document = String(data.get('document') || '').replace(/\r\n?/g, '\n');
    const decision = String(data.get('decision') || '').trim();
    if (!issue && !document.trim()) return;
    if (document.length > DOCUMENT_LIMIT) { assistError = documentLimitMessage(); render(); return; }
    const source = issue ? undefined : indexDesignDocument(document, draft.assistFilename);
    if (issue) draft.assistDecision = decision;
    else draft.assistDocument = document;
    if (!persist()) return;
    assistBusy = true;
    assistError = '';
    assistPreview = null;
    render();
    try {
      const answer = await askAI({ task: issue ? 'finding' : 'import',
        goal: original.name || (issue ? issue.title : '設計書を取り込む'), history: [], model: original,
        finding: issue, document: issue ? undefined : document, question, userDecision: decision });
      if (draft.id !== id || draft.assistFinding !== issue) return;
      const trial = { model: structuredClone(original), interview: { history: [] } };
      applyInterview(trial, answer, issue ? { approved: true } : { document, source });
      if (!issue) {
        const other = new Set(trial.model.unknowns.map(u => u.text));
        for (const item of Array.isArray(answer.unknowns) ? answer.unknowns.slice(0, 30) : []) {
          if (typeof item?.text !== 'string') continue;
          const text = item.text.trim().slice(0, 2000);
          if (!text || other.has(text)) continue;
          const location = source.locate(typeof item.quote === 'string' ? item.quote.trim() : '');
          other.add(text);
          trial.model.unknowns.push({ id: idFor('unknowns'), text, refs: [],
            ...(location ? { evidence: [location.evidence] } : {}) });
        }
        if (!trial.model.name) trial.model.name = '取り込んだ設計案';
      }
      const rows = previewRows(original, trial.model);
      const sameTargets = (a = [], b = []) => a.length === b.length && a.every(target => b.includes(target));
      const remaining = issue && Analyze.lint(trial.model).some(i =>
        i.rule === issue.rule && sameTargets(i.nodes, issue.nodes) && sameTargets(i.links, issue.links));
      const unresolved = source ? ['requirements', 'nodes', 'links'].flatMap(section =>
        (Array.isArray(answer[section]) ? answer[section].slice(0, 30) : []).filter(item =>
          typeof item?.id === 'string' && !source.locate(typeof item.quote === 'string' ? item.quote.trim() : ''))) : [];
      assistPreview = { id, baseline, model: trial.model, rows, remaining, source, unresolved, question: trial.interview.question,
        summary: typeof answer.summary === 'string' ? answer.summary.slice(0, 4000) : '' };
    } catch (error) {
      assistError = error instanceof SyntaxError ? ui("AI 用サーバーに接続できませんでした。", "Could not connect to the AI server.") : error.message;
    } finally {
      assistBusy = false;
      if (root.isConnected && draft.id === id && draft.step === 'assist') render();
    }
  }

  function interviewEditor() {
    if (!localAI()) {
      return `<p>${ui("AI 対話は起動PCで利用できます。起動PCで", "AI interviews are available on the host PC. Run")} <code>npm run serve:ai</code> ${ui("を実行し、", "and open the ")}<a href="${AI_LOCAL_URL}">${ui("AI 対話用のビューア", "AI interview viewer")}</a>${ui("を開いてください。", ".")}</p>
        <p class="sub">${ui("このページの下書きは引き続き各工程で編集できます。AI 対話用ビューアの下書きは別に保存されます。", "You can still edit the draft here. The AI viewer saves drafts separately.")}</p>`;
    }
    const ai = draft.interview;
    const busy = pendingInterviews.has(draft.id);
    return `<p class="sub">${ui("送信した目的・回答・設計案の処理先：", "Submitted goals, answers, and drafts are processed by:")} ${providerLabel}</p>
      ${!ai ? `
        <form class="design-form" data-interview-form>
          <label>${ui("やりたいこと", "Goal")} ${area('goal', draft.startNotes || model().description || model().name, true)}</label>
          <button class="b on" type="submit">${ui("AI に相談する", "Ask AI")}</button>
        </form>` : `
        <p><strong>${ui("やりたいこと", "Goal")}</strong> ${esc(ai.goal)}</p>
        ${ai.history.length ? details(ui("回答履歴", "Answer history"), `<ul>${ai.history.map(turn =>
          `<li>${esc(turn.question)}<br><strong>${ui("回答", "Answer")}</strong> ${esc(turn.undecided ? ui("未定", "Undecided") : turn.answer)}</li>`).join('')}</ul>`) : ''}
        ${busy ? `<p role="status">${ui("AI が設計案を更新しています…", "AI is updating the draft…")}</p>` : ai.inProgress ? `
          <p>${ui("前回の応答を取得できませんでした。入力済みの回答から再開できます。", "Could not retrieve the previous response. Resume with the answers you already entered.")}</p>
          <button type="button" class="b on" data-interview-action="retry">${ui("再試行", "Retry")}</button>` : ai.question ? `
          <form class="design-form" data-interview-form>
            <label>${esc(ai.question)} ${area('answer', ai.answer, true)}</label>
            <div class="row">
              <button class="b on" type="submit">${ui("回答する", "Submit answer")}</button>
              <button class="b" type="button" data-interview-action="undecided">${ui("未定", "Undecided")}</button>
            </div>
          </form>` : `<p>${ui("追加の質問はありません。下書きを確認して編集できます。", "No further questions. Review and edit the draft.")}</p>`}
        <div class="row">
          <button class="b" type="button" data-design-step="requirements">${ui("要件", "Requirements")} (${model().requirements.length})</button>
          <button class="b" type="button" data-design-step="nodes">${ui("構成部品", "Components")} (${Object.keys(model().nodes).length})</button>
          <button class="b" type="button" data-design-step="review">${ui("レビュー", "Review")}</button>
        </div>`}`;
  }

  async function runInterview() {
    const id = draft.id;
    if (pendingInterviews.has(id)) return;
    const ai = draft.interview;
    if (!persist()) return;
    const request = askAI({ goal: ai.goal, history: ai.history, model: model() });
    pendingInterviews.add(id);
    render();
    let status;
    try {
      const data = await request;
      const latest = loadDesignDrafts()[id];
      if (!latest) return;
      const changes = applyInterview(latest, data);
      if (!saveDesignDraft(latest)) throw new Error(ui("AI の下書きを保存できませんでした。", "Could not save the AI draft."));
      status = changes ? `下書きを ${changes} 件更新しました。` : ui("下書きの変更はありません。", "The draft is unchanged.");
    } catch (error) {
      status = error instanceof SyntaxError ? ui("AI 対話サーバーに接続できませんでした。", "Could not connect to the AI interview server.") : error.message;
    } finally {
      pendingInterviews.delete(id);
      refreshInterview?.(id, status);
    }
  }

  function answerInterview(answer) {
    const ai = draft.interview;
    if (!answer || !ai?.question || ai.inProgress || pendingInterviews.has(draft.id)) return;
    const question = ai.question;
    const undecided = isUndecided(answer);
    ai.history.push({ question, answer: undecided ? '未定' : answer, undecided });
    if (undecided) model().unknowns.push({ id: idFor('unknowns'), text: question, refs: [] });
    ai.answer = '';
    ai.inProgress = true;
    return runInterview();
  }

  function render() {
    const m = model(), position = STEPS.findIndex(([step]) => step === draft.step);
    const choices = Object.values({ ...drafts, [draft.id]: draft }).map(d => [d.id, d.model.name || ui("無題の設計", "Untitled design")]);
    root.innerHTML = `
      <div class="row design-picker"><label>${ui("下書き", "Draft")} <select data-design-picker>${options(choices, draft.id)}</select></label>
        <button type="button" class="b" data-design-new>${ui("新しい設計", "New design")}</button></div>
      <nav class="row" aria-label="${ui("設計の工程", "Design steps")}">${STEPS.map(([step, title]) =>
        `<button type="button" data-design-step="${step}" class="b${step === draft.step ? ' on' : ''}"${step === draft.step ? ' aria-current="step"' : ''}>${ui(title, STEP_LABELS_EN[STEPS.findIndex(([id]) => id === step)])}</button>`).join('')}</nav>
      <h3 tabindex="-1" data-design-heading>${ui(STEPS[position][1], STEP_LABELS_EN[position])}</h3>
      ${draft.step === 'overview' ? `
        <form class="design-form" data-design-form>
          <label>${ui("やりたいこと（1行に1件）", "Goals (one per line)")}
            <textarea name="startNotes" rows="4" placeholder="${ui('例：利用者が注文できる&#10;担当者が注文状況を確認できる', 'Example: Customers can place orders&#10;Staff can check order status')}">${esc(draft.startNotes)}</textarea>
          </label>
          ${details(ui("設計名・対象範囲（任意）", "Design name and scope (optional)"), `
            <label>${ui("設計名", "Design name")} ${input('name', m.name)}</label>
            <label>${ui("目的・対象範囲", "Purpose and scope")} ${area('description', m.description)}</label>`)}
          <div class="row">
            <button class="b on" type="button" data-design-step="interview">${ui("AI と設計する", "Design with AI")}</button>
            <button class="b" type="button" data-assist-action="import">${ui("AI で設計書を取り込む", "Import a document with AI")}</button>
            <button class="b" type="submit">${ui("要件へ進む", "Continue to requirements")}</button>
          </div>
        </form>` : draft.step === 'interview' ? interviewEditor() : draft.step === 'assist' ? assistEditor() : draft.step === 'review' ? review() : editor(draft.step)}
      <div class="row">
        ${position > 0 ? `<button type="button" class="b" data-design-step="${STEPS[position - 1][0]}">${ui("前へ", "Back")}</button>` : ''}
        ${position > 0 && position < STEPS.length - 1 ? `<button type="button" class="b" data-design-step="${STEPS[position + 1][0]}">${ui("次へ", "Next")}</button>` : ''}
      </div>
      <p class="sub" role="status"></p>`;
  }

  function changeStep(step) {
    draft.step = step;
    editing = null;
    render();
    persist();
    root.querySelector('[data-design-heading]').focus();
  }

  function remove(step, id) {
    const m = model(), removed = new Set([id]);
    if (step === 'nodes') {
      delete m.nodes[id];
      for (const link of m.links) if (link.from === id || link.to === id) removed.add(link.id);
      m.links = m.links.filter(l => !removed.has(l.id));
    } else m[step] = m[step].filter(item => item.id !== id);
    if (m.scenarios) {
      m.scenarios = m.scenarios.map(s => ({ ...s, steps: s.steps.map(item =>
        ({ ...item, links: item.links.filter(ref => !removed.has(ref)) })).filter(item => item.links.length) }))
        .filter(s => s.steps.length);
    }
    if (m.failPresets) m.failPresets = m.failPresets.filter(ref => !removed.has(ref));
    for (const req of m.requirements) {
      if (req.scenario && !m.scenarios?.some(s => s.id === req.scenario)) delete req.scenario;
      req.nodes = (req.nodes || []).filter(ref => !removed.has(ref));
      req.links = (req.links || []).filter(ref => !removed.has(ref));
    }
    for (const item of m.unknowns) item.refs = (item.refs || []).filter(ref => !removed.has(ref));
  }

  root.addEventListener('input', event => {
    // 本文を書き換えたら、読み込んだファイルの名前は根拠に使わない。本文は工程を移っても残すが、
    // 上限を超える本文は送れないため下書きに入れず、ほかの保存まで失敗しないようにする
    if (draft.step === 'assist' && event.target.name === 'document') {
      if (event.target.value.length <= DOCUMENT_LIMIT) draft.assistDocument = event.target.value;
      else delete draft.assistDocument;
      delete draft.assistFilename;
      return;
    }
    if (draft.step === 'interview' && event.target.name === 'answer') {
      draft.interview.answer = event.target.value;
      persist();
      return;
    }
    if (draft.step !== 'overview' || !['startNotes', 'name', 'description'].includes(event.target.name)) return;
    if (event.target.name === 'startNotes') {
      draft.startNotes = event.target.value;
      persist();
      return;
    }
    const value = event.target.value.trim();
    if (draft.opened && event.target.name === 'name' && !value) return;
    model()[event.target.name] = value;
    persist();
  });
  root.addEventListener('change', async event => {
    if (event.target.matches('[data-assist-file]')) {
      const file = event.target.files[0];
      if (!file) return;
      if (file.size > 240_000) {
        assistError = documentLimitMessage();
        render();
        return;
      }
      const id = draft.id;
      try {
        const content = (await file.text()).replace(/\r\n?/g, '\n');
        const field = root.querySelector('[name="document"]');
        if (draft.id === id && event.target.isConnected && field) {
          if (content.length > DOCUMENT_LIMIT) {
            assistError = documentLimitMessage();
            render();
            return;
          }
          // ファイル名と本文を一緒に保存し、工程を移って戻っても別の本文にファイル名が付かないようにする
          field.value = content;
          draft.assistDocument = content;
          draft.assistFilename = file.name;
          persist();
          // 前に出ていたエラーは、読み込めたら消す
          if (assistError) {
            assistError = '';
            render();
          }
        }
      } catch {
        assistError = ui("資料を読み込めませんでした。", "Could not read the document.");
        render();
      }
      return;
    }
    if (!event.target.matches('[data-design-picker]')) return;
    draft = drafts[event.target.value];
    editing = null;
    render();
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.importLine) {
      const line = root.querySelector(`[data-source-line="${data.importLine}"]`);
      if (!line) return;
      for (const old of root.querySelectorAll('.design-import-highlight')) old.classList.remove('design-import-highlight');
      for (let number = Number(data.importLine); number <= Number(data.importEnd); number++) {
        const target = root.querySelector(`[data-source-line="${number}"]`);
        target?.closest('details').setAttribute('open', '');
        target?.classList.add('design-import-highlight');
      }
      line.tabIndex = -1;
      line.focus();
      line.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (data.assistFinding != null) {
      draft.assistFinding = Analyze.lint(model())[Number(data.assistFinding)];
      draft.assistDecision = '';
      assistPreview = null;
      assistError = '';
      return changeStep('assist');
    }
    if (data.assistAction === 'import') {
      delete draft.assistFinding;
      assistPreview = null;
      assistError = '';
      return changeStep('assist');
    }
    if (data.assistAction === 'apply') {
      if (assistPreview?.id !== draft.id || JSON.stringify(model()) !== assistPreview.baseline) {
        assistPreview = null;
        assistError = ui("下書きが変更されました。最新の内容から案を作り直してください。", "The draft has changed. Regenerate the proposal from the latest draft.");
        return render();
      }
      if (assistPreview.source) {
        const selected = new Set(Array.from(root.querySelectorAll('[data-import-candidate]:checked'), box => box.value));
        const status = root.querySelector('[data-import-status]');
        if (!selected.size) { status.textContent = ui("下書きに反映する候補を選んでください。", "Select a suggestion to apply to the draft."); return; }
        const next = structuredClone(assistPreview.model);
        for (const { key, section, id } of assistPreview.rows) {
          if (selected.has(key)) continue;
          if (section === 'nodes') delete next.nodes[id];
          else next[section] = next[section].filter(item => item.id !== id);
        }
        // 選んだ接続・要件が、選ばなかった構成部品・接続を参照していないか。足りないものを名前で示す
        const links = new Set(next.links.map(link => link.id)), all = assistPreview.model, missing = [];
        const node = id => `構成部品「${all.nodes[id]?.label ?? id}」`;
        for (const link of next.links) {
          if (!selected.has('links:' + link.id)) continue;
          for (const end of [link.from, link.to]) if (!Object.hasOwn(next.nodes, end)) missing.push(`接続「${linkName(all, link.id)}」には${node(end)}`);
        }
        for (const item of next.requirements) {
          if (!selected.has('requirements:' + item.id)) continue;
          for (const id of item.nodes || []) if (!Object.hasOwn(next.nodes, id)) missing.push(`要件「${item.title}」には${node(id)}`);
          for (const id of item.links || []) if (!links.has(id)) missing.push(`要件「${item.title}」には接続「${linkName(all, id)}」`);
        }
        if (missing.length) {
          status.textContent = `${missing.join('、')}も必要です。あわせて選ぶか、この候補の選択を外してください。`;
          return;
        }
        draft.model = next;
      } else {
        draft.model = assistPreview.model;
      }
      assistPreview = null;
      return changeStep('review');
    }
    if (data.interviewAction === 'retry') return runInterview();
    if (data.interviewAction === 'undecided') return answerInterview('未定');
    if (data.designStep) return changeStep(data.designStep);
    if (data.designNew != null) { draft = newDraft(); return changeStep('overview'); }
    if (data.designEdit) { editing = data.designEdit; render(); return root.querySelector('form :is(input,select,textarea)')?.focus(); }
    if (data.designCancel != null) { editing = null; return render(); }
    if (data.designDelete) {
      if (!confirm(ui("この項目と関連づけを削除しますか？", "Delete this item and its links?"))) return;
      remove(draft.step, data.designDelete);
      editing = null;
      render();
      persist();
    }
    if (data.designOutput === 'yaml') {
      const yaml = jsyaml.dump(model(), { lineWidth: 120, noRefs: true });
      return download(`${draft.id}.yaml`, new Blob([yaml], { type: 'application/yaml;charset=utf-8' }));
    }
    if (data.designOutput === 'view') {
      draft.opened = true;
      if (!persist()) return;
      location.hash = `#/m/${draft.id}/struct`;
      if (draft.id === key) location.reload();
    }
  });
  root.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(event.target), value = name => String(data.get(name) || '').trim();
    const m = model(), step = draft.step;
    if (step === 'assist') return generateAssistance(data);
    if (step === 'interview') {
      if (draft.interview) return answerInterview(value('answer'));
      const goal = value('goal');
      if (!goal) return;
      if (!m.name) m.name = linesOf(goal)[0] || goal;
      if (!m.description) m.description = goal;
      if (draft.startNotes?.trim() === goal) draft.startNotes = '';
      draft.interview = { goal, history: [], inProgress: true };
      return runInterview();
    }
    if (step === 'overview') {
      const notes = linesOf(value('startNotes'));
      const existing = new Set(m.requirements.map(q => q.title));
      for (const title of new Set(notes)) {
        if (!existing.has(title)) m.requirements.push(requirement(idFor('requirements'), title));
      }
      if (!m.name && notes.length) m.name = notes[0];
      draft.startNotes = '';
      return changeStep('requirements');
    }
    const id = editing || idFor(step);
    let item;
    if (step === 'nodes') {
      item = { ...m.nodes[id], label: value('label'), kind: value('kind'), tier: value('tier'), status: 'claim' };
      for (const field of ['svc', 'replicas', 'description']) delete item[field];
      if (value('svc')) item.svc = value('svc');
      if (value('replicas')) item.replicas = Number(value('replicas'));
      if (value('description')) item.description = value('description');
    } else if (step === 'links') {
      item = { ...m.links.find(l => l.id === id), id, from: value('from'), to: value('to'), sync: value('sync') === 'sync', status: 'claim' };
      if (item.from === item.to) { root.querySelector('[role="status"]').textContent = ui("送信元と宛先には別の部品を選んでください。", "Select different source and destination components."); return; }
      delete item.timeoutMs;
      delete item.label;
      if (value('timeoutMs')) item.timeoutMs = Number(value('timeoutMs'));
      if (value('label')) item.label = value('label');
    } else if (step === 'requirements') {
      const previous = m.requirements.find(q => q.id === id);
      item = { ...previous, ...requirement(id, value('title'), {
        kind: value('kind'), text: value('text'), nodes: data.getAll('nodes'), links: data.getAll('links'),
      }) };
    } else {
      item = { ...m.unknowns.find(entry => entry.id === id), id, text: value('text'), refs: data.getAll('refs') };
    }
    if ((step === 'requirements' && !item.title) || (step === 'nodes' && !item.label) || (step === 'unknowns' && !item.text)) {
      root.querySelector('[role="status"]').textContent = ui("空欄の項目を入力してください。", "Complete the required fields.");
      return;
    }
    if (!m.name && step === 'requirements') m.name = item.title;
    if (step === 'nodes') m.nodes[id] = item;
    else if (editing) m[step] = m[step].map(old => old.id === id ? item : old);
    else m[step].push(item);
    editing = null;
    render();
    if (persist()) root.querySelector('[role="status"]').textContent = ui("保存しました。", "Saved.");
  });

  refreshInterview = (id, status) => {
    if (!root.isConnected) return;
    const latest = loadDesignDrafts()[id];
    if (latest) drafts[id] = latest;
    if (draft.id !== id) return;
    if (latest) draft = latest;
    if (draft.step !== 'interview' || root.closest('.modal')?.hidden) return;
    render();
    root.querySelector(':scope > [role="status"]').textContent = status || '';
    root.querySelector('[name="answer"]')?.focus();
  };
  render();
}
