# Narrowing Reads: Sorting and Pruning <!-- ddd-anchor:%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%AE%E7%B5%9E%E3%82%8A%E8%BE%BC%E3%81%BF%E3%82%BD%E3%83%BC%E3%83%88%E3%81%A8%E3%83%97%E3%83%AB%E3%83%BC%E3%83%8B%E3%83%B3%E3%82%B0 -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

This reference shows how the set of data to read narrows when a `orders` table is partitioned by `order_date` and records within each partition are organized by `customer_id`. Distinguish sorting as the physical layout of written data from `ORDER BY`, which orders query results.

This illustrative logical model makes no claim about file counts, replicas, or available indexes in any specific product or deployment. Implementations use different names and scopes for partitions, storage blocks, data files, column chunks, and min/max statistics.

## 2. Storage Sort Order and Query ORDER BY <!-- ddd-anchor:2-%E4%BF%9D%E5%AD%98%E6%99%82%E3%81%AE%E3%82%BD%E3%83%BC%E3%83%88%E3%81%A8%E3%82%AF%E3%82%A8%E3%83%AA%E6%99%82%E3%81%AE-order-by -->

BigQuery clustering organizes storage blocks according to the values of user-selected clustering columns. When there are several columns, their order indicates priority. In this model, `order_date` sets partition boundaries and `customer_id` is the leading search column within each partition. [BigQuery clustered tables](https://cloud.google.com/bigquery/docs/clustered-tables) explains how storage blocks are organized and how a query filter selects blocks to read.

By contrast, `SELECT ... ORDER BY customer_id` requests an order for the rows returned by that query. It neither rewrites existing storage nor guarantees a physical order for later queries. Treat the storage layout as creating pruning opportunities, and treat any required `ORDER BY` as a separate ordering step on the remaining results.

## 3. Narrow Candidate Partitions and Blocks <!-- ddd-anchor:3-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%96%E3%83%AD%E3%83%83%E3%82%AF%E3%81%AE%E5%80%99%E8%A3%9C%E3%82%92%E7%B5%9E%E3%82%8B -->

Consider the following example:

```sql
SELECT order_id, customer_id, total
FROM orders
WHERE order_date >= DATE '2026-01-01'
  AND order_date <  DATE '2026-02-01'
  AND customer_id = 42;
```

BigQuery uses an eligible filter on the partition column to scan matching partitions only and exclude others. Filters based on constants can enable partition pruning; dynamic expressions such as values from another table may not. See [Query partitioned tables](https://cloud.google.com/bigquery/docs/querying-partitioned-tables).

Within retained partitions, an implementation can use statistics for storage blocks or data files. BigQuery block pruning uses clustering-column filters and block metadata to read only relevant blocks. For formats such as Parquet and table formats such as Iceberg, whether and at what granularity readers can use statistics such as min/max depends on the implementation and how files are written. Here, “block” and “file” are distinct examples of abstract units of data read. See [BigQuery block pruning](https://cloud.google.com/bigquery/docs/clustered-tables) and [Iceberg sort orders](https://iceberg.apache.org/spec/#sorting).

## 4. Read the Remaining Data and Order the Results if Needed <!-- ddd-anchor:4-%E6%AE%8B%E3%81%A3%E3%81%9F%E3%83%87%E3%83%BC%E3%82%BF%E3%82%92%E8%AA%AD%E3%81%BF%E5%BF%85%E8%A6%81%E3%81%AA%E3%82%89%E4%B8%A6%E3%81%B9%E6%9B%BF%E3%81%88%E3%82%8B -->

Even after partition and block or file pruning, the engine scans units that might contain matching rows. Keep only rows that meet `customer_id = 42`. Whether the engine reads only projected columns and how extensively it uses statistics are implementation details. Pruning reduces the data to read before the engine evaluates which rows match.

Adding `ORDER BY` orders the remaining results as requested. Even if stored data follows `customer_id` order, the result order across partitions or files is not necessarily guaranteed. Verify result ordering and storage-layout optimization as separate requirements.

## 5. Implementation Boundaries <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E3%81%94%E3%81%A8%E3%81%AE%E5%A2%83%E7%95%8C -->

Partition pruning compares query predicates with the table's partition rules. Block or file skipping checks predicates against metadata such as statistics for each read unit. Sorting or clustering improves locality and can help exclude units, but neither is required for skipping. If neither optimization applies, the engine may scan all candidates. It still needs to read the units that remain.

BigQuery can combine `PARTITION BY` and `CLUSTER BY` to organize data by clustering columns within each partition. [Combining partitioning and clustering](https://cloud.google.com/bigquery/docs/clustered-tables#combine_clustered_and_partitioned_tables) describes this two-stage reduction as a feature. Iceberg can declare partition transforms and per-data-file or per-delete-file sort orders in metadata, but writers may opt out of expensive sorting. See the [Iceberg specification](https://iceberg.apache.org/spec/#sorting) and keep product-specific guarantees separate.

## 6. Follow Reads in Three Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%A7%E8%BF%BD%E3%81%86%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

### 6.1 Filter by Month and Customer <!-- ddd-anchor:61-%E6%9C%88%E3%81%A8%E9%A1%A7%E5%AE%A2%E3%82%92%E6%8C%87%E5%AE%9A%E3%81%99%E3%82%8B -->

1. The query engine uses the constant `order_date` range to exclude partitions outside the requested month.
2. Within the matching partition, it checks `customer_id = 42` against block or file statistics and skips units outside the range.
3. Scans the remaining units, evaluates the row predicates, and returns the results.

### 6.2 Keep Storage Order and Result Order Separate <!-- ddd-anchor:62-%E4%BF%9D%E5%AD%98%E9%A0%86%E5%BA%8F%E3%82%92%E7%B5%90%E6%9E%9C%E9%A0%86%E5%BA%8F%E3%81%A8%E5%8F%96%E3%82%8A%E9%81%95%E3%81%88%E3%81%AA%E3%81%84 -->

1. The writer organizes data by `customer_id` within partitions, creating locality that subsequent reads can use for skipping.
2. The query uses `WHERE` to narrow candidates, but storage order alone does not guarantee result order.
3. If requested, `ORDER BY customer_id` orders the query results.

### 6.3 When Predicates Do Not Narrow the Scan <!-- ddd-anchor:63-%E8%BF%B0%E8%AA%9E%E3%81%8C%E7%B5%9E%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%AB%E5%8A%B9%E3%81%8B%E3%81%AA%E3%81%84%E5%A0%B4%E5%90%88 -->

1. Use a predicate, such as a transformation on `order_date` or a comparison with another table's value, whose partition boundaries cannot be determined in advance.
2. Less partition pruning applies, leaving more candidate partitions.
3. If the `customer_id` filter is a complex expression that cannot be matched against block statistics, block or file skipping is also reduced. The engine then scans candidates before evaluating row-level conditions.

## 7. Learning Objectives <!-- ddd-anchor:7-%E5%AD%A6%E7%BF%92%E7%9B%AE%E6%A8%99 -->

- Distinguish sorting or clustering at write time from `ORDER BY` in a query.
- Trace partition pruning on `order_date` separately from block or file skipping on `customer_id`.
- Explain why the engine still scans the remaining data and orders results if the query requires it.

## 8. Rewriting Files in a New Sort Order <!-- ddd-anchor:8-%E4%BF%9D%E5%AD%98%E9%A0%86%E5%BA%8F%E3%81%AE%E6%9B%B8%E3%81%8D%E7%9B%B4%E3%81%97sort-rewrite -->

In the illustrated layout, every randomly written file spans nearly the full customer_id range, so statistics cannot rule out any file. A rewrite that groups nearby customer_id values, such as the sort strategy of Iceberg's `rewrite_data_files`, can narrow each file's range and let statistics rule out files that cannot contain 42. Delta Lake Z-order also improves locality, but multi-column Z-order is not a full sort by customer_id. Rewriting is separate maintenance and costs compute and storage writes. Source: [Iceberg Maintenance](https://iceberg.apache.org/docs/latest/maintenance/)

## 9. Implementation Example: BigQuery Monthly Partitions and Customer Clustering <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bbigquery-%E3%81%AE%E6%9C%88%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E9%A1%A7%E5%AE%A2%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%AA%E3%83%B3%E3%82%B0 -->

Partition the BigQuery orders table by order month and cluster it by customer_id. Follow month pruning and block pruning separately.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| SQL user | BigQuery Console SQL Editor | Specify the date range and customer key in WHERE. |
| orders table、order_date partitions、customer_id blocks/files | BigQuery orders Table | Use DATE_TRUNC to partition by month and customer_id to cluster within each month. |
| Filter Planning, Reading Remaining Candidates | BigQuery SQL Execution | Limits the scan to relevant months and can exclude unnecessary blocks with a clustering-column predicate. |
| Results and Ordering | BigQuery Query Results | Returns rows matching the filter. Use ORDER BY in SELECT if result order matters. |

The following components are added in this implementation.

- Query job processing statistics. Compare the estimate from partition pruning with actual bytes processed. The reduction from clustering is not known until execution.

Keep order CSV inputs in Cloud Storage in the same Google Cloud project and location. A BigQuery load job writes them to a native table with a monthly partition and a clustering column. An analyst submits GoogleSQL from BigQuery Studio; the query job prunes and reads data. An operator can check actual bytes processed from job history or by qualifying `INFORMATION_SCHEMA.JOBS` with the region. When data is added to an existing clustered table, BigQuery maintains partition-level clustering in the background.

Official documentation

- [Query partitioned tables](https://cloud.google.com/bigquery/docs/querying-partitioned-tables)
- [Introduction to clustered tables](https://cloud.google.com/bigquery/docs/clustered-tables)
- [Query clustered tables](https://cloud.google.com/bigquery/docs/querying-clustered-tables)
- [Apache Iceberg Specification - Sorting](https://iceberg.apache.org/spec/#sorting)
- [Create partitioned tables](https://cloud.google.com/bigquery/docs/creating-partitioned-tables)
- [Load CSV data from Cloud Storage](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery query jobs](https://docs.cloud.google.com/bigquery/docs/running-queries)
- [BigQuery JOBS view](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

This is a representative deployment with Storage and BigQuery in the same Google Cloud project, not a real-data test or a measurement of the reduction. Google runs the load, query, and managed storage infrastructure. You manage SQL, the table's partitioning and clustering columns, data, and permissions. You do not operate internal hosts or individual physical blocks. Results and pruning effectiveness depend on data distribution, predicates, and runtime conditions.
