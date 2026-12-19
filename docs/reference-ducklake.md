# DuckLake の基本アーキテクチャ

## 1. 位置づけと前提

DuckLake は、表のメタデータを SQL データベースに置き、データを Parquet ファイルで持つレイクハウスの形式である。仕様と `ducklake` 拡張は MIT ライセンスで、DuckDB の拡張として使う。DuckLake 1.0 は 2026 年 4 月 13 日に公開され、公式は本番利用に耐える版で後方互換を保証するとしている。1.1 は 2026 年 10 月公開の互換のある版と書かれている。2026 年 12 月 6 日に確認した。

Iceberg が JSON や Avro のファイルでたどるメタデータ（メタデータファイル、Manifest List、Manifest）を、DuckLake はデータベースの行として持つ。公式の主張では、カタログサーバーや追加の API が要らない。性能と規模の主張は公式の考え方によるもので、資料に測定値はない。出典 [DuckLake Manifesto](https://ducklake.select/manifesto/)

## 2. カタログ DB と接続

メタデータの置き場は、ACID トランザクションと主キーを持つ SQL データベースである。資料では次を挙げている。

| カタログ DB | 資料での位置づけ |
| --- | --- |
| DuckDB | 手元のファイルで 1 クライアントが使う。別プロセスは、すべて `READ_ONLY` で接続する場合に限り同時に開ける |
| SQLite | 手元で複数クライアントが使う。書き手は 1 つで、ロックの競合は再試行される |
| PostgreSQL | 複数の利用者、離れたクライアント向け。PostgreSQL 12 以降 |
| Quack | DuckDB のカタログをサーバーとして複数のクライアントへ公開する |
| MySQL | 非推奨。DuckDB の MySQL コネクタに既知の問題がある |

接続は `ATTACH 'ducklake:postgres:dbname=… host=…' AS lake (DATA_PATH 's3://…/')` の形で行い、`USE lake;` で既定にする。既存の DuckLake に再接続する場合は、保存済みの DATA_PATH を再利用する。新規作成時に DATA_PATH を省略できるのはローカルの DuckDB ファイルをカタログに使う場合で、拡張子も含むカタログファイル名に .files を付けた隣接フォルダが既定となる（例：`duckdb_database.ducklake.files`）。PostgreSQL など他のカタログで新規作成する場合は DATA_PATH を指定する。DuckLake の名前を付けずに文を実行すると、一時的なインメモリのデータベースに対して動く場合がある。出典 [Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database)、[DuckLake Introduction](https://ducklake.select/docs/stable/duckdb/introduction)、[Connecting](https://ducklake.select/docs/stable/duckdb/usage/connecting)

## 3. スナップショットとファイル一覧

変更ごとにスナップショットが 1 つ増える（番号 0 はカタログの初期化）。`FROM lake.snapshots();` で一覧し、`AT (VERSION => n)` で過去の版を読む。スナップショットは行の追加で済むため、資料では事前に整理しなくてよいとしている。メタデータには `ducklake_snapshot`、`ducklake_snapshot_changes`、`ducklake_data_file`、`ducklake_table_stats`、`ducklake_table_column_stats`、`ducklake_file_column_statistics` などの表がある（DuckLake 0.1 時点の例。1.0 の表構成は未確認）。ファイルごとの列統計はフィルタのプッシュダウンに使う。

## 4. データファイルと削除ファイル

ファイルに保存する表の行は Parquet に入る。資料では Iceberg とのデータファイル互換性を説明しているが、カタログをそのまま交換できるという意味ではない。ファイル上の行の削除を別ファイルに書く場合、既定は行位置を記録する Parquet 削除ファイルである。DuckLake 1.1 向け拡張の実験的な `WRITE_DELETION_VECTORS` を有効にすると、代わりに Puffin の削除ベクトルを書ける。インライン化の設定によっては、削除をカタログに保持する場合もある。更新は削除と挿入の組で表す。読むときは、統計で絞ったデータファイルに該当する削除情報を適用する。インデックス、主キー、外部キー、UNIQUE・CHECK 制約はない。出典 [DuckLake Introduction](https://ducklake.select/docs/stable/duckdb/introduction)、[Connecting](https://ducklake.select/docs/stable/duckdb/usage/connecting)、[Data Inlining](https://ducklake.select/docs/stable/duckdb/advanced_features/data_inlining)

## 5. データのインライン化

小さな挿入は Parquet にせず、カタログ側に直接置く（既定で有効）。無効にするには `CALL lake.set_option('data_inlining_row_limit', 0);` を使う。MotherDuck の資料では既定の行数の上限は 10 と書かれている。小さな書き込みのたびにファイルとメタデータの組が増えることを避けるための機能である。

## 6. 書き込みとコミット

インライン化せず新しいデータファイルを作る書き込みは 2 段で進む。クライアントが新しい Parquet をデータの保存先へ書き、その後でファイルの登録とスナップショットの追加を 1 回の SQL トランザクションでコミットする。コミットが成功するまで、そのファイルは新しいスナップショットの一部として読み手に見えない。インライン化する挿入では、その挿入のために新しい Parquet ファイルを先に作らず、行をカタログに格納する。公式は、この構成でファイル書き込み後のコミットを短くし、競合を検出しやすいと説明している。複数の表とスキーマにまたがる ACID トランザクションに対応する。出典 [DuckLake Manifesto](https://ducklake.select/manifesto/)、[Data Inlining](https://ducklake.select/docs/stable/duckdb/advanced_features/data_inlining)

## 7. メンテナンス

資料が挙げる手順は次のとおり。

- カタログ DB 自体の保守は DuckLake ではなく DB の側で行う（PostgreSQL なら `VACUUM` を時々行う程度）。
- 小さな書き込みが続いてインライン化を使わない場合は、`ducklake_merge_adjacent_files` で小さな Parquet を結合する。
- 古いスナップショットは `ducklake_expire_snapshots` で失効させる。失効後はその版へ時点読み取りできないが、失効だけで不要なファイルがすぐに消えるわけではない。
- 消去予定の古いファイルは `ducklake_cleanup_old_files` で掃除できる。長時間の読み取りが残っていないかと保持方針を確認し、失効と物理削除は別の操作として扱う。
- 削除済みの行が多いデータファイルは、`ducklake_rewrite_data_files` で書き直して読みの負荷を下げられる。
- `CHECKPOINT` は DuckLake 側の保守を設定に従ってまとめて行う。カタログ DB 自体の保守とは別である。

オプションの詳細と実行前の確認は [Recommended Maintenance](https://ducklake.select/docs/stable/duckdb/maintenance/recommended_maintenance)、[Expire Snapshots](https://ducklake.select/docs/stable/duckdb/maintenance/expire_snapshots)、[Cleanup of Files](https://ducklake.select/docs/stable/duckdb/maintenance/cleanup_of_files)、[Checkpoint](https://ducklake.select/docs/stable/duckdb/maintenance/checkpoint) を参照する。この実装例での保守手順・保持期間は未検証。

## 8. 公式資料

- [DuckLake 1.0](https://duckdb.org/2026/04/13/ducklake-10.html)
- [DuckLake](https://ducklake.select/)
- [DuckLake Manifesto](https://ducklake.select/manifesto/)
- [DuckLake Introduction](https://ducklake.select/docs/stable/duckdb/introduction)
- [Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database)
- [Recommended Maintenance](https://ducklake.select/docs/stable/duckdb/maintenance/recommended_maintenance)
- [MotherDuck DuckLake](https://motherduck.com/docs/integrations/file-formats/ducklake/)

## 9. 実装例：自前の PostgreSQL と S3 互換ストレージ

PostgreSQL をカタログ DB にし、S3 互換のオブジェクトストレージに Parquet を置く。DuckDB のクライアントが両方へつなぐ。

| 機能 | 担い手 | 配置・設定 |
| --- | --- | --- |
| クライアント、メンテナンス | DuckDB（ducklake・postgres・httpfs 拡張） | `ATTACH 'ducklake:postgres:…' (DATA_PATH 's3://…')`。結合などの関数もここから呼ぶ。 |
| カタログ DB・スナップショット・ファイル一覧・インライン行 | PostgreSQL | 12 以降。事前にデータベースを作る。 |
| データファイル・削除ファイル | S3 互換オブジェクトストレージ | 全クライアントが同じパスで参照できること。 |

複数のクライアントが同時に書く構成は、PostgreSQL のカタログ DB が前提である。S3 互換サーバーの部分読み取りには Range リクエストへの対応が必要（DuckDB の資料による）。個別のストレージ製品の指定は資料にない。資料を組み合わせた説明用の例で、実環境の検証は行っていない。

- [Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database)
- [DuckDB S3 API Support](https://duckdb.org/docs/2.0/core_extensions/httpfs/s3api.html)

## 10. 実装例：MotherDuck の DuckLake

`CREATE DATABASE my_ducklake (TYPE DUCKLAKE);` で作る。全面マネージドでは MotherDuck がデータもメタデータも持ち、手元の計算から基盤のストレージへは直接触れない。この図は、データを利用者の S3 バケットに置く構成（BYOB）を描く。バケットは S3 のほか R2、Azure Blob Storage、GCS、S3 互換にも置ける。メタデータ、表の統計、インライン行は MotherDuck に残る。

| 機能 | 担い手 |
| --- | --- |
| クライアント | 手元の DuckDB と MotherDuck の Duckling |
| カタログ・スナップショット・ファイル一覧・インライン行 | MotherDuck のメタデータカタログ（実体の DB は未確認） |
| データファイル・削除ファイル | 利用者の S3 バケット |

クエリは MotherDuck の計算で実行できる。BYOB なら、手元の DuckDB から `ducklake:` で接続し、Parquet の読み書きを手元で行い、メタデータだけ MotherDuck に任せる使い方もできる。制約は、書き込めるアカウントが 1 つであること、同時書き込みが追記のみで同時 DDL が不可であること、共有が読み取り専用の自動更新の共有に限られることである。リージョンやクラウドをまたぐ構成は遅延と転送料金が増える場合がある。MotherDuck のサービスが一般提供かプレビューかは資料に書かれていない。AWS は S3 の基盤を運用し、利用者がバケットとデータと権限を管理する。

- [MotherDuck DuckLake](https://motherduck.com/docs/integrations/file-formats/ducklake/)
- [DuckLake 1.0](https://duckdb.org/2026/04/13/ducklake-10.html)
