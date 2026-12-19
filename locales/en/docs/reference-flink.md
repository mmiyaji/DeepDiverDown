# Apache Flink: Basic Architecture <!-- ddd-anchor:apache-flink-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

Based on the stable Flink documentation (nightlies.apache.org), this page outlines the components, the data flow, and where each part runs. Job graphs and slots, event time, state and checkpoints, and operation on Kubernetes are covered in the “Deep Dive into the Mechanics” diagrams.

## 1. Where Flink Fits <!-- ddd-anchor:1-flink-%E3%81%AE%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91 -->

Flink is a distributed processing engine for stateful processing of unbounded and bounded data streams. Its APIs are organized into four layers. At the lowest layer, ProcessFunction offers fine-grained control over state and time-based callbacks. The DataStream API provides building blocks for transformations, joins, windows, and state, and is where many applications are written. The Table API offers declarative relational operations, and SQL sits at the top layer, where you write queries.

## 2. JobManager and TaskManager <!-- ddd-anchor:2-jobmanager-%E3%81%A8-taskmanager -->

The runtime consists of two types of processes: a JobManager and one or more TaskManagers. The client is not part of the runtime; it builds the dataflow and submits it.

- **Dispatcher**: Provides the REST interface that accepts submissions, as well as the Web UI, and starts a JobMaster for each job.
- **JobMaster**: Manages the execution of a single job’s JobGraph. There is one per job.
- **ResourceManager**: Responsible for allocating resources, including task slots. In Standalone mode it only distributes the slots of existing TaskManagers, whereas on Kubernetes and similar platforms it can request TaskManagers from the underlying infrastructure.
- **TaskManager**: A JVM process that executes Tasks, holds buffers, and exchanges data streams. The smallest unit of scheduling is the task slot.
- When high availability is configured, one JobManager becomes the leader and the others act as standbys.

## 3. Data Flow: Source, Task, Sink <!-- ddd-anchor:3-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8Csourcetasksink -->

A source reads events from an external system such as Kafka. Tasks made up of chained operators run concurrently in TaskManager slots, and a sink writes results externally. Operator chaining combines multiple operators in one single-threaded task, reducing inter-thread handoffs and buffering. With one shared default slot-sharing group, the required slot count is the highest parallelism actually used by an operator, not the configured maximum parallelism for keyed state.

## 4. State Backends and Checkpoint Storage <!-- ddd-anchor:4-%E7%8A%B6%E6%85%8B%E3%83%90%E3%83%83%E3%82%AF%E3%82%A8%E3%83%B3%E3%83%89%E3%81%A8%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88%E4%BF%9D%E5%AD%98%E5%85%88 -->

- The **state backend** determines where keyed state is held while the job is running. `state.backend.type` can be `hashmap` (the default, JVM heap), `rocksdb` (TaskManager local disk), or `forst` (experimental).
- The **checkpoint storage** is where completed checkpoints are kept. Specifying `execution.checkpointing.dir` selects filesystem-based storage; if it is not specified, checkpoints are kept in JobManager memory. The two are chosen independently.
- Checkpoints take a consistent snapshot of the input positions and each Operator’s state by sending barriers downstream from the Sources. On failure, state is restored from the latest completed checkpoint and the Sources are rewound to the saved positions.
- EmbeddedRocksDBStateBackend supports incremental checkpoints. The experimental ForStStateBackend always takes asynchronous incremental snapshots and does not support full snapshots, canonical savepoints, changelog, or file-merging checkpoints. For details, see “Flink: State Backends and Checkpoints.”

## 5. Running Flink <!-- ddd-anchor:5-%E5%8B%95%E3%81%8B%E3%81%97%E6%96%B9 -->

- **Application cluster**: Dedicated to a single application; `main()` runs on the cluster, and the cluster’s lifetime matches the application’s. Offers good resource isolation.
- **Session cluster**: Long-running and accepts multiple jobs. Slots are allocated at submission and released when the job finishes. Because resources are shared among jobs, a failure such as a TaskManager crash affects all jobs. There is no startup wait, making it well suited to short, interactive workloads.
- Deployment targets include Standalone, Kubernetes (native), and managed services. Job Cluster is documented as deprecated.

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

