# Apache DataFusion architecture <!-- ddd-anchor:apache-datafusion-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Apache DataFusion is a SQL query engine that can be embedded in Rust applications. It uses Apache Arrow for in-memory columnar data and for passing results. Local Parquet or CSV files are inputs; Arrow is the in-memory format operators use after reading them. This example aggregates files in a single process. It does not cover SQL service authentication, storage management, or execution across clusters.

## 2. From SQL to a physical plan <!-- ddd-anchor:2-sql-%E3%81%8B%E3%82%89%E7%89%A9%E7%90%86%E8%A8%88%E7%94%BB%E3%81%BE%E3%81%A7 -->

The application registers tables in a SessionContext and queries them through SQL or the DataFrame API. The logical plan specifies what to compute, such as scans, filters, and aggregations. Logical optimization prunes unused columns and pushes predicates closer to scans when doing so is safe. The physical plan is a tree of ExecutionPlan operators and specifies execution partitions and distribution between operators. Use EXPLAIN to inspect the plan.

## 3. File reads and execution <!-- ddd-anchor:3-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%A8%E5%AE%9F%E8%A1%8C -->

A TableProvider tells the engine the table schema and which filters it supports pushing down. File inputs use ListingTable and the implementation for the corresponding file format. Physical operators receive Apache Arrow RecordBatch values and produce results in batches. Independent partitions can run in parallel. Whether aggregation or sorting can emit intermediate output depends on the operators and plan.

For a Parquet aggregation, first pass the required columns and predicates to the reader, then run filtering and aggregation, and finally receive the result batches in the application. The reader cannot necessarily evaluate every predicate; the engine evaluates remaining predicates.

## 4. When to choose DataFusion <!-- ddd-anchor:4-%E3%81%93%E3%81%AE%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%82%92%E9%81%B8%E3%81%B6%E5%A0%B4%E9%9D%A2 -->

- Consider DataFusion when you want to run SQL inside a Rust application and add your own tables or functions. If you need an analytical database with files managed inside the application, see the [DuckDB comparison](category-batch-sql.md).
- Do not assume that the standalone engine provides distributed execution across infrastructure. Apache DataFusion Ballista is a separate extension for multi-node execution.
- [InfluxDB 3](reference-influxdb3.md) uses DataFusion to execute SQL. [Vortex](reference-vortex-architecture.md) can be used as a DataFusion file input through an extension crate. Neither is bundled functionality of DataFusion core.

## 5. Implementation example: Aggregate local Parquet in a Rust application <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Brust-%E3%82%A2%E3%83%97%E3%83%AA%E3%81%A7%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB-parquet-%E3%82%92%E9%9B%86%E8%A8%88 -->

On a single host operated by the user, a Rust application runs DataFusion as a library. SQL specifies which columns to aggregate and which conditions apply; DataFusion reads local, read-only files. The diagram ends when the resulting Arrow batches return to the application. This example combines the documented API and file inputs, but the configuration itself has not been run or benchmarked.

| Function | Component |
| --- | --- |
| Run the query and receive results | Rust application and SessionContext |
| Logical planning and optimization, physical planning | Planner, optimizer, and ExecutionPlan |
| Table registration and reads | ListingTable and Parquet read implementation |
| Storage | Local Parquet files managed by the user |
| Execution and return | Physical operators process the input and return Arrow RecordBatch values to the application |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache DataFusion：Introduction](https://datafusion.apache.org/user-guide/introduction.html)
- [Apache DataFusion：Custom Table Provider](https://datafusion.apache.org/library-user-guide/custom-table-providers.html)
- [Apache DataFusion：Reading Explain Plans](https://datafusion.apache.org/user-guide/explain-usage.html)
- [Apache DataFusion：Example Usage](https://datafusion.apache.org/user-guide/example-usage.html)
- [Apache DataFusion Ballista：Architecture](https://datafusion.apache.org/ballista/contributors-guide/architecture.html)
- [InfluxDB 3 Core：Perform a basic SQL query](https://docs.influxdata.com/influxdb3/core/query-data/sql/basic-query/)
- [Vortex：DataFusion integration](https://docs.vortex.dev/developer-guide/integrations/datafusion)
