# Apache Paimon architecture <!-- ddd-anchor:apache-paimon-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This guide introduces Paimon 2.1 tables through the relationship between engines, catalogs, and storage. It connects the table’s snapshots, manifests, and data files with the engines that read and write them and the storage that holds them. The example data and sequence are illustrative; no live deployment or measurements were performed.

## 2. Table directory layout <!-- ddd-anchor:2-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%AE%E3%83%87%E3%82%A3%E3%83%AC%E3%82%AF%E3%83%88%E3%83%AA%E6%A7%8B%E6%88%90 -->

A table lives in its own directory in storage. Its main contents are:

| Location | Contents |
| --- | --- |
| `schema/` | `schema-<n>`. Field IDs, types, primary keys, partition keys, and table options. |
| `snapshot/` | `snapshot-<id>`. A published version of the table. A single write may produce more than one. |
| `manifest/` | Manifest lists and manifests. |
| Partition and bucket directories | Data files, for example `dt=.../bucket-0/`. Parquet is the default format. |

A read follows snapshot metadata to determine which files are live rather than listing the directory.

## 3. Writer and reader engines <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3 -->

Engines read and write tables; Paimon provides the table format and connectors. This guide’s example uses Flink. The official documentation covers Flink, Spark, and PyPaimon. Support and feature differences for other engines, such as Hive and Trino, were not verified here.

Writes and compaction may produce separate snapshots, while an empty commit may be skipped. Readers resolve live files from the selected snapshot. When a primary-key table has multiple row versions, readers return logical rows according to the configured merge engine and delete handling rather than always picking the newest row.

## 4. From snapshots to data files <!-- ddd-anchor:4-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%8B%E3%82%89%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%B8 -->

A snapshot is a JSON file with a schema ID, a commit type, and references to manifest lists. The base manifest list represents the inherited file set; the delta list represents additions and deletions from the commit. The lists point to manifests, which record file additions and removals along with partition, bucket, and statistics information. See [Paimon: snapshots and manifests](reference-apache-paimon-snapshots-manifests.md) for details.

## 5. Primary-key table compaction <!-- ddd-anchor:5-%E4%B8%BB%E3%82%AD%E3%83%BC%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%AE%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

Primary-key table compaction merges sorted runs within a bucket and commits a new file set. The `merge-engine` controls merging, and `changelog-producer` selects the downstream changelog generation mode. Compaction does not immediately delete the original files from storage. See [Primary-key tables: Flink updates and changelogs](reference-apache-paimon.md) (mechanism step 1).

## 6. Catalog and storage <!-- ddd-anchor:6-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%A8%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

A catalog manages databases and tables; the engine uses it to resolve a table’s location and schema. The filesystem catalog locates tables by their paths under `warehouse`. The official documentation also has a REST Catalog guide; other catalog types and their details were not verified here.

Point the warehouse to storage using schemes such as local `file:` or `s3://`. See [Paimon 2.1 Filesystems](https://paimon.apache.org/docs/2.1/maintenance/filesystems/) for supported filesystems.

## 7. How to follow the scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

Select the steps in “Write and read a table” to resolve the table in the catalog, write data files, commit a snapshot, follow the read path in reverse, and finally compact the runs.

## 8. Example: Flink SQL and a Paimon filesystem catalog <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bflink-sqlpaimon-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

Create a Paimon filesystem catalog in local Flink and try writing to and reading from a table.

| Functional role | Component |
| --- | --- |
| Write engine | Paimon sink on Flink TaskManagers |
| Read engine | Paimon source on Flink TaskManagers |
| Catalog | Filesystem catalog: In `CREATE CATALOG`, set `warehouse` |
| Schema, snapshots, manifests, and data files | Files in a table directory under the warehouse |
| Compaction | Paimon processing inside the sink |
| Storage | Local file system |

Flink’s JobManager assigns tasks to TaskManagers. A `file:` warehouse is suitable for a single-machine experiment; a distributed deployment requires storage reachable from every task. The official quickstart uses word count. This example combines components and was not tested as deployed.

- [Paimon 2.1 Flink Quick Start](https://paimon.apache.org/docs/2.1/flink/quick-start/)
- [Paimon 2.1 Understand Files](https://paimon.apache.org/docs/2.1/learn-paimon/understand-files/)
- [Paimon 2.1 Basic Concepts](https://paimon.apache.org/docs/2.1/concepts/basic-concepts/)

## 9. Example deployment: Amazon EMR on EC2, Flink, and S3 <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2flinks3 -->

Example: Start a Flink YARN session on an EC2 cluster managed by Amazon EMR and use the Paimon connector on TaskManagers to read and write the S3 warehouse. Add the Paimon 2.1 connector for Flink 1.20 separately to Flink 1.20.0-amzn-8 in EMR 7.14.0. This combination was not tested.

| Functional role | AWS component |
| --- | --- |
| Writer and reader engines | Flink on EMR YARN (Paimon sink and source) |
| Catalog | Filesystem catalog pointing to the S3 warehouse |
| Schema, snapshots, manifests, and data files | Files under the table prefix in S3 |
| Compaction | Paimon processing within the Flink sink |
| Storage | Amazon S3 |

Store Flink job checkpoints under a different S3 prefix from the Paimon warehouse. Grant the cluster IAM role the required operations on both. The combination of EMR’s patched Flink build, the Paimon connector, and S3 dependencies was not tested. AWS operates the infrastructure for services such as EMR, EC2, and S3; the customer manages the cluster, guest OS, jobs, data, and permissions. You can operate software running on EC2 through SSH or application interfaces, but this does not provide direct access to any managed service’s underlying infrastructure.

- [Amazon EMR Release Guide — Apache Flink](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-flink.html)
- [Paimon 2.1 — Flink Installation](https://paimon.apache.org/docs/2.1/flink/installation/)
- [Paimon 2.1 — Filesystems](https://paimon.apache.org/docs/2.1/maintenance/filesystems/)
- [Apache Flink 1.20 — Amazon S3](https://nightlies.apache.org/flink/flink-docs-release-1.20/docs/deployment/filesystems/s3/)
- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [Paimon 2.1 primary-key compaction](https://paimon.apache.org/docs/2.1/primary-key-table/compaction/)
