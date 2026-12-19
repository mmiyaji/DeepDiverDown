# Comparing batch and SQL engines <!-- ddd-anchor:%E3%83%90%E3%83%83%E3%83%81sql-%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Apache Spark | Trino | DuckDB | Apache DataFusion | ClickHouse |
| --- | --- | --- | --- | --- | --- |
| Features | A common choice for **large-scale transformations** | **No mandatory prior copy** for federated SQL. Query execution can still read and transfer data. | An embedded engine that **runs on one machine** | **Embeddable** query engine written in Rust | Designed for **fast aggregations** |
| Execution model | The driver divides jobs into stages and tasks, and **executors run tasks in parallel** | The coordinator plans queries, and **workers process splits** | Runs **inside the application process** and uses vectors with a standard size of 2,048 rows; batches can have fewer rows. | Turns logical plans into physical operators that process **Arrow batches** | **Parallel column-wise reads** for each shard |
| Scaling | **Add executors**, for example with YARN or Kubernetes | **Add workers**. A cluster has one coordinator | **Up to the available cores on one machine** | Runs in parallel **within one process** on its own; distributed execution uses an additional extension | **Add shards and replicas** |
| Data storage | Uses external storage such as **HDFS or S3**. Standard shuffle uses executor-local disks; this depends on the shuffle implementation and configuration. | **No built-in data store**; connectors read from S3 or relational databases | **A single file**; can also read Parquet and S3 directly | Reads from registered sources such as Parquet or CSV; Arrow is the in-memory format | **Its own MergeTree storage**; the cloud service uses object storage |
| Suitable workloads | ETL, joins, and **iterative workloads** | **Interactive analysis** across multiple sources | Local analysis, **preprocessing**, and embedding in applications | Executing SQL in an application or embedding custom readers and operators | **Repeated aggregations** over logs and metrics |
| Deployment | **Submit** work as a job | Keep a **running cluster** and operate it yourself | Usually a **library** with no server required. DuckDB 2.0 can serve clients with Quack (beta), and **MotherDuck** is a managed option | Embed as an application **library**; a CLI is also available for experimentation | Self-managed (Keeper or ZooKeeper for deployments such as replicated setups) or **ClickHouse Cloud** |
## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Large nightly transformation jobs → **Spark**
- Join S3 and relational database inputs through connectors without first relocating them into one storage system → **Trino**
- Read Parquet quickly on a laptop or single server → **DuckDB** (normally one writer process for an embedded native database file; Quack is a separate server-based path. Older versions may not open a file in the new 2.0 native format.)
- To embed SQL in a Rust app and add custom tables or operators, use **[Apache DataFusion](reference-apache-datafusion.md)**.
- Run repeated aggregations against the same table from dashboards → **ClickHouse**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Spark Cluster Mode Overview](https://spark.apache.org/docs/latest/cluster-overview.html)
- [Trino Concepts](https://trino.io/docs/current/overview/concepts.html)
- [DuckDB Internals Overview](https://duckdb.org/docs/2.0/internals/overview.html)
- [Announcing DuckDB 2.0.0](https://duckdb.org/2026/10/21/announcing-duckdb-200.html)
- [Quack FAQ](https://duckdb.org/quack/faq.html)
- [MotherDuck Architecture and Capabilities](https://motherduck.com/docs/concepts/architecture-and-capabilities/)
- [Apache DataFusion Introduction](https://datafusion.apache.org/user-guide/introduction.html)
- [ClickHouse Architecture Overview](https://clickhouse.com/docs/academic_overview)
