# Cloud spot capacity and interruption handling <!-- ddd-anchor:%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E3%81%AE%E3%82%B9%E3%83%9D%E3%83%83%E3%83%88%E5%AE%B9%E9%87%8F%E3%81%A8%E4%B8%AD%E6%96%AD%E3%81%B8%E3%81%AE%E5%AF%BE%E5%BF%9C -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Use spare cloud compute capacity while accepting that it may be reclaimed. Combine interruption-tolerant processing, retries, durable checkpoints, and replacement capacity. Prices and availability vary by location, instance type, and time.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Choose and diversify capacity, then place workloads on regular and interruptible compute. If notified, stop admitting new work, begin shutting down processing, and persist progress. The management layer provisions alternative capacity and resumes from the checkpoint. Notifications, replacement capacity, and graceful shutdown are not guaranteed, so the workload must also tolerate abrupt stops and retries.

## 3. Differences between clouds and operational caveats <!-- ddd-anchor:3-%E5%90%84%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E3%81%AE%E9%81%95%E3%81%84%E3%81%A8%E6%B3%A8%E6%84%8F -->
AWS EC2 generally provides two minutes' notice before stop or termination on a best-effort basis; hibernation starts immediately. A rebalance recommendation can arrive before an interruption notice or at the same time. Azure's architecture guide describes at least 30 seconds of notice for an in-guest Preempt event, while the Spot VM product guide says Azure attempts to deliver the scheduled event up to 30 seconds before eviction. Do not assume receipt or usable lead time. Monitor status externally as well to catch eviction soon after creation. Google Cloud Spot VMs have no advance notice period by default; at creation you can request 120 seconds, with a separate best-effort shutdown period of up to 30 seconds. OCI Preemptible issues an event two minutes before termination begins and terminates the instance. Check current supported resources and constraints for each cloud.

Do not rely on one spot pool or on a notice for availability. Consider multiple instance types and AZs, regular capacity, suitable checkpoints, and idempotent replay. Switching to regular capacity does not guarantee that capacity will be available. Do not store state only on ephemeral VM disks.

## 4. Example implementation: AWS EC2 Spot and Auto Scaling <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-ec2-spot-%E3%81%A8-auto-scaling -->
Use an Auto Scaling group with several allowed EC2 instance types and a mixed Spot and On-Demand policy. The workload persists progress in S3. When enabled, Capacity Rebalancing attempts to launch replacement capacity on a rebalance recommendation. Observe interruption notices through instance metadata or EventBridge; the application handles notifications and checkpointing. Successful launches and avoidance of interruptions are not guaranteed.

| Function | Component |
|---|---|
| Capacity selection and replacement | EC2 Auto Scaling and a mixed instances policy |
| Runtime capacity | EC2 Spot / On-Demand |
| Signal to start interruption handling | EC2 IMDSv2 on the Spot instance |
| Work progress | S3 object written by the application |

Configure multiple AZs and eligible instance types in the Auto Scaling group. Use a mixed policy to set the On-Demand base and share of additional capacity. The Spot application checks `spot/instance-action` in IMDSv2 to start shutdown handling. Persist progress periodically to S3 before any notice and restore it when the application starts on a replacement instance. The launch template's instance role grants access to read and write the applicable S3 objects. EventBridge can also be used for external observation.

AWS operates the Auto Scaling, EC2, S3, and IAM infrastructure. Users configure the mixed policy and Capacity Rebalancing through the Auto Scaling API and manage the guest OS, application, checkpoints, S3 permissions, and IAM roles. The design does not assume direct access to AWS service internals. Spot notices are best effort, and Capacity Rebalancing does not guarantee a replacement launch. This diagram combines official sources and was not tested in a real environment.

- [EC2 Auto Scaling mixed instances policy](https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-mixed-instances-groups.html)
- [Persist progress on EC2 Spot](https://docs.aws.amazon.com/pdfs/whitepapers/latest/cost-optimization-leveraging-ec2-spot-instances/cost-optimization-leveraging-ec2-spot-instances.pdf)

[AWS interruption notices](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html), [AWS rebalance recommendations](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/rebalance-recommendations.html), [Azure Spot eviction](https://learn.microsoft.com/en-us/azure/architecture/guide/spot/spot-eviction), [Google Cloud Spot VMs](https://docs.cloud.google.com/compute/docs/instances/spot), and [OCI Preemptible](https://docs.oracle.com/en-us/iaas/Content/Compute/Concepts/preemptible.htm).

[Azure Spot Virtual Machines: scheduled event delivery](https://learn.microsoft.com/en-us/azure/virtual-machines/spot-vms)
