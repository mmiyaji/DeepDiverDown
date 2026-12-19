# Fivetran basic architecture <!-- ddd-anchor:fivetran-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Source・Connection・Destination
In Fivetran, connect a source, choose a destination, and save a connection to create a data pipeline. In the diagram, the connector reads an orders table from an operational database and loads it into a cloud data warehouse.

Source: [Get Started with Fivetran](https://fivetran.com/docs/getting-started/quickstart)

## 2. Initial sync
The first historical sync is called the initial sync. It extracts and processes data from the selected tables and loads it into the destination. It starts after Save & Test for the source and destination.

Sources: [Get Started with Fivetran](https://fivetran.com/docs/getting-started/quickstart), [Sync Overview](https://fivetran.com/docs/core-concepts/syncoverview)

## 3. Incremental sync and cursors <!-- ddd-anchor:3-incremental-sync-%E3%81%A8-cursor -->
After the initial sync succeeds, Fivetran periodically extracts, processes, and loads added or changed data in incremental syncs. A cursor records sync progress. Fivetran may reimport tables that do not support incremental extraction.

Sources: [Sync Overview](https://fivetran.com/docs/core-concepts/syncoverview), [Glossary](https://fivetran.com/docs/getting-started/glossary)

## 4. Loading into the destination <!-- ddd-anchor:4-destination-%E3%81%B8%E3%81%AE%E3%83%AD%E3%83%BC%E3%83%89 -->
The connector loads processed data into the destination. A destination can be a cloud data warehouse, database, online data platform, or another supported system.

Sources: [Get Started with Fivetran](https://fivetran.com/docs/getting-started/quickstart), [Supported Destinations](https://fivetran.com/docs/destinations)

## 5. Transformations and failure handling <!-- ddd-anchor:5-%E5%A4%89%E6%8F%9B%E3%81%A8%E5%A4%B1%E6%95%97%E6%99%82%E3%81%AE%E6%89%B1%E3%81%84 -->
Transformations can run in the destination after loading. If a sync fails, check the connection status, sync history, and how much data has already reached the destination before recovering. The initial sync can start loading in stages while extraction continues, so do not assume a failed sync left the destination unchanged. Distinguish a re-sync for repairing consistency from normal incremental syncs.

Sources: [Get Started with Fivetran](https://fivetran.com/docs/getting-started/quickstart), [FAQ](https://fivetran.com/docs/getting-started/faq), [Glossary](https://fivetran.com/docs/getting-started/glossary)

## 6. Implementation example: From RDS for PostgreSQL to Snowflake <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Brds-for-postgresql-%E3%81%8B%E3%82%89-snowflake-%E3%81%B8 -->

Fivetran SaaS syncs an orders table from Amazon RDS for PostgreSQL to Snowflake. The initial sync reads existing rows. Incremental syncs use a publication and a logical replication slot with `pgoutput`. After the sync, a dbt project in GitHub.com builds an orders mart in Snowflake.

| Function | Component |
| --- | --- |
| Operational database and source of changes | Order tables and WAL in Amazon RDS for PostgreSQL |
| Ingestion connection, initial and incremental syncs, and progress | Fivetran SaaS PostgreSQL connection |
| Synced data | Snowflake RAW tables |
| dbt model definitions | GitHub.com repository |
| Start the dbt job and run its commands | Fivetran-hosted dbt job |
| SQL execution and transformation results | Snowflake warehouse and orders mart |

RDS and its logical replication configuration are in the customer's AWS account. The customer enables `rds.logical_replication` and configures the sync user, read privileges on the selected tables, `rds_replication`, the publication, and the slot. This example connects directly to RDS. Enable TLS and allow connections from Fivetran's source addresses. Monitor WAL retained by the slot if syncs stop for an extended period. [PostgreSQL Connector Setup Guide](https://fivetran.com/docs/connectors/databases/postgresql/setup-guide) [Logical replication on Amazon RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)

The connection and dbt jobs run on Fivetran SaaS. The Snowflake account contains the RAW tables, warehouse, orders mart, and dedicated connection user and role. Configure the public key in Snowflake and the corresponding private key in Fivetran. The customer manages privileges for loading and transformation and configures the warehouse. [Snowflake Destination Setup Guide](https://fivetran.com/docs/destinations/snowflake/setup-guide) [Transformations for dbt](https://fivetran.com/docs/transformations/dbt)

The dbt project lives in the target GitHub.com repository. Fivetran fetches it over SSH with a read-only deploy key. The customer manages repository access and code; GitHub operates the service infrastructure. The example includes no path that sends order data to GitHub. [Transformations for dbt Setup Guide](https://fivetran.com/docs/transformations/dbt/setup-guide) [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)

AWS, Fivetran, and Snowflake each operate their own service infrastructure. The internal Fivetran and Snowflake hosts, selected Regions, and actual behavior have not been verified. The example combines official documentation.

The official Fivetran and GitHub service icons were not verified, so the diagram uses generic symbols.
