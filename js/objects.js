import { ui } from './ui-language.js';
import { NODE_KINDS, SHAPE_OVERRIDES, nodeGlyph } from './node-kinds.js';
import { loadServiceIcons } from './service-icons.js';
import { applyAppearance, loadSettings } from './settings.js';

const settings = loadSettings();
applyAppearance(settings);
const iconsReady = settings.officialIcons ? loadServiceIcons() : Promise.resolve({});

const form = document.querySelector('.objects-search');
const query = document.querySelector('#objects-query');
const clear = document.querySelector('#objects-clear');
const status = document.querySelector('#objects-count');
const catalog = window.Catalog;
const sampleDialog = document.querySelector('#objects-sample-dialog');
const sampleModes = [['2d', '2Dカード', '2D card'], ['3d', '3D立体', '3D model']];
const objectCopy = {
  actor: ["Actor","A person or role that interacts with the system, such as a user, operator, or approver."],
  client: ["Client","A web client, CLI, SDK, or other requester."],
  service: ["Service","An API or processing capability used by other components."],
  worker: ["Worker","A process that executes jobs or tasks."],
  external: ["External system","A connected system outside the model’s administrative boundary."],
  lb: ["Load balancer","An entry point that selects destinations and distributes requests or connections."],
  cdn: ["CDN","Delivers content from edge locations."],
  gateway: ["Gateway","Accepts requests across an administrative boundary and forwards them for internal processing."],
  host: ["Host","A physical machine, virtual machine, or runtime for processes or containers."],
  scheduler: ["Scheduler","Decides where or when queued tasks run."],
  db: ["Data store","Persists data and provides an interface to query, read, or write it."],
  cache: ["Cache","Temporarily holds values or computed results for reuse."],
  queue: ["Queue or log","Holds pending tasks or ordered events."],
  segment: ["File section","A section within a file, such as a block, row group, or metadata region."],
  catalog: ["Catalog","A registry for registering, finding, and resolving assets, schemas, or tables."],
  file: ["File or artifact","An individual artifact, such as a manifest, configuration file, or output file."],
  table: ["Table","Tabular data such as a fact table, dimension table, or aggregate."],
  policy: ["Policy","Conditions that allow access or deployment, or a component that enforces them."],
  workflow: ["Workflow control","Coordinates job dependencies, state transitions, and retries."],
  monitor: ["Monitoring and observability","Collects, aggregates, and displays logs, metrics, and traces."],
  plug: ["Plug","Highlights an input, output, or connection point."],
  crate: ["Crate","Represents a bundle such as a collection of files or packages."],
};
const serviceCopy = {
  "motherduck:storage": "MotherDuck storage",
  "airbyte:declarative-source": "Airbyte declarative source",
  "aws:approval": "Manual approval",
  "gcp:knowledgecatalog": "Knowledge Catalog (formerly Dataplex Universal Catalog)",
  "onprem:fw": "Firewall",
  "onprem:router": "Router",
  "onprem:vpn": "VPN appliance",
  "onprem:lb": "Load balancer",
  "onprem:server": "Physical server",
  "onprem:vm": "Virtual machine",
  "onprem:db": "Database",
  "onprem:storage": "Storage",
  "onprem:mq": "Message queue",
  "onprem:batch": "Batch server",
};
const displayObject = info => ui(info.label, objectCopy[info.id]?.[0]);
const displayDescription = info => ui(info.description, objectCopy[info.id]?.[1]);
const displayService = service => ui(service.name, serviceCopy[service.id]);
const displayAbbr = service => service.id === 'aws:approval' ? ui(service.abbr, 'Approval') : service.abbr;
const serviceSamples = { box: 'service', cyl: 'db', queue: 'queue' };

const kinds = Object.entries(NODE_KINDS).map(([id, info]) => ({ id, ...info }));
const shapes = Object.entries(SHAPE_OVERRIDES).map(([id, info]) => ({ id, ...info }));
const services = Object.entries(catalog.SERVICES).flatMap(([provider, entries]) =>
  Object.keys(entries).map(key => catalog.lookup(`${provider}:${key}`))
).sort((a, b) => a.providerLabel.localeCompare(b.providerLabel, 'ja') || a.name.localeCompare(b.name, 'ja'));

function element(tag, content, className) {
  const el = document.createElement(tag);
  if (content) el.textContent = content;
  if (className) el.className = className;
  return el;
}

function symbol(shape, kind) {
  const el = element('span', '', 'objects-symbol');
  el.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');
  // The shared renderer only returns fixed glyph markup.
  svg.innerHTML = nodeGlyph(shape, kind);
  el.append(svg);
  return el;
}

function sampleImage(id, mode, alt, lazy = false) {
  const img = element('img');
  img.src = `docs/object-samples/${mode}-${id}.png`;
  img.alt = alt;
  img.width = mode === '2d' ? 328 : 672;
  img.height = mode === '2d' ? 176 : 392;
  img.decoding = 'async';
  if (lazy) img.loading = 'lazy';
  return img;
}

