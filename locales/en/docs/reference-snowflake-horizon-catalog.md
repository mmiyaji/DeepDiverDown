# Classification, protection, and audit in Snowflake Horizon Catalog <!-- ddd-anchor:snowflake-horizon-catalog-%E3%81%AE%E5%88%86%E9%A1%9E%E4%BF%9D%E8%AD%B7%E7%9B%A3%E6%9F%BB -->

## 1. Purpose and scope <!-- ddd-anchor:1-%E7%94%A8%E9%80%94%E3%81%A8%E5%A2%83%E7%95%8C -->

Horizon Catalog brings together asset discovery, classification, governance, and tracking. This model concerns an orders table in Snowflake; it does not assume that policies propagate uniformly to external engines.

## 2. Classification and tags <!-- ddd-anchor:2-%E5%88%86%E9%A1%9E%E3%81%A8%E3%82%BF%E3%82%B0 -->

The example classifies customer_email in the orders table. An administrator reviews the classification results and determines which tags to assign and which masking policy to associate with the tag for the column’s data type. Classification alone does not automatically hide values.

## 3. Query-time protection <!-- ddd-anchor:3-%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B%E6%99%82%E3%81%AE%E4%BF%9D%E8%AD%B7 -->

Only roles with the required privileges can access the object. The masking policy then determines the values returned for the column. A separate row access policy controls which rows the query can see.

## 4. Audit and lineage <!-- ddd-anchor:4-%E7%9B%A3%E6%9F%BB%E3%81%A8%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8 -->

Use ACCESS_HISTORY to inspect directly and indirectly accessed objects and columns. What is recorded and who can see it depend on privileges, edition, and the processing path. To assess impact, compare the downstream objects with recorded accesses.

## 5. Reading from external engines (Iceberg REST) <!-- ddd-anchor:5-%E5%A4%96%E9%83%A8%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%8B%E3%82%89%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8Aiceberg-rest -->

External engines can read and write supported Snowflake-managed Iceberg tables through the Horizon Iceberg REST Catalog API (`https://<account_identifier>.snowflakecomputing.com/polaris/api/catalog`). Horizon Catalog incorporates Apache Polaris for compatibility. For direct access to tables without row access or masking policies, as illustrated here, the `X-Iceberg-Access-Delegation: vended-credentials` header requests per-table temporary storage credentials for eligible clients. Policy-protected tables use a separate path. Official documentation lists External OAuth, key-pair authentication (JWT), programmatic access tokens, and workload identity federation. Reads require `SELECT` on the table and `USAGE` on the database and schema. Writes require DML privileges, and the table owner role retains `USAGE` on the external volume.

The official documentation lists reads and writes for Snowflake-managed Iceberg v2 and v3 as generally available. External engines cannot use CTAS, equality deletes, Iceberg tags or branches, snapshot rollback, v2-to-v3 upgrades, or writes to dynamic or shared tables. Converted tables do not support vended credentials. Non-AWS S3-compatible storage is outside the generally available scope. The guide lists 0.5 Cloud Services credits per million Horizon Iceberg REST Catalog API requests. This is the published rate, not a measured bill for the example. For reads of tables with row access or column masking policies, the separate Scan Plan API lets Snowflake evaluate policies on the catalog side and supply a scan plan limited to authorized data to compatible external engines. This is an open preview for Enterprise Edition and higher, not the direct-access route in the diagram or blanket policy propagation to external engines.

An October 2026 Snowflake engineering article describes a private preview for exposing managed Iceberg tables on S3-compatible storage to external engines. It describes resolving an internal storage identifier to a path in `s3://` format and notes that older metadata may require a one-time refresh. The current documentation lists non-AWS S3-compatible storage as unsupported, whereas the article describes a private preview for MinIO, Ceph, Cloudflare R2, and on-premises clusters. The article described access through a request to Sales, not general availability. GA timing, limitations, and policy propagation were not verified. Do not confuse S3-compatible storage with AWS S3 itself.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Classify, protect, audit, and read from an external engine** — Review the column's classification results. → Associate a policy with the tag used to protect the column. → Depending on the policy, return masked values even to analysts who have SELECT. → Check downstream views and reconcile actual users against access history. → The external engine checks its access through the REST catalog and reads metadata and data using temporary credentials.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Snowflake Horizon Catalog](https://docs.snowflake.com/en/user-guide/snowflake-horizon)
- [Data governance](https://docs.snowflake.com/en/guides-overview-govern)
- [Tag-based masking](https://docs.snowflake.com/en/user-guide/tag-based-masking-policies)
- [Access History](https://docs.snowflake.com/en/user-guide/access-history)
- [Horizon Catalog Iceberg REST and external engines](https://docs.snowflake.com/en/user-guide/tables-iceberg-access-using-external-query-engine-snowflake-horizon)
- [S3-compatible storage and Horizon Catalog](https://www.snowflake.com/en/blog/engineering/s3-compatible-storage-iceberg-horizon-catalog/)

## 6. Implementation example: Snowflake column classification, tag-based masking, and external reads <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-snowflake-%E3%81%A7%E3%81%AE%E5%88%97%E5%88%86%E9%A1%9E%E3%81%A8%E3%82%BF%E3%82%B0%E3%83%9E%E3%82%B9%E3%82%AF%E3%81%A8%E5%A4%96%E9%83%A8%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

Apply a classification tag and masking policy to the order email column and separate the analytics and audit privileges in this example.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Data administrator | Classification configuration role | Manages classification profiles and results. |
| Sensitive data classification | Sensitive Data Classification | Reviews classification results for potentially sensitive data. |
| Column classification labels and a policy that protects column values | Classification tags and masking policy | Associates a masking policy for string values with the tag. |
| Analyst role | SALES_READER role | Allows use of the analytics warehouse and access to the published view. |
| Order email column | ORDERS.CUSTOMER_EMAIL | Applies a classification tag to the email column. |
| Order analytics view | SALES.ORDERS_ANALYSIS | Exposes the columns required for order analytics. |
| External engine, Iceberg REST Catalog API, and managed Iceberg table | An external engine such as Spark, the Horizon Iceberg REST Catalog API, and ORDERS_ICE | This diagram reads an Iceberg table without protection policies directly using temporary credentials. The Scan Plan API for policy-protected tables is a separate route. |
| Column access audit history | ACCOUNT_USAGE.ACCESS_HISTORY | View using an audit account role granted `SNOWFLAKE.GOVERNANCE_VIEWER`. |

The example assumes Snowflake Enterprise Edition or higher. Match the policy attached to the tag to the column's data type. Provide warehouses for analytics and audit queries, and grant each role privileges on the data it needs and usage of the appropriate warehouse.

- [Account Usage database roles](https://docs.snowflake.com/en/sql-reference/account-usage)

Sources: [Snowflake Horizon Catalog](https://docs.snowflake.com/en/user-guide/snowflake-horizon), [Data governance](https://docs.snowflake.com/en/guides-overview-govern), [Tag-based masking](https://docs.snowflake.com/en/user-guide/tag-based-masking-policies), [Access History](https://docs.snowflake.com/en/user-guide/access-history), and [Snowflake access control](https://docs.snowflake.com/en/user-guide/security-access-control-overview).

Snowflake operates the compute, storage, and catalog infrastructure. Users configure classification, tags, masking policies, warehouses, and audit privileges using appropriately privileged roles and verify the results in SQL or the UI. Roles represent grants within an account, not individual users. Users do not operate the internal infrastructure. This example combines official sources; its configuration and grants have not been tested. [Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)
