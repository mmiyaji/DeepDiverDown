import { extraUiTranslations } from './ui-language-extra.js';

// App-owned UI strings. Built-in reference content is localized separately.
export const LANGUAGE_KEY = 'ddd.uiLanguage';
const translations = new Map(`
DeepDiverDown | リファレンス	DeepDiverDown | References
DeepDiverDown トップページ	DeepDiverDown home
2D の構成図全体	Entire 2D diagram
2D 接続図	2D connections
3D のフロア間隔を広げる	Increase floor spacing in 3D
3D 配置図	3D layout
GitHub スター数の順	GitHub stars
PNG 画像	PNG image
SVG（全体）	SVG (entire diagram)
YAML をドロップして読み込む	Drop a YAML file to open it
YAML を開く	Open YAML
このページの目次	On this page
この図の分類（モデルの切り替えは Ctrl+K）	Diagram category (Ctrl+K to switch models)
この製品の特徴と、同じ分類の製品との違い	Product features and differences from related products
参考にしたサイト：	Inspired by:\u00a0
。本サイトは独立した個人サイトです。	. This site is independently maintained.
ご利用にあたって	Before you continue
すべて	All
すべてのリファレンスを表示	Show all references
すべての領域	All areas
その他	Other
その他の図の操作	More diagram controls
その他の操作	More actions
もう一度読み込む	Try again
アイコン・形状見本	Icon and shape samples
オブジェクト一覧	Objects
オブジェクト一覧を検索	Search objects
キーワード	Keyword
クリア	Clear
サイト情報	About
サービス	Services
シナリオ	Scenario
シナリオを選択	Select a scenario
スクロールで移動 · 技術を選択して関連を強調	Scroll to pan · Select a technology to highlight its connections
データの見取り図	Data map
ドラッグ	Drag
ドラッグで回転（R）	Drag to rotate (R)
ドラッグで移動（M）	Drag to pan (M)
ドラッグの操作	Drag controls
ナビゲーション	Navigation
ナレッジグラフ	Knowledge graph
ナレッジグラフ | DeepDiverDown	Knowledge graph | DeepDiverDown
ビュー	View
ビューの切り替え（V）	Switch views (V)
フロア	Floors
フロアと境界を見る（D で切替）	See floors and boundaries (D to switch)
フロア・周辺表示・ミニマップ	Floors, neighbors, and minimap
ヘルプ	Help
ページ	Pages
モダンデータスタック 調査候補	Modern data stack research candidates
モデルを検索	Search models
モデルを検索（Ctrl+K）	Search models (Ctrl+K)
モデルを読み込んでいます	Loading model
モデル一覧	Models
モデル一覧を閉じる（[）	Close model list ([)
モデル一覧を開く（[）	Open model list ([)
モデル一覧（[）	Model list ([)
モード	Mode
リファレンス	References
リファレンスの調査一覧	Reference research
リファレンスの調査一覧 | DeepDiverDown	Reference research | DeepDiverDown
リファレンスを検索	Search references
リファレンス一覧へ移動	Skip to references
リンクをコピー	Copy link
レポート	Report
一致するサービスはありません。	No matching services.
一致する形状はありません。	No matching shapes.
一致する部品の種類はありません。	No matching component types.
一覧	Browse
一覧 ▾	Browse ▾
一覧を表示するには JavaScript を有効にしてください。	Enable JavaScript to see the list.
一覧を読み込めませんでした。通信状態を確認してください。	Could not load the list. Check your connection.
並び順	Sort by
今の視点を含む	Includes the current viewpoint
作る	Create
使用例	Examples
依存関係を追う（D で切替）	Trace dependencies (D to switch)
全体	Fit
全体が収まるように戻す	Fit the entire diagram
全体を表示	Show overview
全体ネットワーク	Full network
全体図（ミニマップ）	Minimap
全画面で比較	Compare full screen
共有・書き出し	Share and export
再読み込み	Reload
処理の流れの操作	Flow playback controls
分野	Domain
分類からたどる	Browse categories
分類の製品一覧	Products in this category
前のステップ	Previous step
収録・見直しの単位	Research updates
収録日は解説を追加したコミットの日付です。	The date is from the commit that added the write-up.
同意はこのタブのセッション中に保持されます。	Your choice is remembered for this tab's session.
名前・ID・説明で検索	Search by name, ID, or description
回転	Rotate
回転・移動と視点の設定	Rotate, pan, and adjust the viewpoint
図のオブジェクト一覧	Diagram objects
図のオブジェクト一覧 | DeepDiverDown	Diagram objects | DeepDiverDown
図の凡例と表示切替	Legend and visibility
図の概要	Diagram overview
図の概要（部品の数など）	Diagram overview (including component count)
図の種類	Diagram type
図の種類・提供形態で絞り込む	Filter by diagram type and delivery model
図の表示	Diagram display
学びたいこと	Learning goals
形状の上書き	Shape overrides
形状・ID	Shape / ID
手元のモデルを読み込む	Load a local model
技術を探す	Find a technology
技術を検索	Search technologies
技術名やキーワード	Technology or keyword
技術名や分野からリファレンスを探せます。	Find references by technology or domain.
拡大	Zoom in
提供元・指定値	Provider / value
提供形態	Delivery model
提供形態で絞り込む	Filter by delivery model
操作	Actions
操作とショートカット（?）	Controls and shortcuts (?)
文字を大きく表示し、図をスクロールして見る	Enlarge text and scroll to explore the diagram
文字を拡大	Enlarge text
斜め	Isometric
斜めから	Isometric view
既定順	Default order
最大化	Maximize
本文へ移動	Skip to content
構成図	Diagrams
構成図。部品や矢印を選択	Diagram. Select a component or connection.
構成図の2Dカードと3D立体の表示例です。画像を選ぶと拡大できます。	Examples of 2D cards and 3D shapes. Select an image to enlarge it.
構成図の一覧を読み込んでいます…	Loading diagrams…
構成図の操作	Diagram controls
構成図を全画面で表示	Show diagram full screen
構成図を画面内で最大化	Maximize diagram within the page
構成図一覧	Architecture diagrams
構成情報を取得しています。しばらくお待ちください。	Fetching the diagram. Please wait.
構成概要	Architecture overview
横	Side
横から	Side view
次のステップ	Next step
次元	Dimension
比較できる技術や、この構成の詳細図です。	Comparable technologies and detailed diagrams for this architecture.
注意事項に同意して開く	Accept and continue
点検・指摘の Markdown	Checks and findings in Markdown
用途	Purpose
画像サンプル	Image sample
真上	Top
真上から	Top view
移動	Pan
種類	Type
絞り込み	Filters
絞り込みを解除	Clear filters
縮小	Zoom out
表示	Display
表示には JavaScript が必要です。	JavaScript is required to display this page.
表示の設定	Display options
表示モード	Display mode
表示モードの切り替え（1〜）	Switch display modes (number keys)
表示中の構成図	Current diagram
表示範囲	Visible area
表示領域	Workspace
裏	Rear
裏側から	Rear view
製品の特徴	Product features
製品名、分類、キーワード	Product, category, or keyword
製品名、学習内容、実装例など	Product, learning topic, or implementation
要件定義から設計を作成・編集	Create or edit a design from requirements
視点	Viewpoint
視点の切り替え	Change viewpoint
解説	Write-up
解説と資料	Write-up and sources
解説を読み込み中です。	Loading the write-up.
解説を読み込めませんでした。調査一覧から再度開いてください。	Could not load the write-up. Open it again from Research.
設定	Settings
設計する	Design
設計・開く・書き出し・ヘルプ・設定	Design, open, export, help, and settings
該当するリファレンスがありません。検索条件を変えてお試しください。	No matching references. Try changing the search or filters.
詳細	Details
詳細パネル	Details panel
詳細パネルの開閉	Toggle details panel
詳細パネルへ移動	Skip to details
詳細パネルを閉じる	Close details panel
詳細パネルを開く	Open details panel
読み込み中…	Loading…
調査した技術を分類と比較の観点からたどります。	Explore researched technologies by category and comparison.
調査一覧	Research
調査一覧と絞り込みには JavaScript が必要です。	Enable JavaScript to browse and filter research.
調査一覧へ戻る	Back to research
調査一覧を見る →	Browse research →
調査一覧を読み込み中です。	Loading research.
調査一覧を読み込めませんでした。接続を確認し、再読み込みしてください。	Could not load research. Check your connection and reload.
調査履歴	Research history
調査済みスタック	Researched stacks
調査済みリファレンス	Researched references
選択した部品・接続の情報	Information about the selected component or connection
選択中の履歴	Selected update
選択中の部品の周辺だけ	Only neighbors of the selected component
部品の役割を保ったまま、図で使う形を指定できます。	Override the shape without changing the component's role.
部品の種類	Component types
部品・ID・根拠・モデルを検索	Search components, IDs, sources, and models
部品・ID・根拠・モデルを検索（/）	Search components, IDs, sources, and models (/)
閉じる	Close
関連する構成	Related architectures
関連をたどる	Explore connections
関連グラフ	Related graph
関連グラフを開く →	Open related graph →
領域	Area
制作・整理：mmiyaji ·	Created and curated by mmiyaji ·
DeepDiverDown は、作者（mmiyaji）個人の自己学習用のサイトです。図は理解を助けるためのモデルで、実際の構成や製品のすべてを表すものではありません。	DeepDiverDown is mmiyaji’s personal learning site. Its diagrams are learning models, not complete descriptions of real deployments or products.
掲載内容の正確性・最新性は保証しません。利用によって生じた損害について、作者は責任を負いません。設計や利用の前に、公式資料をご確認ください。	The author does not guarantee accuracy or currency and is not liable for damages from use. Consult official documentation before using this information in a design.
分類または技術を選ぶと、その周辺の関係を表示します。線は所属・比較対象を表し、製品間の依存や連携を示すものではありません。	Select a category or technology to see its neighbors. Lines show category membership or comparisons, not product dependencies or integrations.
構成図を開く →	Open diagram →
構成図を読み込み中…	Loading diagram…
プレビューを読み込めませんでした	Preview unavailable
代表例に戻す	Back to featured
読み込みエラー	Could not load
サイト情報 | DeepDiverDown	About | DeepDiverDown
サイト情報の目次	About page contents
サイトの位置付け	Purpose
参考にしたサイト	Inspiration
免責事項	Disclaimer
利用規約	Terms of use
プライバシー	Privacy
プライバシーポリシー	Privacy policy
作者	Author
ライセンス	License
更新履歴	Changelog
作者のサイト	Author’s website
GitHub リポジトリ	GitHub repository
ライブラリ	Library
サードパーティーライセンス	Third-party licenses
このサイトの目的、利用にあたっての注意事項、使用ライブラリをまとめています。	The purpose of this site, usage notes, and its libraries.
構造	Structure
障害シミュレーション	Failure simulation
指摘	Findings
メトリクス	Metrics
根拠と確度	Evidence and confidence
要件	Requirements
バージョン比較	Version comparison
論理	Logical
論理構成	Logical architecture
機能配置	Functional layout
製品に依存しない役割と流れ	Vendor-neutral roles and flows
物理構成	Physical architecture
物理サービス	Physical services
物理ネットワーク	Physical network
サービス構成	Service layout
周辺のみ	Neighbors only
❚❚ 処理の流れを停止	❚❚ Pause flow
▶ 処理の流れを再生	▶ Play flow
自分の設計	My designs
処理	Processing
保存	Storage
分析	Analytics
メタデータ	Metadata
コンテナ	Containers
運用	Operations
アプリ	Applications
車載	Automotive
設計案	Draft
ローカル	Local
詳細図	Detail diagram
データ処理	Data processing
データ保存	Data storage
分析基盤・DWH	Analytics and warehouses
メタデータ・ガバナンス	Metadata and governance
AI・新技術	AI and emerging tech
コンテナ基盤	Container platforms
運用基盤	Operations platforms
アプリケーション基盤	Application platforms
車載・エッジ	Automotive and edge
構成部品	Components
接続	Connections
ノード	Nodes
ステップ	Step
点検	Checks
合格	Pass
不合格	Fail
同期 / 非同期	Sync / async
選択した部品や接続の詳細がここに表示されます。	Selected component and connection details appear here.
矢印を選ぶと処理内容を表示します	Select an arrow to see what it does.
条件に一致するリファレンスがありません。キーワードや絞り込み条件を変更してください。	No references match. Change the keywords or filters.
この技術の関連を詳しく見る	Explore related technologies
構成図を開く	Open diagram
解説を開く	Open write-up
調査一覧を読み込めませんでした。	Could not load research.
解説の表	Table in the write-up
検索	Search
3D / 2D を切り替え	Switch between 3D and 2D
ドラッグを回転 / 移動に切り替え	Switch between rotation and panning
選択中の部品に寄る	Focus on the selected component
選択解除・閉じる	Clear selection or close
表示モードの切り替え	Switch display mode
シナリオのステップ	Change scenario step
ステップ・指摘一覧で項目間を移動	Move between steps or findings
ビュー（論理 / 物理サービス / 物理ネットワーク）の切り替え	Switch logical, service, and network views
サイドバーの開閉	Toggle sidebar
このヘルプ	Open this help
構成図を読み込めませんでした	Could not load the diagram
解説は原文で表示します。	Write-ups are shown in their original language.
AI 支援	AI assistance
データ	Data
色や図の見え方。すぐに反映されます。	Color and diagram appearance. Changes apply immediately.
図を開くときの表示とドラッグ操作。	Initial view and drag controls.
ローカル起動時のみ利用できます。	Available only when running locally.
変更は保存され、再読み込み後の点検に反映されます。	Changes are saved and apply to checks after reload.
このブラウザに保存しているもの。	Items stored in this browser.
利用規約・免責事項・ライセンス・更新履歴。	Terms, disclaimers, licenses, and changelog.
外観	Appearance
テーマ	Theme
OS に合わせる	Use system setting
ライト	Light
ダーク	Dark
図のアクセントカラー	Diagram accent color
処理の流れや選択中の部品・接続に使います。	Used for the flow and selected components or connections.
オレンジ	Orange
ブルー	Blue
公式アイコンを使う	Use official icons
アイコンが同梱されていないため使えません。	Icons are not included in this build.
図	Diagram
描画モード	Rendering mode
軽量・最軽量では、操作中のラベル配置とパケットの更新を間引きます。	Lightweight modes update label positions and packets less often during interaction.
標準	Standard
軽量	Lightweight
最軽量	Minimal
ラベルの大きさ	Label size
パケットの速さ	Packet speed
2D の部品デザイン	2D component style
3D の部品デザイン	3D component style
ラベル一体型カード	Labeled cards
種類別のシルエット	Silhouettes by type
形と色で部品を区別	Distinguish components by shape and color
フロアと接続を強調	Emphasize floors and connections
初期の表示	Default dimension
初期の視点	Default viewpoint
裏側	Rear
左ドラッグの既定	Default left-drag action
製品の特徴を自動で表示	Show product features automatically
製品の概要図を開いたとき、その製品の特徴を表示します。同じ製品は、このタブで一度だけです。	Show features when opening a product overview, once per product in this tab.
実行先	Provider
AI 用ビューアでの対話・取り込み・指摘対応に使います。	Used by the local AI viewer for chat, imports, and follow-up on findings.
点検のしきい値	Check thresholds
許容する「ずれ」の件数	Allowed drift findings
許容するずれの件数	Allowed drift findings
許容する重大な指摘の件数	Allowed critical findings
空欄の場合はモデルの設定を使います。	Leave blank to use the model’s settings.
指摘ルール	Finding rules
再読み込みして点検に反映	Reload and apply to checks
読み込んだモデル	Imported models
初期化	Reset
設定を初期値に戻す	Reset settings to defaults
表示や点検の設定が対象です。モデルは消えません。	Resets display and check settings. Keeps your models.
設定の分類	Settings categories
設定の分類に戻る	Back to settings categories
ブラウザに読み込んだモデルはありません。	No models imported into this browser.
削除	Delete
重大	Critical
注意	Warning
作者・リンク	Author and links
物理サービス構成	Physical service architecture
物理ネットワーク構成	Physical network architecture
構成の役割と流れ	Architecture roles and flows
リンクをコピーしました	Link copied
リンクをコピーできませんでした	Could not copy the link
比較	Compare
なし	None
`.trim().split('\n').map(row => row.split('\t')));

