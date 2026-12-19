# Fivetran: Initial Sync and PostgreSQL WAL <!-- ddd-anchor:fivetran%E5%88%9D%E5%9B%9E%E5%90%8C%E6%9C%9F%E3%81%A8-postgresql-%E3%81%AE-wal -->

## 1. Initial Sync <!-- ddd-anchor:1-%E5%88%9D%E5%9B%9E%E5%90%8C%E6%9C%9F -->

After the connection is configured and tested, the history of the selected tables is ingested. Because loading into the Destination can proceed in parallel with extraction, check what has been applied to the destination when a failure occurs. This example uses an orders table that has a primary key. [Sync Overview](https://fivetran.com/docs/core-concepts/syncoverview)

## 2. Incremental Sync from the WAL <!-- ddd-anchor:2-wal-%E3%81%8B%E3%82%89%E3%81%AE%E5%A2%97%E5%88%86%E5%90%8C%E6%9C%9F -->

PostgreSQL logical replication decodes the WAL, and Fivetran reads the resulting changes through `pgoutput`. The publication determines the scope of tables and operations published. The logical replication slot lets the source retain WAL needed for changes that have not been consumed. If an RDS slot stops advancing while changes continue, the retained WAL can grow and consume free storage. Current documentation lists Logical Replication and Query-Based as the incremental methods; Query-Based replaced the legacy XMIN and Teleport Sync methods. This example uses Logical Replication. [PostgreSQL Connector](https://fivetran.com/docs/connectors/databases/postgresql) [Logical replication on Amazon RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)

## 3. Next Sync and Deletes <!-- ddd-anchor:3-%E6%AC%A1%E3%81%AE%E5%90%8C%E6%9C%9F%E3%81%A8%E5%89%8A%E9%99%A4 -->

Fivetran's cursor is a logical progress marker used to decide where the next sync begins. The glossary relates the PostgreSQL cursor to a WAL entry, but does not specify a physical LSN or its exact correspondence to a logical slot position. The PostgreSQL logical slot handles WAL retention. When using Logical Replication on a table with a primary key, as in this example, include every primary-key column in the publication and grant the Fivetran user read access to every such column. Inserts and updates are applied to the destination by primary key. In soft delete mode, captured deletes are indicated by `_fivetran_deleted = TRUE`. History mode and Query-Based delete capture do not follow the behavior illustrated here. [Fivetran Glossary](https://fivetran.com/docs/getting-started/glossary#cursor) [PostgreSQL Connector](https://fivetran.com/docs/connectors/databases/postgresql)

## 4. What to Check on Failure <!-- ddd-anchor:4-%E5%A4%B1%E6%95%97%E6%99%82%E3%81%AB%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E7%AE%87%E6%89%80 -->

On the Fivetran side, examine the sync history and errors. On the RDS side, check the slots and the amount of retained WAL; on the Snowflake side, check the rows already applied in the destination. Incremental sync and resync are separate operations. Adding a PostgreSQL column with a default does not reach incremental sync if the change does not appear as a row change in logical replication. If the default must also be reflected in existing destination rows, follow the documented remedy and run a full table resync. Where the cursor is stored, commit ordering, retry boundaries, and production monitoring thresholds have not been verified. [PostgreSQL Connector](https://fivetran.com/docs/connectors/databases/postgresql) [Logical replication on Amazon RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)

## 5. Implementation Example: Applying RDS Changes to Snowflake <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Brds-%E3%81%AE%E5%A4%89%E6%9B%B4%E3%82%92-snowflake-%E3%81%AB%E5%8F%8D%E6%98%A0 -->

| Function | Component |
| --- | --- |
| Initial history | Amazon RDS for PostgreSQL orders table |
| Change publication and retention | PostgreSQL publication, WAL, and `pgoutput` logical replication slot |
| Initial and incremental sync, and progress | Fivetran SaaS PostgreSQL connection |
| Load | Snowflake Warehouse and dedicated service user |
| Synced rows | Snowflake destination tables |

The user enables `rds.logical_replication` in the parameter group of the RDS primary instance and grants the Fivetran user read access to the tables and `rds_replication`. This example chooses a direct connection and configures RDS TLS and the allowed source range. In Snowflake, the user configures the dedicated service user's public key, role, Warehouse, and permissions on the write destination. The corresponding private key is registered in the Fivetran configuration.

AWS operates the RDS infrastructure, Fivetran operates the sync processing, and Snowflake operates the service infrastructure for the Warehouse and storage. The user manages the connection configuration, sync targets, permissions, and data. The diagram is an example assembled from official documentation. The selected region and actual behavior have not been verified.

- [PostgreSQL Connector Setup Guide](https://fivetran.com/docs/connectors/databases/postgresql/setup-guide)
- [Logical replication on Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)
- [Snowflake Destination Setup Guide](https://fivetran.com/docs/destinations/snowflake/setup-guide)
