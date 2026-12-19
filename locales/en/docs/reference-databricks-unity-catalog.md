# Databricks Unity Catalog permissions, storage, and lineage <!-- ddd-anchor:databricks-unity-catalog-%E3%81%AE%E6%A8%A9%E9%99%90%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

The metastore manages catalogs. Catalogs contain schemas, and schemas contain assets such as tables. Names usually resolve as catalog.schema.table. This example uses prod.sales.orders for the production orders table.

## 2. Permissions and execution environment <!-- ddd-anchor:2-%E6%A8%A9%E9%99%90%E3%81%A8%E5%AE%9F%E8%A1%8C%E5%A0%B4%E6%89%80 -->

Restrict the production orders catalog to the production workspace. Grant USE CATALOG, USE SCHEMA, and SELECT to the applicable roles as needed, and check workspace binding restrictions too. For row filters, column masks, and tag-driven policies, verify their scope and compute requirements before designing policies.

## 3. Responsibility for files <!-- ddd-anchor:3-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E7%AE%A1%E7%90%86%E8%B2%AC%E4%BB%BB -->

For managed tables, Unity Catalog manages the location and lifecycle of the underlying files. For external tables, an external location maps the path to a storage credential. DROP leaves external files in place. Deletion of managed table files follows a lifecycle that includes a recovery period.

## Connect from external engines <!-- ddd-anchor:%E5%A4%96%E9%83%A8%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%8B%E3%82%89%E3%81%AE%E6%8E%A5%E7%B6%9A -->

Supported external engines can access Iceberg tables through Unity Catalog’s Iceberg REST Catalog. Capabilities and required privileges vary by client, table format, and operation. Unity Catalog issues temporary credentials for direct storage access only when the vending requirements are met. Cross-engine ABAC reads, which apply row filters or column masks on the server, use a separate path. See the databricks-unity-vended-credentials diagram for details.

## 4. Lineage and visibility <!-- ddd-anchor:4-%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8%E3%81%A8%E5%8F%AF%E8%A6%96%E6%80%A7 -->

Supported execution paths capture lineage and can show relationships among tables, columns, queries, notebooks, and dashboards. Subject to access permissions and capture scope, use this lineage to see where the amount column is used before renaming it.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Query orders from the production workspace**: Resolve the production catalog in an authorized workspace. → Return results with the applicable controls applied to a user with the required privileges. → Use a captured query to check downstream dependencies of the amount column.
- **Compare what managed and external table drops remove**: Register a reference to existing files through an external location. → Dropping a managed table puts its files through the lifecycle and recovery period. → After an external table is dropped, deletion of the underlying files remains externally managed.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Unity Catalog access control](https://docs.databricks.com/aws/en/data-governance/unity-catalog/access-control)
- [Workspace bindings](https://docs.databricks.com/aws/en/data-governance/unity-catalog/access-control/workspace-catalog-binding)
- [Guidance on managed and external tables](https://docs.databricks.com/aws/en/data-governance/unity-catalog/best-practices)
- [Object storage lifecycle](https://docs.databricks.com/aws/en/data-governance/unity-catalog/object-storage-lifecycle)
- [Unity Catalog lineage](https://docs.databricks.com/aws/en/data-governance/unity-catalog/data-lineage)

## 5. Implementation example: Production governance with Unity Catalog and AWS S3 <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-unity-catalog-%E3%81%A8-aws-s3-%E3%81%AE%E6%9C%AC%E7%95%AA%E7%AE%A1%E7%90%86 -->

Binds the production catalog to the production workspace and separates storage responsibilities for managed tables and external landing tables.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Analytics workspace | Databricks production workspace | Restrict which workspaces can use the production catalog. |
| Governance metastore, production catalog, and business schema | Unity Catalog metastore and prod.sales | Manage catalogs, schemas, and privileges. |
| Orders table in managed storage | prod.sales.orders managed Delta table | The service manages the data lifecycle. |
| Orders table registered over external files | prod.sales.orders_landing external table | Register files at an external location as a table. |
| Storage paths and credentials | Unity Catalog external location and storage credential | Associate the permitted S3 path with the credential identity. |
| Cloud storage | Amazon S3 landing and managed storage areas | Use separate storage locations for external files and managed tables. |
| Read queries / BI | SQL warehouse for analysts | Query authorized tables and see masked column output. |
| Column lineage | Unity Catalog lineage and system.access history | Inspect table and column dependencies recorded by supported operations. |

Check both workspace bindings and object privileges. Use separate S3 prefixes for the external landing area and managed storage, and set the storage credential’s IAM role access by purpose. Give processes that update external files access to the landing area, not direct access to managed storage. Grant analysts access to the SQL warehouse and privileges on approved catalogs, schemas, and tables.

Sources: [Unity Catalog access control](https://docs.databricks.com/aws/en/data-governance/unity-catalog/access-control), [workspace bindings](https://docs.databricks.com/aws/en/data-governance/unity-catalog/access-control/workspace-catalog-binding), [guidance on managed and external tables](https://docs.databricks.com/aws/en/data-governance/unity-catalog/best-practices), [object storage lifecycle](https://docs.databricks.com/aws/en/data-governance/unity-catalog/object-storage-lifecycle), [Unity Catalog lineage](https://docs.databricks.com/aws/en/data-governance/unity-catalog/data-lineage), [S3 external locations in Databricks](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/s3), and [Databricks lineage system tables](https://docs.databricks.com/aws/en/admin/system-tables/lineage).

In this example, the SQL warehouse runs in the serverless compute plane managed by Databricks. Users configure workspace bindings, tables, external locations, credentials, masking, and privileges but do not directly operate internal serverless nodes. Managed and external tables are logical objects; the actual files are in separate S3 areas in the customer’s AWS account. AWS operates the S3 infrastructure, and the user manages access and the lifecycle of external files. This example combines official documentation; the configuration has not been tested. [Databricks architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage).

- [External data access](https://docs.databricks.com/aws/en/external-access)
- [Databricks cross-engine ABAC](https://docs.databricks.com/aws/en/external-access/cross-engine-abac)
