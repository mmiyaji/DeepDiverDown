# Restate の概要（耐久実行・ジャーナル・サービス型・クラスタ）

2026 年 11 月時点の公式資料に基づく。確認できない点は「未確認」と書く。

## 1. 概要と耐久実行

Restate はハンドラー（業務ロジックの関数）を耐久的に実行する基盤である。Restate Server は単一の Rust バイナリとされ、サービスの前段でリバースプロキシやメッセージブローカーのように動く。呼び出しを受け、SDK の耐久ステップを使った操作とその結果をジャーナルに記録する。外部 I/O や非決定的な処理は対応する耐久ステップで包む。障害後の再生では記録済みの結果を再利用するが、外部操作の成功後に結果を記録する前に障害が起きると、再試行でその操作が重複し得る。再試行方針は設定できる。呼び出し（invocation）は HTTP、Kafka、プログラムから起動できる。対象サービスへの同じ冪等キーの呼び出しは結果の保持期間内に重複排除され、これは下流の外部操作の重複排除とは別である。サーバーが状態と実行履歴を保持して要求とともに渡すため、サービスは状態を持たなくてよい。サービス側がジャーナルを返せなくなると、サーバーはその実行を止めて別のインスタンスで再試行する。SDK は TypeScript、Java、Kotlin、Python、Go、Rust、Ruby。

アーキテクチャの資料によると、パーティションごとにプロセッサーのリーダーが 1 つあり（フォロワーは任意）、有効なリーダーだけがサービスへの呼び出しを扱う。リーダーはサービスのエンドポイントへ双方向ストリームを開いて呼び出し、組み込みの RocksDB にジャーナル・冪等性のメタデータ・Virtual Object のキー別状態・タイマーの索引を持つ。この RocksDB はログから再構築できる派生物で、正の記録ではない。ワークフロー ID、Virtual Object のキー、冪等キーはハッシュでパーティションが決まり、インジェストがその時点のリーダーへ転送する。

サービスのデプロイは UI、CLI、Admin API のいずれかで登録する（CLI は `restate deployments register <URL>`）。登録すると新しいデプロイが既存のサービス定義を壊さないか検査され、ハンドラーの追加は通るが、削除や改名は `--breaking` を付けないと失敗する。新しい要求は最新のデプロイへ、進行中の要求は元のデプロイへ流れる。HTTP/1.1 しか使えない対象には `--use-http1.1` を付ける。

- [Durable Execution](https://docs.restate.dev/concepts/durable_execution)
- [Restate Architecture](https://docs.restate.dev/references/architecture)（2026 年 11 月 28 日取得）
- [Versioning（デプロイの登録）](https://docs.restate.dev/operate/registration)（2026 年 11 月 28 日取得）

## 2. サービスの型

| 型 | 状態 | 並行性 |
| --- | --- | --- |
| Service | なし | 並列数の上限なし |
| Virtual Object | キーごとのキー値状態 | キーごとに書き込み権限のあるハンドラーは同時に 1 つ。読み取り専用の共有ハンドラーは並走できる |
| Workflow | ワークフロー ID ごとの状態 | メインの `run` ハンドラーは ID ごとに 1 回。共有ハンドラーは並走し、promise の解決や状態の参照に使う |

- [Services](https://docs.restate.dev/foundations/services)

## 3. クラスタ、ログ、スナップショット

パーティションごとに 1 本のログを持ち、ログは loglet のセグメントでできている。有効な loglet は 1 つで、書き込みは定足数で複製する。公式の自己管理クラスタ例では既定複製係数を n とし、少なくとも 2n-1 台を配置する場合に n-1 台の障害に耐える構成を説明する。ログ複製の必要条件を満たすことと、メタデータや処理を含むクラスタ全体の可用性は同一ではない。パーティション処理のフォロワーは引き継ぎ用で、追加自体はログの耐久性を増やさない。構築後に固定のパーティション数と、運用中にノードやレプリカを追加できることは別である。役割は `admin`、`http-ingress`、`log-server`、`metadata-server`、`worker`。metadata-server は n 台の障害に耐えるのに 2n+1 ノード必要。複数ノードのスナップショットには共有オブジェクトストレージを使う。例は S3 互換だが、公式資料は Google Cloud Storage と Azure Blob Storage も挙げる。ログの切り詰め、ノード追加、パーティション引き継ぎを助けるが、クラスタ全体の時点復旧用バックアップとは別である。自動増減はこの例では扱わない。

- [Clusters](https://docs.restate.dev/operate/clusters)

## 4. ライセンス

リポジトリの LICENSE は Business Source License 1.1（ライセンサーは Restate Software, Inc. と Restate GmbH）。自組織のワークフローでの本番利用は許可され、第三者が自分のサービスを登録して呼び出す公開マネージドサービスの提供は除かれる。変更日は公開の 4 年後で、変更後は Apache License 2.0。BUSL は OSI の定義するオープンソースではない。SDK のライセンスは取得した資料に記載がなく未確認。

- [LICENSE](https://github.com/restatedev/restate/blob/main/LICENSE)

## 5. 未確認

- パーティション処理の内部部品の名称（Invoker など。取得したアーキテクチャの資料には部品名の記載がない）。ジャーナルの保存形式の詳細（RocksDB に持つことまでは確認済み）。
- サービス登録でサーバーがエンドポイントへ何を問い合わせるか（discovery の中身）と、SDK とサーバーの通信プロトコルの詳細（双方向ストリームまでは確認済み）。
- 版ごとの機能差、Restate Cloud の仕様、性能の数値。

## 6. 実装例：自前の Linux 上のクラスタ

| 機能 | 具体的な担い手 |
| --- | --- |
| クライアント | HTTP クライアント |
| 受付・実行の進行・複製ログ・実行履歴と状態・管理 | Restate Server ノード群（worker・log-server・http-ingress・admin の役割） |
| メタデータ | metadata-server ロールのノード |
| ハンドラー | SDK を組み込んだサービスのデプロイ |
| スナップショット | S3 互換ストレージ |
| 副作用の呼び出し先 | 外部 API・DB |

利用者が自前のサーバーで Restate とサービスを運用する構成。公式資料に基づく代表例であり、導入事例や動作検証済みの構成ではない。図は 1 つのまとまりに省略しており、ノード数・複製数・認証・TLS は未確認。

- [Restate durable steps](https://docs.restate.dev/develop/python/durable-steps)
- [Restate idempotent invocation](https://docs.restate.dev/services/invocation/clients/typescript-sdk)
- [Restate highly available clusters](https://docs.restate.dev/server/clusters)
- [Restate partition snapshots and backups](https://docs.restate.dev/server/snapshots)
