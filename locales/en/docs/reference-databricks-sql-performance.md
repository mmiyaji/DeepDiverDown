# Databricks SQL: Query Profile, Photon, and caching <!-- ddd-anchor:databricks-sql%E5%AE%9F%E8%A1%8C%E3%83%97%E3%83%AD%E3%83%95%E3%82%A1%E3%82%A4%E3%83%ABphoton%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

## 1. Scope <!-- ddd-anchor:1-%E8%AA%BF%E6%9F%BB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

Follow SQL warehouse execution through file statistics, Photon, runtime plan adjustments, and caches, then use Query Profile to diagnose where time is spent. The Liquid Clustering diagram covers Delta file layout in more detail. Based on public documentation as of November 2026; internal components represent logical roles. This illustrative AWS configuration uses a Unity Catalog managed Delta table and a serverless SQL warehouse. It does not describe every Databricks or Iceberg table implementation. No performance tests ran in a real environment.

## 2. Table state and data reads <!-- ddd-anchor:2-%E8%A1%A8%E3%81%AE%E7%8A%B6%E6%85%8B%E3%81%A8%E3%83%87%E3%83%BC%E3%82%BF%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

- **Submit SQL to a SQL warehouse**: Submit an aggregation filtered by order date. Serverless, Pro, and Classic differ in features and operational boundaries.
- **Resolve the table and permissions**: Resolve the managed table and access rights.
- **Planning and runtime adjustment**: Plan from statistics and adjust physical strategies using runtime statistics for eligible queries. Heavy concurrency on the warehouse can lead to queueing before execution.
- **Stored results**: Reuse eligible query results, distinguishing the local result cache from the serverless remote result cache.
- **Read candidate files**: Narrow the candidate set with file statistics and read the needed columns.
- **Join, aggregate, and redistribute**: Photon vectorizes supported operations. Unsupported operations use another execution path.
- **Data cache on compute resources**: Keep copies of read Parquet data on local disks. File changes or compute shutdown invalidate cached data.
- **Execution diagnostics**: Inspect scans, row counts, elapsed time, shuffle, and spills in Query Profile.
- **File layout maintenance**: Predictive Optimization can run operations such as OPTIMIZE, VACUUM, and ANALYZE on eligible managed tables.
- **Table state and file statistics**: Identify active data files from the Delta transaction log and narrow the candidate set with per-file statistics.
- **Columnar data files**: Store table data in Parquet files. File value ranges and layout affect data skipping.
- **File layout policy**: Liquid Clustering keys guide file layout. AUTO requires eligible managed tables, Predictive Optimization, and other prerequisites.

The Delta transaction log records commits and file additions and removals, determining the active files for a snapshot. Data skipping uses per-file column minimum and maximum values, null counts, and other statistics to avoid unnecessary files. Its effect is limited for columns with no statistics. Parquet reads target the required columns. The links represent logical relationships based on public documentation, not assertions about internal RPC calls.

## 3. Execution engine and planning <!-- ddd-anchor:3-%E5%AE%9F%E8%A1%8C%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%A8%E8%A8%88%E7%94%BB -->

Photon is a C++ vectorized engine that accelerates supported operators. Unsupported operations fall back to a different execution path. The SIGMOD 2022 paper covers batch processing, memory management, and integration with Spark; it describes the implementation at the time, not a guarantee of all current internals. AQE can use runtime shuffle and broadcast statistics for eligible non-streaming queries to adjust join strategies, coalesce partitions, and handle skew. It does not always change the execution plan and does not dynamically reorder joins.

## 4. Result and data caches <!-- ddd-anchor:4-%E7%B5%90%E6%9E%9C%E3%81%A8%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

The local SQL warehouse result cache depends on the compute cluster's lifetime. The remote result cache is serverless-only and can persist through warehouse stops and restarts, but reading it still requires a running warehouse. Changes such as updates to underlying tables invalidate it. The disk cache is a local copy of fetched Parquet data, separate from result caches. It is lost on shutdown or restart and responds to data changes.

## 5. Layout, maintenance, and diagnostics <!-- ddd-anchor:5-%E9%85%8D%E7%BD%AE%E4%BF%9D%E5%AE%88%E8%A8%BA%E6%96%AD -->

