# Flink: Job Graph, Tasks, and Slots <!-- ddd-anchor:flink%E3%82%B8%E3%83%A7%E3%83%96%E3%82%B0%E3%83%A9%E3%83%95task-%E3%81%A8%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88 -->

Based on the stable Flink documentation, this page traces how a dataflow ends up running in parallel in TaskManager slots. Prerequisite: "Apache Flink: Basic Architecture" (roles of the JobManager and TaskManager).

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: the flow by which a submitted dataflow becomes Tasks and is placed in slots.
- Time and windows are covered in "Flink: Event Time, Watermarks, and Windows", and state persistence in "Flink: State Backends and Checkpoints".

## 2. JobGraph and Parallelism <!-- ddd-anchor:2-jobgraph-%E3%81%A8%E4%B8%A6%E5%88%97%E5%BA%A6 -->

- The client assembles and submits the dataflow, and a JobMaster manages the execution of a single JobGraph.
- Parallelism can be specified at four levels: Operator, execution environment, client, and system. `setParallelism()` on an Operator takes the highest precedence; at the client level it is set with `-p` in the CLI or `parallelism` in REST, and at the system level with `parallelism.default`.
- Set maximum parallelism on an operator or execution environment with `setMaxParallelism()`. `pipeline.max-parallelism` is the program-wide default for operators without an explicit value. Maximum parallelism determines the number of key groups for partitioned state and the scaling limit. To compute it automatically, Flink adds half the actual parallelism rounded down, rounds the sum up to a power of two, and clamps it to 128–32768. The lower bound of 128 applies to this automatic calculation. Explicitly changing maximum parallelism from the original job's value makes its state incompatible for recovery.

## 3. Operator Chaining and Tasks <!-- ddd-anchor:3-operator-chaining-%E3%81%A8-task -->

- Flink combines subtasks of multiple operators into a single task that runs in one thread. This reduces inter-thread handoffs and buffering. Chaining can be changed through configuration.
- In redistributions such as keyBy, Subtasks exchange data with each other via buffers.

## 4. Slots and Slot Sharing <!-- ddd-anchor:4-%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88%E3%81%A8%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88%E5%85%B1%E6%9C%89 -->

- A slot is a fixed share of a TaskManager's resources; slots divide managed memory but not CPU. Slots in the same JVM share TCP connections and heartbeats.
- Subtasks in the same slot-sharing group can share a slot even if they belong to different tasks in the same job. With one shared default group, the required slot count is the highest parallelism actually used by an operator, not the configured maximum parallelism that determines key-group count.

## 5. JobMaster and ResourceManager <!-- ddd-anchor:5-jobmaster-%E3%81%A8-resourcemanager -->

- The Dispatcher accepts submissions and starts a JobMaster for each job.
- The ResourceManager is responsible for allocating resources, including slots. In Standalone mode, it only distributes the slots of existing TaskManagers. On Kubernetes, Flink requests TaskManager Pods through the Kubernetes API.
- The detailed slot allocation algorithm is unconfirmed.

## 6. Application and Session <!-- ddd-anchor:6-application-%E3%81%A8-session -->

- Application cluster: `main()` runs on the cluster, and the cluster's lifetime matches that of the application. On native Kubernetes, submit with `--target kubernetes-application`; Flink cleans up the resources on termination (recommended for production).
- Session cluster: long-running; slots are acquired at submission and released when the job finishes. There is no wait for resources to start, but a failure affects all jobs.
- On native Kubernetes, the JobManager is a Deployment named by `kubernetes.cluster-id` (restart policy: always), and the TaskManagers are Pods requested by the ResourceManager through the Kubernetes API (restart policy: never).

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

The client turns the dataflow into a JobGraph and submits it → the JobMaster requests slots from the ResourceManager → slots are allocated and Subtasks are deployed → Subtasks run in the slots and exchange data through redistribution.

## 8. Implementation Example: Application Mode on EKS (Native Kubernetes) <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-application-%E3%83%A2%E3%83%BC%E3%83%89native-kubernetes -->

On EKS nodes, Flink uses the Kubernetes API directly to run the JobManager Pod and TaskManager Pods.

| Function | Component |
| --- | --- |
| Client | Flink CLI（`--target kubernetes-application`） |
| JobGraph・Dispatcher・JobMaster・ResourceManager | JobManager Pod（Deployment） |
| Slots, Subtasks, data exchange | TaskManager Pods |

The added components are the EKS Kubernetes API and EC2 nodes. Calling the API requires the service account to have RBAC permissions to create and delete Pods. The job JAR is either built into the image or distributed as an artifact. The image location, number of nodes, and node size are unconfirmed. AWS operates the EKS control plane and the EC2 infrastructure; the user manages the Flink configuration, images, jobs, and parallelism. Actual behavior is untested.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Flink · Flink Architecture](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/flink-architecture/)
- [Flink · Parallel Execution](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/execution/parallel/)
- [Flink · Native Kubernetes](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/resource-providers/native_kubernetes/)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
