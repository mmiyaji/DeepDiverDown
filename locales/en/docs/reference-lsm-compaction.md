# LSM-Tree Flush and Compaction <!-- ddd-anchor:lsm-%E3%83%84%E3%83%AA%E3%83%BC%E3%81%AE%E3%83%95%E3%83%A9%E3%83%83%E3%82%B7%E3%83%A5%E3%81%A8%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow writes from memory to files and then to lower levels in log-structured merge trees (LSM trees), used by write-heavy storage engines such as Cassandra, RocksDB, HBase, and ScyllaDB. This is not lakehouse compaction ([organizing small files](reference-compaction.md)), but both approaches write small units quickly and combine them later. The number and sizes of levels depend on the implementation and configuration; the diagram uses illustrative values. Sources: [RocksDB Wiki - Compaction](https://github.com/facebook/rocksdb/wiki/Compaction), [Apache Cassandra - Compaction](https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/index.html)

## 2. Writes: WAL and MemTable <!-- ddd-anchor:2-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BFwal-%E3%81%A8-memtable -->

In this example, writes append to the WAL (commit log) and update a key-ordered in-memory table (MemTable). Enabling the WAL does not necessarily sync writes to durable storage before acknowledgment. The protection depends on the configuration and the type of failure. Existing SSTables are not updated in place; flush and compaction create new files.

## 3. Flush: MemTable to SSTable <!-- ddd-anchor:3-%E3%83%95%E3%83%A9%E3%83%83%E3%82%B7%E3%83%A5memtable-%E3%81%8B%E3%82%89-sstable-%E3%81%B8 -->

In this example, a trigger such as a size threshold causes the engine to flush a MemTable to disk as an immutable, key-sorted file (SSTable). The key ranges of SSTables created by separate flushes can overlap in the top level (L0).

## 4. Compaction: Merge and Rewrite into Lower Levels <!-- ddd-anchor:4-%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E9%9A%8E%E5%B1%A4%E3%82%92%E4%B8%8B%E3%82%8A%E3%81%AA%E3%81%8C%E3%82%89%E3%81%BE%E3%81%A8%E3%82%81%E7%9B%B4%E3%81%99 -->

As overlapping SSTables accumulate, reads have more files to check. Compaction merges several SSTables in key order and writes new SSTables. It can discard old versions or deletion markers (tombstones) only under the engine's retention rules, for example when doing so does not lose versions needed by active snapshots or expose older values in other files. Leveled compaction keeps ranges non-overlapping within each level from L1 onward and uses larger lower levels. Size-tiered compaction merges SSTables of similar sizes. Rewriting data repeatedly increases write amplification and disk I/O.

## 5. Reads <!-- ddd-anchor:5-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

The diagram simplifies a point lookup for an ordinary Put: check the MemTable, candidate L0 files from newest to oldest, and then lower levels. The read returns a value visible to its snapshot, or no value if an applicable tombstone deletes it. A key Bloom filter can rule out candidates without the point key, but range tombstones may require separate checks. In this leveled example, each level from L1 onward has at most one file whose range can contain the key.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `flush-compact`: write → flush → compact L0 into L1 → compact L1 into L2.
- `lsm-read`: look up a key by checking the MemTable and each level in order.

## 7. Implementation Example: RocksDB Leveled Compaction <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Brocksdb-%E3%81%AE-leveled-compaction -->

Embed RocksDB with a local persistent directory and use leveled compaction for a column family. Key versions live in the LSM tree, and RocksDB's settings and file layout show the names and state.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Application Reading and Writing Key-Value Pairs | Application Process with Embedded RocksDB | Reads and writes key-value pairs with Get and Put. |
| WAL、MemTable | RocksDB Shared WAL and Column-Family MemTable | Keeps a write log on disk and readable working state in the MemTable. |
| L0 SSTables、L1、L2 | SST Files Under the RocksDB Database Path | Key ranges may overlap in L0. Higher-numbered levels organize their files into non-overlapping ranges within each level. |

The following components are added in this implementation.

- RocksDB MANIFEST. Records changes to the files in each level and reconstructs the current version during recovery.

Official documentation

- [RocksDB Wiki - Compaction](https://github.com/facebook/rocksdb/wiki/Compaction)
- [Apache Cassandra - Compaction](https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/index.html)
- [RocksDB Leveled Compaction](https://github.com/meta/rocksdb/wiki/Leveled-Compaction)
- [RocksDB MANIFEST](https://github.com/meta/rocksdb/wiki/MANIFEST)

## 8. Implementation Example: AWS (RocksDB on EC2 and Amazon EBS) <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsrocksdb-on-ec2amazon-ebs -->

Run an application with embedded RocksDB on one Linux Amazon EC2 instance. Mount the filesystem on an Amazon EBS volume in the same Availability Zone and choose a directory on it as the RocksDB database path.

| Function | Component |
|---|---|
| Key-Value Access, Flush, and Compaction | RocksDB Embedded in the EC2 Application |
| MemTable Immediately After a Write | EC2 Application Process Memory |
| WAL, MANIFEST, and SST Files by Level | RocksDB Data Directory on Amazon EBS |
| Block Storage | Amazon EBS Volume Attached to EC2 |

This example enables the WAL and uses `WriteOptions::sync` for writes that must sync the WAL before returning in case of a crash. RocksDB chooses compaction inputs, produces new SSTs, and updates the MANIFEST. Size EBS IOPS and throughput for flush and compaction I/O.

- [RocksDB Leveled Compaction](https://github.com/facebook/rocksdb/wiki/Leveled-Compaction)
- [RocksDB Write Ahead Log](https://github.com/facebook/rocksdb/wiki/Write-Ahead-Log-%28WAL%29)
- [Attaching an Amazon EBS volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

The self-managed example embeds RocksDB in a Linux application process and stores WAL, MANIFEST, and SST files on local disk. In the AWS example, AWS operates the EC2 and EBS infrastructure; you manage the OS, application, database settings, access, backup, and recovery. This is a representative single-host example; redundancy and runtime behavior have not been tested.
