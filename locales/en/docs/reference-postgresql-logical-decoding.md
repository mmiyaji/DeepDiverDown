# PostgreSQL Logical Decoding: WAL, Slots, and Resumption <!-- ddd-anchor:postgresql-%E3%81%AE%E8%AB%96%E7%90%86%E3%83%87%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0wal%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88%E5%86%8D%E9%96%8B -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This document assumes a setup in which Debezium subscribes to `orders` in PostgreSQL 18 and sends changes to Kafka through Kafka Connect. It takes the continuous CDC from the [Debezium tutorial](reference-debezium.md) and examines it in detail, focusing on the WAL and resume positions. T1, T2, and the LSNs in the diagram are illustrative; nothing was measured in a real environment.

## 2. From WAL to Logical Row Changes <!-- ddd-anchor:2-wal-%E3%81%8B%E3%82%89%E8%AB%96%E7%90%86%E7%9A%84%E3%81%AA%E8%A1%8C%E5%A4%89%E6%9B%B4%E3%81%B8 -->

Updates are recorded in the database's WAL. The logical decoder reconstructs row changes from storage-level records. With the output plugin `pgoutput`, the connector receives changes for the tables and operations selected in the Publication. The Publication defines what is published, and the slot holds the state for the subscription. Debezium publishes the changes to Kafka. When configured to take an initial snapshot, it maps the read of existing rows to the starting position in the subsequent WAL.

The information available to identify the old row in `UPDATE` and `DELETE` depends on the replica identity setting. If you assume the entire pre-update row always arrives, the old values that downstream consumers need may be missing.

## 3. Two Positions Managed by the Slot <!-- ddd-anchor:3-%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88%E3%81%8C%E7%AE%A1%E7%90%86%E3%81%99%E3%82%8B%E4%BA%8C%E3%81%A4%E3%81%AE%E4%BD%8D%E7%BD%AE -->

An LSN is a position in the WAL. This example uses a persistent logical slot that survives a disconnect. A temporary slot (`TEMPORARY`) is not saved to disk and is automatically dropped on session termination or an error.

| Item | Meaning |
| --- | --- |
| `restart_lsn` | The oldest WAL position that the slot may still need. |
| `confirmed_flush_lsn` | The position that the logical slot's client has confirmed as received. |
| Kafka Connect source offset | The position the connector stores externally as processed and uses when requesting a resume. |

The database tracks acknowledgement on the slot, while Kafka Connect persists its source offset separately. Downstream systems track how far they have applied Kafka events.

## 4. When Changes Are Redelivered After a Failure <!-- ddd-anchor:4-%E9%9A%9C%E5%AE%B3%E5%BE%8C%E3%81%AB%E5%A4%89%E6%9B%B4%E3%81%8C%E5%86%8D%E9%85%8D%E4%BF%A1%E3%81%95%E3%82%8C%E3%82%8B%E5%A0%B4%E5%90%88 -->

In the diagram, the offset for T1 is saved and the connector stops immediately after publishing T2 to Kafka. It has neither saved T2's offset nor sent confirmation to the server. Logical `START_REPLICATION` streams from whichever is later: the LSN requested by the client or the slot's `confirmed_flush_lsn`. If the slot remains valid, the required WAL is retained, and the effective start position does not skip T2, T2 may be redelivered. A PostgreSQL crash can also cause recent changes to be resent if slot progress since the last checkpoint is lost.

Downstream, either make updates such that reapplying them does not change the state, or detect redeliveries and handle them. Because a single transaction produces multiple row events, do not design around the LSN alone guaranteeing uniqueness for every event.

## 5. Monitoring Retention and Resynchronization <!-- ddd-anchor:5-%E4%BF%9D%E6%8C%81%E3%81%AE%E7%9B%A3%E8%A6%96%E3%81%A8%E5%86%8D%E5%90%8C%E6%9C%9F -->

```sql
SELECT slot_name, active, restart_lsn, confirmed_flush_lsn, wal_status
FROM pg_replication_slots
WHERE slot_type = 'logical';
```

If updates continue while the connector is stopped, the WAL retained for the slot grows. If the retention limit is reached and required WAL is lost, or the slot disappears, the assumption that a continuous resume from the existing offset is possible no longer holds. Identify the missing period and, if necessary, resynchronize with a snapshot.

