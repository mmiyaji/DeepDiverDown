# Snowflake Query Performance and Warehouses <!-- ddd-anchor:snowflake-%E3%81%AE%E3%82%AF%E3%82%A8%E3%83%AA%E6%80%A7%E8%83%BD%E3%81%A8%E3%82%A6%E3%82%A7%E3%82%A2%E3%83%8F%E3%82%A6%E3%82%B9 -->

## 1. Starting the Investigation <!-- ddd-anchor:1-%E8%A8%88%E6%B8%AC%E3%81%AE%E5%85%A5%E5%8F%A3 -->

Even for the same order aggregation, investigate wait time, the amount scanned during execution, and whether results were reused as separate factors. Check actual execution data in Query History (wait time) and Query Profile (partitions read, rows per operator, spill). The partitions and figures in the diagram are illustrative. Based on official documentation as of November 2026.

## 2. Concurrency and compute <!-- ddd-anchor:2-%E5%90%8C%E6%99%82%E5%AE%9F%E8%A1%8C%E3%81%A8%E3%82%B3%E3%83%B3%E3%83%94%E3%83%A5%E3%83%BC%E3%83%88 -->

A multi-cluster warehouse is an option that adds or removes clusters according to concurrency demand; how it behaves between the minimum and maximum depends on configuration and usage. To improve a single heavy query, investigate scan volume, the operations performed, warehouse size, and similar factors separately.

## 3. Partition pruning and optional optimizations <!-- ddd-anchor:3-%E5%8C%BA%E7%94%BB%E3%81%AE%E7%B5%9E%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%A8%E4%BB%BB%E6%84%8F%E3%81%AE%E6%9C%80%E9%81%A9%E5%8C%96 -->

Snowflake records metadata such as value ranges for each micro-partition and prunes partitions that cannot match the date filter. When value ranges overlap substantially, the same filter can require scanning more partitions. At execution time, dynamic pruning can use filters derived from joins. Top-K pruning can stop a scan once `ORDER BY` and `LIMIT` establish that the remaining data cannot contribute to the top K results.

Additional pruning is optional and is provided by separate features.

- **Search Optimization**: Builds a search access path for the objects on which it is enabled, narrowing the candidate partitions that may contain a value. Building and maintaining it incurs compute and storage costs.
- **Optima Metadata**: Automatically generates statistics for frequently used expressions (such as conditions containing `UPPER`). Optima is included in all editions, but Metadata, Indexing, and Planning apply to Gen2 standard warehouses and Adaptive Warehouses. Optima Indexing is best-effort; if you need guaranteed freshness, configure Search Optimization directly. You can check the effect under "Partitions pruned by Snowflake Optima" in Query Profile.
- **Query Acceleration Service**: Available in Enterprise Edition and higher, and enabled per warehouse. Offloads portions of eligible queries to shared compute resources. Not every query is eligible.

## 4. Two kinds of cache <!-- ddd-anchor:4-%E4%BA%8C%E7%A8%AE%E9%A1%9E%E3%81%AE%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

