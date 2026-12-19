# Databricks: RocksDB state and checkpoints <!-- ddd-anchor:databricksrocksdb-%E7%8A%B6%E6%85%8B%E3%81%A8%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Trace RocksDB, changelog checkpoints, and recovery in stateful Structured Streaming. This explanatory model combines official sources; it is not a production deployment or case study.

The Spark Structured Streaming diagram covers the general flow of micro-batches, state, and recovery. This diagram focuses on RocksDB, changelog checkpointing, and asynchronous state checkpointing on Databricks. Databricks Runtime 17.3 LTS and later enable RocksDB and changelog checkpointing by default. Asynchronous state checkpointing is a separate feature.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **Replayable input**: Read input events and their positions.
- **Batch progress**: Track each micro-batch's input range and completion.
- **Stateful operations**: Run per-key aggregates and similar operations, reading and writing the state store.
- **Local state store**: RocksDB manages per-key state using native memory and local disk.
- **State changes**: Changelog checkpointing records each batch's changes in durable storage.
- **State snapshots**: Save snapshots in the background to speed recovery.
- **Offsets and completion records**: Keep input positions, commits, and query and state metadata in the checkpoint.
- **Write results**: Save results to a sink. Processing guarantees depend on the sink's capabilities.
- **Recover after failure**: Restore progress and state from the checkpoint and replay input as needed.

## 3. Processing flow <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. Update per-key RocksDB state for each event in the input range.
2. Batch processing records changes and progress and writes results. State snapshots are made in the background. This does not imply a single transaction for sink output and checkpoints.
3. After a failure, restore saved state and progress and replay input as needed.

RocksDB uses native memory and local disk. Changelog checkpointing records changes in durable storage and uses background snapshots to reduce recovery replay. Changing that setting for an existing RocksDB query requires a job restart. Toggling it while preserving an existing checkpoint is different from changing the state store provider, which requires a new checkpoint.

## 4. Considerations <!-- ddd-anchor:4-%E7%95%99%E6%84%8F%E7%82%B9 -->

Changelog checkpointing and asynchronous state checkpointing are separate features. Asynchronous state checkpointing requires the RocksDB state store and can overlap the next micro-batch's computation with state checkpointing. Recovery may need to rerun multiple batches. Exactly-once behavior depends on the sources, sinks, and how they are used.

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

In the Databricks control plane, Lakeflow Jobs starts and retries a job configured for continuous operation. The job runs on classic jobs compute in the customer's AWS account. Databricks Runtime drivers and workers run on the cluster's EC2 nodes. RocksDB uses worker-local memory and disk.

In this example, S3 in the same customer AWS account as the cluster stores a query-specific checkpoint and the output Delta table. AWS operates S3 infrastructure; the customer manages bucket configuration, data, and access permissions.

The customer sets the compute environment and trigger in the job and configures Kafka connectivity and authentication. On rerun, Structured Streaming reads the same checkpoint and resumes from the required Kafka offsets. Kafka is an external input; its provider and location are unspecified. The required records must still be retained by the topic.

| Function | Component |
| --- | --- |
| Replayable input | External Kafka topic |
| Batch progress | Spark driver on classic jobs compute |
| Stateful operations | Spark executor on a worker |
| Local state store | Worker-local RocksDB state store |
| State changes | Changelog in the S3 checkpoint |
| State snapshots | RocksDB snapshot in the S3 checkpoint |
| Offsets and completion records | Offset and commit logs in the S3 checkpoint |
| Write results | Delta output table on S3 |
| Recovery | Lakeflow Jobs retries, then Structured Streaming restores progress and state |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Improve stateful pipeline performance](https://www.databricks.com/blog/deep-dive-latest-performance-improvements-stateful-pipelines-apache-spark-structured-streaming)
- [Configure the RocksDB state store](https://docs.databricks.com/aws/en/structured-streaming/rocksdb-state-store)
- [Databricks Runtime 17.3 LTS release notes](https://docs.databricks.com/aws/en/release-notes/runtime/17.3lts)
- [Structured Streaming checkpoints](https://docs.databricks.com/aws/en/structured-streaming/checkpoints)
- [Asynchronous state checkpointing](https://docs.databricks.com/aws/en/structured-streaming/async-checkpointing)
- [Databricks compute](https://docs.databricks.com/aws/en/compute/)
- [Databricks on AWS architecture](https://docs.databricks.com/aws/en/getting-started/high-level-architecture)
- [Configure classic compute](https://docs.databricks.com/aws/en/compute/configure)
- [Configure production Structured Streaming jobs](https://docs.databricks.com/aws/en/structured-streaming/production)
- [Continuous Lakeflow Jobs](https://docs.databricks.com/aws/en/jobs/continuous)
- [Connect to Apache Kafka](https://docs.databricks.com/aws/en/connect/streaming/kafka)
- [Spark Structured Streaming Kafka connector](https://spark.apache.org/docs/latest/streaming/structured-streaming-kafka-integration.html)
- [Streaming writes to Delta tables](https://docs.databricks.com/aws/en/structured-streaming/delta-lake)
- [Amazon S3 shared responsibility model](https://docs.aws.amazon.com/AmazonS3/latest/userguide/security.html)
