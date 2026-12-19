# Table formats compared <!-- ddd-anchor:%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E5%BD%A2%E5%BC%8F%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Apache Iceberg | Delta Lake | Apache Hudi | Apache Paimon | DuckLake |
| --- | --- | --- | --- | --- | --- |
| Features | Represents a table as a **metadata tree**. | Derives table state from commits in **_delta_log**. | Manages commits on a **timeline**. | Uses **LSM-based storage** for primary-key updates and changelogs. | Stores metadata in a **SQL database**. |
| State and metadata | Metadata points to **snapshots**. | JSON commits and **checkpoints**. | **instant** (requested, inflight, completed) | **Snapshots** and manifests. | Tables in the catalog database store snapshots and file lists. |
| How updates work | A data-changing commit publishes a **new snapshot**. Metadata-only updates do not necessarily create a snapshot. | Uses **optimistic concurrency control** to validate writes and reject incompatible conflicts. | Choose between **Copy-on-Write and Merge-on-Read**. | Resolves primary-key **upserts** using the configured merge engine. Compaction reorganizes files. | Write Parquet data files first, then commit the metadata changes in a catalog **SQL transaction**. |
| Read/write engines | **Multiple engines**, including Spark and Trino. | **Spark** and other engines. | **Spark and Flink**, among others. | **Flink and Spark**, among others; supported operations and changelog handling depend on engine and configuration. | The **DuckDB** ducklake extension. |
| Maintenance | **Expire old snapshots**. | Use **OPTIMIZE and VACUUM** as needed. VACUUM retention affects historical reads. | **Compaction** for Merge-on-Read. | Manage **compaction** separately from snapshot retention. Changelog generation depends on configuration. | **Merge files, expire old snapshots, and clean up**. |

A table format governs schema, state, and change history across files. A catalog resolves a name and namespace to current table metadata. Depending on implementation, it can also handle commits or authorization. Iceberg REST Catalog is that API, not another table format. For a REST commit, the client sends requirements and updates, and the server validates them and publishes new metadata. The common API does not imply which features or authentication methods a particular provider, such as Snowflake or AWS Glue, supports.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Read and write the same table from multiple engines → **Apache Iceberg**
- Replay the table log in Spark and use MERGE or time travel → **Delta Lake**
- Use keyed upserts and deletes, CDC ingestion, and incremental queries → **Apache Hudi**
- Update by primary key in Flink and pass the changelog downstream → **Apache Paimon**
- Query with DuckDB and keep metadata in a SQL database such as PostgreSQL → **DuckLake**

Iceberg v3 adds features such as deletion vectors stored in Puffin. The file format, table format version, and catalog capabilities are separate. New-table format defaults also vary across engines, SDKs, and configurations. Check support across all readers and writers before enabling a feature.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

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
