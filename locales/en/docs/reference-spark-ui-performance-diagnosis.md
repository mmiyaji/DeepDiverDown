# Spark UI: Execution Plans and Performance Diagnostics <!-- ddd-anchor:spark-ui%E5%AE%9F%E8%A1%8C%E8%A8%88%E7%94%BB%E3%81%A8%E6%80%A7%E8%83%BD%E8%A8%BA%E6%96%AD -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Use measurements from SQL operators, jobs, stages, tasks, and executors to investigate latency. This example follows Apache Spark 4.3 documentation. Check external connector compatibility separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **SQL UI and Physical Plan**: Inspect operators such as scans, exchanges, and joins, and their statistics.
- **Jobs and Stages**: Trace the SQL-to-job mapping, shuffle boundaries, and execution times.
- **Task Duration Distribution**: Compare median and long-running tasks to investigate skew or stragglers.
- **Shuffle / Spill / GC**: Interpret reads, writes, spill, and garbage collection alongside other metrics and the plan.
- **Persistent Event Log**: When configured, save events for investigation after the application ends.
- **History Server**: Reconstruct the UI for completed applications from the event log.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. SQL UI and Physical Plan → Jobs and Stages: Trace jobs from the plan.
2. Jobs and Stages → Task Duration Distribution: Inspect tasks in the stage.
3. Task Duration Distribution → Shuffle / Spill / GC: Inspect shuffle, spill, and GC.
4. Jobs and Stages → Persistent Event Log: Save events.
5. Persistent Event Log → History Server: Reconstruct the historical UI.

- Compare available planning estimates from EXPLAIN COST with runtime metrics recorded in the SQL UI after execution. With AQE enabled, distinguish the initial from the final plan.
- Spill or slow tasks cannot identify a root cause on their own. Investigate partition skew, memory, network behavior, and external I/O together.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

Open the jobs and stages associated with an operator in the SQL tab. Inspect shuffle read and write metrics and task distributions. A large gap between the maximum and median can point to skew or slow external I/O.

Consider spill size, GC time, input rows, wait time, and executor memory together. Do not diagnose a memory shortage from a single metric.

The History Server reconstructs the UI from event logs it can read. Enable event logging before the application starts and plan storage shared with the History Server, permissions, and retention. Compaction of rolled logs can discard events, so the reconstructed UI may not show all information that was available in the live UI.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. The diagram maps their roles as follows. This illustrative deployment combines implementation documentation; it is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

- SQL UI and Physical Plan: The browser is the viewing client. For a running application, the Spark driver serves the UI and plan information.
- Jobs and Stages: Spark driver.
- Task Duration Distribution: Spark executors.
- Shuffle / Spill / GC: Spark executors.
- Persistent Event Log: Client, storage, or other component outside the cluster.
- History Server: Client, storage, or other component outside the cluster.

Official documentation: [Spark Web UI](https://spark.apache.org/docs/4.3.0/web-ui.html), [Spark Monitoring](https://spark.apache.org/docs/4.3.0/monitoring.html), [Spark SQL Performance Tuning](https://spark.apache.org/docs/4.3.0/sql-performance-tuning.html).
