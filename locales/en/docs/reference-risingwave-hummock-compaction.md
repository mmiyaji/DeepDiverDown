# RisingWave: Hummock storage and compaction <!-- ddd-anchor:risingwavehummock-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%81%A8%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

Using RisingWave’s official documentation, this guide follows state into object storage, through compaction, and back through the read caches. It builds on the architecture and incremental materialized-view update diagrams.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- This guide covers Hummock writes, compaction, reads, and signs that compaction has fallen behind.
- SST file formats, level size ratios, and compaction selection methods have not been verified in the documentation. The diagram is a high-level view of what the sources describe.

## 2. Hummock and the LSM tree <!-- ddd-anchor:2-hummock-%E3%81%A8-lsm-%E3%83%84%E3%83%AA%E3%83%BC -->

- Hummock is a row-oriented LSM-tree storage engine that holds tables, materialized views, and streaming state.
- It keeps a durable copy in object storage such as S3, GCS, Azure Blob Storage, and MinIO, abstracted through OpenDAL.
- Levels run from L0 through L6, sometimes higher. All writes append data, and deletes are recorded as tombstones. SST key ranges can overlap in L0; the level as a whole need not have disjoint key ranges. This does not mean individual SSTs are unsorted. Compaction reorganizes data into higher levels.
- Hummock suits low-latency point lookups, short range scans, and frequent incremental updates such as CDC or upserts. It is less suited to large full-table scans than a columnar format.

## 3. Write path <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%81%AE%E7%B5%8C%E8%B7%AF -->

- Compute accumulates unpersisted changes (dirty state) in memory. It flushes them when the buffer crosses the configured threshold or at a checkpoint.
- At a checkpoint, changed operator state and output results are saved to durable remote storage.
- When the shared buffer fills, state updates stall. Indicators include `blocked at requiring memory` in the Compute logs and Uploader Memory Size staying close to the default 4 GB limit.

## 4. Compaction <!-- ddd-anchor:4-%E3%82%B3%E3%83%B3%E3%83%91%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3 -->

- Meta creates compaction tasks and assigns them to Compactor, then updates metadata when they finish.
- Compaction merges SSTs and rewrites them to higher levels, keeping L0 small. That reduces merging during reads and reclaims unused space.
- Compactor is mainly CPU-intensive and can use relatively little memory (one documented example is 4 CPU cores and 4 GB). The sizing guideline is two Compute cores per Compactor core. Separate hardware guidance gives a minimum of 1 core and 4 GiB for Compactor and recommends at least 2 cores and 8 GiB.

## 5. Reads and caching <!-- ddd-anchor:5-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%A8%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

- On a miss in the executor cache, reads go to storage through the block and metadata caches.
- `Get` performs point lookups, as used for hash aggregation; `Iter` performs range scans, as used for hash joins. Accumulated tombstones and old versions mainly affect `Iter`.
- **Elastic disk cache**: Extends the memory cache onto local NVMe SSD or EBS. It consists of `meta_file_cache` for SST metadata and `data_file_cache` for SST data blocks. It reduces S3 reads and latency. The documentation describes it as a premium feature introduced in v2.3.0; check entitlement for the selected deployment. By default, the cache is not restored after restart, but an option can attempt to recover it.

## 6. Diagnosing bottlenecks <!-- ddd-anchor:6-%E8%A9%B0%E3%81%BE%E3%82%8A%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- **Write stalls**: Writes stop when the L0 sublevel limit is exceeded (301 sublevels against a limit of 300 in the guide’s example). Check `rw_hummock_compaction_group_configs`’s `active_write_limit` and Hummock Manager > Write Stop Compaction Groups in Grafana. Check whether Compactor CPU is saturated, consider adding compaction capacity, and investigate object storage issues.
- **Retained tombstones and old versions**: A large gap between `safe_epoch`, `min_pinned_epoch`, and `max_committed_epoch` can indicate that compaction is unable to reclaim versions newer than `min_pinned_epoch`. Long-running batch queries can contribute to this; check using `SHOW PROCESSLIST;`. On the Hummock (Read) dashboard, high `skip_delete` and `skip_multi_version` readings under Iter Keys flow are signs of compaction lag.

## 7. Implementation example: EKS and S3 on AWS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ekss3 -->

This uses the same AWS architecture as “RisingWave basic architecture.” Compute pods hold the shared buffer and read caches, Compactor pods read and rewrite SSTs in S3, and the Meta pod creates tasks.

| Function | Component |
| --- | --- |
| State writes, shared buffer, reads, and caches | Compute pod (memory on the EC2 node; use of a disk cache is unverified) |
| Compaction task creation and write-stall decisions | Meta Pod |
| Compaction | Compactor Pod |
| SSTs in L0, L1, and higher levels | Amazon S3 |
| Metadata | RDS for PostgreSQL (added in this implementation) |

The customer manages the S3 bucket. Compactor and Compute need S3 access. The diagram combines official sources into an example; actual behavior has not been tested. Node sizing, Compactor count, and S3 request performance have not been verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [RisingWave · Storage overview](https://docs.risingwave.com/store/overview)
- [RisingWave · Architecture](https://docs.risingwave.com/get-started/architecture)
- [RisingWave · Data persistence](https://docs.risingwave.com/reference/data-persistence)
- [RisingWave · Specific bottlenecks](https://docs.risingwave.com/performance/specific-bottlenecks)
- [RisingWave · Elastic disk cache](https://docs.risingwave.com/get-started/disk-cache)
- [RisingWave · Hardware requirements](https://docs.risingwave.com/deploy/hardware-requirements)
