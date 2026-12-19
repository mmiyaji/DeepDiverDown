# Comparing in-memory databases <!-- ddd-anchor:%E3%82%A4%E3%83%B3%E3%83%A1%E3%83%A2%E3%83%AA%E3%83%87%E3%83%BC%E3%82%BF%E3%83%99%E3%83%BC%E3%82%B9%E3%81%AE%E9%81%95%E3%81%84 -->

Self-managed (open-source and source-available)

| Aspect | Redis | Valkey | Memcached | Dragonfly | Apache Ignite |
| --- | --- | --- | --- | --- | --- |
| Features | In-memory store with a **rich set of data types** | **Forked from Redis 7.2.4**; under the Linux Foundation and licensed under BSD 3-Clause | **Cache only**; servers do not communicate with one another | Redis-compatible with **one process and multiple threads** | In-memory data grid with **SQL and colocated computation** (2.18 series) |
| Data placement and persistence | In memory; **RDB and AOF** can be enabled individually, together, or neither | In memory, with RDB and AOF (base, incremental files, and manifest) | Normally in-memory and lost on restart; **extstore** can offload values to flash | In memory, with **forkless** snapshots in an RDB-compatible format | In memory, with optional **native persistence** using WAL and partition files |
| Threading and scaling | **Cluster** splits keys across 16,384 hash slots. Check I/O-thread behavior and settings for the Redis version in use. | Commands execute on the **main thread**. Valkey 8.0 overhauled I/O threading; Cluster uses 16,384 hash slots. | Worker threads with centralized locks; distribution uses **client-side hashing** | **One thread per shard** in a shared-nothing design; the default follows the available core count | Keys map to 1,024 partitions by default; adding nodes **increases capacity** |
| Clustering and redundancy | Primary-to-replica replication is **asynchronous**; Sentinel or Cluster handles failover | Asynchronous replication; **atomic slot migration** using `CLUSTER MIGRATESLOTS` in 9.0 | No built-in redundancy; requests for lost items become cache **misses** | Replication via `REPLICAOF`; failover is a **manual procedure** | Backup copies are configured per cache and disabled by default; after primary loss a configured backup is **promoted during partition map exchange (PME)** |
| Compatibility | Redis Serialization Protocol (RESP2 and RESP3); check commands and response formats for the version and connection settings | Compatible with Redis OSS through 7.2; **data files from 7.4 or later are not supported** | Memcached's own text protocol; connection details were not verified here | Supports Redis and **Memcached** client protocols. Check the commands and features used against the deployed version. | JDBC, ODBC, and language-native APIs are available. Redis compatibility is not listed in the Ignite 2 extensions and integrations list or on the Ignite 3 home page. Whether it is offered has not been verified. |
| Best uses | Caching, counters, or leaderboards that benefit from multiple data types | Deployments carrying forward Redis 7.2 workloads and assets | A **simple cache** in front of a database | Using multiple cores with fewer instances | Running **SQL or compute** on the nodes that hold the data |
| Caveats | Memory usage **does not match RSS**. Allow headroom for copy-on-write during a fork. | Check settings such as `io-threads` for the deployed version. For migration from Redis 7.4 or later, check the data format and feature differences. | Warm restart **cannot be combined with extstore** and is not crash-safe | Current **DSAL** guidance requires a commercial license for aggregate production use above **100 vCPUs**; check the terms for the distributed version and use case. | **Ignite 3 is a separate line**, so this table does not apply. Rebalancing has not been verified. |

Managed option

| Aspect | Amazon MemoryDB |
| --- | --- |
| Features | Valkey- and Redis OSS-compatible database with durability from a **Multi-AZ transaction log** |
| Data placement and persistence | All data is held in memory. A write is acknowledged only **after it is persisted to the log**. Snapshots can be retained in S3 for up to 35 days. |
| Threading and scaling | Data is **sharded**. The cluster supports up to 500 nodes; reaching 500 shards requires no replicas. Check applicable quotas. |
| Clustering and redundancy | Each shard has one primary and zero to five replicas. An available replica can be **promoted** if the primary fails. |
| Compatibility | Examples include Valkey 7.2.6, MemoryDB 7.3 (Valkey family), Redis OSS 6.2 series, and MemoryDB 7.1 (Redis OSS 7.0-compatible). Upgrading the engine from Redis OSS to Valkey **cannot be reversed**. |
| Best uses | Use it **as the primary database**, without a separate cache. |
| Caveats | The internal log architecture is **unverified**. Users choose the node type, shard count, and ACLs. Availability in GovCloud and similar environments has not been verified. |

This comparison follows the linked official documentation and does not benchmark performance. Check the versions, commands, and license terms that your use case requires.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Use Redis data types and retain an existing Redis operation → **Redis**
- Keep a Redis 7.2-lineage deployment under a BSD license → **Valkey**
- Cache simple values in front of a database → **Memcached**
- Use multiple cores on one node and a client whose required Redis commands are supported (check license terms) → **Dragonfly**
- Run SQL or compute on data-owning nodes → **Apache Ignite**
- Use an AWS-managed Valkey- or Redis-compatible primary database with managed persistence → **Amazon MemoryDB**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
- [Redis Cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
- [Valkey replication](https://valkey.io/topics/replication/)
- [Migration from Redis to Valkey](https://valkey.io/topics/migration/)
- [Memcached Performance and Efficiency](https://docs.memcached.org/serverguide/performance/)
- [Memcached Extstore](https://docs.memcached.org/features/flashstorage/)
- [Dragonfly GitHub](https://github.com/dragonflydb/dragonfly)
- [Dragonfly License](https://www.dragonflydb.io/docs/about/license)
- [Apache Ignite 2.18 Data Partitioning](https://ignite.apache.org/docs/ignite2/latest/data-modeling/data-partitioning)
- [Apache Ignite 2.18 Native Persistence](https://ignite.apache.org/docs/ignite2/latest/persistence/native-persistence)
- [Amazon MemoryDB core components](https://docs.aws.amazon.com/memorydb/latest/devguide/components.html)
- [Amazon MemoryDB Consistency](https://docs.aws.amazon.com/memorydb/latest/devguide/consistency.html)
- [Redis protocol specification](https://redis.io/docs/latest/develop/reference/protocol-spec/)
- [Valkey atomic slot migration](https://valkey.io/topics/atomic-slot-migration/)
- [MemoryDB engine versions](https://docs.aws.amazon.com/memorydb/latest/devguide/engine-versions.html)
- [MemoryDB service quotas](https://docs.aws.amazon.com/memorydb/latest/devguide/quota-limits.html)
