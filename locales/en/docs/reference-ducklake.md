# DuckLake architecture <!-- ddd-anchor:ducklake-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91%E3%81%A8%E5%89%8D%E6%8F%90 -->

DuckLake is a lakehouse format that stores table metadata in a SQL database and data in Parquet files. The specification and the `ducklake` extension are MIT-licensed; the latter is used as a DuckDB extension. DuckLake 1.0 was released on April 13, 2026, and the project describes it as production-ready with guaranteed backward compatibility. Version 1.1, released in October 2026, is described as backward-compatible. Checked on December 6, 2026.

DuckLake stores metadata as rows in a database, whereas Iceberg follows metadata files, manifest lists, and manifests stored as JSON and Avro files. The project argues that a separate catalog server or additional API is unnecessary. This is the project's architectural argument about performance and scale; the source does not provide measured results. Source: [DuckLake Manifesto](https://ducklake.select/manifesto/)

## 2. Catalog database and connection <!-- ddd-anchor:2-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0-db-%E3%81%A8%E6%8E%A5%E7%B6%9A -->

Metadata is stored in a SQL database with ACID transactions and primary keys. The documentation lists the following options.

| Catalog database | Role in the documentation |
| --- | --- |
| DuckDB | A local file for one client. Separate processes can open it concurrently only if they all connect in `READ_ONLY` mode. |
| SQLite | For multiple local clients. There is one writer at a time, and lock conflicts are retried. |
| PostgreSQL | For multiple users and remote clients. PostgreSQL 12 or later. |
| Quack | Expose a DuckDB catalog through a server to multiple clients. |
| MySQL | Not recommended. The DuckDB MySQL connector has known issues. |

