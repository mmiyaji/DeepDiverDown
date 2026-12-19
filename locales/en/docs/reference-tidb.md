# Distributed SQL and HTAP in TiDB <!-- ddd-anchor:tidb-%E3%81%AE%E5%88%86%E6%95%A3-sql-%E3%81%A8-htap -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

TiDB parses and executes SQL, TiKV provides distributed transactional key-value storage, and PD manages Region placement and supplies the timestamp oracle. The TiDB server does not persist the table’s row data itself.

## 2. Data flow <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8C -->

Rows and indexes are encoded as KV keys and divided into Regions, each a contiguous key range. Replicas of a Region form a Raft group and can be placed on distinct TiKV nodes. Region replica count and placement depend on configuration.

TiFlash is optional columnar storage. After a table is configured, a non-voting Raft learner asynchronously replicates its data from TiKV. A read checks that replication has caught up to the requested snapshot before proceeding; asynchronous replication does not mean it returns stale results unconditionally. TiDB may plan reads with TiKV, TiFlash, or both according to configuration, cost, and replica availability.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

A learning setup that uses TiUP Playground on Linux to run TiDB, PD, TiKV, and TiFlash and creates a columnar replica for a selected table. Behavior varies by configuration and component versions; verify it in the intended environment.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

TiUP Playground is a development setup for trying TiDB, PD, TiKV, and TiFlash on one host. Add TiFlash replicas per table. A single-host setup does not demonstrate production fault isolation or availability. This repository did not run or connect to the example.

| Role | Component |
|---|---|
| Client | Customer SQL client |
| Processing and storage | Single-host exploration with TiUP Playground |
| Retention and backups | Customer-managed disks and configuration |

A representative design based on public documentation; this repository did not test it in a live environment.

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [TiDB architecture](https://docs.pingcap.com/tidb/stable/tidb-architecture/)
- [TiDB computing](https://docs.pingcap.com/tidb/stable/tidb-computing/)
- [TiDB storage](https://docs.pingcap.com/tidb/stable/tidb-storage/)
- [TiKV RocksDB overview](https://docs.pingcap.com/tidb/stable/rocksdb-overview/)
- [TiFlash replicas](https://docs.pingcap.com/tidb/stable/create-tiflash-replicas/)
- [TiUP playground](https://docs.pingcap.com/tidb/stable/tiup-playground/)

- [TiFlash consistency and replica placement](https://docs.pingcap.com/tidb/stable/tiflash-overview/)
