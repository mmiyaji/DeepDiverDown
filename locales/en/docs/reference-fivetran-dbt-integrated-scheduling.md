# Fivetran: Post-load dbt transformations and integrated scheduling <!-- ddd-anchor:fivetran%E3%83%AD%E3%83%BC%E3%83%89%E5%BE%8C%E3%81%AE-dbt-%E3%81%A8%E9%80%A3%E5%8B%95%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AB -->

## 1. Ingestion and transformation inputs <!-- ddd-anchor:1-%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%A8%E5%A4%89%E6%8F%9B%E3%81%AE%E5%85%A5%E5%8A%9B -->

The ingestion connection updates the destination RAW tables. The dbt models reference those tables and run SQL transformations after the sync. This example reads order data and builds an orders mart for analytics. [Transformations for dbt](https://fivetran.com/docs/transformations/dbt)

## 2. The Git project and jobs <!-- ddd-anchor:2-git-%E3%81%AE%E3%83%97%E3%83%AD%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%81%A8%E3%82%B8%E3%83%A7%E3%83%96 -->

Store the dbt project in Git. Fivetran fetches it and runs the dbt commands configured for the job. In the GitHub.com example, register Fivetran's public key as a read-only deploy key on the target repository. The Git key lets Fivetran fetch model definitions; Snowflake authentication is configured separately on the destination. [Fivetran setup guide](https://fivetran.com/docs/transformations/dbt/setup-guide) [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)

## 3. Integrated scheduling

For Integrated scheduling, configure the relevant connections or transformations in the same destination as upstream dependencies. With one upstream connection, as shown here, Fivetran launches the dbt job after that sync succeeds. When several upstream schedules coincide, the transformation waits for the related connections due at that time. With different cadences, it can also run after only the more frequent connection has synced successfully; it does not wait for every upstream connection to sync again each time. Integrated and Custom with Smart Syncing run syncs and jobs in sequence within the same transformation pipeline, so a long transformation can delay the next sync. Do not assume that this wait applies to separate pipelines or independent schedules. For dbt jobs, deployment.yml supports only Integrated and Cron schedules; configure Custom and Custom with Smart Syncing in the Fivetran dashboard. [Transformation Scheduling](https://fivetran.com/docs/transformations/transformation-scheduling) [Transformations for dbt](https://fivetran.com/docs/transformations/dbt)

## 4. Where SQL runs <!-- ddd-anchor:4-sql-%E3%81%AE%E5%AE%9F%E8%A1%8C%E5%A0%B4%E6%89%80 -->

Fivetran runs the dbt CLI. The generated SQL runs in a Snowflake warehouse, reads the RAW tables, and creates model outputs in the configured schema. GitHub.com stores the dbt definitions. The diagram does not assign SQL execution or storage of order data to the dbt job environment. [Transformations for dbt](https://fivetran.com/docs/transformations/dbt) [Snowflake Destination Setup Guide](https://fivetran.com/docs/destinations/snowflake/setup-guide)

## 5. Implementation example: Transform RDS order data in Snowflake <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Brds-%E3%81%AE%E6%B3%A8%E6%96%87%E3%83%87%E3%83%BC%E3%82%BF%E3%82%92-snowflake-%E3%81%A7%E5%A4%89%E6%8F%9B -->

| Function | Component |
| --- | --- |
| Ingestion source | Amazon RDS for PostgreSQL orders table |
| Ingestion connection and execution order | Fivetran PostgreSQL connection and integrated scheduling |
| Project storage | Target GitHub.com repository |
| Run dbt commands | Fivetran-hosted dbt job |
| SQL execution and result storage | Snowflake warehouse, RAW tables, and orders mart |

Connect to RDS over TLS with a dedicated Fivetran user. Create a dedicated Snowflake service user that authenticates with a key pair. Grant the transformation role enough access to use the warehouse, read the input schema, and create objects in the output schema. Manage the deploy key on the target GitHub.com repository.

AWS operates the RDS infrastructure, Fivetran operates the connection-processing and dbt execution infrastructure, GitHub hosts the repository, and Snowflake operates the warehouse and storage infrastructure. The customer manages code, connection settings, data, schemas, and privileges. The diagram combines official sources into an illustrative example. The selected Regions, job and warehouse sizes, and actual behavior have not been verified.

- [PostgreSQL Connector Setup Guide](https://fivetran.com/docs/connectors/databases/postgresql/setup-guide)
- [Transformations for dbt Setup Guide](https://fivetran.com/docs/transformations/dbt/setup-guide)
- [Transformation Scheduling](https://fivetran.com/docs/transformations/transformation-scheduling)
- [Snowflake Destination Setup Guide](https://fivetran.com/docs/destinations/snowflake/setup-guide)
