# Table metadata and partitions in Hive Metastore <!-- ddd-anchor:hive-metastore-%E3%81%AE%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%81%A8%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Hive Metastore stores definitions for databases, tables, partitions, and other objects in a relational database and exposes them through a Thrift service. The underlying data remains in storage such as S3 or HDFS, not in the metastore. Based on the official documentation available in November 2026.

[Hive Metastore Administration](https://hive.apache.org/docs/latest/admin/adminmanual-metastore-administration/)

## 2. Thrift service and metastore database <!-- ddd-anchor:2-thrift-%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%81%A8%E3%83%A1%E3%82%BF%E3%82%B9%E3%83%88%E3%82%A2-db -->

The client and server communicate over Thrift. The default port is 9083. The client sets `hive.metastore.uris` to `thrift://<host>:<port>` (for the standalone service in Hive 3.0 and later, use `metastore.thrift.uris`). The service is stateless and can be replicated for redundancy. DataNucleus (JDO) persists definitions to a relational database. Embedded Derby is intended for unit tests; use an external database for production. Documented tested databases include MySQL, MariaDB, PostgreSQL, Oracle, and Microsoft SQL Server.

[Hive Metastore Administration (3.0)](https://hive.apache.org/docs/latest/admin/adminmanual-metastore-3-0-administration/)

## 3. Tables, partitions, and storage descriptors <!-- ddd-anchor:3-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E8%A8%98%E8%BF%B0%E5%AD%90 -->

The metastore stores database, table, and function definitions and can also store statistics and authorization records. Tables and partitions have storage locations that engines use to read files directly. The administration material consulted did not specify the detailed partition or storage descriptor fields (such as location and input/output formats); these were not verified.

## 4. Sharing across engines <!-- ddd-anchor:4-%E8%A4%87%E6%95%B0%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%8B%E3%82%89%E3%81%AE%E5%85%B1%E6%9C%89 -->

Hive and Trino connect by configuring the metastore’s Thrift URI. Trino’s Hive connector uses Hive metadata and data formats, not HiveQL or the Hive execution environment. Spark and Flink connection settings were outside the material consulted and were not verified. Each engine reads and writes files directly in S3 or HDFS.

[Trino Hive connector](https://trino.io/docs/current/connector/hive.html)

## 5. The Hive catalog approach for newer formats such as Iceberg <!-- ddd-anchor:5-iceberg-%E3%81%AA%E3%81%A9%E6%96%B0%E3%81%97%E3%81%84%E5%BD%A2%E5%BC%8F%E3%81%AE-hive-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E6%96%B9%E5%BC%8F -->

Iceberg’s HiveCatalog synchronizes Iceberg and HMS table properties. The `metadata_location` property points to the current metadata JSON file. Iceberg uses its own partition spec, not HMS partition entries. HiveCatalog integration supports Hive 2.3.10 or 3.1.3 and later. Running queries in the Hive engine is separate: use the Iceberg 1.6.1 runtime connector for Hive 2.x and 3.x, or the integration bundled with Hive 4.0.0 and later. Runtime locking and concurrent updates were not tested.

[Iceberg Hive integration](https://iceberg.apache.org/docs/latest/hive/)

## 6. Standalone operation <!-- ddd-anchor:6-%E3%82%B9%E3%82%BF%E3%83%B3%E3%83%89%E3%82%A2%E3%83%AD%E3%83%B3%E9%81%8B%E7%94%A8 -->

Starting with Hive 3.0, the metastore is available as a separate package and can run without Hive itself. Change `metastore.task.threads.always` and `metastore.expression.proxy` from their defaults. Compaction cannot run without Hive, so ACID tables can be read and written but not compacted. Use `schematool -initSchema` to initialize the schema.

## 7. Example deployment: self-managed standalone metastore <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B9%E3%82%BF%E3%83%B3%E3%83%89%E3%82%A2%E3%83%AD%E3%83%B3%E6%A7%8B%E6%88%90 -->

| Function | Component |
| --- | --- |
| Query engine | Spark、Trino、HiveServer2、Flink |
| Thrift service | Standalone Metastore server |
| Metastore database and stored definitions | PostgreSQL |
| Underlying data | HDFS (or S3-compatible storage) |
| Add | An operator initializes the schema with schematool |

This is a representative architecture, not a documented deployment or a tested configuration. Node counts and authentication (Kerberos or SSL) were not verified.
