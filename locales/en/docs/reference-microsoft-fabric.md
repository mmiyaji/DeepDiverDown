# Microsoft Fabric Architecture <!-- ddd-anchor:microsoft-fabric-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

Based on official documentation as of November 2026.

## 1. Where Fabric fits <!-- ddd-anchor:1-%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91 -->

Fabric combines ingestion, Spark, SQL warehousing, real-time analytics, and Power BI in one SaaS analytics platform. Each tenant has one OneLake, and compute resources are shared through Fabric capacity measured in Capacity Units. This diagram shows the lakehouse and warehouse paths converging in OneLake and Power BI. The Migration Assistant for Fabric Data Warehouse supports migrations from Azure Synapse Analytics. The documents reviewed did not establish an end-of-service date for Synapse.

[Microsoft Fabric](https://learn.microsoft.com/en-us/fabric/fundamentals/microsoft-fabric-overview)、[Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing)

## 2. OneLake and ingestion <!-- ddd-anchor:2-onelake-%E3%81%A8%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF -->

OneLake is one logical data lake per tenant. Native lakehouse and warehouse table data is stored in Delta Parquet. The lakehouse Files area can also hold non-Delta files such as CSV. Ingestion pipelines copy external data to the lakehouse Files area or a warehouse. See OneLake and shortcuts for how OneLake can expose source data without bulk-copying it.

[OneLake](https://learn.microsoft.com/en-us/fabric/onelake/onelake-overview)

## 3. Lakehouse and Spark <!-- ddd-anchor:3-lakehouse-%E3%81%A8-spark -->

A lakehouse has a Files area for raw data and a Tables area for Delta tables. A Spark notebook prepares the data in Files and writes it to Tables. Spark updates lakehouse tables; the lakehouse SQL analytics endpoint does not support updates to the underlying tables through T-SQL.

[Fabric Lakehouse](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-overview)

## 4. Warehouse and the SQL analytics endpoint <!-- ddd-anchor:4-warehouse-%E3%81%A8-sql-%E5%88%86%E6%9E%90%E3%82%A8%E3%83%B3%E3%83%89%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

Warehouse supports T-SQL writes and multi-table transactions. The SQL analytics endpoint automatically provisioned for a lakehouse is read-only for the underlying Delta tables: T-SQL DML cannot insert, update, or delete their rows. It can still create SQL objects such as views, functions, and stored procedures. Both use the same SQL engine. See Warehouse and the SQL analytics endpoint for the differences and synchronization.

[Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing)、[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 5. Semantic models and Power BI <!-- ddd-anchor:5-%E3%82%BB%E3%83%9E%E3%83%B3%E3%83%86%E3%82%A3%E3%83%83%E3%82%AF%E3%83%A2%E3%83%87%E3%83%AB%E3%81%A8-power-bi -->

A Power BI semantic model defines measures and relationships. With Direct Lake, it loads the required columns from Delta tables in OneLake to answer queries. See the Direct Lake and Power BI diagram for details.

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 6. Discovery, capacity, and workspaces <!-- ddd-anchor:6-%E7%99%BA%E8%A6%8B%E5%AE%B9%E9%87%8F%E3%83%AF%E3%83%BC%E3%82%AF%E3%82%B9%E3%83%9A%E3%83%BC%E3%82%B9 -->

Find assets with OneLake catalog; see the [OneLake catalog diagram](reference-fabric-onelake-catalog.md) for details. A workspace contains items and is assigned to a capacity. F SKUs are purchased through Azure, which bills by the second. At F64 or above, users with the Viewer role can view Power BI content using a free Fabric license. Below F64, they need a license such as Power BI Pro.

[OneLake catalog](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview)、[Fabric licenses and capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses)

## 7. Implementation example: A Microsoft Fabric lakehouse for order data <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B-microsoft-fabric-%E3%81%AE%E6%B3%A8%E6%96%87%E3%83%AC%E3%82%A4%E3%82%AF%E3%83%8F%E3%82%A6%E3%82%B9 -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Order data | Azure Blob Storage | Order CSV file |
| Ingestion pipeline | Data Factory Copy activity | Copy to Files and load into the warehouse |
| Lakehouse・Spark | Lakehouse and Fabric Spark notebook | Raw data in Files, Delta tables in Tables |
| Warehouse | Fabric Warehouse | Tables updated with T-SQL |
| OneLake | OneLake | Delta Parquet |
| SQL query interface | SQL analytics endpoint | Read Delta table data through T-SQL |
| Semantic model and report | Power BI | Direct Lake model and report |
| Find assets | OneLake catalog | Search and certification |
| Compute unit | Fabric capacity (F SKU) | Assign the workspace to a capacity |

This representative setup combines official sources; it is not a tested deployment or customer case study. Microsoft operates Fabric and OneLake infrastructure. Users manage capacity, workspaces, connections, data, models, and permissions. They do not directly operate the internal Spark or SQL hosts. Verify Blob connection options, capacity size, and Direct Lake constraints in your environment. AWS management boundaries do not apply to Azure and Fabric.

Sources: [Microsoft Fabric](https://learn.microsoft.com/en-us/fabric/fundamentals/microsoft-fabric-overview), [OneLake](https://learn.microsoft.com/en-us/fabric/onelake/onelake-overview), [Fabric Lakehouse](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-overview), [SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint), [Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing), [Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview), [Fabric licenses and capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses), [OneLake catalog](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview), and [Copy activity](https://learn.microsoft.com/en-us/fabric/data-factory/copy-data-activity).

- [OneLake data plane](https://learn.microsoft.com/en-us/fabric/workload-development-kit/fabric-data-plane)
- [Lakehouse SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)
