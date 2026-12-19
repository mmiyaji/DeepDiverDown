# KEDA: Event-driven autoscaling <!-- ddd-anchor:keda%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E9%A7%86%E5%8B%95%E3%81%AE%E8%87%AA%E5%8B%95%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E4%BD%8D%E7%BD%AE%E4%BB%98%E3%81%91 -->

KEDA 2.21 scales Kubernetes workloads using signals such as queue depth or Kafka consumer lag. It does not deliver or process events. A ScaledObject scales an existing workload such as a Deployment. A ScaledJob creates new Kubernetes Jobs from the specified Job template based on event volume; it does not scale an existing Job. Event delivery, retries, and deduplication are the responsibility of the event source and application.

## 2. Configuration and authentication <!-- ddd-anchor:2-%E8%A8%AD%E5%AE%9A%E3%81%A8%E8%AA%8D%E8%A8%BC -->

Define the scaleTargetRef, triggers, thresholds, and minimum and maximum replica counts in a ScaledObject. The KEDA operator watches the resource and creates and manages the HPA. Use TriggerAuthentication or another supported mechanism for the scaler’s authentication to the event source. Design authentication separately for the Pods that process events. The admission webhook validates KEDA resources.

## 3. Activation from zero to one <!-- ddd-anchor:3-0-%E3%81%8B%E3%82%89-1-%E3%81%B8%E3%81%AE%E8%B5%B7%E5%8B%95 -->

With a ScaledObject whose minimum replica count is zero and no replicas running, the KEDA 2.21 operator checks activity through scalers and starts one replica when a supported trigger becomes active. A metric-based trigger typically activates when its metric exceeds the activation threshold. For standard polling, pollingInterval defaults to 30 seconds; activation is not guaranteed to be immediate. CPU and memory triggers alone cannot scale to or from zero. To scale to zero, set the minimum replica count to zero and include a supported scaler other than CPU or memory.

## 4. Scaling from one to N and scaling down <!-- ddd-anchor:4-1-%E3%81%8B%E3%82%89-n-%E3%81%A8%E7%B8%AE%E9%80%80 -->

The HPA reads external metrics from the KEDA Metrics Server through the Kubernetes API server and adjusts the target’s desired replicas. The Metrics Server uses values from the operator’s scaler according to configuration, checking the cache first if caching is enabled. The Deployment and ReplicaSet add or remove Pods. KEDA’s polling interval and the HPA sync interval (15 seconds by default) are separate settings. The KEDA 2.21 ScaledObject cooldownPeriod applies only when scaling to zero after trigger activity stops. The HPA handles scaling down between nonzero replica counts.

## 5. Kafka and SQS considerations <!-- ddd-anchor:5-kafka-%E3%81%A8-sqs-%E3%81%AE%E6%B3%A8%E6%84%8F%E7%82%B9 -->

The Kafka scaler uses consumer-group lag. Partition count and maxReplicaCount normally limit replicas. Setting `allowIdleConsumers` can relax the partition cap but does not remove maxReplicaCount. If topic is omitted, the group has no discoverable committed offsets, and minReplicaCount is zero, scaling down to zero can prevent topic discovery and block reactivation. Explicitly setting topic or keeping minReplicaCount at one or above avoids this discovery issue. The SQS scaler counts visible and, by default, in-flight messages. SQS values are approximate; the application receives and deletes messages. Set the visibility timeout for processing time, make redelivery idempotent, and plan a dead-letter queue for failures.

## 6. ScaledJob and related technologies <!-- ddd-anchor:6-scaledjob-%E3%81%A8%E5%91%A8%E8%BE%BA%E6%8A%80%E8%A1%93 -->

With ScaledJob, the operator creates Jobs based on event volume, running Jobs, and other factors. There is no one-Job-per-event guarantee; behavior depends on the scaling strategy and processing model. Knative Eventing’s Broker and Trigger route events, unlike the metric trigger in a KEDA ScaledObject. Separate from Knative Serving’s request-driven autoscaling, an Alpha integration can scale Knative Kafka dispatchers with KEDA. It requires installing KEDA and enabling the feature.

## 7. Implementation example: EKS, KEDA, and SQS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bekskedasqs -->

Use separate SQS and EKS services in one AWS account and run the KEDA operator, Metrics Server, HPA, and Deployment in EKS. This example configures IAM Roles for Service Accounts (IRSA) and reads queue attributes using the role associated with the KEDA operator’s ServiceAccount. Consumer Pods use a separate ServiceAccount and role to receive and delete messages. IRSA is a choice for this example and is distinct from EKS Pod Identity. KEDA does not process messages. The ScaledObject specifies the SQS queueURL, queueLength, activationQueueLength, and target Deployment. Configure network reachability, IAM, API availability, and queue settings for the environment.

Mapping: Amazon SQS provides the queue; the KEDA operator and SQS scaler in EKS retrieve metrics and activate the workload; the KEDA Metrics Server exposes metrics; the Kubernetes HPA calculates replicas; the consumer Deployment in EKS processes events; IRSA and IAM roles provide authentication. This representative example combines official AWS and KEDA documentation; it is not a tested deployment or a customer case study.

Sources: [KEDA architecture](https://keda.sh/docs/2.21/concepts/), [ScaledObject](https://keda.sh/docs/2.21/reference/scaledobject-spec/), [Kafka scaler](https://keda.sh/docs/2.21/scalers/apache-kafka/), [SQS scaler](https://keda.sh/docs/2.21/scalers/aws-sqs/), [AWS authentication](https://keda.sh/docs/2.21/authentication-providers/aws/), [ScaledJob](https://keda.sh/docs/2.21/concepts/scaling-jobs/), and [Knative Broker](https://knative.dev/docs/eventing/brokers/).

- [Knative Kafka KEDA autoscaling](https://knative.dev/docs/eventing/configuration/keda-configuration/)
