# ClickHouse: Distributed tables and cross-shard queries <!-- ddd-anchor:clickhousedistributed-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E8%B6%8A%E3%81%88%E3%81%AE%E3%82%AF%E3%82%A8%E3%83%AA -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

This page expands on "Shards and Distributed tables" in [ClickHouse architecture overview](reference-clickhouse.md). Building on the previous diagram, [Replication and Keeper](reference-clickhouse-replication.md), which assumes replicas exist within the same shard, it follows how multiple shards are read and written as a single table. The configuration is illustrative and includes no measurements from real environments.

## 2. Cluster definition and Distributed table <!-- ddd-anchor:2-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E5%AE%9A%E7%BE%A9%E3%81%A8-distributed-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB -->

A `Distributed` table takes a cluster name, database, and table as arguments, and optionally a sharding key (`sharding_key`) and `policy_name`. The cluster name refers to an entry in the server configuration file. `remote_servers` lists the hosts and ports (TCP port, usually 9000) of shards and replicas. Distributed DDL with `ON CLUSTER` uses this definition as a template. In the official example, a `Distributed('cluster_2S_1R', 'test', 'test_table', rand())` table is created on a two-shard cluster. `rand()` distributes inserts randomly across shards.

## 3. SELECT: Querying all shards in parallel <!-- ddd-anchor:3-select%E5%85%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E3%81%B8%E4%B8%A6%E5%88%97%E3%81%AB%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B%E3%82%8B -->

In the ordinary read path shown here, SELECT goes to all shards in parallel, using one available replica per shard. `optimize_skip_unused_shards` can skip shards when the sharding key lets the engine rule them out; parallel-replica settings can involve multiple replicas on a shard. Remote table indexes are used when applicable to the query. For example, GROUP BY can aggregate partially on remote servers and send intermediate states to the initiating server. The initiating server merges those states and returns results to the client. Replica selection uses `load_balancing`; replica `priority` defaults to 1, with lower values taking precedence. If a connection fails, the next replica is tried.

As in the official example, stopping the only replica of a shard needed by the query makes the Distributed query fail by default. If another readable replica remains, the query may be able to use it. `skip_unavailable_shards` is disabled by default. Enabling it may produce incomplete results by skipping unavailable shards, but the query errors if it skips every shard without receiving any data.

## 4. INSERT: Sharding key and background sending <!-- ddd-anchor:4-insert%E5%88%86%E6%95%A3%E3%82%AD%E3%83%BC%E3%81%A8%E3%83%90%E3%83%83%E3%82%AF%E3%82%B0%E3%83%A9%E3%82%A6%E3%83%B3%E3%83%89%E9%80%81%E4%BF%A1 -->

INSERT requires `sharding_key`, except when there is only one shard or `insert_distributed_one_random_shard` is enabled. Rows are allocated according to shard weights, which default to 1. In the default background-send path shown here, the initiating server stages blocks on its local disk before sending them. Recording them in the queue does not mean the destination write has completed. Enabling `distributed_foreground_insert` makes the insert wait for writes to the destinations. Distributed's `fsync_*` settings apply to queue durability on the initiating server in background mode; they do not guarantee persistence in the destination MergeTree tables.

## 5. internal_replication and replicated tables <!-- ddd-anchor:5-internalreplication-%E3%81%A8%E8%A4%87%E8%A3%BD%E8%A1%A8 -->

`internal_replication` defaults to `false`, in which case Distributed writes to all replicas and also handles replication. When set to `true`, writes go only to the first healthy replica, and replication is left to the table engine. For `Replicated*MergeTree`, `true` is recommended. The official replica example also sets it to `true` so that data is written to only one replica. For how replication works, see [Replication and Keeper](reference-clickhouse-replication.md).

## 6. Implementation example: Self-managed (Server and Keeper with 2 shards × 2 replicas per shard) <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E9%81%8B%E7%94%A82-%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89-x-%E5%90%84-2-%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB%E3%81%AE-server-%E3%81%A8-keeper -->

An illustrative configuration combining the official shard example (2 shards, 1 replica) and the official replica example (1 shard, 2 replicas). The official documentation does not provide steps for this exact combination, and it is neither a real-world deployment nor a configuration verified to work.

| Function | Component |
| --- | --- |
| Cluster definition | `remote_servers` in the configuration file |
| Distributed table, aggregation | The `Distributed` table on the Server the client connects to |
| Pending sends | Local disk on the same host |
| Shards 1 and 2 | `ReplicatedMergeTree` on each shard (`internal_replication` set to `true`) |
| Keeper | 3 ClickHouse Keeper nodes |

The operator manages the OS, updates, backups, and capacity. Configurations on Kubernetes have not been verified.

- [Horizontal scaling in ClickHouse](https://clickhouse.com/docs/architecture/horizontal-scaling)
- [Replication in ClickHouse](https://clickhouse.com/docs/architecture/replication)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [ClickHouse Distributed table engine](https://clickhouse.com/docs/engines/table-engines/special/distributed)
- [Horizontal scaling in ClickHouse](https://clickhouse.com/docs/architecture/horizontal-scaling)
- [Replication in ClickHouse](https://clickhouse.com/docs/architecture/replication)
