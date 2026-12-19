# BigQuery storage–compute separation architecture <!-- ddd-anchor:bigquery-%E3%81%AE%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%82%B3%E3%83%B3%E3%83%94%E3%83%A5%E3%83%BC%E3%83%88%E5%88%86%E9%9B%A2%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Shows BigQuery's managed analytics platform in terms of the relationships among users, management interfaces, storage, and query execution. BigQuery is a serverless data analytics service that doesn’t require users to provision infrastructure.

Source: [BigQuery overview](https://cloud.google.com/bigquery/docs/introduction)

## 2. Resource hierarchy <!-- ddd-anchor:2-%E3%83%AA%E3%82%BD%E3%83%BC%E3%82%B9%E9%9A%8E%E5%B1%A4 -->
In addition to Google Cloud organizations, folders, and projects, BigQuery-specific datasets group tables and views. Projects can serve as boundaries for job execution, permissions, quotas, and billing.

Source: [Introduction to the resource hierarchy](https://cloud.google.com/bigquery/docs/resource-hierarchy)

## 3. Storage layer <!-- ddd-anchor:3-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E5%B1%A4 -->
BigQuery storage is a managed service that holds table data in a columnar format designed for analytics. Storage is allocated automatically, and replication across multiple zones supports durability and availability.

Source: [Overview of BigQuery storage](https://cloud.google.com/bigquery/docs/storage_overview)

## 4. Compute layer <!-- ddd-anchor:4-%E3%82%B3%E3%83%B3%E3%83%94%E3%83%A5%E3%83%BC%E3%83%88%E5%B1%A4 -->
The query engine reads the required data from storage, distributes processing across multiple workers, and aggregates the results. Because storage and compute are allocated resources independently, data volume and query demand can scale separately.

Sources: [BigQuery overview](https://cloud.google.com/bigquery/docs/introduction), [Overview of BigQuery storage](https://cloud.google.com/bigquery/docs/storage_overview)

## 5. Ingestion and querying <!-- ddd-anchor:5-%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%A8%E3%82%AF%E3%82%A8%E3%83%AA -->
Data can be ingested through batch loads from Cloud Storage, the Storage Write API, and other methods. Query jobs read the ingested tables and return the processed results. The specific ingestion method, schema, and job assignment are chosen by the user.

Source: [BigQuery overview](https://cloud.google.com/bigquery/docs/introduction)

## 6. Query execution graph <!-- ddd-anchor:6-%E3%82%AF%E3%82%A8%E3%83%AA%E5%AE%9F%E8%A1%8C%E3%82%B0%E3%83%A9%E3%83%95 -->
A query is converted into an execution graph consisting of multiple stages, and slots execute each stage's work units in parallel. Intermediate data between stages is passed through a fast distributed shuffle layer, and the execution plan is adjusted dynamically as the query progresses.

Sources: [Query plan and timeline](https://cloud.google.com/bigquery/docs/query-plan-explanation), [Overview of BigQuery analytics](https://cloud.google.com/bigquery/docs/query-overview)

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
The diagram has seven nodes (Client, Query stages, Dataset, Managed storage, Slots / stage workers, Distributed shuffle, and BI user) and depicts the flow in which a loaded table is processed through stages, slots, and shuffle.

Sources: [BigQuery overview](https://cloud.google.com/bigquery/docs/introduction), [Query plan and timeline](https://cloud.google.com/bigquery/docs/query-plan-explanation)

## 8. References <!-- ddd-anchor:8-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [BigQuery overview](https://cloud.google.com/bigquery/docs/introduction)
- [Overview of BigQuery storage](https://cloud.google.com/bigquery/docs/storage_overview)
- [Introduction to the resource hierarchy](https://cloud.google.com/bigquery/docs/resource-hierarchy)
- [Query plan and timeline](https://cloud.google.com/bigquery/docs/query-plan-explanation)
- [Overview of BigQuery analytics](https://cloud.google.com/bigquery/docs/query-overview)

## 9. Implementation example: Order analytics with BigQuery and Cloud Storage <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%A8-cloud-storage-%E3%81%AE%E5%8F%97%E6%B3%A8%E5%88%86%E6%9E%90 -->

An example that loads data from Cloud Storage into a BigQuery dataset in the same location and assigns a reservation to queries in the analytics project.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Job execution client | Submission terminal using the bq CLI | Specifies the order file URI and the output table name. |
| CSV ingestion | BigQuery load job | Ingests order files from Cloud Storage. |
| SQL planning and stage decomposition | BigQuery job and query plan | Accepts the job and creates the query stages. |
| Analyst | BigQuery Studio | Runs queries using permissions on the analytics project. |
| Namespace for analytics tables / managed columnar storage | BigQuery sales dataset and managed tables | Sets the location and holds order data in BigQuery managed storage. |
| Parallel query execution capacity / distributed shuffle | BigQuery analytics reservation and execution | Attaches a reservation assignment for query jobs to the analytics project; runtime stages and shuffle are checked in the query plan. |

Capacity reservations and analytics assignments are configured independently of input CSV storage and managed tables. Align the dataset location with the reservation assignment requirements. Shuffle is observed from the query plan.

A load job submitted by the operator with `bq load` reads the CSV from Cloud Storage and writes it to a BigQuery managed table. Analysts submit SQL from BigQuery Studio. The capacity administrator creates a reservation in the same location as the dataset and assigns the `QUERY` type to the project that runs analytics queries. In this example, the load job is not assigned a `PIPELINE` reservation and uses the default shared pool.

- [BigQuery reservation assignments](https://docs.cloud.google.com/bigquery/docs/reservations-assignments)
- [BigQuery batch loading and capacity](https://docs.cloud.google.com/bigquery/docs/batch-loading-data)

Sources: [BigQuery overview](https://cloud.google.com/bigquery/docs/introduction), [Overview of BigQuery storage](https://cloud.google.com/bigquery/docs/storage_overview), [Introduction to the resource hierarchy](https://cloud.google.com/bigquery/docs/resource-hierarchy), [Query plan and timeline](https://cloud.google.com/bigquery/docs/query-plan-explanation), [Overview of BigQuery analytics](https://cloud.google.com/bigquery/docs/query-overview), [BigQuery workload management](https://docs.cloud.google.com/bigquery/docs/reservations-intro), [Loading CSV data from Cloud Storage](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)

This example chooses to place analytics, data, and reservations in the same project. Google operates the BigQuery and Cloud Storage infrastructure; users operate the load and query APIs, datasets and tables, QUERY reservations and assignments, and IAM permissions. The query plan can be inspected, but direct access to internal workers or storage servers is not assumed. The load job uses the default shared slot pool, kept distinct from the QUERY reservation. The locations of the target data and reservation, the specific IAM configuration, and execution performance are unspecified; this is an unverified example assembled from official documentation.

## 10. Deep dives and Iceberg tables <!-- ddd-anchor:10-%E6%B7%B1%E6%8E%98%E3%82%8A%E3%81%A8-iceberg-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB -->
Even when both use a customer-owned Cloud Storage bucket, BigQuery-managed Iceberg tables, for which BigQuery controls writes, differ from Iceberg tables accessed by multiple engines through the Lakehouse runtime catalog. See the Iceberg lakehouse reference below for the supported operations and conditions.
- [Query execution and slots](reference-bigquery-dremel-slots.md)
- [Capacitor and storage optimization](reference-bigquery-storage-optimization.md)
- [Iceberg lakehouse (formerly BigLake)](reference-bigquery-lakehouse-iceberg.md)
