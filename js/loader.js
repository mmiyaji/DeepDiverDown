import { lab } from './lab.js';
import { language, ui } from './ui-language.js';
import { fetchLocalized } from './localized-assets.js';
/* モデルの読み込み：リポジトリのモデル（registry.json）と、ブラウザに読み込んだローカルのモデル */
const LOCAL = 'ddd.local';      // 読み込んだ YAML（最大 5 件）
const DESIGNS = 'ddd.designs'; // 要件定義・設計モードの下書き
const CMP = 'ddd.compare.';     // モデルごとの比較対象 YAML

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* noop */ } },
};
// 追加・更新したモデルが古いキャッシュで隠れないよう、毎回サーバーに再検証させる
const text = async (p, localized = false) => { const r = await (localized ? fetchLocalized : fetch)(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.text(); };

/* 最低限の形をチェック。問題があればメッセージの配列を返す */
export function validate(m) {
  const e = [];
  if (!m || typeof m !== 'object') return [ui('YAML の最上位がオブジェクトではありません', 'The YAML document must contain a top-level object.')];
  if (!m.name) e.push(ui('name がありません', 'Missing name.'));
  if (!Array.isArray(m.tiers) || !m.tiers.length) e.push(ui('tiers（フロア）がありません', 'Missing tiers (floors).'));
  if (!m.nodes || typeof m.nodes !== 'object') e.push(ui('nodes がありません', 'Missing nodes.'));
  if (!Array.isArray(m.links)) e.push(ui('links がありません', 'Missing links.'));
  if (e.length) return e;
  const tiers = new Set(m.tiers.map(t => t.id));
  for (const [id, n] of Object.entries(m.nodes)) if (!tiers.has(n.tier)) e.push(ui(`nodes.${id}.tier「${n.tier}」が tiers にありません`, `nodes.${id}.tier references “${n.tier}”, which is not listed in tiers.`));
  for (const l of m.links) if (!m.nodes[l.from] || !m.nodes[l.to]) e.push(ui(`links.${l.id} の from / to が nodes にありません`, `links.${l.id} references a from or to endpoint that is missing from nodes.`));
  return e;
}

export const loadDesignDrafts = () => store.get(DESIGNS, {});
export function saveDesignDraft(draft) {
  return store.set(DESIGNS, { ...loadDesignDrafts(), [draft.id]: draft });
}

export async function loadRegistry() {
  const paths = await Promise.all([
    text('models/registry.json', true),
    language() === 'en' ? text('models/registry.json') : null,
  ]);
  const sources = new Map(paths[1] ? JSON.parse(paths[1]).map(entry => [entry.id, entry]) : []);
  const reg = JSON.parse(paths[0]).map(entry => {
    const source = sources.get(entry.id);
    return source ? { ...entry, sourceName: source.name, sourceTags: source.tags || [], sourceReferenceKind: source.reference?.kind ?? null } : entry;
  });
  const local = store.get(LOCAL, []).map(x => ({ id: x.id, local: true, name: x.name }));
  const designs = Object.values(loadDesignDrafts()).filter(d => d.opened)
    .map(d => ({ id: d.id, name: d.model.name, design: true }));
  return [...reg, ...local, ...designs];
}

export async function loadEntry(entry) {
  if (entry.design) {
    const draft = loadDesignDrafts()[entry.id];
    return { model: Layout.apply(draft.model), actual: null, docs: await loadDocs(draft.model) };
  }
  if (entry.local) {
    const x = store.get(LOCAL, []).find(y => y.id === entry.id);
    return { model: Layout.apply(jsyaml.load(x.yaml)), actual: null, docs: {} };
  }
  const model = Layout.apply(jsyaml.load(await text(`models/${entry.id}/model.yaml`, Boolean(entry.reference))));
  const needsSourceLabels = entry.reference && language() === 'en' && lab('layout-layers') && model.implementations?.some(i => i.layout3d);
  const [actual, docs, sourceModel] = await Promise.all([
    entry.actual ? text(`models/${entry.id}/actual.yaml`).then(raw => jsyaml.load(raw)) : null,
    loadDocs(model, Boolean(entry.reference)),
    needsSourceLabels ? text('models/' + entry.id + '/model.yaml').then(raw => jsyaml.load(raw)) : null,
  ]);
  return { model, actual, docs, sourceModel };
}

export async function loadDocs(model, localized = false) {
  const docs = {};
  for (const src of model.sources || []) { try { docs[src] = Analyze.parseSections(await text(src, localized)); } catch { /* 設計書がない */ } }
  return docs;
}

/* YAML テキストをローカルモデルとして保存し、ID を返す */
export function saveLocal(yamlText, fileName) {
  const model = jsyaml.load(yamlText), errors = validate(model);
  if (errors.length) return { errors };
  const id = 'local-' + Date.now().toString(36);
  const list = [{ id, name: `${model.name}（${fileName}）`, yaml: yamlText }, ...store.get(LOCAL, [])].slice(0, 5);
  return store.set(LOCAL, list) ? { id } : { errors: [ui('ブラウザに保存できませんでした（容量やプライベートモードを確認してください）', 'Could not save in the browser. Check storage availability or private browsing settings.')] };
}
export function removeLocal(id) { store.set(LOCAL, store.get(LOCAL, []).filter(x => x.id !== id)); }

/* 比較対象：ユーザーが読み込んだもの → registry の compare の順で探す */
export async function loadCompare(key, entry) {
  const own = store.get(CMP + key, null);
  if (own) return { model: Layout.apply(jsyaml.load(own.yaml)), label: own.label, own: true };
  if (entry.compare) return { model: Layout.apply(jsyaml.load(await text(entry.compare.path))), label: entry.compare.label, own: false };
  return null;
}
export function saveCompare(key, yamlText, fileName) {
  const model = jsyaml.load(yamlText), errors = validate(model);
  if (errors.length) return { errors };
  return store.set(CMP + key, { yaml: yamlText, label: fileName }) ? {} : { errors: [ui('ブラウザに保存できませんでした', 'Could not save in the browser.')] };
}
export function clearCompare(key) { store.del(CMP + key); }
