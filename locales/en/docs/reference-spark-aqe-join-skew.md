# Spark SQL: AQE, Joins, and Data Skew <!-- ddd-anchor:spark-sqlaqe-%E3%81%A8-join%E3%83%87%E3%83%BC%E3%82%BF%E3%82%B9%E3%82%AD%E3%83%A5%E3%83%BC -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow adaptive execution as it adjusts join strategies and partitions using runtime shuffle statistics. This example follows Apache Spark 4.3 documentation. Check external connector compatibility separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **Inputs and Estimated Statistics**: Choose the initial plan using data source and catalog statistics.
- **Initial Physical Plan**: Prepare a plan with joins and exchanges.
- **Shuffle Write**: Map tasks redistribute data into partitions and produce measured sizes.
- **Runtime Statistics**: AQE receives information such as partition sizes from materialized query stages.
- **Adaptive Replanning**: When conditions allow, coalesce small partitions, split skewed partitions, or change join strategies.
- **Downstream Joins and Aggregations**: Process the remaining work with the updated plan.
- **Output**: Return query results or write to a table.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. Inputs and Estimated Statistics → Initial Physical Plan: Plan using statistics.
2. Initial Physical Plan → Shuffle Write: Execute the shuffle.
3. Shuffle Write → Runtime Statistics: Report partition sizes.
4. Runtime Statistics → Adaptive Replanning: Replan using measured statistics.
5. Adaptive Replanning → Downstream Joins and Aggregations: Choose the downstream join.
6. Shuffle Write → Downstream Joins and Aggregations: Read back the shuffle output.
7. Downstream Joins and Aggregations → Output: Produce results.

- AQE has been enabled by default since Spark 3.2. Runtime measurements can prompt a switch from a sort-merge join to a broadcast hash join.
- Skew splitting and size-based partition coalescing depend on conditions and configuration. Also account for memory and transfer costs when broadcasting.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

Once a query stage materializes, Spark uses map output partition statistics to revise the remaining plan. It cannot undo work already executed or data already written.

When the configuration and plan allow, AQE coalesces adjacent small shuffle partitions into one read unit without rewriting materialized shuffle output. Spark 4.3 skew join optimization considers splitting a partition if it exceeds both the absolute size threshold and the median partition size multiplied by a configured factor. Only supported join operators and input sides are eligible; Spark may replicate matching data from the other side. Not every skew is resolved.

If runtime statistics put one side at or below the adaptive broadcast threshold and Spark can use it as the build side for that join, it may replace a sort-merge join with a broadcast hash join. Shuffle work already completed still costs resources. Compare runtime, memory, and transfer costs with choosing broadcast from the outset.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. This illustrative deployment combines implementation documentation. It is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

| Functional role | Implementation Components |
| --- | --- |
| Inputs and Estimated Statistics | Inputs and Estimated Statistics |
| Initial Physical Plan | Driver: Initial Physical Plan |
| Shuffle Write | Executor: Shuffle Write |
| Runtime Statistics | Driver: Runtime Statistics |
| Adaptive Replanning | Driver: Adaptive Replanning |
| Downstream Joins and Aggregations | Executor: Downstream Joins and Aggregations |
| Results | Results |

Official documentation: [Spark SQL Performance Tuning](https://spark.apache.org/docs/4.3.0/sql-performance-tuning.html), [Spark SQL UI](https://spark.apache.org/docs/4.3.0/web-ui.html).
