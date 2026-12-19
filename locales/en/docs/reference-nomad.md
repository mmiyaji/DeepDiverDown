# Nomad Job Scheduling <!-- ddd-anchor:nomad-%E3%81%AE%E3%82%B8%E3%83%A7%E3%83%96%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Jobs and clients <!-- ddd-anchor:1-%E3%82%B8%E3%83%A7%E3%83%96%E3%81%A8%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88 -->

A Nomad job declares the tasks to run, not the nodes they should run on. Nomad clients run and manage those tasks on machines with available resources.

Sources: [How Nomad job scheduling works](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) and [Glossary](https://developer.hashicorp.com/nomad/docs/glossary)

## 2. Evaluations and allocations <!-- ddd-anchor:2-%E8%A9%95%E4%BE%A1%E3%81%A8%E3%82%A2%E3%83%AD%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

A change to desired or actual state creates an Evaluation. The scheduler processes it and plans which client nodes should run each task group. An Allocation records one such assignment. The service scheduler reconciles actual state with desired state.

Sources: [How Nomad job scheduling works](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) and [Glossary](https://developer.hashicorp.com/nomad/docs/glossary)

## 3. Deploying the orders API <!-- ddd-anchor:3-%E6%B3%A8%E6%96%87-api-%E3%81%AE%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->

Submit a service job with a task group and replica count for the orders API. The scheduler filters eligible nodes by constraints, datacenter, driver, and node health. It ranks candidates using bin packing, affinity, and anti-affinity, then adds the highest-ranked node to the allocation plan.

Sources: [How Nomad job scheduling works](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) and [Advanced job scheduling](https://developer.hashicorp.com/nomad/docs/job-scheduling)

## 4. Replacing failed allocations <!-- ddd-anchor:4-%E5%A4%B1%E6%95%97%E6%99%82%E3%81%AE%E7%BD%AE%E3%81%8D%E6%8F%9B%E3%81%88 -->

The scheduler's plan for an evaluation determines which allocations to stop, update, or create. The restart policy governs restarting tasks on a client. Failures such as exhausting restart attempts can lead to allocation rescheduling under the reschedule policy; planned node drains use the migrate settings. Placement on a different node and recovery time are not guaranteed. Service deployments advance according to the update block's parallelism and health settings.

Sources: [How Nomad job scheduling works](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works) and [Glossary](https://developer.hashicorp.com/nomad/docs/glossary)

## 5. Placement considerations <!-- ddd-anchor:5-%E9%85%8D%E7%BD%AE%E6%96%B9%E9%87%9D%E3%81%AE%E7%A2%BA%E8%AA%8D%E7%82%B9 -->

By default, the scheduler uses bin packing to improve resource utilization. Automatic anti-affinity discourages placing multiple instances of one task group on the same node. Use spread when you want allocations distributed across datacenters, racks, or node attributes. An allocation is an assignment; the scheduler generates plans from evaluations.

Source: [Advanced job scheduling](https://developer.hashicorp.com/nomad/docs/job-scheduling)

## 6. Example deployment: Nomad and Consul on EC2 <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsnomad-%E3%81%A8-consul-on-ec2 -->
This example progressively deploys the orders API as Docker containers using self-managed Nomad servers and multiple client VMs.

| Functional role | Component in this example |
|---|---|
| Orders API job | Nomad jobspec for the orders API |
| Placement evaluation and decisions | Nomad servers on EC2 across three Availability Zones |
| Client assignments and rollout management | Nomad servers on EC2 |
| Worker nodes | Nomad clients with the Docker driver on EC2 |
| Image distribution | Amazon ECR |
| Control state persistence | Dedicated EBS volumes for the Nomad server data directories |

- **Consul service registration and health checks**. Use HTTP health-check results to guide the rollout.

Set update parallelism and health criteria in the jobspec. Placement also depends on the Docker driver's startup requirements and each VM's capacity.

Deploy one Nomad server in each of three Availability Zones in the same Region and VPC. Each Nomad client registers its service and HTTP checks with a Consul agent on the same host. Consul servers manage registration metadata, and Nomad uses check results to decide whether the rollout can advance. Docker pulls the jobspec image using the IAM permissions available to the client host and ECR Credential Helper. Operators manage updates and cluster health for Nomad, Consul, and Docker.

The customer manages the EC2 guest OS, Nomad, Consul, Docker, and the jobspec, and submits jobs through the Nomad API or CLI. AWS operates EC2, EBS, and ECR infrastructure; the customer handles guest OS updates, EBS data and backups, ECR images, and IAM permissions. ECR is an independent service, not part of the Nomad cluster in the VPC.

This example combines official guidance. It is not a documented deployment or a tested configuration. Verify network paths, credential helper settings, permissions, and compatible Consul and Nomad versions before deployment.

Official documentation
- [Security in Amazon EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security.html)
- [Nomad rolling updates](https://developer.hashicorp.com/nomad/docs/job-declare/strategy/rolling)
- [Nomad scheduling](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works)
- [Docker task driver](https://developer.hashicorp.com/nomad/docs/drivers/docker)
- [Nomad production reference architecture](https://developer.hashicorp.com/nomad/docs/deploy/production/reference-architecture)
- [Nomad disk requirements](https://developer.hashicorp.com/nomad/docs/deploy/production/requirements)
- [Nomad and Consul integration](https://developer.hashicorp.com/nomad/docs/networking/consul)
- [Amazon ECR authentication](https://docs.aws.amazon.com/AmazonECR/latest/userguide/registry_auth.html)
- [Attaching an Amazon EBS volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

- [Nomad rescheduling policy](https://developer.hashicorp.com/nomad/docs/job-specification/reschedule)
- [Nomad migration policy](https://developer.hashicorp.com/nomad/docs/job-specification/migrate)
- [Nomad update policy](https://developer.hashicorp.com/nomad/docs/job-specification/update)
