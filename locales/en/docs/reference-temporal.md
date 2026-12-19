# Temporal worker failure and replay <!-- ddd-anchor:temporal-%E3%81%AE%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC%E9%9A%9C%E5%AE%B3%E3%81%A8%E3%83%AA%E3%83%97%E3%83%AC%E3%82%A4 -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

A fictional orders API starts a workflow for each order. The workflow schedules a payment activity and completes the order after receiving the result. The diagram separates workflow workers and activity workers.

Sources: [Temporal Event History](https://docs.temporal.io/encyclopedia/event-history) and [Understanding Temporal](https://docs.temporal.io/evaluate/understanding-temporal)

## 2. Tasks and Event History <!-- ddd-anchor:2-%E3%82%BF%E3%82%B9%E3%82%AF%E3%81%A8-event-history -->

A workflow worker processes a workflow task and returns commands such as scheduling an activity to Temporal Service. Temporal Service persists events, and workers poll the corresponding task queues. The architecture diagram groups the two queue routes, while the walkthrough shows representative payment history events.

Sources: [Temporal Event History](https://docs.temporal.io/encyclopedia/event-history) and [Understanding Temporal](https://docs.temporal.io/evaluate/understanding-temporal)

## 3. Worker failure and deterministic replay <!-- ddd-anchor:3-worker-%E3%81%AE%E5%81%9C%E6%AD%A2%E3%81%A8%E6%B1%BA%E5%AE%9A%E7%9A%84%E3%83%AA%E3%83%97%E3%83%AC%E3%82%A4 -->

Workflow worker A stops after Temporal Service records completion of the payment activity. Worker B takes a new task and reconstructs workflow state by replaying code against Event History. Workflow code must be deterministic and issue commands compatible with that history. Completed activity results come from history, so replay does not call the external service again for that completed activity.

Sources: [Temporal Event History](https://docs.temporal.io/encyclopedia/event-history), [Temporal Workflow Definition](https://docs.temporal.io/workflow-definition), and [Understanding Temporal](https://docs.temporal.io/evaluate/understanding-temporal)

## 4. Activity completion and retries <!-- ddd-anchor:4-activity-%E3%81%AE%E5%AE%8C%E4%BA%86%E5%A0%B1%E5%91%8A%E3%81%A8%E5%86%8D%E8%A9%A6%E8%A1%8C -->

If the activity worker stops just after the external payment succeeds, Temporal may not have recorded activity completion. If timeouts and retry policy allow it, the activity runs again. This is separate from replaying workflow history.

Sources: [Temporal Activity Definition](https://docs.temporal.io/activity-definition) and [Temporal Retry Policy](https://docs.temporal.io/encyclopedia/retry-policies)

## 5. Idempotent external payments <!-- ddd-anchor:5-%E5%A4%96%E9%83%A8%E6%B1%BA%E6%B8%88%E3%81%AE%E5%86%AA%E7%AD%89%E6%80%A7 -->

Pass a key that uniquely identifies the payment operation and reuse it on retries. The example payment API contracts to return the original successful result without creating another payment for the same key. External state and the activity completion record are updated separately. Preventing duplicates requires the payment service in this example to honor the same operation key, or an equivalent deduplication mechanism. This is a fictional example and was not tested against a real payment provider.

Sources: [Temporal Activity Definition](https://docs.temporal.io/activity-definition) and [Temporal Retry Policy](https://docs.temporal.io/encyclopedia/retry-policies)

## 6. Example: self-managed Temporal and PostgreSQL <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%B7%B1%E7%AE%A1%E7%90%86-temporal-%E3%81%A8-postgresql -->
Use Temporal Service on Kubernetes with PostgreSQL, and run order and payment workers as separate workloads.

| Functional role | Component in this example |
|---|---|
| Orders API | Orders API using a Temporal SDK |
| Workflow history and task coordination | Temporal Server Frontend, History, and Matching |
| Durable execution history | PostgreSQL persistence schema |
| Workflow and activity task queues | Temporal Server Frontend, History, and Matching |
| Order worker A | Order worker pod A |
| Order worker B | Order worker pod B |
| Payment worker | Payment worker deployment |
| External payment API | External payment API (fictional) |

- **PostgreSQL Visibility schema**, holding records used to filter the workflow execution list in the Web UI or CLI.

The user operates Temporal Server, the orders API, and workers on Kubernetes, with an external PostgreSQL host. The user manages data, backups, access, and workload settings. This is an untested example based on multiple official sources. Verify nodes, database versions, storage, and connectivity for deployment.

The order workers are example pods in the same deployment; reassignment to B is not guaranteed. Configure Persistence and Visibility schemas and obtain payment idempotency from the payment provider's contract.

Official documentation
- [Self-hosted Temporal Service](https://docs.temporal.io/self-hosted-guide)
- [Temporal Visibility setup](https://docs.temporal.io/self-hosted-guide/visibility)
- [Temporal Task Queues](https://docs.temporal.io/task-queue)


## 7. Example: Temporal on Amazon EKS with PostgreSQL on RDS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-eks-%E4%B8%8A%E3%81%AE-temporal-%E3%81%A8-rds-postgresql -->

Run Temporal Server and the order workers on Amazon EKS EC2 nodes. Store history and Visibility separately in RDS for PostgreSQL.

| Function | Component |
| --- | --- |
| Task coordination | Temporal Frontend, History, and Matching on EKS. Order and payment worker deployments poll Frontend. |
| Execution history | Persistence database on RDS for PostgreSQL. |
| Execution search | Separate Visibility database on the same RDS instance. |
| Payments | External payment API outside the cluster. The activity sends the same order-operation key. |

The EKS control plane resides in an AWS-managed VPC. Users manage API access and exposure but do not directly access its servers. AWS operates RDS infrastructure, while users manage data, connectivity, authentication, and backup settings. RDS is independent of the EKS cluster. This example combines official sources and has not been tested. Validate version compatibility, permissions, networking, and backup and restore before deployment.

Specify an external PostgreSQL database using the official Helm chart and apply Persistence and Visibility schemas matching the Temporal Server version. The user operates Kubernetes and Temporal Server; Temporal Cloud is outside this topology. Protect worker-to-Frontend gRPC with TLS and client authentication. Use a dedicated RDS user, TLS, and network restrictions. Worker B is illustrative, not a fixed reassignment destination. Without an operation-key contract with the payment system, activity retries alone do not prevent double charges.

Official documentation

- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [RDS security](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.html)
- [Self-hosted Temporal](https://docs.temporal.io/self-hosted-guide)
- [Official Temporal Helm chart](https://github.com/temporalio/helm-charts/blob/main/README.md)
- [Supported databases for Temporal Visibility](https://docs.temporal.io/self-hosted-guide/visibility)
- [Temporal production deployment checklist](https://docs.temporal.io/self-hosted-guide/production-checklist)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/create-managed-node-group.html)
