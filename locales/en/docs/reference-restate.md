# Restate overview: durable execution, journals, service types, and clustering <!-- ddd-anchor:restate-%E3%81%AE%E6%A6%82%E8%A6%81%E8%80%90%E4%B9%85%E5%AE%9F%E8%A1%8C%E3%82%B8%E3%83%A3%E3%83%BC%E3%83%8A%E3%83%AB%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E5%9E%8B%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

Based on official documentation as of November 2026. Details not confirmed are identified as unverified.

## 1. Overview and durable execution <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E8%80%90%E4%B9%85%E5%AE%9F%E8%A1%8C -->

Restate provides durable execution for handlers, which are functions implementing business logic. Restate Server is described as a single Rust binary that acts like a reverse proxy or message broker in front of services. It accepts invocations and journals operations performed through SDK durable steps and their results. Wrap external I/O and nondeterministic operations in supported durable steps. Replay reuses recorded results; if the external operation succeeds but its result has not been recorded when a failure occurs, a retry can repeat the operation. Retry policy is configurable. Invocations can originate from HTTP, Kafka, or code. Calls to the target service with the same idempotency key are deduplicated within the result retention period. That is separate from deduplicating downstream external effects. The server stores state and execution history and passes them with requests, so service processes need not maintain that state themselves. If the service can no longer return journal entries, the server stops that execution and retries on another instance. SDKs include TypeScript, Java, Kotlin, Python, Go, Rust, and Ruby.

The architecture guide describes one processor leader per partition, with optional followers. Only the active leader invokes services. It opens a bidirectional stream to the service endpoint. Embedded RocksDB stores indexes for journals, idempotency metadata, per-key Virtual Object state, and timers. It is rebuilt from the log and is not the source of truth. Workflow IDs, Virtual Object keys, and idempotency keys determine partition assignment through hashing, and ingress forwards to the current leader.

Register service deployments through the UI, CLI, or Admin API (CLI: `restate deployments register <URL>`). Registration checks for incompatible changes to the existing service definition. Adding handlers is allowed; removing or renaming them fails without `--breaking`. New requests go to the latest deployment, while in-flight requests retain their original deployment. For endpoints limited to HTTP/1.1, supply `--use-http1.1`.

- [Durable Execution](https://docs.restate.dev/concepts/durable_execution)
- [Restate Architecture](https://docs.restate.dev/references/architecture) (accessed November 28, 2026)
- [Versioning and deployment registration](https://docs.restate.dev/operate/registration) (accessed November 28, 2026)

## 2. Service types <!-- ddd-anchor:2-%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%81%AE%E5%9E%8B -->

| Type | State | Concurrency |
| --- | --- | --- |
| Service | None | No service-type concurrency limit |
| Virtual Object | Key-value state per key | Only one handler can hold write access per key at a time. Read-only shared handlers can run alongside it. |
| Workflow | State per workflow ID | The main `run` handler runs once per ID. Shared handlers can run concurrently to resolve promises or read state. |

- [Services](https://docs.restate.dev/foundations/services)

## 3. Clusters, logs, and snapshots <!-- ddd-anchor:3-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%AD%E3%82%B0%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

Each partition has a log made up of loglet segments. One loglet is active, and writes replicate to a quorum. The official self-managed example describes tolerating n−1 node failures when the default replication factor is n and at least 2n−1 nodes are deployed. Satisfying log replication requirements is not the same as availability of the whole cluster, which also depends on metadata and processing. Partition processor followers support takeover; adding them does not itself increase log durability. The partition count is fixed after provisioning, separately from adding nodes or replicas. Roles are `admin`, `http-ingress`, `log-server`, `metadata-server`, and `worker`. The metadata server needs 2n+1 nodes to tolerate n failures. Multi-node partition snapshots use shared object storage. This example uses S3-compatible storage; the official guide also lists Google Cloud Storage and Azure Blob Storage. Snapshots support log trimming, adding nodes, and partition takeover, but are distinct from a point-in-time backup of the entire cluster. This example does not cover autoscaling.

- [Clusters](https://docs.restate.dev/operate/clusters)

## 4. License <!-- ddd-anchor:4-%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9 -->

The repository LICENSE uses Business Source License 1.1, with Restate Software, Inc. and Restate GmbH as licensors. It permits production use for internal workflows and excludes offering a public managed service where third parties register and invoke their own services. The Change Date is four years after publication, with Apache License 2.0 as the Change License. BUSL is not open source under the OSI definition. SDK licenses were not verified in the sources checked.

- [LICENSE](https://github.com/restatedev/restate/blob/main/LICENSE)

## 5. Unverified Items <!-- ddd-anchor:5-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- Internal names for partition processor components, such as Invoker, were not listed in the architecture source. The exact journal representation was not verified beyond its presence in RocksDB.
- The details of endpoint discovery during service registration and the server-to-SDK protocol beyond bidirectional streaming were not verified.
- Version-specific features, Restate Cloud details, and performance figures.

## 6. Example: a self-managed Linux cluster <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-linux-%E4%B8%8A%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

| Function | Component |
| --- | --- |
| Client | HTTP client |
| Ingress, execution, replicated logs, history and state, and administration | Restate Server nodes (worker, log-server, http-ingress, and admin roles) |
| Metadata | Nodes with the metadata-server role |
| Handler | Service deployment with an embedded SDK |
| Snapshot | S3-compatible storage |
| External side-effect destination | External APIs and databases |

The user operates Restate and its services on their own servers. This is an illustrative example based on official documentation, not a tested deployment or customer case. The diagram groups components together and does not verify node counts, replication, authentication, or TLS.

- [Restate durable steps](https://docs.restate.dev/develop/python/durable-steps)
- [Restate idempotent invocation](https://docs.restate.dev/services/invocation/clients/typescript-sdk)
- [Restate highly available clusters](https://docs.restate.dev/server/clusters)
- [Restate partition snapshots and backups](https://docs.restate.dev/server/snapshots)