for (const [ja, en] of extraUiTranslations) if (!translations.has(ja)) translations.set(ja, en);

export function normaliseLanguage(value) {
  return typeof value === 'string' && /^ja(?:[-_]|$)/i.test(value.trim()) ? 'ja' : 'en';
}
export function preferredLanguage(storage, browserLanguage) {
  try {
    const saved = storage().getItem(LANGUAGE_KEY);
    if (saved === 'ja' || saved === 'en') return saved;
  } catch { /* Browser language still works when storage is unavailable. */ }
  return normaliseLanguage(browserLanguage);
}
const memoryLanguage = () => {
  if (typeof location === 'undefined') return null;
  const value = new URLSearchParams(location.search).get('lang');
  return value === 'ja' || value === 'en' ? value : null;
};
let current = memoryLanguage() || preferredLanguage(() => localStorage,
  typeof navigator === 'undefined' ? undefined : navigator.languages?.[0] || navigator.language);
export const language = () => current;
export function ui(japanese, english = translations.get(japanese), locale = current) {
  return locale === 'en' ? english ?? japanese : japanese;
}

const bindings = [];
const controlSelector = '[data-ui-language]';
function bindStaticCopy(root, bind, connectedOnly = false) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest('script, style, [data-ui-language]')) continue;
    const original = node.data;
    const key = original.trim();
    if (!translations.has(key)) continue;
    bind(() => {
      if (!connectedOnly || node.isConnected) node.data = original.replace(key, () => ui(key));
    });
  }
  for (const element of root.querySelectorAll('[title], [aria-label], [placeholder], [alt]')) {
    if (element.closest(controlSelector)) continue;
    for (const attr of ['title', 'aria-label', 'placeholder', 'alt']) {
      const key = element.getAttribute(attr);
      if (!translations.has(key)) continue;
      let applied = key;
      bind(() => {
        if ((connectedOnly && !element.isConnected) || element.getAttribute(attr) !== applied) return;
        applied = ui(key);
        element.setAttribute(attr, applied);
      });
    }
  }
}
// One-shot localization for an app-owned static fragment fetched from this site.
export function localizeStaticFragment(root) {
  bindStaticCopy(root, render => render());
}
function renderLanguage() {
  document.documentElement.lang = current;
  for (const render of bindings) render();
  for (const group of document.querySelectorAll(controlSelector)) {
    group.hidden = false;
    group.setAttribute('aria-label', ui('表示言語', 'Display language'));
    for (const button of group.querySelectorAll('[data-lang]')) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === current));
    }
  }
}
export function setLanguage(locale) {
  const next = normaliseLanguage(locale);
  let saved = false;
  try {
    localStorage.setItem(LANGUAGE_KEY, next);
    saved = localStorage.getItem(LANGUAGE_KEY) === next;
  } catch { /* Retain the selection in this page's address when storage is unavailable. */ }
  const address = new URL(location.href);
  if (saved) address.searchParams.delete('lang');
  else address.searchParams.set('lang', next);
  if (address.href !== location.href) history.replaceState(history.state, '', address);
  if (next === current) return;
  current = next;
  renderLanguage();
  document.dispatchEvent(new Event('ddd-languagechange'));
}
if (typeof document !== 'undefined') {
  bindStaticCopy(document.documentElement, render => bindings.push(render), true);
  renderLanguage();
  for (const group of document.querySelectorAll(controlSelector)) {
    group.addEventListener('click', event => {
      const button = event.target.closest('button[data-lang]');
      if (button) setLanguage(button.dataset.lang);
    });
  }
}
