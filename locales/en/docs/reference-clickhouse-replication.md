# ClickHouse: Replication and Keeper <!-- ddd-anchor:clickhouse%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8-keeper -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

This document examines "Replicas and Keeper" from [ClickHouse architecture overview](reference-clickhouse.md) in more depth. It traces how the parts created in the previous diagram, [MergeTree parts and sparse indexes](reference-clickhouse-mergetree.md), are replicated to multiple servers in the same shard. Replication applies to tables that use `ReplicatedMergeTree`-family engines. The configuration is illustrative and contains no measurements from real environments. ClickHouse Cloud uses SharedMergeTree, which works differently (§9 of the basic architecture).

## 2. Table identification: Keeper path and replica name <!-- ddd-anchor:2-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%AE%E8%AD%98%E5%88%A5keeper-%E3%81%AE%E3%83%91%E3%82%B9%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB%E5%90%8D -->

`ReplicatedMergeTree` takes the table's path in Keeper (`zoo_path`) and the replica name (`replica_name`) as arguments. The path is unique to the replicated table, and each replica sharing that path has a unique name. Parameters can use substitutions such as `{shard}` and `{replica}`, whose values come from `<macros>` in the configuration (`{database}` and `{table}` are built in). In `ON CLUSTER` DDL, use macro expansion or the default engine arguments instead of specifying a single fixed value for a parameter that must vary by node. In the official example, `ON CLUSTER` creates the table on all nodes, and `ReplicatedMergeTree` also replicates the data.

## 3. INSERT: write locally, replicate later <!-- ddd-anchor:3-insert%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E3%81%AB%E6%9B%B8%E3%81%8D%E3%81%82%E3%81%A8%E3%81%A7%E8%A4%87%E8%A3%BD%E3%81%99%E3%82%8B -->

Replication is asynchronous and multi-master. INSERT and ALTER can be sent to any available server. Data is first written locally on the receiving server and then copied to other replicas, so those replicas may not see new data immediately. By default, INSERT waits for confirmation from one replica; setting `insert_quorum` makes it wait for confirmation from multiple replicas.

A retry can be deduplicated only when deduplication is enabled for both the original INSERT and the retry, the retry reproduces the same block IDs or uses the same deduplication token for the same logical insert, and the relevant entries remain within the configured count and time windows. A retry can create duplicates after the entries expire. If every retry fails, whether the original INSERT was recorded remains unknown.

## 4. Merges: the same steps on each replica <!-- ddd-anchor:4-%E3%83%9E%E3%83%BC%E3%82%B8%E5%90%84%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB%E3%81%A7%E5%90%8C%E3%81%98%E6%89%8B%E9%A0%86 -->

Merges are coordinated. When each replica merges locally, as shown here, it does not need to transfer the resulting part. Under configured conditions such as the age of the replication-log entry and the combined size of the source parts, a replica may fetch a part already merged by another replica instead. Part creation and merging work as described in [MergeTree parts and sparse indexes](reference-clickhouse-mergetree.md).

## 5. Keeper's role and failure behavior <!-- ddd-anchor:5-keeper-%E3%81%AE%E5%BD%B9%E5%89%B2%E3%81%A8%E9%9A%9C%E5%AE%B3%E6%99%82 -->

Keeper stores the metadata for replicated tables. Updates are recorded in the replication log as state transitions. Keeper reaches consensus using Raft; a three-node setup keeps operating if one node fails. It can be used from ZooKeeper clients, but its data format and inter-server protocol are incompatible with ZooKeeper, so the two cannot be mixed in the same cluster. Three or more nodes are recommended for high availability, and dedicated hosts are recommended for production. A single-block INSERT adds about 10 entries to Keeper across multiple transactions.

Without a connection configured for either Keeper or ZooKeeper, replicated tables cannot be created and existing ones are read-only. Even when Keeper is configured, existing replicated tables become read-only if the server cannot connect to it at startup. An INSERT throws an exception if Keeper is unavailable or the interaction fails during the insert. Ordinary local SELECT queries against replicated tables do not consult Keeper at read time, but do not guarantee the latest data. In the official example, after one replica was stopped and another accepted writes, the restarted replica automatically synchronized the missing data from a healthy replica.

## 6. Implementation example: self-managed (two servers and Keeper on Linux hosts) <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E9%81%8B%E7%94%A8linux-%E3%83%9B%E3%82%B9%E3%83%88%E3%81%AE-server-2-%E5%8F%B0%E3%81%A8-keeper -->

This is an illustrative configuration based on the official replication example (1 shard, 2 replicas, 3 Keeper nodes); it is not a real-world deployment or a verified working configuration.

| Function | Component |
| --- | --- |
| Client that sends INSERTs | `clickhouse-client` |
| Replicas A and B | `ReplicatedMergeTree` tables on two hosts (identified in `macros` by `replica`) |
| Merges on each replica | Background merges on each server |
| Keeper | Three ClickHouse Keeper nodes (ports in the official example: 9181 for clients, 9234 between Keeper nodes) |

The added components are `macros` and `zookeeper` in the configuration file. The operator manages the OS, updates, and backups. A Kubernetes-based configuration has not been verified.

- [Replication in ClickHouse](https://clickhouse.com/docs/architecture/replication)
- [ClickHouse Keeper](https://clickhouse.com/docs/guides/sre/keeper/clickhouse-keeper)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [ClickHouse data replication](https://clickhouse.com/docs/engines/table-engines/mergetree-family/replication)
- [ClickHouse replication (shard and replica configuration example)](https://clickhouse.com/docs/architecture/replication)
- [ClickHouse Keeper](https://clickhouse.com/docs/guides/sre/keeper/clickhouse-keeper)
- [ClickHouse architecture overview](https://clickhouse.com/docs/academic_overview)
- [Deduplicating inserts on retries](https://clickhouse.com/docs/concepts/features/operations/insert/deduplicating-inserts-on-retries)
- [MergeTree settings: fetching merged parts](https://github.com/ClickHouse/ClickHouse/blob/master/src/Storages/MergeTree/MergeTreeSettings.cpp)
