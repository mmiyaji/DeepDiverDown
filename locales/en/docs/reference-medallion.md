# Medallion architecture <!-- ddd-anchor:%E3%83%A1%E3%83%80%E3%83%AA%E3%82%AA%E3%83%B3%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Roles of the three layers <!-- ddd-anchor:1-%E4%B8%89%E5%B1%A4%E3%81%AE%E5%BD%B9%E5%89%B2 -->

Bronze, Silver, and Gold describe stages of data refinement. Order CDC is the example input. The implementation and update cadence depend on the design.

## 2. Bronze

Keep data close to its original form. After fixing transformation rules, replay data that is still retained.

## 3. Silver

Normalize currency and time representations. Apply changes using a unique order-line key and deterministic ordering within that key. Quarantine invalid rows.

## 4. Gold

Aggregate sales by date and currency. Corrections affect the relevant aggregate groups, but the actual recalculation scope depends on configuration and the execution plan.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Databricks · Medallion lakehouse architecture](https://docs.databricks.com/aws/en/lakehouse/medallion)

## 5. Implementation example: Lakeflow, Delta Lake, and Databricks SQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Blakeflowdelta-lakedatabricks-sql -->

This example incrementally ingests order-change JSON files exported by an operational system to Amazon S3 using Auto Loader. Serverless Lakeflow Spark Declarative Pipelines validate and transform the data, and a Databricks SQL warehouse reads Gold.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Order CDC | Amazon S3 change files and Auto Loader | Incrementally ingest events with a primary key, change type, and sequence. |
| Bronze: raw data | Bronze Delta streaming table | Append original order events. |
| Validation and normalization | Lakeflow Spark Declarative Pipelines | Use validation rules to route valid and quarantined rows and apply changes as needed. |
| Quarantine table | Streaming table for invalid rows | Keep rows for investigation and reprocessing. |
| Silver: order lines | Cleaned Silver Delta table | Store validated, normalized order-line state. |
| Gold: daily sales | Gold daily sales materialized view | Provide aggregates by date and currency. |
| BI | Databricks SQL warehouse and AI/BI dashboard | The SQL warehouse reads Gold and displays daily sales in the dashboard. |
| Added by the implementation | Lakeflow pipeline event log | Record validation outcomes and update status. |

Create a Unity Catalog external location for the input S3 area and authorize the relevant path with an IAM role in the storage credential. Store Bronze, quarantine, Silver, and Gold in Unity Catalog managed storage on a separate S3 path. Give the pipeline identity permission to read inputs and create and update managed tables. Give the BI identity permission to read Gold.

Quarantine splits rows whose validation result is true from all other rows, including false or unknown results. Replay original records from Bronze Delta within its retention window. For Silver AUTO CDC, configure a unique key at order-line grain, sequencing that orders changes unambiguously for each key (with tie-breakers if necessary), and a delete condition. Apply Gold corrections to the affected date and currency aggregates. Refresh mode and recalculation scope depend on pipeline configuration and the execution plan.

- [Ingest incrementally from Amazon S3 with Auto Loader](https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/onboard-data)
- [Unity Catalog managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
- [Apply changes with AUTO CDC](https://docs.databricks.com/aws/en/ldp/cdc)

[Databricks · Medallion lakehouse architecture](https://docs.databricks.com/aws/en/lakehouse/medallion)、[How to use Spark Declarative Pipelines on Lakeflow](https://docs.databricks.com/aws/en/ldp/concepts/how-to-use-pipelines)、[Lakeflow best practices: Quarantine](https://docs.databricks.com/aws/en/ldp/best-practices)、[Expectations and event log](https://docs.databricks.com/aws/en/ldp/expectations)

This example uses a serverless SQL warehouse. Serverless compute runs in a Databricks-managed compute plane, separate from S3 in the customer's AWS account. In the diagram, Bronze and the other layers are logical tables in Unity Catalog; their files live in the customer's managed storage location. The customer configures pipeline definitions, data, access, and storage credentials without operating Databricks' internal serverless nodes. This example combines official sources; the order CDC setup has not been tested. [Databricks networking architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/)
