# BigQuery：Iceberg レイクハウス（旧 BigLake）

2026 年 11 月時点の公式資料に基づく。GA と Preview の区分は資料の記載のみを写し、記載のない項目は「未確認」とする。

## 1. 範囲
利用者の Cloud Storage に置く Iceberg テーブルについて、BigQuery が管理する形式と Lakehouse ランタイムカタログで共有する形式を区別する。図と実装例は後者を示す。ネイティブ表のストレージは [BigQuery：Capacitor とストレージの最適化](reference-bigquery-storage-optimization.md) で扱う。

## 2. 名称
Google の 2026 年 4 月 24 日の告知では、BigLake は Google Cloud Lakehouse に、BigLake metastore は Lakehouse ランタイムカタログに改称された。API、CLI、IAM の識別子には BigLake が残り、Apache Iceberg REST のサービス名も biglake.googleapis.com のままである。

出典 [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)

## 3. Iceberg 管理テーブル
BigQuery の Iceberg 管理テーブルでは、利用者が所有する Cloud Storage バケットにデータを置き、BigQuery が書き込みを管理する。DML、Storage Write API での取り込み、スキーマ変更、自動のストレージ最適化（適応的なファイルサイズ、自動クラスタリング、ガベージコレクション、メタデータ最適化）、タイムトラベル、行・列のセキュリティ、複数文トランザクション、パーティション（DATE・DATETIME・TIMESTAMP のみ）、クラスタリング（最大 4 列）が使える。マテリアライズドビュー、テーブルクローン、フェイルセーフ、抽出ジョブ、認可ビューは使えない。外部エンジンはエクスポートした Iceberg V2 のスナップショットメタデータを使って読める。このモードのメタデータ自動更新は任意で、Google への連絡が必要。この読み取り経路はランタイムカタログへの自動登録や外部エンジンからの書き込みを意味しない。

出典 [Apache Iceberg managed tables in BigQuery](https://docs.cloud.google.com/bigquery/docs/iceberg-tables)

## 4. Iceberg REST カタログ
エンドポイントは https://biglake.googleapis.com/iceberg/v1/restcatalog で、リージョン別の形もある。以前の「BigQuery 用カスタム Iceberg カタログ」エンドポイントは既存のワークロードで使える。カタログは複数バケット型（推奨）と単一バケット型（新規では非推奨）がある。制約は、Iceberg V1 テーブルは非対応、Parquet のみ、metadata.json は 1 MB まで、REST カタログ経由のテーブルに行・列レベルのセキュリティは使えないこと。

出典 [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)

## 5. 外部エンジンと認証情報の払い出し
Spark と Trino が接続できる。クライアントがヘッダー X-Iceberg-Access-Delegation に vended-credentials を指定すると、カタログがストレージへのアクセス権を委譲する。認証情報を払い出すカタログのサービスアカウントには、バケットの roles/storage.objectUser が必要。Trino でこの払い出し機能を使うには 481 以降が必要。オープンソースの Iceberg 1.10 以降は GoogleAuthManager を内蔵する。

出典 [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)

## 6. シナリオ
図では BigQuery が Lakehouse ランタイムカタログの Iceberg V2 テーブルを作成し、Preview の DML で書く。Spark は同じカタログに問い合わせ、払い出された認証情報でメタデータと Parquet ファイルを読む。対応する外部エンジンも共有テーブルに書き込めるが、このシナリオでは Spark による読み取りだけを示す。

## 7. 実装例 BigQuery と Spark の Iceberg 共有
| 機能 | 担い手 | 設定 |
|---|---|---|
| SQL | BigQuery | カタログの Iceberg V2 テーブルへ DML で書く（Preview） |
| カタログ | Lakehouse ランタイムカタログ | REST エンドポイント |
| 認証情報の払い出し | カタログのサービスアカウント | バケットの storage.objectUser |
| 外部エンジン | Managed Service for Apache Spark 上の Spark | Iceberg 1.10 以降 |
| データ | Cloud Storage バケット | Parquet とメタデータ |

2026 年 11 月時点で、ランタイムカタログの Iceberg V2 対応は GA、V3 対応は Preview。BigQuery の作成・更新と自動テーブル管理は、このカタログでは V2 を対象とする Preview 機能で、V3 での書き込みを示すものではない。BigQuery で作成するテーブルでは BigQuery DML が既定で有効。外部のオープンソースエンジンで作成する場合は、対応条件を満たした上で gcp.biglake.bigquery-dml.enabled を true に設定する。この経路では BigQuery のプロジェクトやデータセットのタイムトラベル設定ではなく、Iceberg のスナップショット保持設定が適用される。クロスリージョンのレプリケーションと障害復旧も Preview。公式資料を組み合わせた未検証の構成例である。

## 8. 未確認
- 管理テーブルの機能の GA・Preview 区分。
- 外部エンジンの読み取り性能と整合の遅延。

## 9. 参考資料
- [Apache Iceberg managed tables in BigQuery](https://docs.cloud.google.com/bigquery/docs/iceberg-tables)
- [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)
- [Google Cloud Lakehouse naming announcement](https://docs.cloud.google.com/knowledge-catalog/docs/release-notes#April_24_2026)
- [Google Cloud Lakehouse overview](https://docs.cloud.google.com/lakehouse/docs/introduction)
- [Lakehouse runtime catalog table options](https://docs.cloud.google.com/lakehouse/docs/table-options)
