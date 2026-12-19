# Design, import, and review

[English README](../README.md) · [日本語 README](../README.ja.md)

The public examples are for learning. The design workspace is separate: use it when you want to build a model of your own.

- **Draft a design:** Open **Design** and enter one requirement per line. Add components and connections, link them to requirements, then open the draft in the viewer or export its YAML. Drafts are saved in the browser.
- **Review the model:** Check findings, unmapped requirements, and evidence links. Findings apply to the model only and can miss issues; verify actual deployments separately.
- **Import inputs:** The viewer can open YAML locally. The CLI supports importing Terraform state and Kubernetes manifests as environment snapshots. See the [model schema](../docs/model-schema.md).
- **Optional AI assistance:** The local AI workspace can help draft requirements, extract content from Markdown or text, and suggest changes for review. The relevant local setup and commands are documented below.

> [!IMPORTANT]
> Browser-only YAML import does not send the file externally. The optional AI workflows are different: the extraction CLI uses Anthropic's API; the design workspace uses the selected Claude Code or Codex CLI. These workflows can send source material, answers, and model content to the chosen provider. Check your organization's rules before using confidential material.

## 日本語

### 要件定義・設計モード

ヘッダーの「設計」から、やりたいことを1行に1件書くと、要件の下書きになります。設計名を省略した場合は最初の要件名を使います。受け入れ条件や配置などの詳細は後から追記でき、必要に応じて構成部品、接続、未決事項を追加できます。要件には関連する部品や接続を紐付けられます。「レビュー」では未紐付け要件と既存の点検ルールによる指摘を確認できます。

下書きはブラウザ内に保存されます。「構成図で確認」を押すとモデル一覧に追加され、同じモデルを再び「設計」から編集できます。「YAML を保存」で通常のモデルファイルとして持ち出せます。入力した設計案は「主張」として扱い、実装済みかどうかは別途確認します。

#### Claude Code CLI / Codex CLI と設計する

`claude auth login` または `codex login` で使う CLI にログインしたPCで `npm run serve:ai` を実行します。そのPCで [AI 対話用のビューア](http://127.0.0.1:8125/) を開き、「設定」→「AI 支援」→「実行先」で使う CLI を選びます。「設計」→「AI と設計する」でやりたいことを送信します。LAN 用の静的ビューアは従来どおり `npm run serve` で起動でき、AI 用とは別に下書きを保存します。

AI は回答によって設計が変わる質問を一問ずつ出し、要件・構成部品・接続の案を下書きに追加・更新します。「未定」は未決事項に残ります。途中で他の工程を開いて編集でき、人が編集した項目は AI の更新対象から外れます。対話用のサーバーは起動PCからだけ利用できます。AI に送信すると目的・回答履歴・現在の設計案が 選択した CLI を通じて外部へ送られます。

#### 設計書の取り込みと指摘への対応

AI 用ビューアの「設計」→「AI で設計書を取り込む」で、Markdown・テキストのファイルを選ぶか本文を貼り付けます。プレビューには各節の抽出候補と確認事項が並びます。引用の行へ移動して原文を確認し、選んだ候補を下書きに反映できます。引用の位置を一意に特定できない候補は、引用の確認欄に表示します。採用した候補には資料名・節・行範囲を根拠として保存します。

点検で出た指摘を選択して「AI に対応を相談」すると、対応案とモデル差分を確認できます。反映前に同じ指摘が再点検で残るかを表示します。既存モデルから始めた場合は対応案の下書きを作り、元のモデルは書き換えません。この点検はモデル上の判定です。実環境への変更と確認は別途行ってください。

### 取り込みと抽出（CLI）
| コマンド | 内容 |
|---|---|
| `npm run import:tf -- state.json --out models/<id>/actual.yaml` | `terraform show -json`（または tfstate v4）から実環境スナップショットと IaC 在庫を作る。AWS、Google Cloud、Azure、OCI、Cloudflare の対応リソースと、state から分かる台数・AZ を取り出す |
| `npm run import:k8s -- manifests.yaml --out models/<id>/actual.yaml` | Kubernetes マニフェスト（または `kubectl get -o yaml`）からワークロード・LoadBalancer Service・台数・接続（`*_ADDR` などの環境変数）を作る。宛先のない参照は `unresolved` |
| `npm run extract -- --id <id> --doc docs/x.md [--actual …]` | Claude API（claude-opus-5-5）で 書き手→形式チェック→検証役→点検。`ant auth login` か `ANTHROPIC_API_KEY` が必要。`--dry-run` で API を呼ばずに確認 |

- モデルの部品と取り込んだ部品は、同じ ID か、根拠の `{ type: iac, ref: <アドレス> }` で対応付く
- Kubernetes で `default` 以外の名前空間を取り込むと、部品 ID は `<名前空間>/<種類>/<名前>` になる（例 `staging/deployment/api`、`staging/service/web`）。`default` は従来の ID を使い、異なる種類に同名のワークロードがある場合は名前空間と種類で区別する
- 座標（x, y）を省いた部品は自動配置される（`layout: auto` で全部並べ直し）

#### 公開サンプルでの試行（online-boutique）
公開デモ [Online Boutique](https://github.com/GoogleCloudPlatform/microservices-demo)（Apache-2.0）の README を要約した設計書（`docs/sample-online-boutique.md`）だけからモデルを起こし、
公開マニフェストを参考に再構成した `samples/online-boutique/kubernetes-manifests.yaml` を取り込んで突き合わせた。
設計書から読み取れなかった接続 4 件、設計書の推測が誤っていた接続 1 件、存在しないサービスへの参照 1 件、全サービスが 1 台構成であることを検出した。

### 確度
| 状態 | 意味 | 図での表現 |
|---|---|---|
| 事実 | IaC・コード・実環境で確認 | 通常 / 実線 |
| 主張 | 設計書の記述のみ | 半透明・破線 |
| 不明 | 根拠なし（`unknowns` に登録して残す） | ほぼ透明・「？不明」 |
| ずれ | 資料どうしが食い違う | 朱の輪郭・「ずれ」 |
