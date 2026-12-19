# Comparing stream processors <!-- ddd-anchor:%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0%E5%87%A6%E7%90%86%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Kafka Streams | Apache Flink | Spark Structured Streaming | RisingWave |
| --- | --- | --- | --- | --- |
| Features | A **library embedded in the application** | An engine focused on **stateful processing** | Use the **same API as batch processing** | **SQL materialized views** update automatically |
| Unit of work | Assign groups of input partitions to **tasks** | Runs connected operators as parallel **subtasks in slots** | Defaults to **micro-batches** | Parallel **actors** execute fragments |
| State and metadata | Per-task **local state stores**, such as RocksDB | **HashMap or RocksDB**; checkpoints go to separate storage | An executor-side **state store**, with RocksDB available | **Hummock** (LSM) persists state in object storage |
| Time handling | Stream time and a **grace period** | The default event-time trigger fires when the **watermark** reaches the window end. Allowed late arrivals can trigger another result. | A **watermark** tracks event-time progress and guides late-data handling and state cleanup in supported stateful operations. | `WATERMARK FOR` and **temporal filters** |
| Recovery | Restore a logged state store by **replaying its changelog topic** | Restore state and source positions from a **checkpoint** | Restart from **offsets in the checkpoint** | Recover from the last completed checkpoint. The **barrier** interval is configurable. |
| Deployment | **Run multiple JVM instances** of the application to divide the work | Standalone / **Kubernetes** / Managed Service for Apache Flink | **Submit** it as a Spark application, for example on EMR or Kubernetes. | **Kubernetes Operator** / Docker / RisingWave Cloud |

Kafka is a **distributed log**, not a stream processing engine. The processors above can use Kafka as an input or output in supported configurations, but it is not a requirement for all of them. Redpanda is a separate log platform designed for Kafka API compatibility. Apicurio Registry and Karapace are **registries for schemas and compatibility**, not stream processors.

## Log-based event platforms <!-- ddd-anchor:%E3%83%AD%E3%82%B0%E5%9E%8B%E3%81%AE%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E5%9F%BA%E7%9B%A4 -->

| Aspect | Apache Kafka | Redpanda |
| --- | --- | --- |
| Features | A **distributed log** that appends and retains events in topics, not a processing engine | A **Kafka API-compatible** log platform that uses Seastar to **pin threads to CPU cores** |
| Data and execution models | A topic is split into partitions, each an **ordered append-only log**. Ordering is guaranteed only within a partition. Log segments are stored on disk. | **Append-only logs** organized in topics and partitions. Ordering is guaranteed within a partition. Disk I/O uses DMA and XFS sparse files. |
| Consistency and durability | Each partition has a leader and followers. `acks=all` waits for **all in-sync replicas (ISR)** to receive the write; continued writes depend on `min.insync.replicas`. The fsync policy has not been verified. | A **Raft group per partition**. For `acks=all`, with write caching disabled, a **majority of replicas** must fsync before acknowledgment. With caching enabled, acknowledgment can follow majority receipt without waiting for fsync. |
| Scaling | Distribute partitions and leaders across brokers. Within a group, only one consumer reads a partition at a time. | Tiered storage offloads segments to **object storage** (Enterprise). Partition reassignment through Console is also an Enterprise feature. |
| Deployment and operations | Self-managed (three or five KRaft controllers, preferably on dedicated nodes) or Amazon MSK. | **Self-managed**. The Redpanda Cloud design was not verified. |
| Best uses | Retain events so multiple consumer groups can read from **their own positions**. | An event platform that **works with existing Kafka API clients**. |
| Caveats | Combined broker/controller mode is not recommended. Replica placement across Availability Zones in MSK was not verified. | The extent of Kafka compatibility has not been verified. Tiered storage, RBAC, and audit logging are among the **many Enterprise-only features**. |
| License | Unverified | The Redpanda 26.3 documentation specifies the **Community Edition License**. Its terms allow production use of Community features on up to 50 cores in aggregate across the organization’s clusters, environments, and regions. Check the release-specific license for older versions. |

