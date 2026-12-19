# ClickHouse architecture overview <!-- ddd-anchor:clickhouse-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope and reading guide <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E8%AA%AD%E3%81%BF%E6%96%B9 -->

ClickHouse is a column-oriented analytical database. For first-time learners, this diagram shows in a single view the layer that receives SQL, the table engines, storage, and distribution and replication across multiple servers. The configuration is illustrative and contains no measurements from real environments.

The following sections go into more detail:

1. [MergeTree parts and the sparse index](reference-clickhouse-mergetree.md): the unit of storage and narrowing the range to read
2. [Replication and Keeper](reference-clickhouse-replication.md): how the same data is held on multiple servers
3. [Distributed tables and cross-shard queries](reference-clickhouse-distributed-query.md): how multiple shards are read as a single table

## 2. Query processing layers <!-- ddd-anchor:2-%E3%82%AF%E3%82%A8%E3%83%AA%E5%87%A6%E7%90%86%E3%81%AE%E5%B1%A4 -->

The engine is broadly divided into three layers: query processing, storage, and integration with external systems. There is also an access layer that handles user sessions and client protocols. ClickHouse is written in C++ and distributed as a single statically linked binary with no dependencies. Clients send SQL and receive results.

## 3. Vectorized columnar execution <!-- ddd-anchor:3-%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB%E5%8C%96%E3%81%95%E3%82%8C%E3%81%9F%E5%88%97%E6%8C%87%E5%90%91%E3%81%AE%E5%AE%9F%E8%A1%8C -->

The execution model is vectorized, similar to MonetDB/X100: operators pass batches of multiple rows (data chunks) at a time rather than one row at a time. This reduces the cost of virtual function calls. The storage format is strictly columnar. On-demand code generation (compilation) is also used.

## 4. Table engines <!-- ddd-anchor:4-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3 -->

An engine is chosen per table and determines how data is stored, read, replicated, and distributed. This diagram covers the following three types.

- `MergeTree` family: stores data on local disk as parts.
- `ReplicatedMergeTree`: adds replication to `MergeTree`.
- `Distributed`: holds no data and acts as the entry point to multiple shards.

## 5. MergeTree storage <!-- ddd-anchor:5-mergetree-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

A `MergeTree` table is a collection of immutable parts. Inserts create new parts, and smaller parts are merged into larger ones in the background. Within each part, rows follow the sort key in `ORDER BY`. The `PRIMARY KEY` used by the sparse index defaults to that sort key; if specified separately, it must be a prefix of the sort key. It does not enforce uniqueness. `index_granularity` defaults to 8,192 rows and sets the maximum rows per granule. With adaptive granules, `index_granularity_bytes` and row size affect the actual row count; a row larger than the byte limit forms a granule by itself. The sparse index stores the first row's key for each granule. Depending on the query predicates, `PARTITION BY` and the sparse primary index can narrow the read ranges. See [MergeTree Parts and Sparse Indexes](reference-clickhouse-mergetree.md).

## 6. Shards and Distributed tables <!-- ddd-anchor:6-%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E3%81%A8-distributed-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB -->

A shard contains one portion of the data and has one or more replicas. The cluster layout is configured in `remote_servers`. A `Distributed` table specifies the cluster, database, table, and optional sharding key. A SELECT normally reads across all shards in parallel. When `optimize_skip_unused_shards` is enabled and the sharding key and query predicates identify the relevant shards, ClickHouse can skip unused shards. Remote servers can perform part of an aggregation and return intermediate states to the initiator. INSERT into a multi-shard table usually requires a sharding key; enable `insert_distributed_one_random_shard` to select one random shard without a sharding key. For background INSERT, the initiator temporarily spools delivery files and forwards them to shards later. This does not guarantee that destination parts already exist or that the data will survive a failure. See [Distributed Tables and Cross-Shard Queries](reference-clickhouse-distributed-query.md).

## 7. Replicas and ClickHouse Keeper <!-- ddd-anchor:7-%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB%E3%81%A8-clickhouse-keeper -->

`ReplicatedMergeTree` replicates a shard's data across multiple replicas. An INSERT sent directly to a replica accepting writes first writes to that replica; the others copy it asynchronously. ClickHouse Keeper stores replica metadata and coordinates replication. It uses Raft and works with ZooKeeper clients. At least three Keeper nodes are recommended for high availability, with dedicated hosts recommended in production. You cannot create replicated tables without configuring a coordination service such as Keeper. If Keeper is unreachable at server startup, replicated tables become read-only. Unavailability or a Keeper interaction error during INSERT raises an exception. An ordinary SELECT against a local replicated table does not use Keeper; this is not a guarantee that the read will succeed through every failure. See [Replication and Keeper](reference-clickhouse-replication.md).

