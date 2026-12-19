# QuestDB Architecture <!-- ddd-anchor:questdb-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

QuestDB is a columnar database for time-series data. Writes first land in a write-ahead log (WAL), and a background job applies them to the table’s column files. SQL includes time-series extensions. This guide draws on official documentation reviewed in November 2026. Thread organization and detailed memory layout were not verified.

[QuestDB Docs: Storage model](https://questdb.com/docs/concept/storage-model/)

## 2. Ingestion paths <!-- ddd-anchor:2-%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E7%B5%8C%E8%B7%AF -->

QuestDB client libraries using QWP are recommended for new applications. ILP accommodates existing ILP output from InfluxDB, Telegraf, Kafka, Flink, and similar tools; HTTP (default port 9000) is recommended, and TCP (9009) remains for compatibility. PGWire is for PostgreSQL-compatible drivers and BI tools and defaults to port 8812. REST `/imp` imports CSV in bulk. ILP creates missing tables and columns from the first row; automatically created tables use DAY partitions.

[Ingestion overview](https://questdb.com/docs/ingestion-overview/) / [ILP overview](https://questdb.com/docs/ingestion/ilp/overview/)

## 3. WAL and the apply job <!-- ddd-anchor:3-wal-%E3%81%A8%E3%82%A2%E3%83%97%E3%83%A9%E3%82%A4%E3%82%B8%E3%83%A7%E3%83%96 -->

WAL is enabled by default. Writes are appended sequentially to WAL segments and committed. The sequencer assigns unique transaction numbers to establish apply order; it does not sort those numbers by row event time. The apply job sorts and batches transactions and applies them asynchronously, merging out-of-order rows at this stage. WAL requires `PARTITION BY`, and deduplication (`DEDUP UPSERT KEYS`) also depends on WAL. With the default `nosync`, an OS crash or power loss can lose committed transactions. Enterprise replicates segments to object storage at commit.

[Write-Ahead Log](https://questdb.com/docs/concept/write-ahead-log/)

## 4. Column files and partitions <!-- ddd-anchor:4-%E5%88%97%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3 -->

Tables are stored in per-column files. Fixed-width columns use one file each; variable-width types (VARCHAR and STRING) use two. Column files are append-oriented, and TableWriter handles out-of-order writes and deduplication. By default, the newest partition uses the native binary format. Tables are physically ordered by time-based partitioning and the designated timestamp. Partition directory organization, SYMBOL internals, and memory-mapping details were not stated in the documentation reviewed.

[Storage engine](https://questdb.com/docs/architecture/storage-engine/)

## 5. SQL extensions <!-- ddd-anchor:5-sql-%E6%8B%A1%E5%BC%B5 -->

- `SAMPLE BY`: Aggregates rows into equal time buckets based on the designated timestamp.
- `LATEST ON`: Returns the latest row for each key.
- `ASOF JOIN` / `LT JOIN` / `SPLICE JOIN` / `WINDOW JOIN` / `HORIZON JOIN`: Join rows by time.
- Materialized views precompute `SAMPLE BY` results and refresh as base data arrives.

[SQL extensions](https://questdb.com/docs/concept/sql-extensions/)

## 6. Tiered storage and Parquet <!-- ddd-anchor:6-%E9%9A%8E%E5%B1%A4%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%81%A8-parquet -->

There are three storage tiers: WAL, local table storage, and local or remote Parquet storage. Older partitions can become Parquet at creation, through partition conversion, or through storage policy in Enterprise. SQL can query Parquet partitions. Enterprise cold storage can move tier-three data to S3, Azure Blob, GCS, or NFS. Local Parquet conversion is distinct from remote Enterprise cold storage. read_parquet can query an external Parquet file; ingesting its SELECT results is distinct from converting an existing partition. Query results can also be exported to Parquet using `/exp`.

[Storage engine](https://questdb.com/docs/architecture/storage-engine/)

## 7. Implementation example: One self-managed server <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E5%8D%98%E4%B8%80%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC -->

A minimal example runs QuestDB on one self-managed host, with clients writing and users querying with SQL. It is representative, not a deployment case study.

| Role in the architecture | Implementation component |
| --- | --- |
| Ingestion clients and collectors; SQL users and BI tools | Customer-side clients and BI tools |
| Ingestion endpoints, WAL, apply job, and SQL engine | QuestDB process on a self-managed host |
| WAL segments, column files, and partitions | Local disk on the same host |

Sources: [Write-Ahead Log](https://questdb.com/docs/concept/write-ahead-log/) and [Storage engine](https://questdb.com/docs/architecture/storage-engine/). The example excludes Parquet tiering, replication, and Enterprise features. The source material did not specify the host count, host configuration, or process internals.
