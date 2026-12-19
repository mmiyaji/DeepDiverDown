import { ui } from './ui-language.js';
/* 初期表示の状態を、モデルと図の準備が終わるまでビュー内に示す。 */
(() => {
  const overlay = document.getElementById('viewer-loading');
  const title = document.getElementById('viewer-loading-title');
  const detail = document.getElementById('viewer-loading-detail');
  const retry = document.getElementById('viewer-loading-retry');
  const view = document.getElementById('view');
  let pending = true;
  let copy = ['モデルを読み込んでいます', 'Loading model', '構成情報を取得しています。しばらくお待ちください。', 'Fetching the diagram. Please wait.'];
  function renderCopy() {
    title.textContent = ui(copy[0], copy[1]);
    detail.textContent = ui(copy[2], copy[3]);
  }
  document.addEventListener('ddd-languagechange', renderCopy);
  view.setAttribute('aria-busy', 'true');
  retry.addEventListener('click', () => location.reload());
  function fail() {
    if (!pending) return;
    pending = false;
    view.setAttribute('aria-busy', 'false');
    overlay.classList.add('is-error');
    copy = ['構成図を読み込めませんでした', 'Could not load the diagram', '通信状態を確認して、もう一度お試しください。', 'Check your connection and try again.'];
    renderCopy();
    retry.hidden = false;
  }
  window.addEventListener('error', fail);
  window.addEventListener('unhandledrejection', fail);
  window.viewerLoading = {
    drawing() {
      if (!pending) return;
      copy = ['構成図を組み立てています', 'Building the diagram', '部品と接続を配置しています。', 'Laying out components and connections.'];
      renderCopy();
    },
    ready() {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!pending) return;
        pending = false;
        view.setAttribute('aria-busy', 'false');
        overlay.hidden = true;
      }));
    },
  };
})();