Connect using `ATTACH 'ducklake:postgres:dbname=… host=…' AS lake (DATA_PATH 's3://…/')`, and set it as the default with `USE lake;`. When reattaching an existing DuckLake, reuse its stored DATA_PATH. For a new lake with a local DuckDB-file catalog, omitting DATA_PATH defaults to a sibling directory formed by appending .files to the full catalog filename, including its extension, for example `duckdb_database.ducklake.files`. Specify DATA_PATH when creating a lake with PostgreSQL or another catalog backend. Statements without a DuckLake qualifier may instead run against a temporary in-memory database. Sources: [Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database), [DuckLake Introduction](https://ducklake.select/docs/stable/duckdb/introduction), and [Connecting](https://ducklake.select/docs/stable/duckdb/usage/connecting).

## 3. Snapshots and file inventory <!-- ddd-anchor:3-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E4%B8%80%E8%A6%A7 -->

Each change adds a snapshot, with snapshot 0 marking catalog initialization. List snapshots with `FROM lake.snapshots();` and read an earlier version with `AT (VERSION => n)`. Because a snapshot is added as rows, the documentation says no preparatory cleanup is necessary. Metadata includes tables such as `ducklake_snapshot`, `ducklake_snapshot_changes`, `ducklake_data_file`, `ducklake_table_stats`, `ducklake_table_column_stats`, and `ducklake_file_column_statistics`. These are DuckLake 0.1 examples; the 1.0 table layout was not checked. Per-file column statistics support filter pushdown.

## 4. Data files and delete files <!-- ddd-anchor:4-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E5%89%8A%E9%99%A4%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB -->

Rows stored as files are written to Parquet. The documented Iceberg interoperability concerns data files, not interchangeable catalogs. When deletes of file-backed rows are written to a separate file, the default is a positional Parquet delete file. Enabling the experimental `WRITE_DELETION_VECTORS` option in the DuckLake 1.1 extension lets it write Puffin deletion vectors instead. Depending on the inlining configuration, deletions can also be held in the catalog. Updates are represented as a delete plus an insert. Reads apply the relevant deletion information to data files selected using statistics. Indexes, primary keys, foreign keys, UNIQUE constraints, and CHECK constraints are not supported. Sources: [DuckLake Introduction](https://ducklake.select/docs/stable/duckdb/introduction), [Connecting](https://ducklake.select/docs/stable/duckdb/usage/connecting), and [Data Inlining](https://ducklake.select/docs/stable/duckdb/advanced_features/data_inlining).

## 5. Data inlining <!-- ddd-anchor:5-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E3%82%A4%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E5%8C%96 -->

Small inserts go directly into the catalog rather than into Parquet; this feature is enabled by default. To disable it, use `CALL lake.set_option('data_inlining_row_limit', 0);`. MotherDuck's documentation gives 10 rows as the default limit. This avoids producing a new file and metadata entry for every small write.

## 6. Writes and commits <!-- ddd-anchor:6-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

Writes that create new data files instead of inlining them have two steps. The client writes new Parquet files to data storage, then registers them and adds the snapshot in one SQL transaction. Readers do not see those files as part of the new snapshot until the commit succeeds. An inlined insert stores rows in the catalog without first creating a new Parquet file for that insert. The project says this design permits a short commit after the file write and makes conflicts easier to detect. ACID transactions can span tables and schemas. Sources: [DuckLake Manifesto](https://ducklake.select/manifesto/) and [Data Inlining](https://ducklake.select/docs/stable/duckdb/advanced_features/data_inlining).

## 7. Maintenance <!-- ddd-anchor:7-%E3%83%A1%E3%83%B3%E3%83%86%E3%83%8A%E3%83%B3%E3%82%B9 -->

The documentation lists these steps.

- Maintain the catalog in the database itself, not in DuckLake; for PostgreSQL, occasional `VACUUM` may suffice.
- If small writes continue without inlining, use `ducklake_merge_adjacent_files` to merge small Parquet files.
- Use `ducklake_expire_snapshots` to expire old snapshots. An expired version is no longer available for time travel, but expiry alone does not immediately delete the unneeded files.
- Use `ducklake_cleanup_old_files` to clean up old files scheduled for deletion. Check retention policy and whether long-running reads still need the files; snapshot expiry and physical deletion are separate operations.
- Use `ducklake_rewrite_data_files` to rewrite data files with many deleted rows and reduce read overhead.
- `CHECKPOINT` runs DuckLake maintenance together according to the settings. This is separate from maintenance of the catalog database itself.

See [Recommended Maintenance](https://ducklake.select/docs/stable/duckdb/maintenance/recommended_maintenance), [Expire Snapshots](https://ducklake.select/docs/stable/duckdb/maintenance/expire_snapshots), [Cleanup of Files](https://ducklake.select/docs/stable/duckdb/maintenance/cleanup_of_files), and [Checkpoint](https://ducklake.select/docs/stable/duckdb/maintenance/checkpoint) for option details and checks before running maintenance. The examples do not validate a maintenance procedure or retention period.

## 8. Official Documentation <!-- ddd-anchor:8-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [DuckLake 1.0](https://duckdb.org/2026/04/13/ducklake-10.html)
- [DuckLake](https://ducklake.select/)
- [DuckLake Manifesto](https://ducklake.select/manifesto/)
- [DuckLake Introduction](https://ducklake.select/docs/stable/duckdb/introduction)
- [Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database)
- [Recommended Maintenance](https://ducklake.select/docs/stable/duckdb/maintenance/recommended_maintenance)
- [MotherDuck DuckLake](https://motherduck.com/docs/integrations/file-formats/ducklake/)

## 9. Implementation example: Self-managed PostgreSQL and S3-compatible storage <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-postgresql-%E3%81%A8-s3-%E4%BA%92%E6%8F%9B%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

Use PostgreSQL as the catalog database and store Parquet in S3-compatible object storage. The DuckDB client connects to both.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Client and maintenance | DuckDB with the ducklake, postgres, and httpfs extensions | `ATTACH 'ducklake:postgres:…' (DATA_PATH 's3://…')`. Call maintenance functions such as file merging from this client as well. |
| Catalog database, snapshots, file inventory, and inlined rows | PostgreSQL | Version 12 or later. Create the database in advance. |
| Data files and delete files | S3-compatible object storage | All clients must be able to reference the same path. |

In this configuration, concurrent writes by multiple clients assume a PostgreSQL catalog database. According to DuckDB documentation, partial reads from the S3-compatible server require Range requests. The sources do not specify an individual storage product. This illustrative configuration combines documentation and was not tested in a live environment.

- [Choosing a Catalog Database](https://ducklake.select/docs/stable/duckdb/usage/choosing_a_catalog_database)
- [DuckDB S3 API Support](https://duckdb.org/docs/2.0/core_extensions/httpfs/s3api.html)

## 10. Implementation example: DuckLake on MotherDuck <!-- ddd-anchor:10-%E5%AE%9F%E8%A3%85%E4%BE%8Bmotherduck-%E3%81%AE-ducklake -->

Create it with `CREATE DATABASE my_ducklake (TYPE DUCKLAKE);`. In the fully managed configuration, MotherDuck stores both data and metadata; local compute cannot directly access the underlying storage. This diagram shows bring your own bucket (BYOB), which stores data in the user's S3 bucket. The bucket can also be on R2, Azure Blob Storage, GCS, or S3-compatible storage. Metadata, table statistics, and inlined rows remain on MotherDuck.

| Function | Component |
| --- | --- |
| Client | Local DuckDB and MotherDuck Duckling |
| Catalog, snapshots, file inventory, and inlined rows | MotherDuck metadata catalog (underlying database not verified) |
| Data files and delete files | User-owned S3 bucket |

Queries can run on MotherDuck compute. In a BYOB setup, local DuckDB can also connect using `ducklake:`, read and write Parquet locally, and rely on MotherDuck only for metadata. The restrictions described are one account with write access, append-only concurrent writes with no concurrent DDL, and sharing limited to read-only shares that update automatically. Cross-region or cross-cloud deployments can add latency and transfer charges. The sources reviewed did not say whether the MotherDuck service was generally available or in preview. AWS operates S3 infrastructure; the user manages the bucket, data, and permissions.

- [MotherDuck DuckLake](https://motherduck.com/docs/integrations/file-formats/ducklake/)
- [DuckLake 1.0](https://duckdb.org/2026/04/13/ducklake-10.html)
