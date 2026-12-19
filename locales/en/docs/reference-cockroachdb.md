# CockroachDB overview: distributed SQL, transactions, range replication, and Pebble <!-- ddd-anchor:cockroachdb-%E3%81%AE%E6%A6%82%E8%A6%81%E5%88%86%E6%95%A3-sql%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%AC%E3%83%B3%E3%82%B8%E8%A4%87%E8%A3%BDpebble -->

Based on official documentation available in November 2026. The material comes from the stable series on docs.cockroachlabs.com. The text does not name a version, but links point to v26.4, which also heads the release list (general availability: October 26, 2026). The patch version was not verified.

## 1. Overview and layers <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E5%B1%A4%E6%A7%8B%E6%88%90 -->

CockroachDB accepts SQL, translates it into key-value (KV) operations, and distributes the resulting data across nodes. The official architecture describes five layers: SQL (translate SQL into KV operations), transactions (atomically update multiple keys), distribution (present replicated ranges as one KV space), replication (synchronously replicate ranges), and storage (read and write disks). Every node accepts SQL and forwards requests it cannot process to the responsible node. PostgreSQL-compatible connectivity and distributed execution through DistSQL were outside the material consulted and were not verified.

- [Architecture overview](https://docs.cockroachlabs.com/docs/stable/architecture/overview) (retrieved November 28, 2026; the page text does not state a version, but its links indicate v26.4).
- [Releases](https://docs.cockroachlabs.com/docs/releases) (retrieved November 28, 2026; v26.4 heads the supported-release table with a general availability date of October 26, 2026. It is not explicitly labeled stable there).

## 2. Transactions <!-- ddd-anchor:2-%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

The default is `SERIALIZABLE`. `READ COMMITTED` uses statement-level snapshots and can retry eligible statements automatically, but not every failure is retried automatically. Raft replicates provisional values as write intents. Intents refer to a transaction record (`PENDING`, `STAGING`, `COMMITTED`, or `ABORTED`). Parallel Commits replicates the `STAGING` record concurrently with the remaining intents. STAGING alone does not imply an implicit commit. On this path, the system acknowledges success only after verifying that all in-flight writes for the same transaction succeeded in the record's epoch and at or below the record's write timestamp. It can then finalize the record and resolve intents. Timestamps use a hybrid logical clock (HLC). Clock skew can affect consistency, so check clock synchronization and the configured maximum offset.

- [Transaction layer](https://docs.cockroachlabs.com/docs/stable/architecture/transaction-layer)

## 3. Ranges and Raft replication <!-- ddd-anchor:3-%E3%83%AC%E3%83%B3%E3%82%B8%E3%81%A8-raft-%E8%A4%87%E8%A3%BD -->

The sorted keyspace is divided into contiguous ranges. A range has three voting replicas by default. The range's Raft group replicates its write log to a majority of voting replicas, and each replica applies the log. With N voters, the group tolerates floor((N−1)/2) replica failures. Node and Availability Zone fault tolerance depends on placement and the surviving quorum. The leaseholder handles range reads and proposes writes, and normally coincides with the Raft leader under leader leases. The historical follower-read path shown here serves eligible reads at or before the closed timestamp once the replica has applied the necessary log. The closed timestamp is a boundary at or before which no new writes can be introduced. This path does not guarantee current-time reads or a fixed failover time.

- [Replication layer](https://docs.cockroachlabs.com/docs/stable/architecture/replication-layer)

## 4. Storage with Pebble <!-- ddd-anchor:4-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8pebble -->

Each node has at least one store. The store uses Pebble, an embedded Go key-value engine based on an LSM tree and inspired by RocksDB. It has one instance for temporary distributed SQL data and another for other data. Each memtable has a WAL, and writes go to the WAL and memtable. SSTs are arranged from L0 to L6 and merge down through compaction. Values are stored as timestamped MVCC versions distinguished by HLC timestamps. Older values are collected after `gc.ttlseconds`, and protected timestamps preserve data needed by backups and changefeeds. Two replicas of the same range never share a node or store.

- [Storage layer](https://docs.cockroachlabs.com/docs/stable/architecture/storage-layer)

## 5. Licensing <!-- ddd-anchor:5-%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9 -->

The documentation says releases from the 24.3.0 release date onward, and 23.1–24.2 patches released after that date, use the CockroachDB Software License. Self-hosted options include paid Enterprise, Enterprise Free (for businesses with annual revenue under USD 10 million; annual renewal and telemetry are required, with community support only), Trial (30 days), and Evaluation. Enterprise Free is limited to the organization's own hardware or cloud account. The official FAQ says that a cluster on which a valid license key has never been entered is throttled to five concurrently open SQL transactions seven days after initialization. The single-node exception for internal, non-production development (`start-single-node`, `demo`) does not establish an exemption for a production single-node cluster. Different terms can apply to an expired key. The exact 24.3.0 date, open-source status, and feature-specific requirements were not verified. Managed CockroachDB Cloud is outside scope except for the documentation's statement that cloud deployments have a valid Enterprise license.

- [Licensing FAQs](https://docs.cockroachlabs.com/docs/stable/licensing-faqs)

## 6. Example deployment: self-managed cluster <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%A7%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

| Function | Component |
| --- | --- |
| Client | SQL client (such as `cockroach sql`) |
| Load-balanced entry point | HAProxy (configuration generated with `cockroach gen haproxy`, TCP mode, port 26257) |
| SQL, transactions, HLC, ranges, leases, and closed timestamps | `cockroach` process (node) |
| Raft follower | Replica on a different node |
| Storage | Pebble store on each node’s local disk |

The customer runs `cockroach start` (using `--join` for three to five nodes), `cockroach init`, certificates (`cockroach cert`), and NTP on their own machines. Ports are 26257 for clients and node-to-node traffic and 8080 for DB Console; run one node per machine. The documentation recommends three nodes to tolerate one node failure, and at least three Availability Zones or Regions to tolerate failures at those levels. This is an illustrative design from official documentation, not a case study or a tested deployment. The diagram shows two nodes for simplicity. Production node counts, `--locality` design, and certificate renewal were not verified.

- [CockroachDB Parallel Commits](https://www.cockroachlabs.com/blog/parallel-commits/)
- [CockroachDB follower reads](https://www.cockroachlabs.com/docs/stable/follower-reads)
