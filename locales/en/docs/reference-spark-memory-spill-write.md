# Spark: Memory, Spill, and File Writes <!-- ddd-anchor:spark%E3%83%A1%E3%83%A2%E3%83%AAspill-%E3%81%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow the relationship between executor execution and storage memory, spill, partitions, and output files. This example follows Apache Spark 4.3 documentation. Check external connector compatibility separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **Input Partitions**: Tasks read inputs according to the input size and file layout.
- **Executor Tasks**: Use execution memory for sorts, joins, and aggregations.
- **Execution / Storage Memory**: Manage memory for computation and caching, including a protected cache region.
- **Spill to Local Disk**: Move intermediate data out to disk as needed and read it back later.
- **Pre-Write Distribution**: Shuffle or sort according to partitioning and distribution.
- **Parallel Writers**: Tasks write the output. One task can create multiple files, depending on the distribution across table partitions and whether it rolls files.
- **Output Files and Tables**: Table formats such as Iceberg manage commits and file maintenance.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. Input Partitions → Executor Tasks: Read inputs.
2. Executor Tasks → Execution / Storage Memory: Use working memory.
3. Execution / Storage Memory → Spill to Local Disk: Spill under memory pressure.
4. Spill to Local Disk → Executor Tasks: Read back intermediate data.
5. Executor Tasks → Pre-Write Distribution: Distribute data for writing.
6. Pre-Write Distribution → Parallel Writers: Tasks create files.
7. Parallel Writers → Output Files and Tables: Store output files.

- Distinguish Spark unified memory from JVM heap, off-heap, Python and native memory, and container overhead.
- The partition count alone does not determine how many small files result. Input volume, tasks, table partitions, target file size, and the execution path all matter.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

Execution and storage share unified memory in the JVM heap. Execution can evict cached blocks above the protected region when it needs memory. Storage cannot evict memory currently used by execution.

Supported sort, aggregation, and shuffle paths can spill intermediate data to disk when it cannot fit in execution memory. Spill does not cover all operators or all out-of-memory conditions. Account for native and Python process memory beyond the JVM heap. Spark's executor container memoryOverhead setting is for YARN and Kubernetes; do not apply the same container formula to this Standalone example.

Iceberg's distribution mode changes the distribution it requests. Each file belongs to one task and one table partition. A task can produce multiple files if it writes to multiple table partitions or rolls files within a partition. For output such as compressed Parquet, the on-disk representation differs from Spark execution rows. Neither Spark task input bytes nor AQE target size guarantees output file bytes.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. The diagram maps their roles as follows. This illustrative deployment combines implementation documentation; it is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

- Input Partitions: Client, storage, or other component outside the cluster.
- Executor Tasks: Spark executor.
- Execution / Storage Memory: Spark executor.
- Spill to Local Disk: Spark executor.
- Pre-Write Distribution: Spark executor.
- Parallel Writers: Spark executor.
- Output Files and Tables: Client, storage, or other component outside the cluster.

Official documentation: [Spark Tuning](https://spark.apache.org/docs/4.3.0/tuning.html), [Spark Configuration](https://spark.apache.org/docs/4.3.0/configuration.html), [Iceberg Spark Writes](https://iceberg.apache.org/docs/latest/spark-writes/).
