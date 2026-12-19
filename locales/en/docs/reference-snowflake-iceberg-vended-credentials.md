# Snowflake: Temporary credentials for Iceberg catalogs <!-- ddd-anchor:snowflakeiceberg-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%AE%E4%B8%80%E6%99%82%E8%AA%8D%E8%A8%BC%E6%83%85%E5%A0%B1 -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Trace how Snowflake uses short-lived credentials from an external Iceberg catalog to access storage. This model combines official documentation for illustration; it is not a deployment diagram or a customer case study.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **Run SQL**: A user queries an Iceberg table from an external catalog.
- **External catalog**: The Iceberg REST catalog provides table metadata and scoped short-lived credentials.
- **Query execution**: Resolve the table through the catalog and fetch data.
- **Per-table internal volume**: A table-scoped internal volume that uses catalog-issued credentials and is associated with the table lifecycle.
- **Short-lived credentials**: Obtain temporary storage credentials with the necessary scope and refresh them as they expire.
- **Table metadata**: Follow Iceberg metadata and manifests to identify the data files.
- **Data files**: Use the credentials to access Iceberg data files.

## 3. Processing flow <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. Look up table information in the external catalog for the SQL query.
2. Obtain short-lived credentials for the table and refresh them as needed.
3. Follow Iceberg metadata to read the relevant data.

A Snowflake engineering article describes tying credential management to a hidden volume for each table and acquiring or refreshing short-lived credentials as needed. Catalog authentication is separate from the storage credentials the catalog issues. Credential expiry must be accounted for during long-running queries.

## 4. Considerations <!-- ddd-anchor:4-%E7%95%99%E6%84%8F%E7%82%B9 -->

When the external catalog supports credential vending and the Snowflake catalog integration is configured to use it, users do not need to create an EXTERNAL VOLUME for access to table data and metadata. The per-table hidden volume described in the engineering article is an implementation detail, not a user-managed EXTERNAL VOLUME. Refresh behavior, expiration, and catalog and storage support depend on configuration and version.

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

The documentation does not establish where the external catalog runs. The diagram assumes customer-operated infrastructure; a deployment using Polaris or another implementation has not been verified.

Conceptual example: Snowflake reads Iceberg tables in customer S3 through an external Iceberg REST catalog. Configure temporary credential issuance and access rights on the catalog side and create a compatible Snowflake catalog integration.

| Function | Component |
| --- | --- |
| Execute SQL | User SQL |
| External catalog | External Iceberg REST catalog |
| Query execution | Snowflake query engine |
| Per-table internal volume | Snowflake internal volume |
| Short-lived credentials | vended credentials |
| Table metadata | Iceberg metadata in S3 |
| Data file | Iceberg data in S3 |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Snowflake Iceberg credential management](https://www.snowflake.com/en/blog/engineering/iceberg-catalog-credentials/)
- [Catalog integration and storage authentication](https://docs.snowflake.com/en/user-guide/tables-iceberg-configure-catalog-integration-rest)
