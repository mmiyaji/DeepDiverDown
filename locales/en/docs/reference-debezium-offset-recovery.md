# Debezium: offsets and replay after restart <!-- ddd-anchor:debezium%E3%82%AA%E3%83%95%E3%82%BB%E3%83%83%E3%83%88%E3%81%A8%E5%86%8D%E8%B5%B7%E5%8B%95%E6%99%82%E3%81%AE%E5%86%8D%E9%80%81 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Follow a Debezium connector on distributed Kafka Connect as it recovers from worker failure after its initial snapshot. The worker uses `exactly.once.source.support=disabled`. See [Initial snapshot and change streaming](reference-debezium-snapshot-streaming.md) for the initial load.

## 2. Where events and offsets are stored <!-- ddd-anchor:2-%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E3%81%A8%E3%82%AA%E3%83%95%E3%82%BB%E3%83%83%E3%83%88%E3%81%AE%E4%BF%9D%E5%AD%98 -->

The PostgreSQL connector reads WAL changes and publishes them to CDC topics. Kafka Connect stores source positions separately in its source offset topic. The PostgreSQL logical slot tracks delivery progress and affects retention. A downstream consumer's offset records how far it has read the CDC topic.

## 3. Recovering from an unexpected stop <!-- ddd-anchor:3-%E7%95%B0%E5%B8%B8%E7%B5%82%E4%BA%86%E3%81%8B%E3%82%89%E3%81%AE%E5%86%8D%E9%96%8B -->

Suppose a worker crashes after publishing a change but before persisting the source offset. The task is reassigned to another available worker with the connector plugin. The connector resumes based on its saved source offset, so it may emit some already published events again. This requires the slot and the necessary WAL to remain available. The source offset is distinct from downstream consumer positions.

## 4. Example deployment: self-managed PostgreSQL, distributed Kafka Connect, and Kafka <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-postgresql%E5%88%86%E6%95%A3-kafka-connectkafka -->

Register the Debezium PostgreSQL connector on distributed Kafka Connect running on self-managed Linux. Install the same plugin on each worker so any worker can restart the source task. Create a publication for the chosen tables and a logical slot for `pgoutput` in PostgreSQL. Give a dedicated database user the logical replication and table read privileges it needs. Grant Connect permission to publish to application topics and access its internal topics and worker group.

PostgreSQL uses a logical slot and WAL to return `pgoutput` changes to the task. CDC topics hold change events, while `offset.storage.topic` stores the source task's resume offsets. Grant downstream Kafka consumers access to the CDC topics and their consumer group. Plan for duplicate processing, for example by making writes idempotent. The consumer's deployment location is unspecified.

| Function | Component |
| --- | --- |
| Change log | PostgreSQL logical slot and WAL |
| Connector runtime | Distributed Kafka Connect workers on self-managed Linux |
| Change capture task | Debezium PostgreSQL Source Task |
| Published events | Kafka CDC topics |
| Recorded source offsets | Kafka Connect source offset topic |
| Downstream consumption | External Kafka consumer |

## 5. Unverified Items <!-- ddd-anchor:5-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Recovery time, replay count, required WAL retention capacity, and operation of the full setup were not verified. If PostgreSQL also fails over, separately verify the logical slot and resume position on the promoted server.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Debezium 3.7 PostgreSQL Connector](https://debezium.io/documentation/reference/3.7/connectors/postgresql.html)
- [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)
- [PostgreSQL 18 logical decoding](https://www.postgresql.org/docs/18/logicaldecoding-explanation.html)
- [PostgreSQL logical replication architecture](https://www.postgresql.org/docs/18/logical-replication-architecture.html)
