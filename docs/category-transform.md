# 変換とオーケストレーションの違い

| 観点 | dbt | Apache Airflow | AWS Glue | Azure Data Factory | Google Cloud Dataflow |
| --- | --- | --- | --- | --- | --- |
| 特徴 | **SQL の変換** を依存順に管理 | **Python の DAG** で依存関係を定義 | **Data Catalog 連携** の ETL | **コピーと制御フロー** を 1 つに | **Beam** でバッチとストリームを共通化 |
| 処理の実行先 | **ウェアハウス** が SQL を実行 | Executor 経由の **Worker** | **Spark ワーカー**（DPU 単位） | **Integration Runtime** | **ワーカー VM** |
| 順序の決め方 | ref・source の **依存グラフ** | DAG の依存を **Scheduler** が判定 | **トリガー** でジョブを起動 | パイプライン内の **アクティビティ** と依存 | Beam の **実行グラフ** を融合して最適化 |
| 動かし方 | 自前 CI の **dbt Core** または dbt Cloud | 自前（Celery 等）または **MWAA** | **サーバーレス** | Azure の **マネージド** IR。プライベート接続は、対応するマネージド VNet／Private Link またはセルフホステッド IR を用途に応じて選ぶ | **フルマネージド** |
| 得意な処理 | ウェアハウス内の **ELT 変換** | **バッチの順序制御** と再試行 | S3 などの **形式変換** | 多様なストアの **コピー** | **ストリーム集計** と BigQuery 出力 |
| つまずきやすい点 | **自前でデータを処理しない** | **Scheduler とメタデータ DB** が要 | 対応ソースの **処理済み入力** を追跡。出力を巻き戻したり重複排除したりしない | Data Flow は **クラスター起動を待つ** | Streaming Engine の **既定は SDK・条件による**。Java は対応条件を満たすと既定で有効、それ以外は明示指定を確認 |

dbt は依存関係を解決して SQL を生成し、モデルの変換は接続先が実行する。compile はモデルを構築しないが、必要に応じて接続先にメタデータ等を問い合わせる。Airflow は主にタスクの順序と実行を調整する。Azure Data Factory は制御フローに加えて Copy や Mapping Data Flow も実行できる。AWS Glue と Google Cloud Dataflow はそれぞれ対応する基盤で変換ジョブを実行する。

## SQL の変換

| 観点 | dbt | SQLMesh |
| --- | --- | --- |
| 特徴 | ウェアハウス内の raw データへの **SQL select をモデルとして管理** し、依存を DAG で扱う | **プランで差分を検出** する。通常の変更ではバージョン別の物理テーブルを **参照の付け替え** で本番へ昇格できる。forward-only は既存の本番テーブルを使う |
| データモデル・実行モデル | この SQL モデルの例では、`ref` と `source` から依存順を決め、コンパイルした SQL を **対象のプラットフォームが実行** してテーブルやビューを作る | SQL か Python のモデル 1 つが **1 つのテーブルかビュー**。変更時にフィンガープリント付きのスナップショットを作る。forward-only では物理テーブルを新規作成せず本番表を再利用する場合がある |
| 一貫性・耐久性の仕組み | テストでデータを検査する。`manifest.json` にモデル・検査・依存関係を記録する。これはプロジェクトの成果物であり、実行状態を保存するデータベースや複数モデルの一括コミットを保証するものではない | **フィンガープリント付きの物理テーブル**。状態は別の保存先に置き、本番では Postgres を推奨。単体テストと監査がある |
| 拡張のしかた | 接続先ごとのアダプター（dbt-postgres、dbt-redshift など） | Python のモデルとマクロ。ゲートウェイ（`connection`・`state_connection` など）で接続先を設定する |
| 運用の形態 | dbt Core を CI や ECS で **利用者が運用**。dbt Cloud は未確認 | **利用者が運用する Python プロセスと DB**。マネージド版は未確認 |
| 得意な用途 | ウェアハウス内の **ELT 変換** | 変更の **影響範囲を計算前に把握** したい変換 |
| 注意点 | **自前でデータを処理しない**。SQL の実行はウェアハウスが担う | forward-only の変更は、開発環境の出力が **prod に再利用されない**。状態に ClickHouse・Spark・Trino は使えない |
| ライセンス | 未確認 | Apache License 2.0 |

## 選び方

- ウェアハウス内の変換を SQL とテストで管理する → **dbt**
- 複数のシステムにまたがるバッチの順序と再試行を Python で組む → **Apache Airflow**
- S3 のデータを Spark で変換し、Athena から同じ定義で読む → **AWS Glue**
- Azure 上の多様なデータストアの間でコピーし、ノーコードで変換する → **Azure Data Factory**
- Pub/Sub のイベントを集計して BigQuery に出す → **Google Cloud Dataflow**
- 変更の影響範囲をプランで確認し、計算済みの物理テーブルを付け替えて本番へ出す → **SQLMesh**

対応するデータソース、料金、配置方式、バージョンごとの機能は、各社の資料と契約で確認します。

## 公式資料

- [dbt Materializations](https://docs.getdbt.com/docs/build/materializations)
- [dbt Incremental models](https://docs.getdbt.com/docs/build/incremental-models)
- [dbt Snapshots](https://docs.getdbt.com/docs/build/snapshots)
- [Airflow Scheduler](https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/scheduler.html)
- [Airflow Celery Executor](https://airflow.apache.org/docs/apache-airflow-providers-celery/stable/celery_executor.html)
- [AWS Glue How it works](https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html)
- [AWS Glue job bookmarks](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html)
- [Azure Data Factory Integration runtime](https://learn.microsoft.com/en-us/azure/data-factory/concepts-integration-runtime)
- [Azure Data Factory Mapping data flows](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-overview)
- [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)
- [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)
- [What is dbt?](https://docs.getdbt.com/docs/introduction)
- [SQLMesh の概念の概要](https://sqlmesh.readthedocs.io/en/stable/concepts/overview/)
- [SQLMesh プランの概念](https://sqlmesh.readthedocs.io/en/stable/concepts/plans/)
- [SQLMesh 設定ガイド](https://sqlmesh.readthedocs.io/en/stable/guides/configuration/)
- [SQLMesh の GitHub リポジトリ](https://github.com/TobikoData/sqlmesh)
- [dbt compile](https://docs.getdbt.com/reference/commands/compile)
