# Kubernetes capacity management with Spot Ocean <!-- ddd-anchor:spot-ocean-%E3%81%AB%E3%82%88%E3%82%8B-kubernetes-%E3%81%AE%E5%AE%B9%E9%87%8F%E7%AE%A1%E7%90%86 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Use Flexera's Spot Ocean to manage Kubernetes node capacity based on pod requests and constraints. Flexera announced completion of its acquisition of Spot from NetApp in March 2025. Ocean manages cloud capacity as an external service; it does not provide spare compute itself.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
A controller inside the cluster sends pod and node state to a capacity management service. The service uses Virtual Node Group (VNG) constraints and pod requests to select instances and request cloud capacity. During replacement the controller drains the node, and Kubernetes reschedules affected pods onto available nodes. A VNG groups instance types, placement preferences, and constraints; it is not a physical node.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Account for scarce or abruptly interrupted Spot capacity, pod termination grace periods, PodDisruptionBudgets, affinity, saved state, headroom, permissions, and costs. Drain and preemptive replacement are not guaranteed, and alternative capacity may be unavailable. Headroom adds capacity and cost. Cloud-specific features and settings vary; do not assume the AWS configuration also applies to other clouds.

## 4. Example implementation: Ocean with Amazon EKS and EC2 <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bocean-%E3%81%A8-amazon-eks-ec2 -->
Separate the external Spot Ocean service from the Ocean Controller inside an EKS cluster in an AWS account. The controller reports cluster state and the Ocean autoscaler provisions EC2 nodes based on VNG settings and pod requests. Configure cloud API permissions, connectivity to Ocean, placement constraints, and a regular-capacity policy. Selection, replacement, and drain behavior depend on configuration and conditions.

| Function | Component |
|---|---|
| Cluster observation and drain | Ocean Controller v2 inside EKS in the customer VPC |
| Capacity decisions and VNG settings | External Spot Ocean service |
| Execution and rescheduling | Pods on EKS and EC2 worker nodes |
| Provision capacity | AWS EC2 integration with Ocean |
| Worker node root disk | Amazon EBS attached to EC2 based on VNG launch settings |

Ocean SaaS acquires EC2 capacity through an IAM role in the linked AWS account. In the VNG, manage eligible instance types, subnets, labels, and root-volume block device settings where needed. The AWS-managed EKS control plane schedules pods, and EC2 workers in the customer VPC run the containers. Use root volumes for the OS and node-local work. Store application data needed after replacement in separate persistent storage.

The EKS control plane is in an AWS-managed VPC, while workers are in a customer-account VPC. Users access the Kubernetes API and manage cluster settings without accessing AWS-managed control-plane servers. Users manage Ocean configuration and its integration role, controller deployment and permissions, and node and application settings. The AWS area shows the logical provider boundary, not a control plane hosted in the customer's VPC. The example combines official sources and was not tested in a real environment.

- [Spot Ocean Controller v2](https://docs.flexera.com/spot/ocean/tutorials/spot-kubernetes-controller/ocean-controller-two-intro)
- [IAM connection between Spot and AWS](https://docs.flexera.com/spot/connect-your-cloud-provider/first-account/aws-manually)
- [VNG and root-volume configuration](https://docs.flexera.com/spot/ocean/features/vngs/attributes-and-actions-per-vng)
- [Amazon EKS AWS-managed and customer VPCs](https://docs.aws.amazon.com/eks/latest/best-practices/subnets.html)

[Spot Ocean Kubernetes guide](https://spot.io/wp-content/uploads/2024/09/Guide_Automating_Kubernetes_infrastructure.pdf), [AWS VNG workshop](https://labs.spot.io/ocean/ocean_workshop/vng_workshop/vng_workshop_instructions.html), and [Headroom](https://labs.spot.io/ocean/ocean_workshop/headroom/headroom_overview.html).
