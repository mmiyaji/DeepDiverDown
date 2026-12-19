# Redis Data Processing and Storage <!-- ddd-anchor:redis-%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E5%87%A6%E7%90%86%E3%81%A8%E4%BF%9D%E5%AD%98 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Redis works with keys and values in memory and provides commands for data types such as String, Hash, List, Set, and Sorted Set. A data type is separate from its internal encoding; the representation used varies with size, values, configuration, and version.

## 2. Internals and Processing <!-- ddd-anchor:2-%E5%86%85%E9%83%A8%E6%A7%8B%E9%80%A0%E3%81%A8%E5%87%A6%E7%90%86 -->

Memory consumption depends not only on keys and values but also on data structures, buffers, the allocator, and fragmentation. TTL expiration is distinct from eviction at maxmemory. With noeviction, affected writes return an error.

## 3. Operations and Constraints <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E3%81%A8%E5%88%B6%E7%B4%84 -->

Persistence is optional: choose RDB snapshots, AOF, both, or neither. Replication is asynchronous by default, so failures can cause data loss. The sharding of Redis Cluster and the failover of Sentinel are separate mechanisms.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

This learning setup runs a Redis primary and a separate replica process on one Linux host and stores the primary's RDB and AOF on local disk. A single host cannot isolate host failures. The user manages Redis processes, configuration, authentication, networking, disks, and backups. This example is based on official documentation; it has not been tested in a real deployment.

| Role | Component |
|---|---|
| Client | Redis Protocol Client |
| Processing and Storage | Redis and Replica on Linux |
| Configuration and Operations | User-Managed Linux and Redis |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Memory Optimization](https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/memory-optimization/)
- [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
- [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
- [Redis Cluster specification](https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/)
- [Key eviction](https://redis.io/docs/latest/develop/reference/eviction/)
