# DuckDB: Writing to Iceberg Tables <!-- ddd-anchor:duckdbiceberg-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%B8%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Using DuckDB with an Iceberg REST catalog attached via ATTACH, we add rows to a hypothetical `sales.orders` table and update them. The table name and SQL are illustrative; no results from running them in a real environment are included. The source is the DuckDB 2.0 documentation (retrieved December 6, 2026). When each feature was added across DuckDB versions has not been checked.

## 2. ATTACH the catalog <!-- ddd-anchor:2-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%82%92-attach-%E3%81%99%E3%82%8B -->

Writes are available only for tables in a REST catalog attached with ATTACH. Tables read directly with `iceberg_scan` cannot be written to. The reason given in the documentation is that "a catalog is required to commit the new table metadata."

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

Authentication is selected with `AUTHORIZATION_TYPE`. The default is `OAUTH2`; the other options are `SIGV4` and `NONE`. The default for `ACCESS_DELEGATION_MODE` is `vended_credentials`, which uses storage credentials issued by the catalog. Setting `ENDPOINT_TYPE` to `S3_TABLES` or `GLUE` sets SigV4, the endpoint, and defaults such as `STAGE_CREATE_TABLES` all at once. Using S3, GCS, or Azure storage also requires the `httpfs` or `azure` extension.

## 3. Write statements and merge-on-read <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E6%96%87%E3%81%A8-merge-on-read -->

Iceberg namespaces appear as DuckDB schemas.

```sql
CREATE SCHEMA iceberg_catalog.sales;
CREATE TABLE iceberg_catalog.sales.orders (order_id BIGINT, amount DECIMAL(10,2))
  WITH ('format-version' = '2');
INSERT INTO iceberg_catalog.sales.orders VALUES (1, 100.00);
UPDATE iceberg_catalog.sales.orders SET amount = 120.00 WHERE order_id = 1;
```

The write operations listed in the documentation are CREATE SCHEMA/TABLE, CTAS, INSERT, UPDATE, DELETE, MERGE INTO, ALTER TABLE (adding, renaming, dropping columns, changing column types, etc.), and DROP. Partitioned tables can also be written to, and `PARTITIONED BY` accepts identity, `year`, `month`, `day`, `hour`, `bucket`, and `truncate`. Because Iceberg tables have no primary keys, the documentation recommends MERGE INTO for upserts.

UPDATE, DELETE, and MERGE INTO operate in merge-on-read mode. Copy-on-write is not supported. Setting `write.update.mode` or `write.delete.mode` to anything other than merge-on-read causes the operation to fail.

## 4. Files written and commits <!-- ddd-anchor:4-%E6%9B%B8%E3%81%8B%E3%82%8C%E3%82%8B%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

- Appended rows are written to Parquet data files. Files roll over at row group boundaries. `write.target-file-size-bytes` and `write.parquet.row-group-size-bytes` take effect.
- For updates and deletes, the positions of deleted rows are written to delete files: Parquet positional deletes for v2 tables, and deletion vectors in Puffin files for v3 tables.
- Commits are made through requests to the catalog. The documentation states that "the catalog commits the new table metadata." ALTER TABLE updates `current-schema-id`, and other Iceberg engines see the change the next time they call `LoadTableInformation`.
- The ATTACH options `STAGE_CREATE_TABLES`, `DISABLE_MULTI_TABLE_COMMIT`, and `SKIP_CREATE_TABLE_METADATA_UPDATES` are workarounds for catalogs that support only part of the REST specification. When `REMOVE_FILES_ON_DELETE` is enabled, files created within a transaction are cleaned up on ROLLBACK or on commit retry.
- The DuckDB documentation does not describe the procedure for writing manifests and manifest lists. Unverified.

## 5. Limitations and points not confirmed in the documentation <!-- ddd-anchor:5-%E5%88%B6%E7%B4%84%E3%81%A8%E8%B3%87%E6%96%99%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%A7%E3%81%8D%E3%81%AA%E3%81%8B%E3%81%A3%E3%81%9F%E7%82%B9 -->

