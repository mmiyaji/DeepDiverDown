# DuckDB: Storage Format and Memory Management <!-- ddd-anchor:duckdb%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E5%BD%A2%E5%BC%8F%E3%81%A8%E3%83%A1%E3%83%A2%E3%83%AA%E7%AE%A1%E7%90%86 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This document traces the layout of a DuckDB database file, the write path (WAL and checkpoint), and how memory is managed and data is spilled to disk. It covers how the execution engine from the previous diagram, "Vectorized Execution and Parallelism," reads and writes data and uses memory. The figures are as stated in the DuckDB 2.0 documentation and can be changed through configuration.

## 2. Single File and Row Groups <!-- ddd-anchor:2-%E5%8D%98%E4%B8%80%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E8%A1%8C%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97 -->

A persistent database is stored in a single file. The file begins with a header containing a checksum, the magic bytes `DUCK`, and a version. Data is divided into row groups (the unit of horizontal partitioning), with a default of 122,880 rows each. Compression and parallel processing are based on row groups. The file is handled in fixed-size blocks, with a default size of 262,144 bytes (256 KiB). The block size is specified when a new file is created and cannot be changed for an existing file.

Each row group has a column segment for each column. Unlike Parquet, columns are divided into fixed-size blocks, so data can be updated in place and blocks can be reused without fragmentation.

## 3. Compression <!-- ddd-anchor:3-%E5%9C%A7%E7%B8%AE -->

Persistent databases use lightweight compression by default. In-memory databases do not use it by default; use `ATTACH` with `COMPRESS` to enable it. Compression works per column segment: DuckDB first determines the best method (analysis), then compresses the data and writes it to blocks.

The available methods are Constant, RLE, bit packing, Frame of Reference, dictionary, FSST, ALP, Chimp, Patas, and Zstd. Which methods are available depends on the file's storage version. In v2.0.0, `DICT_FSST` is enabled by default. Because general-purpose compression requires large blocks, DuckDB chooses lightweight methods.

## 4. WAL and Checkpoint <!-- ddd-anchor:4-wal-%E3%81%A8-checkpoint -->

Writes are recorded in the WAL (write-ahead log). A checkpoint synchronizes the WAL contents into the database file. In DuckDB 2.0, it can merge adjacent row groups when approximately 25% of their rows have been deleted, reclaiming some space from deleted rows. When the WAL reaches a threshold (`checkpoint_threshold`, default 16 MiB), a checkpoint runs automatically; it can also be run manually with the `CHECKPOINT` statement. `CHECKPOINT` fails if there are transactions in progress. `FORCE CHECKPOINT` blocks new transactions from starting and waits until it can acquire the checkpoint lock (v1.4 and later).

## 5. Buffer Manager <!-- ddd-anchor:5-%E3%83%90%E3%83%83%E3%83%95%E3%82%A1%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%A3%E3%83%BC -->

The buffer manager caches pages from persistent storage. Query intermediates managed by the buffer manager share its memory budget with cached pages. When space is needed, the buffer manager can evict pages. Evicted pages do not need to be written to temporary files; when needed again, they are re-read from the original file. The cache persists across queries. The slower the storage (network drives, HTTP/S3), the greater the benefit of the cache.

`memory_limit` defaults to 80% of RAM. This limit applies to the buffer manager only; it is not a process-wide cap. Vectors, query results, and some aggregate states may be allocated outside the manager.

## 6. Larger-than-Memory Processing <!-- ddd-anchor:6-%E3%83%A1%E3%83%A2%E3%83%AA%E3%81%AB%E5%8F%8E%E3%81%BE%E3%82%89%E3%81%AA%E3%81%84%E5%87%A6%E7%90%86 -->

When memory is running low, operators that support spilling can write intermediate data to a temporary directory. For a persistent database, the default directory name is the database filename plus `.tmp`, for example `analytics.duckdb.tmp`. For an in-memory database, it is `.tmp`. DuckDB keeps data in memory when possible. `max_temp_directory_size` defaults to 90% of free disk space. Queries that cannot spill or that run out of temporary space may fail with an out-of-memory error. Spilling adds I/O and slows processing.

| Operation | When it does not fit in memory |
| --- | --- |
| Aggregation with few groups, file-to-file conversion, Top-N with small N | Can be processed in a streaming fashion; no spilling needed |
| Aggregation with many groups, large joins, large sorts, window functions over large tables | Spills to temporary files |

`GROUP BY`, `JOIN`, `ORDER BY`, and window functions support larger-than-memory processing. However, queries with multiple blocking operators may run out of memory, and `string_agg()` cannot spill to disk.

## 7. Official Documentation <!-- ddd-anchor:7-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [DuckDB Storage Format](https://duckdb.org/docs/2.0/internals/storage.html)
- [DuckDB ATTACH](https://duckdb.org/docs/2.0/sql/statements/attach.html)
- [DuckDB CHECKPOINT](https://duckdb.org/docs/2.0/sql/statements/checkpoint.html)
- [Configuration](https://duckdb.org/docs/2.0/configuration/overview.html)
- [Lightweight Compression in DuckDB](https://duckdb.org/2022/10/28/lightweight-compression.html)
- [Memory Management in DuckDB](https://duckdb.org/2024/07/09/memory-management.html)
- [How to Tune Workloads](https://duckdb.org/docs/2.0/guides/performance/how_to_tune_workloads.html)

## 8. Implementation Example: DuckDB Embedded in Python (Local Disk) <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bpython-%E3%81%AB%E7%B5%84%E3%81%BF%E8%BE%BC%E3%82%80-duckdb%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E3%83%87%E3%82%A3%E3%82%B9%E3%82%AF -->

An example in which DuckDB, embedded in a Python process on a user-managed host, uses a local database file, WAL, and temporary directory. This is an illustrative example assembled from the documentation, not a configuration verified in a real environment.

| Function | Implementing component |
| --- | --- |
| Execution engine, buffer manager, intermediate results, checkpoint | The DuckDB engine in the same process |
| Database file, row groups, column segments | Local analytics.duckdb |
| WAL | Local WAL |
| Temporary directory | analytics.duckdb.tmp |

- [DuckDB Python API](https://duckdb.org/docs/2.0/clients/python/overview.html)
