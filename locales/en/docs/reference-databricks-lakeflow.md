# CDC and data quality with Databricks Lakeflow <!-- ddd-anchor:databricks-lakeflow-%E3%81%AE-cdc-%E3%81%A8%E5%93%81%E8%B3%AA%E7%AE%A1%E7%90%86 -->

## 1. Overview <!-- ddd-anchor:1-%E5%85%A8%E4%BD%93%E5%83%8F -->

Ingest order data into Delta tables and maintain the current order state. Distinguish managed database connectors, file ingestion, transformation, scheduling, and monitoring.

## 2. Ingest database changes <!-- ddd-anchor:2-db-%E3%81%AE%E5%A4%89%E6%9B%B4%E3%82%92%E5%8F%96%E3%82%8A%E8%BE%BC%E3%82%80 -->

For a supported database, the Lakeflow Connect ingestion gateway reaches the source database and sends its changes to a staging volume. The ingestion pipeline applies staged changes to the destination tables. Verify initial snapshot behavior, permissions, and resynchronization requirements for the specific connector.

## 3. Ingest arriving files <!-- ddd-anchor:3-%E5%88%B0%E7%9D%80%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%92%E5%8F%96%E3%82%8A%E8%BE%BC%E3%82%80 -->

Auto Loader discovers new files and processes them incrementally. Checkpoints track file ingestion progress. File arrival order does not establish business event order.

## 4. Declarative transformations and data quality <!-- ddd-anchor:4-%E5%AE%A3%E8%A8%80%E5%9E%8B%E3%81%AE%E5%A4%89%E6%8F%9B%E3%81%A8%E5%93%81%E8%B3%AA -->

Define streaming tables and transformation dependencies with Lakeflow Spark Declarative Pipelines. When using AUTO CDC, specify a key and sequencing column. Expectations let you record violations, drop invalid records, or fail the update.

## 5. Scheduling and observability <!-- ddd-anchor:5-%E8%B5%B7%E5%8B%95%E3%81%A8%E8%A6%B3%E6%B8%AC -->

Jobs manages schedules and dependencies for pipelines and downstream tasks. Use event logs to investigate runs, progress, and quality. Define source retention and the scope of replay in the operational design.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Build current order state from the change log** — A supported connector sends database changes to staging. → The ingestion pipeline applies them to the raw layer. → Keys and business-event ordering update the current order state. → Check progress and quality in the event log.
- **Investigate new files and quality violations** — Auto Loader ingests new files incrementally. → The pipeline evaluates expectations and drops invalid rows in this example. → Apply valid rows and review the drop count to determine the scope of correction.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Lakeflow Connect database connectors](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/cdc-overview)
- [Auto Loader](https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/)
- [Operate Lakeflow pipelines](https://docs.databricks.com/aws/en/ldp/concepts/how-to-use-pipelines)
- [Apache Spark Declarative Pipelines and Lakeflow](https://docs.databricks.com/aws/en/ldp/concepts/spark-declarative-pipelines)

## 6. Example implementation: RDS PostgreSQL and Lakeflow Connect <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Brds-postgresql-%E3%81%A8-lakeflow-connect -->

Ingest changes from Amazon RDS for PostgreSQL with Lakeflow Connect. File-derived data lands in a separate input table before preparing order data.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Order database | ORDERS in Amazon RDS for PostgreSQL | Provides initial ingestion and CDC for the source table. |
| Database change ingestion gateway | Lakeflow Connect ingestion gateway | Reads database changes. |
| Temporary staging area for changes | Unity Catalog staging volume | Temporarily stores changes read by the gateway. |
| Ingestion pipeline | Lakeflow Connect ingestion pipeline | Updates destination tables from the connected source. |
| Arriving files | Arriving files in Amazon S3 | Store externally supplied backfill files. |
| Read new files incrementally | Auto Loader | Ingest new files incrementally into a separate landing table. |
| Order change landing tables | Source-specific raw Delta tables | Manage the database destination and file landing tables independently. |
| Declarative transformations, quality checks, and analytics order table | Lakeflow pipeline declarations and output table | Combine inputs and update order state using keys and ordering. |
| Job scheduler | Lakeflow Jobs | Run downstream transformation pipelines on a schedule. |
| Event log | Lakeflow pipeline event log | Investigate progress and quality violation counts. |

Separate landing tables by source so transformations can specify precedence when the same order arrives through both paths. Treat initial database ingestion and business backfills as separate paths.

Sources: [Lakeflow Connect database connectors](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/cdc-overview), [Auto Loader](https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/), [Operate Lakeflow pipelines](https://docs.databricks.com/aws/en/ldp/concepts/how-to-use-pipelines), [Apache Spark Declarative Pipelines and Lakeflow](https://docs.databricks.com/aws/en/ldp/concepts/spark-declarative-pipelines), and [Set up a PostgreSQL source for Databricks](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/postgresql-source-setup)


### AWS and Databricks deployment boundaries and prerequisites <!-- ddd-anchor:aws-%E3%81%A8-databricks-%E3%81%AE%E9%85%8D%E7%BD%AE%E3%81%A8%E5%89%8D%E6%8F%90 -->

The order database runs on Amazon RDS for PostgreSQL and arriving files go to Amazon S3. The ingestion gateway, pipeline, and downstream transformations run in Databricks. The connector supports PostgreSQL 13 and later. Enable rds.logical_replication in the RDS DB parameter group and reboot the instance. A database administrator or table owner creates the publication; the dedicated replication user creates and uses the pgoutput slot. Configure the necessary table read permissions and a network path from the gateway, and manage WAL retention by the slot and cleanup after use.

Databricks documentation lists the PostgreSQL connector as Public Preview. Verify enrollment and availability for the target workspace; preview status and limitations can change.

[Databricks PostgreSQL source setup](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/postgresql-source-setup)、[PostgreSQL connector FAQs](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/postgresql-faq)。

The vendor lists the PostgreSQL connector as enrollment-based Public Preview. The ingestion gateway runs continuously on classic compute in the customer's AWS account, and the ingestion pipeline uses Databricks-managed serverless compute. The Unity Catalog staging volume and managed table files use customer S3 managed storage in this example. Users configure the PostgreSQL publication, dedicated replication user, connection credentials, gateway, pipeline, and storage permissions; they do not operate serverless hosts. This example combines multiple sources; versions, permissions, networking, and runtime behavior were not verified. [Database connector components](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/cdc-overview), [PostgreSQL setup](https://docs.databricks.com/aws/en/ingestion/lakeflow-connect/postgresql-source-setup), [Databricks architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
