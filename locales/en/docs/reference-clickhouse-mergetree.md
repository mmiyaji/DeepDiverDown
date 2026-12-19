# ClickHouse: MergeTree parts and sparse indexes <!-- ddd-anchor:clickhousemergetree-%E3%81%AE%E3%83%91%E3%83%BC%E3%83%88%E3%81%A8%E7%96%8E%E3%82%A4%E3%83%B3%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Fictional order data is stored in a ClickHouse `MergeTree` table partitioned by month. The date range is fixed to the 7 days from 2026-01-25 (inclusive) up to but not including 2026-02-01, and the order IDs and amounts for customer 42 are retrieved. [The DuckDB tutorial](reference-duckdb.md) applies the same conditions to Parquet files. The parts and boundaries in the figures are examples that illustrate the mechanism and do not include execution results or measurements.

## 2. From INSERT to immutable parts <!-- ddd-anchor:2-insert-%E3%81%8B%E3%82%89%E4%B8%8D%E5%A4%89%E3%81%AE%E3%83%91%E3%83%BC%E3%83%88%E3%81%B8 -->

This document digs into “MergeTree storage” from the basic architecture ([ClickHouse architecture overview](reference-clickhouse.md)). It is the first in this series; the next, “[Replication and Keeper](reference-clickhouse-replication.md)”, explains how the resulting parts are replicated.

```sql
CREATE TABLE orders (
  order_id UInt64,
  order_date Date,
  customer_id UInt64,
  amount Decimal(12, 2)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(order_date)
ORDER BY (customer_id, order_date);
```

Input rows are partitioned by month, with rows sorted by `(customer_id, order_date)` within each part. A part is immutable and contains column data, a sparse primary index, and marks. A granule is the smallest unit read. `index_granularity` defaults to a maximum of 8,192 rows per granule; adaptive granules vary with row size and `index_granularity_bytes`. A single row exceeding the byte limit forms its own granule. `ORDER BY` defines the sort key within each part. The sparse index uses `PRIMARY KEY`, which defaults to the sort key and must be a prefix of it when specified separately. Independent INSERTs can produce multiple parts for the same month. In this example the sort key is used as the primary key. The primary key of a normal `MergeTree` table does not enforce row uniqueness.

## 3. Narrowing candidates by date and customer <!-- ddd-anchor:3-%E6%97%A5%E4%BB%98%E3%81%A8%E9%A1%A7%E5%AE%A2%E3%81%AB%E3%82%88%E3%82%8B%E5%80%99%E8%A3%9C%E3%81%AE%E7%B5%9E%E3%82%8A%E8%BE%BC%E3%81%BF -->

```sql
SELECT order_id, amount
FROM orders
WHERE order_date >= toDate('2026-01-25')
  AND order_date < toDate('2026-02-01')
  AND customer_id = 42;
```

The month condition makes the January parts candidates. Granules within a part are groups of adjacent rows, and the sparse primary index holds the first key of each granule. The customer in the leading key column is specified by equality, and the date range within that customer is narrowed. In the figure, part A has boundaries at (42, 2026-01-01) and (42, 2026-01-20). The first granule is outside the period, and the second remains a candidate. In part B, the granule starting at (42, 2026-01-25) is kept as a candidate, and the granule starting at (43, 2026-01-01) is excluded by the customer condition. Marks are used to locate the required column data, and the predicates are evaluated on the rows of the candidate granules. Rows that do not match the conditions may also be present near boundaries.

## 4. Merging parts from the same month <!-- ddd-anchor:4-%E5%90%8C%E3%81%98%E6%9C%88%E3%81%AE%E3%83%91%E3%83%BC%E3%83%88%E3%82%92%E3%83%9E%E3%83%BC%E3%82%B8%E3%81%99%E3%82%8B -->

A background task selects eligible parts within the same partition. In the figure, January parts A and B are merged in key order, and new granule boundaries and an index are created for the output M. The new part becomes active, and the input parts become inactive. February part C is the target of a separate merge. A plain `MergeTree` also keeps rows with duplicate keys during merges and returns the same matching rows for the example query. If a specific return order is required, specify it with `ORDER BY` in the SELECT.