## 6. Official Documentation <!-- ddd-anchor:6-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [PostgreSQL 18 Logical Decoding Concepts](https://www.postgresql.org/docs/18/logicaldecoding-explanation.html)
- [PostgreSQL 18 pg_replication_slots](https://www.postgresql.org/docs/18/view-pg-replication-slots.html)
- [PostgreSQL 18 Logical Replication Publications](https://www.postgresql.org/docs/18/logical-replication-publication.html)
- [Debezium PostgreSQL Connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 7. Implementation Example: PostgreSQL 18, Debezium, and Kafka Connect <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bpostgresql-18debeziumkafka-connect -->

An example in which PostgreSQL 18 logical decoding is exposed through pgoutput, and distributed Kafka Connect running Debezium sends order changes. It separates the database's retention state from the connector's progress.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Order transactions, WAL, logical slot, Publication, logical decoder and output plugin | PostgreSQL 18 primary and pgoutput | The same PostgreSQL instance handles the orders table, WAL, logical slot, Publication, and built-in plugin. |
| Change data capture task | Debezium source task on distributed Kafka Connect | Publishes change events to Kafka. Kafka Connect saves the read position to the source offset topic. |
| Capture task's persistent offsets, downstream change event log | Kafka CDC topics and Connect internal topics | Keeps business events and source offsets for distributed Kafka Connect in separate topics. |

The following components are added in this implementation.

- Monitoring of pg_replication_slots: monitor restart_lsn, confirmed_flush_lsn, and wal_status to distinguish retention during a stop from signs of loss.

Official documentation

- [PostgreSQL 18 Logical Decoding Concepts](https://www.postgresql.org/docs/18/logicaldecoding-explanation.html)
- [PostgreSQL 18 pg_replication_slots](https://www.postgresql.org/docs/18/view-pg-replication-slots.html)
- [PostgreSQL 18 Logical Replication Publications](https://www.postgresql.org/docs/18/logical-replication-publication.html)
- [Debezium PostgreSQL Connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)
- [Kafka Connect Distributed mode](https://kafka.apache.org/44/kafka-connect/user-guide/)

## 8. Implementation Example: AWS (Amazon RDS and MSK Connect) <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsamazon-rds-%E3%81%A8-msk-connect -->

Enable `rds.logical_replication` in the RDS DB parameter group and reboot the instance to apply the change. Grant the Debezium DB user read privileges on the target tables and `rds_replication` for logical replication. Specify the Publication and logical slot prepared on the DB side in the connector.

| Function | Component | Configuration and behavior |
| --- | --- | --- |
| Transactions, WAL, slot, Publication, decoding | Amazon RDS for PostgreSQL | Outputs row changes for the target tables using the built-in `pgoutput` |
| Capture task | Debezium PostgreSQL source on MSK Connect | Runs the registered Debezium plugin on AWS-managed workers. Connects to the DB and brokers through connection ENIs in the VPC |
| Persistent offsets and change event log | Amazon MSK | Stores the connector's read position in the source offset topic and downstream events in CDC topics |
| WAL retention and storage monitoring | Amazon CloudWatch, RDS `pg_replication_slots` | Check `TransactionLogsDiskUsage` and `FreeStorageSpace` in CloudWatch, and check per-slot positions and status in the DB view |

Resuming requires the slot and required WAL on the RDS side and the saved offsets on the MSK side. When recreating the connector, there are additional conditions: specify the existing `offset.storage.topic` in the worker configuration and use the same connector name.

- [Logical replication for RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html)
- [Debezium PostgreSQL Connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)
- [Example PostgreSQL CDC architecture on AWS](https://aws.amazon.com/blogs/database/implementing-real-time-change-data-capture-with-debezium-for-amazon-aurora-postgresql-and-amazon-rds-for-postgresql/)
- [MSK Connect source offsets](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-set-offset-storage-topic.html)
- [CloudWatch metrics for Amazon RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-metrics.html)

In the self-managed example, separate Linux hosts are placed in a single user-managed data center to run PostgreSQL 18, distributed Connect, and Kafka brokers. In the AWS example, MSK Connect workers are distinguished from the connection ENIs in the user's VPC. The user places the Debezium ZIP in Amazon S3. When that object is specified during plugin registration, MSK Connect copies its contents as of registration time. AWS operates the underlying infrastructure for RDS, MSK, MSK Connect, S3, and CloudWatch. The user manages the DB logical slot, connector, capacity, topics, network, and S3 objects and permissions. Workers are operated through connector and capacity settings. Specific authentication, networking, and product version compatibility have not been verified; this is a representative example assembled from official documentation.

- [MSK Connect plugins](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-plugins.html)
