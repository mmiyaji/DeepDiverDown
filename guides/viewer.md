# Viewer and architecture references

[English README](../README.md) · [日本語 README](../README.ja.md)

Open the [learning site](https://deepdiverdown.ruhenheim.org/) and pick an architecture from the sidebar. Use the view selector to compare a functional layout with an implementation example. Switch between 2D and 3D, select a component or connection to see its details, or use Scenario mode to step through the flow.

- **Viewer controls:** Search for a component, press `V` to cycle through views, `D` to switch between 2D and 3D, or `?` for help.
- **Share or export:** Copy a link that includes the viewpoint, or export an image as PNG or SVG. The full 2D SVG export is not limited to the visible viewport.
- **Read more:** [Apache Spark](../locales/en/docs/reference-spark.md), [Apache Kafka](../locales/en/docs/reference-kafka.md), and [data warehouse design patterns](../locales/en/docs/reference-dwh-design-patterns.md). See the reference catalog below for more topics.

The site starts in Japanese for Japanese-language browsers and in English otherwise. The header menu saves your choice.

## 日本語

### 操作と機能

| 場所 | 機能 |
|---|---|
| ヘッダー | 検索（部品・ID・要件・根拠の参照先）、開く（YAML）、共有（視点込みのリンクをコピー）、画像（PNG / SVG）、レポート（Markdown）、ヘルプ、設定 |
| サイドバー | 設計モデル一覧と分野別のアーキテクチャリファレンス |
| 構成図 | 左上のプルダウンでビュー・表示モード・表示（フロアの表示切替、選択部品の周辺だけ表示、ミニマップ）を切替、3D / 2D、画面内最大化、回転 / 移動の切替、視点（斜め・真上・横・裏側）、クリックで選択 |
| 詳細パネル | モードごとの一覧・詳細。狭い画面では下から出るシート |

設計モデルでは論理構成・サービス・ネットワークを、リファレンスでは機能配置・実装例を切り替えます。`V` キーでも切り替えられます。ヘッダーの「一覧」から調査一覧とオブジェクト一覧を開けます。

表示モード：構造 / シナリオ / 障害シミュレーション / 指摘 / メトリクス / 根拠と確度 / 要件 / 比較

- **2D 接続図**では、部品の役割と台数をカードに表示します。矢印で依存の向きを確認でき、接続を選ぶと両端の部品と根拠をたどれます。狭い画面ではフロアを縦に並べます。密集した箇所は拡大すると、収まるラベルが再表示されます。
- **3D 配置図**では、同じ部品をフロアと境界の中に配置します。密集した場所では、空きがあれば部品名を近くに折り返して表示します。表示されていない部品名は、部品にポインターを合わせるか選択すると優先されます。部品名をクリックまたはタップすると、その部品が選ばれます。名前の上からでも図をドラッグできます。矢印を選ぶと、その接続の「始点」と「終点」を部品名の横で確認できます。フロア名が部品名の下に隠れる場合は、同じフロアの別の辺に短い線を添えて表示します。「表示」からフロア間隔を広げられます。「シナリオ」では、そのステップの送信元・接続・宛先を強調します。 カメラもパケットも動いていない間は、3D 図の本体を繰り返し描き直しません。
- **設計のレビュー**では、構成図上部の「指摘」「点検」から対象を開けます。指摘を選ぶと、関連部品・接続と、モデルに登録された根拠を表示します。
- **画像の書き出し**：ヘッダーの「PNG」「SVG」で、現在の視点と表示中のラベルを保存します。2D の「SVG 全体」は、ズームや移動に関係なく、現在のビューと表示設定で描画される図全体を保存します。書き出し用にラベルの重なりを計算し直します。SVG の図形と文字は編集でき、アイコンは PNG として SVG 内に埋め込まれます。
- **URL**：`#/m/<model>/<mode>?s=<部品>&…` で画面の状態を表す。2D は `d=2`。「共有」は視点（`v=`）も含める
- **YAML の読み込み**：画面へドラッグ＆ドロップ、または「開く」。ブラウザ内（localStorage）に最大 5 件保存し、外部には送信しない。比較モードでドロップすると比較対象として読み込む
- **比較**：`models/registry.json` の `compare` か、読み込んだ YAML と比べる。CLI は `npm run compare -- old.yaml new.yaml`
- **設定**：テーマ・ラベルの大きさ・パケットの速さ・初期の表示（3D / 2D）・視点・ドラッグの既定・公式アイコン・点検しきい値・ルールの有効/無効（ブラウザに保存）

| キー | 操作 |
|---|---|
| `/` | 検索 |
| `R` / `M` | ドラッグを回転 / 移動に |
| `F` / `N` | 選択部品に寄る / 周辺だけ表示 |
| `1`〜`8` | 表示モード |
| `←` `→` | シナリオのステップ |
| `[` | サイドバーの開閉 |
| `V` | ビューの切り替え |
| `D` | 3D / 2D の切り替え |
| `?` / `Esc` | ヘルプ / 閉じる・選択解除 |

### 収録モデル
| ID | 内容 |
|---|---|
| `ec-shop` | EC サイト注文基盤（設計書 + 実環境スナップショット） |
| `aws-web` | AWS Web 構成（VPC / AZ / サブネット、IaC 根拠、IaC 在庫） |
| `cicd` | CI/CD パイプライン（ワークフロー定義を根拠に） |
| `online-boutique` | 公開デモ Online Boutique（GKE クラスタ、設計書要約 + Kubernetes 取り込み、自動配置） |
| `hybrid` | 架空のハイブリッド受注基盤（Azure・OCI・Google Cloud・Cloudflare・オンプレミス） |

### アーキテクチャリファレンス

初回は一覧用の登録情報と、表示する1件のモデル・根拠資料・実環境ファイル（ある場合）を読み込みます。サイドバーの点検結果も表示中の設計モデルにだけ表示します。別の設計モデルやリファレンスの本体は選んだとき、比較用モデルは比較やレポートに使うときに読み込みます。

公式資料に基づく解説モデルです。ビューアの「調査一覧」では分野や履歴から検索し、機能配置、実装例、解説、公式資料へ移動できます。図に使える部品やサービスの指定値は「オブジェクト一覧」で確認できます。追加手順は [モデル仕様の「アーキテクチャリファレンス」](../docs/model-schema.md#アーキテクチャリファレンス) を参照してください。

| ID | 内容 |
|---|---|
| `spark` | Apache Spark のクラスタ構成、バッチ処理、Shuffle、パーティション再計算。解説は [docs/reference-spark.md](../docs/reference-spark.md) |
| `kafka` | Apache Kafka のパーティション、書き込み・複製・消費、リーダー切り替え。解説は [docs/reference-kafka.md](../docs/reference-kafka.md) |
| `kafka-connect` | 外部DBから Kafka を経由する取り込み、保存と再開。解説は [docs/reference-kafka-connect.md](../docs/reference-kafka-connect.md) |

| 分野 | 追加リファレンス |
|---|---|
| データ取り込み | [Debezium](../docs/reference-debezium.md)、[Airbyte](../docs/reference-airbyte.md)、[Fivetran](../docs/reference-fivetran.md) |
| ストリーム処理 | [Spark Structured Streaming](../docs/reference-spark-structured-streaming.md)、[Spark Streaming（DStreams）](../docs/reference-spark-streaming.md)、[Apache Flink](../docs/reference-flink.md)、[Kafka Streams](../docs/reference-kafka-streams.md) |
| 構成概念 | [メダリオン](../docs/reference-medallion.md)、[データレイクハウス](../docs/reference-data-lakehouse.md)、[データクリーンルーム](../docs/reference-data-clean-room.md)、[ETL と ELT](../docs/reference-etl-elt.md) |
| テーブル形式とカタログ | [Apache Iceberg](../docs/reference-apache-iceberg.md)、[Delta Lake](../docs/reference-delta-lake.md)、[Apache Hudi](../docs/reference-apache-hudi.md)、[Iceberg REST Catalog](../docs/reference-iceberg-rest-catalog.md) |
| 変換とオーケストレーション | [dbt](../docs/reference-dbt.md)、[Apache Airflow](../docs/reference-apache-airflow.md)、[AWS Glue](../docs/reference-aws-glue.md)、[Azure Data Factory](../docs/reference-azure-data-factory.md)、[Google Cloud Dataflow](../docs/reference-google-cloud-dataflow.md) |
| クラウド分析基盤 | [Snowflake](../docs/reference-snowflake.md)、[Databricks](../docs/reference-databricks.md)、[Google BigQuery](../docs/reference-bigquery.md)、[Amazon Redshift](../docs/reference-redshift.md)、[Microsoft Fabric](../docs/reference-microsoft-fabric.md) |
| SQL エンジン | [Trino](../docs/reference-trino.md)、[Apache DataFusion](../docs/reference-apache-datafusion.md) |
| 運用とガバナンス | [OpenLineage](../docs/reference-openlineage.md) |

#### コンテナオーケストレーション

Kubernetes、主要なディストリビューション・マネージドサービス、独自 API のオーケストレーターを、注文 API の配置と復旧の流れで比較します。[コンテナオーケストレーションのリファレンス一覧](../docs/reference-container-orchestration-overview.md)

#### データカタログ

[データカタログの責務と連携](../docs/reference-data-catalog-architecture.md)から、Iceberg のテーブル解決とコミット、資産の発見、列リネージ、公開承認、アクセス制御を別々の責務として追えます。

- テーブルカタログは [Apache Polaris](../docs/reference-apache-polaris.md) と [Project Nessie](../docs/reference-project-nessie.md) で比較できます。
- 組織横断のメタデータは [DataHub](../docs/reference-datahub.md) と [OpenMetadata](../docs/reference-openmetadata.md) で比較できます。
- クラウド製品は [Amazon DataZone](../docs/reference-amazon-datazone.md)、[Microsoft Purview](../docs/reference-microsoft-purview.md)、[Fabric OneLake catalog](../docs/reference-fabric-onelake-catalog.md)、[Google Cloud Knowledge Catalog](../docs/reference-google-cloud-knowledge-catalog.md)、[Snowflake Horizon Catalog](../docs/reference-snowflake-horizon-catalog.md)、[Databricks Unity Catalog](../docs/reference-databricks-unity-catalog.md) を参照できます。製品の移行や提供条件も各資料に記載しています。

#### Snowflake と Databricks の詳細図

| 機能 | Snowflake | Databricks |
|---|---|---|
| 取り込みと変換 | [Snowpipe・Streams／Tasks・Dynamic Tables](../docs/reference-snowflake-ingestion-cdc.md) | [Lakeflow Connect・Auto Loader・宣言型パイプライン・Jobs](../docs/reference-databricks-lakeflow.md) |
| SQL と性能 | [マイクロパーティション・ウェアハウス・結果再利用](../docs/reference-snowflake-query-performance.md) | [SQL Warehouse・Photon・Liquid clustering・プロファイル](../docs/reference-databricks-sql-performance.md) |
| ガバナンス | [Horizon Catalog](../docs/reference-snowflake-horizon-catalog.md) | [Unity Catalog](../docs/reference-databricks-unity-catalog.md) |
| 外部共有 | [Secure Data Sharing](../docs/reference-snowflake-secure-sharing.md) | [OpenSharing（Delta Sharing）](../docs/reference-databricks-open-sharing.md) |
| 製品固有のシナリオ | [Time Travel・クローン・Fail-safe](../docs/reference-snowflake-time-travel.md) | [MLflow・モデル登録・Model Serving](../docs/reference-databricks-mlflow-serving.md) |

#### DWH 設計パターン

[DWH 設計パターンの選び方](../docs/reference-dwh-design-patterns.md)を入口に、同じ受注データでメダリオン、Inmon CIF、Data Vault、Kimball バス、スター／スノーフレーク、SCD、ファクトの型、ワイドテーブル、集約と指標定義を比較できます。

#### 大規模データ分析の基本概念

同じ受注データを使って、保存時の配置、読み取り、書き換え、分散実行のどこで各手法が効くかを比較できます。

| どこで使うか | リファレンス | 比較するポイント |
|---|---|---|
| 保存と振り分け | [パーティショニングとシャーディング](../docs/reference-partitioning-sharding.md) | 日付で読み取り範囲を区切る。顧客キーで書き込み先を振り分ける |
| 読み取り | [ソートとプルーニング](../docs/reference-sorting-pruning.md) | 保存順序と統計を使い、スキャンしなくてよい範囲を判断する |
| 保存の保守 | [コンパクション](../docs/reference-compaction.md) | 小ファイルをまとめ、ファイルを開く負荷と書き換えコストを比較する |
| 分散実行 | [シャッフルとデータスキュー](../docs/reference-shuffle-skew.md) | 結合キーで再配分し、作業が一部のタスクに偏る理由を追う |

ClickHouse と DuckDB の物理読み取り比較、PostgreSQL の WAL、Paimon、スキーマ互換性、基盤運用の追加項目は [追加調査と対応リファレンス](../docs/reference-modern-data-stack-candidates.md#追加調査と対応リファレンス) に整理しています。

AI エージェントの構成例として、[指標と文書を使う分析エージェント](../docs/reference-analytics-agent.md)を追加しています。
[AI エージェント基盤のストレージ戦略](../docs/reference-agent-storage-strategy.md)では、実行状態・記憶・検索インデックス・トレースの保存先と復旧手順を比較します。

詳細は [モデル仕様](../docs/model-schema.md)。
