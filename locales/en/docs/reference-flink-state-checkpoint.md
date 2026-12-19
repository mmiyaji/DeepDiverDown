# Flink: State Backends and Checkpoints <!-- ddd-anchor:flink%E7%8A%B6%E6%85%8B%E3%83%90%E3%83%83%E3%82%AF%E3%82%A8%E3%83%B3%E3%83%89%E3%81%A8%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

Based on the stable Flink documentation, this guide follows where state is stored, how checkpointing works, and the scope of exactly-once guarantees. Prerequisite: "Flink: Event Time, Watermarks, and Windows" (window state).

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: keyed state, state backends, checkpoints and their storage, and recovery.
- Kubernetes operations are covered in the next diagram.

## 2. Keyed State and Key Groups <!-- ddd-anchor:2-%E3%82%AD%E3%83%BC%E4%BB%98%E3%81%8D%E7%8A%B6%E6%85%8B%E3%81%A8%E3%82%AD%E3%83%BC%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97 -->

- Keyed state is an embedded key/value store that is partitioned and distributed along with the keyed stream. Access is limited to the key of the current event.
- A key group is the smallest unit for redistributing state, and the number of key groups equals the maximum parallelism.

## 3. State Backends <!-- ddd-anchor:3-%E7%8A%B6%E6%85%8B%E3%83%90%E3%83%83%E3%82%AF%E3%82%A8%E3%83%B3%E3%83%89 -->

| | HashMapStateBackend | EmbeddedRocksDBStateBackend |
| --- | --- | --- |
| State location | Objects on the JVM heap | RocksDB on the TaskManager's local disk |
| Format | Not serialized | Serialized byte arrays |
| Limit | Cluster memory | Disk (up to 2^31 bytes per key or value) |
| Speed | Fast | Slower, due to serialization on every access |
| Incremental checkpoints | Unsupported | Supported |

- `state.backend.type` defaults to `hashmap`. `rocksdb` and the experimental `forst` can also be specified. ForSt can place SST files on S3 or similar storage, but the documentation describes it as experimental, so it cannot be considered production-ready.

## 4. Checkpoint Procedure <!-- ddd-anchor:4-%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88%E3%81%AE%E6%89%8B%E9%A0%86 -->

- The checkpoint coordinator triggers the checkpoint, and source tasks insert barriers into the streams. In aligned mode, barriers do not overtake records, and operators with multiple inputs wait for a barrier on every input.
- The checkpoint completes once all required tasks have taken their snapshots and acknowledged completion to the coordinator. Barrier arrival at the sinks is not sufficient.
- At-least-once mode skips barrier alignment. Unaligned checkpoints (`execution.checkpointing.unaligned.enabled`) are different: they also snapshot in-flight buffers rather than waiting for alignment. They require exactly-once mode and a single concurrent checkpoint.

## 5. Storage and Configuration <!-- ddd-anchor:5-%E4%BF%9D%E5%AD%98%E5%85%88%E3%81%A8%E8%A8%AD%E5%AE%9A -->

- Checkpoint storage is chosen separately from the state backend. If `execution.checkpointing.dir` is set, file system storage (`filesystem`) is used; otherwise, JobManager memory storage (`jobmanager`) is used.
- Key settings: `execution.checkpointing.interval`, `mode` (default EXACTLY_ONCE), `min-pause` (default 0), `timeout` (default 10 minutes), `max-concurrent-checkpoints` (default 1), `tolerable-failed-checkpoints` (default 0), `externalized-checkpoint-retention` (default: not retained), `execution.checkpointing.incremental`.
- If failures continue beyond the tolerable count, the job fails over.

## 6. Scope of Exactly-Once <!-- ddd-anchor:6-exactly-once-%E3%81%AE%E7%AF%84%E5%9B%B2 -->

- Exactly-once for state relies on restoring from a checkpoint and rewinding the Source (for example, Kafka offsets). The Source must be able to rewind to a specified position.
- KafkaSource commits offsets back to Kafka only for monitoring; these commits are not used for recovery.
- KafkaSink offers NONE (default), AT_LEAST_ONCE, and EXACTLY_ONCE for `DeliveryGuarantee`. With EXACTLY_ONCE, KafkaSink writes into Kafka transactions and commits them after receiving checkpoint completion notification. `setTransactionalIdPrefix` is required; make it unique within the Kafka cluster. Set consumers’ `isolation.level` so they read only committed records. Set `transaction.timeout.ms` to at least the sum of the maximum checkpoint and restart durations.
- End-to-end guarantees that include external systems depend on the Source and Sink connectors.

## 7. Recovery and Savepoints <!-- ddd-anchor:7-%E5%BE%A9%E6%97%A7%E3%81%A8%E3%82%BB%E3%83%BC%E3%83%96%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

- Flink selects the latest completed checkpoint, redeploys the dataflow, restores state, and rewinds sources to their saved positions. For an incremental RocksDB checkpoint, restoration reads the files referenced by that checkpoint’s state handles, which can include SST files shared with other checkpoints.
- Savepoints are triggered manually and do not expire when newer checkpoints complete. They can be used for program or cluster upgrades.

## 8. Scenario <!-- ddd-anchor:8-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Aligned example: the coordinator tells sources to insert barriers → operators wait for barriers on all inputs and persist state → the checkpoint completes after all required task acknowledgments, and KafkaSink commits the transactions → after a failure, state and input positions are restored from the latest completed checkpoint.

## 9. Implementation Example: Flink, RocksDB, S3, and MSK on EKS <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-flinkrocksdbs3msk -->

JobManager and TaskManager Pods on EKS read from an MSK orders topic, keep state in RocksDB, store checkpoints in S3, and write with exactly-once to an MSK aggregation topic.

| Function | Component |
| --- | --- |
| Checkpoint coordination | JobManager Pod |
| Keyed operator | TaskManager Pods |
| State backend | EmbeddedRocksDBStateBackend (node local disk) |
| Checkpoint storage | S3 directory (`execution.checkpointing.dir`) |
| Source・Sink | Two MSK topics |

Additional components are the EKS Kubernetes API and IAM roles that grant Pods access to S3 and MSK. AWS operates the EKS, S3, and MSK infrastructure; the user manages the Flink configuration, jobs, and permissions. The Flink file system configuration required for S3, the disk type, the specific permissions, and version compatibility are unconfirmed. Actual behavior has not been tested.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Flink · Stateful Stream Processing](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/stateful-stream-processing/)
- [Flink · State Backends](https://nightlies.apache.org/flink/flink-docs-stable/docs/ops/state/state_backends/)
- [Flink · Checkpointing](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/fault-tolerance/checkpointing/)
- [Flink · Kafka connector](https://nightlies.apache.org/flink/flink-docs-stable/docs/connectors/datastream/kafka/)
- [Flink · Parallel Execution](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/execution/parallel/)
- [Flink · Kubernetes HA Services](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/ha/kubernetes_ha/)
- [Flink · Native Kubernetes](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/resource-providers/native_kubernetes/)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
