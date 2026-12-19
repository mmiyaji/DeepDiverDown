# Trino: Memory Management and Spill <!-- ddd-anchor:trino%E3%83%A1%E3%83%A2%E3%83%AA%E7%AE%A1%E7%90%86%E3%81%A8%E3%82%B9%E3%83%94%E3%83%AB -->

Using the Trino 484 official documentation, follow how query memory is counted, what happens when a limit is exceeded, and what spilling changes. This topic builds on “Trino: Stages, Tasks, Splits, and Exchanges,” where tasks and operators run on workers.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- The scope is operator memory tracking on workers, limits, spill, and behavior when memory is exhausted.
- Join, aggregation, sort, and window-function operators hold intermediate results in memory. Large inputs can reach memory limits.
- The official documentation calls spill a legacy feature and recommends fault-tolerant execution instead (`retry-policy=TASK` with an exchange manager).

## 2. User Memory and Limits <!-- ddd-anchor:2-%E3%83%A6%E3%83%BC%E3%82%B6%E3%83%BC%E3%83%A1%E3%83%A2%E3%83%AA%E3%81%A8%E4%B8%8A%E9%99%90 -->

- `query.max-memory` (20 GB by default): Per-query user memory limit across the cluster. Trino sums usage across workers and terminates a query that exceeds the limit.
- `query.max-memory-per-node` (30% of maximum heap by default): User memory limit for a single query on one worker.
- `memory.heap-headroom-per-node` (30% of maximum heap by default): Headroom in the JVM heap for allocations Trino does not track.
- On each node, `query.max-memory-per-node` and `memory.heap-headroom-per-node` together must be less than the JVM maximum heap.
- These limits do not apply to queries with task-level retries (`retry-policy=TASK`).

## 3. Revocable Memory and Spill <!-- ddd-anchor:3-%E5%8F%96%E3%82%8A%E6%B6%88%E3%81%97%E5%8F%AF%E8%83%BD%E3%83%A1%E3%83%A2%E3%83%AA%E3%81%A8%E3%82%B9%E3%83%94%E3%83%AB -->

- Spill writes intermediate results from supported operators to disk to reduce memory held during execution. It does not raise or bypass any applicable memory limit. A query may still fail if it exceeds such a limit or runs out of memory during readback.
- Spillable memory is revocable: if the memory manager revokes it, the operator writes intermediates to disk and processes them later.
- `query.max-total-memory` (by default, twice `query.max-memory`) is the cluster-wide limit including revocable memory. It must exceed `query.max-memory`.

## 4. Spill-Supported Operators and Settings <!-- ddd-anchor:4-%E3%82%B9%E3%83%94%E3%83%AB%E3%81%AE%E5%AF%BE%E8%B1%A1%E3%81%A8%E8%A8%AD%E5%AE%9A -->

- **Joins**: Spill build-side partitions to disk, then read them back one at a time. If the data is evenly distributed, peak memory can drop to the largest partition, about `1 / task.concurrency` of the build side.
- **Aggregations**: Spill intermediate aggregate results, then read them back and combine them.
- **ORDER BY**: Spill partially sorted data, then merge the results.
- **Window Functions**: Spill interim results and merge them when memory is available. This may not help, for example, if a single window is extremely large.
- Key settings: `spill-enabled` (default `false`), `spiller-spill-path` (required when spill is enabled; use a comma-separated list for multiple disks), `max-spill-per-node` (default 100 GB), `query-max-spill-per-node` (default 100 GB), `aggregation-operator-unspill-memory-limit` (default 4 MB), `spill-compression-codec`, and `spill-encryption-enabled`.

## 5. When Memory Runs Low <!-- ddd-anchor:5-%E3%83%A1%E3%83%A2%E3%83%AA%E3%81%8C%E8%B6%B3%E3%82%8A%E3%81%AA%E3%81%84%E3%81%A8%E3%81%8D -->

- `query.low-memory-killer.policy` (default `total-reservation-on-blocked-nodes`) determines which query to terminate if memory runs low. Choices include `none` (do not terminate queries), `total-reservation` (the query using the most memory overall), and `total-reservation-on-blocked-nodes` (the query using the most memory on blocked nodes). It applies only when `retry-policy` is `NONE` or `QUERY`.
- Without task-level retries, exceeding an applicable query limit across the cluster or on one node terminates the query. TASK retry mode has a separate policy for selecting tasks to terminate under memory pressure.

## 6. Caveats <!-- ddd-anchor:6-%E6%B3%A8%E6%84%8F%E7%82%B9 -->

- Spill does not guarantee completion for a memory-intensive query. It can still run out of memory while reading data back from disk.
- Disk I/O can become a bottleneck, making a spilling query much slower than an in-memory execution.
- Avoid using the system drive that holds the JVM or logs. Trino uses spill locations as independent disks, so RAID is not required. Monitor disk saturation at those locations.
- Spill encryption and compression consume CPU. The official documentation suggests considering a lower `memory-revoking-threshold` when encryption is enabled.

## 7. Implementation example: Trino on EKS with Glue Catalog and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-trinoglue-catalogs3 -->

An example using the same configuration as "Trino Basic Architecture." The Trino Helm chart deploys the coordinator pod and worker pods on an EKS EC2 managed node group. The Iceberg connector uses the Glue Data Catalog to resolve metadata locations and reads Iceberg tables in S3. Clients send SQL to the coordinator over a separately configured path.

| Function | Component |
| --- | --- |
| Operators, User Memory, and Revocable Memory | JVM Heap of Trino Worker Pods |
| Memory Limits | Coordinator and Worker Configuration Files (Set in Helm Values) |
| Low-Memory Query Termination | Trino Coordinator Pod |
| Spill Location | Local Disk on EC2 Nodes Running Workers |

The documentation examined does not specify how to mount EKS node-local disks in worker pods for `spiller-spill-path`, for example with emptyDir or a host disk. Avoiding the system drive still applies (Section 6). This example uses disks on nodes running workers.

AWS operates the EKS control plane and the underlying EC2, Glue, and S3 infrastructure. Users manage the Kubernetes API, node groups, Trino deployment, configuration, and upgrades, catalogs, S3 data, and IAM permissions. The diagram is a representative example assembled from official documentation; actual behavior has not been tested. Version compatibility, network paths, and the client exposure method have not been confirmed.

- [Trino on Kubernetes with Helm](https://trino.io/docs/current/installation/kubernetes.html)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Trino S3 file system](https://trino.io/docs/current/object-storage/file-system-s3.html)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Trino · Resource management properties](https://trino.io/docs/current/admin/properties-resource-management.html)
- [Trino · Spilling to disk](https://trino.io/docs/current/admin/spill.html)
- [Trino · Spilling properties](https://trino.io/docs/current/admin/properties-spilling.html)
- [Trino · Query management properties](https://trino.io/docs/current/admin/properties-query-management.html)
