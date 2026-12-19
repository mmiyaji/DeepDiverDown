# Kafka: Kafka Connect Workers, Tasks, and Offsets <!-- ddd-anchor:kafkakafka-connect-%E3%81%AE-workertask-%E3%81%A8%E3%82%AA%E3%83%95%E3%82%BB%E3%83%83%E3%83%88 -->

Using the official Apache Kafka 4.4 documentation, this guide follows how Kafka Connect moves data between external systems and Kafka and saves the position from which it can resume. The prerequisite is “Apache Kafka: Basic Architecture”. Connect is a layer for importing and exporting external data; it is not used for aggregations like Kafka Streams.

## 1. Connector・Worker・Task

Kafka Connect moves data between Kafka and external systems. A connector defines connection settings and how to create tasks, which workers run. Distributed mode can share tasks across multiple workers. The diagram depicts the source and sink connectors as roles that include their respective tasks. The worker represents the execution infrastructure.

Sources: [Kafka Connect Overview](https://kafka.apache.org/44/kafka-connect/overview/) and [User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)

## 2. Reading from an External Database <!-- ddd-anchor:2-%E5%A4%96%E9%83%A8db%E3%81%8B%E3%82%89%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

This example uses the Debezium PostgreSQL source connector to read the orders table. The selected configuration takes an initial snapshot of existing data and then reads inserts and updates from PostgreSQL's change log. How initial snapshots and change data capture (CDC) work varies by connector.

Source: [Debezium Connector for PostgreSQL](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 3. Publishing to a Kafka Topic <!-- ddd-anchor:3-kafka-topic-%E3%81%B8%E3%81%AE%E7%99%BA%E8%A1%8C -->

The source task publishes the records it retrieves to a Kafka topic. The diagram illustrates order data consolidated into one topic. The sink task fetches the records stored in Kafka according to its own progress.

Sources: [Kafka Connect Overview](https://kafka.apache.org/44/kafka-connect/overview/) and [Debezium Connector for PostgreSQL](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 4. Writing to the Destination <!-- ddd-anchor:4-%E4%BF%9D%E5%AD%98%E5%85%88%E3%81%B8%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

The sink task reads the topics it subscribes to and writes to the destination. The diagram shows files being saved to object storage. The unit and format of writes, and how retries are handled, depend on the selected sink connector.

Sources: [Kafka Connect Overview](https://kafka.apache.org/44/kafka-connect/overview/) and [User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)

## 5. Offsets and Resuming <!-- ddd-anchor:5-%E3%82%AA%E3%83%95%E3%82%BB%E3%83%83%E3%83%88%E3%81%A8%E5%86%8D%E9%96%8B -->

The source side records how far it has read from the source. In distributed mode, Connect lets you configure an internal topic for source offsets. The sink side uses Kafka consumer group offsets to track the position of the next read. The diagram shows both kinds of progress together. If the process stops after writing data but before committing progress, some data may be fetched again. Deduplication at the destination depends on the connector and output method.

Sources: [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/) and [Debezium Connector for PostgreSQL](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 6. Internal Topics in Distributed Mode <!-- ddd-anchor:6-%E5%88%86%E6%95%A3%E3%83%A2%E3%83%BC%E3%83%89%E3%81%AE%E5%86%85%E9%83%A8-topic -->

- Connect has standalone and distributed modes. Distributed mode can add or remove workers and automatically shares the workload. Standalone mode does not provide fault tolerance.
- Distributed mode uses `config.storage.topic` (connector and task configurations), `offset.storage.topic` (source offsets), and `status.storage.topic` (status). The official documentation recommends creating these topics manually with replication and log compaction configured.
- `group.id` is the group ID used to coordinate Connect workers. Use the same ID for every worker in a Connect cluster, and keep it distinct from the IDs of other Connect clusters and sink consumer groups. `tasks.max` is the maximum number of tasks a connector can create.
- Use the REST API (default port 8083) to create, modify, or stop connectors. Use `plugin.path` to point to connector plugins.

## 7. Conversion and Error Handling <!-- ddd-anchor:7-%E5%A4%89%E6%8F%9B%E3%81%A8%E3%82%A8%E3%83%A9%E3%83%BC%E5%87%A6%E7%90%86 -->

- `key.converter` and `value.converter` determine the serialization format used in Kafka, such as JSON or Avro. They are independent of the connector, so they can be combined as needed.
- By default (`errors.tolerance=none`), the first error stops processing. Use `errors.tolerance=all` to tolerate errors; on the sink side, use `errors.deadletterqueue.topic.name` to send failed records to a separate topic.
- For both sources and sinks, exactly-once processing is available only when the connector supports it. For sinks, use settings such as `consumer.isolation.level=read_committed` to skip records from aborted Kafka transactions. This setting alone does not prevent duplicate writes to the destination. Avoiding duplicates on retries depends on mechanisms such as idempotent writes or atomic commits supported by the connector and destination. Sources require distributed Kafka Connect 3.3.0 or later, with `exactly.once.source.support=enabled` on every worker.

## 8. Implementation Example: Distributed Kafka Connect and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bkafka-connect-distributed-%E3%81%A8-s3 -->

This example captures PostgreSQL changes with Debezium and stores them in a bucket through an S3 sink running on distributed Kafka Connect workers. The internal topics used for worker configuration and the topics carrying business events serve different purposes.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| External business database | PostgreSQL orders table | Database with logical replication enabled. |
| Task execution infrastructure | Distributed Kafka Connect workers | Join the same group and run the assigned source and sink tasks. |
| Ingestion adapter | Debezium PostgreSQL connector | Handles initial synchronization and converts WAL changes into events. |
| Output adapter | Confluent S3 Sink connector | Writes Kafka events to objects in the configured format. |
| Change event log and resume-position storage | Kafka cluster | Stores business topics, source offset topics, and consumer group positions. |
| Destination (object storage) | Amazon S3 bucket | Holds the objects written by the S3 sink. |

The following components are added in this implementation.

- Each worker's plugin.path. Install the connector plugins and their dependency JARs on each worker.
- Internal configuration and status topics. Store connector configurations and task status for distributed workers.

Official documentation

- [Kafka Connect Overview](https://kafka.apache.org/44/kafka-connect/overview/)
- [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)
- [Debezium Connector for PostgreSQL](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)
- [Confluent S3 Sink Connector](https://docs.confluent.io/kafka-connectors/s3-sink/current/overview.html)

## 9. Implementation Example: AWS (MSK Connect and Amazon S3) <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsmsk-connect-%E3%81%A8-amazon-s3 -->

Create separate source and sink connectors in MSK Connect, each specifying a custom plugin. Each connector has its own worker capacity, and AWS manages the workers.

| Function | Component | Configuration and behavior |
| --- | --- | --- |
| Business database | Amazon RDS for PostgreSQL | Enable logical replication and use a publication and slot for the target table |
| Ingestion | Debezium PostgreSQL source on MSK Connect | Capture a snapshot and `pgoutput` changes, then publish events |
| Event log | Amazon MSK | The sink subscribes to the CDC topic published by the source |
| Output and storage | Confluent S3 sink on MSK Connect, Amazon S3 | The sink turns events into files and writes them to the output bucket |
| Resume position | Amazon MSK | The source position is stored in the connector's offset topic. The sink position is stored in the committed offsets for the `connect-{CONNECTOR_NAME}` group. |
| Execution and registration | MSK Connect、Amazon S3 | MSK Connect copies the ZIP from the plugin bucket when the custom plugin is registered, then runs the plugin on its workers. |

The source and sink use ENIs created in private subnets of the same VPC. Configure security groups for access to RDS and MSK, and configure connectivity and write permissions from the sink to S3. Configure both connectors' converters to handle the same event format.

- [Example PostgreSQL CDC architecture on AWS](https://aws.amazon.com/blogs/database/implementing-real-time-change-data-capture-with-debezium-for-amazon-aurora-postgresql-and-amazon-rds-for-postgresql/)
- [MSK Connect workers](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-workers.html)
- [Creating an Amazon S3 Sink Connector](https://docs.aws.amazon.com/msk/latest/developerguide/mkc-S3sink-connector-example.html)
- [MSK Connect custom plugins](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-plugins.html)
- [MSK Connect source offsets and sink consumer groups](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-set-offset-storage-topic.html)

These representative examples combine procedures from official documentation; they are not tested deployments. In the distributed example, users run the workers and deploy plugins and configurations to each host. In this example they run distributed workers in Java JVMs on self-managed Linux hosts and operate PostgreSQL and Kafka themselves. Host sourcing, the detailed placement of the database and Kafka, and networking are unspecified. The AWS example distinguishes MSK Connect workers from their networking ENIs in the customer VPC. AWS operates the workers and underlying service infrastructure. Users configure connectors, capacity, subnets, security groups, data, and access permissions. The diagram does not include direct access to underlying worker hosts. This example assumes that S3 is reached through an S3 endpoint in the customer VPC.

- [Preparing S3 connectivity for MSK Connect](https://docs.aws.amazon.com/msk/latest/developerguide/mkc-tutorial-setup.html)

Users manage the Linux hosts, processes, configuration, data, and networking in the self-managed example. Host placement and configuration illustrate a combination of documented features; connectivity, permissions, and failure recovery have not been verified in a specific environment.

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- The User Guide pages consulted do not describe the details of rebalancing in distributed mode, including whether tasks stop when workers are added or removed.
- The behavior of Debezium and Confluent S3 Sink depends on each vendor's documentation and goes beyond the scope of the Kafka docs. Cross-version compatibility has not been verified.
- Details of MSK Connect worker autoscaling have not been verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kafka Connect Overview](https://kafka.apache.org/44/kafka-connect/overview/)
- [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)
