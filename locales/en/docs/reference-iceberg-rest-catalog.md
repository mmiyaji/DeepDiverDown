# Iceberg REST Catalog: Basic Architecture <!-- ddd-anchor:iceberg-rest-catalog-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Clients and the catalog API <!-- ddd-anchor:1-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88%E3%81%A8%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0-api -->

SQL engines use the common REST Catalog API to work with namespaces and tables. Clients rely on the HTTP API contract rather than integrating directly with each catalog implementation. Source: [REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

## 2. Table resolution <!-- ddd-anchor:2-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E8%A7%A3%E6%B1%BA -->

When an engine requests a table, the catalog server resolves its identifier and returns the metadata location and required configuration. Engines and clients written in different languages can therefore access the same catalog. Source: [REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

## 3. Metadata and data in storage <!-- ddd-anchor:3-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E4%B8%8A%E3%81%AE%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%81%A8%E3%83%87%E3%83%BC%E3%82%BF -->

The engine uses the table metadata in the loadTable response. It reads manifests and data files directly from object storage. The catalog API does not proxy table data. Source: [REST Catalog](https://iceberg.apache.org/docs/latest/rest-catalog/)

## 4. Change-based commit

A REST client sends updates and requirements on the current table metadata. The server checks the requirements, writes new root metadata, and publishes it. A failed requirement rejects the update. For retryable conflicts, refresh the table and reapply the changes. If the outcome is unknown, verify the result or use an idempotency mechanism the server supports rather than blindly resending. Source: [REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

## 5. Security and extensions <!-- ddd-anchor:5-%E3%82%BB%E3%82%AD%E3%83%A5%E3%83%AA%E3%83%86%E3%82%A3%E3%81%A8%E6%8B%A1%E5%BC%B5 -->

The specification allows for secure table sharing through credential vending or remote signing, and extensions such as lazy snapshot loading and multi-table commits. Supported features and authentication methods depend on the server implementation. Source: [REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “The engine reads the orders table,” the engine queries the REST catalog and reads storage using the returned metadata location. To update a table, it sends a change-based commit to the catalog. Select the links for `catalog-read-commit` in order to follow the flow.

## 7. Example deployment: Trino, Polaris, and RustFS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Btrinopolarisrustfs -->

Following the official Polaris guide for Trino, connect the Trino Iceberg connector to the REST API and S3-compatible storage.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| SQL engine | Trino Iceberg connector | Translates SQL reads and writes into Iceberg catalog operations. |
| REST Catalog API・Catalog Server・Change-based Commit | Polaris Server（Iceberg REST） | Handles table resolution, REST operations, and commit requests. |
| Iceberg Metadata | Iceberg metadata in RustFS | Stores table metadata, including snapshot information. |
| Manifest / Data Files | Manifests and data files in RustFS | Table files in the same storage system. |
| Catalog state | Polaris in-memory metastore | A trial configuration that stores state in the container process. |
| Added by the implementation | polaris.properties | Stores the REST URI and the storage endpoint. |

In `catalog/polaris.properties`, select `iceberg.catalog.type=rest` and configure the Polaris REST URI and the RustFS S3 endpoint. Initial setup through the management API and Trino’s REST connection serve different purposes.

To retain catalog state across server restarts, configure PostgreSQL as the persistent Polaris metastore. [Apache Polaris — Configuring Polaris for Production](https://polaris.apache.org/releases/1.8.0/configuration/configuring-polaris-for-production/)

[Apache Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)、[Getting Started with Apache Polaris and Trino](https://polaris.apache.org/guides/trino/)、[Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)

The official Trino guide uses Compose to run Polaris, Trino, RustFS, and a setup container on the local host. The in-memory metastore is for testing and loses its state on restart. The diagram uses a generic icon for RustFS because DeepDiverDown’s icon catalog has no RustFS entry.

## 8. Example deployment: EMR on EC2, Glue Iceberg REST, and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2glue-iceberg-rests3 -->

Use the Iceberg REST connection supported on EMR 7.5.0 and later to create an Iceberg v2 table in S3 with Spark CREATE TABLE and the Glue Data Catalog in the same account. This is not an example of importing existing Iceberg metadata. Run the Spark job on EMR EC2 with YARN and set the `SparkCatalog` connection type to `rest`. Use the regional Glue `/iceberg` endpoint and configure the catalog ID and the SigV4 signing name `glue`.

| Functional role | AWS component |
|---|---|
| SQL engine and REST client | Amazon EMR Spark and Iceberg runtime |
| REST API, name resolution, and commit | AWS Glue Data Catalog Iceberg REST endpoint |
| Table definitions, manifests, and data files | Amazon S3 Iceberg table prefix |

Glue returns the table metadata and location to `LoadTable`, and Spark reads the manifests and relevant data from S3. When writing, Spark places the data files in S3 and sends the updates and requirements to Glue with `UpdateTable`. Configure IAM permissions for Spark and S3 permissions appropriate to the table access mode.

- [Amazon EMR Release Guide — Use AWS Glue Data Catalog with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-spark-glue.html)
- [Amazon EMR Release Guide — Use an Iceberg cluster with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-iceberg-use-spark-cluster.html)
- [AWS Glue — Connecting using the Iceberg REST endpoint](https://docs.aws.amazon.com/glue/latest/dg/connect-glu-iceberg-rest.html)
- [Apache Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

AWS operates the infrastructure for EMR, EC2, Glue, and S3. The customer manages the cluster, guest operating system, jobs, catalog contents, data, and permissions. The customer accesses the Glue REST API using IAM authentication, not by directly operating its underlying infrastructure. This design combines official documentation and has not been tested as deployed. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
