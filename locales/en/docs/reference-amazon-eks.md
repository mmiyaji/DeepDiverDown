# Amazon EKS: managed boundaries and node updates <!-- ddd-anchor:amazon-eks-%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E5%A2%83%E7%95%8C%E3%81%A8%E3%83%8E%E3%83%BC%E3%83%89%E6%9B%B4%E6%96%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Follow requests to Amazon EKS, the AWS-managed Kubernetes control plane, and the data plane chosen by the customer. This example uses an EKS managed node group. Nodes run in the customer's AWS account, while EKS manages the EC2 Auto Scaling group and node-update lifecycle.

Sources: [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html) and [Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)

## 2. Managed boundaries <!-- ddd-anchor:2-%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E5%A2%83%E7%95%8C -->
AWS manages availability, scaling, and replacement of failed control-plane nodes for components including the API server, scheduler, controller manager, and etcd. Customers manage Kubernetes objects, IAM, VPCs, workloads, and node group settings. EKS automates provisioning, updates, and termination for managed node groups. Planned draining and failure repair are different paths and need not follow the same sequence. EC2, Auto Scaling, and network resources are in the customer account.

Sources: [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html) and [Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)

## 3. Node model in this example <!-- ddd-anchor:3-%E6%8E%A1%E7%94%A8%E3%81%99%E3%82%8B%E3%83%8E%E3%83%BC%E3%83%89%E6%96%B9%E5%BC%8F -->
This example uses an EKS managed node group across multiple Availability Zones. It does not use self-managed nodes, Fargate, or EKS Auto Mode. Node count, subnets, and instance types have not been selected, so the model does not assert a node count.

Source: [Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)

## 4. APIs and deployment <!-- ddd-anchor:4-api-%E3%81%A8%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->
Operators connect through the AWS API or CLI, or the Kubernetes API, to submit desired state such as a Deployment. The control plane schedules pods on EC2 instances in the managed node group. The nodes pull container images from ECR, and a Service and load balancer expose the workload.

Sources: [Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html) and [EKS User Guide](https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html)

## 5. Updates and replacement <!-- ddd-anchor:5-%E6%9B%B4%E6%96%B0%E7%BD%AE%E6%8F%9B -->
Control-plane and managed node group updates are separate operations. During a planned rolling update, EKS replaces nodes in stages and evicts pods. If pods cannot be evicted within the allotted time, for example because of PDBs, the update can fail. A force update can delete pods without respecting PDBs. Separately enabled node auto repair can replace a node, reboot it, or take no action depending on the failure condition and settings. Do not assume it follows the planned drain sequence or avoids disruption. Customers should verify PDBs, capacity, and update settings.

Sources: [Update a managed node group](https://docs.aws.amazon.com/eks/latest/userguide/update-managed-node-group.html) and [Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)

## 6. Reading the logical diagram <!-- ddd-anchor:6-%E8%AB%96%E7%90%86%E5%9B%B3%E3%81%AE%E8%AA%AD%E3%81%BF%E6%96%B9 -->
The diagram flows from the usage and administration boundary at the top through the API, control plane, node groups, and workloads. ECR supplies images at runtime, and the Load Balancer marks the public-facing boundary; each is shown in its own tier. The blue cluster boundary denotes the EKS cluster, while the node tier denotes the data plane in the customer's account.

Source: [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)

## 7. Scenario: APIs, deployment, and replacement in order <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E5%90%8C%E3%81%98%E9%A0%86%E5%BA%8F%E3%81%AE-api%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4%E7%BD%AE%E6%8F%9B -->
1. **Submit**: The operator sends a Deployment's desired state to the EKS or Kubernetes API.
2. **Schedule**: The control plane assigns pods to available EC2 nodes in the managed node group, and the nodes pull images from ECR.
3. **Expose**: A Service and load balancer expose the workload externally.
4. **Replace**: This example uses a planned rolling update. Evict pods and reschedule them on available nodes. Automatic repair after a failure is a separate path.

## 8. References <!-- ddd-anchor:8-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [Update a managed node group](https://docs.aws.amazon.com/eks/latest/userguide/update-managed-node-group.html)
- [What is Amazon EKS?](https://docs.aws.amazon.com/eks/latest/userguide/what-is-eks.html)

## 9. Implementation example: EKS managed node group and ALB <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-managed-node-group-%E3%81%A8-alb -->
An AWS EKS cluster runs the orders API in a managed node group in private subnets and exposes it through Ingress.

| Functional role | Component in this example |
|---|---|
| Operator | kubectl and IAM operator role |
| Managed control API | Amazon EKS managed control plane |
| Managed nodes for the application | EC2 instances in the managed node group |
| Orders API execution unit | Orders API Deployment / Pod |
| Application exposure and routing | Application Load Balancer |
| Container image storage | Amazon ECR repository |
| Runtime monitoring | CloudWatch Container Insights |

- **AWS Load Balancer Controller**: Watches Ingress resources and reconciles the ALB and its registered targets.

The control plane runs in an AWS-managed VPC, in a different operational boundary from the customer VPC and EC2 nodes in the customer account. With the appropriate permissions, customers can use the Kubernetes API, change cluster settings, and configure public or private API endpoints, but cannot directly access control-plane servers. The outer boundary represents the AWS service environment spanning both sides, not one customer account or VPC. [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)

This representative architecture combines several official sources. It is not a real deployment or a tested configuration. EKS supports creating and updating nodes in the managed node group. Customers manage the settings, initiate rollout of patched AMIs, and manage the apps and controllers.

Use ALB IP targets. The exposure step shows controller reconciliation of the targets and HTTP forwarding from the ALB to pod IPs. Check controller IAM permissions and subnet selection.

Official documentation
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [Application Load Balancers on EKS](https://docs.aws.amazon.com/eks/latest/userguide/alb-ingress.html)
- [CloudWatch Observability EKS add-on](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/install-CloudWatch-Observability-EKS-addon.html)
