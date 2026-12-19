# Apache Hudi: Timeline and Commits <!-- ddd-anchor:apache-hudi%E3%82%BF%E3%82%A4%E3%83%A0%E3%83%A9%E3%82%A4%E3%83%B3%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Covers how write commits on a Hudi table are recorded as instants in the timeline under `.hoodie`, and which instant a read uses as the basis for determining its snapshot. Table maintenance such as compaction is covered in the next diagram. Source: [Hudi Timeline](https://hudi.apache.org/docs/timeline/).

## 2. The three states of an instant <!-- ddd-anchor:2-instant-%E3%81%AE-3-%E3%81%A4%E3%81%AE%E7%8A%B6%E6%85%8B -->

The timeline records actions such as commits as instants. The requested instant time identifies the action; the completion time indicates when it finished. The diagram illustrates a write moving through requested (planned), inflight (in progress), and completed. An action's type on the timeline may change on completion; the diagram does not imply that the files for all states remain present at the same time.

## 3. Write commits <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%AE%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

The write job identifies the action by its requested time and creates a requested instant. When execution starts, it moves to inflight and writes the data files. In the illustrated write, the file names use the write's instant time. After writing finishes, the commit becomes visible when the action is recorded as completed on the timeline. The completion time is distinct from the requested time.

## 4. Read snapshots <!-- ddd-anchor:4-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%AE%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

A snapshot query reads a snapshot based on commits that are completed when the read starts. It excludes inflight and requested writes. Hudi 1.0 switched incremental and CDC queries to completion time rather than requested time when determining the commit range. This incremental range rule is separate from specifying a time-travel query. MVCC lets readers use a completed snapshot while a write is in progress.

## 5. Concurrent writes <!-- ddd-anchor:5-%E4%B8%A6%E8%A1%8C%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

The multi-writer diagram uses optimistic concurrency control (OCC) as its example. A lock provider coordinates the commit critical section, during which Hudi checks for write conflicts. Lock providers include implementations that use ZooKeeper, the Hive metastore, DynamoDB, or a filesystem. The single-writer example does not use this multi-writer configuration. Concurrency with table services such as compaction depends on the Hudi version and configuration. The illustrated setup has not been tested in practice.

## 6. Failed writes <!-- ddd-anchor:6-%E5%A4%B1%E6%95%97%E3%81%97%E3%81%9F%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

If a write job stops, an inflight instant can be left behind. In the single-writer example with eager failed-write cleanup, the next write rolls back the incomplete operation. With concurrent writers, another writer may still be active, so lazy cleanup waits for heartbeat expiry before treating a write as failed and cleaning it up. The rollback is recorded on the timeline. Incomplete writes are not included in a completed snapshot.

## 7. Unverified Items <!-- ddd-anchor:7-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The file layout and naming of the timeline differ across Hudi versions, and this document does not cover the layout. The behavior of lock providers in real environments and retries on conflict have not been verified. The overall configuration of the implementation examples has not been tested to confirm it works.

## 8. Implementation example: self-managed Spark, HDFS, and ZooKeeper <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-sparkhdfszookeeper -->

The operator sets up a Spark master and workers, HDFS, and ZooKeeper on self-managed Linux. Hudi write jobs run on Spark Executors and write the `.hoodie` instants and data files to the table path on HDFS. When multiple writers write to the same table, the ZooKeeper lock provider is configured. Queries run with Spark SQL on the same Spark cluster.

| Function | Component |
| --- | --- |
| Hudi write job | Hudi write job on Spark |
| Locking for concurrent writes | ZooKeeper lock |
| requested, inflight, and completed instants | `.hoodie` on HDFS |
| Data file | Table path on HDFS |
| Query engine | Spark SQL |

This example draws on the [Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/) and the official locking configuration, but has not been tested. The official demo does not include a ZooKeeper-based configuration.

## 9. Implementation example: AWS EMR on EC2, S3, and DynamoDB <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2s3dynamodb -->

Within a single AWS account, EMR manages an EC2 cluster. Hudi write jobs run on Spark on YARN and write the `.hoodie` instants and data files to the table path in S3. When multiple writers write to the same table, a lock provider that uses DynamoDB is configured. Queries run with Spark SQL on the same EMR cluster.

| Function | AWS component |
| --- | --- |
| Hudi write job | Spark job on EMR on EC2 |
| Locking for concurrent writes | DynamoDB lock table |
| requested, inflight, and completed instants | `.hoodie` within the S3 table path |
| Data file | S3 table path |
| Query engine | Spark SQL on EMR |

AWS operates the underlying infrastructure for EMR, EC2, S3, and DynamoDB, while the user manages the cluster, guest OS, jobs, data, and permissions. For each EMR release, the bundled Hudi and Spark versions and the lock provider configuration need to be checked. S3 data consistency and constraints on concurrent writes are unconfirmed, and this combination has not been tested to confirm it works.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache Hudi Timeline](https://hudi.apache.org/docs/timeline/)
- [Apache Hudi SQL Queries](https://hudi.apache.org/docs/sql_queries/)
- [Apache Hudi Rollbacks](https://hudi.apache.org/docs/rollbacks/)
- [Apache Hudi Concurrency Control](https://hudi.apache.org/docs/concurrency_control/)
- [Apache Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/)
- [Amazon EMR Release Guide：How Hudi works](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-hudi-how-it-works.html)
- [Amazon EMR Management Guide](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)
- [AWS Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
