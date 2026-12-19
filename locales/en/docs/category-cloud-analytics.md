# Comparing cloud analytics platforms <!-- ddd-anchor:%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E5%88%86%E6%9E%90%E5%9F%BA%E7%9B%A4%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Snowflake | Databricks | BigQuery | Amazon Redshift | Microsoft Fabric |
| --- | --- | --- | --- | --- | --- |
| Features | **Separates compute from storage** and uses workload-specific warehouses to isolate concurrent work | An integrated platform built around **Delta and the lakehouse**, with Photon to accelerate SQL | A **serverless data warehouse that executes with slots**, also supporting Iceberg lakehouses | A data warehouse with **cluster and serverless options on AWS**, with S3 and zero-ETL integrations. | A SaaS platform with Lakehouse and Warehouse over **a single OneLake** |
| Execution and billing units | Virtual warehouse credits based on size and time in seconds | Compute for SQL warehouses and jobs | Jobs and slots (on-demand bills by data processed; the capacity model allocates compute through reservations) | Provisioned clusters (nodes) or Serverless RPUs | Capacity (CUs on an F SKU) and workspaces |
| Where data lives | Columnar **micro-partitions**; Iceberg data can also use external volumes | **Delta** (Parquet and logs) in customer cloud storage, governed by Unity Catalog | **Managed storage** in Capacitor. For BigQuery-managed Iceberg tables, files are kept in the customer's Cloud Storage. This is distinct from external-catalog Iceberg integration. | Redshift Managed Storage and S3 external tables (Parquet or Iceberg) | **OneLake** (Delta Parquet); shortcuts expose S3 and ADLS in the same namespace |
| Best uses | SQL BI and data warehousing, cross-account sharing, and recovery with Time Travel | ETL, streaming, SQL, and ML on the same tables | Large-scale SQL analytics with independently managed storage and compute | Join- and aggregation-heavy BI and ingestion from operational databases | Power BI Direct Lake and a mix of Spark and T-SQL |
| Caveats | Result reuse, Optima, and related features have **different eligibility criteria** | Features such as automatic Liquid Clustering have **requirements for target tables, runtime, and costs** | **Slot contention**; features and availability differ between managed Iceberg and external-catalog integration. | **Distribution key design** affects joins. On November 17, 2025, AWS announced CREATE, SHOW, DROP, and INSERT support for Iceberg tables in the AWS Glue Data Catalog. Check supported operations, configurations, and Regions. | The Lakehouse SQL endpoint is **read-only**. Power BI viewing depends on capacity, user licensing, and workspace permissions. F64 or higher can allow free users who meet conditions such as the Viewer role. |

Figures and availability stages (GA or Preview) are based on official documentation as of November 2026. Performance figures are self-reported by the project or provider. Each diagram lists points that could not be verified.

The following services are described for context only and are not diagrammed. Consult vendor documentation for product names and availability.

- **Azure Synapse**: Microsoft provides guidance for migrating to Fabric. The end-of-service date for dedicated SQL pools has not been verified.
- **Amazon Athena**: Serverless SQL for querying data in S3. See the batch and SQL engines comparison.
- **Dremio and Starburst**: Query platforms for Iceberg; Starburst offers a commercial distribution of Trino. These are not diagrammed because they overlap with the Trino diagram.
- **MotherDuck**: A cloud service that extends DuckDB.
- **Oracle and Teradata**: Established data warehouse vendors. Some details could not be confirmed from official sources, so there are no diagrams here.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Isolate concurrent work in workload-specific warehouses and share data across accounts → **Snowflake**
- Use the same Delta tables for ETL, streaming, and machine learning → **Databricks**
- Run large-scale serverless SQL with on-demand or capacity-based billing → **BigQuery**
- Combine AWS services with external tables in S3 → **Amazon Redshift**
- Center analytics on Power BI and bring data together in OneLake → **Microsoft Fabric**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Snowflake Documentation](https://docs.snowflake.com/)
- [Databricks Documentation](https://docs.databricks.com/)
- [BigQuery Documentation](https://cloud.google.com/bigquery/docs)
- [Amazon Redshift Documentation](https://docs.aws.amazon.com/redshift/)
- [Microsoft Fabric Documentation](https://learn.microsoft.com/fabric/)
