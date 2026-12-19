# Delta Lake: Compaction and old-file removal <!-- ddd-anchor:delta-lake%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E5%8F%A4%E3%81%84%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%89%8A%E9%99%A4 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This page covers OPTIMIZE, which compacts small data files, and VACUUM, which physically removes files that are no longer needed. It also considers which table versions may become unreadable after VACUUM. For the log structure, see [Delta Lake: Transaction log and checkpoints](reference-delta-lake-transaction-log.md).

## 2. OPTIMIZE

OPTIMIZE reads small files, rewrites them into larger files, and commits `add` and `remove` as a new version. Ordinary bin-packing is idempotent on unchanged data. Use `WHERE` to restrict the partitions. Adding `ZORDER BY (column)` groups rows with nearby column values in the same files to improve data skipping. Z-Ordering is not generally idempotent and can rearrange files again on a later run. OPTIMIZE changes the layout, not the table contents, so read results remain the same. Source: [Optimizations](https://docs.delta.io/latest/optimizations-oss.html)

## 3. VACUUM

VACUUM physically deletes older files no longer needed by retained versions. FULL lists the table directory. LITE, where supported, uses the transaction log and fails if the needed log has already been pruned. Data-file retention defaults to seven days; VACUUM does not run automatically. The safety check can block a shorter interval. It can be disabled with `spark.databricks.delta.retentionDurationCheck.enabled`, but only if there are no table operations that run beyond the chosen interval. The official guidance recommends at least seven days because readers and writers can still use older snapshots. Files in `_delta_log` are outside VACUUM’s scope; separate log cleanup runs asynchronously after checkpoints and is governed by `delta.logRetentionDuration`, which defaults to 30 days. Source: [Table utility commands](https://docs.delta.io/latest/delta-utility.html)

## 4. Impact on time travel <!-- ddd-anchor:4-%E3%82%BF%E3%82%A4%E3%83%A0%E3%83%88%E3%83%A9%E3%83%99%E3%83%AB%E3%81%B8%E3%81%AE%E5%BD%B1%E9%9F%BF -->

Reading a historical version requires both log history that can reconstruct the snapshot and the data files referenced by that version. When OPTIMIZE records `remove`, it does not immediately delete those files. If VACUUM removes files a version needs, that version becomes unreadable; the retention interval alone does not guarantee which versions remain readable.

## 5. Concurrent writes <!-- ddd-anchor:5-%E5%90%8C%E6%99%82%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%A8%E3%81%AE%E9%96%A2%E4%BF%82 -->

Compaction conflicts with UPDATE, DELETE, MERGE, or another compaction if they touch the same files and can fail with an exception such as `ConcurrentDeleteDeleteException`. It does not conflict with INSERT. Readers use snapshots and are not interrupted when OPTIMIZE marks files `remove`. Source: [Concurrency control](https://docs.delta.io/latest/concurrency-control.html)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “Compact files and remove expired files,” OPTIMIZE commits a new version and VACUUM removes older files past the retention period. Finally, compare what happens when reading the older version before and after its files are removed.

## 7. Implementation example: AWS EMR on EC2, Spark, and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2sparks3 -->

Spark jobs on EMR on EC2 run OPTIMIZE and VACUUM against a Delta table in S3.

| Function | Component |
| --- | --- |
| OPTIMIZE job | Spark OPTIMIZE job |
| VACUUM job | Spark VACUUM job |
| Small files and old files marked as removed | Parquet files in S3 before compaction |
| Compacted data files | Parquet files in S3 after compaction |
| `_delta_log` | `_delta_log` under the same S3 prefix |
| Retention settings | Table property or retention specified in the VACUUM command |
| Read a historical version | Spark read at a specified version |

The official sources reviewed do not specify what triggers OPTIMIZE and VACUUM, such as an EMR step or a separate scheduler; scheduling is up to the customer. The design combines official documentation and has not been tested in a real deployment.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The default OPTIMIZE target file size was not verified and is not stated in the official OSS documentation reviewed. Real deployment runtimes and the relationship to `delta.deletedFileRetentionDuration` were not verified either.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Optimizations](https://docs.delta.io/latest/optimizations-oss.html)
- [Table utility commands](https://docs.delta.io/latest/delta-utility.html)
- [Concurrency control](https://docs.delta.io/latest/concurrency-control.html)
- [Use a Delta Lake cluster with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/Deltausing-cluster-spark.html)
