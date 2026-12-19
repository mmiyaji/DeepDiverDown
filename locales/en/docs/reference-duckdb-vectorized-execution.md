# DuckDB: Vectorized Execution and Parallelism <!-- ddd-anchor:duckdb%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB%E5%8C%96%E5%AE%9F%E8%A1%8C%E3%81%A8%E4%B8%A6%E5%88%97%E5%87%A6%E7%90%86 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This document follows how DuckDB moves data through execution and parallelizes it once the physical plan has been built. It covers the internals of the execution engine from the previous diagram, "DuckDB Basic Architecture." The running example is an aggregation such as `SELECT customer_id, sum(amount) FROM orders GROUP BY customer_id`. For the internal implementation of pipeline splitting and of assigning work to threads, only what could be confirmed in the official documentation is described.

## 2. DataChunk and Vectors <!-- ddd-anchor:2-datachunk-%E3%81%A8%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB -->

During execution, DuckDB groups `Vector` instances (each holding the values of one column) into a `DataChunk` to pass between physical operators. The standard number of tuples processed at a time (`STANDARD_VECTOR_SIZE`) is 2,048. Processing data in batches rather than row by row reduces per-row call overhead.

## 3. Vector Formats <!-- ddd-anchor:3-%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB%E3%81%AE%E5%BD%A2%E5%BC%8F -->

The same logical data can be held in physical formats such as the following. Choosing the appropriate format reduces memory usage and allows data to be processed while still compressed.

| Format | Contents |
| --- | --- |
| Flat | A contiguous, uncompressed array |
| Constant | When every row has the same value, holds only that single value |
| Dictionary | A child vector and a selection vector containing indexes into it. Values in the child vector do not have to be unique. |
| Sequence | Holds only a start value and an increment; used for row IDs, for example |

Storage can emit constant-compressed data as Constant and dictionary-compressed data as Dictionary. Strings use `string_t`: values of 12 bytes or less are stored inline, and longer values hold a reference to a separate buffer.

## 4. Push-Based Execution <!-- ddd-anchor:4-%E3%83%97%E3%83%83%E3%82%B7%E3%83%A5%E5%9E%8B%E3%81%AE%E5%AE%9F%E8%A1%8C -->

The physical operator tree runs in a push-based vectorized execution model. Batches of type `DataChunk` flow through the tree from scan to result output.

## 5. Blocking Operators <!-- ddd-anchor:5-%E3%83%96%E3%83%AD%E3%83%83%E3%82%AD%E3%83%B3%E3%82%B0%E6%BC%94%E7%AE%97%E5%AD%90 -->

Operations such as `GROUP BY`, `JOIN`, `ORDER BY`, and window functions (`OVER … PARTITION BY … ORDER BY`) can require reading part or all of an input and retaining state before emitting results. For example, a hash join can read one input to build a hash table, then probe it while reading the other input. It does not have to buffer every row from both sides before producing results. This is different from filters and projections, which can process input as it arrives. For data that does not fit in memory, see “DuckDB: Storage Format and Memory Management.”

## 6. Parallelization <!-- ddd-anchor:6-%E4%B8%A6%E5%88%97%E5%8C%96 -->

DuckDB automatically parallelizes queries across multiple threads. The default value of `threads` is the number of CPU cores. Because parallelism starts at the row group level, using k threads requires at least k × 122,880 rows (k default-sized row groups).

DuckDB's 2024 article on external hash aggregation describes thread-local pre-aggregation in hash tables followed by a parallel, partition-wise merge. Local hash tables are reset when they reach their capacity, and data that does not fit in memory can spill to storage. The 10,000-entry threshold and limitations on aggregates such as `median` in the 2022 article describe the implementation discussed at that time. Whether the same threshold or limitations apply in DuckDB 2.0 has not been verified.

## 7. Result Ordering <!-- ddd-anchor:7-%E7%B5%90%E6%9E%9C%E3%81%AE%E9%A0%86%E5%BA%8F -->

`preserve_insertion_order` defaults to `true`. Reads of CSV, JSON, and Parquet preserve file order. Setting it to `false` may change the order of results that have no `ORDER BY`, and can reduce memory usage on large data. The output order of `GROUP BY` and `JOIN` is not guaranteed.

## 8. Official Documentation <!-- ddd-anchor:8-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [DuckDB Internals Overview](https://duckdb.org/docs/2.0/internals/overview.html)
- [DuckDB Vector](https://duckdb.org/docs/2.0/internals/vector.html)
- [How to Tune Workloads](https://duckdb.org/docs/2.0/guides/performance/how_to_tune_workloads.html)
- [Parallel Grouped Aggregation in DuckDB](https://duckdb.org/2022/03/07/aggregate-hashtable.html)
- [External Aggregation in DuckDB](https://duckdb.org/2024/03/29/external-aggregation)
- [DuckDB Join Algorithms](https://duckdb.org/2022/05/27/iejoin)
- [Order Preservation](https://duckdb.org/docs/2.0/sql/dialect/order_preservation.html)
- [Configuration](https://duckdb.org/docs/2.0/configuration/overview.html)
- [Design and Implementation of DuckDB Internals](https://duckdb.org/library/design-and-implementation-of-duckdb-internals/)

## 9. Implementation Example: DuckDB Embedded in Python (Local) <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bpython-%E3%81%AB%E7%B5%84%E3%81%BF%E8%BE%BC%E3%82%80-duckdb%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB -->

An example in which DuckDB, embedded in a Python process on a user-managed host, runs an aggregation against a local database file. This is an illustrative example assembled from the documentation, not a configuration verified in a real environment.

| Function | Implementing component |
| --- | --- |
| Result consumer | Python program and the duckdb package |
| Physical operator tree, scans, vectors, DataChunk, filters, per-thread aggregation, merging | DuckDB execution engine in the same process |
| Row groups (input) | Local database file |

- [DuckDB Python API](https://duckdb.org/docs/2.0/clients/python/overview.html)
- [How to Tune Workloads](https://duckdb.org/docs/2.0/guides/performance/how_to_tune_workloads.html)
