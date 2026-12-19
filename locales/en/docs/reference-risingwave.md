# RisingWave Architecture <!-- ddd-anchor:risingwave-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

This guide describes the components, data flow, and deployment boundaries using the official RisingWave documentation. The companion diagrams cover incremental updates, Hummock and compaction, and barriers and recovery.

## 1. What RisingWave does <!-- ddd-anchor:1-risingwave-%E3%81%AE%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91 -->

RisingWave continuously ingests data from databases or event streams, processes it incrementally with SQL, and serves up-to-date results with low latency. It supports the PostgreSQL wire protocol, so clients can connect using psql or language-specific drivers. The official introduction presents it as a replacement for the combination of Debezium, Kafka, Flink, and a serving database. This guide does not evaluate that claim.

Materialized views update automatically as inputs change. There is no operation equivalent to `REFRESH`. Internal state and view results are stored in object storage.

## 2. Node roles <!-- ddd-anchor:2-%E3%83%8E%E3%83%BC%E3%83%89%E3%81%AE%E5%BD%B9%E5%89%B2 -->

The documentation describes four types of nodes.

- **Frontend (Serving Node)**: A stateless PostgreSQL-compatible node. It accepts client connections and parses, binds, and optimizes SQL. It sends streaming plans to Meta. Batch queries run on Frontend in local mode and on serving worker nodes in distributed mode. Point lookups are an example of local execution; complex queries with multiple joins and aggregations are an example of distributed execution.
- **Compute (Streaming Node)**: Runs the streaming graph and maintains state for aggregations and joins. A node can be dedicated to streaming or serving, or it can do both in hybrid mode, the default.
- **Meta**: Manages metadata for all database objects and deploys streaming jobs to Compute. It initiates barriers and checkpoints, handles recovery, and creates compaction tasks.
- **Compactor**: Compacts LSM-tree storage in the background to speed up reads and reclaim space.

As sizing guidelines, the documentation gives a Compute-to-Compactor ratio of 2:1 (possibly 1:8 for write-heavy workloads) and a Compute-to-Meta ratio of 4:1.

## 3. Hummock, object storage, and the metadata store <!-- ddd-anchor:3-hummock%E3%82%AA%E3%83%96%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8meta-store -->

- **Hummock**: A row-oriented LSM-tree storage engine for tables, materialized views, and streaming state. It keeps a durable copy in object storage such as S3, GCS, or Azure Blob Storage and caches hot data on Compute. Storage and compute are separate, so Compute can scale without increasing storage.
- **LSM tree**: All writes append data, and deletes are represented by tombstones. New data enters L0 and is sorted in L1 and higher levels. See “RisingWave: Hummock storage and compaction” for details.
- **Object storage**: OpenDAL abstracts stores such as S3, GCS, Azure Blob Storage, and MinIO.
- **Metadata store**: Where Meta persists metadata. PostgreSQL, MySQL, and SQLite are available. Frontend retrieves the catalog from Meta and caches it locally.
- The documentation describes large full-table scans as less efficient than with a columnar format, and presents Iceberg as a columnar storage option.

## 4. Sources, tables, materialized views, and sinks <!-- ddd-anchor:4-sourcetable%E3%83%9E%E3%83%86%E3%83%AA%E3%82%A2%E3%83%A9%E3%82%A4%E3%82%BA%E3%83%89%E3%83%93%E3%83%A5%E3%83%BCsink -->

| Scope | Data stored in RisingWave | Query |
| --- | --- | --- |
| Source（`CREATE SOURCE`） | None. Defines a connection to an external system. | Kafka, S3, and Iceberg sources can be queried directly; CDC sources cannot |
| Table (`CREATE TABLE`; can use a connector) | Stores data. Connector-backed tables also track offsets and related metadata. | Yes |
| Materialized view | Stores results | Yes |
| Sink（`CREATE SINK`） | Does not store the result; delivers it continuously to an external system. | No |

- To apply updates and deletions from a CDC system such as PostgreSQL or MySQL, ingest them into a queryable table. With supported connectors, you can define a shared CDC source and create multiple tables from it.
- The diagram uses a materialized view as the upstream input to an external sink. A table or query can also supply input. Which combinations support naming a source directly has not been verified for the target versions and connectors.
- These continuous SQL processes are called streaming jobs.

## 5. Data flow <!-- ddd-anchor:5-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8C -->

1. The client sends SQL to Frontend.
2. Frontend plans batch queries and returns the results. In distributed mode, serving worker nodes execute the fragments in parallel.
3. For streaming queries, Frontend plans the job and passes it to Meta, which assigns actors to Compute nodes. The job backfills historical data and then proceeds with incremental processing as it catches up with its inputs.
4. Updates flow through the streaming graph into the materialized view. `SELECT` returns the latest results.
5. The default barrier interval is 1,000 ms. A consistent checkpoint is finalized once all checkpoint barriers have been collected and their associated state has been persisted. The configured interval does not guarantee when results become visible.
6. After a failure, Meta recreates actors from the last checkpoint. Meta also creates compaction tasks and assigns them to Compactor.

