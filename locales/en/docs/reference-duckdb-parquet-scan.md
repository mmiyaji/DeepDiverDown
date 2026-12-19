# DuckDB: Parquet Scans and Row Group Pruning <!-- ddd-anchor:duckdbparquet-%E3%82%B9%E3%82%AD%E3%83%A3%E3%83%B3%E3%81%A8%E8%A1%8C%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E3%81%AE%E9%99%A4%E5%A4%96 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Query a fictional `orders.parquet` directly from DuckDB. The period is the 7 days from 2026-01-25 (inclusive) up to but not including 2026-02-01, and the customer is 42. These are the same conditions as in the [ClickHouse tutorial](reference-clickhouse.md). The file layout, statistics, and chunks shown in the figures are illustrative and do not include any values measured from actual files.

## 2. Planning a SELECT as a Parquet Scan <!-- ddd-anchor:2-select-%E3%82%92-parquet-%E3%82%B9%E3%82%AD%E3%83%A3%E3%83%B3%E3%81%B8%E8%90%BD%E3%81%A8%E3%81%99 -->

```sql
SELECT order_id, amount
FROM read_parquet('orders.parquet')
WHERE order_date >= DATE '2026-01-25'
  AND order_date < DATE '2026-02-01'
  AND customer_id = 42;
```

With projection pushdown, the scan requests only the columns it needs. In addition to the result columns `order_id` and `amount`, it also references the columns needed to evaluate the date and customer predicates. `notes` appears in neither the output nor the conditions, so its column data is not read. With filter pushdown, the date range and the customer equality condition are passed to the scan.

## 3. Pruning at Row Group Granularity <!-- ddd-anchor:3-%E8%A1%8C%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E5%8D%98%E4%BD%8D%E3%81%A7%E9%99%A4%E5%A4%96%E3%81%99%E3%82%8B -->

The Parquet footer contains metadata for the column chunks that make up each row group. When the corresponding min/max values are available, DuckDB checks whether any rows satisfying the predicate can exist. The ranges below are inclusive at both ends.

| Row group | order_date range | customer_id range | Decision |
| --- | --- | --- | --- |
| G0 | 2026-01-18 ～ 2026-01-24 | 1 ～ 60 | Pruned by date |
| G1 | 2026-01-25 ～ 2026-01-31 | 1 ～ 60 | Candidate |
| G2 | 2026-01-25 ～ 2026-01-31 | 100 ～ 200 | Pruned by customer |

Because G1's date and customer ranges overlap the query conditions, it is read as a candidate. Whether rows actually satisfy the conditions is determined by reading the file's data. By default, Parquet row groups are written in units of 122,880 rows or more (`ROW_GROUP_SIZE`; the minimum is 2,048 rows). If a file has few row groups, there are fewer units that can be pruned and fewer units that can be processed in parallel. DuckDB 2.0 also reads and writes Parquet page indexes. When a usable page index and a supported predicate are available, the reader can skip pages that cannot contain qualifying rows. It still reads the remaining candidate pages to determine which rows actually match. Row group pruning requires usable statistics (zone maps) in the file. If the necessary statistics are missing, or if the value ranges of the groups overlap widely, statistics-based pruning is limited.

## 4. Checking the Physical Plan and Execution <!-- ddd-anchor:4-%E7%89%A9%E7%90%86%E8%A8%88%E7%94%BB%E3%81%A8%E5%AE%9F%E8%A1%8C%E3%82%92%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B -->

Prefix the SELECT with `EXPLAIN` and check whether the projected columns and filters appear in the scan operator. The cardinalities shown are estimates. `EXPLAIN ANALYZE` actually executes the query and shows each operator's runtime row counts and timings. The number of pruned row groups and the amount of compressed data read cannot be derived from operator output row counts alone.

```sql
SELECT row_group_id, path_in_schema, stats_min_value, stats_max_value
FROM parquet_metadata('orders.parquet')
WHERE path_in_schema IN ('order_date', 'customer_id')
ORDER BY row_group_id, path_in_schema;
```

Separately inspect the metadata ranges to confirm which row groups can be expected to be pruned.

## 5. Mapping to the ClickHouse Example <!-- ddd-anchor:5-clickhouse-%E3%81%AE%E4%BE%8B%E3%81%A8%E3%81%AE%E5%AF%BE%E5%BF%9C -->

DuckDB uses row-group-level column statistics already stored in the Parquet file. ClickHouse's MergeTree uses parts ordered by the sorting key, created at INSERT or merge time, and a sparse primary index on granule boundaries. Both evaluate row conditions after narrowing down the candidates.

## 6. Official Documentation <!-- ddd-anchor:6-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [DuckDB Parquet Overview](https://duckdb.org/docs/2.0/data/parquet/overview.html)
- [DuckDB Parquet Tips](https://duckdb.org/docs/2.0/data/parquet/tips.html)
- [DuckDB Reading and Writing Parquet Files](https://duckdb.org/docs/data/parquet)
- [DuckDB Querying Parquet Metadata](https://duckdb.org/docs/current/data/parquet/metadata)
- [DuckDB EXPLAIN](https://duckdb.org/docs/stable/guides/meta/explain)
- [DuckDB Profiling](https://duckdb.org/docs/current/dev/profiling)

## 7. Implementation Example: DuckDB Embedded in Python with Parquet <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bpython-%E3%81%AB%E7%B5%84%E3%81%BF%E8%BE%BC%E3%82%80-duckdb-%E3%81%A8-parquet -->

An example in which DuckDB running inside a Python process reads a local orders.parquet directly. It narrows down the required columns and row groups, and both data reading and performance observation are handled by the same embedded engine.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Query SQL and plan inspection | Python DuckDB connection | Runs SQL through a connection created with duckdb.connect. |
| Read optimization, Parquet scan, result projection, runtime observation | The DuckDB engine in the same process | Passes predicates and column requests to read_parquet and observes execution with EXPLAIN ANALYZE. |
| Footer statistics, row groups, column chunks | Local orders.parquet | Holds the footer and column chunks and can be read directly. |

The following components are added in this implementation.

- Diagnostic SQL using parquet_metadata. Checks the min/max of the date and customer ID and uses them to explain the candidate groups.

Official documentation

- [DuckDB Reading and Writing Parquet Files](https://duckdb.org/docs/data/parquet)
- [DuckDB Querying Parquet Metadata](https://duckdb.org/docs/current/data/parquet/metadata)
- [DuckDB EXPLAIN](https://duckdb.org/docs/stable/guides/meta/explain)
- [DuckDB Profiling](https://duckdb.org/docs/current/dev/profiling)
- [DuckDB Python API](https://duckdb.org/docs/stable/clients/python/overview)
