# Apache Spark Architecture <!-- ddd-anchor:apache-spark-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This diagram shows how one batch application runs in Spark cluster mode. The two Executors and the storage layout are illustrative. Spark Standalone, YARN, or Kubernetes can serve as the Cluster Manager. The diagram shows application roles and data flow, not measured performance or deployment-specific settings.

Source: [Apache Spark Cluster Mode Overview](https://spark.apache.org/docs/latest/cluster-overview.html)

## 2. Application Submission <!-- ddd-anchor:2-%E3%82%A2%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AE%E6%8A%95%E5%85%A5 -->

An operator or job management tool uses `spark-submit` to submit the application. The Driver runs the main program and coordinates distributed execution through the `SparkContext`. In client mode, the Driver runs in the submitting process. In cluster mode, the cluster launches the Driver. The arrows trace application submission through Driver startup.

Sources: [Submitting Applications](https://spark.apache.org/docs/latest/submitting-applications.html) and [Cluster Mode Overview](https://spark.apache.org/docs/latest/cluster-overview.html).

## 3. Resource Allocation and Execution Processes <!-- ddd-anchor:3-%E8%B3%87%E6%BA%90%E5%89%B2%E3%82%8A%E5%BD%93%E3%81%A6%E3%81%A8%E5%AE%9F%E8%A1%8C%E3%83%97%E3%83%AD%E3%82%BB%E3%82%B9 -->

The Driver obtains execution resources through the Cluster Manager. The Cluster Manager allocates resources across applications and places Executors on worker nodes. Each Executor is a process dedicated to one application and runs Tasks and caches data. The Driver and the Executors must be able to communicate.

Sources: [Cluster Mode Overview](https://spark.apache.org/docs/latest/cluster-overview.html) and [Job Scheduling](https://spark.apache.org/docs/latest/job-scheduling.html).

## 4. Job・Stage・Task

Transformations such as `filter` are evaluated lazily. An action, such as `count` or saving results, triggers execution. Dependencies divide a Job into Stages, and the Driver schedules the Tasks in each Stage on Executors. Each Task processes its assigned partition.

Sources: [RDD Operations in the RDD Programming Guide](https://spark.apache.org/docs/latest/rdd-programming-guide.html#rdd-operations) and the [Cluster Mode Overview glossary](https://spark.apache.org/docs/latest/cluster-overview.html#glossary).

## 5. Input and Shuffle <!-- ddd-anchor:5-%E5%85%A5%E5%8A%9B%E3%81%A8-shuffle -->

With file inputs, Executors read their assigned data from external storage in parallel. Operations such as `groupBy`, which group records by key, may require redistributing data across partitions. During a shuffle, upstream Tasks partition intermediate outputs, and downstream Tasks fetch the blocks they need. The diagram shows one example of data movement between Executors.

Sources: [External Datasets in the RDD Programming Guide](https://spark.apache.org/docs/latest/rdd-programming-guide.html#external-datasets) and [Shuffle Operations](https://spark.apache.org/docs/latest/rdd-programming-guide.html#shuffle-operations).

## 6. Output <!-- ddd-anchor:6-%E7%B5%90%E6%9E%9C%E3%81%AE%E5%87%BA%E5%8A%9B -->

In this file-output example, Tasks on Executors write to the output destination. For small results, `collect()` can bring the data back to the Driver. The diagram shows data written to storage; its format and how it is made available depend on the output destination.

Source: [Actions in the RDD Programming Guide](https://spark.apache.org/docs/latest/rdd-programming-guide.html#actions).

## 7. Recomputing Lost Partitions <!-- ddd-anchor:7-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E5%96%AA%E5%A4%B1%E6%99%82%E3%81%AE%E5%86%8D%E8%A8%88%E7%AE%97 -->

An RDD can use its dependencies to recompute lost partitions. The diagram shows a Task reassigned to another Executor, which reads the required inputs again. The extent of recomputation depends on what was lost and how the data was persisted.

Sources: [Overview in the RDD Programming Guide](https://spark.apache.org/docs/latest/rdd-programming-guide.html#overview) and [RDD Persistence](https://spark.apache.org/docs/latest/rdd-programming-guide.html#rdd-persistence).

## 8. Implementation Example: Spark Standalone and HDFS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone-%E3%81%A8-hdfs -->

Submit a sales aggregation job to a Spark Standalone cluster and use HDFS for both input and output. In cluster mode, the Driver starts on a Worker; tasks run in the Executors.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Application submitter | spark-submit | Submit the application JAR in cluster mode. |
| Cluster resource management | Standalone Master | Registers Workers and allocates resources to Executors. |
| Job coordination process | Driver JVM on a Worker | Divide the job into stages and schedule its tasks. |
| Task runner A | Executor JVM on Worker A | Use Worker A's local disk for shuffle data. |
| Task runner B | Executor JVM on Worker B | Run independent tasks on Worker B. |
| Input data and aggregation results | HDFS input and output paths | Keep inputs and aggregation results in separate HDFS paths. |

The following components are added in this implementation.

- Application JAR. Package the order aggregation code and specify the JAR when submitting the application.

Official documentation

- [Apache Spark Cluster Mode Overview](https://spark.apache.org/docs/latest/cluster-overview.html)
- [Submitting Applications](https://spark.apache.org/docs/latest/submitting-applications.html)
- [RDD Programming Guide](https://spark.apache.org/docs/latest/rdd-programming-guide.html)
- [Job Scheduling](https://spark.apache.org/docs/latest/job-scheduling.html)
- [Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)

## 9. Implementation Example: Amazon EMR on EKS and S3 <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-emr-on-eks-%E3%81%A8-s3 -->

Run a Spark batch job on EKS through Amazon EMR StartJobRun and aggregate order data from S3.

| Function | Component |
| --- | --- |
| Application submission | Use the AWS CLI to call the EMR `StartJobRun` API. The job submission Pod starts the Driver. |
| Cluster resource management | The EKS scheduler assigns Pods to nodes. |
| Job coordination and distributed execution | Spark Driver and Executor Pods in the same namespace. |
| Input and output | Separate S3 prefixes. |

Register the EKS namespace with an EMR virtual cluster. This example runs Pods in EKS EC2 node groups. Grant the application the required S3 permissions through the job execution role.

Official documentation

- [Job submission with EMR on EKS](https://docs.aws.amazon.com/emr/latest/EMR-on-EKS-DevelopmentGuide/getting-started.html)
- [Virtual clusters and Pod scheduling](https://docs.aws.amazon.com/emr/latest/EMR-on-EKS-DevelopmentGuide/emr-eks-how.html)
- [Job submission Pod](https://docs.aws.amazon.com/emr/latest/EMR-on-EKS-DevelopmentGuide/emr-eks-job-submitter.html)

This illustrative deployment combines official procedures. It is neither a real deployment case study nor a production-validated configuration. AWS operates the EKS control plane and the EC2 and S3 infrastructure. The operator manages resources through the Kubernetes API, including cluster configuration, node groups, jobs, S3 data, and permissions. Operators do not access control-plane servers directly. The Spark Standalone example runs the Master and Workers on self-managed Linux hosts: Worker A hosts the Driver and an Executor; Worker B hosts an Executor. A separate self-managed HDFS cluster provides storage. Plan NameNode and DataNode placement, availability, and networking for your deployment.

- [HDFS Architecture](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)
