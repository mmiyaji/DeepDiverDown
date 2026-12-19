# Trino: Stages, Tasks, Splits, and Exchange <!-- ddd-anchor:trinostagetasksplit-%E3%81%A8-exchange -->

Based on the official Trino 484 documentation, this traces how a single SQL statement is broken into stages, tasks, splits, drivers, and exchanges for execution. Prerequisite: "Trino Basic Architecture" (the roles of the coordinator and workers).

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: How a SQL statement is planned and executed across the cluster to produce a result.
- The coordinator handles planning and coordination; workers perform the processing (see basic architecture).
- Memory limits and spilling are covered in the next diagram; connector pushdown and dynamic filtering are covered in the one after that.

## 2. Statement and Query <!-- ddd-anchor:2-statement-%E3%81%A8-query -->

- **Statement**: An ANSI-compatible SQL statement (text) sent to Trino.
- **Query**: The execution created by parsing a statement. It includes the distributed plan, stages, tasks, splits, and the connectors involved. A statement is the text; a query is the running process.

## 3. Distributed Plan and Stages <!-- ddd-anchor:3-%E5%88%86%E6%95%A3%E8%A8%88%E7%94%BB%E3%81%A8-stage -->

- A distributed plan is represented as a tree of stages. The root stage collects the output of other stages.
- The coordinator uses stages to model the plan. Workers run the tasks for a stage, not the stage itself.
- `EXPLAIN` (default: `TYPE DISTRIBUTED`) divides the plan into fragments and shows where exchanges occur. Fragments have the following types: `SINGLE` (single node), `HASH` (input distributed by hash), `ROUND_ROBIN`, `BROADCAST` (sent to all nodes), and `SOURCE` (nodes that access input splits). `RemoteSource` indicates an exchange between fragments.

## 4. Splits and Connectors <!-- ddd-anchor:4-split-%E3%81%A8-connector -->

- **Split**: A portion of a larger dataset. Leaf stages read splits from connectors; intermediate stages read the output of other stages.
- The coordinator queries the connector for the list of splits for the target table and tracks which task processes which split.
- In the Iceberg connector, `iceberg.max-split-size` sets the target maximum split size (not a strict upper limit), and `iceberg.split-manager-threads` sets the number of threads used for split generation.

## 5. Tasks, Drivers, and Operators

- **Task**: The execution unit of a stage. Tasks are distributed to workers, process splits, and run multiple drivers in parallel.
- **Driver**: A sequence of operators running in memory. It has one input and one output and is the smallest unit of parallelism in Trino.
- **Operator**: A component that reads, transforms, or outputs data, such as a table scan or a filter that removes rows by a predicate.
- `task.concurrency` is the default local concurrency (a power of two) for parallel operators such as joins and aggregations. `task.max-worker-threads` is the number of threads that process splits (default: twice the number of CPUs). `task.min-drivers` is the target number of leaf splits running on a worker.

## 6. Exchange

- **Exchange**: The mechanism that transfers data across nodes between the stages of a query.
- Tasks write their output to buffers and read the output of other tasks through an exchange client.
- `query.max-hash-partition-count` (default: 100) is the maximum number of partitions for distributed operations such as joins, aggregations, and partitioned window functions.
- Fault-tolerant execution with `retry-policy=TASK` requires a configured exchange manager.

## 7. Scheduling <!-- ddd-anchor:7-%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

- `query.execution-policy` determines the order in which stages are started. `phased` (default) starts stages in sequence to avoid blocking caused by inter-stage dependencies; `all-at-once` starts all stages at once.
- The join distribution setting (`join_distribution_type`) chooses between broadcast, which sends the entire build side to each node, and partitioned, which redistributes both sides by the join keys. The default, `AUTOMATIC`, uses cost estimates for each join and falls back to a hash-distributed join if costs cannot be computed. The choice determines the shape of the exchange.

## 8. Implementation Example: Trino on EKS with Glue Catalog and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-trinoglue-catalogs3 -->

An example using the same configuration as "Trino Basic Architecture." The Trino Helm chart deploys the coordinator pod and worker pods on an EKS EC2 managed node group. The Iceberg connector uses the Glue Data Catalog to resolve metadata locations and reads Iceberg tables in S3. Clients send SQL to the coordinator over a separately configured path.

| Function | Component |
| --- | --- |
| Client (statement) | External Trino CLI |
| Distributed planning and scheduling | Trino Coordinator Pod |
| Connector | Iceberg connector in the coordinator pod and worker pods |
| Tasks, drivers, and exchanges for leaf, intermediate, and root stages | Trino Worker Pods |
| Data source | Iceberg tables on Amazon S3 |

The coordinator uses the Iceberg connector to enumerate splits from metadata stored in S3, then assigns them to tasks in the worker pods. Workers exchange intermediate data over connections between pods. The documentation reviewed here does not verify the details of those network paths.

AWS operates the EKS control plane and the underlying EC2, Glue, and S3 infrastructure. Users manage the Kubernetes API, node groups, Trino deployment, configuration, and upgrades, catalogs, S3 data, and IAM permissions. The diagram is a representative example assembled from official documentation; actual behavior has not been tested. Version compatibility, network paths, and the client exposure method have not been confirmed.

- [Trino on Kubernetes with Helm](https://trino.io/docs/current/installation/kubernetes.html)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Trino S3 file system](https://trino.io/docs/current/object-storage/file-system-s3.html)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Trino · Concepts](https://trino.io/docs/current/overview/concepts.html)
- [Trino · EXPLAIN](https://trino.io/docs/current/sql/explain.html)
- [Trino · Task properties](https://trino.io/docs/current/admin/properties-task.html)
- [Trino · Query management properties](https://trino.io/docs/current/admin/properties-query-management.html)
- [Trino · Cost-based optimizations](https://trino.io/docs/current/optimizer/cost-based-optimizations.html)
- [Trino 484 join distribution properties](https://github.com/trinodb/trino/blob/484/docs/src/main/sphinx/admin/properties-general.md)
- [Trino · Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