## Schema registries <!-- ddd-anchor:%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E3%83%AC%E3%82%B8%E3%82%B9%E3%83%88%E3%83%AA -->

| Aspect | Apicurio Registry | Karapace |
| --- | --- | --- |
| Features | A registry for shared **schemas and API definitions**. Supports Avro, Protobuf, JSON Schema, OpenAPI, and AsyncAPI. A Java application built on Quarkus. | An open-source, **Confluent-compatible** schema registry written in Python. Includes a Kafka REST Proxy. |
| Data and execution models | Groups contain artifacts with **immutable versions**. Identical content shares a contentId. On registration or update, rules such as validity, compatibility, and reference integrity apply according to the artifact type and enabled configuration. | **Versioning by subject**, with a schema ID. Seven compatibility modes range from NONE to FULL_TRANSITIVE. Each process reads the `_schemas` topic to maintain its state. |
| Consistency and durability | Writable storage options include H2 (the default embedded configuration is for development and testing and loses data on restart), **PostgreSQL (recommended for production)**, and Kafka (KafkaSQL). When GitOps storage is configured in 3.4.1, the registry is read-only and changes are made in Git. | Store the data in the Kafka **`_schemas` topic**. The **primary** handles writes and is elected through a Kafka group. |
| Scaling | The app and UI run as separate stateless pods and can scale horizontally. With SQL storage, configure replication and failover on the database side. | Primary and replica topology. Set `master_eligibility` to `false` to make an instance ineligible for the primary role. |
| Deployment and operations | Use the **Apicurio Registry Operator** on Kubernetes or deploy with Docker. Authentication uses OpenID Connect. | **Self-host** using a container image. The REST API supports Basic and OIDC authentication. Managed deployment was not verified. |
| Best uses | Manage schemas and API definitions beyond Kafka. Confluent clients can use `/apis/ccompat/v7`. | Use a Confluent-compatible registry in a **Kafka-centered environment**. |
| Caveats | The Confluent-compatible API does not support Schema Linking, Data Contract, or KEK/DEK. Do not use H2 with multiple replicas. | Setting `waiting_time_before_acting_as_master_ms` too low (default: 5000) **can result in duplicate IDs**. Endpoints such as `/docs` do not require authentication. |
| License | Unverified | Apache License 2.0 |

## Streaming databases <!-- ddd-anchor:%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%9F%E3%83%B3%E3%82%B0%E3%83%87%E3%83%BC%E3%82%BF%E3%83%99%E3%83%BC%E3%82%B9 -->

