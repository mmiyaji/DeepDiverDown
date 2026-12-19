# Distributed Execution: Shuffle and Data Skew <!-- ddd-anchor:%E5%88%86%E6%95%A3%E5%AE%9F%E8%A1%8C%E3%82%B7%E3%83%A3%E3%83%83%E3%83%95%E3%83%AB%E3%81%A8%E3%83%87%E3%83%BC%E3%82%BF%E3%82%B9%E3%82%AD%E3%83%A5%E3%83%BC -->

## 1. Execution Boundaries <!-- ddd-anchor:1-%E5%87%A6%E7%90%86%E3%81%AE%E5%A2%83%E7%95%8C -->

Filter order line items by date and join them to customer master data on customer_id. If the two inputs are not partitioned compatibly by the join key, this example uses a shuffle join. On-disk date partitions and execution partitions are different units.

## 2. Shuffle and Parallel Execution <!-- ddd-anchor:2-%E3%82%B7%E3%83%A3%E3%83%83%E3%83%95%E3%83%AB%E3%81%A8%E4%B8%A6%E5%88%97%E5%AE%9F%E8%A1%8C -->

Redistribute scan output using a hash of customer_id or a similar rule so the same join task can process the matching keys from both inputs. Moving data between tasks and workers can require network transfers, memory, and spill to disk.

## 3. Detecting and Handling Skew <!-- ddd-anchor:3-%E3%82%B9%E3%82%AD%E3%83%A5%E3%83%BC%E3%81%AE%E7%99%BA%E8%A6%8B%E3%81%A8%E5%AF%BE%E5%87%A6 -->

When a few keys account for many line items, a subset of tasks can take much longer to finish. Check the actual plan, processed bytes, and the task duration distribution. Spark AQE considers splitting a skewed partition when it exceeds both an absolute size threshold and the configured multiple of the median, and the join and input side are eligible. It can replicate matching data from the other side if needed. A broadcast join is another option when the smaller side can be distributed, but this requires collecting it at the driver and using memory at the recipients. Other operations may still require shuffles.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache Spark · Shuffle operations](https://spark.apache.org/docs/latest/rdd-programming-guide.html#shuffle-operations)
- [Apache Spark · Performance Tuning](https://spark.apache.org/docs/latest/sql-performance-tuning.html#optimizing-skew-join)
- [Google Cloud · Query plan and timeline](https://cloud.google.com/bigquery/docs/query-plan-explanation)

## 4. Implementation Example: Spark SQL Adaptive Query Execution <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-sql-adaptive-query-execution -->

Join order line items to customer master data with Spark SQL. The example shows a supported join for which Adaptive Query Execution can split a skewed shuffle partition.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Order Line Items and Date Range | Date-Partitioned Parquet Order Line Items | Reads orders for the selected period. |
| Customer Master Data | Parquet Customer Master Data | Reads customer keys and attributes. |
| Redistribution by Join Key | Spark SQL Shuffle Exchange | Sends related rows to the same partition by customer_id. |
| Join Tasks for Balanced and Skewed Partitions | Join Tasks on Spark Executors | When AQE detects eligible data skew, it can split the partition and replicate the other side if needed. |
| Observe Running Tasks | SQL and Stage Tabs in the Spark UI | Inspect the physical plan, task shuffle reads, and task durations. |
| Join result | Output Parquet Table | Stores orders enriched with customer attributes. |

The following components are added in this implementation.

- Configure AQE and skew detection. Use spark.sql.adaptive.skewJoin.enabled and check the partition-size threshold and factor relative to the median.

Official documentation

- [Apache Spark · Shuffle operations](https://spark.apache.org/docs/latest/rdd-programming-guide.html#shuffle-operations)
- [Apache Spark · Performance Tuning](https://spark.apache.org/docs/latest/sql-performance-tuning.html#optimizing-skew-join)
- [Google Cloud · Query plan and timeline](https://cloud.google.com/bigquery/docs/query-plan-explanation)
- [Spark Web UI](https://spark.apache.org/docs/latest/web-ui.html)

## 5. Implementation Example: AWS (Glue Spark Job and Spark UI) <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsglue-%E3%81%AE-spark-%E3%82%B8%E3%83%A7%E3%83%96%E3%81%A8-spark-ui -->

Join Parquet order line items and customer master data from Amazon S3 in an AWS Glue Spark batch job. Glue manages the job workers. Enable skew partition optimization in Spark SQL AQE and inspect the plan and per-task load on the same input.

| Function | Component |
| --- | --- |
| Order Line Items, Customer Master Data, and Join Output | Parquet on Amazon S3 |
| Redistribution and Join by Key | Spark Executors on Glue Workers |
| Detect and Split Skewed Join Ranges | Spark SQL Adaptive Query Execution |
| Observe Task Durations and Read Volumes | Glue Spark UI and Spark Event Logs in Amazon S3 |

When `spark.sql.adaptive.skewJoin.enabled` is enabled, an eligible join can split partitions that exceed the size threshold and the configured multiple of the median. Check the join strategy and post-shuffle task distribution in the Spark UI. If the planner chooses a broadcast join, the same shuffle will not occur.

- [AWS Glue Shuffle Tuning](https://docs.aws.amazon.com/prescriptive-guidance/latest/tuning-aws-glue-for-apache-spark/optimize-shuffles.html)
- [AWS Glue Spark UI](https://docs.aws.amazon.com/glue/latest/dg/monitor-spark-ui-jobs.html)

The self-managed example uses Spark Standalone masters and workers on Linux and a separate self-managed HDFS cluster for inputs and results. In the AWS example, AWS operates Glue and S3 infrastructure; you configure the job, AQE, execution role, data, and logs. You do not operate the underlying managed workers directly. This representative design combines official documentation. Versions, actual data skew, and AQE effectiveness were not verified.

- [Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)
- [HDFS Architecture](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)
