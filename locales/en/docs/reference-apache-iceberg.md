# Apache Iceberg Basic Architecture <!-- ddd-anchor:apache-iceberg-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Table Entry Point <!-- ddd-anchor:1-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%AE%E5%85%A5%E5%8F%A3 -->

The SQL engine reads the table's current metadata and selects the target snapshot from it. Rather than inferring the list of data files directly from storage, it starts reading from the table metadata. Source: [Iceberg Specification](https://iceberg.apache.org/spec/)

For v3 details, see [Variant and Parquet shredding](reference-iceberg-v3-variant.md) and [Metadata and delete references](reference-iceberg-v3-metadata.md).

## 2. Switching Snapshots <!-- ddd-anchor:2-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%AE%E5%88%87%E3%82%8A%E6%9B%BF%E3%81%88 -->

A writer prepares new data files, updates the metadata, and commits a snapshot. A reader uses the snapshot that was current when it loaded the table and keeps seeing the same state until it refreshes to pick up updates. Source: [Iceberg Specification](https://iceberg.apache.org/spec/)

## 3. Manifest List and Manifest <!-- ddd-anchor:3-manifest-list-%E3%81%A8-manifest -->

This diagram shows the path used by a v2 or v3 snapshot with a manifest list: open the list from the snapshot and follow the manifests needed. In v1, the manifest list is optional; a snapshot can list manifest locations directly. Newly created v4 snapshots use a root manifest instead. A root manifest can reference data files, data manifests, and other entries.

In v2 and v3, data manifests hold data file references, partition values, and available statistics for pruning during query planning. Separate delete manifests track files for row-level deletes. In v3, delete manifests also record deletion vectors. Source: [Iceberg Terms](https://iceberg.apache.org/terms/)

## 4. Reading Data Files <!-- ddd-anchor:4-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

The engine uses file information and available statistics in the manifests to prune unneeded files, then reads the remaining data files, such as Parquet. It starts from the live data files referenced by the snapshot and applies any applicable delete files or deletion vectors to determine which rows to return. Source: [Iceberg Specification](https://iceberg.apache.org/spec/)

## 5. Point-in-Time Reads <!-- ddd-anchor:5-%E6%99%82%E7%82%B9%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

Select a snapshot ID or timestamp to read the table as it was at that point in time. Retention for old metadata and files depends on operational settings and is not fixed in this model. Source: [Iceberg Terms](https://iceberg.apache.org/terms/)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “Read an orders snapshot,” follow committed metadata to the snapshot, its manifest list, and the manifests. Read the required data files and apply any relevant deletes. Select the `snapshot-read` links in order to follow the flow.

## 7. Snapshot History and Expiration <!-- ddd-anchor:7-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%AE%E5%B1%A5%E6%AD%B4%E3%81%A8%E5%A4%B1%E5%8A%B9 -->

Updates such as adding or deleting data create a new snapshot, and the history is kept in `snapshots` and `snapshot-log` in the table metadata. Metadata-only updates such as schema changes do not necessarily create a new snapshot. The operation type (append, overwrite, delete, replace = compaction, and so on) and the numbers of files added and deleted are recorded in `summary`. Use `FOR TIMESTAMP AS OF` or `FOR VERSION AS OF` to select a past snapshot. In the illustrated v2/v3 path, the engine follows its manifest list to the files live at that time. Old snapshots are expired with `expire_snapshots`, which deletes files that were referenced only by the expired versions. Expired versions can no longer be reached by time travel. Source: [Iceberg Maintenance](https://iceberg.apache.org/docs/latest/maintenance/)

## 8. Partition Evolution and Orphan Files <!-- ddd-anchor:8-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AE%E9%80%B2%E5%8C%96%E3%81%A8%E5%AD%A4%E7%AB%8B%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB -->

The partition spec can evolve: a change adds a new spec to table metadata without rewriting existing data files. Older files remain under the old spec (for example, month); only newly written files use the new spec (for example, day). In the v2/v3 path shown here, each manifest records a partition spec, and each file entry records its own partition values. The engine uses those values for pruning according to the manifest's spec. Expiring snapshots deletes files referenced only by the expired snapshots. Use `remove_orphan_files` to clean up files that no metadata references, such as files left by failed writes. Sources: [Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/), [Iceberg Maintenance](https://iceberg.apache.org/docs/latest/maintenance/)

## 9. Implementation Example: Spark, Iceberg REST, and RustFS <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bsparkiceberg-restrustfs -->

An example that follows the Apache Iceberg Spark Quickstart to start Spark and a REST catalog and store table files in RustFS.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| SQL engine | Spark SQL・Iceberg Runtime | Loads tables, plans queries, and performs reads and writes. |
| Table Metadata・Snapshot | metadata.json and Snapshots in RustFS | Holds the table definition and each snapshot's reference information in the same metadata. |
| Manifest List | Manifest List in RustFS | Holds the list of Manifests used by a snapshot. |
| Manifest | Manifests in RustFS | Holds the locations and statistics of the target data files. |
| Data Files | Parquet files in RustFS | The actual data that queries need. |
| Added by the implementation | REST Catalog container | Resolves the current table metadata that Spark uses. |

In this example, once the table is created, commits that change the data publish a new Iceberg snapshot. Configure Spark with the catalog's REST endpoint and provision an S3-compatible bucket during initialization. Keep credentials for local testing separate from production authentication settings.

[Apache Iceberg Specification](https://iceberg.apache.org/spec/)、[Spark and Iceberg Quickstart](https://iceberg.apache.org/spark-quickstart/)

The official Quickstart runs Spark, a REST fixture, RustFS, and a bucket initialization container on a local Docker Compose host. The initialization container waits for RustFS to become ready and then creates the warehouse bucket. The REST fixture is intended for testing. RustFS is shown with a generic symbol because the existing catalog has no dedicated icon for it. The user is responsible for operating each container and the host.

## 10. Implementation Example: EMR on EC2, Glue Data Catalog, and S3 on AWS <!-- ddd-anchor:10-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2glue-data-catalogs3 -->

Within one AWS account, Amazon EMR manages an EC2 cluster and runs the Spark driver and executors on YARN. Spark uses the Iceberg extensions and configures the catalog with `type=glue` via `SparkCatalog`, using Amazon S3 as the warehouse.

| Functional role | AWS component |
|---|---|
| SQL engine | Spark SQL and Iceberg Runtime on EMR. The Driver plans and the Executors scan |
| Table Metadata・Snapshot | `metadata.json` on S3 and the snapshot references within that file |
| Manifest List・Manifest | Iceberg metadata files on S3 |
| Data Files | Parquet files under the same table's S3 prefix |

Glue Data Catalog returns the location of the current metadata file. Spark uses that location to read files from S3 and selects the version for the query. On a cluster configured with the Spark extensions, maintenance procedures such as `expire_snapshots` and `remove_orphan_files` can also be run as jobs. Scope the IAM permissions granted to the cluster to the S3 and Glue operations the jobs require.

- [Amazon EMR Release Guide — Use an Iceberg cluster with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-iceberg-use-spark-cluster.html)
- [Amazon EMR Management Guide — Understanding Amazon EMR clusters](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)
- [Apache Iceberg Specification](https://iceberg.apache.org/spec/)

Operational responsibilities follow the AWS shared responsibility model. AWS operates the service infrastructure for EMR, Glue, and S3, while the user manages cluster and job configuration, the guest OS, data, encryption, and permissions. Software on the EC2 nodes of an EMR cluster is accessible via SSH or application interfaces. This does not imply direct access to the service infrastructure itself. This configuration is an example assembled from official documentation and has not been verified in a real environment.

- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
