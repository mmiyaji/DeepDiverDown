# Memgraph in-memory graph database architecture <!-- ddd-anchor:memgraph-%E3%81%AE%E3%82%A4%E3%83%B3%E3%83%A1%E3%83%A2%E3%83%AA%E3%82%B0%E3%83%A9%E3%83%95-db-%E6%A7%8B%E6%88%90 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Memgraph is an in-memory graph database. The official documentation describes a labeled property graph model: nodes and relationships carry properties, nodes can have multiple labels, and a relationship has one immutable type. An upfront schema is not required. Write queries in Cypher and connect over Bolt. WAL and snapshots support durability, and data can be ingested from streams such as Kafka. The documentation describes Memgraph as a high-performance in-memory graph database and says it is compatible with Neo4j for most queries. Based on official material available in November 2026.

[Memgraph overview](https://memgraph.com/docs/memgraph/overview)

## 2. Cypher and Bolt <!-- ddd-anchor:2-cypher-%E3%81%A8-bolt -->

The official Docker example connects on port 7687. Documented Bolt versions are 1, 4.0, 4.1, 4.3, and 5.2. The official Java example uses Neo4j Java driver v5 or later. Bolt connectivity does not imply compatibility with every Cypher construct or feature.

[Client libraries](https://memgraph.com/docs/client-libraries)

## 3. Storage modes <!-- ddd-anchor:3-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%83%A2%E3%83%BC%E3%83%89 -->

There are three modes. `IN_MEMORY_TRANSACTIONAL` is the ACID default. `IN_MEMORY_ANALYTICAL` is designed for faster ingestion and analytics with lower memory use, but it provides no isolation guarantee or rollback on failed writes. `ON_DISK_TRANSACTIONAL` stores data in RocksDB and can handle more data than RAM. This mode is experimental and supports only snapshot isolation. Graph objects used by a transaction must still fit in RAM. Set the instance memory limit in MiB with `--memory-limit`.

[Storage memory usage](https://memgraph.com/docs/fundamentals/storage-memory-usage)

## 4. Durability: WAL and snapshots <!-- ddd-anchor:4-%E6%B0%B8%E7%B6%9A%E5%8C%96wal-%E3%81%A8%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

The in-memory transactional mode uses snapshots and WAL according to configuration. Snapshots can be taken periodically or manually with `CREATE SNAPSHOT;`. Configure retention with `--storage-snapshot-retention-count` (default: three). When `--data-recovery-on-startup` is `true` (the default), recover the latest snapshot and replay available subsequent WAL records. WAL requires periodic snapshots. Analytical mode does not produce WAL or periodic snapshots, and on-disk mode uses RocksDB’s own WAL.

[Backup and restore](https://memgraph.com/docs/database-management/backup-and-restore)

## 5. Streaming integration <!-- ddd-anchor:5-%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0%E9%80%A3%E6%90%BA -->

Ingest data from Kafka, Redpanda, and Pulsar. Load a Python transformation module, create the stream with `CREATE KAFKA STREAM` (`CREATE PULSAR STREAM` for Pulsar), and start it with `START STREAM`. A stream resumes from the last committed offset. Kafka ingestion is at-least-once, so duplicates are possible. Credentials are stored on disk without encryption.

[Data streams](https://memgraph.com/docs/data-streams)

## 6. Replication and high availability <!-- ddd-anchor:6-%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8-ha -->

MAIN serves reads and writes; REPLICAs serve reads. ASYNC commits on MAIN without waiting for replicas. SYNC waits for a response or timeout but can still commit on MAIN without a replica response; Memgraph 3.13 and later reports this as a warning. STRICT_SYNC uses two-phase commit and aborts if the required replica confirmation is unavailable. Community failover is manual. Enterprise HA uses Raft-based coordinators for automatic failover. On-disk mode supports neither replication nor HA. Availability and runtime behavior of this example were not tested.

[Replication](https://memgraph.com/docs/clustering/replication)
[High availability](https://memgraph.com/docs/clustering/high-availability)

## 7. Example deployment: self-managed MAIN and REPLICA <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE-mainreplica-%E6%A7%8B%E6%88%90 -->

| Function | Component |
| --- | --- |
| Accepting queries | Memgraph MAIN (Bolt and Cypher) |
| Graph storage | In-memory storage on MAIN |
| Persistence | Data directory on MAIN (snapshots and wal) |
| Stream ingestion | Memgraph streams and Kafka |
| Replication | REPLICA |
| Automatic failover | Coordinator (Enterprise) |

A representative architecture, not a documented case study or tested deployment. Host count, networking, and Kafka configuration were not verified.

- [Memgraph Java driver example](https://memgraph.com/docs/database/client-libraries/java)
- [Memgraph durability](https://memgraph.com/docs/database/fundamentals/data-durability)
- [Memgraph replication modes](https://memgraph.com/docs/database/database-management/clustering/replication/how-replication-works)
