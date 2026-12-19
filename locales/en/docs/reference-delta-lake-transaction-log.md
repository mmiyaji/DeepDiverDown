# Delta Lake: Transaction log and checkpoints <!-- ddd-anchor:delta-lake%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%AD%E3%82%B0%E3%81%A8%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This page covers how `_delta_log` in the table directory supports commits, checkpoints, log replay at read time, and conflict detection for concurrent writes. File compaction and deletion are covered in [Delta Lake: Compaction and old-file removal](reference-delta-lake-optimize-vacuum.md).

## 2. JSON commits <!-- ddd-anchor:2-json-%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

After writing new data files, the writer creates a JSON commit for the next version in `_delta_log`. Its filename is the version number zero-padded to 20 digits with a .json suffix, and it contains actions such as `add`, `remove`, and `metaData`. Commit version creation relies on exclusive creation that fails if a file by that name already exists. Source: [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)

## 3. Log replay <!-- ddd-anchor:3-%E3%83%AD%E3%82%B0%E3%81%AE%E5%86%8D%E7%94%9F -->

Readers apply the actions in `_delta_log` in order to determine the active data files. Files marked `remove` drop out of the set. If another commit occurs during the read, the reader still uses the state of the version selected at the start. Source: same as above.

## 4. Checkpoints <!-- ddd-anchor:4-%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

A checkpoint summarizes the table state at a specific version. Classic checkpoints are Parquet. The main file of a UUID-named V2 checkpoint is JSON or Parquet and may reference Parquet sidecars. Use `_last_checkpoint` as a hint to locate a recent checkpoint, but select a complete one at or before the target version. Then replay the subsequent numbered JSON commits in order through the target version. If there is no suitable checkpoint, a complete commit history still lets readers reconstruct the snapshot. Source: same as above.

## 5. Optimistic concurrency control <!-- ddd-anchor:5-%E6%A5%BD%E8%A6%B3%E7%9A%84%E4%B8%A6%E8%A1%8C%E5%88%B6%E5%BE%A1 -->

A writer reads the latest version, writes new files, and validates before committing. If a subsequent commit removed a file the writer read or added files within a range it read, validation can fail with an exception such as `ConcurrentDeleteReadException` or `ConcurrentAppendException`. INSERT operations do not conflict with each other. UPDATE, DELETE, MERGE, and compaction can conflict when they touch the same files. Source: [Concurrency control](https://docs.delta.io/latest/concurrency-control.html)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In “Check conflicts, commit, and replay for reads,” write data files, check commits made since the read, and create the next version. Readers use `_last_checkpoint` as a hint to locate a complete checkpoint at or before the target version, replay subsequent commits through the target, and read the active files.

## 7. Implementation example: AWS EMR on EC2, Spark, and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2sparks3 -->

Spark on EMR on EC2 uses Delta Lake to write and read a table in S3. The S3 prefix holds both data files and `_delta_log`.

| Function | Component |
| --- | --- |
| Write engine | Spark writer job |
| Conflict check | Delta library in Spark |
| New data files | Parquet in S3 |
| JSON commit file | `_delta_log` in S3 |
| Checkpoint and `_last_checkpoint` | The same `_delta_log` |
| Read engine and reconstructed table state | Spark reader job |

EMR manages the EC2 cluster; YARN allocates Spark execution resources. Concurrent writes from multiple clusters require the separate LogStore configuration shown in the overview example. This design combines official documentation and has not been tested in a real deployment.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The default checkpoint interval, conflict retry policy, and concurrent commit behavior on S3 were not verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md)
- [Concurrency control](https://docs.delta.io/latest/concurrency-control.html)
- [Use a Delta Lake cluster with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/Deltausing-cluster-spark.html)
- [Delta Lake Storage configuration](https://docs.delta.io/delta-storage/)
