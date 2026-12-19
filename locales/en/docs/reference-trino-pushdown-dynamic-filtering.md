# Trino: Pushdown and Dynamic Filtering <!-- ddd-anchor:trino%E3%83%97%E3%83%83%E3%82%B7%E3%83%A5%E3%83%80%E3%82%A6%E3%83%B3%E3%81%A8-dynamic-filtering -->

Based on the official Trino 484 documentation, this page covers two mechanisms for reducing the amount of data read: connector pushdown and dynamic filters built at runtime. It assumes familiarity with “Trino: Stages, Tasks, Splits, and Exchange” (splits and stages) and “Trino: Memory Management and Spilling” (the build side of a join is held in memory).

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: mechanisms that reduce the amount of data read from the data source and the number of splits.
- Pushdown is decided during planning. Dynamic filter assignments are made during optimization, but their values are collected while the join’s build side is processed.
- Support for both varies by Connector.

## 2. Types of pushdown <!-- ddd-anchor:2-%E3%83%97%E3%83%83%E3%82%B7%E3%83%A5%E3%83%80%E3%82%A6%E3%83%B3%E3%81%AE%E7%A8%AE%E9%A1%9E -->

Trino can delegate part of a query to the connected data source. Support depends on the Connector and the data source.

- **Predicate**: filters rows using conditions such as `WHERE`. When pushdown succeeds, `EXPLAIN` no longer shows the `ScanFilterProject` for that condition.
- **Projection**: reads only the columns the query uses. When pushdown succeeds, only the required columns appear in `TableScan`.
- **Dereference**: reads only the specified fields within a `ROW` type. This is a finer-grained form of projection.
- **Aggregation**: runs aggregate functions such as `count` on the Connector side. When pushdown succeeds, `Aggregate` disappears from the plan. `ROLLUP`, `CUBE`, `GROUPING SETS`, and similar constructs are not eligible.
- **Join**: delegates joins between tables in the same catalog to the data source. This requires that the join condition can be pushed down.
- **LIMIT**: pushes down a `LIMIT` without ordering, reducing the data transferred to Trino.
- **Top-N**: pushes down `ORDER BY` and `LIMIT` so that only the top N rows are returned. When pushdown succeeds, `TopN` disappears from the plan.

## 3. Differences between Connectors <!-- ddd-anchor:3-connector-%E3%81%94%E3%81%A8%E3%81%AE%E9%81%95%E3%81%84 -->

- The Connector determines whether pushdown is possible. The Iceberg Connector has settings for projection pushdown (`iceberg.projection-pushdown-enabled`, default `true`) and `iceberg.domain-compaction-threshold` (default 1000), which compacts large predicate lists.
- Join reordering (`join_reordering_strategy`) and join distribution (`join_distribution_type`), which controls where the build side is sent, are separate settings. Both use connector table statistics. When costs cannot be computed, `AUTOMATIC` reordering falls back to `ELIMINATE_CROSS_JOINS`, while `AUTOMATIC` distribution falls back to a hash-distributed join.

## 4. How Dynamic Filtering works <!-- ddd-anchor:4-dynamic-filtering-%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

- Used in selective joins to avoid reading data that the join would discard. Enabled by default.
- As the engine processes the build side of the join (the right side of the plan), it collects candidate join-key values.
- **Broadcast join**: the collected conditions are pushed down to the local scan on the probe side (left side). The conditions are also sent to the Coordinator and used to prune splits. The Hive Connector calls this dynamic partition pruning.
- **Partitioned join**: the Coordinator distributes the conditions to Workers, which apply them to the probe-side scan.

## 5. Where filters apply and supported joins <!-- ddd-anchor:5-%E9%81%A9%E7%94%A8%E5%85%88%E3%81%A8%E5%AF%BE%E5%BF%9C%E3%81%99%E3%82%8B%E7%B5%90%E5%90%88 -->

