# Spark SQL: Catalyst and Execution Plans <!-- ddd-anchor:spark-sqlcatalyst-%E3%81%A8%E5%AE%9F%E8%A1%8C%E8%A8%88%E7%94%BB -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow SQL parsing, name resolution, rule-based optimization, physical planning, and conversion to stages and tasks. This example follows Apache Spark 4.3 documentation. Check external connector compatibility separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **SQL / DataFrame**: Build a query and request execution through an action.
- **Unresolved Logical Plan**: Table and column names remain unresolved after parsing, for example by the SQL parser.
- **Name and Type Resolution**: The analyzer uses the catalog to resolve tables, columns, and types.
- **Logical Optimization**: Catalyst rules transform the logical plan. Statistics support size and cost estimates and can affect plan choices when the relevant cost-based optimization is enabled and those statistics are available.
- **Physical Planning and Code Generation**: Choose operators such as scans, exchanges, and joins, and use generated code where supported. Not all operators support code generation.
- **Stages and Tasks**: The scheduler divides execution at boundaries such as shuffle dependencies, and executors run tasks within each stage.
- **Input Data**: Data sources and catalogs supply data and metadata.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. SQL / DataFrame → Unresolved Logical Plan: Parse the query.
2. Unresolved Logical Plan → Name and Type Resolution: Resolve names and types.
3. Name and Type Resolution → Logical Optimization: Optimize the logical plan.
4. Logical Optimization → Physical Planning and Code Generation: Choose physical operators.
5. Physical Planning and Code Generation → Stages and Tasks: Execute stages and tasks.
6. Input Data → Stages and Tasks: Read the data.
7. Input Data → Name and Type Resolution: Look up tables and columns.

- EXTENDED shows the parsed, analyzed, optimized, and physical plans. CODEGEN shows generated code, and COST shows available statistics.
- EXPLAIN alone does not establish the final AQE plan or actual task times after execution. Check runtime statistics and the final plan in the SQL UI.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

During analysis, Spark resolves and types unresolved attributes using the catalog. Logical optimization applies rules that preserve semantics; physical planning chooses how to execute scans, joins, exchanges, and other operations.

ShuffleExchange redistributes data, introducing a shuffle dependency at which the scheduler splits DAG stages. BroadcastExchange collects and distributes its input by a different path; it is not the same kind of shuffle boundary. A physical operator, an AQE query stage, a scheduler stage, and a task describe different things.

EXPLAIN EXTENDED, FORMATTED, COST, and CODEGEN show different views. Check runtime AQE changes against the final plan in the SQL UI.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. This illustrative deployment combines implementation documentation. It is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

| Functional role | Implementation Components |
| --- | --- |
| SQL / DataFrame | SQL / DataFrame |
| Unresolved Logical Plan | Driver: Unresolved Logical Plan |
| Name and Type Resolution | Driver: Name and Type Resolution |
| Logical Optimization | Driver: Logical Optimization |
| Physical Planning and Code Generation | Driver: Physical Planning and Code Generation |
| Stage / Task | Executor：Stage / Task |
| Input data | Input data |

Official documentation: [Spark EXPLAIN](https://spark.apache.org/docs/4.3.0/sql-ref-syntax-qry-explain.html), [Spark SQL Performance Tuning](https://spark.apache.org/docs/4.3.0/sql-performance-tuning.html), [Spark Cluster Mode](https://spark.apache.org/docs/4.3.0/cluster-overview.html).
