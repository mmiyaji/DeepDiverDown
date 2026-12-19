# Comparing workflow execution platforms <!-- ddd-anchor:%E3%83%AF%E3%83%BC%E3%82%AF%E3%83%95%E3%83%AD%E3%83%BC%E5%AE%9F%E8%A1%8C%E5%9F%BA%E7%9B%A4%E3%81%AE%E9%81%95%E3%81%84 -->

Self-managed options

| Aspect | Temporal | Restate | Cadence |
| --- | --- | --- | --- |
| Features | A durable execution platform built around **Workflows and Activities**. Temporal Service persists Event History | Durable execution for **handlers**, with a Rust server binary in front | An orchestration platform that uses **workflows and activities**. It recovers execution state using event sourcing. |
| Execution model | **History replay**. A worker reconstructs state by replaying deterministic Workflow code against Event History. Replay does not call an Activity again when its result has already been recorded in history. | **Journal replay**. Reuse results already recorded in the journal. If an external action succeeds but the process fails before its result is recorded, a retry can repeat the action. | **Recovery from event history**. Workflow code must be deterministic; replay details after worker recovery were not verified |
| State store | Temporal Service persists Event History. This example uses **PostgreSQL**, with Persistence and Visibility schemas | The server stores state and execution history; the storage format was not verified. Logs are **partitioned** and snapshots use S3-compatible storage | **Cassandra, MySQL, or PostgreSQL**. CockroachDB and TiDB were not verified |
| Scaling | Workers poll a Task Queue. Examples show that adding workers can increase processing capacity. Server-side partitioning has not been verified. | Uses logs and configurable node roles (`admin`, `http-ingress`, `log-server`, `metadata-server`, `worker`). The documented default is 24 partitions. The partition count **cannot be changed after provisioning**; this is distinct from adding nodes or replicas. | Workers long-poll for tasks when they have capacity. Task lists do not need to be registered in advance. Sharding behavior was not verified |
| Deployment and operations | The customer operates Kubernetes and PostgreSQL in this example. Temporal Cloud is out of scope | A self-managed Linux cluster. Restate Cloud details were not verified | Self-managed servers. Availability of a managed version was not verified |
| Search and visibility | Filter workflow executions using the **Visibility** schema from the web UI or CLI | Unverified | One of **Elasticsearch, OpenSearch, or Pinot**, plus Kafka |
| Invocation and SDKs | Build workers with a Temporal SDK. Supported languages were not verified | Invoke via HTTP, Kafka, or code. An idempotency key can deduplicate repeated invocations at the receiving service; this does not deduplicate downstream external side effects. SDKs include TypeScript, Java, Kotlin, Python, Go, Rust, and Ruby. | The official SDKs are Go and Java. Python also appears in the deployment documentation |
| Best uses | Continue long-running processes that call external APIs, such as ordering and payments, after a worker failure | Adds durable execution and **per-key state** to stateless services. | Long-running business workflows with timers, signals, and queries |
| Caveats | Activity retries can **execute the same operation more than once**; make external operations idempotent. Replay and retry are different | A **Virtual Object** allows one write at a time per key. A Workflow's `run` runs once per ID. Configuration details have not been verified. | The parent can receive the **child workflow's completion result** or signal the running child, as documented for the Go SDK. Sticky execution and cross-datacenter replication were not verified. |
| License | Unverified | **BUSL 1.1**, not OSI-defined open source. The server license specifies conditions for publicly offering managed services to third parties. It lists a change date four years after release, after which Apache 2.0 applies. Check SDK licenses separately. | **Apache 2.0**, as stated in the GitHub repository |

Based on official documentation available in November 2026. Items that were not checked are marked as not verified.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Replay history in workers and separate external calls into Activities → **Temporal**
- Add durable execution and per-key state to an existing service, subject to BUSL 1.1 terms → **Restate**
- Use an Apache 2.0 platform on Cassandra, MySQL, or PostgreSQL → **Cadence**
- Protect external operations with **idempotency keys** or deduplication supported by the destination. Event history or journaling alone does not make external operations atomic.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Temporal Event History](https://docs.temporal.io/encyclopedia/event-history)
- [Temporal Activity Definition](https://docs.temporal.io/activity-definition)
- [Temporal Retry Policy](https://docs.temporal.io/encyclopedia/retry-policies)
- [Temporal Visibility setup](https://docs.temporal.io/self-hosted-guide/visibility)
- [Temporal Task Queues](https://docs.temporal.io/task-queue)
- [Restate Durable Execution](https://docs.restate.dev/concepts/durable_execution)
- [Restate Services](https://docs.restate.dev/foundations/services)
- [Restate Clusters](https://docs.restate.dev/operate/clusters)
- [Restate LICENSE](https://github.com/restatedev/restate/blob/main/LICENSE)
- [Cadence Introduction](https://cadenceworkflow.io/docs/concepts/)
- [Cadence Deployment topology](https://cadenceworkflow.io/docs/concepts/topology/)
- [Cadence Task lists](https://cadenceworkflow.io/docs/concepts/task-lists/)
- [cadence-workflow/cadence (GitHub)](https://github.com/cadence-workflow/cadence)
- [Cadence Go child workflows](https://cadenceworkflow.io/docs/go-client/child-workflows)