| Aspect | RisingWave | Materialize |
| --- | --- | --- |
| Features | Processes incoming data incrementally in SQL and **updates materialized views automatically**. Supports the PostgreSQL wire protocol. | A pgwire-compatible streaming database that **maintains SQL views incrementally** as external data changes. |
| Data and execution models | Sources, tables, materialized views, and sinks. Runs frontend, compute, meta, and compactor nodes. | clusterd runs sources, indexes, materialized views, and sinks. |
| Consistency and durability | **Barriers** coordinate consistent checkpoints. Hummock (LSM) stores state in **object storage**. Metadata store options depend on the deployment. | Replicas are **redundant copies** doing the same work. Materialized views persist their results. SQL defaults to strict serializable isolation; this does not guarantee immediate visibility of data not yet ingested from upstream. |
| Scaling | Storage and compute are separate, so compute capacity can scale. A 2:1 compute-to-compactor ratio is a guideline. | **Choose a larger cluster size**. Adding replicas does not increase processing capacity. |
| Deployment and operations | Kubernetes Operator、Docker Compose、RisingWave Cloud | **Self-manage on Kubernetes** with the Operator and Helm chart, or use the cloud service. |
| Best uses | Use SQL to keep aggregates current, with CDC or Kafka as input. | **Real-time aggregation** over CDC or Kafka inputs. |
| Caveats | Less suited to large full-table scans than columnar formats. Iceberg is suggested for columnar storage. | Self-managed deployments require a PostgreSQL metadata database and blob storage, plus a license key from v26.0 onward. The Community BSL **usage limits** are below 24 GiB of memory and 48 GiB of disk in aggregate across all clusters in an installation. |
| License | Unverified | **BSL 1.1**. Tag v26.34.0 lists July 17, 2030 as the Change Date and Apache 2.0 as the Change License. The terms apply the earlier of that date and four years after the version’s first public distribution under the license. |

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Add Kafka aggregations to an existing Java application: **Kafka Streams**.
- Maintain large state and define windows precisely by event time: **Flink**.
- Already run batch jobs on Spark and want to write streaming jobs with the same DataFrame or Dataset APIs: **Spark Structured Streaming**.
- Keep aggregates current using only SQL: **RisingWave**.
- Check schema changes between producers and consumers for supported formats under configured compatibility rules: **Apicurio Registry**.
- Keep the Kafka API with an engine that pins threads to cores: **Redpanda**.
- Retain events in topics for multiple consumer groups to read from their own positions: **Apache Kafka**.
- Self-host a Confluent-compatible registry backed by Kafka's `_schemas` topic: **Karapace**.
- Maintain SQL views incrementally from Kafka and size compute by cluster: **Materialize**.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)
- [Flink Architecture](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/flink-architecture/)
- [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/index.html)
- [RisingWave Architecture](https://docs.risingwave.com/get-started/architecture)
- [Apicurio Registry](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-intro-to-the-registry.html)
- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [KRaft](https://kafka.apache.org/44/operations/kraft/)
- [Redpanda architecture](https://docs.redpanda.com/current/get-started/architecture/)
- [Redpanda Tiered Storage](https://docs.redpanda.com/current/manage/tiered-storage/)
- [Redpanda Licenses and Enterprise Features](https://docs.redpanda.com/current/get-started/licensing/overview/)
- [Apicurio Registry concepts and glossary](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-concepts-glossary.html)
- [Karapace（GitHub README）](https://github.com/Aiven-Open/karapace)
- [Official Karapace website](https://karapace.io/)
- [RisingWave Source, Table, MV, and Sink](https://docs.risingwave.com/get-started/source-table-mv-sink)
- [Materialize concepts](https://materialize.com/docs/concepts/)
- [Materialize Clusters](https://materialize.com/docs/concepts/clusters/)
- [Materialize LICENSE](https://github.com/MaterializeInc/materialize/blob/main/LICENSE)
- [Flink event-time windows](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/)
- [Spark Structured Streaming APIs](https://spark.apache.org/docs/latest/streaming/apis-on-dataframes-and-datasets.html)
- [Redpanda write caching](https://docs.redpanda.com/streaming/current/develop/manage-topics/config-topics/)
- [Redpanda Community Edition License](https://docs.redpanda.com/streaming/current/get-started/licensing/redpanda-community-edition-license/)
- [Redpanda 26.3 release notes](https://docs.redpanda.com/streaming/current/get-started/release-notes/redpanda/)
- [RisingWave fault tolerance](https://docs.risingwave.com/reference/fault-tolerance)
- [Install Self-Managed Materialize](https://materialize.com/docs/self-managed-deployments/installation/install/)
- [Materialize SQL isolation levels](https://materialize.com/docs/serve-results/isolation-level/)
- [Materialize LICENSE at v26.34.0](https://github.com/MaterializeInc/materialize/blob/v26.34.0/LICENSE)
- [Apicurio Registry GitOps storage at 3.4.1](https://github.com/Apicurio/apicurio-registry/blob/3.4.1/app/src/main/java/io/apicurio/registry/storage/impl/gitops/README.md)
- [Apicurio Registry 3.4 compatibility modes](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-compatibility-modes.html)
- [Apicurio Registry 3.4 Docker storage](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-installing-registry-docker.html)
