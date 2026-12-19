# Cadence overview: workflow execution, event history, and task lists <!-- ddd-anchor:cadence-%E3%81%AE%E6%A6%82%E8%A6%81%E3%83%AF%E3%83%BC%E3%82%AF%E3%83%95%E3%83%AD%E3%83%BC%E5%AE%9F%E8%A1%8C%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E5%B1%A5%E6%AD%B4%E3%82%BF%E3%82%B9%E3%82%AF%E3%83%AA%E3%82%B9%E3%83%88 -->

Based on official documentation collected in November 2026.

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Cadence orchestrates distributed applications structured as workflows and activities. Workflows can wait for long periods on timers, accept external events through signals, and expose their internal state through queries. Recovery uses event sourcing, so workflow code must be deterministic. Use activities for external API calls and Cadence APIs to read the current time, sleep, or start threads. With the Go SDK, a parent can receive its child's completion result through a future. Sending an asynchronous signal to a running child is separate from waiting for its result. A failed workflow can restart from the beginning using an exponential-backoff retry policy with settings such as `InitialInterval`, `BackoffCoefficient`, and `MaximumAttempts`. The GitHub repository lists Apache 2.0. The sources checked did not detail history replay after worker recovery.

- [Cadence Introduction](https://cadenceworkflow.io/docs/concepts/)
- [Cadence Workflows](https://cadenceworkflow.io/docs/concepts/workflows/)
- [Cadence Deployment topology](https://cadenceworkflow.io/docs/concepts/topology/) (accessed November 28, 2026)
- [Cadence Service Dependencies](https://cadenceworkflow.io/docs/tech-review/day-0-planning/design/service-dependencies) (accessed November 28, 2026)
- [Cadence Cluster Configuration](https://cadenceworkflow.io/docs/operation-guide/setup/) (accessed November 28, 2026)
- [cadence-workflow/cadence (GitHub)](https://github.com/cadence-workflow/cadence)

## 2. Server services <!-- ddd-anchor:2-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9 -->

The deployment documentation lists these services.

- Frontend: stateless; accepts requests from workers and other clients behind an external load balancer.
- History: coordinates workflow and activity progress and manages workflow state and durable timers.
- Matching: connects workflow and activity tasks to eligible workers. History schedules the tasks.
- Internal Worker (Worker service): runs Cadence's own workflows and activities, such as archival. The dependency guide says it exposes no RPC API and is reachable only through cluster membership. When advanced visibility is enabled, it reads the visibility topic and writes records to the search store in bulk. A system workflow in this service handles history archival by default. It is not shown in the diagram because connection directions were not confirmed.

The diagram infers individual service calls, such as Frontend forwarding to History, from documented roles; those routes were not verified. Confirmed behavior includes workers sending requests to Frontend, History scheduling tasks through Matching, and services using YARPC (gRPC and Thrift) and discovering one another through Ringpop.

The operations guide maps each workflow to a History shard and serializes creation and updates within a shard. Each shard is owned by one History node in a consistent-hash ring. The shard count (`numHistoryShards`) is fixed at cluster creation; changing it requires migration to another cluster. The guide suggests 1K to 16K, including 2K for SQL persistence and 8K for Cassandra. Adding more History nodes than shards leaves some nodes without shard ownership. Ringpop handles shard ownership by default; the optional Shard Manager replaces Ringpop-based ownership and adds an etcd dependency.

- [Cadence Deployment topology](https://cadenceworkflow.io/docs/concepts/topology/) (accessed November 28, 2026)

## 3. Persistence stores <!-- ddd-anchor:3-%E6%B0%B8%E7%B6%9A%E5%8C%96%E3%82%B9%E3%83%88%E3%82%A2 -->

The server requires a persistence store. Cassandra, MySQL, and PostgreSQL have project-provided plugins, schemas, and CI coverage. CockroachDB and TiDB may work through PostgreSQL and MySQL wire compatibility respectively, but the project does not bundle or verify them. Workflow progress is stored as event history.

## 4. Task lists and workers <!-- ddd-anchor:4-%E3%82%BF%E3%82%B9%E3%82%AF%E3%83%AA%E3%82%B9%E3%83%88%E3%81%A8%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC -->

A task list is an internal queue that delivers tasks to workers. When a workflow issues a `ScheduleActivityTask` decision, the service adds the activity task to its task list. When an external event needs to be processed, a decision task reaches a workflow worker (decider) through a decision task list. Task lists require no preregistration, are created on demand, and have no documented count limit in the source.

Workers retrieve tasks by long-polling task lists. Workers poll when ready, but this does not guarantee that they cannot overload. Task delivery uses outbound worker connections, so workers do not open inbound ports for task delivery. The server can limit dispatch rates. Workflow workers receive decision tasks and return decisions; activity workers execute activities and report completion. Workers run in user processes. The project provides official Go and Java SDKs, and the deployment documentation also mentions Python. Sticky execution was not confirmed in the sources checked.

- [Cadence Task lists](https://cadenceworkflow.io/docs/concepts/task-lists/)

## 5. Visibility stores <!-- ddd-anchor:5-%E5%8F%AF%E8%A6%96%E6%80%A7%E3%82%B9%E3%83%88%E3%82%A2 -->

Advanced workflow search uses Elasticsearch, OpenSearch, or Pinot with Kafka. Cross-data-center replication and scheduling appeared in the navigation, but their details were not verified.

## 6. Example: a self-managed Cadence cluster <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E7%BE%A4%E3%81%A7%E3%81%AE-cadence-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

| Function | Component |
| --- | --- |
| Client | Application using a Go or Java SDK, CLI, or HTTP API |
| Frontend | Cadence Frontend behind a load balancer, with multiple instances |
| Workflow coordination | Cadence History |
| Task scheduling and task lists | Cadence Matching |
| Event history persistence | Cassandra cluster; MySQL and PostgreSQL are also options |
| Visibility store | Kafka and Elasticsearch |
| Workflow and activity workers | SDK workers on user-operated application hosts |

The user operates Cadence, its databases, and workers on their own servers. This is an illustrative topology assembled from official documentation, not a case study or tested deployment. Matching's task-list role and the Frontend-to-History route are inferred from documented roles rather than verified as individual links. Node and shard counts, authentication, and TLS were not verified. A managed offering was not confirmed in the sources checked, so this example only covers self-hosting.

- [Cadence Go SDK: child workflows and futures](https://cadenceworkflow.io/docs/go-client/child-workflows)
