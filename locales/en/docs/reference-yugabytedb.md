# YugabyteDB overview: YSQL, YCQL, tablets, Raft, and DocDB <!-- ddd-anchor:yugabytedb-%E3%81%AE%E6%A6%82%E8%A6%81ysqlycql%E3%82%BF%E3%83%96%E3%83%AC%E3%83%83%E3%83%88raftdocdb -->

## 1. Overview and licensing <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9 -->

YugabyteDB is a distributed SQL database that offers PostgreSQL compatibility. The official GitHub repository licenses the database under Apache License 2.0 and the YugabyteDB Anywhere management platform (`managed/`) under Polyform Free Trial License 1.0.0. The default build produces only the Apache-licensed database binaries. Commercial services are also available; their specific offerings were not verified. The product is positioned for cloud-native OLTP.

- [yugabyte-db（GitHub）](https://github.com/yugabyte/yugabyte-db)
- [Tablet splitting](https://docs.yugabyte.com/preview/architecture/docdb-sharding/tablet-splitting/) (retrieved November 28, 2026; source for the tablet splitting discussion in section 4).
- [Colocated tables](https://docs.yugabyte.com/stable/additional-features/colocation/) (retrieved November 28, 2026; source for colocation in section 4. The same preview page redirected to stable).

## 2. Two layers and two APIs <!-- ddd-anchor:2-2-%E5%B1%A4%E6%A7%8B%E9%80%A0%E3%81%A8-api -->

The official documentation divides YugabyteDB into a query layer and a storage layer. The query layer handles YSQL and YCQL, routing reads and writes to the right data. YSQL is a relational API that reuses PostgreSQL’s query layer and supports many PostgreSQL capabilities, including types, stored procedures, triggers, and extensions. YCQL is a semi-relational API derived from Cassandra Query Language. The storage layer is DocDB, a RocksDB-based document store that maintains tablet data.

- [YugabyteDB architecture](https://docs.yugabyte.com/preview/architecture/)

## 3. YB-Master and YB-TServer <!-- ddd-anchor:3-yb-master-%E3%81%A8-yb-tserver -->

YB-Master manages the catalog, coordinates the cluster, and runs background tasks. YB-TServer runs on nodes that host and manage tablets. How YB-Master stores its metadata was not verified in the material consulted.

## 4. Tablets and sharding <!-- ddd-anchor:4-%E3%82%BF%E3%83%96%E3%83%AC%E3%83%83%E3%83%88%E3%81%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0 -->

DocDB divides a table into shards called tablets. A row’s primary key determines its tablet.

- Hash sharding distributes rows by hashing the sharding columns. The hash space is two bytes, allowing up to 64K tablets. With 16 equally sized tablets, each covers 4,096 hash values. Range scans are less suitable. In YSQL, use syntax such as `PRIMARY KEY (customer_id HASH)`; YCQL uses hash sharding by default.
- Range sharding divides sorted primary keys into contiguous ranges. It starts with one tablet and splits as data grows. This supports range scans but can cause hotspots. In YSQL, use syntax such as `ASC`; YCQL does not support this sharding mode.

There are three ways to split tablets. Presplitting sets the number at table creation: for hash sharding use `SPLIT INTO n TABLETS` in YSQL or `WITH tablets` in YCQL, and for range sharding list split points with `SPLIT AT VALUES` in YSQL. Manually split a tablet in a live table with `yb-admin split_tablet <tablet_uuid>`. Merging tablets is not supported; excessive manual splitting can skew tablet sizes and access. Automatic splitting has been enabled by default since 2.18.0 and uses three size thresholds based on tablet counts per node (128 MiB, 10 GiB, and 100 GiB). New hash-sharded tables default to one tablet per node. With colocation, related tables share a parent colocation tablet rather than having one tablet per table; data is replicated according to cluster RF. Configure the cluster default with `ysql_colocate_database_by_default = true` or set colocation for a database with `CREATE DATABASE <name> with COLOCATION = true`. Tables in a colocated database are colocated by default and can opt out with `WITH (COLOCATION = false)`. Colocated tables cannot be split. The documentation recommends not colocating tables with skewed workloads. Internal placement and performance within a colocation tablet were not verified.

- [Sharding data across nodes](https://docs.yugabyte.com/preview/architecture/docdb-sharding/sharding/)

## 5. Transactions <!-- ddd-anchor:5-%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

DocDB provides ACID semantics for single-row updates too. Eligible single-row, single-tablet updates use a fast path that does not need the distributed transaction status tablet. Distributed transactions write provisional records and use Raft to make the commit state durable on the status tablet. Individual tablets may apply the changes later without exposing a partial commit to readers. MVCC uses versions based on the hybrid logical clock (HLC). YSQL also supports explicit row locking; isolation levels and whether READ COMMITTED is enabled depend on version and deployment settings.

- [Distributed transactions overview](https://docs.yugabyte.com/preview/architecture/transactions/transactions-overview/)

## 6. Replication and durability with Raft <!-- ddd-anchor:6-raft-%E3%81%AB%E3%82%88%E3%82%8B%E8%A4%87%E8%A3%BD%E3%81%A8%E8%80%90%E4%B9%85%E6%80%A7 -->

Each tablet has a Raft group, with a leader that replicates writes to followers. Majority log durability is per tablet, distinct from applying data to DocDB and from making a multi-tablet transaction visible. Tolerating f faults requires at least 2f+1 voting replicas, suitable fault-domain placement, and a surviving quorum. Distinguish strongly consistent reads through the leader from follower reads at an allowed historical timestamp. The vendor’s RPO of zero and RTO of about three seconds for a zone outage describe a suitably placed synchronous deployment, not measurements from this example, a general SLA, or an xCluster guarantee.

- [Replication in DocDB](https://docs.yugabyte.com/preview/architecture/docdb-replication/replication/)

## 7. xCluster: asynchronous replication between universes <!-- ddd-anchor:7-xcluster%E3%83%A6%E3%83%8B%E3%83%90%E3%83%BC%E3%82%B9%E9%96%93%E3%81%AE%E9%9D%9E%E5%90%8C%E6%9C%9F%E8%A4%87%E8%A3%BD -->

xCluster asynchronously replicates DocDB WAL between universes. Each stream is unidirectional; adding a reverse stream does not automatically make conflicting writes to the same row safe. Nontransactional mode supports YSQL and YCQL and permits target writes, but parts of a multi-tablet commit may become visible at different times. In YSQL transactional mode, the replicated data is read-only on the target and reads use a consistent snapshot at the replication safe time. Lag depends on replication progress, and asynchronous failover does not guarantee zero RPO. Verify the selected configuration and versions.

- [xCluster replication](https://docs.yugabyte.com/preview/architecture/docdb-replication/async-replication/)

## 8. Example deployment: universe on self-managed servers <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E4%B8%8A%E3%81%AE%E3%83%A6%E3%83%8B%E3%83%90%E3%83%BC%E3%82%B9 -->

| Function | Component |
| --- | --- |
| Client | PostgreSQL and Cassandra drivers |
| Catalog and coordination | YB-Master (three instances) |
| APIs, transactions, tablets, and Raft | YB-TServer |
| WAL and data | Node-local disks (Raft log and DocDB) |
| Replication between universes | xCluster replication to another universe |

The customer manages YB-Master, YB-TServer, operating systems, and disks on their own servers. This official-documentation-based design is illustrative, not a case study or tested deployment. Three instances each of YB-Master and YB-TServer illustrate an RF 3 setup. Zone placement, TLS, authentication, and versions were not verified. Managed YugabyteDB Aeon was outside the sources consulted and is not used in this example.

- [YugabyteDB single-row transactions](https://docs.yugabyte.com/stable/architecture/transactions/single-row-transactions/)
- [YugabyteDB transaction I/O path](https://docs.yugabyte.com/stable/architecture/transactions/transactional-io-path/)
- [YugabyteDB isolation levels](https://docs.yugabyte.com/stable/architecture/transactions/isolation-levels/)
- [YugabyteDB transactional xCluster](https://docs.yugabyte.com/stable/deploy/multi-dc/async-replication/async-replication-transactional/)
