# Data lakehouse architecture (Apache Iceberg example) <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E3%83%AC%E3%82%A4%E3%82%AF%E3%83%8F%E3%82%A6%E3%82%B9%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3apache-iceberg-%E4%BE%8B -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This example shows compute engines and a catalog using Iceberg tables on cloud object storage. Consider compute, data, and metadata separately.

Sources: [Databricks Reference Architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference), [Apache Iceberg Terms](https://iceberg.apache.org/terms/)

## 2. Compute and shared storage <!-- ddd-anchor:2-%E8%A8%88%E7%AE%97%E3%81%A8%E5%85%B1%E6%9C%89%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

Compute engines run ETL and queries against tables in cloud storage. This setup lets compute and storage scale independently.

Source: [Databricks Reference Architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference)

## 3. Catalog and table resolution <!-- ddd-anchor:3-catalog-%E3%81%A8%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E8%A7%A3%E6%B1%BA -->

The catalog resolves names, locations, and schemas so compute engines can find tables. Governance capabilities depend on the catalog product and configuration.

Sources: [Databricks Reference Architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference), [Apache Iceberg Java API](https://iceberg.apache.org/docs/latest/api/)

## 4. Iceberg metadata tree <!-- ddd-anchor:4-iceberg-%E3%81%AE%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E6%9C%A8 -->

In this Iceberg v2 example, a snapshot records the table state at a point in time. A manifest list enumerates manifests; each manifest records data files or delete files. Scans can be planned using metadata statistics.

Sources: [Apache Iceberg Terms](https://iceberg.apache.org/terms/), [Iceberg Specification](https://iceberg.apache.org/spec/)

## 5. Writes and reads <!-- ddd-anchor:5-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%A8%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

Committing the append in this example makes a new snapshot current. Not every table metadata update creates a snapshot. Readers resolve the table through the catalog, then use the selected snapshot's metadata to choose the required data files and applicable delete files.

Sources: [Apache Iceberg Java API](https://iceberg.apache.org/docs/latest/api/), [Apache Iceberg Terms](https://iceberg.apache.org/terms/)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Select the “Write and read an Iceberg table” scenario to trace compute, the catalog, snapshots, manifests, and data files in order.

## 7. Storage tiers and lifecycle <!-- ddd-anchor:7-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E9%9A%8E%E5%B1%A4%E3%81%A8%E3%83%A9%E3%82%A4%E3%83%95%E3%82%B5%E3%82%A4%E3%82%AF%E3%83%AB -->

S3 Lifecycle counts days from object creation, not from the Iceberg partition date. Classes such as Standard-IA can have retrieval fees and minimum storage durations. Glacier Flexible Retrieval and Deep Archive require restoration before reading; Glacier Instant Retrieval does not. Keep data, delete, and metadata files reachable from retained snapshots and references readable. Sources: [Amazon S3 storage classes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html), [S3 Lifecycle](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)

## 8. Implementation example: Iceberg with Amazon Athena, Glue, and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-athenaglues3-%E3%81%AE-iceberg -->

In an Athena engine v3 workgroup, use `INSERT INTO … SELECT` to append data from Glue-registered Parquet files in S3 to an Iceberg v2 table, then write the results of `SELECT` to a separate S3 location.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Compute Engine | Amazon Athena engine v3 | Resolves Iceberg v2 tables and runs SQL reads and writes. |
| Catalog | AWS Glue Data Catalog | Points to the current table metadata and uses optimistic locking. |
| Iceberg Snapshot / Table Metadata | Iceberg metadata and snapshots in S3 | Store the table definition and snapshots in files. |
| Manifest List / Files | Manifest list and manifests in S3 | The manifest list points to the snapshot's manifests. Manifests record file references and statistics, not the file contents. |
| Data Files | Parquet files in S3 | Store table row data. |
| Added by the implementation | S3 Lifecycle rules | Transition selected objects between storage classes according to access frequency. |
| Ingestion and query output | S3 input and workgroup query-result locations | Keep these separate from the Iceberg table storage. |

Athena uses AWS Glue optimistic locking to update Iceberg tables. S3 Lifecycle manages objects. Keep files needed by retained snapshots and references in an immediately readable class. For Iceberg tables, Athena does not support skipping unrestored Glacier objects through the table property. The illustration assumes an archive separate from retained table files; reading it with Athena after restoration has not been verified.

This example uses IAM-managed Glue tables. Give the loader read access to inputs and permission to update table data and Glue metadata. Give analysts access to the workgroup, target tables, and approved result locations. Restrict S3 result access separately.

- [Athena workgroups](https://docs.aws.amazon.com/athena/latest/ug/creating-workgroups.html)
- [Athena Iceberg updates](https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-updating-iceberg-table-data.html)

[Apache Iceberg Terms](https://iceberg.apache.org/terms/)、[Query Apache Iceberg tables](https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html)、[Create Iceberg tables](https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg-creating-tables.html)、[S3 Lifecycle transition considerations](https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html)

AWS operates Athena's serverless compute infrastructure; the customer configures SQL, workgroups, result locations, and permissions. AWS operates Glue and S3 infrastructure; the customer manages catalog entries, data, lifecycle rules, and permissions. Customers do not operate the internal compute nodes directly. This example combines official sources and has not been tested in a real deployment. [Athena resilience](https://docs.aws.amazon.com/athena/latest/ug/security-resilience.html), [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
