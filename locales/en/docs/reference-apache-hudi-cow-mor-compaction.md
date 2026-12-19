# Apache Hudi: Copy-on-Write and Merge-on-Read <!-- ddd-anchor:apache-hudicopy-on-write-%E3%81%A8-merge-on-read -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Covers how a Copy-on-Write (CoW) table and a Merge-on-Read (MoR) table write and read updates to the same record key, including MoR log files and compaction. The timeline and commits are covered in the previous diagram. Source: [Hudi Table & Query Types](https://hudi.apache.org/docs/table_types/).

## 2. CoW writes <!-- ddd-anchor:2-cow-%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

CoW writes new base files for the file groups affected by the update, using Parquet in this example. A snapshot query reads only base files. Even one update in this example results in writing a new version of the whole affected base file.

## 3. MoR writes <!-- ddd-anchor:3-mor-%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

In this MoR example, an update to an existing record is appended to a delta log without rewriting the base file. This tends to use less write I/O than CoW, but not every MoR write is a log append. A snapshot query only merges the base and logs logically at read time. A log-only update is absent from the base until compaction stores it in a new base file.

## 4. Compaction <!-- ddd-anchor:4-%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

Compaction merges base and log files from selected file slices and writes new base files. The plan is recorded on the timeline as a compaction instant. It can run asynchronously in the write job or in a separate job. Until compaction completes, snapshot queries merge the necessary logs at read time. How to choose the trigger conditions has not been verified.

## 5. Reads <!-- ddd-anchor:5-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

A snapshot query reads only base files on CoW. On MoR, it logically merges base files and logs to return the latest committed state without writing a new base file. More log data to merge tends to increase read cost. A read-optimized MoR query reads only the latest available base files. It does not see updates stored only in delta logs.

## 6. Selection guidelines <!-- ddd-anchor:6-%E9%81%B8%E3%81%B3%E6%96%B9%E3%81%AE%E7%9B%AE%E5%AE%89 -->

CoW suits tables with few updates or tables that prioritize read speed. MoR suits tables with frequent updates where write latency should be kept low. The difference on real data has not been measured.

## 7. Unverified Items <!-- ddd-anchor:7-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The compaction trigger conditions, differences in write volume and read time on real data, and compaction duration have not been verified. Naming conventions for file groups and file slices and the log format are out of scope. The example configuration has not been tested as a whole.

## 8. Implementation example: self-managed Kafka, Spark, and HDFS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-kafkasparkhdfs -->

The operator provisions Kafka, Spark, and HDFS on self-managed Linux. Hudi Streamer on Spark reads updates from Kafka and writes separate CoW and MoR tables to HDFS. MoR compaction runs in a Spark job separate from Streamer. Queries use Spark SQL, switching between Snapshot and Read Optimized reads.

| Function | Component |
| --- | --- |
| Update events | Kafka order-update topic |
| Hudi write job | Hudi Streamer on Spark |
| CoW base files | CoW table on HDFS |
| MoR log and base files | MoR table on HDFS |
| Compaction plan | `.hoodie` on HDFS |
| Compaction execution | Spark compaction job |
| Snapshot and Read Optimized queries | Spark SQL |

The [Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/) disables compaction during MoR ingestion and runs it separately. The orders-data setup is illustrative and has not been tested.

## 9. Implementation example: Amazon EMR on EC2, MSK, and S3 <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2msks3 -->

In a single AWS account, EMR manages an EC2 cluster. Hudi Streamer runs on Spark on YARN, reads updates from an Amazon MSK topic, and writes to separate S3 prefixes for CoW and MoR. MoR compaction runs either asynchronously within the same Spark application as Streamer or as a separate Spark job. Queries use Spark SQL on EMR, switching between Snapshot and Read Optimized by setting the query type.

| Function | AWS component |
| --- | --- |
| Update events | Amazon MSK topics |
| Hudi write job | Spark / Hudi Streamer on EMR on EC2 |
| CoW base files | S3 prefix for CoW |
| MoR log and base files | S3 prefix for MoR |
| Compaction plan and execution | MoR `.hoodie` and compaction on EMR |
| Snapshot and Read Optimized queries | Spark SQL on EMR |

AWS operates the underlying infrastructure for EMR, EC2, MSK, and S3; the customer manages the cluster, guest OS, jobs, data, and permissions. The Hudi and Spark versions in each EMR release need to be checked, and this combination has not been verified to work.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache Hudi Table & Query Types](https://hudi.apache.org/docs/table_types/)
- [Apache Hudi Compaction](https://hudi.apache.org/docs/compaction/)
- [Apache Hudi Streamer Deployment](https://hudi.apache.org/docs/deployment/)
- [Apache Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/)
- [Amazon EMR Release Guide：How Hudi works](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-hudi-how-it-works.html)
- [Amazon MSK Developer Guide](https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html)
- [Amazon EMR Management Guide](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)
- [AWS Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
