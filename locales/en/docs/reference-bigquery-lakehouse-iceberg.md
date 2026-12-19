# BigQuery: Iceberg lakehouse (formerly BigLake) <!-- ddd-anchor:bigqueryiceberg-%E3%83%AC%E3%82%A4%E3%82%AF%E3%83%8F%E3%82%A6%E3%82%B9%E6%97%A7-biglake -->

Based on official documentation as of November 2026. GA and Preview designations are copied only as stated in the documentation; items with no stated designation are marked "unverified".

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
This reference distinguishes BigQuery-owned Iceberg managed tables from tables shared through the Lakehouse runtime catalog. Both store data in the customer’s Cloud Storage bucket. The diagram and implementation example show the runtime-catalog path. See [BigQuery: Capacitor and storage optimization](reference-bigquery-storage-optimization.md) for native table storage.

## 2. Naming <!-- ddd-anchor:2-%E5%90%8D%E7%A7%B0 -->
Google’s April 24, 2026 announcement says BigLake was renamed Google Cloud Lakehouse and BigLake metastore was renamed Lakehouse runtime catalog. API, CLI, and IAM identifiers retain the BigLake name, and the Apache Iceberg REST service name remains biglake.googleapis.com.

Source: [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)

## 3. Iceberg managed tables <!-- ddd-anchor:3-iceberg-%E7%AE%A1%E7%90%86%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB -->
BigQuery manages writes to its Iceberg managed tables, whose data resides in a customer-owned Cloud Storage bucket. They support DML, Storage Write API ingestion, schema changes, automated storage optimization (adaptive file sizing, clustering, garbage collection, and metadata optimization), time travel, row- and column-level security, multi-statement transactions, partitioning (DATE, DATETIME, and TIMESTAMP only), and up to four clustering columns. Materialized views, table clones, fail-safe, extract jobs, and authorized views are not supported. External engines can read via exported Iceberg V2 snapshot metadata. The optional automatic metadata refresh for this mode requires contacting Google. This read path does not register the table automatically in the runtime catalog or authorize external writes.

Source: [Apache Iceberg managed tables in BigQuery](https://docs.cloud.google.com/bigquery/docs/iceberg-tables)

## 4. Iceberg REST catalog <!-- ddd-anchor:4-iceberg-rest-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->
The endpoint is https://biglake.googleapis.com/iceberg/v1/restcatalog, and regional forms are also available. The previous "custom Iceberg catalog for BigQuery" endpoint remains usable for existing workloads. Catalogs come in multi-bucket (recommended) and single-bucket (not recommended for new deployments) types. Limitations: Iceberg V1 tables are not supported, only Parquet is supported, metadata.json is limited to 1 MB, and row- and column-level security is not available for tables accessed through the REST catalog.

Source: [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)

## 5. External engines and credential vending <!-- ddd-anchor:5-%E5%A4%96%E9%83%A8%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%A8%E8%AA%8D%E8%A8%BC%E6%83%85%E5%A0%B1%E3%81%AE%E6%89%95%E3%81%84%E5%87%BA%E3%81%97 -->
Spark and Trino can connect to the runtime catalog. A client can request delegated storage access by setting X-Iceberg-Access-Delegation to vended-credentials. Credential vending requires roles/storage.objectUser on the bucket for the catalog service account, and Trino 481 or later for Trino clients using credential vending. Open-source Iceberg 1.10 and later includes GoogleAuthManager.

Source: [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
In this diagram, BigQuery creates an Iceberg V2 table in the Lakehouse runtime catalog and writes to it using DML in Preview. Spark looks up the table in the same catalog and uses vended credentials to read its metadata and Parquet files. Supported external engines can also write to shared tables, but this scenario shows Spark reads only.

## 7. Implementation example: Iceberg sharing between BigQuery and Spark <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%A8-spark-%E3%81%AE-iceberg-%E5%85%B1%E6%9C%89 -->
| Function | Component | Configuration |
|---|---|---|
| SQL | BigQuery | Writes to the catalog’s Iceberg V2 table via DML (Preview) |
| Catalog | Lakehouse runtime catalog | REST endpoint |
| Credential vending | Catalog service account | storage.objectUser on the bucket |
| External engine | Spark on Managed Service for Apache Spark | Iceberg 1.10 or later |
| Data | Cloud Storage bucket | Parquet and metadata |

As of November 2026, runtime-catalog support for Iceberg V2 is GA and V3 support is in Preview. BigQuery table creation and mutation and automatic table management in this catalog are Preview capabilities for V2; this does not imply BigQuery writes to V3. BigQuery DML is enabled by default when BigQuery creates the table. For tables created by an external open-source engine, meet the documented requirements and set gcp.biglake.bigquery-dml.enabled to true. Iceberg snapshot retention settings apply, not BigQuery project or dataset time travel settings. Cross-region replication and disaster recovery are also in Preview. This example combines official documentation and has not been tested.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->
- GA/Preview designations for managed table features.
- Read performance and consistency latency for external engines.

## 9. References <!-- ddd-anchor:9-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Apache Iceberg managed tables in BigQuery](https://docs.cloud.google.com/bigquery/docs/iceberg-tables)
- [Apache Iceberg REST catalog endpoint](https://docs.cloud.google.com/bigquery/docs/blms-rest-catalog)
- [Google Cloud Lakehouse naming announcement](https://docs.cloud.google.com/knowledge-catalog/docs/release-notes#April_24_2026)
- [Google Cloud Lakehouse overview](https://docs.cloud.google.com/lakehouse/docs/introduction)
- [Lakehouse runtime catalog table options](https://docs.cloud.google.com/lakehouse/docs/table-options)
