# Fivetran：初回同期と PostgreSQL の WAL

## 1. 初回同期

接続の設定とテスト後に、選択したテーブルの履歴を取り込む。Destination へのロードは抽出と並行して進むことがあるため、失敗時は同期先への反映を確かめる。ここでは主キーを持つ注文テーブルを使う。[Sync Overview](https://fivetran.com/docs/core-concepts/syncoverview)

## 2. WAL からの増分同期

PostgreSQL の論理レプリケーションは WAL を論理デコードし、Fivetran は `pgoutput` プラグインで変更を読む。Publication は公開する表や操作の範囲を決める。論理レプリケーションスロットは、読み残した変更に必要な WAL をソースが保持するために使う。変更が続く間に RDS のスロットが進まないと、保持される WAL が増えて空き容量を消費し得る。現在の公式資料で案内されている増分方式は論理レプリケーションと Query-Based で、旧 XMIN と Teleport Sync は Query-Based に置き換えられた。この例は論理レプリケーションを使う。[PostgreSQL Connector](https://fivetran.com/docs/connectors/databases/postgresql) [Amazon RDS の論理レプリケーション](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)

## 3. 次の同期と削除

Fivetran の cursor は次の同期の読み始めを決める論理的な進捗の目印である。公式用語集は PostgreSQL の cursor を WAL の記録に関連づけるが、その物理 LSN や論理スロットの位置との具体的な対応は明らかにしていない。PostgreSQL の論理スロットは WAL の保持を担う。この例のように主キー付きの表を論理レプリケーションで同期する場合、全主キー列を publication に含め、Fivetran ユーザーに各列の読み取り権限を与える。同期先では主キーで挿入・更新を反映し、ソフトデリートモードでは捕捉した削除を `_fivetran_deleted = TRUE` で示す。History mode や Query-Based の削除捕捉はこの例と同じ扱いではない。[Fivetran Glossary](https://fivetran.com/docs/getting-started/glossary#cursor) [PostgreSQL Connector](https://fivetran.com/docs/connectors/databases/postgresql)

## 4. 失敗時に確認する箇所

Fivetran 側は同期履歴とエラーを調べる。RDS 側はスロットと WAL 保持量、Snowflake 側は同期先の反映済み行を確認する。増分同期と再同期は別の操作である。PostgreSQL に既定値付きの列を追加しても、既存行の変更として論理レプリケーションに流れない変更は増分同期で反映されない。その既定値を同期先の既存行にも反映する必要がある場合は、公式資料に従い、表を完全に再同期する。cursor の保管先、コミット順序、再試行境界、実運用の監視しきい値は未確認である。[PostgreSQL Connector](https://fivetran.com/docs/connectors/databases/postgresql) [Amazon RDS の論理レプリケーション](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)

## 5. 実装例：RDS の変更を Snowflake に反映

| 機能 | 担い手 |
| --- | --- |
| 初回の履歴 | Amazon RDS for PostgreSQL の注文テーブル |
| 変更の公開・保持 | PostgreSQL の publication、WAL、`pgoutput` の論理レプリケーションスロット |
| 初回・増分同期と進捗 | Fivetran SaaS の PostgreSQL 接続 |
| ロード | Snowflake Warehouse と専用サービスユーザー |
| 同期した行 | Snowflake の同期先テーブル |

利用者は RDS 主インスタンスのパラメーターグループで `rds.logical_replication` を有効にする。Fivetran 用ユーザーにテーブルの読み取りと `rds_replication` を付与する。この例は直接接続を選び、RDS の TLS と接続元の許可範囲を設定する。Snowflake には専用サービスユーザーの公開鍵、ロール、Warehouse、書き込み先の権限を設定する。Fivetran の設定には対応する秘密鍵を登録する。

AWS は RDS の基盤、Fivetran は同期処理、Snowflake は Warehouse とストレージのサービス基盤を運用する。利用者は接続の設定、同期対象、権限とデータを管理する。図は公式資料を組み合わせた例である。選定リージョンと実動作は未確認である。

- [PostgreSQL Connector Setup Guide](https://fivetran.com/docs/connectors/databases/postgresql/setup-guide)
- [Amazon RDS for PostgreSQL の論理レプリケーション](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)
- [Snowflake Destination Setup Guide](https://fivetran.com/docs/destinations/snowflake/setup-guide)