## 8. Implementation example: self-managed cluster (Server and Keeper on Linux hosts) <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E9%81%8B%E7%94%A8%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BClinux-%E3%83%9B%E3%82%B9%E3%83%88%E3%81%AE-server-%E3%81%A8-keeper -->

A representative example in which the user installs ClickHouse Server and Keeper on Linux hosts. This is an illustrative configuration combining the official procedures (the sharding example and the replication example); it is not a real deployment or a verified working configuration.

| Function | Component |
| --- | --- |
| SQL client | `clickhouse-client` |
| SQL parsing and planning, columnar processing, table engines | `clickhouse-server` on each host |
| Distributed table | Table using the `Distributed` engine on the server |
| Replicas within a shard | `ReplicatedMergeTree` tables (identified by the `shard` and `replica` macros) |
| Parts | Local disk on each host |
| ClickHouse Keeper | 3 or more (the official example uses 3; dedicated hosts recommended for production) |

The additional components are configuration files. `remote_servers` defines the cluster (it also serves as the template for `ON CLUSTER` distributed DDL), `macros` specifies `shard` and `replica`, and `zookeeper` specifies the Keeper endpoints. For shards with replicas, set `internal_replication` to `true` so that writes from the Distributed table go to only one replica. The operator manages the OS, updates, backups, and capacity. The official examples cover shard-only and replica-only configurations; configurations combining both, and their sizing, must be designed by each user. Configurations on Kubernetes have not been verified.

- [Horizontal scaling in ClickHouse](https://clickhouse.com/docs/architecture/horizontal-scaling)
- [Replication in ClickHouse](https://clickhouse.com/docs/architecture/replication)
- [ClickHouse Keeper](https://clickhouse.com/docs/guides/sre/keeper/clickhouse-keeper)

## 9. Implementation example: ClickHouse Cloud <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bclickhouse-cloud -->

In ClickHouse Cloud, data is stored in object storage and compute scales automatically. MergeTree-family tables in Cloud run on SharedMergeTree, which replaces ReplicatedMergeTree. Metadata does not need to be copied to all servers; replicas coordinate asynchronously and without a leader through shared storage and Keeper. It can scale to many replicas without adding shards. Multiple compute node groups can also share the same object storage (compute-compute separation).

| Function | Component |
| --- | --- |
| SQL client | Client connecting to the service URL |
| SQL processing, table engines | Compute nodes (replicas) |
| Replication engine | SharedMergeTree |
| Parts | Object storage (isolated per service) |
| Coordination | ClickHouse Keeper |

The ClickHouse Cloud box in the diagram indicates the logical boundary of the service, which includes the compute nodes, SharedMergeTree, object storage, and Keeper. How storage is isolated differs by cloud (AWS: per-service prefixes within a shared bucket; GCP: buckets; Azure: containers). Keeper placement and node count, and the configuration of the internal control plane, have not been verified.

- [ClickHouse Cloud architecture](https://clickhouse.com/docs/cloud/reference/architecture)
- [SharedMergeTree](https://clickhouse.com/docs/cloud/reference/shared-merge-tree)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [ClickHouse architecture overview](https://clickhouse.com/docs/academic_overview)
- [ClickHouse MergeTree table engine](https://clickhouse.com/docs/engines/table-engines/mergetree-family/mergetree)
- [ClickHouse Distributed table engine](https://clickhouse.com/docs/engines/table-engines/special/distributed)
- [ClickHouse data replication](https://clickhouse.com/docs/engines/table-engines/mergetree-family/replication)
- [ClickHouse Keeper](https://clickhouse.com/docs/guides/sre/keeper/clickhouse-keeper)
- [Horizontal scaling in ClickHouse](https://clickhouse.com/docs/architecture/horizontal-scaling)
- [Replication in ClickHouse](https://clickhouse.com/docs/architecture/replication)
- [ClickHouse Cloud architecture](https://clickhouse.com/docs/cloud/reference/architecture)
- [SharedMergeTree](https://clickhouse.com/docs/cloud/reference/shared-merge-tree)
