# Apache Ignite architecture (Ignite 2.18 series) <!-- ddd-anchor:apache-ignite-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3ignite-218-%E7%B3%BB -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Apache Ignite 2.x is an in-memory data grid whose caches are distributed across a cluster of server nodes. The official documentation also describes it as a distributed database with SQL. This diagram follows the Ignite 2.18.0 documentation; §7 distinguishes Ignite 3. It is based on official documentation available in November 2026.

[SQL in Ignite 2](https://ignite.apache.org/docs/ignite2/latest/SQL/sql-introduction)

Sources consulted for §8 (all retrieved November 28, 2026, and describing Ignite 2):

- [Native Persistence](https://ignite.apache.org/docs/latest/persistence/native-persistence)
- [Persistence Tuning](https://ignite.apache.org/docs/latest/perf-and-troubleshooting/persistence-tuning)
- [General Performance Tips](https://ignite.apache.org/docs/latest/perf-and-troubleshooting/general-perf-tips)
- [Network Configuration](https://ignite.apache.org/docs/latest/clustering/network-configuration)

## 2. Partitions and cache modes <!-- ddd-anchor:2-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5%E3%83%A2%E3%83%BC%E3%83%89 -->

Data is divided into partitions (0–1023 by default) distributed among server nodes. The affinity function maps keys to partitions and partitions to nodes. The default is rendezvous hashing. When topology changes, only partitions associated with the joining or departing node move.

- PARTITIONED: Data is distributed among servers. This is suited to large datasets and frequent updates, with capacity growing as nodes are added.
- REPLICATED: Keeps a full copy on every eligible data-bearing server node. This suits small, infrequently updated datasets; those servers can read locally, and capacity is limited to what fits on one node.

[Data Partitioning](https://ignite.apache.org/docs/ignite2/latest/data-modeling/data-partitioning)

## 3. Backups and rebalancing <!-- ddd-anchor:3-%E3%83%90%E3%83%83%E3%82%AF%E3%82%A2%E3%83%83%E3%83%97%E3%81%A8%E3%83%AA%E3%83%90%E3%83%A9%E3%83%B3%E3%82%B9 -->

Backups are disabled by default, configured per cache, and used only with PARTITIONED mode. With two backups, each partition has three copies: one primary and two backups. When the primary node departs, a backup is promoted during partition map exchange (PME). New transactions wait during PME. If the primary and all backups are lost at once, the partition loses its data; the partition loss policy governs how Ignite handles that loss. The details of rebalancing were not verified here.

[Data Partitioning](https://ignite.apache.org/docs/ignite2/latest/data-modeling/data-partitioning)

## 4. Native persistence <!-- ddd-anchor:4-%E3%83%8D%E3%82%A4%E3%83%86%E3%82%A3%E3%83%96%E6%B0%B8%E7%B6%9A%E5%8C%96 -->

For a persistent region, each node keeps its assigned partitions on disk and caches as much as it can in memory. Persistent and nonpersistent regions can coexist. Each partition has a file; backups, indexes, and metadata are also retained. With WAL enabled, updates are appended first, and checkpoints write dirty pages to partition files. WAL modes are FSYNC, LOG_ONLY (default), BACKGROUND, and NONE. The default storage location is `{IGNITE_WORK_DIR}/db`.

[Native Persistence](https://ignite.apache.org/docs/ignite2/latest/persistence/native-persistence)

## 5. SQL

H2 is the default SQL engine; an Apache Calcite-based engine can also be enabled. Clients can use JDBC, ODBC, or native APIs for their language. Ignite implements a subset of DDL for distributed use. Queries on partitioned tables run as map queries on the nodes holding the data, followed by a reduce step that combines the results. Queries on REPLICATED tables use local data. Distributed JOIN behavior was outside the sources checked here.

[SQL in Ignite 2](https://ignite.apache.org/docs/ignite2/latest/SQL/sql-introduction)

## 6. Colocation of data and compute <!-- ddd-anchor:6-%E3%82%B3%E3%83%AD%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%87%E3%83%BC%E3%82%BF%E3%81%A8%E8%A8%88%E7%AE%97 -->

Entries with the same affinity key go to the same partition and therefore the same node, allowing a query over those entries to run on one node. The cache key (PRIMARY KEY for SQL tables) is the default affinity key. Specify a different field with `@AffinityKeyMapped` or SQL's `affinity_key=`. Pass the cache name and a key or partition number to `affinityRun` or `affinityCall` to run work where the data is held; only the result is transferred. Put the task classes on each node's classpath or enable peer class loading. For small datasets, scan queries can be faster.

[Affinity Colocation](https://ignite.apache.org/docs/ignite2/latest/data-modeling/affinity-collocation) / [Colocating Computations With Data](https://ignite.apache.org/docs/ignite2/latest/distributed-computing/collocated-computations)

## 7. How Ignite 3 differs <!-- ddd-anchor:7-ignite-3-%E3%81%A8%E3%81%AE%E9%81%95%E3%81%84 -->

Ignite 3.1.0 is listed as the latest release in the sources consulted, with separate documentation (`/docs/ignite3/`). It lists AIMemory, AIPersist, and RocksDB storage engines and exposes Table API and SQL. This review did not verify Raft use, schema-driven tables, compute behavior, or migration and compatibility with Ignite 2. This diagram does not apply to Ignite 3.

[Ignite 3 documentation](https://ignite.apache.org/docs/ignite3/latest/)

## 8. Example deployment: Self-managed servers <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E7%BE%A4 -->

| Function | Component |
| --- | --- |
| Client | Application (JDBC or native API) |
| Server node | Ignite server nodes (multiple nodes recommended; the sources reviewed do not specify a count) |
| In-memory cache | PARTITIONED / REPLICATED cache |
| Persistence | WAL and partition files on each node's local disk |

This is an illustrative layout, not a verified deployment or implementation. The official documentation recommends testing on a multi-node cluster rather than a single node, and using one node per physical machine. In a virtual environment, placing several server VMs on one host can mean losing their data when that host fails. Nodes must be able to reach one another on the discovery and communication ports (defaults: 47500 and 47100); if a port is unavailable Ignite tries the next 100. Where nodes have multiple addresses, use a setting such as `localAddress` to select the inter-node interface. Mixing IPv4 and IPv6 can split the cluster; if IPv6 is not needed, use `-Djava.net.preferIPv4Stack=true`. The documentation suggests separate data and WAL drives, illustrating data on SSD and the WAL and its archive on HDD. It recommends high-performance SSDs for production. It does not provide a particular node count, bandwidth or firewall requirements, or sizing guidance in the sources reviewed here.
