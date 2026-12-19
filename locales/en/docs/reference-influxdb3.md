# InfluxDB 3 basic architecture <!-- ddd-anchor:influxdb-3-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

InfluxDB 3 is a time-series database built on Apache Arrow, DataFusion, Parquet, and Flight (the FDAP stack). Core runs as one process and can start from one executable or Docker container. Enterprise can also run on one node but supports compaction for historical queries, multi-node high availability, and read replicas. Core targets monitoring and collection of recent data. With the default file-count limit and generation duration, a query can cover up to approximately 72 hours, sometimes less depending on ingestion. This is not the retention period. Core enforces database retention at query time, and data does not expire by default. This follows the official documentation as of November 2026. See [InfluxDB 3 Core: WAL and Parquet](reference-influxdb3-storage-internals.md) for WAL and Parquet persistence details.

[InfluxDB 3 Core and Enterprise architecture](https://www.influxdata.com/blog/influxdb3-core-enterprise-architecture)

## 2. Data model <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%A2%E3%83%87%E3%83%AB -->

A server has databases, databases have tables, and tables have columns. A database corresponds to a v2 bucket, and a table to a v1 or v2 measurement. Columns are tags (dictionary-encoded strings), fields (int64, float64, uint64, bool, or string), or time (nanosecond precision). Tags and time make up the primary key; tag column definitions cannot be changed later. The schema is established on write.

[Get started with InfluxDB 3 Core](https://docs.influxdata.com/influxdb3/core/get-started/)

## 3. Write interfaces <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%AE%E5%85%A5%E5%8F%A3 -->

Write using the `influxdb3` CLI, HTTP API, v1/v2/v3 client libraries, Telegraf, or the processing engine. The default endpoint is `localhost:8181`. Writes are buffered in memory and flushed to the WAL every second by default. With `no_sync=false` (the default), writes are acknowledged after the flush. Write API endpoints and formats were not specified in the material reviewed and were not verified.

[InfluxDB 3 Core durability](https://docs.influxdata.com/influxdb3/core/reference/internals/durability/)

## 4. Persistence and object storage <!-- ddd-anchor:4-%E6%B0%B8%E7%B6%9A%E5%8C%96%E3%81%A8%E3%82%AA%E3%83%96%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%82%B9%E3%83%88%E3%82%A2 -->

After WAL persistence, data enters an Arrow queryable buffer. By default, older data is written as Parquet to object storage every ten minutes, while the most recent five minutes stay in memory. The persisted Parquet is cached in memory, avoiding object storage reads for recent queries. With object storage configured, it is the only persistence layer (diskless). Configuration guides cover Amazon S3, MinIO, Google Cloud Storage, and Azure Blob Storage.

[InfluxDB 3 Core durability](https://docs.influxdata.com/influxdb3/core/reference/internals/durability/)

## 5. Query engine <!-- ddd-anchor:5-%E3%82%AF%E3%82%A8%E3%83%AA%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3 -->

[Apache DataFusion](reference-apache-datafusion.md) runs SQL and InfluxQL queries. Clients include the CLI, HTTP API, InfluxDB 3 Explorer, v1 client libraries, Flight SQL clients, and Grafana. Flux behavior was not verified.

[InfluxDB 3 Core and Enterprise architecture](https://www.influxdata.com/blog/influxdb3-core-enterprise-architecture)

## 6. Processing engine <!-- ddd-anchor:6-%E3%83%97%E3%83%AD%E3%82%BB%E3%82%B7%E3%83%B3%E3%82%B0%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3 -->

The embedded Python processing engine runs on data arrival, on demand, or on a schedule. Plugins can transform or normalize data, send alerts, downsample, and replicate data. It is presented as a successor to Kapacitor 1.x and Flux Tasks.

[InfluxDB 3 Core and Enterprise architecture](https://www.influxdata.com/blog/influxdb3-core-enterprise-architecture)

## 7. Enterprise node modes <!-- ddd-anchor:7-enterprise-%E3%81%AE%E3%83%8E%E3%83%BC%E3%83%89%E3%83%A2%E3%83%BC%E3%83%89 -->

Enterprise uses `--mode` to assign roles: `ingest` for ingestion and line protocol parsing, `query` for queries, `compact` for background compaction, `process` for the processing engine (requires `--plugin-dir`), and `all` for a single node. Query nodes can scale horizontally because they read the same object store. Each node writes to its own area of the store, which other nodes can continue reading if it fails. The recommended multi-node deployment uses a dedicated compactor. Detailed differences from Core were not verified in the sources reviewed.

[Enterprise clustering](https://docs.influxdata.com/influxdb3/enterprise/admin/clustering/)

## 8. Implementation example: Enterprise nodes by role <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Benterprise-%E3%81%AE%E5%BD%B9%E5%89%B2%E5%88%A5%E3%83%8E%E3%83%BC%E3%83%89 -->

| Function | Component |
| --- | --- |
| Write sources | Telegraf |
| Ingestion, WAL, schema, and buffers | Node with `--mode ingest` |
| Processing engine | Node with `--mode process` (requires `--plugin-dir`) |
| Query | Node with `--mode query` (DataFusion, SQL, and InfluxQL) |
| Compactor | Node with `--mode compact` |
| Query clients | Grafana |
| Persistence | S3-compatible object storage |

This is a representative configuration, not an actual or verified deployment. A single-process Core deployment has no compactor. Node counts, how query nodes access the ingest nodes' newest data, host types, and authentication settings were not verified.
