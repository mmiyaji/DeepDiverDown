# RisingWave: Barriers, checkpoints, and recovery <!-- ddd-anchor:risingwave%E3%83%90%E3%83%AA%E3%82%A2%E3%81%A8%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88%E5%BE%A9%E6%97%A7 -->

Using the official documentation at docs.risingwave.com, this guide follows how RisingWave uses barriers to create checkpoints, resumes after failures, and times delivery through sinks. See “Hummock storage and compaction” first.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- This guide covers barriers, checkpoints, recovery, sink commit intervals, and Meta backups.
- The sources reviewed do not explain recovery details such as checkpoint selection or duration. This guide covers only what those sources establish and leaves epochs out of scope.

## 2. Barriers and checkpoints <!-- ddd-anchor:2-barrier-%E3%81%A8-checkpoint -->

- RisingWave uses the Chandy–Lamport algorithm to create checkpoints. A checkpoint is a consistent snapshot of system-wide state.
- **Barrier**: A synchronization marker injected periodically into the streaming data flow. It travels through operators alongside data and coordinates state flushing and checkpoint completion.
- Meta injects barriers. Streaming nodes commit their state and forward the barriers downstream. A consistent checkpoint is finalized after all checkpoint barriers have been collected and their associated state has been uploaded and persisted in object storage.
- `barrier_interval_ms` defaults to 1,000 (one barrier per second). `checkpoint_frequency` defaults to 1 (one checkpoint per barrier). Use `ALTER SYSTEM SET` to configure the settings globally and `ALTER DATABASE` to configure them per database. These settings affect latency, throughput, and load. The defaults do not guarantee checkpoint completion times or recovery duration.

## 3. Persisting state <!-- ddd-anchor:3-%E7%8A%B6%E6%85%8B%E3%81%AE%E6%B0%B8%E7%B6%9A%E5%8C%96 -->

- Compute buffers changes since the last checkpoint (dirty state) in memory. It flushes them when the buffer crosses its threshold or a checkpoint is created.
- At a checkpoint, changes to operator state and output results are persisted in durable remote storage, such as S3-compatible storage, GCS, or HDFS.
- Much of the memory serves as a cache. More memory can improve caching.

## 4. Recovery after a failure <!-- ddd-anchor:4-%E9%9A%9C%E5%AE%B3%E3%81%8B%E3%82%89%E3%81%AE%E5%86%8D%E9%96%8B -->

- After a failure, Meta recreates actors from the last checkpoint.
- `RECOVER` manually initiates streaming recovery. Processing may pause temporarily. Recovery can take longer if the cluster has accumulated writes that have not reached the state store.
- `DROP` and `CANCEL JOBS` take effect with barriers, so high barrier latency can delay their effects.
- The reviewed documentation does not describe the details of checkpoint selection, recovery duration, or how a source read position is restored.

## 5. Sink delivery <!-- ddd-anchor:5-sink-%E3%81%B8%E3%81%AE%E9%85%8D%E4%BF%A1 -->

- Sink decoupling inserts a buffer queue between the sink and its destination to reduce the impact of slow destinations on RisingWave. The documentation says this is enabled by default for all sinks.
- For a typical decoupled sink, the documented default commit interval is 10 checkpoints (`commit_checkpoint_interval`). A non-decoupled sink typically commits at every checkpoint; Iceberg defaults to every 60. Actual visibility depends on checkpoint progress, connector settings, and the destination.
- Delivery guarantees: Iceberg supports exactly-once delivery (`is_exactly_once = true`, the default; sink decoupling is required). Non-transactional Kafka, Kinesis, Elasticsearch, and NATS provide at-least-once delivery. Append-only sinks can produce duplicates. Where supported, repeated upserts with the same primary key affect the same row; this does not guarantee exactly-once transport.

## 6. Metadata backups <!-- ddd-anchor:6-meta-%E3%81%AE%E3%83%90%E3%83%83%E3%82%AF%E3%82%A2%E3%83%83%E3%83%97 -->

- A metadata snapshot is a point-in-time backup of Meta’s data. It is stored in object storage. Snapshots are created only on request, for example using `risectl meta backup-meta`; there is no built-in scheduler.
- SST files are not copied. Configure the snapshot destination with `backup_storage_url` and `backup_storage_directory`. If those are unset, the defaults are the state store URL and `{data_directory}/backup`.
- To restore, stop all nodes, prepare an empty metadata store, and run `risectl meta restore-meta`. Do not run two clusters against the same SSTs.

## 7. Implementation example: EKS and S3 on AWS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ekss3 -->

This uses the same AWS architecture as “RisingWave basic architecture.” The Meta pod injects barriers, finalizes checkpoints, and starts recovery. Actors and the sink buffer run in Compute pods. The example stores checkpoint state and metadata snapshots in S3 (the default snapshot location is under the state store URL).

| Function | Component |
| --- | --- |
| Barrier injection, checkpoint finalization, and recovery | Meta Pod |
| First actors in the graph, downstream actors, unpersisted state, and the sink buffer | Compute Pod |
| Checkpoint persistence and metadata snapshots | Amazon S3 |
| Output destination | External systems (hosting locations unspecified) |
| Metadata | RDS for PostgreSQL (added in this implementation) |

This example adds the path from Meta to S3 for saving snapshots. Its details, including permissions, have not been verified. The diagram combines official sources and has not been tested. Failover with two Meta nodes has not been verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [RisingWave · Data persistence](https://docs.risingwave.com/reference/data-persistence)
- [RisingWave · Architecture](https://docs.risingwave.com/get-started/architecture)
- [RisingWave · Key concepts](https://docs.risingwave.com/reference/key-concepts)
- [RisingWave · FAQ (using RisingWave)](https://docs.risingwave.com/faq/faq-using-risingwave)
- [RisingWave · Sink data from RisingWave](https://docs.risingwave.com/delivery/overview)
- [RisingWave · Meta backup](https://docs.risingwave.com/operate/meta-backup)

- [RisingWave fault tolerance](https://docs.risingwave.com/reference/fault-tolerance)
