# Snowflake Optima: Partition Reads and Reclustering <!-- ddd-anchor:snowflake-optima%E5%8C%BA%E7%94%BB%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%A8%E5%86%8D%E9%85%8D%E7%BD%AE -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Snowflake Optima is a family of automatic optimizations that use query history. This diagram covers two topics. First, Optima Metadata and Optima Indexing help narrow down which partitions to read, while Optima Planning improves execution plan selection. Second, it shows how Classic and Optima Clustering differ in how Automatic Clustering reorganizes partitions around a clustering key. The internal architecture is based on official documentation as of November 2026, and automatic key selection reflects the December 4, 2026 general availability release. This is an explanatory model assembled from official sources, not a deployment diagram or a case study.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **Query**: Runs SQL and reviews the results and the execution profile.
- **Usage patterns**: Analyzes patterns in past queries and executions.
- **Expression metadata**: Generates additional partition metadata tailored to frequently used expressions and uses it to identify partitions that are not needed.
- **Search index**: Detects highly selective repeated lookups and automatically manages indexes built on the Search Optimization Service.
- **Plan improvement**: Uses past execution signals to improve plan selection for recurring workloads.
- **Candidate selection**: Uses partition column statistics, along with any available additional metadata and indexes, to skip partitions that are not needed.
- **Execution plan and computation**: Reads the target partitions according to the selected plan and returns the computed results.
- **Partition data**: Table data is managed as micro-partitions, with column statistics kept for each partition.
- **Clustering key**: Specifies which columns or expressions the table is clustered by. Automatic key selection (AUTO) was in private preview when announced in October 2026 and became generally available on December 4, 2026.

## 3. Processing flow <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. Run SQL and observe the workload and execution signals.
2. Evaluate expression metadata, search indexes, and plan improvements separately.
3. Narrow down partitions using standard statistics and any available additional information, then read them with the improved plan.
4. As a separate flow, partitions of tables that have a clustering key are reorganized.

Ordinary min/max statistics may not prune effectively for predicates such as `UPPER(column)` or `ILIKE` with a leading wildcard. Optima Metadata analyzes frequently used expressions and adds statistics for them. Optima Indexing manages hidden indexes on a best-effort basis for recurring point lookups. Optima Planning feeds past execution signals back into plan selection. Metadata, Indexing, and Planning apply to generation 2 standard warehouses and Adaptive Warehouses. The “Partitions pruned by Snowflake Optima” metric in Query Profile shows pruning from Metadata and Indexing. To see whether Planning applied, check Query Insights separately rather than relying on this metric.

### Differences between Classic and Optima Clustering <!-- ddd-anchor:classic-%E3%81%A8-optima-clustering-%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Classic | Optima Clustering |
| --- | --- | --- |
| Target tables | Tables already on Classic (continue to use Classic) | New clustered tables from September 2026 onward |
| How partitions are selected | 2024 public article: uses width, depth, and levels to group heavily overlapping partitions into batches | Prioritizes important data. The specific procedure is unconfirmed |
| Conflict handling | Checks for concurrent DML on the affected micro-partitions just before commit and rolls back conflicting jobs | Unverified |
| Key length | First 5 bytes of each key column | Up to 1 KB across all key columns |
| Billing | Mainly compute consumption | Volume of uncompressed data ingested and the overlap factor |

Classic uses width to count partitions whose value ranges overlap and depth to count partitions that overlap at a given value. Its LSM-tree-inspired levels roughly indicate how often data has been reclustered. Separate jobs select partitions and run reclustering, giving lower levels priority and grouping partitions into fixed-size batches. For a table already using Classic, changing one explicit key to another does not switch it to Optima. There is no dedicated migration command. Check the version field in `SYSTEM$CLUSTERING_INFORMATION` to distinguish CLASSIC from OPTIMA. Optima does not provide `total_constant_partition_count` or `partition_depth_histogram`. Use VERSION and CREDITS_USED in `AUTOMATIC_CLUSTERING_HISTORY` to check costs.

Automatic key selection, generally available as of December 4, 2026, is a separate path. Specifying `CLUSTER BY AUTO` on a table makes it use Optima Clustering. If the table already has a clustering key, remove it with `DROP CLUSTERING KEY` before enabling automatic selection. `IS_CLUSTER_BY_AUTO` indicates whether automatic key selection is enabled; it does not distinguish CLASSIC from OPTIMA.

Snowflake documents an overlap factor of 1 for automatically selected keys. Snowflake does not charge a one-time fee when it starts clustering by a key it selected or for experimenting with candidate keys. This applies only to automatic key selection; ongoing clustering is not necessarily free.

## 4. Considerations <!-- ddd-anchor:4-%E7%95%99%E6%84%8F%E7%82%B9 -->

These are separate optimizations, and not all necessarily apply together to every query. Optima Indexing runs on a best-effort basis; its index freshness differs from that of explicitly configured Search Optimization. The internal details of Optima Clustering's partition selection, data structures, and conflict checks have not been made public. The WAIR (Workload-Aware Incremental Reclustering) paper describes a research prototype targeting micro-partitions at query-range boundaries. It has not been confirmed that production Optima uses the same approach. The individual internal data structures and selection thresholds are unconfirmed. For billing and availability, consult the official documentation and the Service Consumption Table.

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

This example assumes recurring queries against the Snowflake-managed ORDERS table on a generation 2 standard warehouse or another supported warehouse. When a query is eligible, Optima can consult expression-specific metadata and indexes and improve plan selection using past executions. With a clustering key on ORDERS, Snowflake reclusters data in the background. Classic's selection and execution jobs are logical roles described in the documentation, not servers users operate directly. The example illustrates how to inspect Optima use in Query Profile.

| Function | Component |
| --- | --- |
| Query | SQL and Query Profile |
| Usage patterns | Query history and execution information |
| Expression-specific metadata | Optima Metadata |
| Search indexes | Optima Indexing |
| Execution plan improvement | Optima Planning |
| Candidate selection | Partition pruning |
| Execution plan and computation | Virtual Warehouse execution |
| Partition data | Snowflake-managed tables and partition statistics |
| Clustering key | Clustering key on ORDERS (specified by the user) |
| Classic reclustering | Classic Automatic Clustering |
| Optima Clustering | Optima Clustering |

## Official documentation and research papers <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99%E7%A0%94%E7%A9%B6%E8%AB%96%E6%96%87 -->

- [Current Optima specification](https://docs.snowflake.com/en/user-guide/snowflake-optima)
- [Optima Metadata](https://www.snowflake.com/en/blog/engineering/snowflake-optima-metadata-query-pruning/)
- [Optima Planning](https://www.snowflake.com/en/blog/engineering/snowflake-optima-planning-query-performance/)
- [Optima Indexing case study](https://www.snowflake.com/en/blog/engineering/snowflake-optima-query-spike-optimization/)
- [Automatic Clustering at Snowflake (2024 internals)](https://www.snowflake.com/en/blog/engineering/automatic-clustering-at-snowflake/)
- [Automatic Clustering specification and costs](https://docs.snowflake.com/en/user-guide/tables-auto-reclustering)
- [General availability of automatic clustering key selection (2026-12-04)](https://docs.snowflake.com/en/release-notes/2026/other/2026-12-04-optima-clustering-key-selection-ga)
- [Optima Clustering announcement](https://www.snowflake.com/en/blog/engineering/introducing-snowflake-optima-clustering/)
- [SYSTEM$CLUSTERING_INFORMATION](https://docs.snowflake.com/en/sql-reference/functions/system_clustering_information)
- [Workload-Aware Incremental Reclustering (research prototype)](https://arxiv.org/html/2602.23289)
