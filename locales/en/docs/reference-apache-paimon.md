# Apache Paimon primary-key tables: Flink updates and changelogs <!-- ddd-anchor:apache-paimon-%E3%81%AE%E4%B8%BB%E3%82%AD%E3%83%BC%E3%83%86%E3%83%BC%E3%83%96%E3%83%ABflink-%E6%9B%B4%E6%96%B0%E3%81%A8%E5%A4%89%E6%9B%B4%E3%83%AD%E3%82%B0 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Flink updates a Paimon 2.1 primary-key table. The fictional order 42 initially has status `open`; upstream then sends a new full row for the same `order_id`, with status `paid`. The diagram's runs, changes, and commit order are illustrative; no real environment was used for execution or measurements.

## 2. Primary-key upserts and current state <!-- ddd-anchor:2-%E4%B8%BB%E3%82%AD%E3%83%BC-upsert-%E3%81%A8%E7%8F%BE%E5%9C%A8%E7%8A%B6%E6%85%8B -->

Assume a Paimon table declared in Flink SQL with `PRIMARY KEY (order_id) NOT ENFORCED`. `merge-engine = deduplicate` returns the latest full row for the same key as the logical row. If input order differs from business event order, specify a value that represents ordering as the sequence field.

Updated rows are written to sorted files in the corresponding partition and bucket, and become visible from the committed snapshot. The diagram shows one example of Merge-on-Read. Even when both the old and new runs are referenced, versions are merged per key at read time, so the logical state of order 42 is `paid`.

## 3. LSM compaction <!-- ddd-anchor:3-lsm-%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

Multiple sorted runs within a bucket are selected, merged in key order with `deduplicate` applied, and written to output files. The new snapshot references the output files. Deletion of files referenced by earlier snapshots follows the retention policy. Compaction reduces read-time merging but requires additional CPU and storage I/O.

## 4. Choosing a changelog based on what downstream needs <!-- ddd-anchor:4-%E4%B8%8B%E6%B5%81%E3%81%AB%E5%BF%85%E8%A6%81%E3%81%AA%E6%83%85%E5%A0%B1%E3%81%A7%E5%A4%89%E6%9B%B4%E3%83%AD%E3%82%B0%E3%82%92%E9%81%B8%E3%81%B6 -->

If downstream only replaces values by primary key, it can apply the upserts obtained from incremental reads with `changelog-producer = none`. For aggregations and similar cases that subtract the pre-update value and then add the post-update value, both `−U open` and `+U paid` in the diagram are required. The symbols represent Flink's `UPDATE_BEFORE` and `UPDATE_AFTER`.

| Mode | Changes downstream can read |
| --- | --- |
| `none` | Produces no separate full changelog; readers get upserts from incremental snapshots. This is not an audit log of every input. Flink can normalize the stream with state when a supported primary-key constraint is available, but it cannot do so for nullable primary keys. |
| `input` | Stores input changes in separate files and forwards them. If before-values are needed, upstream supplies them. |
| `lookup` | Lookup compaction reads old values. The resulting changelog becomes readable after that compaction commits. Enabling `changelog-producer.ignore-update-before` omits `UPDATE_BEFORE` records. |
| `full-compaction` | Generates changes by comparing full-compaction results. This producer is not supported for tables that use deletion vectors. |

The setting that determines a key's current state is `merge-engine`; the setting that determines the changes visible downstream in streaming is `changelog-producer`. The two modes in the diagram represent the same input processed with different settings.

## 5. Comparison with Hudi CoW and MoR <!-- ddd-anchor:5-hudi-%E3%81%AE-cowmor-%E3%81%A8%E3%81%AE%E6%AF%94%E8%BC%83 -->

In the [Hudi material](reference-apache-hudi.md), CoW rewrites the base file of the target file group on update, while MoR reads the base and delta logs together and merges them into the base through compaction. Hudi manages completed actions on its timeline. In the Paimon example, LSM sorted runs in the same bucket are merged during reads and compaction, and the method for generating downstream changes is chosen separately. When comparing, check each of the storage unit, compaction timing, and the meaning of incremental reads.

