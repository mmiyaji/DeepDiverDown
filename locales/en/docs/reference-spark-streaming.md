# Spark Streaming (DStreams): legacy batch intervals and recovery <!-- ddd-anchor:spark-streamingdstreams%E6%97%A7-api-%E3%81%AE%E3%83%90%E3%83%83%E3%83%81%E9%96%93%E9%9A%94%E5%87%A6%E7%90%86%E3%81%A8%E5%BE%A9%E6%97%A7 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This diagram covers the DStream API, deprecated since Spark 3.4. An existing application's StreamingContext processes input from Kafka or another source as a series of RDDs at regular intervals and saves aggregate results. This API is separate from Structured Streaming.

Source: [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 2. Input DStream <!-- ddd-anchor:2-%E5%85%A5%E5%8A%9B-dstream -->

The incoming stream becomes a DStream, represented internally as a series of RDDs. Explicitly add the separate library for Kafka integration.

Source: [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 3. StreamingContext and batch interval <!-- ddd-anchor:3-streamingcontext-%E3%81%A8%E3%83%90%E3%83%83%E3%83%81%E9%96%93%E9%9A%94 -->

StreamingContext sets the batch interval and applies transformations to the RDD generated for each interval. Streaming computation continues after `start`; use `awaitTermination` or a similar call to wait.

Source: [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 4. Transformation and aggregation <!-- ddd-anchor:4-%E5%A4%89%E6%8F%9B%E3%81%A8%E9%9B%86%E8%A8%88 -->

Transformations such as map and reduceByKey process each RDD, while stateful transformations update results across batches. This differs from Structured Streaming's table model.

Source: [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 5. Output <!-- ddd-anchor:5-%E5%87%BA%E5%8A%9B -->

Use an output operation such as `foreachRDD` to save each batch to an external system. Duplicate handling and idempotency depend on application and sink design.

Source: [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 6. Checkpoints and recovery <!-- ddd-anchor:6-%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88%E3%81%A8%E5%BE%A9%E6%97%A7 -->

Configure a checkpoint directory on a reliable filesystem to save state and progress. Following driver failure, recreate StreamingContext from the checkpoint.

Source: [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Select the DStream batch processing and recovery scenario to trace input RDDs, transformations, output, and checkpoint recovery.

## 8. Example deployment: DStreams file input with HDFS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bdstreams-%E3%81%AE%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%85%A5%E5%8A%9B%E3%81%A8-hdfs -->

An existing DStreams application watches for new files and processes RDDs for each interval. HDFS is used for metadata and required RDD state checkpoints.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Input Stream | HDFS input directory | Write and close same-format files outside the watched directory on the same HDFS filesystem, then move them into the input directory within the discovery window. Appending to or updating a file after it has been read will not cause Spark to read it again. |
| Streaming coordination and per-interval datasets | StreamingContext and DStream in the driver | Holds the processing interval and transformation graph and starts RDD processing for each batch. |
| Distributed batch execution | Spark Executor JVM | Executes distributed RDD transformations. |
| Batch output and recovery state storage | Output and checkpoints on HDFS | Write results and metadata or state to separate directories. |

The following components are added in this implementation.

- Batch interval setting. Choose the interval in the application and compare it with input arrival and processing time.

Official documentation

- [Spark Streaming Programming Guide](https://spark.apache.org/docs/latest/streaming-programming-guide.html)

## 9. Example deployment: AWS EMR on EC2 with YARN <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2-yarn -->

Submit an existing DStreams application as a Spark step to an Amazon EMR cluster on EC2. The YARN cluster-mode driver holds StreamingContext and the DStream definitions. Executors in YARN containers read Amazon MSK topics via the Kafka Direct API and run RDD transformations. Store results and checkpoints in separate S3 paths. EMR primary and core nodes run on EC2. The layout illustrates one cluster and does not assume the driver always runs on the primary node.

| Function | Component |
| --- | --- |
| Input | Amazon MSK and the DStreams Kafka 0.10 Direct API |
| Processing coordination and DStream | Spark driver in YARN cluster mode |
| Distributed processing | Spark executor in a YARN container |
| Output and recovery | Separate output and checkpoint paths on S3 |
| Execution platform | Amazon EMR、EC2、YARN |

Select a Kafka `spark-streaming-kafka-0-10` matching Spark, Scala, and EMR versions. Configure IAM, networking, and MSK authentication. Checkpoint recovery requires restarting the application, and changing code can prevent reuse of a checkpoint. Assume output can execute at least once and design idempotency and offset management; exactly-once is not automatic.

Sources: [Spark Streaming with Kafka](https://spark.apache.org/docs/3.5.7/streaming-kafka-0-10-integration.html), [Spark Streaming checkpoints](https://spark.apache.org/docs/3.5.7/streaming-programming-guide.html), [EMR nodes](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-master-core-task-nodes.html), and [EMR Spark steps](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-spark-submit-step.html).

## 10. Example deployment: Spark on Kubernetes with AWS EKS <!-- ddd-anchor:10-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-eks-spark-on-kubernetes -->

Submit a Spark application to the EKS Kubernetes API and place its driver and executor pods on an EC2 managed node group. The driver requests executor pods; executors read MSK through the DStreams Kafka Direct API and process the input. Store output and checkpoints in separate S3 paths. This is ordinary Spark on Kubernetes, not an example that implicitly uses EMR on EKS billing or management.

| Function | Component |
| --- | --- |
| Input | Amazon MSK and the DStreams Kafka 0.10 Direct API |
| Processing coordination and DStream | Spark Driver Pod |
| Distributed processing | Spark Executor Pod |
| Output and recovery | Separate output and checkpoint paths on S3 |
| Execution platform | EKS Kubernetes API and EC2 node group |

Provide an image with Spark and the Kafka library, Kubernetes service accounts and permissions, and connections to MSK and S3. Design driver restart, checkpoint reuse, output idempotency, offset handling, and code changes separately. This DStreams example does not depict the Structured Streaming mode of EMR Serverless streaming jobs.

Sources: [Spark on Kubernetes](https://spark.apache.org/docs/3.5.7/running-on-kubernetes.html), [Spark Streaming with Kafka](https://spark.apache.org/docs/3.5.7/streaming-kafka-0-10-integration.html), and [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html).

The 3D diagram shows AWS management boundaries. AWS-managed means AWS operates part of the illustrated service infrastructure, not that AWS owns all configuration, data, or permissions. Jointly managed denotes shared roles such as managed node groups. Customer-managed denotes components primarily operated by the customer, such as the Spark application. Select a component for its responsibility details.

[AWS shared responsibility model](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html), [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html), and [EMR security](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-security.html).

In the self-managed example, Spark Standalone masters and workers run on Linux hosts and workers host the cluster-mode driver and executors. HDFS is a separate self-managed cluster. NameNode and DataNode placement and redundancy are unspecified. The AWS examples are representative architectures composed from official documentation, not tested deployments or case studies. AWS operates the EKS control plane. Customers can use the Kubernetes API and cluster settings but have no direct access to control-plane servers. EMR, Spark, and Kafka library version compatibility and operation with checkpoints on S3 were not verified.

- [Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)
- [HDFS Architecture](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)

Both AWS examples place compute nodes and MSK in the same customer VPC, separate from S3 and the AWS-managed EKS control plane. Subnet, security group, S3 routing, and authentication details are unspecified.
