# DuckDB：Iceberg テーブルへの書き込み

## 1. 題材と範囲

Iceberg REST カタログを ATTACH した DuckDB で、架空の `sales.orders` テーブルに行を追加し、更新する。テーブル名と SQL は説明用で、実環境で動かした結果は含まない。資料は DuckDB 2.0 のドキュメント（2026年12月6日取得）。DuckDB の版ごとの追加時期は確認していない。

## 2. カタログを ATTACH する

書き込みは、REST カタログを ATTACH した表にだけ使える。`iceberg_scan` で直接読んだ表には書けない。資料の理由は「新しいテーブルメタデータをコミットするカタログが必要」である。

```sql
CREATE SECRET iceberg_secret (
    TYPE iceberg,
    CLIENT_ID 'admin',
    CLIENT_SECRET 'password',
    OAUTH2_SERVER_URI 'https://catalog.example.com/v1/oauth/tokens'
);
ATTACH 'warehouse' AS iceberg_catalog (
    TYPE iceberg,
    SECRET iceberg_secret,
    URI 'https://catalog.example.com'
);
```

認証は `AUTHORIZATION_TYPE` で選ぶ。既定は `OAUTH2`、ほかに `SIGV4` と `NONE`。`ACCESS_DELEGATION_MODE` の既定は `vended_credentials` で、カタログが発行するストレージの認証情報を使う。`ENDPOINT_TYPE` に `S3_TABLES` か `GLUE` を指定すると、SigV4 と接続先、`STAGE_CREATE_TABLES` などの既定値がまとめて決まる。S3 や GCS、Azure のストレージを使うには、`httpfs` か `azure` 拡張も必要である。

## 3. 書き込み文と merge-on-read

Iceberg の名前空間は DuckDB のスキーマとして見える。

```sql
CREATE SCHEMA iceberg_catalog.sales;
CREATE TABLE iceberg_catalog.sales.orders (order_id BIGINT, amount DECIMAL(10,2))
  WITH ('format-version' = '2');
INSERT INTO iceberg_catalog.sales.orders VALUES (1, 100.00);
UPDATE iceberg_catalog.sales.orders SET amount = 120.00 WHERE order_id = 1;
```

資料が挙げる書き込み操作は、CREATE SCHEMA・TABLE、CTAS、INSERT、UPDATE、DELETE、MERGE INTO、ALTER TABLE（列の追加・改名・削除・型変更など）、DROP である。パーティション付きの表にも書け、`PARTITIONED BY` に identity、`year`、`month`、`day`、`hour`、`bucket`、`truncate` を指定できる。Iceberg の表には主キーがないため、資料は upsert に MERGE INTO を勧めている。

UPDATE、DELETE、MERGE INTO は merge-on-read で動く。copy-on-write は使えない。`write.update.mode` か `write.delete.mode` に merge-on-read 以外を設定すると失敗する。

## 4. 書かれるファイルとコミット

- 追加した行は Parquet のデータファイルに書かれる。ファイルは行グループの境界で切り替わる。`write.target-file-size-bytes` と `write.parquet.row-group-size-bytes` が効く。
- 更新・削除では、削除位置を削除ファイルに書く。v2 の表は Parquet の positional delete、v3 の表は Puffin ファイルの deletion vector である。
- コミットはカタログへの要求で行う。資料は「カタログが新しいテーブルメタデータをコミットする」と書く。ALTER TABLE は `current-schema-id` を更新し、ほかの Iceberg エンジンは次に `LoadTableInformation` を呼んだときに変更を見る。
- ATTACH の `STAGE_CREATE_TABLES`、`DISABLE_MULTI_TABLE_COMMIT`、`SKIP_CREATE_TABLE_METADATA_UPDATES` は、REST 仕様の一部にしか対応しないカタログ向けの回避設定である。`REMOVE_FILES_ON_DELETE` が有効なとき、ROLLBACK やコミットの再試行でトランザクション内に作ったファイルが片付けられる。
- マニフェストとマニフェストリストの書き込み手順は、DuckDB の資料に記述がない。未確認。

## 5. 制約と、資料で確認できなかった点