- Tables accessed via `iceberg_scan` cannot be written to. Copy-on-write is not supported. The `GEOGRAPHY` type is not supported.
- v3 tables support `VARIANT`, `TIMESTAMP_NS`, deletion vectors, and row lineage tracking. A table can be upgraded to v3 with `ALTER TABLE ... SET ('format-version' = 3)`. The default for new tables is 2, set by `iceberg_default_format_version`.
- S3 Tables: The DuckDB 2.0 catalogs documentation presents the direct S3 Tables connection as a read example. In the section on the separate AWS Glue connection path, it documents `CREATE TABLE` for an S3 Tables federated catalog. The direct endpoint's `ENDPOINT_TYPE s3_tables` sets `STAGE_CREATE_TABLES` to false and `PURGE_REQUESTED` to true; those defaults do not establish which operations are supported. Writes through the direct endpoint and INSERT, UPDATE, DELETE, and MERGE INTO, which are not demonstrated in the Glue example, remain unverified.
- The Polaris and Lakekeeper examples do not explicitly state write support. Only the SeaweedFS section explicitly states that `CREATE SCHEMA`, `CREATE TABLE`, `INSERT`, and `DROP TABLE` work with the default ATTACH.
- The 2.0 documentation states that MERGE INTO is supported. Discrepancies with documentation for other versions were not checked this time.
- `ENDPOINT_TYPE s3_tables` is not compatible with China region endpoints. Specify `URI` and `AUTHORIZATION_TYPE 'sigv4'` explicitly.
- Supported storage is S3, S3 Tables, GCS, and ADLS.

## 6. Official Documentation <!-- ddd-anchor:6-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [DuckDB Writing to Iceberg](https://duckdb.org/docs/2.0/core_extensions/iceberg/writing_to_iceberg.html)
- [DuckDB Iceberg Extension](https://duckdb.org/docs/2.0/core_extensions/iceberg/overview.html)
- [DuckDB Iceberg Catalogs](https://duckdb.org/docs/2.0/core_extensions/iceberg/catalogs.html)
- [DuckDB Iceberg Options](https://duckdb.org/docs/2.0/core_extensions/iceberg/iceberg_options.html)

## 7. Implementation example: self-hosted SeaweedFS (REST catalog and S3-compatible storage) <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-seaweedfsrest-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%A8-s3-%E4%BA%92%E6%8F%9B%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

This uses the SeaweedFS example from DuckDB's Iceberg catalogs documentation. The documentation states that reads and writes work with the default ATTACH options. This is a representative configuration assembled from multiple sources, not an actual deployment or a configuration verified to work. SeaweedFS's internal architecture and where table metadata is stored are unverified.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Write SQL | Connection that sends SQL to DuckDB | Run from the CLI or Python. |
| Catalog ATTACH, merge-on-read check, Iceberg writes, iceberg_scan | DuckDB (iceberg and httpfs extensions) | `ATTACH 'table_bucket_name' AS seaweedfs_catalog (TYPE iceberg, URI 'http://seaweedfs_host:8181', SECRET seaweedfs_secret)` |
| Iceberg REST catalog, table metadata | SeaweedFS REST catalog (8181) | The OAuth2 token URI is `http://seaweedfs_host:8181/v1/oauth/tokens`. |
| Data files, delete files | SeaweedFS S3 endpoint (8333) | The S3 SECRET uses `ENDPOINT 'seaweedfs_host:8333'`, `URL_STYLE 'path'`, and `USE_SSL false`. |

The following components are added in this implementation.

- Iceberg and S3 SECRETs, which hold the client ID and access key, the OAuth2 server URI, and the S3 endpoint.

Official documentation

- [DuckDB Iceberg Catalogs](https://duckdb.org/docs/2.0/core_extensions/iceberg/catalogs.html)
- [DuckDB Writing to Iceberg](https://duckdb.org/docs/2.0/core_extensions/iceberg/writing_to_iceberg.html)
- [DuckDB Iceberg Options](https://duckdb.org/docs/2.0/core_extensions/iceberg/iceberg_options.html)
