# TiDB / TiKV: KV, Region, Raft, and MVCC <!-- ddd-anchor:tidb-tikvkvregionraftmvcc -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

TiDB encodes row data and index data as different key-value keys. Row keys contain the table ID and a row handle; index keys contain the index ID and values. Non-unique indexes include a handle to distinguish duplicate values. Check variations for clustered primary keys and the deployed version.

## 2. Data flow <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8C -->

A Region is a contiguous key range with an inclusive start and an exclusive end. Each Region’s Raft group commits its log with a quorum of voting replicas, then each peer applies committed updates to its KV state. Region-log durability is distinct from the outcome of the whole SQL transaction, which follows the applicable transaction protocol. TiDB obtains TSO timestamps and Region routing information from PD and sends storage requests to TiKV. PD does not proxy the SQL data path.

TiKV uses MVCC to manage multiple versions and transaction locks. RocksDB stores data through its write, default, and lock column families, memtables, SSTs, and compaction. Details such as where short values are stored vary by implementation and configuration. The Raft log engine varies by version and setup; do not assume it is always RocksDB. TiFlash asynchronously creates columnar replicas of explicitly configured tables as a non-voting Raft learner. It is not a SQL write target and does not vote on log commits. Reads validate the requested snapshot using the Raft index and MVCC; asynchronous replication does not imply that reads return stale versions.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

An illustrative TiUP Playground setup with TiDB, PD, TiKV, and explicitly enabled TiFlash. The default with one TiKV process does not represent a multi-node production deployment. Validate behavior with the intended configuration and supported version.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Run several TiKV processes on one TiUP Playground host to observe leaders and followers. For example, `tiup playground --db 3 --pd 3 --kv 3` starts multiple instances of each component specified. The default single-TiKV setup does not reproduce this topology. A single host does not isolate machine failures. Plan production node count, disk, replication, monitoring, backups, and networking separately.

| Role | Component |
|---|---|
| Client | Customer SQL client |
| Processing and storage | TiKV storage path in TiUP Playground |
| Retention and backups | Customer-managed disks and configuration |

A representative design based on public documentation; this repository did not test it in a live environment.

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [TiDB architecture](https://docs.pingcap.com/tidb/stable/tidb-architecture/)
- [TiDB computing](https://docs.pingcap.com/tidb/stable/tidb-computing/)
- [TiDB storage](https://docs.pingcap.com/tidb/stable/tidb-storage/)
- [TiKV RocksDB overview](https://docs.pingcap.com/tidb/stable/rocksdb-overview/)
- [TiFlash replicas](https://docs.pingcap.com/tidb/stable/create-tiflash-replicas/)
- [TiUP playground](https://docs.pingcap.com/tidb/stable/tiup-playground/)

- [TiKV Raft and committed log application](https://tikv.org/deep-dive/consensus-algorithm/raft/)
- [TiDB optimistic transaction and PD routing](https://docs.pingcap.com/tidb/stable/optimistic-transaction/)
- [TiFlash replication and read validation](https://docs.pingcap.com/tidb/stable/tiflash-overview/)