Liquid Clustering arranges data around keys used in filters. Distinguish manual from automatic keys; automatic key selection requires eligible managed tables, supported runtimes, and Predictive Optimization. Predictive Optimization runs operations such as OPTIMIZE, VACUUM, and ANALYZE for Unity Catalog managed tables on serverless jobs compute and incurs additional compute costs. Examine Query Profile for file counts, scan volume, operator row counts, shuffle, spills, and queueing; compare runs with cache, load, and data volume held consistent.

## 6. Implementation example: AWS and serverless SQL <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%A8-serverless-sql -->

The user's BI client submits SQL to Databricks, using Databricks-managed serverless compute, Unity Catalog, and the Delta log and data in S3 managed storage in the customer's AWS account. The diagram shows the execution plane logically. S3 and serverless compute do not share the same operational boundary. Check managed-table permissions, storage connectivity, feature and region availability, supported runtimes, and maintenance costs.

| Functional role | Roles in this example | Details |
| --- | --- | --- |
| Submit SQL | BI client | Submit an aggregation filtered by order date. |
| Resolve the table and permissions | Unity Catalog | Resolve the managed table and access rights. |
| Planning and runtime adjustments | SQL planning and AQE | Plan from statistics and adjust physical strategies using runtime statistics for eligible queries. |
| Stored results | SQL warehouse result cache | Reuse eligible query results; distinguish the local result cache from the serverless remote result cache. |
| Read candidate files | Photon file scan | Narrow candidates with file statistics and read the required columns. |
| Joins, aggregations, and redistribution | Photon and unsupported operators | Photon vectorizes supported operations. Unsupported operations use another execution path. |
| Data cache on compute resources | Warehouse disk cache | Keep copies of read Parquet data on local disks. File changes or compute shutdown invalidate cached data. |
| Execution diagnostics | SQL Query Profile | Inspect scans, row counts, elapsed time, shuffle, and spills in Query Profile. |
| File layout maintenance | Predictive Optimization and OPTIMIZE | Predictive Optimization can run operations such as OPTIMIZE, VACUUM, and ANALYZE on eligible managed tables. |
| Table state and file statistics | Delta log and statistics on S3 | Identify active data files from the Delta transaction log and narrow the candidate set with per-file statistics. |
| Columnar data files | Delta Parquet files on S3 | Store table data in Parquet files. File value ranges and layout affect data skipping. |
| File layout policy | Delta Liquid Clustering settings | Liquid Clustering keys guide file layout. AUTO requires eligible managed tables, Predictive Optimization, and other prerequisites. |

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Actual performance, cache hit rates, and queue wait times were not tested. Performance figures are Databricks' own reports and are omitted here. Photon internals are described as of the 2022 paper; current behavior has not been verified.

## Official documentation, videos, and conferences <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99%E5%8B%95%E7%94%BB%E3%82%AB%E3%83%B3%E3%83%95%E3%82%A1%E3%83%AC%E3%83%B3%E3%82%B9 -->

- [Data skipping](https://docs.databricks.com/aws/en/tables/data-skipping)
- [Delta Lake protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)
- [Photon](https://docs.databricks.com/aws/en/compute/photon)
- [Photon SIGMOD 2022](https://www.databricks.com/de/wp-content/uploads/2022/07/Photon-A-Fast-Query-Engine-for-Lakehouse-Systems.pdf)
- [Adaptive query execution](https://docs.databricks.com/aws/en/optimizations/aqe)
- [Liquid clustering](https://docs.databricks.com/aws/en/tables/clustering)
- [Predictive optimization](https://docs.databricks.com/aws/en/optimizations/predictive-optimization)
- [Query caching](https://docs.databricks.com/aws/en/sql/user/queries/query-caching)
- [Query Profile](https://docs.databricks.com/aws/en/sql/user/queries/query-profile)
- [SQL warehouse types](https://docs.databricks.com/aws/en/compute/sql-warehouse/warehouse-types)
- [Performance best practices](https://docs.databricks.com/aws/en/lakehouse-architecture/performance-efficiency/best-practices)
- [Data + AI Summit: Liquid Clustering](https://answers.databricks.com/delta-lake-liquid-clustering-lightning-fast-queries-massive-datasets-2w50YGvW8TM)
- [Optimizing MERGE Performance using Liquid Clustering](https://www.youtube.com/watch?v=yZmrpXJg-G8)
- [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
- [Serverless architecture](https://docs.databricks.com/aws/en/security/network/serverless-network-security/serverless-compute)

Videos and public conference sessions are starting points for research; details that could not be confirmed are not asserted.
