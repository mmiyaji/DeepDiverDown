# Kafka: Tasks and State Stores in Kafka Streams <!-- ddd-anchor:kafkakafka-streams-%E3%81%AE-task-%E3%81%A8%E7%8A%B6%E6%85%8B%E3%82%B9%E3%83%88%E3%82%A2 -->

Using the official Apache Kafka 4.4 documentation, this guide follows how input partitions are assigned to tasks in a Kafka Streams application and how stateful processing recovers its state from a changelog. The prerequisite is “Apache Kafka: Basic Architecture”. Kafka Streams is a separate library from Kafka itself and runs inside the application's JVM process.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- This example aggregates an order-event topic and writes the results to an output topic. Each task keeps its aggregation state in a local store.
- The diagram's “Aggregate from a topic and restore state” scenario walks through tasks, the topology, state stores, the changelog, and recovery in order.

## 2. Topic Partitions and Tasks <!-- ddd-anchor:2-topic-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8-task -->

- Tasks are created based on input topic partitions, and each task handles an assigned set of input partitions. When rebalancing moves a task to a different application instance, the input partitions assigned to that task do not change.
- The number of tasks sets the upper bound on parallelism. With five partitions, at most five instances can actively process the data; additional instances remain idle.
- An instance can have multiple threads. Threads do not share state and each runs one or more tasks.

## 3. Processor Topology

- The application defines a topology connecting processors such as sources, transformations, and aggregations. Each task has its own topology and processes records in offset order within each input partition. There is no global ordering guarantee across partitions.
- Results are written to the output topic.

## 4. Local State Stores <!-- ddd-anchor:4-%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E7%8A%B6%E6%85%8B%E3%82%B9%E3%83%88%E3%82%A2 -->

- For stateful operations such as joins, aggregations, and windowing, the DSL creates a local state store for each task. Stores can be persistent key-value stores or in-memory hash maps, among other options.
- Interactive Queries provide read-only access to an instance's local state. To query state distributed across multiple instances from outside the application, add an RPC layer to the application and advertise each instance's endpoint through `application.server` so it can be discovered.

## 5. Changelogs and Restoration <!-- ddd-anchor:5-changelog-%E3%81%A8%E5%BE%A9%E5%85%83 -->

- For state stores with logging enabled, updates are recorded in an internal changelog topic. Recovery uses the changelog partition corresponding to the assigned task. The replication factor depends on `replication.factor` or the broker's default setting. Log compaction removes older values, and retention also applies to windowed stores.
- When a task moves to another instance, it replays the changelog to restore its state before resuming processing.

## 6. Standby Tasks and Failure Handling <!-- ddd-anchor:6-%E3%82%B9%E3%82%BF%E3%83%B3%E3%83%90%E3%82%A4%E3%81%A8%E9%9A%9C%E5%AE%B3%E6%99%82%E3%81%AE%E5%8B%95%E3%81%8D -->

- Setting `num.standby.replicas` creates standby tasks with copies of the local state, reducing restoration time after a move. Assignment favors instances with up-to-date copies.
- If an instance goes down, its tasks restart on the remaining instances. Tasks are also redistributed across threads when threads are added or removed at runtime.

## 7. Time and Late-Arriving Records <!-- ddd-anchor:7-%E6%99%82%E5%88%BB%E3%81%A8%E9%81%85%E3%82%8C%E3%81%A6%E5%B1%8A%E3%81%8F%E3%83%AC%E3%82%B3%E3%83%BC%E3%83%89 -->