## 5. Verifying with the plan and stored state <!-- ddd-anchor:5-%E8%A8%88%E7%94%BB%E3%81%A8%E4%BF%9D%E5%AD%98%E7%8A%B6%E6%85%8B%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B -->

Prefix the SELECT with `EXPLAIN indexes = 1`. In `ReadFromMergeTree`, inspect `Parts` and `Granules` for each index. For ClickHouse 25.9 and later, follow the official diagnostic guidance and check `SETTINGS use_query_condition_cache = 0, use_skip_indexes_on_data_read = 0` at the end of SELECT. In `system.parts`, use `partition`, `name`, `active`, `rows`, and `marks` to track part state. The number of candidates after index filtering, the amount of data actually read, and the number of rows returned are separate metrics.

## 6. Implementation example: MergeTree on a single ClickHouse server <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E5%8D%98%E4%B8%80-clickhouse-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE-mergetree -->

An example that stores fictional orders in a MergeTree with `PARTITION BY toYYYYMM(order_date)` and `ORDER BY (customer_id, order_date)`. Clients, the server, and physical components on disk are shown separately.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Order data ingestion source | INSERT from clickhouse-client | Loads orders in batches. |
| SQL read planning and column scans of candidate ranges | ClickHouse Server SELECT and MergeTree reads | Checks the sparse index to narrow read candidates. |
| Monthly partitions, data parts, sparse primary index, and marks | MergeTree monthly parts and marks | Each part holds column data, a sparse primary index, and marks. |
| Data consolidation within the same partition | MergeTree background merges | Merges input parts from the same partition. |
| Amounts per order | Order results in clickhouse-client | Displays rows that match the conditions. |

The following components are added in this implementation.

- system.parts: a system table for inspecting active, rows, marks, and more.

Official documentation

- [ClickHouse MergeTree table engine](https://clickhouse.com/docs/reference/engines/table-engines/mergetree-family/mergetree)
- [ClickHouse EXPLAIN](https://clickhouse.com/docs/reference/statements/explain)
- [ClickHouse system.parts](https://clickhouse.com/docs/operations/system-tables/parts)

In the self-managed example, the user manages the Linux server and local file system. In the AWS example, AWS operates the EC2 and EBS infrastructure, and the user manages the OS, ClickHouse, data, access permissions, and backup and recovery. The single-server configuration assumes no replicas or availability guarantees. Each example is a representative configuration assembled from official documentation; connection paths and behavior on real hardware are unverified.

## 7. Implementation example: AWS (ClickHouse on EC2 and Amazon EBS) <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsclickhouse-on-ec2amazon-ebs -->

Install OSS ClickHouse Server on a single Linux Amazon EC2 instance. Mount an Amazon EBS volume in the same Availability Zone and place the ClickHouse data directory on that file system. Use the same table definition and queries as in §6.

| Function | Component |
|---|---|
| Input and result display | `clickhouse-client` from an allowed client host |
| SQL planning and column scans | ClickHouse Server on EC2 |
| Background merges | MergeTree engine in ClickHouse Server |
| Storage of parts, indexes, and marks | Data directory on EBS |
| Observing pruning and parts | ClickHouse `EXPLAIN indexes = 1` and `system.parts` |

The operator manages OS and ClickHouse updates, backup, and recovery. EBS provides the block storage for the local file system. ClickHouse performs monthly part selection and merges.

- [Installing ClickHouse on Debian/Ubuntu](https://clickhouse.com/docs/get-started/setup/self-managed/debian-ubuntu)
- [ClickHouse MergeTree](https://clickhouse.com/docs/reference/engines/table-engines/mergetree-family/mergetree)
- [Attaching an Amazon EBS volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [ClickHouse MergeTree table engine](https://clickhouse.com/docs/reference/engines/table-engines/mergetree-family/mergetree)
- [ClickHouse EXPLAIN](https://clickhouse.com/docs/reference/statements/explain)
- [ClickHouse system.parts](https://clickhouse.com/docs/operations/system-tables/parts)