Snowflake can reuse the entire persisted result when conditions such as the same query, data, and privileges are met. A result is normally retained for 24 hours; each reuse resets that period, up to 31 days from the first execution. Meeting the conditions does not guarantee reuse. The warehouse data cache holds table data that later queries on the same running warehouse can use. It is cleared when the warehouse is suspended. Keep result retention separate from the cache conditions of the measurement.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Filter by condition, execute, and reuse the result** — Exclude partitions whose date ranges do not overlap. → Narrow the candidates further with search access structures and additional statistics. → Run on an available cluster, using the cache and QAS where applicable. → Check the number of partitions read in Query Profile. Even when an identical request meets the reuse conditions, reuse is not guaranteed; Snowflake returns the stored result only on a cache hit.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Micro-partitions](https://docs.snowflake.com/en/user-guide/tables-clustering-micropartitions)
- [Multi-cluster warehouses](https://docs.snowflake.com/en/user-guide/warehouses-multicluster)
- [Persisted query results](https://docs.snowflake.com/en/user-guide/querying-persisted-results)
- [Search optimization](https://docs.snowflake.com/en/user-guide/search-optimization-service)
- [Optima](https://docs.snowflake.com/en/user-guide/snowflake-optima)
- [Query Acceleration Service](https://docs.snowflake.com/en/user-guide/query-acceleration-service)
- [Warehouse cache](https://docs.snowflake.com/en/user-guide/performance-query-warehouse-cache)
- [Query Profile](https://docs.snowflake.com/en/user-guide/ui-snowsight-activity)

## 5. Implementation example: BI workload investigation on Snowflake Enterprise <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-snowflake-enterprise-%E3%81%AE-bi-%E8%B2%A0%E8%8D%B7%E8%AA%BF%E6%9F%BB -->

An example of investigating wait time, partition reads, and result reuse on a multi-cluster warehouse dedicated to BI.

| Function | Component | Configuration and artifacts |
|---|---|---|
| BI query | Order aggregation SQL client | Runs the identical SQL, filtered by order date. |
| Query intake and planning | Snowflake Cloud Services | Accepts queries and coordinates planning and result-reuse decisions. |
| Execution queue | BI_WH multi-cluster warehouse | Configure the minimum and maximum cluster counts and the scaling policy. |
| Warehouse execution resources | BI_WH clusters | Performs partition reads and aggregation. |
| Warehouse data cache | BI_WH data cache | Usable by subsequent queries while the warehouse is running; discarded on suspension. |
| Search access structure | Search Optimization access path (optional) | Used only when enabled. Incurs maintenance costs. |
| Additional per-expression statistics | Optima Metadata (supported environments) | Generated automatically on Gen2 standard warehouses and similar supported warehouses. |
| Query Acceleration Service | QAS (optional) | When enabled, offloads portions of eligible queries. |
| Query Profile | Snowsight Query Profile | Check partition counts, row counts, and spill. |
| Partition metadata / columnar storage partitions | Snowflake ORDERS micro-partitions | Excludes unnecessary partitions using service-managed partition metadata. |
| Persisted results | Snowflake persisted query results | Snowflake may reuse these results when conditions such as an identical query are met; meeting those conditions does not guarantee reuse. |

In the investigation, compare `QUEUED_OVERLOAD_TIME` and `PARTITIONS_SCANNED` separately. Multi-cluster is a configuration that primarily addresses demand from concurrent queries. Also verify the conditions under which persisted results can be used.

Grant the BI Snowflake role usage on `BI_WH` and read access to the order data. Even when reusing persisted SELECT results, the role must have access to all tables referenced by the query. Data updates and changes to micro-partitions also affect the reuse conditions.

Sources: [Micro-partitions](https://docs.snowflake.com/en/user-guide/tables-clustering-micropartitions), [Multi-cluster warehouses](https://docs.snowflake.com/en/user-guide/warehouses-multicluster), [Persisted query results](https://docs.snowflake.com/en/user-guide/querying-persisted-results), [QUERY_HISTORY view](https://docs.snowflake.com/en/sql-reference/account-usage/query_history)

Snowflake operates the compute, storage, and Cloud Services infrastructure. Users configure the BI_WH size, minimum and maximum cluster counts, and scaling policy, and can view Query History according to their privileges. Partitions and stored results are managed by the service; users do not operate internal nodes directly. Result reuse depends on the conditions in the official documentation and is not guaranteed by identical SQL alone. These investigation steps and figures are illustrative; no performance testing has been done in a real environment. [Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)

## Performance optimization investigation notes <!-- ddd-anchor:%E3%83%91%E3%83%95%E3%82%A9%E3%83%BC%E3%83%9E%E3%83%B3%E3%82%B9%E6%9C%80%E9%81%A9%E5%8C%96%E3%81%AE%E8%AA%BF%E6%9F%BB%E3%83%A1%E3%83%A2 -->

### First, isolate where the slowdown is <!-- ddd-anchor:%E3%81%BE%E3%81%9A%E9%81%85%E3%81%84%E7%AE%87%E6%89%80%E3%82%92%E5%88%86%E3%81%91%E3%82%8B -->

Use Query History to distinguish queue time from execution time, and examine operators such as TableScan, Join, Aggregate, and Sort in Query Profile. Focus on TableScan `Partitions scanned` / `Partitions total`, the volume read, Join input and output row counts, and spill to local and remote storage. For operations that genuinely need many rows, such as full-table aggregation, an inability to prune partitions is not necessarily abnormal. [Query Profile](https://docs.snowflake.com/en/user-guide/ui-snowsight-activity)

| Symptom | Key checks | Directions to consider |
|---|---|---|
| Slow only under concurrent load | Queuing, concurrency level, warehouse load | Workload isolation, parallel processing with multi-cluster. Treat separately from speeding up a single query |
| Reads a lot even with a narrow filter | TableScan partition counts, filter conditions and data distribution, column reads | Review filter conditions and data layout; evaluate clustering or Search Optimization where needed |
| Join or aggregation increases processing volume | Row counts before and after Join, key data types, duplicates, spill | Check for unintended many-to-many joins, unnecessary columns or rows, and key type conversions |
| Spill to local or remote storage | Which operator grew the intermediate results | Review the SQL or batches; evaluate a larger warehouse if needed |
| Speed of the same SQL is inconsistent | Result cache, warehouse state, load | Align reuse and measurement conditions, and compare across multiple runs |

When Query Acceleration Service is enabled, eligible queries write a small amount to remote storage even if they do not use acceleration. Nonzero remote-write bytes alone do not establish a memory-pressure spill or actual QAS use. [Memory shortage and spill](https://docs.snowflake.com/en/user-guide/performance-query-warehouse-memory)

### Mechanisms that reduce reads <!-- ddd-anchor:%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%82%92%E6%B8%9B%E3%82%89%E3%81%99%E4%BB%95%E7%B5%84%E3%81%BF -->

- **Static and dynamic pruning**: At compile time, conditions and partition metadata are used; at run time, filters derived from joins can be used. If a partition's value range does not overlap the search condition, reading it can be skipped. [Performance guide](https://www.snowflake.com/en/developers/guides/performance/)
- **Column reads**: Because columns are stored independently within a micro-partition, selecting only the columns you need reduces the volume read. [Micro-partitions](https://docs.snowflake.com/en/user-guide/tables-clustering-micropartitions)
- **Clustering**: Aligns the data layout with frequently used filters to narrow each partition's value range. Automatic reclustering incurs compute costs; also watch for storage costs from rewritten data. [Optimizing storage for performance](https://docs.snowflake.com/en/user-guide/performance-query-storage)
- **Search Optimization Service**: Effective for supported searches such as highly selective equality lookups, string, VARIANT, and geospatial searches. Creating and maintaining the auxiliary structure incurs compute and storage costs. Frequent updates or reclustering can increase maintenance costs. [Optimization options](https://docs.snowflake.com/en/user-guide/performance-query-options), [Cost estimation](https://docs.snowflake.com/en/user-guide/search-optimization/cost-estimation)
- **Top-K pruning**: For combinations of `ORDER BY` and `LIMIT` that meet the supported conditions, reading can be skipped once it can be determined that the remaining partitions cannot enter the top K. Check conditions such as supported data types and NULL ordering. [Top-K pruning](https://docs.snowflake.com/en/user-guide/querying-top-k-pruning-optimization)
- **Optima Metadata**: Generates metadata tailored to expressions that appear frequently in queries, improving pruning for conditions that are hard to narrow down with standard statistics alone. This feature is described in a public blog post; confirm availability in the latest documentation for your environment. [Optima Metadata](https://www.snowflake.com/en/blog/engineering/snowflake-optima-metadata-query-pruning/)

### Compute, reuse, and precomputation <!-- ddd-anchor:%E8%A8%88%E7%AE%97%E5%86%8D%E5%88%A9%E7%94%A8%E4%BA%8B%E5%89%8D%E8%A8%88%E7%AE%97 -->

Warehouse **resizing** is an option that increases the compute resources and memory available to individual queries. **Multi-cluster** primarily increases capacity for concurrent requests; it does not mean automatically adding clusters to the same single query. For either option, compare usage costs against measured results. [Warehouse performance](https://docs.snowflake.com/en/user-guide/performance-query-warehouse)

**Persisted query results** let Snowflake skip execution when it actually reuses a stored result after conditions such as the same query, data, and privileges are met. They are normally retained for 24 hours, and the period is renewed with each reuse, up to a maximum of 31 days from the first execution. Even when the conditions are met, reuse is not guaranteed. Treat them separately from the warehouse data cache. [Persisted query results](https://docs.snowflake.com/en/user-guide/querying-persisted-results), [Warehouse cache](https://docs.snowflake.com/en/user-guide/performance-query-warehouse-cache)

A **Materialized View** precomputes eligible results and can reduce reads for supported workloads. A **Dynamic Table** refreshes query results using a target lag; evaluate freshness together with refresh duration and cost. **Query Acceleration Service** is a separate option that offloads parts of eligible queries to shared compute. Check eligibility and additional costs for each option. [Performance optimization options](https://docs.snowflake.com/en/user-guide/performance-query-options), [Dynamic Tables overview](https://docs.snowflake.com/en/user-guide/dynamic-tables-about)

### Comparison and verification procedure <!-- ddd-anchor:%E6%AF%94%E8%BC%83%E6%A4%9C%E8%A8%BC%E3%81%AE%E6%89%8B%E9%A0%86 -->

1. Record the target SQL, data volume, results, privileges, warehouse size, and concurrency.
2. Align cache conditions, including `USE_CACHED_RESULT` and whether the warehouse was resumed, and compare wait time and execution time separately.
3. Compare partition counts, row counts before and after Join, spill, and processing time in Query Profile, and identify which operators improved.
4. When introducing clustering, Search Optimization, or precomputation, compare total cost, including maintenance and storage, against refresh frequency and data freshness.

Query optimization is continually improved. Do not treat these as fixed rules; check the [performance improvement release notes](https://docs.snowflake.com/en/release-notes/performance-improvements-2025) and actual Query Profiles.

### Related official videos <!-- ddd-anchor:%E9%96%A2%E9%80%A3%E3%81%99%E3%82%8B%E5%85%AC%E5%BC%8F%E5%8B%95%E7%94%BB -->

- [Automatic Clustering Updates](https://www.youtube.com/watch?v=wA5kNjV4z34) (Snowflake Developers, 2024): According to the video description, it covers micro-partitions, clustering, cost estimation, and a demo.
- [Optimized Network Encryption | Built by Bowei Chen](https://www.youtube.com/watch?v=XizKA_k1rMA) (Snowflake Inc., 2024): The video description presents a case study on optimizing encryption between compute nodes.

The above are candidates based on published video descriptions; captions and full content have not been verified. Do not treat any improvement figures as general performance guarantees.