## 6. Official Documentation <!-- ddd-anchor:6-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Paimon 2.1 Primary-Key Table](https://paimon.apache.org/docs/2.1/primary-key-table/)
- [Paimon 2.1 Merge Engines](https://paimon.apache.org/docs/2.1/primary-key-table/merge-engine/)
- [Paimon 2.1 Changelog Producer](https://paimon.apache.org/docs/2.1/primary-key-table/changelog-producer/)
- [Paimon 2.1 Compaction](https://paimon.apache.org/docs/2.1/primary-key-table/compaction/)
- [Apache Hudi Concepts](https://hudi.apache.org/docs/concepts/)
- [Paimon 2.1 Table Mode](https://paimon.apache.org/docs/2.1/primary-key-table/table-mode/)

## 7. Implementation example: Flink SQL and Paimon filesystem catalog <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bflink-sqlpaimon-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

An example that creates a Paimon primary-key table on a local Flink SQL cluster and exercises updates, batch reads, and streaming reads.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Upstream order updates | Test INSERTs from Flink SQL Client | Inputs multiple updates for the same order key. |
| Primary-key table writes | Flink SQL・Paimon Sink | Writes to partitions and buckets using the Paimon connector. |
| Snapshot read | Flink batch read | Checks the logical rows of the selected snapshot. |
| Stream consumer | Flink streaming SELECT | Receives generated updates incrementally. |
| Sorted runs in buckets | Bucket files in the warehouse | Holds the table's sorted runs. |
| LSM compaction | Paimon compaction | Consolidates updates for the same key. |
| Committed snapshot | Snapshot metadata in the warehouse | Records the committed set of files. |
| Changelog Producer | Paimon lookup changelog | The illustrated `lookup` configuration uses the old value to emit before and after changes. The changelog becomes readable after lookup compaction commits. |
| Added by the implementation | Paimon filesystem catalog configuration | Specifies the warehouse with `CREATE CATALOG`. |

Start Flink's JobManager and TaskManager on a single machine and submit jobs from SQL Client. The TaskManager runs the Paimon sink and the reads. Deploy the Paimon connector that matches the Flink version and provide enough slots for concurrent execution. The official Quick Start is a word count; the order data and lookup setting in the diagram are an adaptation of it and have not been verified to work. Enter test updates in SQL Client. A `file:` warehouse is for single-machine experiments. In a distributed setup, use shared storage so that executing tasks can reach the same warehouse. When comparing output differences between `none` and `lookup`, prepare separate tables with the same input.

[Paimon 2.1 Primary-Key Table](https://paimon.apache.org/docs/2.1/primary-key-table/)、[Paimon 2.1 Changelog Producer](https://paimon.apache.org/docs/2.1/primary-key-table/changelog-producer/)、[Paimon 2.1 Compaction](https://paimon.apache.org/docs/2.1/primary-key-table/compaction/)、[Flink Quick Start](https://paimon.apache.org/docs/2.1/flink/quick-start/)、[Understand Files](https://paimon.apache.org/docs/2.1/learn-paimon/understand-files/)

## 8. Implementation example: EMR on EC2 on AWS, Flink, and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2flinks3 -->

Start a Flink YARN session on an EC2 cluster managed by Amazon EMR. The JobManager coordinates tasks, and the Paimon connector on the TaskManagers reads and writes the table. For example, add the Paimon 2.1 connector for Flink 1.20 to EMR 7.14.0, which includes Flink 1.20.

| Functional role | AWS component |
|---|---|
| Update input and primary-key upserts | Test order-update input and the Paimon sink in Flink SQL |
| sorted run | Bucket files under the table prefix in the S3 warehouse |
| Compaction | Paimon processing within the Flink sink |
| Snapshot | Commit metadata under the same S3 table prefix |
| Change log | Changelog files on S3 for the table with `lookup` selected |
| Snapshot and incremental reads | Batch and streaming reads by the Paimon source on Flink |

Set up Flink's S3 filesystem and set the warehouse of the Paimon filesystem catalog to `s3://`. Limit writing to a single job and enable Flink checkpointing. Keep the job checkpoints that Flink uses for recovery in a separate storage location from the snapshots that Paimon uses to read the table. Grant the cluster's IAM role the operations required on both the warehouse and the checkpoints.

- [Amazon EMR Release Guide — Apache Flink](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-flink.html)
- [Amazon EMR Release Guide — Working with Flink jobs](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/flink-jobs.html)
- [Paimon 2.1 — Flink Installation](https://paimon.apache.org/docs/2.1/flink/installation/)
- [Paimon 2.1 — Filesystems](https://paimon.apache.org/docs/2.1/maintenance/filesystems/)
- [Paimon 2.1 — Compaction](https://paimon.apache.org/docs/2.1/primary-key-table/compaction/)
- [Apache Flink 1.20 — Amazon S3](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/deployment/filesystems/s3/)

EMR 7.14.0 includes Flink 1.20.0-amzn-8, and the Paimon 2.1 documentation lists a connector for Flink 1.20. Paimon is not in the EMR list of bundled applications, so it must be installed separately. The combination of EMR's AWS-modified Flink, the connector, and S3 dependencies has not been verified to work. AWS operates the service infrastructure for EMR, EC2, storage, and other services, while the user manages the cluster, guest OS, jobs, data, and permissions. Software on EC2 can be operated via SSH or application interfaces, but this does not mean direct access to the internal infrastructure of managed services.

- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
