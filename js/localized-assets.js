import { language } from './ui-language.js';

const ROOT = new URL('../', import.meta.url);
const PUBLIC_CONTENT = /^(?:models\/(?:registry\.json|research-index\.json|[a-z0-9-]+\/model\.yaml)|docs\/[a-z0-9-]+\.md)$/;
let manifest;

export function localizablePath(path) {
  const relative = String(path).replace(/^\.\//, '');
  return PUBLIC_CONTENT.test(relative) ? relative : null;
}

async function englishFiles() {
  return manifest ??= (async () => {
    try {
      const result = await fetch(new URL('locales/en/manifest.json', ROOT), { cache: 'no-cache' });
      if (!result.ok) return new Set();
      const { files } = await result.json();
      return new Set(Array.isArray(files) ? files.filter(f => localizablePath(f) === f) : []);
    } catch { return new Set(); }
  })();
}

export async function hasEnglishContent() {
  return (await englishFiles()).size > 0;
}

export async function fetchLocalized(path, options, locale = language()) {
  const relative = localizablePath(path);
  if (locale === 'en' && relative && (await englishFiles()).has(relative)) {
    const url = new URL('locales/en/' + relative, ROOT);
    // The English manifest is bundled at build time. An advertised asset that
    // cannot be fetched is an error, not a silent switch to Japanese.
    return fetch(url, options);
  }
  return fetch(path, options);
}

let requestId = 0;
export function reloadLocalizedContent(prepare) {
  document.addEventListener('ddd-languagechange', async () => {
    const id = ++requestId;
    if (await hasEnglishContent() && id === requestId) {
      prepare?.();
      location.reload();
    }
  });
}
