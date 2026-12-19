# Spark: Remote Shuffle with Celeborn <!-- ddd-anchor:sparkceleborn-%E3%81%AB%E3%82%88%E3%82%8B%E3%83%AA%E3%83%A2%E3%83%BC%E3%83%88%E3%82%B7%E3%83%A3%E3%83%83%E3%83%95%E3%83%AB -->

## 1. Scope and Context <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E4%BD%8D%E7%BD%AE%E4%BB%98%E3%81%91 -->

Spark operators such as join, groupBy, and repartition redistribute map-side intermediate data by downstream partition. Standard shuffle keeps map output on the executor host's local disk for downstream tasks to fetch. Spark External Shuffle Service (ESS) is a long-running process on each compute node that can serve those local files after an executor exits, but it does not make the files independent of host or disk failure. Shuffle tracking keeps executors that hold shuffle data alive, while decommissioning can move blocks. These are separate options.

Celeborn replaces Spark's ShuffleManager and manages shuffle data on a separate pool of workers. It does not replace Spark's DAGScheduler or SQL operators. Its push-based writes are distinct from Spark's built-in push-based shuffle, which the Spark 4.2.1 documentation limits to the YARN ESS. This reference does not verify compatibility with Real-Time Mode streaming shuffle or treat the two as equivalent.

## 2. Control Plane and Placement <!-- ddd-anchor:2-%E5%88%B6%E5%BE%A1%E3%83%97%E3%83%AC%E3%83%BC%E3%83%B3%E3%81%A8%E9%85%8D%E7%BD%AE -->

The Spark driver's LifecycleManager tracks shuffle registrations, partition locations, successful map attempts, and commit state. Each executor's ShuffleClient pushes and reads data. On the first push it requests registration, and LifecycleManager asks the Celeborn Master to allocate slots. The Master chooses placements using worker resources. LifecycleManager then sends ReserveSlots to the allocated workers, which prepare storage for each PartitionLocation. The Master can use Raft for high availability and is not in the normal shuffle data path.

## 3. Writes and Physical Layout <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E7%89%A9%E7%90%86%E6%A7%8B%E9%80%A0 -->

A map task groups data by partition, and the ShuffleClient compresses, buffers, and pushes it to the assigned worker. The worker merges batches for the same reducer partition and writes them to a file. A Spark ReducePartition file contains chunks whose start offsets are held in an in-memory index. An example default chunk size is 8 MiB; it can vary by configuration and version. A push acknowledgment does not mean the data has been flushed to disk.

With replication enabled, the worker sends data to its peer and waits for the peer's acknowledgment before acknowledging the client. Replication is configurable. Once LifecycleManager has received MapperEnd for each map ID, it sends CommitFiles. Workers flush buffered data and report the outcome. LifecycleManager checks for a successfully committed copy of each PartitionLocation; this does not mean all copies succeeded or that storage was synchronized to durable media. Different arrival orders mean a chunk number may refer to different data in the primary and replica.

## 4. Reads and Cleanup <!-- ddd-anchor:4-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%A8%E5%BE%8C%E7%89%87%E4%BB%98%E3%81%91 -->

The reduce task gets the reducer file locations from LifecycleManager, sends OpenStream to a worker to obtain a stream handle and chunk information, and reads data with ChunkFetchRequest. The worker tracks read offsets; the client does not fetch a complete index of file byte offsets as part of opening the stream. When shuffle data is no longer needed, LifecycleManager requests release and worker storage is reclaimed later. These are temporary intermediate files, not final results or persistent tables.

## 5. Failures and Duplicate Data <!-- ddd-anchor:5-%E9%9A%9C%E5%AE%B3%E3%81%A8%E9%87%8D%E8%A4%87 -->

On push failure, Revive can switch to a PartitionLocation in a new epoch. On fetch failure, the client can retry up to configured limits or switch to an available replica. Low disk space or a large partition may trigger a split. Reads select batches from the attempt LifecycleManager recorded through MapperEnd for each map ID, then use batch IDs to discard duplicate sends. LifecycleManager does not look up the attempt Spark selected. Celeborn cannot mask every read failure or replica loss; unrecoverable cases may require Spark-side retry or recomputation.

## 6. Spark Configuration and Operations <!-- ddd-anchor:6-spark-%E8%A8%AD%E5%AE%9A%E3%81%A8%E9%81%8B%E7%94%A8 -->

Distribute a Celeborn client JAR compatible with the Spark and Scala versions to the driver and executors, and configure properties including `spark.shuffle.manager=org.apache.spark.shuffle.celeborn.SparkShuffleManager` and `spark.celeborn.master.endpoints`. The official instructions specify the Kryo serializer. Check supported versions for each release. AUTO can fall back to Spark's built-in shuffle based on worker availability, quota, or partition count. NEVER fails if fallback is required. With dynamic allocation, check the interaction between protection for local shuffle during fallback, CelebornShuffleDataIO in Spark 3.5 or later, shuffle tracking, ESS, and decommissioning.

Compute resources and shuffle capacity can scale separately, but you must allow for worker disk capacity and bandwidth, networking, replication, concurrent use, monitoring, and cleanup. Performance is workload-dependent; adding a network path does not always make it faster.

## 7. Related Products and Implementation Example <!-- ddd-anchor:7-%E9%A1%9E%E4%BC%BC%E8%A3%BD%E5%93%81%E3%81%A8%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Apache Uniffle is a separate remote shuffle service with a Coordinator and Shuffle Servers. The servers merge data and can use storage such as local disk or HDFS depending on configuration. Do not assume its API, operations, or data placement match Celeborn's.

This representative deployment combines a self-managed Spark Standalone cluster, an independent pool of Celeborn Masters and Workers, and local disks on workers. It is neither a real deployment nor a hardware-tested configuration. The example enables replication between workers. Choose the number of instances, network design, authentication, and capacity for the environment. The driver hosts LifecycleManager; executors host the map and reduce ShuffleClients; the Master handles placement; workers handle storage and replication; disks hold partition files.

Sources: [Spark Dynamic Allocation](https://spark.apache.org/docs/4.0.0/job-scheduling.html#dynamic-resource-allocation), [Celeborn Architecture](https://celeborn.apache.org/docs/latest/developers/overview/), [LifecycleManager](https://celeborn.apache.org/docs/latest/developers/lifecyclemanager/), [ShuffleClient](https://celeborn.apache.org/docs/latest/developers/shuffleclient/), [Worker Storage](https://celeborn.apache.org/docs/latest/developers/storage/), [Fault Tolerance](https://celeborn.apache.org/docs/latest/developers/faulttolerant/), [Celeborn Spark Configuration](https://celeborn.apache.org/docs/latest/deploy/), [Uniffle Architecture](https://uniffle.apache.org/docs/intro/).