function preview(id, name, serviceId) {
  const compact = Boolean(serviceId);
  const cell = element('td', '', compact ? 'objects-preview-cell objects-preview-compact' : 'objects-preview-cell');
  cell.setAttribute('role', 'cell');
  const button = element('button', '', 'objects-preview');
  button.type = 'button';
  let title = compact ? ui(name + 'の形状見本', name + ' shape sample') : ui(name + 'の画像サンプル', name + ' image sample');
  let officialIcon;
  button.setAttribute('aria-label', ui(title + 'を拡大', 'Enlarge ' + title));
  const modes = compact ? sampleModes.slice(1) : sampleModes;
  for (const [mode, caption, englishCaption] of modes) {
    const item = element('span', '', 'objects-preview-item');
    item.append(sampleImage(id, mode, '', true));
    if (!compact) item.append(element('span', ui(caption, englishCaption)));
    button.append(item);
  }
  if (compact) {
    iconsReady.then(icons => {
      if (!icons[serviceId] || !button.isConnected) return;
      const item = button.firstElementChild;
      const icon = element('img', '', 'objects-service-icon-pending');
      icon.alt = '';
      icon.loading = 'lazy';
      icon.addEventListener('load', () => {
        officialIcon = icon.src;
        title = ui(name + 'の公式アイコン', name + ' official icon');
        button.setAttribute('aria-label', ui(title + 'を拡大', 'Enlarge ' + title));
        icon.classList.remove('objects-service-icon-pending');
        icon.classList.add('objects-service-icon');
        item.replaceChildren(icon);
      }, { once: true });
      icon.addEventListener('error', () => icon.remove(), { once: true });
      icon.src = icons[serviceId];
      item.append(icon);
    });
  }
  button.addEventListener('click', () => {
    sampleDialog.querySelector('h2').textContent = title;
    const images = sampleModes.map(([mode, caption, englishCaption]) => {
      const figure = element('figure');
      figure.append(element('figcaption', compact ? ui(caption + 'の形状見本', englishCaption + ' shape sample') : ui(caption, englishCaption)),
        sampleImage(id, mode, NODE_KINDS[id] ? displayObject({ ...NODE_KINDS[id], id }) : name));
      return figure;
    });
    if (officialIcon) {
      const figure = element('figure', '', 'objects-official-figure');
      const icon = element('img', '', 'objects-service-icon');
      icon.alt = ui(name + 'の公式アイコン', name + ' official icon');
      icon.src = officialIcon;
      figure.append(element('figcaption', ui('公式アイコン')), icon);
      images.unshift(figure);
    }
    sampleDialog.querySelector('#objects-sample-figures').replaceChildren(...images);
    sampleDialog.showModal();
  });
  cell.append(button);
  return cell;
}

function objectRow(info, showExample) {
  const row = element('tr');
  const title = element('th');
  row.setAttribute('role', 'row');
  title.setAttribute('role', 'rowheader');
  title.scope = 'row';
  const key = element('div', '', 'objects-kind');
  const label = displayObject(info);
  const name = element('span', label);
  name.append(element('code', info.id));
  key.append(symbol(info.shape || info.id, showExample ? info.id : undefined), name);
  title.append(key);
  const description = element('td', displayDescription(info));
  description.setAttribute('role', 'cell');
  row.append(title, preview(info.id, label), description);
  if (showExample) {
    const example = element('td');
    example.className = 'objects-example';
    example.setAttribute('role', 'cell');
    if (info.example) {
      const link = element('a', ui('図を開く'));
      link.href = './#/m/' + encodeURIComponent(info.example) + '/struct';
      link.setAttribute('aria-label', ui(info.label + 'の使用例の図を開く', 'Open an example diagram for ' + label));
      example.append(link);
    } else {
      example.textContent = '—';
    }
    row.append(example);
  }
  return row;
}

function displayProvider(service) {
  if (service.provider === 'onprem') return ui(service.providerLabel, 'On-premises');
  if (service.provider === 'oss') return ui(service.providerLabel, 'Open-source software');
  return service.providerLabel;
}

function serviceRow(service) {
  const row = element('tr');
  const name = element('th', '', 'objects-service-name');
  name.scope = 'row';
  const display = element('div', '', 'objects-kind');
  const label = displayService(service);
  display.append(symbol(service.shape || 'box'), element('span', label));
  name.append(display);
  const value = element('td');
  const shape = serviceSamples[service.shape] || serviceSamples.box;
  value.append(element('span', displayProvider(service)), element('code', service.id));
  row.append(name, preview(shape, label, service.id), value);
  return row;
}

function showRows(sectionId, pool, needles, searchable, rowFor) {
  const matches = pool.filter(item => {
    const content = searchable(item).filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
    return needles.every(needle => content.includes(needle));
  });
  const section = document.getElementById(sectionId);
  section.querySelector('tbody').replaceChildren(...matches.map(rowFor));
  section.querySelector('table').hidden = !matches.length;
  section.querySelector('.objects-empty').hidden = !!matches.length;
  return matches.length;
}

function render() {
  const value = query.value.trim().normalize('NFKC').toLowerCase();
  const words = value ? value.split(/\s+/) : [];
  const objectTerms = info => [info.id, info.label, info.description, info.shape, displayObject(info), displayDescription(info)];
  const kindCount = showRows('kinds', kinds, words, objectTerms, info => objectRow(info, true));
  const shapeCount = showRows('shapes', shapes, words, objectTerms, info => objectRow(info, false));
  const serviceCount = showRows('services', services, words,
    service => [service.id, service.name, service.abbr, service.providerLabel, displayProvider(service), displayService(service), displayAbbr(service)], serviceRow);
  clear.disabled = !query.value;
  status.textContent = ui(`部品の種類 ${kindCount} 件 · 形状 ${shapeCount} 件 · サービス ${serviceCount} 件`, `${kindCount} component types · ${shapeCount} shapes · ${serviceCount} services`);
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('reset', event => {
  event.preventDefault();
  query.value = '';
  render();
  query.focus();
});
query.addEventListener('input', render);
document.addEventListener('ddd-languagechange', render);
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '/' && !document.activeElement.matches('input, textarea, select, [contenteditable]')) {
    event.preventDefault();
    query.focus();
  }
  if (event.key === 'Escape' && document.activeElement === query && query.value) form.reset();
});

render();

document.addEventListener('ddd-languagechange', render);