## 6. Deployment environments <!-- ddd-anchor:6-%E5%8B%95%E3%81%8F%E5%A0%B4%E6%89%80 -->

- **Kubernetes**: The RisingWave Operator adds custom resources and requires cert-manager. Use `spec.components` to specify the Meta, Compute, Compactor, and Frontend node groups and `spec.stateStore` to specify object storage such as S3, MinIO, GCS, Azure Blob Storage, Alibaba OSS, or HDFS. With S3, `useServiceAccount: true` can use service-account permissions. For production, the documentation recommends matching CPU and memory requests to their limits.
- **Docker Compose**: The default all-in-one setup runs Frontend, Meta, Compute, and Compactor as threads in one process. `docker-compose-distributed.yml` runs the components as separate processes and uses MinIO as the state store. The default metadata store is PostgreSQL.
- **Hardware requirements**: Compute needs at least 2 cores and 8 GiB (4 cores and 16 GiB or more recommended). Compactor, Meta, and Frontend need at least 1 core and 4 GiB (2 cores and 8 GiB or more recommended). Two Meta nodes, primary and secondary, are recommended. Storage performance strongly affects overall performance; cloud object storage is recommended.

## 7. Implementation example: EKS, S3, and RDS for PostgreSQL on AWS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ekss3rds-for-postgresql -->

This example uses the RisingWave Operator to deploy Frontend, Meta, Compute, and Compactor pods to an EKS managed EC2 node group. It uses S3 for the state store (`spec.stateStore.s3` sets the bucket and Region, and `useServiceAccount` uses the service account’s IAM role) and PostgreSQL for the metadata store, choosing RDS for PostgreSQL. Because RisingWave’s documentation does not specify providers for Kafka or the sink destination, the diagram leaves their hosting locations unspecified.

| Function | Component |
| --- | --- |
| SQL client | Use psql or another client. The Frontend Service type (ClusterIP, NodePort, or LoadBalancer) determines how it is exposed. |
| Frontend・Meta・Compute・Compactor | Pods running on EKS EC2 nodes |
| Hummock and materialized views | Amazon S3 bucket (RisingWave writes under dataDirectory) |
| meta store | RDS for PostgreSQL |
| Source・Sink | External Kafka and output destination (hosting locations unspecified) |
| AWS permissions | IAM role associated with the service account |

AWS operates the EKS control plane and the infrastructure for EC2, S3, and RDS. The customer manages the Kubernetes API, node groups, RisingWave deployments, configuration and updates, data, and permissions. The reviewed sources did not verify using RDS for metadata, using Amazon MSK for Kafka, or the complete list of required IAM permissions. This example combines official sources and has not been tested.

In 3D, RisingWave pods are placed on their worker nodes. The EKS Kubernetes API, IAM, S3, and RDS are shown in separate areas within the same AWS account. The account boundary represents logical ownership. The VPC shown covers EKS workers; RDS’s placement within a VPC has not been verified.

## 8. Implementation example: Distributed Docker Compose in a private data center <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E7%A4%BE%E3%83%87%E3%83%BC%E3%82%BF%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC%E3%81%AE-docker-compose%E5%88%86%E6%95%A3%E6%A7%8B%E6%88%90 -->

This example runs `docker-compose-distributed.yml` on the customer’s servers. Frontend, Meta, Compute, and Compactor run in separate containers. The same Compose configuration includes PostgreSQL and MinIO containers.

| Function | Component |
| --- | --- |
| Frontend・Meta・Compute・Compactor | Containers on the Docker host |
| Hummock | MinIO container (S3-compatible) |
| meta store | PostgreSQL container |
| Source・Sink | External Kafka and output destination (hosting locations unspecified) |

The diagram uses external Apache Kafka as input. The supplied Compose file includes Kafka-compatible Redpanda.

The customer operates the servers, Docker, PostgreSQL, and MinIO. The official guide explains how to start RisingWave with Docker Compose. Production host counts, cross-host container placement, and redundancy have not been verified.

- [RisingWave · Docker Compose](https://docs.risingwave.com/deploy/risingwave-docker-compose)
- [RisingWave · docker-compose-distributed.yml](https://github.com/risingwavelabs/risingwave/blob/main/docker/docker-compose-distributed.yml)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [RisingWave · Architecture](https://docs.risingwave.com/get-started/architecture)
- [RisingWave · What is RisingWave](https://docs.risingwave.com/get-started/intro)
- [RisingWave · Source, Table, MV, and Sink](https://docs.risingwave.com/get-started/source-table-mv-sink)
- [RisingWave · Key concepts](https://docs.risingwave.com/reference/key-concepts)
- [RisingWave · Storage overview](https://docs.risingwave.com/store/overview)
- [RisingWave · Deploy on Kubernetes](https://docs.risingwave.com/deploy/risingwave-kubernetes)
- [RisingWave · Docker Compose](https://docs.risingwave.com/deploy/risingwave-docker-compose)
- [RisingWave · Hardware requirements](https://docs.risingwave.com/deploy/hardware-requirements)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
- [Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_PostgreSQL.html)
