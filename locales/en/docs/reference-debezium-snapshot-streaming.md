# Debezium: initial snapshot and change streaming <!-- ddd-anchor:debezium%E5%88%9D%E6%9C%9F%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%A8%E5%A4%89%E6%9B%B4%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example of the Debezium 3.7 PostgreSQL connector on Kafka Connect switching from its initial snapshot to change streaming. It covers the first capture of existing rows, not incremental snapshots or other database connectors.

## 2. Starting position and completion record <!-- ddd-anchor:2-%E9%96%8B%E5%A7%8B%E4%BD%8D%E7%BD%AE%E3%81%A8%E5%AE%8C%E4%BA%86%E8%A8%98%E9%8C%B2 -->

The connector starts a snapshot transaction and obtains a change log position. It reads the selected table schemas and existing rows and emits one `READ` event per row. When the snapshot finishes, it records completion in the source offset and reads the change stream from the position captured at the start.

## 3. Changes during the snapshot <!-- ddd-anchor:3-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E4%B8%AD%E3%81%AE%E5%A4%89%E6%9B%B4 -->

If an update to a captured order row commits after the snapshot read starts, the change is recorded in WAL. After the initial snapshot, the connector reads logical changes from the previously captured position and publishes the relevant update. This requires the necessary WAL to be retained. If the initial snapshot is interrupted before completion is saved, the connector starts that initial snapshot again on restart.

## 4. Example deployment: self-managed PostgreSQL, Kafka Connect, and Kafka <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-postgresqlkafka-connectkafka -->

The operator runs PostgreSQL and Kafka on self-managed Linux and installs the Debezium plugin on distributed Kafka Connect workers. Configure logical replication, then create a publication for the selected tables and a logical slot for `pgoutput`. Set those names on the connector and use `publication.autocreate.mode=disabled`. Grant a dedicated database user the logical replication and table read privileges it needs. Grant Connect permission to publish to application topics and access its internal topics and worker group.

The same source task performs the initial read and then streams changes. PostgreSQL returns existing rows over SQL and `pgoutput` changes over a logical replication connection. Row and change events go to Kafka application topics; Connect stores source offsets in `offset.storage.topic`.

| Function | Component |
| --- | --- |
| Tables to capture | PostgreSQL orders table |
| Ordered change log | PostgreSQL WAL and logical slot |
| Connector runtime | Kafka Connect worker on self-managed Linux |
| Initial row reads | Debezium source task snapshot |
| Continuous log reads | Change reading by the same source task |
| Published event log | Kafka CDC topics |
| Record read positions | Kafka topic for source offsets |

## 5. Unverified Items <!-- ddd-anchor:5-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Snapshot duration, required log capacity, and operation of the full setup were not verified. Handling of concurrent updates and DDL during the snapshot depends on the selected isolation mode and locking settings.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Debezium 3.7 PostgreSQL Connector](https://debezium.io/documentation/reference/3.7/connectors/postgresql.html)
- [Debezium 3.7 Architecture](https://debezium.io/documentation/reference/3.7/architecture.html)
- [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)
- [PostgreSQL logical replication architecture](https://www.postgresql.org/docs/18/logical-replication-architecture.html)
