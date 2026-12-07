import { NODE_KINDS } from './node-kinds.js';

const kinds = {
  requirements: ['usecase', 'rule', 'nfr'],
};
const prefix = { requirements: 'req-', nodes: 'node-', links: 'link-' };
const clean = value => typeof value === 'string' ? value.trim().slice(0, 2000) : '';
const list = value => Array.isArray(value) ? value.slice(0, 30) : [];
const references = (value, known) => [...new Set(list(value).filter(id => known.has(id)))];

export function isUndecided(answer) {
  return /^未定[。！!\s]*$/.test(answer.trim());
}

// 段落にならない行：箇条書き・引用・区切り線・表の区切り行
const listItem = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
const thematicBreak = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const tableDelimiter = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
// front matter の行：「キー: 値」、字下げした続き、- の項目、# のコメント
const yamlKey = /^[^\s#-][^:]*:(?:[ \t]|$)/;
const yamlOther = /^(?:[ \t]+\S|-(?:[ \t]|$)|#)/;
// 節の名前は画面と根拠の表示に使うため、長い段落の見出しは 60 文字で切る
const clip = title => {
  const chars = Array.from(title);
  return chars.length > 60 ? chars.slice(0, 59).join('') + '…' : title;
};

export function indexDesignDocument(document, filename = '貼り付けた設計書') {
  const lines = document.split('\n');
  const sections = [];
  // 1 行目の --- から次の --- までが YAML の形のときだけ front matter とみなし、見出しを探さない
  let skip = 0;
  if (/^---[ \t]*$/.test(lines[0])) {
    const close = lines.findIndex((line, index) => index > 0 && /^(?:---|\.\.\.)[ \t]*$/.test(line));
    const body = close > 0 ? lines.slice(1, close).filter(line => line.trim()) : [];
    if (body.some(line => yamlKey.test(line)) && body.every(line => yamlKey.test(line) || yamlOther.test(line))) skip = close + 1;
  }
  // setext 見出し（下線の --- や ===）は、直前が段落のときだけ見出しになる。
  // 箇条書き・引用に続く行は、空行までその続きとして扱い、段落を始めない
  let fence, comment = false, paragraph, table = false, container = false;
  for (const [index, line] of lines.entries()) {
    if (index < skip) continue;
    const marker = line.match(/^ {0,3}([`]{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      continue;
    }
    // HTML のコメントは --> の行まで本文として扱わない
    if (comment) {
      if (line.includes('-->')) comment = false;
      continue;
    }
    if (marker) { fence = marker[1]; paragraph = undefined; table = container = false; continue; }
    const open = line.match(/^ {0,3}<!--/);
    if (open) {
      comment = !line.includes('-->', open[0].length);
      paragraph = undefined;
      table = container = false;
      continue;
    }
    if (!line.trim()) { paragraph = undefined; table = container = false; continue; }
    const heading = line.match(/^ {0,3}#{1,6}[ \t]+(.+?)\s*$/);
    if (heading) {
      sections.push({ title: clip(heading[1].replace(/[ \t]+#+$/, '')), start: index + 1 });
      paragraph = undefined;
      table = container = false;
      continue;
    }
    if (table) continue;
    if (line.includes('|') && tableDelimiter.test(line)) { paragraph = undefined; table = true; continue; }
    if (paragraph && /^ {0,3}(?:=+|-+)[ \t]*$/.test(line)) {
      sections.push({ title: clip(paragraph.title), start: paragraph.start + 1 });
      paragraph = undefined;
      continue;
    }
    if (thematicBreak.test(line)) { paragraph = undefined; container = false; continue; }
    if (listItem.test(line) || /^ {0,3}>/.test(line)) { paragraph = undefined; container = true; continue; }
    if (container) continue;
    if (paragraph) paragraph.title += ' ' + line.trim();
    else if (!/^(?: {4}|\t)/.test(line)) paragraph = { title: line.trim(), start: index };
  }
  // 最初の見出しより前に本文があるときだけ「見出しなし」の節を作る
  const first = sections[0]?.start ?? lines.length + 1;
  if (first > 1 && lines.slice(0, first - 1).some(line => line.trim())) sections.unshift({ title: '見出しなし', start: 1 });
  if (!sections.length) sections.push({ title: '見出しなし', start: 1 });
  for (const [index, section] of sections.entries()) {
    section.end = (sections[index + 1]?.start ?? lines.length + 1) - 1;
  }

  // 行頭の位置から二分探索で行番号を求め、同じ引用の位置は使い回す
  const starts = [0];
  for (let offset = document.indexOf('\n'); offset >= 0; offset = document.indexOf('\n', offset + 1)) starts.push(offset + 1);
  const lineAt = offset => {
    let low = 0, high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
  const found = new Map();
  function locate(quote) {
    if (!quote) return undefined;
    if (!found.has(quote)) {
      const offset = document.indexOf(quote);
      found.set(quote, offset < 0 || document.indexOf(quote, offset + 1) >= 0 ? undefined
        : { start: lineAt(offset), end: lineAt(offset + quote.length - 1) });
    }
    const position = found.get(quote);
    if (!position) return undefined;
    const { start, end } = position;
    const section = Math.max(0, sections.findLastIndex(item => item.start <= start));
    return { start, end, section, evidence: { type: 'doc',
      ref: 'inline:' + encodeURIComponent(filename) + '#L' + start + '-L' + end,
      at: [filename, sections[section].title, start + '–' + end + ' 行'].join('｜'), quote } };
  }
  return { filename, lines, sections, locate };
}

export function applyInterview(draft, proposal, { approved = false, document, source } = {}) {
  const { model, interview } = draft;
  const owned = interview.owned ||= {};
  let changes = 0;
  function apply(section, make, duplicate) {
    const items = model[section];
    for (const entry of list(proposal?.[section])) {
      const id = entry?.id;
      if (typeof id !== 'string') continue;
      const index = section === 'nodes' ? -1 : items.findIndex(item => item.id === id);
      const current = section === 'nodes' ? (Object.hasOwn(items, id) ? items[id] : undefined) : items[index];
      if (!current && (!id.startsWith(prefix[section]) || !/^[a-z][a-z0-9-]{2,63}$/.test(id))) continue;
      if (current && document !== undefined) continue;
      // AI が生成したときの値と一致する項目だけを更新する。削除された項目も復元しない。
      if ((!approved && current ? owned[id] !== JSON.stringify(current) : !current && Object.hasOwn(owned, id))) continue;
      const quote = typeof entry.quote === 'string' ? entry.quote.trim() : '';
      const location = source?.locate(quote);
      if (document !== undefined && (source ? !location : !quote || !document.includes(quote))) continue;
      const next = make(entry, current);
      if (next && document !== undefined) next.evidence = [location?.evidence ?? { type: 'doc', ref: 'inline:取り込み資料', quote }];
      if (!next || duplicate(next, id)) continue;
      if (section === 'nodes') items[id] = next;
      else if (index >= 0) items[index] = next;
      else items.push(next);
      owned[id] = JSON.stringify(next);
      if (!current || owned[id] !== JSON.stringify(current)) changes++;
    }
  }
  apply('nodes', (n, current) => {
    const label = clean(n.label);
    if (!label || (!Object.hasOwn(NODE_KINDS, n.kind) && n.kind !== current?.kind) || !model.tiers.some(t => t.id === n.tier)) return null;
    const next = { ...current, label, kind: n.kind, tier: n.tier, description: clean(n.description), status: 'claim' };
    if (Number.isSafeInteger(n.replicas) && n.replicas > 0) next.replicas = n.replicas;
    if (Array.isArray(n.az) && n.az.length) next.az = n.az.map(clean).filter(Boolean);
    if (['private', 'public'].includes(n.subnet)) next.subnet = n.subnet;
    return next;
  }, (n, id) => Object.entries(model.nodes).some(([key, other]) => key !== id && other.label === n.label));

  apply('links', (l, current) => {
    if (typeof l.from !== 'string' || typeof l.to !== 'string' ||
        !Object.hasOwn(model.nodes, l.from) || !Object.hasOwn(model.nodes, l.to) ||
        l.from === l.to || typeof l.sync !== 'boolean') return null;
    const next = { ...current, id: l.id, from: l.from, to: l.to, sync: l.sync, label: clean(l.label), status: 'claim' };
    if (Number.isSafeInteger(l.timeoutMs) && l.timeoutMs > 0) next.timeoutMs = l.timeoutMs;
    if (Number.isSafeInteger(l.retry) && l.retry >= 0) next.retry = l.retry;
    return next;
  }, (l, id) => model.links.some(other => other.id !== id && other.from === l.from && other.to === l.to && other.sync === l.sync));

  const nodes = new Set(Object.keys(model.nodes)), links = new Set(model.links.map(l => l.id));
  apply('requirements', (q, current) => {
    const title = clean(q.title);
    if (!title || !kinds.requirements.includes(q.kind)) return null;
    return { ...current, id: q.id, title, kind: q.kind, text: clean(q.text), nodes: references(q.nodes, nodes), links: references(q.links, links), status: 'claim' };
  }, (q, id) => model.requirements.some(other => other.id !== id && other.title === q.title));

  const line = clean(proposal?.question).split(/\r?\n/, 1)[0].trim();
  const question = line.match(/^.*?[？?]/)?.[0] || line;
  interview.question = interview.history.some(turn => turn.question === question) ? '' : question;
  interview.inProgress = false;
  return changes;
}
