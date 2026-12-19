import { taxonomyLabel, taxonomyLabels } from './reference-taxonomy.js';
import { fetchLocalized, reloadLocalizedContent } from './localized-assets.js';
import { ui } from './ui-language.js';
import { enhanceSelect } from './dropdown.js';
import { drawThumbnail } from './home-thumbnail.js';
const $ = id => document.getElementById(id);
const site = $('site');
const notice = $('notice');
const consentKey = 'deepdiverdown-notice-consent-v1';

let accepted = false;
try { accepted = sessionStorage.getItem(consentKey) === 'accepted'; } catch { /* Storage may be unavailable. */ }
if (!accepted) {
  notice.hidden = false;
  site.inert = true;
  $('accept-notice').focus();
}
$('accept-notice').addEventListener('click', () => {
  try { sessionStorage.setItem(consentKey, 'accepted'); } catch { /* Continue without persistence. */ }
  notice.hidden = true;
  site.inert = false;
});
notice.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = [...notice.querySelectorAll('button')].filter(el => !el.disabled);
  const first = controls[0], last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
const modelCache = new Map();
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer.unobserve(entry.target);
    const { modelId } = entry.target.dataset;
    if (!modelCache.has(modelId)) {
      const request = fetchLocalized(`models/${encodeURIComponent(modelId)}/model.yaml`, { cache: 'no-cache' })
        .then(response => { if (!response.ok) throw new Error('model unavailable'); return response.text(); })
        .then(raw => Layout.apply(jsyaml.load(raw)))
        .catch(error => { modelCache.delete(modelId); throw error; });
      modelCache.set(modelId, request);
    }
    modelCache.get(modelId).then(model => {
      if (entry.target.isConnected) drawThumbnail(entry.target, model);
    }).catch(() => { entry.target.textContent = ui('プレビューを読み込めませんでした'); });
  }
}, { rootMargin: '150px' });
const compactCount = n => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/.0$/, '') + 'k' : n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n);
let stats = null;
const productOf = new Map();
const roleOf = new Map();
const starsOf = entry => stats?.products?.[productOf.get(entry.id)]?.stars ?? -1;
function card(entry) {
  const a = element('a', 'card');
  a.href = `index.html#/m/${encodeURIComponent(entry.id)}/struct`;
  const title = element('div', 'card-title');
  title.append(element('h3', '', entry.name), element('p', '', entry.description));
  const content = element('div', 'card-preview', ui('構成図を読み込み中…'));
  content.dataset.modelId = entry.id;
  content.setAttribute('aria-hidden', 'true');
  observer.observe(content);
  const bottom = element('div', 'card-bottom');
  const stars = starsOf(entry);
  bottom.append(element('span', '', [taxonomyLabel('domain', entry.domain), taxonomyLabel('category', entry.category)].filter(Boolean).join(' / ')));
  if (stars >= 0) { const s = element('span', 'card-star', '★ ' + compactCount(stars)); s.title = ui(`GitHub スター数（${stats.fetchedAt} 時点）`, `GitHub stars as of ${stats.fetchedAt}`); bottom.append(s); }
  bottom.append(element('span', '', ui('構成図を開く →')));
  a.append(title, content, bottom);
  return a;
}
let entries = [];
let showAll = false;
let loading = true;
const featured = ['spark', 'kafka', 'spark-streaming', 'flink', 'apache-iceberg', 'databricks', 'snowflake', 'kubernetes', 'monitoring-datadog', 'analytics-agent', 'slack-real-time-messaging', 'autoware-autonomous-driving'];
function render() {
  if (loading) return;
  observer.disconnect();
  const query = $('search').value.trim().toLocaleLowerCase();
  const domain = $('domain').value;
  const matching = entries.filter(entry => (!domain || entry.domain === domain) && [entry.name, entry.description, entry.domain, entry.category, taxonomyLabel('domain', entry.domain), taxonomyLabel('category', entry.category), ...(entry.tags || []), ...taxonomyLabels('tags', entry.tags || [])].join(' ').toLocaleLowerCase().includes(query));
  // 代表例では、同じ製品の図は概要（基本）の 1 枚だけにする
  const picked = matching.filter(entry => featured.includes(entry.id));
  const overviews = new Set(picked.filter(entry => roleOf.get(entry.id) === 'overview').map(entry => productOf.get(entry.id)));
  const filtered = !showAll && !query && !domain ? picked.filter(entry => roleOf.get(entry.id) === 'overview' || !overviews.has(productOf.get(entry.id))) : matching;
  let sortKey = 'stars'; try { sortKey = sessionStorage.getItem('ddd.homeSort') || 'stars'; } catch { /* 既定を使う */ }
  const shown = sortKey === 'stars' && stats ? [...filtered].sort((a, b) => starsOf(b) - starsOf(a) || (roleOf.get(b.id) === 'overview') - (roleOf.get(a.id) === 'overview')) : filtered;
  $('sort').value = sortKey; $('sort')._dd?.sync();
  $('cards').replaceChildren(...shown.map(card));
  $('count').textContent = !showAll && !query && !domain ? ui(`代表例 ${filtered.length} 件 / 全 ${entries.length} 件`, `Featured: ${filtered.length} of ${entries.length}`) : ui(`${filtered.length} 件のリファレンス`, `${filtered.length} references`);
  $('empty').hidden = filtered.length > 0;
  $('show-all').hidden = !!query || !!domain;
  $('show-all').textContent = showAll ? ui('代表例に戻す') : ui('すべてのリファレンスを表示');
  $('show-all').setAttribute('aria-expanded', String(showAll));
}
async function loadEntries() {
  loading = true;
  $('loading').hidden = false;
  $('load-error').hidden = true;
  $('empty').hidden = true;
  $('show-all').hidden = true;
  $('count').textContent = ui('読み込み中…');
  $('cards').setAttribute('aria-busy', 'true');
  try {
    const response = await fetchLocalized('models/research-index.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Reference index unavailable');
    const data = await response.json();
    if (!Array.isArray(data.entries)) throw new Error('Invalid reference index');
    entries = data.entries;
    const [registry, ossStats] = await Promise.all([
      fetchLocalized('models/registry.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []),
      fetch('models/oss-stats.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
    ]);
    stats = ossStats;
    for (const item of registry) if (item.reference?.product) { productOf.set(item.id, item.reference.product); roleOf.set(item.id, item.reference.role); }
    $('sort-label').hidden = !stats;
    enhanceSelect($('sort'));
    $('domain').replaceChildren(element('option', '', ui('すべて')));
    $('domain').firstElementChild.value = '';
    [...new Set(entries.map(entry => entry.domain).filter(Boolean))].sort().forEach(domain => {
      const option = element('option', '', taxonomyLabel('domain', domain));
      option.value = domain;
      $('domain').append(option);
    });
    enhanceSelect($('domain'))?.sync();
    try {
      const savedView = JSON.parse(sessionStorage.getItem('ddd.homeLocaleView'));
      sessionStorage.removeItem('ddd.homeLocaleView');
      if (savedView) { $('search').value = savedView.query; $('domain').value = savedView.domain; $('domain')._dd?.sync(); showAll = Boolean(savedView.showAll); }
    } catch { /* Continue with default filters. */ }
    loading = false;
    render();
  } catch {
    $('count').textContent = ui('読み込みエラー');
    $('load-error').hidden = false;
  } finally {
    $('loading').hidden = true;
    $('cards').setAttribute('aria-busy', 'false');
  }
}
loadEntries();
$('retry-load').addEventListener('click', loadEntries);
$('search').addEventListener('input', render);
$('domain').addEventListener('change', render);
$('sort').addEventListener('change', () => { try { sessionStorage.setItem('ddd.homeSort', $('sort').value); } catch { /* 保持できなくても動く */ } render(); });
$('show-all').addEventListener('click', () => { showAll = !showAll; render(); });

document.addEventListener('ddd-languagechange', () => {
  for (const option of $('domain').options) option.textContent = option.value ? taxonomyLabel('domain', option.value) : ui('すべて');
  $('domain')._dd?.sync();
  if (loading) $('count').textContent = $('load-error').hidden ? ui('読み込み中…') : ui('読み込みエラー');
  else render();
});

reloadLocalizedContent(() => {
  try { sessionStorage.setItem('ddd.homeLocaleView', JSON.stringify({ query: $('search').value, domain: $('domain').value, showAll })); } catch {}
});
