# Local setup and development

[English README](../README.md) · [日本語 README](../README.ja.md)

Use Node.js 22 or later, Python 3 (or another static server), and a WebGL-capable browser.

```sh
npm ci
python -m http.server 8124 --bind 127.0.0.1
```

Then [open the local viewer](http://127.0.0.1:8124/#/m/ec-shop/struct). If npm lifecycle scripts were disabled, run `npm run vendor` first. Run `npm test` for unit tests, `npm run index -- --check` to verify the generated indexes, and `npm run gates` to check models. Some sample models intentionally fail review gates.

The sections below cover repository layout, optional admin tooling, icon sources, and credits.

> [!IMPORTANT]
> Optional admin chat runs the selected external CLI and can edit the checkout from which it was started. It sends requests and working context through that CLI. Provider icons are not bundled in the repository; follow each provider's terms. This personal project comes with no warranty or maintenance commitment.

## 日本語

> [!IMPORTANT]
> **個人の学習用プロジェクトです。動作・正確性・継続的な保守を含め、いかなる保証もしません。**
> - 指摘・点検・確度判定の結果は参考情報であり、設計レビューや監査の代わりにはなりません。誤検出・見落としがあります
> - 収録しているモデル・設計書・IaC はすべて説明用のサンプルです（`online-boutique` 以外は架空。Terraform の state も架空）
> - 次の機能は、設計書・回答・モデルの内容を外部の AI サービスに送信します。機密情報を含む資料に使う場合は、各自の責任で利用規約・社内規程を確認してください
>   - 抽出 CLI（`npm run extract`）：Anthropic の Claude API
>   - AI 設計支援（`npm run serve:ai`）：Claude Code CLI 経由で Anthropic、Codex CLI 経由で OpenAI
>   - 管理者チャット（`npm run serve:admin`）：選択した CLI を通じて依頼と作業コンテキストを外部に送信し、起動したリポジトリを編集します
> - 公式アイコンは同梱していません。各社の配布物を手元に置いて使う場合は、各社の利用規約に従ってください
> - 予告なく仕様変更・公開停止することがあります。Issue / PR への対応も約束しません

### 現状（2026-11 時点）
| 項目 | 状態 |
|---|---|
| 3D ビューア（3D / 2D、3 ビュー × 8 モード・検索・比較・共有・書き出し・設定・スマホ対応） | 動作確認済み |
| 解析（指摘 15 ルール・障害伝播・確度判定・網羅率・点検・索引・比較・ビュー変換） | 単体テスト 27 件 |
| 対応クラウド | AWS、Google Cloud、Microsoft Azure、Oracle Cloud、Cloudflare、オンプレミス、Kubernetes |
| 自動配置 | 動作するが、同じ列に部品が多いと縦に長くなる |
| Terraform / Kubernetes 取り込み | サンプルで確認。実際の本番 state では未検証 |
| 抽出 CLI（Claude API） | `--dry-run` のみ確認。実 API 呼び出しは未検証 |
| GitHub Actions（CI） | main の既存 CI は成功。今回の変更はローカルで確認 |

既知の課題：大きなモデル（100 部品超）での表示性能・ラベルの重なり、画面上での部品の編集、日本語フォントは OS 標準に依存。

### 起動
```
npm ci                                       # 依存を取得。postinstall で vendor/ を生成（git 管理外）
                                             # --ignore-scripts で実行した場合は続けて npm run vendor
python -m http.server 8124 --bind 127.0.0.1   # → http://localhost:8124/#/m/ec-shop/struct
npm run gates                                # 点検（不合格なら exit 1）
npm run index                                # models/<id>/index.json（ID 索引・逆引き索引）を生成
```

### 構成
```
docs/             設計書（サンプル）・モデル仕様・AI エージェント向けルール（AGENTS.md）
prompts/          抽出（書き手）/ 検証（検証役）プロンプト
models/<id>/      model.yaml（唯一の正）・actual.yaml（実環境スナップショット）・index.json（生成物）
js/analyze.js     指摘ルール・障害伝播・確度判定・網羅率・点検・索引（ブラウザと Node で共用）
js/scene3d.js     Three.js 描画（回転・拡大縮小・移動、ラベル、パケット）
js/app.js         画面（モード・パネル）
tools/            gates.mjs（点検 CLI）・build-index.mjs（索引生成）・vendor.mjs（同梱物の生成）
vendor/           （生成物・git 管理外）three.js・js-yaml・欧文フォント。ライセンス文付き。画面は外部通信なしで動作
```

### パイプライン（Reverse Spec Flow の考え方を取り入れたもの）
```
設計書 / IaC / コード
   │ prompts/extract-model.md（書き手）── 根拠必須・推測禁止・2 層（構成 / 要件）
   ▼
models/<id>/model.yaml
   │ prompts/verify-model.md（別セッションの検証役）── 根拠が本当に裏付けているか
   ▼
tools/gates.mjs ── 網羅率・参照切れ・未登録の不明・ずれ・要件の紐付け・重大な指摘 → exit 0/1
   ▼
3D ビューア ── 構造 / シナリオ / 障害 / 指摘 / メトリクス / 根拠と確度 / 要件
```

### 管理者チャットでリポジトリを編集する

`claude auth login` または `codex login` 済みで、使う CLI が PATH にある起動PCで `npm run serve:admin` を実行します。[管理者用ビューア](http://127.0.0.1:8126/) の右下から「管理者チャット」を開き、起動ターミナルのアクセスキーを入力してください。新しい会話で実行先を選び、モデルの修正やリファレンスの追加を依頼できます。収録モデルを開いている場合は、そのモデル ID を依頼に添えます。

会話は起動PCの `~/.deepdiverdown/admin/` にリポジトリごとに保存されます。「会話」で以前の履歴を選ぶと、作成時の CLI と同じセッションを再開します。ブラウザを閉じても実行は続き、「実行を停止」で中断できます。編集内容を見るには「図を再読み込み」を押してください。再起動後は新しいアクセスキーで開きます。

Codex CLI はワークスペースへの書き込みを許可するサンドボックスで実行します。Claude Code CLI はファイル編集用の制限モードで実行するため、シェルが必要な操作はターミナルで確認してください。通常のビューアと設計支援用ビューアからは管理者チャットを起動できません。

### 公式アイコン

公式アイコンはリポジトリに同梱しません。各社の利用条件に従って、手元の SVG / PNG を `icons/<provider>/` に展開し、`npm run icons` で対応表 `icons/manifest.json` を生成してください。対応表がある場合は設定で「公式アイコンを使う」を切り替えられます。対応する画像がないサービスは略称で表示します。

AWS、Google Cloud、Azure、Kubernetes のアイコンセット、Databricks の Unity Catalog・SQL・Lakeflow・Delta Table・AI Search・Model Serving、Microsoft Fabric のアイテムと Microsoft Purview のアイコン、および Databricks と Snowflake のロゴは、各社の公開配布物から次のコマンドで取得できます。ZIP の読み込みには Python が必要です。画像の利用は各社のブランドガイドラインに従ってください。

```sh
node tools/fetch-provider-icons.mjs
npm run icons
```

OSS 製品のロゴは `node tools/fetch-oss-icons.mjs` で `icons/oss/` に配置し、`npm run icons` で対応表を更新します。Simple Icons（CC0、バージョン固定）から 22 件を取得します。Valkey と Apache Iceberg のロゴは公式配布元から版を固定して取得します。Apache Iceberg は、文字入りの横長ロゴではアイコン枠で判読できないため、公式サイトにある図柄だけの画像（PNG）を使います。各ロゴは製品を識別するためだけに使い、それぞれ [Valkey の商標ポリシー](https://lfprojects.org/policies/trademark-policy/) と [Apache の製品名・ロゴの使用ガイド](https://www.apache.org/foundation/marks/guide) に従います。

Memcached と dbt Core は略称で表示します。公式ロゴの掲載には権利者の許可が必要です。条件は [Memcached 公式サイト](https://memcached.org/) と [dbt Labs の商標ポリシー](https://www.getdbt.com/dbt-assets/dbt-trademark-guidelines) で確認できます。

Oracle Cloud のアイコンは同じコマンドで公式の SVG 配布物から取得します。一部のサービス固有アイコンは配布物で確認できず、略称表示になります。Cloudflare の製品アイコンも公式リポジトリから取得します。 Fivetran・GitHub・PostgreSQL は公式ブランド素材の配布元を確認していますが、このサイトでの取得・利用条件は未確認のため、略称で表示します。

Airbyte のロゴの利用条件は未確認です。Airbyte Server、Connector Builder、各コネクターは略称と汎用記号で表示します。図の実行環境は Kubernetes や AWS などの枠で示します。[Airbyte Media Kit](https://airbyte.com/company/press)

Snowflake の Warehouse、Task、Pipe、Stream、Database、Dynamic Tables、Horizon、Cortex などのアイコンは、公式ブランドガイドの PowerPoint テンプレートから変換します。変換には Windows と Microsoft PowerPoint が必要です。PowerPoint を使用中の場合は他のプレゼンテーションを保護するため変換を省略します。変換できない場合は Snowflake の製品ロゴを表示します。

公開サイトの CI は配布元からアイコンを取得して対応表を作り、対応表に記載された画像のみを公開物に含めます。Linux 上の公開ビルドでは PowerPoint の変換を行わないため、Snowflake の一部は製品ロゴで代替します。アイコンの取得元や使用条件は各社の配布ページを参照してください。

配布元は [Databricks Brand Guidelines](https://brand.databricks.com/)、[Snowflake Newsroom](https://www.snowflake.com/en/news/)、[Microsoft Fabric の公式アイコン](https://learn.microsoft.com/en-us/fabric/fundamentals/icons) です。Snowflake と一部 Databricks の製品ロゴは、固有アイコンが確認できないサービスで所属を示すためにも使います。

AI Search と Model Serving の図案の対応は、Databricks Field Solutions の [アイコン一覧](https://github.com/databricks-solutions/solution-builder/blob/main/.claude/skills/databricks-architecture/reference/icons.tsv) も参照しています。

Google Cloud Knowledge Catalog は旧 Dataplex Universal Catalog のアイコンを使用します。Google の配布セットでは旧版アイコンに含まれるため、現行名称に対応する新しいアイコンが配布された場合は差し替えてください。

手元の AWS PowerPoint ツールキット（`.pptx`）は `icons/aws/` に置いて `npm run icons` を実行するか、次のようにファイルを指定できます。

```powershell
npm run icons -- --aws-pptx "C:\path\to\AWS-Toolkit.pptx"
```

画像の名前・代替テキスト・同じグループのラベルをカタログと照合し、確認できた埋め込み SVG / PNG を `icons/aws/pptx-icons/` に保存します。スライド内のネイティブ図形や、名前が特定できないアイコンには、公式配布ページの **Icon package** にある SVG / PNG を使ってください。SVG / PNG を直接配置した場合はそちらが優先されます。

- `aws` [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/)
- `gcp` [Google Cloud Product Icons](https://cloud.google.com/icons)
- `azure` [Azure Architecture Icons](https://learn.microsoft.com/azure/architecture/icons/)・[Microsoft Entra architecture icons](https://learn.microsoft.com/en-us/entra/architecture/architecture-icons)
- `oci` [OCI Architecture Diagram Toolkits](https://docs.oracle.com/iaas/Content/General/Reference/graphicsfordiagrams.htm)
- `cloudflare` [Cloudflare Developers の製品アイコン](https://github.com/cloudflare/cloudflare-docs/tree/production/src/icons)・[利用条件](https://github.com/cloudflare/cloudflare-docs/blob/production/LICENSE)・[商標ガイドライン](https://www.cloudflare.com/trademark/)
- `k8s` [Kubernetes Community Icons](https://github.com/kubernetes/community/tree/main/icons)

### テスト・CI
`npm test`（`node --test`）で解析処理の単体テスト。`.github/workflows/ci.yml` で push / PR 時に実行（点検はサンプルが意図的に不合格なので報告のみ）。

### 動作環境
Node.js 22 以上（CLI・テスト）、Python 3（静的ファイルの配信。他のサーバーでも可）、WebGL が使えるブラウザ。

### クレジット・ライセンス
- 依存ライブラリ：[three.js](https://threejs.org/)（MIT）、[js-yaml](https://github.com/nodeca/js-yaml)（MIT）、[Inter](https://rsms.me/inter/) / [IBM Plex Mono](https://github.com/IBM/plex)（SIL OFL 1.1）、[Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript)（MIT）。`npm ci` 時に `vendor/` へ各ライセンス文とともに配置
- `docs/sample-online-boutique.md` と `samples/online-boutique/` は [GoogleCloudPlatform/microservices-demo](https://github.com/GoogleCloudPlatform/microservices-demo)（Apache-2.0）の公開情報をもとに独自に要約・再構成したもの（原本の複製ではない）
- 「根拠と確度」の考え方は AWS の [Reverse Spec Flow](https://aws.amazon.com/jp/blogs/news/aidm-introducing-reverse-spec-flow/) の記事を参考にした
- このリポジトリ自体のライセンスは未設定（現時点では著作権者に権利が留保される）
