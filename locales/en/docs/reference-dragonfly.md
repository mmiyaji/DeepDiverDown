# Basic Dragonfly architecture <!-- ddd-anchor:dragonfly-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Dragonfly is an in-memory data store that supports the Redis and Memcached client protocols. One multithreaded process partitions the key space across thread-owned shards. Check the required commands and behavior for the deployed version; a command count is not a cross-version compatibility guarantee.

[GitHub: dragonflydb/dragonfly](https://github.com/dragonflydb/dragonfly)

## 2. Shared-nothing threads and shards <!-- ddd-anchor:2-shared-nothing-%E3%81%AE%E3%82%B9%E3%83%AC%E3%83%83%E3%83%89%E3%81%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89 -->

Data is split into N shards, with no more shards than threads. Exactly one thread reads and writes each shard, which is selected by a key hash. Threads communicate through messages rather than mutexes on these data structures. A connection stays with one thread for its lifetime. Boost.Fibers provides the execution unit, and the helio library provides the scheduler. The default value of zero for `--proactor_threads` means one thread per CPU core.

[df-share-nothing.md](https://github.com/dragonflydb/dragonfly/blob/main/docs/df-share-nothing.md)、[Server Configuration Flags](https://www.dragonflydb.io/docs/managing-dragonfly/flags)

## 3. Multi-key operations and transactions <!-- ddd-anchor:3-%E3%83%9E%E3%83%AB%E3%83%81%E3%82%AD%E3%83%BC%E6%93%8D%E4%BD%9C%E3%81%A8%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

The connection's fiber coordinates commands across involved shard threads without accessing their data directly. Multi-key commands such as MSET, MGET, and BLPOP, Lua scripts, and multi-command transactions use this design to provide atomicity and strict serializability. The README describes a VLL-based transaction framework and notes additional CPU and latency costs.

[GitHub README](https://github.com/dragonflydb/dragonfly)、[df-share-nothing.md](https://github.com/dragonflydb/dragonfly/blob/main/docs/df-share-nothing.md)

## 4. DashTable

The hash table, DashTable, is based on the Dash paper (Scalable Hashing on Persistent Memory) and uses extendible hashing. A directory points to segments. Each segment has 56 regular buckets and four stash buckets, with 14 slots per bucket and 840 records in total. Splitting a full segment avoids the large reallocations and resulting memory peaks associated with Redis's dictionary. The documentation reports roughly 20 metadata bits per entry versus 64 for Redis. The README reports roughly 30% better idle memory efficiency than Redis; reproduction conditions were not verified.

[dashtable.md](https://github.com/dragonflydb/dragonfly/blob/main/docs/dashtable.md)

## 5. Forkless snapshots <!-- ddd-anchor:5-%E3%83%95%E3%82%A9%E3%83%BC%E3%82%AF%E3%81%AA%E3%81%97%E3%81%AE%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

Snapshots avoid fork and use entry versions, shard epochs, and write hooks. The design documentation distinguishes backup from replication full sync. Current SAVE documentation specifies native Dragonfly format by default, with SAVE RDB as the RDB option. Use `--snapshot_cron` for scheduling and `--dbfilename` and `--dir` to configure the destination. The project's report of no observed memory increase is not a guarantee for a different workload.

[Snapshotting](https://www.dragonflydb.io/docs/managing-dragonfly/snapshotting)、[Server Configuration Flags](https://www.dragonflydb.io/docs/managing-dragonfly/flags)

## 6. io_uring

Linux io_uring is the default, and `--force_epoll=true` switches to epoll. The flag description describes epoll as intended for kernels older than 5.10. A maintainer describes it as the legacy engine, with restrictions such as no SSD tiering. The detailed per-thread I/O loop structure was not verified in the architecture sources consulted.

[Server Configuration Flags](https://www.dragonflydb.io/docs/managing-dragonfly/flags)、[Issue #2729](https://github.com/dragonflydb/dragonfly/issues/2729)

## 7. Replication and clustering <!-- ddd-anchor:7-%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC -->

Attach a replica with `REPLICAOF host port` and promote it with `REPLICAOF NO ONE`. The documentation describes manual failover. On reconnection, use each shard's backlog for partial sync; fall back to full sync if necessary. `--cluster_mode` accepts `yes` and `emulated`. Sentinel and cluster mode details were not verified in the consulted material.

[Replication](https://www.dragonflydb.io/docs/managing-dragonfly/replication)

## 8. License <!-- ddd-anchor:8-%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9 -->

The official license page states that versions from 2.1 use the Dragonfly Source-Available License (DSAL); earlier versions use BSL 1.1. The repository LICENSE.md says commercial terms are required for production above 100 aggregate vCPUs across instances, with no non-production limit. No change date or OSS conversion clause was identified in DSAL. Legal interpretation was not verified.

[License](https://www.dragonflydb.io/docs/about/license)、[LICENSE.md](https://github.com/dragonflydb/dragonfly/blob/main/LICENSE.md)

## 9. Implementation example: self-managed Linux servers with one primary and replica <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-linux-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E5%8D%98%E4%B8%80%E3%83%97%E3%83%A9%E3%82%A4%E3%83%9E%E3%83%AA%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB -->

| Function | Component |
| --- | --- |
| Client | Redis and Memcached clients |
| Connections and I/O | I/O threads in the dragonfly process (io_uring) |
| Data retention | DashTable per shard |
| Persistence | Snapshot on local disk (this example selects RDB format) |
| Replication | Dragonfly replica |

Representative design, not a customer or verified deployment. Recommended hardware and server counts were not verified.
- [Dragonfly SAVE and snapshot formats](https://www.dragonflydb.io/docs/command-reference/server-management/save)
- [Dragonfly documented upgrade and license scope](https://www.dragonflydb.io/docs/managing-dragonfly/upgrading)