- Time can mean when the event occurred, when it was processed, or when the broker appended it. Which time is used depends on Kafka settings (the topic's timestamp type) and how timestamps are extracted. The default TimestampExtractor uses the timestamp embedded in each record as is.
- Stream time is the greatest record timestamp a task has observed while processing. It advances separately from wall-clock time and does not advance without processing new records.
- In windowed processing, a late record belonging to a window is dropped if stream time has advanced past the window end plus the grace period.

## 8. Processing Guarantees <!-- ddd-anchor:8-%E5%87%A6%E7%90%86%E4%BF%9D%E8%A8%BC -->

- `processing.guarantee` defaults to `at_least_once`. With `exactly_once_v2`, Kafka transactions and an idempotent producer commit input offsets, state store updates, and writes to Kafka output topics atomically. Side effects outside Kafka, such as writes to an external database, are outside that guarantee.
- `exactly_once_v2` requires brokers running version 2.5 or later.

## 9. Implementation Example: Kafka Streams on the JVM with RocksDB <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bkafka-streams-jvm-%E3%81%A8-rocksdb -->

This example launches multiple JVM applications that embed Kafka Streams. Partitioning, tasks, and state are managed within the application ID.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Input log | Kafka input topic | Divides order events into partitions. |
| Per-partition execution units and the stream processing graph | Stream tasks and topology in the Java application | Tasks in each JVM run the processing graph. |
| Local state store | Local RocksDB store | Uses a persistent store to hold the aggregation state of the assigned task. |
| Output log and state changelog | Kafka output topics and internal changelog topics | Keeps output results and state changes for recovery in separate topics. |

The following components are added in this implementation.

- application.id and state.dir. Use the same ID for all instances of the same application and configure where local state is stored.

Official documentation

- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)
- [Configuring a Streams Application](https://kafka.apache.org/44/streams/developer-guide/config-streams/)

## 10. Implementation Example: Amazon ECS on Fargate and Amazon MSK <!-- ddd-anchor:10-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-ecs-on-fargate-%E3%81%A8-amazon-msk -->

This example runs Java containers with Kafka Streams on Fargate as an Amazon ECS service. Amazon MSK stores the input, output, and state changelog.

| Function | Component |
| --- | --- |
| Input, output, and state changelog | Kafka input, output, and internal changelog topics in the same MSK cluster. |
| Execution units and processing graph | Kafka Streams tasks and topology in the JVM running on Fargate. |
| Local state store | RocksDB on Fargate ephemeral storage. |

Use the ECS service to manage the number of instances and give every instance the same `application.id`. Kafka Streams assigns work by partition. When an ECS task is replaced, the new task replays the changelog to restore local state. Configure network connectivity between the tasks and MSK, Kafka client authentication, and the required access to internal topics as well as input and output topics.

Official documentation

- [Task definitions for ECS on Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html)
- [Fargate task ephemeral storage](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-storage.html)
- [Replacing Fargate service tasks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-maintenance.html)
- [MSK client access](https://docs.aws.amazon.com/msk/latest/developerguide/client-access.html)
- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)

The self-managed example runs JVM applications on user-managed Linux hosts and uses a separate group of self-managed Kafka broker hosts. Host counts and networking are unspecified. The AWS example is a representative architecture assembled from official documentation and has not been tested. AWS operates the Fargate, ECS, and MSK infrastructure. Users manage task definitions, containers, the required ephemeral storage capacity, Kafka authentication and permissions, and topics. Users do not directly access the underlying Fargate hosts. The example assumes Linux Fargate platform version 1.4.0 or later, and container images also use ephemeral storage. Compatibility between Kafka Streams and MSK versions has not been verified.

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- The sources consulted do not cover the internal rebalancing procedure in Kafka Streams, including whether task reassignment pauses processing.
- Changelog restoration time and the number of standbys needed depend on state size. The documentation provides no estimates.
- Restoration time has not been verified for deployments that rely solely on state on Fargate ephemeral storage and a changelog.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)
- [Kafka Streams Core Concepts](https://kafka.apache.org/44/streams/core-concepts/)
- [Configuring a Streams Application](https://kafka.apache.org/44/streams/developer-guide/config-streams/)

- [Kafka Streams Interactive Queries](https://kafka.apache.org/44/streams/developer-guide/interactive-queries/)
- [Kafka Streams DSL](https://kafka.apache.org/44/streams/developer-guide/dsl-api/)
