# Apache Paimon: snapshots and manifests <!-- ddd-anchor:apache-paimon%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%A8%E3%83%9E%E3%83%8B%E3%83%95%E3%82%A7%E3%82%B9%E3%83%88 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

In a Paimon 2.1 table, follow the references from a snapshot through manifest lists and manifests to data files, and see how a commit creates that path. Runs and ordering in the diagrams are illustrative; no live deployment or measurements were performed.

## 2. Metadata layers <!-- ddd-anchor:2-%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E9%9A%8E%E5%B1%A4 -->

| Layer | Location | Contents |
| --- | --- | --- |
| Snapshot | `snapshot/snapshot-<id>` | Schema ID, commit type, and references to manifest lists. Changelog and index metadata are optional. |
| manifest list | `manifest/` | Manifest names and partition statistics. |
| manifest | `manifest/` | Data-file add and delete entries with partition, bucket, and statistics information. |
| Data file | Partition and bucket directories | Records. Primary-key tables store a row kind and sequence number. |
| Schema | `schema/schema-<n>` | Fields, primary keys, and options. |

A snapshot points to the base and delta manifest lists. The base represents the inherited file set, while the delta represents additions and deletions in that commit. A manifest delete entry removes a file from the logical table but does not immediately delete it from storage.

## 3. How a read resolves files <!-- ddd-anchor:3-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%A7%E3%81%AE%E3%81%9F%E3%81%A9%E3%82%8A%E6%96%B9 -->

The reader combines base and delta manifests from the selected snapshot to identify live data files. This file-selection step does not require a directory listing. Primary-key tables return logical rows by key according to the configured merge engine and delete handling.

## 4. Commit <!-- ddd-anchor:4-%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

The writer prepares data files and manifest changes, then validates against the latest committed snapshot. If another writer publishes first, revalidate against the new latest snapshot within retry limits. Conflicting changes, such as replacement of the same input file, are rejected. Atomic publication uses a supporting catalog or atomic filesystem write. If the selected setup cannot publish atomically without overwriting an existing snapshot, use a shared lock. Do not assume object-store rename behaves like HDFS rename. Writes and compaction may produce separate snapshots; an empty commit may be skipped.

## 5. Expiration and deletion <!-- ddd-anchor:5-%E6%9C%9F%E9%99%90%E5%88%87%E3%82%8C%E3%81%A8%E5%89%8A%E9%99%A4 -->

Retention follows the configured duration and minimum and maximum snapshot counts. Tags can preserve their metadata and referenced files. Active consumers may protect their read position according to configuration; a setting can limit this protection to changelogs. Files still needed by another branch or tag are retained while those references remain valid. Deleting a branch removes its metadata, not its data files immediately. Files left by failed writes are handled separately by orphan cleanup. Cleanup timing was not tested.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “Commit and read,” select each step to see the writer create data files and manifests, publish a snapshot, and the reader select it, follow the manifest lists and manifests, and read the live files.

## 7. Implementation example: Flink SQL and Paimon filesystem catalog <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bflink-sqlpaimon-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

Uses the same local setup as [the architecture guide](reference-apache-paimon-architecture.md#§8). The Paimon sink on Flink TaskManagers commits, and the source reads. Snapshots, manifest lists, manifests, data files, and schemas are files in the warehouse on the local filesystem. Snapshot expiration is handled by Paimon; where it executes was not verified. This example combines components and was not tested as deployed.

- [Paimon 2.1 Understand Files](https://paimon.apache.org/docs/2.1/learn-paimon/understand-files/)
- [Paimon 2.1 Basic Concepts](https://paimon.apache.org/docs/2.1/concepts/basic-concepts/)
- [Paimon 2.1 Flink Quick Start](https://paimon.apache.org/docs/2.1/flink/quick-start/)

## 8. Implementation example: EMR on EC2 on AWS, Flink, and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2flinks3 -->

Uses the same AWS setup as [the architecture guide](reference-apache-paimon-architecture.md#§9). The Paimon sink on TaskManagers writes data files and manifests to the warehouse in S3 and publishes snapshots. The Paimon source reads by following snapshots in S3. Save Flink job checkpoints in a separate S3 prefix. This example combines components and was not tested as deployed. AWS operates the EMR, EC2, and S3 infrastructure; the customer manages the cluster, jobs, data, and permissions.

- [Amazon EMR Release Guide — Apache Flink](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-flink.html)
- [Paimon 2.1 — Filesystems](https://paimon.apache.org/docs/2.1/maintenance/filesystems/)
- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [Paimon 2.1 concurrency control](https://paimon.apache.org/docs/2.1/concepts/concurrency-control/)
- [Paimon 2.1 snapshot storage specification](https://paimon.apache.org/docs/2.1/concepts/spec/snapshot/)
- [Paimon 2.1 branch management](https://paimon.apache.org/docs/2.1/maintenance/manage-branches/)
- [Paimon 2.1 configuration](https://paimon.apache.org/docs/2.1/maintenance/configurations/)
