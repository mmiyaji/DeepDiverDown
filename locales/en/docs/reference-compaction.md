# Organizing Small Files: Compaction <!-- ddd-anchor:%E5%B0%8F%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E6%95%B4%E7%90%86%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

## 1. Example: Streaming Creates Small Files <!-- ddd-anchor:1-%E4%BE%8B%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%9F%E3%83%B3%E3%82%B0%E3%81%8C%E5%B0%8F%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%92%E7%94%9F%E3%82%80 -->

Partition the `orders` table by `order_date` and append order events in streaming micro-batches. When micro-batches commit at short intervals, many small data files accumulate in the same `order_date=2026-11-23`. More files mean more table metadata and more file opens per query, making reads costlier to plan and execute. The official Iceberg documentation notes that streaming can generate small data files that need compaction. [Source: Apache Iceberg Maintenance - Compact data files](https://iceberg.apache.org/docs/nightly/maintenance/)

## 2. Compaction Reorganizes Data Files; It Is Not Compression <!-- ddd-anchor:2-%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AF%E5%9C%A7%E7%B8%AE%E3%81%A7%E3%81%AF%E3%81%AA%E3%81%8F%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%86%8D%E6%A7%8B%E6%88%90 -->

Here, compaction **rewrites** multiple input data files into fewer output files containing the same logical data. Its purpose and unit of work differ from byte compression, such as changing a Parquet codec or compressing column data. Delta Lake's `OPTIMIZE` likewise bin-packs small files into larger ones and uses `dataChange = false` in the transaction log to indicate that the logical data did not change. [Source: Delta Lake Optimizations](https://docs.delta.io/optimizations-oss/), [Source: Delta Lake Utility Commands](https://docs.delta.io/delta-utility/)

## 3. Select Partitions and Input Files <!-- ddd-anchor:3-%E5%AF%BE%E8%B1%A1%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E5%85%A5%E5%8A%9B%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%92%E9%81%B8%E3%81%B6 -->

The planner checks the file inventory, sizes, and partition values for `orders`. For example, it may target files smaller than the target size in `order_date=2026-11-23`, or partitions with concentrated arrivals or file counts above a threshold, rather than rewriting the full table. Iceberg's `rewrite_data_files` accepts `where` to narrow the candidates to files that may contain matching rows, along with options such as target file size. It rewrites selected files, not just the matching rows. Delta's `OPTIMIZE ... WHERE` can limit the operation with a partition predicate. [Source: Apache Iceberg Spark Procedures - rewrite_data_files](https://iceberg.apache.org/docs/latest/spark-procedures/), [Source: Delta Lake Optimizations](https://docs.delta.io/optimizations-oss/)

## 4. Bin-Packing and Optional Sort Rewrite <!-- ddd-anchor:4-bin-packing-%E3%81%A8%E4%BB%BB%E6%84%8F%E3%81%AE-sort-rewrite -->

Standard **bin-packing** combines small inputs and aims for a target output size, without guaranteeing the size of any individual file. It usually balances cost and benefit for `orders` when the goal is to reduce file opens and metadata. If order queries benefit from better locality on `customer_id` or `order_status`, consider a **sort rewrite**, such as Z-Ordering in Delta. Sorting uses additional CPU and I/O, and adding more columns can dilute the locality benefit. It does not help every workload. [Source: Apache Iceberg Procedures - binpack and sort](https://iceberg.apache.org/docs/nightly/spark-procedures/), [Source: Delta Lake Optimizations - Z-Ordering](https://docs.delta.io/optimizations-oss/)

## 5. Write New Files and Commit Metadata Atomically <!-- ddd-anchor:5-%E6%96%B0%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%92%E4%BD%9C%E3%82%8A%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%82%92%E5%8E%9F%E5%AD%90%E7%9A%84%E3%81%AB%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88%E3%81%99%E3%82%8B -->

The rewrite job reads the inputs and writes new data files to object storage without yet publishing them as the new table state. The metadata commit adds the new files to the current snapshot and removes the input files from it. The diagram uses the normal Iceberg configuration without partial progress, in which the data-file rewrite is committed once. Enabling partial progress can commit separate file groups before the entire rewrite finishes. An in-flight query can continue using its selected consistent snapshot while the files it needs remain available. Iceberg commits a snapshot through a metadata update; Delta atomically commits `add`/`remove` actions to its transaction log. [Source: Apache Iceberg Specification](https://iceberg.apache.org/spec/), [Source: Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 6. Do Not Delete Old Files Immediately After the Commit <!-- ddd-anchor:6-%E6%97%A7%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AF%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88%E7%9B%B4%E5%BE%8C%E3%81%AB%E5%8D%B3%E5%89%8A%E9%99%A4%E3%81%97%E3%81%AA%E3%81%84 -->

After the commit, do not delete input files still referenced by any retained Iceberg snapshot. Files no longer referenced may become eligible for deletion during snapshot expiration. Orphan-file cleanup, such as for files left by failed writes, is a separate operation. Leave enough time to avoid deleting files from writes that have not committed yet. Set retention with long-running queries, time travel, recovery, and auditing in mind. Delta's VACUUM follows separate retention rules. This model does not prescribe a retention period. [Source: Apache Iceberg Maintenance](https://iceberg.apache.org/docs/nightly/maintenance/), [Source: Delta Lake Optimizations - vacuum and retention](https://docs.delta.io/optimizations-oss/)

## 7. Tune Frequency and Cost <!-- ddd-anchor:7-%E5%AE%9F%E8%A1%8C%E9%A0%BB%E5%BA%A6%E3%81%A8%E8%B2%BB%E7%94%A8%E3%82%92%E8%AA%BF%E6%95%B4%E3%81%99%E3%82%8B -->

Compaction reduces read-time file opens and metadata overhead but adds input reads, output writes, sorting, commit contention, and compute time. Running it synchronously on every micro-batch increases write latency and contention. Monitor file count, average size, and query frequency for candidate partitions, and control costs with scheduled asynchronous jobs or auto-compaction thresholds. Delta auto compaction runs synchronously after a successful write, so measure the latency trade-off. [Source: Apache Iceberg Maintenance](https://iceberg.apache.org/docs/nightly/maintenance/), [Source: Delta Lake Optimizations - Auto compaction](https://docs.delta.io/optimizations-oss/)

## 8. How to read the scenarios <!-- ddd-anchor:8-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “Compact a Daily Order Partition,” (1) observe the small files generated by streaming, (2) select the target partition, (3) bin-pack the files or use a sort rewrite only if needed, and (4) commit the new snapshot before cleaning up old files after retention. Follow the `compact-orders` links in order to see the flow. (Source: Sections 1–7 above)

## 9. Implementation Example: Compact Iceberg Small Files with Spark Procedures <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-%E3%83%97%E3%83%AD%E3%82%B7%E3%83%BC%E3%82%B8%E3%83%A3%E3%81%A7-iceberg-%E3%81%AE%E5%B0%8F%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%92%E6%95%B4%E7%90%86 -->

Orders are continuously written to an Iceberg table, and a Spark maintenance job combines small files. Manage the reader's snapshot and how long old files are retained.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Micro-Batch Write | Spark Micro-Batch Write | Continuously appends small Parquet files to Iceberg. |
| File Selection Planner, Data File Rewrite | Spark rewrite_data_files | Examines the table's files and selects inputs to rewrite using the binpack strategy. |
| Table State Metadata, orders / order_date, Published New Read Snapshot | Iceberg Table Metadata and Snapshots | Tracks the order files in snapshots and commits the rewrite. |
| Query engine | Spark SQL Reader | Reads the consistent state of the snapshot selected for the query. |
| Cleanup After Retention | Spark expire_snapshots | Keeps protected snapshots and cleans up expired snapshots and files no longer referenced. |

The following components are added in this implementation.

- Compaction and retention settings. Choose criteria for input files, a target output size, and how long to retain history before running the job.

Official documentation

- [Apache Iceberg Maintenance](https://iceberg.apache.org/docs/nightly/maintenance/)
- [Apache Iceberg Spark Procedures](https://iceberg.apache.org/docs/latest/spark-procedures/)
- [Delta Lake Optimizations](https://docs.delta.io/optimizations-oss/)
- [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)
- [Iceberg Table Maintenance](https://iceberg.apache.org/docs/latest/maintenance/)

## 10. Implementation Example: AWS (Glue Table Optimizers) <!-- ddd-anchor:10-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsglue-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%82%AA%E3%83%97%E3%83%86%E3%82%A3%E3%83%9E%E3%82%A4%E3%82%B6%E3%83%BC -->

Ingest orders in AWS Glue Streaming micro-batches and append them to an Iceberg v2 Parquet table registered in the AWS Glue Data Catalog. Configure compaction and snapshot retention independently for the table.

| Function | Component |
| --- | --- |
| Micro-Batch Write | AWS Glue Streaming Job |
| File Selection and Data File Rewrite | AWS Glue Compaction Optimizer |
| Current Table State and New Snapshot | Metadata Location in the AWS Glue Data Catalog and Iceberg Metadata in S3 |
| Current and Historical Snapshot Reads | Amazon Athena Engine Version 3 |
| Expired Snapshot and File Cleanup | AWS Glue Snapshot Retention Optimizer |

This example uses binpack. File-count and file-size criteria determine eligibility, and `write.target-file-size-bytes` sets a target output size. Configure the retention period and minimum snapshot count independently of compaction. The retention optimizer expires snapshots. If `cleanExpiredFiles` is enabled, it also removes associated files no longer referenced by retained snapshots. Use a dedicated S3 location for the optimized table; do not share it with another table.

- [AWS Glue Streaming](https://docs.aws.amazon.com/glue/latest/dg/streaming-chapter.html)
- [AWS Glue compaction settings](https://docs.aws.amazon.com/glue/latest/dg/enable-compaction.html)
- [AWS Glue snapshot retention settings](https://docs.aws.amazon.com/glue/latest/dg/enable-snapshot-retention.html)
- [Athena Iceberg time travel](https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-time-travel-and-version-travel-queries.html)

The self-managed example assumes Spark Standalone on Linux, Kafka, and a Hadoop catalog on HDFS. The AWS example reads from MSK and puts Glue Streaming checkpoints in a separate S3 path. AWS operates the Glue, MSK, Athena, and S3 infrastructure; you manage jobs, optimization and retention policies, IAM, and data. You do not operate the optimizer's internal hosts. Both are representative combinations of official documentation; job configuration, authentication, versions, and runtime behavior have not been tested.