- Filters can apply to probe-side table scans—including connector-side pruning such as skipping ORC stripes or Parquet row groups—and to split enumeration by the coordinator.
- Supported joins are inner and right joins with `=`, `<`, `<=`, `>`, `>=`, or `IS NOT DISTINCT FROM` conditions, and semi-joins using `IN`.
- Dynamic filtering can be used when the planner creates a filter and the connector supports applying it at the relevant destination. Statistics can help select a small, selective build side, making pruning more useful; a reduction in reads is not guaranteed.

## 6. Configuration and verification <!-- ddd-anchor:6-%E8%A8%AD%E5%AE%9A%E3%81%A8%E7%A2%BA%E8%AA%8D -->

- `enable-dynamic-filtering` (`enable_dynamic_filtering` as a session property) enables or disables dynamic filtering.
- The distinct-value set is bounded by `dynamic-filtering.max-distinct-values-per-driver` and `dynamic-filtering.max-size-per-driver`. If those thresholds are exceeded, Trino can collect per-column min/max values when the type is supported and the row count is within `dynamic-filtering.range-row-limit-per-driver`. A range is less precise than a distinct-value set. If the type or row-count condition is not met, that range cannot be used for pruning. Broadcast joins and fault-tolerant execution collect before build-side partitioning and use `dynamic-filtering.*`. Partitioned joins without fault-tolerant execution collect after partitioning and use `dynamic-filtering.partitioned.*`.
- In the Iceberg Connector, `iceberg.dynamic-filtering.wait-timeout` (default 1s) sets how long split generation waits for dynamic filters to complete.
- `EXPLAIN` shows dynamic filter assignments on join nodes and the conditions on scans. `EXPLAIN ANALYZE` reports dynamic filter statistics for scans.
- Limitations: min/max collection does not support `DOUBLE`, `REAL`, or unordered types. `IS NOT DISTINCT FROM` does not support `DOUBLE` or `REAL`.

## 7. Implementation example: Trino on EKS with Glue Catalog and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-trinoglue-catalogs3 -->

An example using the same configuration as "Trino Basic Architecture." The Trino Helm chart deploys the coordinator pod and worker pods on an EKS EC2 managed node group. The Iceberg connector uses the Glue Data Catalog to resolve metadata locations and reads Iceberg tables in S3. Clients send SQL to the coordinator over a separately configured path.

| Function | Component |
| --- | --- |
| SQL | External Trino CLI |
| Optimizer, split enumeration, and dynamic filter distribution | Trino Coordinator Pod |
| Connector | Iceberg connector in the coordinator pod and worker pods |
| Probe-side scans and join build side | Trino Worker Pods |
| Data source and statistics | Iceberg tables and metadata on Amazon S3 |

The sources reviewed do not specify where the Iceberg connector’s table statistics are stored or which settings govern their use. This example depicts them alongside the tables and metadata on S3; it does not establish whether Glue stores them.

AWS operates the EKS control plane and the underlying EC2, Glue, and S3 infrastructure. Users manage the Kubernetes API, node groups, Trino deployment, configuration, and upgrades, catalogs, S3 data, and IAM permissions. The diagram is a representative example assembled from official documentation; actual behavior has not been tested. Version compatibility, network paths, and the client exposure method have not been confirmed.

- [Trino on Kubernetes with Helm](https://trino.io/docs/current/installation/kubernetes.html)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Trino S3 file system](https://trino.io/docs/current/object-storage/file-system-s3.html)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Trino · Pushdown](https://trino.io/docs/current/optimizer/pushdown.html)
- [Trino · Dynamic filtering](https://trino.io/docs/current/admin/dynamic-filtering.html)
- [Trino 484 dynamic filter thresholds](https://github.com/trinodb/trino/blob/484/docs/src/main/sphinx/admin/dynamic-filtering.md#dynamic-filter-collection-thresholds)
- [Trino 484 join distribution properties](https://github.com/trinodb/trino/blob/484/docs/src/main/sphinx/admin/properties-general.md)
- [Trino · Cost-based optimizations](https://trino.io/docs/current/optimizer/cost-based-optimizations.html)
- [Trino · Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
