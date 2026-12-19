# Redpanda's Kafka-Compatible Log Platform <!-- ddd-anchor:redpanda-%E3%81%AE-kafka-%E4%BA%92%E6%8F%9B%E3%83%AD%E3%82%B0%E5%9F%BA%E7%9B%A4 -->

This overview follows the Kafka API write path through broker logs, replication, and tiered storage. It is based on the official Redpanda documentation retrieved on November 28, 2026 (docs version 26.3; latest tag at retrieval: v26.3.1).

## 1. Scope and reading guide <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E8%AA%AD%E3%81%BF%E6%96%B9 -->

- Redpanda is an event log platform that clients connect to through the Kafka API. Events go into a Topic, and a Topic is divided into partitions.
- The diagram shows how the components relate. Node counts and placement are illustrative examples.
- Points not described in the retrieved materials are marked "Unverified".

## 2. Kafka API and Thread Model <!-- ddd-anchor:2-kafka-api-%E3%81%A8%E3%82%B9%E3%83%AC%E3%83%83%E3%83%89%E3%83%A2%E3%83%87%E3%83%AB -->

- Producers and Consumers connect through the Kafka API. The two are decoupled, and Consumers read asynchronously.
- The broker uses the Seastar library to pin application threads to CPU cores. Threads communicate by message passing, which avoids context switches and most locking.
- For disk I/O it uses DMA, XFS sparse files, and similar techniques, and a tuner run at startup adjusts settings to match the hardware.

## 3. Raft per Partition <!-- ddd-anchor:3-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%94%E3%81%A8%E3%81%AE-raft -->

- Each partition is one Raft group, with a leader and a number of followers determined by the replication factor. A group of 2f+1 replicas tolerates f replica failures.
- The leader sends a heartbeat every 150 ms. The default for `election_timeout_ms` is 1500 ms.
- For `acks=all` (-1), the leader waits for a Raft majority. Write caching determines whether the acknowledgement also waits for a disk flush (see Section 5).
- The producer chooses a partition. Routing records with the same key depends on the partitioner and partition count. Routing unkeyed records also depends on the client and its configuration; it is not necessarily round-robin. Log order is per partition.

## 4. Controller <!-- ddd-anchor:4-%E3%82%B3%E3%83%B3%E3%83%88%E3%83%AD%E3%83%BC%E3%83%A9%E3%83%BC -->

- Metadata changes, such as creating Topics or users, go through the controller partition. This is a Raft group that includes all brokers.
- Snapshots are enabled by default, and each broker stores them in the controller's log directory.
- This section of the retrieved materials does not mention ZooKeeper or KRaft.

## 5. Local Log <!-- ddd-anchor:5-%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E3%83%AD%E3%82%B0 -->

- Events are appended to log files on disk and replicated to followers.
- For acks=all with write caching disabled, the leader acknowledges after a majority has completed fsync. For user topics with caching enabled, the leader can acknowledge once a majority has replicated the write, before flushing it to disk. Write caching does not apply to transactional data or consumer offset commits.

## 6. Tiered Storage <!-- ddd-anchor:6-%E9%9A%8E%E5%B1%A4%E5%9E%8B%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

- Log segments are offloaded to Amazon S3, Google Cloud Storage, Azure Blob Storage, and similar services. An enterprise license is required.
- The partition leader sequentially uploads segments within the range readable by Consumers (below the last stable offset). Local segments are not deleted until they have been uploaded.
- Records at offsets no longer available locally can still be read through the same Kafka API. The needed log data is fetched from object storage and cached locally.
- `retention.ms` and `retention.bytes` determine retention on the object storage side; there are separate retention settings for local storage.
- Repeatedly enabling and disabling it can cause data gaps. Do not let bucket lifecycle rules delete objects written by Redpanda.

## 7. Console and Licensing <!-- ddd-anchor:7-console-%E3%81%A8%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9 -->

- Redpanda Console is the management UI. Authentication, authorization (RBAC), debug bundle generation, and partition reassignment require an enterprise license key.
- Under the Redpanda Community Edition License, production use is free up to 50 cores combined across all clusters and environments in the organization, without support. Enterprise Edition requires a valid license key. Redpanda 26.3 checks whether each individual cluster exceeds 50 cores; it cannot check the organization-wide total. If a cluster already running 26.3 exceeds the limit without a valid key, it keeps serving without throttling, warns, and blocks the next feature-release upgrade. Upgrading an over-limit 26.2 cluster to 26.3 without a valid key instead causes the first upgraded broker to refuse startup.
- Listed enterprise features (cluster) include Tiered Storage, audit logging, RBAC, Continuous Data Balancing, Leader Pinning, Remote Read Replicas, Shadowing, Iceberg Topics, FIPS, Kerberos, OIDC, and others.
- Redpanda Data, Inc. is the licensor of the source under Business Source License 1.1. Its Additional Use Grant excludes the defined “Streaming or Queuing Service”: a commercial offering where third parties other than employees and individual contractors gain access through an action that directly or indirectly causes the creation of a topic. The Change Date is four years after release, and the Change License is Apache License 2.0. The relationship to the Community Edition License has not been verified here.
- It is treated as a source-available license, not Apache 2.0 open source.

## 8. Implementation Example: 3-Broker Setup on Self-Managed Linux <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-linux-%E4%B8%8A%E3%81%AE-3-%E3%83%96%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%BC%E6%A7%8B%E6%88%90 -->

A setup in a user-managed data center (on-premises) where brokers also serve as the controller and as partition leaders and followers. The diagram is abbreviated to two nodes.

| Function | Component |
| --- | --- |
| Client | Application using the Kafka API |
| Broker, controller, leader | Redpanda broker 1 on a Linux host |
| Follower | Broker 2 |
| Log | Broker local disk |
| Tiered Storage | Object storage (outside the runtime environment) |

Hosts, disks, updates, and buckets are operated by the user. This is a representative example assembled from official materials, not a tested, verified deployment.

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- Configuration and placement of Schema Registry and HTTP Proxy.
- Validation of write acknowledgements in a deployed environment with the selected write-cache profile and client settings.
- The relationship between the Community Edition License and Business Source License 1.1.
- Architecture of the managed offering (Redpanda Cloud).
- The scope of Kafka compatibility for individual clients and tools.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Redpanda architecture](https://docs.redpanda.com/current/get-started/architecture/)
- [Tiered Storage](https://docs.redpanda.com/current/manage/tiered-storage/)
- [Redpanda Licenses and Enterprise Features](https://docs.redpanda.com/current/get-started/licensing/overview/)
- [Licensing](https://docs.redpanda.com/current/get-started/licensing/)
- [Business Source License](https://github.com/redpanda-data/redpanda/blob/dev/licenses/bsl.md)
