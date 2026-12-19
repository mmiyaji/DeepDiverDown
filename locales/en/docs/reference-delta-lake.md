# Delta Lake basic architecture <!-- ddd-anchor:delta-lake-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Data files and transaction log <!-- ddd-anchor:1-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%AD%E3%82%B0 -->

A Delta table combines data files with `_delta_log`, which records changes to the table. Readers reconstruct the table state by replaying the log instead of treating the entire directory as the table. Source: [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 2. Writing and committing <!-- ddd-anchor:2-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

The writer first writes new data files, then atomically commits a new log version containing actions such as add and remove. Each JSON log file corresponds to one table version. Source: [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 3. MVCC and consistent snapshots <!-- ddd-anchor:3-mvcc-%E3%81%A8%E4%B8%80%E8%B2%AB%E3%81%97%E3%81%9F%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

Delta uses MVCC to retain multiple versions. Readers use the transaction log to select the data files for the target version. This gives readers a consistent snapshot even when another commit occurs during the read. Source: [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 4. Checkpoint

A checkpoint summarizes actions in effect through its version. Readers can use a complete checkpoint at or before the target version and replay subsequent JSON commits up to that version. If no suitable checkpoint is available, a complete commit history is sufficient to reconstruct the snapshot. Source: [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 5. Point-in-Time Reads <!-- ddd-anchor:5-%E6%99%82%E7%82%B9%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

Select an older version to reconstruct its snapshot. It is readable only if the necessary log history and the data files referenced by that version still exist. Log and data-file retention are managed separately. Source: [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “Commit and read orders,” write the data files, commit to the JSON log, then reconstruct and read the snapshot using a checkpoint and subsequent log entries. Follow the `commit-read` links in order to trace the flow.

## 7. Implementation example: Spark, Delta Lake, and Amazon S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bsparkdelta-lakeamazon-s3 -->

Configure Delta's `S3DynamoDBLogStore` so multiple cooperating Spark clusters can update the same table in S3.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Writer / Engine | Apache Spark with Delta Lake | Write data files and publish commits through LogStore. |
| Data Files | Delta data files in S3 | Store the underlying Parquet data. |
| Delta JSON Log・Checkpoint | `_delta_log` in S3 (commits and checkpoints) | Store table history and checkpoints that speed up state reconstruction. |
| Consistent Snapshot・Reader / Query Engine | Apache Spark (log replay and reads) | Reconstruct the active file set and read the target data. |
| Added by the implementation | DynamoDB table for coordinating writes | Coordinate creation of new log files across clusters. |

Configure all writers with the same LogStore, DynamoDB table, and Region. This is distinct from ordinary S3 reads and writes from a single cluster. The checkpoint format depends on the options available in the Delta protocol.

[Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)、[Delta Lake Storage configuration: Amazon S3](https://docs.delta.io/delta-storage/)、[Delta Lake Quick Start](https://docs.delta.io/quick-start/)

This example uses Spark Standalone masters and workers on customer-provisioned hosts. Two master/worker groups allocate resources to their respective writer applications, and both writers coordinate commits through the same DynamoDB table. The hosting location is unspecified. The customer manages Spark and its hosts; AWS operates the infrastructure for S3 and DynamoDB, while the customer manages data and permissions. The design is based on official documentation but has not been tested in a working deployment. Multi-cluster writes are experimental.

[Apache Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)、[AWS Shared Responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

## 8. Implementation example: Amazon EMR on EC2, Glue Data Catalog, and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2glue-data-catalogs3 -->

Amazon EMR manages the EC2 cluster, and Spark on YARN runs Delta Lake reads and writes. This example limits writes to one Spark driver; Section 7 covers concurrent writes from multiple clusters.

| Functional role | AWS component |
|---|---|
| Data writes and commits | EMR Spark with the Delta Lake extension and LogStore |
| Data file | Parquet under the Amazon S3 table prefix |
| Transaction log and checkpoints | JSON commits and Parquet checkpoints in `_delta_log` under the same S3 prefix |
| Snapshot reconstruction and reads | Spark and Delta Lake on EMR reconstruct the active files for the target version and read the data. |

Enable `delta.enabled` on an EMR release that supports Delta Lake, and configure Spark's Hive metastore to use the Glue Data Catalog. Glue stores table information such as the S3 location resolved from a table name. Delta versions and active files are tracked in the transaction log in S3. Grant the cluster's IAM role the required S3 and Glue permissions.

- [Amazon EMR Release Guide — Use a Delta Lake cluster with Spark and AWS Glue](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/Deltacluster-spark-glue.html)
- [Amazon EMR Release Guide — Use a Delta Lake cluster with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/Deltausing-cluster-spark.html)
- [Delta Lake — Storage configuration](https://docs.delta.io/delta-storage/)
- [Amazon EMR Management Guide — Understanding Amazon EMR clusters](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)

Operational responsibilities follow the AWS shared responsibility model. AWS operates the service infrastructure for EMR, Glue, and S3, while the user manages cluster and job configuration, the guest OS, data, encryption, and permissions. Software on the EC2 nodes of an EMR cluster is accessible via SSH or application interfaces. This does not imply direct access to the service infrastructure itself. This configuration is an example assembled from official documentation and has not been verified in a real environment.

- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
