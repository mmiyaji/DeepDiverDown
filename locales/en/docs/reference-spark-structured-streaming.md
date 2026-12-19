# Spark Structured Streaming: micro-batches, state, and recovery <!-- ddd-anchor:spark-structured-streaming%E3%83%9E%E3%82%A4%E3%82%AF%E3%83%AD%E3%83%90%E3%83%83%E3%83%81%E7%8A%B6%E6%85%8B%E5%BE%A9%E6%97%A7 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Illustrates Structured Streaming processing orders from Kafka and writing time-window aggregates to external storage. Input, output, and cluster layouts are illustrative, not concrete settings.

Source: [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/index.html)

## 2. Streaming input <!-- ddd-anchor:2-%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0%E5%85%A5%E5%8A%9B -->

The Kafka source reads events as a DataFrame or Dataset. Structured Streaming models a stream as an unbounded table.

Source: [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/index.html)

## 3. Micro-batches and windowed aggregation <!-- ddd-anchor:3-%E3%83%9E%E3%82%A4%E3%82%AF%E3%83%AD%E3%83%90%E3%83%83%E3%83%81%E3%81%A8%E3%82%A6%E3%82%A3%E3%83%B3%E3%83%89%E3%82%A6%E9%9B%86%E8%A8%88 -->

In this micro-batch example, each trigger processes a new input range and aggregates by event-time window. A watermark controls late-data handling and removal of old state.

Source: [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/getting-started.html)

## 4. Execution and state <!-- ddd-anchor:4-%E5%AE%9F%E8%A1%8C%E3%81%A8%E7%8A%B6%E6%85%8B -->

The driver coordinates the query; executors process input partitions in parallel. Intermediate window state is updated as the query advances.

Sources: [Cluster Mode Overview](https://spark.apache.org/docs/latest/cluster-overview.html) and [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/getting-started.html)

## 5. Output <!-- ddd-anchor:5-%E5%87%BA%E5%8A%9B -->

The sink writes aggregates to files, tables, or other destinations. Select append, update, or complete output mode according to query and sink requirements.

Source: [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/index.html)

## 6. Recovery after failure <!-- ddd-anchor:6-%E9%9A%9C%E5%AE%B3%E3%81%8B%E3%82%89%E3%81%AE%E5%86%8D%E9%96%8B -->

Checkpoints and the write-ahead log track the processed input range. Restart the query from its checkpoint after failure and reprocess input as needed.

Source: [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/getting-started.html)

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Select Kafka windowed aggregation and recovery to follow input, processing, output, and recovery.

## 8. Example deployment: Structured Streaming, Kafka, and Parquet <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bstructured-streamingkafkaparquet -->

Aggregate Kafka orders by window and save finalized results to Parquet in micro-batches. Use separate paths for output and the query-specific checkpoint.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Streaming input | Kafka orders topic | The Spark Kafka source manages read positions for each partition. |
| Query coordinator | Streaming query on the Spark driver | Starts a micro-batch for each query trigger. |
| Distributed execution and state by time window | Window aggregation and state store in executor JVMs | Tasks update state keyed by window and grouping key. |
| Aggregate output destination | Parquet output on a shared filesystem | Writes finalized window results in append mode after the watermark advances. |
| Progress and state recovery | Query-specific checkpointLocation | Holds the data needed to restore query progress and state stores. |

The following components are added in this implementation.

- Kafka connector for Spark SQL. Include a connector compatible with the application's Spark and Scala versions.

Official documentation

- [Structured Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming/index.html)
- [Structured Streaming Getting Started](https://spark.apache.org/docs/latest/streaming/getting-started.html)
- [Structured Streaming + Kafka Integration Guide](https://spark.apache.org/docs/latest/streaming/structured-streaming-kafka-integration.html)

## 9. Example deployment: EMR Serverless, Amazon MSK, and S3 <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bemr-serverlessamazon-msks3 -->

Submit a streaming job to an EMR Serverless Spark application, aggregate events from Amazon MSK, and store its output on S3.

| Function | Component |
| --- | --- |
| Streaming input | Amazon MSK orders topic. Subscribe using the Spark Kafka connector. |
| Query coordination and distributed aggregation | EMR Serverless driver and executors. Executors update the state store. |
| Output and recovery | Use separate S3 locations for Parquet output and the query-specific `checkpointLocation`. |

On an Amazon EMR 7.1.0 or later Spark application, select the service's `STREAMING` mode. This setting is separate from Apache Spark's Real-Time trigger. Workers connect to MSK through ENIs in configured private subnets. Grant S3 permissions to the execution role and configure connectivity and authentication for MSK. EMR Serverless retries failed jobs; Spark recovers from a usable checkpoint. The service stops retrying if failures repeat within its threshold window.

Official documentation

- [EMR Serverless streaming jobs](https://docs.aws.amazon.com/emr/latest/EMR-Serverless-UserGuide/jobs-streaming.html)
- [EMR Serverless job retries](https://docs.aws.amazon.com/emr/latest/EMR-Serverless-UserGuide/jobs-resiliency.html)
- [EMR Serverless VPC access](https://docs.aws.amazon.com/emr/latest/EMR-Serverless-UserGuide/vpc-access.html)
- [Spark Kafka connector](https://spark.apache.org/docs/latest/streaming/structured-streaming-kafka-integration.html)

The self-managed design runs Spark Standalone masters and workers on Linux; the cluster-mode driver and executors run on workers. Kafka is self-managed, and Parquet output and checkpoints use separate paths on a distinct self-managed HDFS cluster. Detailed host placement and availability are unspecified.

The EMR Serverless arrangement illustrates official guidance, not a tested deployment. AWS operates worker infrastructure. The customer manages job code, query settings, IAM roles, MSK authentication, subnets and security groups, and S3 data and permissions. Customers do not access internal worker hosts directly. This design uses an S3 gateway endpoint from private subnets, with route tables and an endpoint policy. Kafka connector compatibility with the EMR release and actual runtime behavior were not verified.

- [Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)
- [HDFS Architecture](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)