“A job is submitted and starts running”: slots are allocated via Client → Dispatcher → JobMaster → ResourceManager, Tasks are deployed, and events flow from Source to Sink. “Checkpointing and recovery”: the JobMaster injects barriers, each Task writes its state to checkpoint storage, and on failure the job resumes from the latest completed checkpoint.

## 7. Implementation Example: Amazon Managed Service for Apache Flink and MSK <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-managed-service-for-apache-flink-%E3%81%A8-msk -->

The user uploads the application code to S3 and creates an application in the service. The service runs Flink, which reads from an orders topic in MSK and writes to another topic.

| Function | Component |
| --- | --- |
| Client | AWS Console / CLI (CreateApplication, StartApplication) |
| Dispatcher, JobMaster, ResourceManager, Task, state backend | Managed Service for Apache Flink application (internal placement unverified) |
| Checkpoint storage | Service-managed checkpoints and snapshots (storage location unverified) |
| Source・Sink | Amazon MSK topics |

This example adds application code in S3, an IAM service execution role, and CloudWatch Logs. Capacity is measured in KPUs (1 vCPU, 4 GB of memory, and 50 GB of running application storage each); `Parallelism / ParallelismPerKPU` determines the allocated KPU count, with one additional KPU billed for orchestration. Checkpointing is enabled by default, with a 60,000 ms interval and a 5,000 ms minimum pause. AWS operates the runtime infrastructure. The customer manages the code, parallelism, checkpoint settings, and permissions. The sources reviewed do not state the scope of access to JobManager and TaskManager internals.

The AWS account boundary indicates the logical ownership of the resources used in this implementation example. In the 3D view, the Flink application and the service-managed recovery data are placed in the same zone. MSK, S3, IAM, and CloudWatch Logs are placed in separate zones within the same account.

## 8. Implementation Example: Self-Hosted Standalone Cluster with Kafka and HDFS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%83%9B%E3%82%B9%E3%83%88%E3%81%AE-standalone-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%81%A8-kafkahdfs -->

The JobManager and TaskManagers run on self-managed servers, read from a self-managed Kafka cluster, and store checkpoints in HDFS.

| Function | Component |
| --- | --- |
| Client | Flink CLI・Web UI |
| Dispatcher・JobMaster・ResourceManager | JobManager process |
| Task | TaskManager processes on multiple hosts |
| State backend | EmbeddedRocksDBStateBackend (TaskManager local disk) |
| Checkpoint storage | HDFS (an hdfs:// path in `execution.checkpointing.dir`) |
| Source・Sink | Self-managed Kafka topics |

Everything is operated by the user. The Standalone startup procedure, HA configuration, Java version, and actual runtime behavior are unverified. The diagram is a representative example assembled from the official documentation.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Flink · Flink Architecture](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/flink-architecture/)
- [Flink · Overview](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/overview/)
- [Flink · Stateful Stream Processing](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/stateful-stream-processing/)
- [Flink · State Backends](https://nightlies.apache.org/flink/flink-docs-stable/docs/ops/state/state_backends/)
- [Flink · Native Kubernetes](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/resource-providers/native_kubernetes/)
- [Flink · Standalone deployment](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/resource-providers/standalone/overview/)
- [Flink · Kafka connector](https://nightlies.apache.org/flink/flink-docs-stable/docs/connectors/datastream/kafka/)
- [Managed Service for Apache Flink · How it works](https://docs.aws.amazon.com/managed-flink/latest/java/how-it-works.html)
- [Managed Service for Apache Flink · Fault tolerance](https://docs.aws.amazon.com/managed-flink/latest/java/how-fault.html)
- [Managed Service for Apache Flink · Application scaling](https://docs.aws.amazon.com/managed-flink/latest/java/how-scaling.html)
