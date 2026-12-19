# Databricks Delta: Liquid Clustering, deletion vectors, and file skipping <!-- ddd-anchor:databricks-deltaliquid-clusteringdeletion-vector%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E8%AA%AD%E3%81%BF%E9%A3%9B%E3%81%B0%E3%81%97 -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Using a Unity Catalog managed Delta table, follow file layout (Liquid Clustering), logical row deletion (deletion vectors), and file selection on read (file statistics and Dynamic File Pruning) through the Delta log. This conceptual example combines public information; it does not guarantee file counts, value ranges, execution order, or physical placement of internal services. Managed Iceberg also supports Liquid Clustering, but it does not use the Delta log format. Based on official documentation as of November 2026.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **User SQL**: Set CLUSTER BY, issue OPTIMIZE or DELETE / UPDATE / MERGE, or run a filtered query.
- **Query history and AUTO key selection**: CLUSTER BY AUTO analyzes patterns such as query filters. It requires Predictive Optimization and other conditions, and it might not select keys.
- **Reclustering and rewriting**: OPTIMIZE reorganizes eligible files by clustering columns. It normally works incrementally; FULL also revisits the existing layout. REORG TABLE APPLY PURGE rewrites files to apply deletion vectors.
- **Skipping files using file statistics**: Narrow the candidate set using query predicates and each file's minimum and maximum values.
- **Pruning using runtime join keys**: Dynamic File Pruning uses keys from the smaller side's results to narrow the files on the larger side.
- **Parquet files before and after reclustering**: Changing clustering keys alone does not rewrite existing files.
- **Deletion vector**: Records invalidated row positions without rewriting the Parquet file.
- **Delta log**: Records add/remove actions, DV references, file statistics, and clustering settings, and determines the active files in a snapshot.

## 3. Delta log and file layout <!-- ddd-anchor:3-delta-%E3%83%AD%E3%82%B0%E3%81%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E9%85%8D%E7%BD%AE -->

The clustered-table protocol requires writer version 7 and the clustering and domainMetadata writer features. Clustering columns are stored under delta.clustering in domainMetadata and require file-level column statistics. An add action for a clustered file records clusteringProvider. These are public protocol requirements, not a complete account of key selection or internal implementation.

OPTIMIZE reads Parquet and reorganizes the data into new files according to the keys. The commit updates table state with add/remove actions and statistics for the new and old files as applicable. Physical deletion of old files depends on VACUUM and retention settings, and need not happen at commit time. Readers use the active files and statistics for the relevant snapshot. Databricks' engineering blog explains that readers obtain file lists and column statistics from the transaction log and use file-level statistics for data skipping. [Databricks engineering blog](https://www.databricks.com/blog/debunking-8-data-layout-myths-why-liquid-clustering-outperforms-partitioning)

## 4. Key changes, FULL, and AUTO <!-- ddd-anchor:4-%E3%82%AD%E3%83%BC%E5%A4%89%E6%9B%B4fullauto -->

Changing keys with CLUSTER BY does not rewrite existing files. Subsequent writes and ordinary OPTIMIZE use the new policy, but need not update every file organized by other keys. Use OPTIMIZE FULL on Databricks Runtime 16.0 or later to bring the existing layout into line. This can take hours on a large table. On Runtime 18.1 or later, FULL WHERE accepts a simple range predicate on one clustering column. A file is a candidate if its value range overlaps the predicate, but this partial operation does not rewrite files already clustered on the current keys. A table can have up to four clustering columns, and clustering cannot be combined with partitioning or ZORDER.

For eligible Unity Catalog managed Delta tables (15.4 LTS or later), CLUSTER BY AUTO changes keys when the expected data-skipping benefit outweighs maintenance cost. It requires Predictive Optimization and runs asynchronously. As of December 2026, the official documentation requires Databricks Runtime 18 LTS or later for automatic clustering on Unity Catalog managed Iceberg v3 tables. Automatic clustering also supports materialized views and streaming tables; hierarchical clustering is available on Runtime 17.1 or later. Rewrites, maintenance, and retention of old files incur costs.

## 5. Deletion Vector

For DELETE / UPDATE / MERGE, a table with deletion vectors enabled can record invalidated row positions without rewriting Parquet; an add action references the DV. New rows from UPDATE / MERGE are written separately. Readers scan the snapshot's files and exclude positions marked in the DV. DVs are enabled by default on clustered tables. Turning them off also disables row-level concurrency and can increase conflicts.

Applying changes physically is a separate step. REORG TABLE APPLY PURGE rewrites files to apply DVs; VACUUM deletes the old files after their retention period. OPTIMIZE is not guaranteed to apply every DV physically. Delta DVs represent row positions; Iceberg DVs are defined by a separate specification. Check compatible versions for table features and clients.

## 6. Dynamic File Pruning

The filtered results on the smaller join side are not known before execution. Compare runtime join keys with file statistics on the larger side to skip files that cannot match. If a key is spread across many files, fewer files can be skipped. Dynamic File Pruning applies to joins on Delta Lake tables. MERGE, UPDATE, and DELETE require Photon: MERGE needs an equality comparison between source and target columns, while UPDATE and DELETE need a subquery with the same kind of comparison. SELECT can use pruning without Photon depending on the query shape and plan; Photon broadens coverage. By default the larger Delta table must meet both minimums: 10 GB (10,000,000,000 bytes) and 10 files. Spark settings can change these thresholds, and meeting them alone does not guarantee pruning.

## 7. Implementation example: AWS and Databricks <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%A8-databricks -->

Store Parquet, DVs, and logs for a Unity Catalog managed Delta table in managed storage on S3 in the customer's AWS account. A SQL warehouse runs queries, and Databricks serverless jobs compute runs Predictive Optimization maintenance. Choose a supported compute environment separately for manual OPTIMIZE. Configure S3 access, Unity Catalog permissions, and serverless prerequisites in advance. This architecture combines official documentation and is not a tested deployment.

| Function | Component |
| --- | --- |
| User SQL | SQL editor and jobs |
| Query history and AUTO key selection | Automatic Liquid Clustering |
| Reclustering and rewriting | OPTIMIZE and REORG on serverless jobs compute |
| Skipping files using file statistics | SQL warehouse data skipping |
| Pruning using runtime join keys | Dynamic File Pruning |
| Parquet files before reclustering | Old Parquet files in S3 |
| Parquet files after reclustering | New Parquet files in S3 |
| Deletion Vector | Deletion vectors in S3 |
| Delta log | Delta transaction log in S3 |

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Actual file counts, skipping rates, and maintenance costs were not tested. The Dynamic File Pruning conditions come from public documentation; the example does not demonstrate that it triggers. Public documentation does not establish the internal layout algorithm or key selection thresholds.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Liquid clustering](https://docs.databricks.com/aws/en/tables/clustering)
- [Delta clustered table protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md#clustered-table)
- [Deletion vectors](https://docs.databricks.com/aws/en/tables/features/deletion-vectors)
- [Delta Lake protocol: Deletion Vectors](https://github.com/delta-io/delta/blob/master/PROTOCOL.md#deletion-vectors)
- [Data skipping](https://docs.databricks.com/aws/en/tables/data-skipping)
- [Dynamic file pruning](https://docs.databricks.com/aws/en/optimizations/dynamic-file-pruning)
- [Predictive optimization](https://docs.databricks.com/aws/en/optimizations/predictive-optimization)
- [Optimize data file layout](https://docs.databricks.com/aws/en/tables/operations/optimize)
- [Delta protocol compatibility](https://docs.databricks.com/aws/en/delta/feature-compatibility)
- [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