- `iceberg_scan` の表には書けない。copy-on-write は使えない。`GEOGRAPHY` 型は未対応。
- v3 の表は `VARIANT`、`TIMESTAMP_NS`、deletion vector、行系統の追跡に対応する。`ALTER TABLE ... SET ('format-version' = 3)` で v3 にできる。新しい表の既定は `iceberg_default_format_version` の 2。
- S3 Tables：DuckDB 2.0 のカタログ資料は、S3 Tables への直接接続の例を読み取りとして説明している。別の接続経路である AWS Glue の節は、S3 Tables のフェデレーテッドカタログで `CREATE TABLE` が使えると説明している。直接接続の `ENDPOINT_TYPE s3_tables` が設定する `STAGE_CREATE_TABLES`（false）と `PURGE_REQUESTED`（true）は、操作の対応を証明しない。直接接続での書き込みと、Glue の例で明示されていない INSERT、UPDATE、DELETE、MERGE INTO は未確認である。
- Polaris と Lakekeeper の例は、書き込み対応を明記していない。SeaweedFS の節だけが、既定の ATTACH で `CREATE SCHEMA`、`CREATE TABLE`、`INSERT`、`DROP TABLE` が動くと明記している。
- MERGE INTO は 2.0 の資料で対応と書かれている。ほかの版の資料との食い違いは、今回は確認していない。
- `ENDPOINT_TYPE s3_tables` は中国リージョンの接続先に合わない。`URI` と `AUTHORIZATION_TYPE 'sigv4'` を明示する。
- 対応するストレージは S3、S3 Tables、GCS、ADLS である。

## 6. 公式資料

- [DuckDB Writing to Iceberg](https://duckdb.org/docs/2.0/core_extensions/iceberg/writing_to_iceberg.html)
- [DuckDB Iceberg Extension](https://duckdb.org/docs/2.0/core_extensions/iceberg/overview.html)
- [DuckDB Iceberg Catalogs](https://duckdb.org/docs/2.0/core_extensions/iceberg/catalogs.html)
- [DuckDB Iceberg Options](https://duckdb.org/docs/2.0/core_extensions/iceberg/iceberg_options.html)

## 7. 実装例：自前の SeaweedFS（REST カタログと S3 互換ストレージ）

DuckDB の Iceberg カタログ資料にある SeaweedFS の例を使う。資料は、既定の ATTACH オプションで読み書きできると記す。複数の資料を組み合わせた代表的な構成で、実際の導入事例や動作検証済みの構成ではない。SeaweedFS の内部構成と、テーブルメタデータの保存場所は未確認。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| 書き込み SQL | DuckDB に SQL を送る接続 | CLI や Python から実行する。 |
| カタログの ATTACH、merge-on-read の検査、Iceberg 書き込み、iceberg_scan | DuckDB（iceberg・httpfs 拡張） | `ATTACH 'table_bucket_name' AS seaweedfs_catalog (TYPE iceberg, URI 'http://seaweedfs_host:8181', SECRET seaweedfs_secret)` |
| Iceberg REST カタログ、テーブルメタデータ | SeaweedFS の REST カタログ（8181） | OAuth2 のトークン URI は `http://seaweedfs_host:8181/v1/oauth/tokens`。 |
| データファイル、削除ファイル | SeaweedFS の S3 エンドポイント（8333） | S3 の SECRET は `ENDPOINT 'seaweedfs_host:8333'`、`URL_STYLE 'path'`、`USE_SSL false`。 |

実装で加わる部品を以下に示す。

- Iceberg と S3 の SECRET。クライアント ID とアクセスキー、OAuth2 サーバー URI、S3 エンドポイントを持つ。

公式資料

- [DuckDB Iceberg Catalogs](https://duckdb.org/docs/2.0/core_extensions/iceberg/catalogs.html)
- [DuckDB Writing to Iceberg](https://duckdb.org/docs/2.0/core_extensions/iceberg/writing_to_iceberg.html)
- [DuckDB Iceberg Options](https://duckdb.org/docs/2.0/core_extensions/iceberg/iceberg_options.html)
