# Microsoft Fabric: Warehouse and the SQL analytics endpoint <!-- ddd-anchor:microsoft-fabricwarehouse-%E3%81%A8-sql-%E5%88%86%E6%9E%90%E3%82%A8%E3%83%B3%E3%83%89%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

Based on official documentation as of November 2026.

## 1. Two types of SQL items <!-- ddd-anchor:1-%E4%BA%8C%E3%81%A4%E3%81%AE-sql-%E9%A0%85%E7%9B%AE -->

Fabric offers two types of T-SQL items. Warehouse can read and write; the SQL analytics endpoint only reads Delta table data. Both use the same SQL engine. Creating a Lakehouse, Warehouse, mirrored database, or SQL database automatically provides a SQL analytics endpoint.

[Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing)、[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 2. Connectivity <!-- ddd-anchor:2-%E6%8E%A5%E7%B6%9A -->

Clients connect over TDS and submit T-SQL. The connection is directed to Warehouse or to a SQL analytics endpoint.

[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 3. Warehouse

Warehouse supports DDL, DML, multi-table ACID transactions, views, functions, and stored procedures. Ingest data using COPY INTO, pipelines, dataflows, CTAS, or INSERT..SELECT. Data is stored in OneLake as Delta Parquet. Storage and compute are separate, and cross-database queries are supported.

[Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing)

## 4. SQL analytics endpoint and metadata synchronization <!-- ddd-anchor:4-sql-%E5%88%86%E6%9E%90%E3%82%A8%E3%83%B3%E3%83%89%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88%E3%81%A8%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E5%90%8C%E6%9C%9F -->

The SQL analytics endpoint discovers supported Delta tables under Lakehouse Tables and exposes them to T-SQL without changing table data. When Spark updates Delta, a background process synchronizes SQL definitions; users can also request a refresh. Data outside Tables is not exposed directly. External Delta tables can be surfaced by creating shortcuts under Tables. The combined limit is 150 Warehouse and SQL analytics endpoint items per workspace. Microsoft gives under one minute as typical synchronization lag, but actual lag may range from seconds to minutes; this is not a guarantee.

[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 5. Permissions and capacity <!-- ddd-anchor:5-%E6%A8%A9%E9%99%90%E3%81%A8%E5%AE%B9%E9%87%8F -->

In delegated identity mode, the SQL analytics endpoint controls OneLake data access through SQL permissions inside the endpoint. In user identity mode, OneLake roles and policies for the signed-in user govern data access; SQL permissions are also available for non-data objects such as views. Endpoint-only SQL permissions do not carry over to Spark. Check OneLake security and workspace privileges for other access paths. Compute consumes capacity units (CUs).

[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)、[Fabric licenses and capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses)

## 6. Example implementation: T-SQL access to Warehouse and Lakehouse <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-warehouse-%E3%81%A8-lakehouse-%E3%82%92-t-sql-%E3%81%A7%E4%BD%BF%E3%81%86 -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Client | SSMS and applications | TDS connection |
| Route connections | Fabric SQL endpoint | To Warehouse or the SQL analytics endpoint |
| Read/write SQL | Fabric Warehouse | T-SQL schema and data |
| Read-only SQL | Lakehouse SQL analytics endpoint | Views and permissions |
| SQL engine | Fabric SQL engine | Shared |
| Delta storage | OneLake | Delta Parquet |
| Compute unit | Fabric capacity | CU |

This representative example combines official documentation and has not been tested as a deployment. Users manage workspaces, capacity, schemas, views, permissions, and data. Microsoft operates the SQL engine and metadata synchronization internals, which users cannot operate directly.
