# テーブル形式の違い

| 観点 | Apache Iceberg | Delta Lake | Apache Hudi | Apache Paimon | DuckLake |
| --- | --- | --- | --- | --- | --- |
| 特徴 | **メタデータの木** でテーブルを表す | **_delta_log** のコミットで状態を決める | **タイムライン** でコミットを管理 | **LSM 型** で主キー更新と変更ログを扱う | メタデータを **SQL データベース** に置く |
| 状態の持ち方 | メタデータが **スナップショット** を指す | JSON のコミットと **チェックポイント** | **instant** (requested, inflight, completed) | **スナップショット** とマニフェスト | カタログ DB の表がスナップショットとファイル一覧を持つ |
| 更新の仕方 | データ変更のコミットは **新しいスナップショット** を公開する。メタデータだけの更新は必ずしもスナップショットを作らない | **楽観的並行制御** で書き込みを検証し、互換性のない競合を拒否する | **Copy-on-Write と Merge-on-Read** を選ぶ | 主キーテーブルの **upsert** を設定した merge engine で解決する。コンパクションはファイルを整理する | Parquet データファイルを先に書き、カタログの **SQL トランザクション** でメタデータ変更をコミット |
| 読み書きするエンジン | Spark・Trino など **複数のエンジン** | **Spark** など | **Spark・Flink** など | **Flink・Spark** など。対応する操作や変更ログの扱いはエンジンと設定による | **DuckDB** の ducklake 拡張 |
| 運用で要る作業 | **古いスナップショットの整理** | 用途に応じて **OPTIMIZE と VACUUM** を実行。VACUUM の保持期間が履歴読み取りに影響する | Merge-on-Read は **コンパクション** | **コンパクション** とスナップショット保持を分ける。設定により変更ログを生成する | **ファイル結合と古いスナップショットの失効・掃除** |

テーブル形式は、複数ファイルのスキーマ・状態・更新履歴などの持ち方を決めます。カタログは、テーブル名や名前空間から現在のメタデータを解決し、実装によってコミットや認可も担います。Iceberg REST Catalog はその API であって、別のテーブル形式ではありません。REST コミットではクライアントが要件と更新を送り、サーバーが検証して新しいメタデータを公開します。Snowflake・Glue など個別の提供機能や認証方式はこの共通仕様から自動的には決まりません。

## 選び方

- 複数のエンジンから同じテーブルを読み書きする → **Apache Iceberg**
- Spark でログを再生して表の状態を決め、MERGE やタイムトラベルを使う → **Delta Lake**
- キー単位の upsert・delete と CDC の取り込み、増分クエリを使う → **Apache Hudi**
- Flink で主キーを更新し、変更ログを下流へ流す → **Apache Paimon**
- DuckDB から使い、メタデータを PostgreSQL などの SQL データベースに置く → **DuckLake**

Iceberg v3 では Puffin に格納する削除ベクトルなどが追加されています。ファイル形式、テーブル形式の版、カタログの対応機能は別です。新規テーブルの既定の形式バージョンもエンジン・SDK・設定によって異なります。読み書きする全クライアントの対応を確認してから機能を有効にします。

## 公式資料

- [Iceberg Spark Quickstart](https://iceberg.apache.org/spark-quickstart/)
- [Iceberg REST Catalog](https://iceberg.apache.org/docs/latest/rest-catalog/)
- [Delta Lake PROTOCOL](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)
- [Delta Lake Concurrency control](https://docs.delta.io/latest/concurrency-control.html)
- [Delta Lake Optimizations](https://docs.delta.io/latest/optimizations-oss.html)
- [Hudi Concepts](https://hudi.apache.org/docs/concepts/)
- [Hudi Compaction](https://hudi.apache.org/docs/compaction/)
- [Paimon Basic Concepts](https://paimon.apache.org/docs/2.1/concepts/basic-concepts/)
- [Paimon Primary Key Table](https://paimon.apache.org/docs/2.1/primary-key-table/)
- [DuckLake 1.0](https://duckdb.org/2026/04/13/ducklake-10.html)
- [DuckLake Manifesto](https://ducklake.select/manifesto/)
- [DuckLake Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database)
- [Iceberg table format specification](https://iceberg.apache.org/spec/)
- [Iceberg REST commit protocol](https://iceberg.apache.org/docs/latest/rest-protocol/)
- [Paimon compaction](https://paimon.apache.org/docs/2.1/primary-key-table/compaction/)
- [DuckLake specification: snapshots and writes](https://ducklake.select/docs/stable/specification/queries)
