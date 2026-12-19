# Redis: RDB, Multipart AOF, and Recovery <!-- ddd-anchor:redisrdb%E3%83%9E%E3%83%AB%E3%83%81%E3%83%91%E3%83%BC%E3%83%88-aof-%E3%81%A8%E5%BE%A9%E6%97%A7 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

RDB takes point-in-time snapshots. AOF records write operations and replays them to reconstruct the dataset at restart. If both are enabled, Redis uses AOF when restarting. Persistence can also be disabled.

## 2. Internals and Processing <!-- ddd-anchor:2-%E5%86%85%E9%83%A8%E6%A7%8B%E9%80%A0%E3%81%A8%E5%87%A6%E7%90%86 -->

In Redis 7.0 and later, multipart AOF has zero or one base file and zero or more incremental files. A manifest tracks the file set. During rewriting, the parent opens a new incremental file and records updates while the child creates a new base file. On completion, Redis switches to the new manifest. The base is in RDB or AOF format depending on configuration.

## 3. Operations and Constraints <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E3%81%A8%E5%88%B6%E7%B4%84 -->

Forking for BGSAVE or AOF rewrite can cause latency and increase memory use through copy-on-write. The AOF fsync policy changes I/O behavior and how much data can be lost after a failure. RDB and AOF are not backups by themselves; verify separate backup storage and restoration.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

This learning example configures Redis RDB and AOF on one Linux host and saves the data files to local disk. The user manages Redis processes, configuration, authentication, networking, disks, and backups. This example is based on official documentation; it has not been tested in a real deployment.

| Role | Component |
|---|---|
| Client | Redis Protocol Client |
| Processing and Storage | Redis and Local Disk on Linux |
| Configuration and Operations | User-Managed Linux and Redis |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Redis persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
- [Redis replication](https://redis.io/docs/latest/operate/oss_and_stack/management/replication/)
- [INFO](https://redis.io/docs/latest/commands/info/)
