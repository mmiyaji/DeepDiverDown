# PostgreSQL: Handoff from Snapshot to Change Streaming <!-- ddd-anchor:postgresql%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%A8%E5%A4%89%E6%9B%B4%E9%85%8D%E4%BF%A1%E3%81%AE%E5%BC%95%E3%81%8D%E7%B6%99%E3%81%8E -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This page covers the boundary at which the rows visible in the initial copy line up with the changes read after the copy. The scope is the point at which an ingestion client first starts reading data using the PostgreSQL 18 logical replication protocol. For offsets and WAL retention after a failure, see [Logical Decoding](reference-postgresql-logical-decoding.md).

## 2. Snapshot and streaming start position <!-- ddd-anchor:2-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%A8%E9%85%8D%E4%BF%A1%E9%96%8B%E5%A7%8B%E4%BD%8D%E7%BD%AE -->

In `CREATE_REPLICATION_SLOT ... LOGICAL pgoutput` on a replication connection, select `SNAPSHOT 'export'`. The server returns `snapshot_name` and `consistent_point` in the same result. The former is the identifier of a snapshot that can be passed to another transaction, and the latter is the earliest WAL position from which streaming can start for that slot. The subsequent changes obtained from that slot can be applied on top of the state visible in the snapshot.

## 3. Read transaction boundary and identifier expiration <!-- ddd-anchor:3-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AE%E5%A2%83%E7%95%8C%E3%81%A8%E8%AD%98%E5%88%A5%E5%AD%90%E3%81%AE%E5%A4%B1%E5%8A%B9 -->

Once the next command is run on the connection that created the slot, or that connection is closed, the exported identifier can no longer be imported. Before that happens, the reader starts a `REPEATABLE READ` transaction on a separate connection and imports the identifier with `SET TRANSACTION SNAPSHOT` before its first query or copy. Expiration of the identifier does not change visibility in a read transaction that has already imported the snapshot. Uncommitted changes are not included in the read. When sharing via SQL `pg_export_snapshot()`, the identifier can be imported until the exporting transaction ends.

## 4. Conditions for switching to change streaming <!-- ddd-anchor:4-%E5%A4%89%E6%9B%B4%E9%85%8D%E4%BF%A1%E3%81%B8%E7%A7%BB%E3%82%8B%E6%9D%A1%E4%BB%B6 -->

After saving the initial copy, pass the matching `consistent_point` of the same slot to `START_REPLICATION`. The server streams from the later of the requested position and the slot's `confirmed_flush_lsn`. To avoid skipping changes at the handoff, verify that no other consumer advanced the slot beyond the intended start and that the required WAL is still retained. If the identifier expires before the reader imports the snapshot and there is no completed copy corresponding to that start position, obtain a new snapshot and start position together.

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

PostgreSQL 18 runs on a user-managed Linux DB host. The ingestion program and `pg_dump` run on a separate self-managed Linux host, and the dump and received changes are saved to persistent storage on the ingestion host. The DB is configured with `wal_level=logical`, and the target orders table is added to a publication that specifies no row filter and no column list.

The ingestion program creates a logical slot over a libpq replication connection. It keeps that connection open and passes the returned identifier to `pg_dump --snapshot`. `pg_dump` reads the target table over a separate SQL connection and saves the dump. The ingestion program confirms that the dump succeeded and was saved, and records the slot name together with its `consistent_point`. It then runs `START_REPLICATION` on the original replication connection. Slot creation and change streaming in the diagram are separate stages handled by the same WAL sender. The ingestion program receives the `pgoutput` stream and saves the change data per commit. Applying the dump and changes to downstream tables is outside the scope of this example.

Both connections use TLS, and the client verifies the server certificate with `sslmode=verify-full`. In `pg_hba.conf`, a `hostssl` entry specifies the target DB, role, and client address, and authentication uses `scram-sha-256`. The replication role is granted `LOGIN` and `REPLICATION`, and the dump role is granted privileges to connect to the target DB and read the target table. The operator manages the hosts, certificates, publication, connection roles, and permissions on the ingested files.

| Function | Component |
| --- | --- |
| Copy/stream boundary | Logical slot created by the WAL sender and exported snapshot |
| Ingestion control | libpq program on the ingestion host |
| Table to copy | PostgreSQL orders table |
| Initial copy read session | PostgreSQL SQL backend |
| Initial copy client | `pg_dump --snapshot` |
| Change log | `PGDATA/pg_wal` |
| Change streaming | WAL sender and `pgoutput` on the same replication connection |
| Ingested data storage | Files on the ingestion host's persistent storage |

## 6. Unverified <!-- ddd-anchor:6-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The handoff from dump to changes on real systems, the copy duration, and the required WAL retention capacity have not been verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Exported snapshots](https://www.postgresql.org/docs/18/logicaldecoding-explanation.html#LOGICALDECODING-EXPORTED-SNAPSHOTS)
- [Streaming replication protocol](https://www.postgresql.org/docs/18/protocol-replication.html)
- [SET TRANSACTION](https://www.postgresql.org/docs/18/sql-set-transaction.html)
- [Snapshot synchronization functions](https://www.postgresql.org/docs/18/functions-admin.html#FUNCTIONS-SNAPSHOT-SYNCHRONIZATION)
- [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html)
- [libpq connection control](https://www.postgresql.org/docs/18/libpq-connect.html)
- [Logical replication message formats](https://www.postgresql.org/docs/18/protocol-logical-replication.html)
- [Logical replication security](https://www.postgresql.org/docs/18/logical-replication-security.html)
- [pg_hba.conf](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html)
- [Password Authentication](https://www.postgresql.org/docs/18/auth-password.html)
- [pg_replication_slots](https://www.postgresql.org/docs/18/view-pg-replication-slots.html)
