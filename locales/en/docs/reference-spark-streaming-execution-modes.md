# Structured Streaming execution modes and internals <!-- ddd-anchor:structured-streaming-%E3%81%AE%E5%AE%9F%E8%A1%8C%E3%83%A2%E3%83%BC%E3%83%89%E3%81%A8%E5%86%85%E9%83%A8%E6%A7%8B%E9%80%A0 -->

## 1. Scope <!-- ddd-anchor:1-%E4%BD%8D%E7%BD%AE%E4%BB%98%E3%81%91 -->

Structured Streaming DataFrame and Dataset queries support the default micro-batch engine, experimental Continuous Processing introduced in Spark 2.3, and Real-Time Mode introduced in Spark 4.1. Real-Time Mode is not a rename of Continuous Processing. This reference uses Apache Spark 3.5.7 and 4.3.0. DStream-based Spark Streaming is a separate API.

## 2. Micro-batch <!-- ddd-anchor:2-%E3%83%9E%E3%82%A4%E3%82%AF%E3%83%AD%E3%83%90%E3%83%83%E3%83%81 -->

The driver determines input offset ranges and schedules short-lived tasks for each batch. With a conventional shuffle, upstream output is materialized before downstream tasks read it. Stateful operators update the state store. Batch progress and state are checkpointed for recovery. Distinguish exactly-once effects on engine state from external sink delivery guarantees.

## 3. Continuous Processing

The `continuous` trigger runs long-lived tasks that process input continuously and checkpoint progress periodically. It supports map-like operations such as selection and projection, not stateful operations such as aggregation. Its failure guarantee is at-least-once. The Spark 3.5.7 guide describes it as experimental.

## 4. Real-Time Mode data path <!-- ddd-anchor:4-real-time-mode-%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E7%B5%8C%E8%B7%AF -->

The `realTime` trigger, introduced in Spark 4.1, uses long-lived tasks to flow records continuously from input to output. Spark 4.3 supports aggregation, `dropDuplicates`, and JVM `transformWithState`. The input and stateful stages run concurrently: pipelined shuffle schedules them together, and streaming shuffle forwards records over the network to downstream tasks by key. Downstream tasks do not wait for conventional shuffle files to complete. Spark 4.3 does not support stream-stream joins, PySpark `transformWithState`, or `foreachBatch` in this mode.

## 5. State and recovery <!-- ddd-anchor:5-%E7%8A%B6%E6%85%8B%E3%81%A8%E5%BE%A9%E6%97%A7 -->

Stateful Real-Time processing in 4.3 uses the state store and checkpoint format v2. The trigger interval governs when long-running batches checkpoint, not when each record is emitted. Watermark advancement and timers in idle partitions may wait for a batch boundary. After failure, execution resumes from the last committed offsets and state. Effects on engine state are exactly-once, but external output already written can be replayed. The Kafka sink is at-least-once; deduplicate or write idempotently downstream. Stateful queries commit progress synchronously.

## 6. Resources and limitations <!-- ddd-anchor:6-%E5%AE%9F%E8%A1%8C%E8%B3%87%E6%BA%90%E3%81%A8%E5%88%B6%E7%B4%84 -->

Real-Time tasks hold their slots for a long time. Stateful queries need enough capacity for input and post-shuffle tasks to run concurrently. In Apache Spark 4.3, Kafka is the supported source; Kafka, foreach, console, and memory are the supported sinks. AQE is unsupported. With compatible settings, including RocksDB and checkpoint format v2, a query can resume from the same checkpoint when switching between micro-batch and Real-Time.

## 7. Example deployment: Spark 4.3 Standalone and Kafka <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-43-standalone-%E3%81%A8-kafka -->

Run Kafka, Spark Standalone, and an HDFS-compatible shared filesystem on self-managed servers. Input and output topics share one Kafka cluster. The filesystem is outside the Spark cluster, with checkpoint paths accessible to the driver and executors. RocksDB state stores run in executors, and checkpoints are persisted to the shared filesystem.

The submission client's `spark-submit` submits a JVM application to the Standalone master in `cluster` mode. Spark Standalone does not support cluster deploy mode for PySpark applications. Workers launch the driver and executors according to the master's placement decisions. The client's location is unspecified. The diagram combines documented components in an illustrative configuration; runtime behavior, availability, authentication, and host counts have not been verified. Kafka sink output may contain duplicates, which downstream consumers must handle.

| Functional role | Implementation Components |
| --- | --- |
| Replayable input | Kafka input topic |
| Driver and progress tracking | Spark Driver |
| Short-lived tasks and conventional shuffle | Executor input tasks |
| Long-lived Continuous tasks | Executor input tasks |
| Real-Time input stage | Executor input tasks |
| Pipelined / streaming shuffle | Executor state tasks |
| Stateful stage | Executor state tasks |
| State Store | RocksDB State Store |
| Progress and state checkpoints | `checkpointLocation` on a shared filesystem |
| External output | Kafka output topic |

Sources: [Spark 3.5.7 Continuous Processing](https://spark.apache.org/docs/3.5.7/structured-streaming-programming-guide.html#continuous-processing), [Spark 4.1 release](https://spark.apache.org/releases/spark-release-4.1.0.html), [Spark 4.3 Real-Time Mode](https://spark.apache.org/docs/4.3.0/streaming/real-time-mode.html), [Spark 4.3 release](https://spark.apache.org/releases/spark-release-4-3-0.html), [Standalone mode](https://spark.apache.org/docs/4.3.0/spark-standalone.html), [Cluster mode](https://spark.apache.org/docs/4.3.0/cluster-overview.html), [Checkpoints](https://spark.apache.org/docs/4.3.0/streaming/apis-on-dataframes-and-datasets.html#recovering-from-failures-with-checkpointing), and [Kafka connector](https://spark.apache.org/docs/4.3.0/streaming/structured-streaming-kafka-integration.html).
