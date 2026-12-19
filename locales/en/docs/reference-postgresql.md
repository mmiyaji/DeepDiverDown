# PostgreSQL Basic Architecture <!-- ddd-anchor:postgresql-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This covers an example of running PostgreSQL 18 on a self-managed Linux host. It traces the per-connection processes that handle SQL, the WAL that makes changes durable, and logical replication, which delivers committed changes to external consumers.

## 2. Connections and SQL Execution <!-- ddd-anchor:2-%E6%8E%A5%E7%B6%9A%E3%81%A8-sql-%E3%81%AE%E5%AE%9F%E8%A1%8C -->

Clients connect to the PostgreSQL server. The listening `postgres` parent process starts a child process for each connection. The SQL backend authenticates the connection and, after authentication, communicates with the client directly. The backend parses and plans SQL and executes the operations permitted to the connecting role. Depending on the execution plan, it reads table and index pages.

## 3. Shared Buffers, Data Files, and WAL <!-- ddd-anchor:3-%E5%85%B1%E6%9C%89%E3%83%90%E3%83%83%E3%83%95%E3%82%A1%E3%83%BC%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A1%E3%82%A4%E3%83%ABwal -->

The backend reads and writes data pages in shared buffers. If a required page is not in the buffers, it reads the page from the table or index files. The contents of changes are recorded in WAL. Before an updated page is written out, the WAL needed for that change is made durable. With synchronous commit, the server can return success once the WAL required for the commit is durable, without waiting for each data page to be written out. Checkpoints write modified pages to disk. Crash recovery replays the necessary WAL.

## 4. Logical Replication <!-- ddd-anchor:4-%E8%AB%96%E7%90%86%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

On a server with `wal_level=logical`, a WAL sender can start logical decoding. The built-in output plugin `pgoutput` converts what the publication covers into the logical replication protocol. Subscribing clients receive the stream through a logical slot. For progress tracking and WAL retention conditions, see [PostgreSQL Logical Decoding](reference-postgresql-logical-decoding.md).

For the procedure that aligns the initial copy with the streaming start position, see [Snapshot and Change-Stream Handoff](reference-postgresql-snapshot-handoff.md).

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

PostgreSQL 18 runs on a single user-managed Linux host. The user initializes the data directory and starts the instance with `pg_ctl` or a similar tool. Tables and indexes are placed in the default `PGDATA/base`, and WAL is placed in `PGDATA/pg_wal`.

`psql` and the subscribing client use TLS connections to the address the server listens on. In `pg_hba.conf`, `hostssl` entries specify the source address, database, and role, and authentication uses `scram-sha-256`. SQL roles are granted `LOGIN` and the necessary privileges on the target databases and tables. The subscriber uses a separate role with `LOGIN` and `REPLICATION`. Logical replication connections are matched against rules by the target database name. If an initial copy is performed, the `SELECT` privilege on the target tables is also required.

The user sets `wal_level=logical` and configures the limits for WAL senders and logical slots according to the number of connections. The target tables are added to a publication, and the subscribing client starts streaming through a logical slot that uses `pgoutput`. This example uses `streaming=off` to deliver row changes after commit. With a protocol version that supports streaming in-progress transactions and that mode enabled, changes may arrive before commit. The receiver handles them according to the commit or abort notification. The user manages the host, certificates, login roles, and publication. The location of external clients is not specified.

| Function | Component |
| --- | --- |
| SQL client | `psql` |
| Connection listener | `postgres` parent process |
| SQL session process | Per-connection SQL backend |
| Connection rules and authentication | `pg_hba.conf` and DB roles |
| Shared page buffers | PostgreSQL shared buffers |
| Table and index files | Files in `PGDATA/base` |
| Write-ahead log | `PGDATA/pg_wal` |
| Logical change streaming | WAL sender, `pgoutput`, publication, logical slot |
| Change subscriber | External `pgoutput`-compatible client |

## 6. Unverified <!-- ddd-anchor:6-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

This example is a configuration assembled from official documentation. Real-system behavior, failure recovery time, and required WAL capacity have not been verified. Multi-host redundancy and subscriber-side storage and transformation are outside the scope of this diagram.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [PostgreSQL 18 Basic Architecture](https://www.postgresql.org/docs/18/tutorial-arch.html)
- [pg_ctl](https://www.postgresql.org/docs/18/app-pg-ctl.html)
- [pg_hba.conf](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html)
- [Password Authentication](https://www.postgresql.org/docs/18/auth-password.html)
- [TLS for TCP/IP Connections](https://www.postgresql.org/docs/18/ssl-tcp.html)
- [Database File Layout](https://www.postgresql.org/docs/18/storage-file-layout.html)
- [Shared Buffers](https://www.postgresql.org/docs/18/runtime-config-resource.html)
- [How WAL Works](https://www.postgresql.org/docs/18/wal-intro.html)
- [Checkpoints and WAL](https://www.postgresql.org/docs/18/wal-configuration.html)
- [Logical Replication Architecture](https://www.postgresql.org/docs/18/logical-replication-architecture.html)
- [Logical Replication Authentication and Privileges](https://www.postgresql.org/docs/18/logical-replication-security.html)
- [Logical Replication Configuration](https://www.postgresql.org/docs/18/logical-replication-config.html)
- [Logical Replication Protocol](https://www.postgresql.org/docs/18/protocol-logical-replication.html)
