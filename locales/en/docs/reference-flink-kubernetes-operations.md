# Flink: Operations on Kubernetes <!-- ddd-anchor:flinkkubernetes-%E4%B8%8A%E3%81%AE%E9%81%8B%E7%94%A8 -->

Based on the stable Flink documentation and the Flink Kubernetes Operator documentation, this guide follows startup, high availability (HA), and recovery on Kubernetes. Prerequisite: "Flink: State Backends and Checkpoints".

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: starting Flink on Kubernetes, management by the Operator, HA, and resuming from checkpoints.
- Flink SQL and the Table API are not covered.

## 2. How Native Kubernetes Works <!-- ddd-anchor:2-native-kubernetes-%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

- Flink uses the Kubernetes API directly to create and delete Deployments, Pods, ConfigMaps, and Services, and it watches Pods and ConfigMaps. It can allocate and release TaskManagers on demand.
- The JobManager is a Deployment named by `kubernetes.cluster-id`, with restart policy `Always`. TaskManagers are Pods requested by the ResourceManager, with restart policy `Never`. Idle TaskManagers are released according to `resourcemanager.taskmanager-timeout`.
- The created resources have the Deployment as their owner reference, so deleting the Deployment deletes them along with it.
- The namespace's service account needs RBAC permissions to create and delete Pods and to manage the leader ConfigMaps.

## 3. Application Mode and Images <!-- ddd-anchor:3-application-%E3%83%A2%E3%83%BC%E3%83%89%E3%81%A8%E3%82%A4%E3%83%A1%E3%83%BC%E3%82%B8 -->

- Application mode, which is recommended for production, runs `main()` on the cluster. You submit with `--target kubernetes-application`, and Flink cleans up the resources when the job finishes.
- The job JAR can be placed in `usrlib` in an image built from the official image, uploaded as an artifact, or fetched by the JobManager from a remote location.

## 4. Flink Kubernetes Operator

- Following the Operator pattern, you declare the desired application as a custom resource, and the Operator continuously reconciles the actual cluster with that declaration. It manages Application clusters, Session clusters, and Session jobs as Kubernetes resources.
- It handles starting, stopping, resuming, upgrading, and deleting jobs, automatic restart and recovery, and rollback of unstable upgrades. Savepoints and checkpoints can also be managed declaratively.
- It is installed with Helm. The Operator itself can also be made highly available through leader election.
- Flink's own ResourceManager is responsible for allocating slots and Pods, while the Operator maintains the declared state of clusters and jobs. Their roles are distinct.

## 5. Kubernetes HA

- Set `high-availability.type` to `kubernetes`, set `high-availability.storageDir` to the storage location for recovery metadata (s3:// or hdfs://), and set `kubernetes.cluster-id` to the cluster identifier.
- The actual state needed for recovery lives in the storage location, and the ConfigMaps hold pointers to it. The service account needs permissions to create, edit, and delete ConfigMaps.
- The HA ConfigMap has no owner reference, so it survives deletion of the Deployment. When restarting with the same cluster ID, the running job can recover from its latest successful checkpoint if its HA metadata and a valid completed checkpoint are still accessible.
- Setting `kubernetes.jobmanager.replicas` to a value greater than 1 starts standby JobManagers (HA is required).

## 6. Upgrades and Resumption <!-- ddd-anchor:6-%E3%82%A2%E3%83%83%E3%83%97%E3%82%B0%E3%83%AC%E3%83%BC%E3%83%89%E3%81%A8%E5%86%8D%E9%96%8B -->

- Recovery can use a checkpoint from `execution.checkpointing.dir` or a separately stored savepoint. `execution.checkpointing.externalized-checkpoint-retention` controls whether externalized checkpoints are retained or deleted on cancellation; it does not apply to savepoints.
- In Flink Kubernetes Operator 1.16, `FlinkDeployment` and `FlinkSessionJob` support three `spec.job.upgradeMode` values.
  - `stateless`: restarts with empty state.
  - `last-state`: restores the latest state. Checkpointing must be enabled, and the job or its HA metadata must be accessible.
  - `savepoint`: takes a savepoint from a running job and restores from it. If the job is unhealthy, the operator may fall back to `last-state` when HA is enabled and the fallback has not been disabled.

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Apply the resources → the operator creates an application cluster → the JobManager requests TaskManager Pods, tasks are assigned, and HA information is retained → if the JobManager is lost, recovery is possible while the HA metadata and a valid completed checkpoint remain accessible.

## 8. Implementation Example: Flink Kubernetes Operator and S3 on EKS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-flink-kubernetes-operator-%E3%81%A8-s3 -->

The Operator manages an Application cluster on EKS nodes, with the HA storage and checkpoints stored in S3.

| Function | Component |
| --- | --- |
| kubectl・Helm | User's workstation |
| Kubernetes API and HA ConfigMaps | EKS Kubernetes API |
| Operator | Operator Pod |
| JobManager・TaskManager | Flink Pods (on EC2 nodes) |
| HA storage and checkpoints | S3 |

Additional components are EC2 nodes and an IAM role that grants Pods access to S3. AWS operates the underlying infrastructure for the EKS control plane, EC2, and S3; the user manages the Operator, Flink configuration, images, and permissions. The Operator's RBAC and Helm values, custom resource names, image location, and node count are unconfirmed. Actual behavior has not been tested.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Flink · Native Kubernetes](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/resource-providers/native_kubernetes/)
- [Flink · Kubernetes HA Services](https://nightlies.apache.org/flink/flink-docs-stable/docs/deployment/ha/kubernetes_ha/)
- [Flink · Checkpointing](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/fault-tolerance/checkpointing/)
- [Flink Kubernetes Operator · Overview](https://nightlies.apache.org/flink/flink-kubernetes-operator-docs-stable/docs/concepts/overview/)
- [Flink Kubernetes Operator 1.16 · Job Management](https://nightlies.apache.org/flink/flink-kubernetes-operator-docs-release-1.16/docs/managing/job-management/)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
