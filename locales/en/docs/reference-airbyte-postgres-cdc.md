# Airbyte: PostgreSQL initial snapshot and CDC <!-- ddd-anchor:airbytepostgresql-%E3%81%AE%E5%88%9D%E5%9B%9E%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%A8-cdc -->

## 1. Initial table read <!-- ddd-anchor:1-%E5%88%9D%E5%9B%9E%E3%81%AE%E8%A1%A8%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

Follow the sync from [Airbyte architecture](reference-airbyte.md) using CDC with the standard Postgres source. This example uses tables with primary keys for incremental CDC. On the first sync, `SELECT` reads a snapshot of existing rows. Later syncs read logical changes since the previous sync.

## 2. Publications, slots, and WAL <!-- ddd-anchor:2-publication%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88wal -->

Set `wal_level=logical` on the source database. Select tables with a publication and create a dedicated logical replication slot for the source using `pgoutput`. The slot retains WAL still needed by the consumer. If database changes continue to generate WAL while syncs are stopped, the retained volume can grow. If a retention limit causes PostgreSQL to remove required WAL and invalidate the slot, saved state alone cannot resume the sync. Determine how to recover the slot or run a full resync using the procedure for the source and connector versions. For example, CDC with Postgres source connector 3.8.10 or later requires PostgreSQL 14 or later. A replica has separate version requirements and additional setup. This diagram does not specify deployment versions or a replica configuration.

Airbyte reads CDC in jobs according to the connection schedule. Each sync processes a finite range even while writes continue. How it handles `INSERT`, `UPDATE`, and `DELETE` depends on what the source supports and on the destination sync mode.

## 3. Sync state and resuming <!-- ddd-anchor:3-%E5%90%8C%E6%9C%9F-state-%E3%81%A8%E5%86%8D%E9%96%8B -->

The source emits records and state. The destination returns state after committing the corresponding records. It becomes a resume checkpoint once its acknowledgment reaches the platform and is saved. The next job passes the last saved state to the source. PostgreSQL replication slot state and Airbyte connection state are maintained by different components and stored separately.

## 4. Example implementation: Airbyte and PostgreSQL on self-managed Kubernetes <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-kubernetes-%E3%81%AE-airbyte-%E3%81%A8-postgresql -->

Install Airbyte with Helm on self-managed Linux Kubernetes. Management pods configure the connection, and sync workloads read changes from transactional PostgreSQL and replicate them to analytics PostgreSQL. The transactional, analytics, and Airbyte configuration databases are shown outside the cluster.

| Function | Implementing component |
| --- | --- |
| Source tables and logical change log | Tables and WAL on the transactional PostgreSQL server |
| Table selection and log retention position | Publication and logical replication slot using `pgoutput` |
| Initial snapshot and change-log reads | Airbyte standard Postgres source |
| Sync startup and transport | Airbyte connection and sync workload |
| Committed sync position | State in the Airbyte configuration database |
| Writing to the destination | Incremental Append + Deduped on the Postgres destination. The storage path depends on the connector version: with Direct Load in 3.0.0 and later, the normal path writes directly to final tables. |
| Destination tables | Target schema on the PostgreSQL analytics server |

Grant a dedicated source user replication privileges and read access to the target schemas and tables. Give the destination user permission to create tables and necessary schemas in the target database and to write rows. Administrators manage Kubernetes connectivity to each database, TLS, credential storage, WAL usage, and sync lag. The combination of target versions, required WAL capacity, and recovery behavior have not been tested.

- [Postgres Source](https://docs.airbyte.com/integrations/sources/postgres)
- [Airbyte CDC](https://docs.airbyte.com/platform/understanding-airbyte/cdc)
- [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol)
- [PostgreSQL logical replication](https://www.postgresql.org/docs/current/logical-replication.html)
- [Postgres Destination](https://docs.airbyte.com/integrations/destinations/postgres)
- [Airbyte platform architecture](https://docs.airbyte.com/platform/understanding-airbyte/high-level-view)
- [Airbyte configuration database](https://docs.airbyte.com/platform/understanding-airbyte/database-data-catalog/config-database-connections)
- [Deploy Airbyte](https://docs.airbyte.com/platform/deploying-airbyte)
