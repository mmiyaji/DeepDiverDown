# Valkey overview: Redis fork, I/O threading, replication, clustering, and persistence <!-- ddd-anchor:valkey-%E3%81%AE%E6%A6%82%E8%A6%81redis-%E3%81%8B%E3%82%89%E3%81%AE%E5%88%86%E5%B2%90io-%E3%82%B9%E3%83%AC%E3%83%83%E3%83%89%E8%A4%87%E8%A3%BD%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E6%B0%B8%E7%B6%9A%E5%8C%96 -->

## 1. Overview and fork history <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E5%88%86%E5%B2%90%E3%81%AE%E7%B5%8C%E7%B7%AF -->

Valkey is an in-memory key-value store. On March 28, 2024, the Linux Foundation announced plans to continue from Redis 7.2.4 under BSD 3-Clause. The fork followed the Redis 7.4 series licensing change to RSALv2 and SSPLv1; Redis 8 and later subsequently added AGPLv3 as an option. AWS, Google Cloud, Oracle, Ericsson, and Snap expressed support. The Linux Foundation hosts its open governance, and the technical committee includes former Redis contributors. See [reference-redis.md](reference-redis.md) for shared topics such as data types, TTL, and eviction. This reference focuses on Valkey.

- [Linux Foundation Launches Open Source Valkey Community](https://linuxfoundation.org/press/linux-foundation-launches-open-source-valkey-community)
- [Valkey FAQ](https://valkey.io/topics/faq/): identifies LF Projects, LLC as the trademark owner and links elsewhere for the reason for the fork
- [Valkey history](https://valkey.io/topics/history/): Redis Ltd. moved from BSD to dual RSALv2 and SSPLv1 licensing in 2024. Many contributors wanted to continue under BSD. The Redis trademark stayed with Redis Ltd., so the project needed a different name. Contributors from Alibaba, Amazon, Ericsson, Google, Huawei, and Tencent helped launch it at the Linux Foundation.

## 2. I/O threads <!-- ddd-anchor:2-io-%E3%82%B9%E3%83%AC%E3%83%83%E3%83%89 -->

Valkey 8.0 overhauled the I/O threading already present in the 7.2 series. Commands execute on the main thread. I/O threads share tasks such as client reads and parsing, response writes, `epoll_wait`, and memory cleanup. The project reports 360,000 to 1.19 million requests/s and mean latency of 1.792 to 0.542 ms in a comparison with 7.2 on AWS EC2 C7g.16xlarge with eight I/O threads, three million keys, 512-byte values, and 650 clients issuing sequential SET operations. The result includes prefetch improvements and does not predict other deployments. Verify io-threads behavior and values for the deployed version.

- [Valkey 8.0 GA](https://valkey.io/blog/valkey-8-ga/)
- [Unlock one million RPS](https://valkey.io/blog/unlock-one-million-rps/)

## 3. Replication <!-- ddd-anchor:3-%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

Replication is asynchronous by default. `WAIT` and `WAITAOF` can request acknowledgement, but even acknowledged writes can be lost on failover. On reconnect a replica sends its replication ID and offset with `PSYNC`. If the primary's backlog covers the gap, it can partially resynchronize; otherwise it needs a full resync. A promoted replica retains the previous ID as a secondary identifier so replicas of the former primary can also attempt partial resynchronization.

During full synchronization, `repl-diskless-sync` is enabled by default and streams the snapshot without writing it to disk. `repl-diskless-sync-delay`, five seconds by default, can batch replicas into the same transfer. On replicas, `repl-diskless-load` has four modes: `disabled` (default), `on-empty-db`, `swapdb`, and `flush-before-load`. From Valkey 8.0, `dual-channel-replication-enabled yes` can transfer the snapshot and changes on separate connections, shifting the update buffer from the primary to the replica. `repl-throttling-enabled` is documented under 9.2. This page does not compare the behavior with Redis.

- [Valkey replication](https://valkey.io/topics/replication/)

## 4. Cluster <!-- ddd-anchor:4-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

The key space is split into 16,384 hash slots, selected by the key's CRC16 modulo 16,384. The hash tag in `{...}` can place related keys in the same slot. Nodes communicate on the client port plus 10,000 by default, configurable with `cluster-port`; ping and pong messages carry failure-detection gossip. A timeout exceeding `NODE_TIMEOUT` leads to PFAIL. Reports from a majority of primaries lead to FAIL, and a replica can be elected to take over. A replica can migrate to a primary that has lost its replicas, subject to `cluster-migration-barrier`.

Valkey 9.0 adds two highlights: server-side atomic slot migration (`CLUSTER MIGRATESLOTS`), recommended by the specification for live resharding, and `cluster-databases`, which allows multiple databases in cluster mode and defaults to one. The full list of restrictions was not verified. This reference does not verify differences from Redis Cluster.

- [Cluster specification](https://valkey.io/topics/cluster-spec/): approximately 80% was retrieved; the final 20,000 characters were not reviewed

## 5. Persistence: RDB and AOF <!-- ddd-anchor:5-%E6%B0%B8%E7%B6%9A%E5%8C%96rdb-%E3%81%A8-aof -->

RDB writes a point-in-time snapshot into one file using rules such as `save 60 1000`; disable it with `save ""`. The append-only file records writes for replay on startup. Valkey uses up to one base file, in RDB or AOF format, plus incremental files, managed by a manifest in the `appenddirname` directory. `appendfsync` supports `always`, `everysec` (default), and `no`. On a truncated tail Valkey normally skips the incomplete final command and loads the file. Corruption in the middle prevents startup; `valkey-check-aof` can repair the file. With both enabled, restart uses AOF. Tool and file names use the `valkey-` prefix. The material consulted did not compare this with Redis 7.0's multipart AOF.

- [Valkey persistence](https://valkey.io/topics/persistence/)

## 6. Redis compatibility and differences <!-- ddd-anchor:6-redis-%E3%81%A8%E3%81%AE%E4%BA%92%E6%8F%9B%E6%80%A7%E3%81%A8%E5%B7%AE -->

Valkey maintains compatibility with Redis OSS 7.2 and earlier OSS releases. It supports RESP2 and RESP3 and existing client libraries can connect without changes. RDB and AOF files from Redis OSS 7.2 are compatible; Redis CE 7.4 or later data files are not. `INFO` returns `redis_version:7.2.4` for compatibility; use `server_name` and `valkey_version` to identify the actual server. Lua's `redis` namespace works, and `server` was added. Modules using the `RedisModule_` API work; new modules can use `ValkeyModule_`. The migration guide lists four methods: copy an RDB file, replicate from Redis into Valkey, use `MIGRATE`, or add a Valkey replica to a cluster and promote it. Functional differences from Redis 8 and later were not verified.

- [Migration from Redis to Valkey](https://valkey.io/topics/migration/)

## 7. Implementation example: Valkey Cluster on Linux with primaries and replicas <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-%E4%B8%8A%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%97%E3%83%A9%E3%82%A4%E3%83%9E%E3%83%AA%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB -->

| Function | Component |
| --- | --- |
| Client | RESP client such as `valkey-cli` |
| I/O and command execution | valkey-server I/O threads and main thread |
| Dataset | Primary memory, split by slot ownership |
| Replication | Valkey replica on a separate host |
| Persistence | RDB and AOF on the primary's local disk |
| Clustering | Primaries divide hash slots; nodes, including primary B, exchange gossip over the cluster bus. |

The operator runs Valkey, the OS, and disks on self-managed servers. This is an illustrative design from official references, not a customer deployment or a tested topology. The diagram reduces the number of primaries to two; production node counts, slot assignments, authentication, and TLS were not verified.
- [Redis license by release family](https://redis.io/legal/licenses/)
- [Valkey 8.0 I/O threading benchmark](https://valkey.io/blog/unlock-one-million-rps/)
- [Valkey connection threading](https://valkey.io/blog/managing-connection-storms-in-valkey-at-scale/)
