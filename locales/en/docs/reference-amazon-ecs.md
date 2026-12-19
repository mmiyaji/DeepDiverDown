# Amazon ECS Service Scheduling <!-- ddd-anchor:amazon-ecs-%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Clusters and compute options <!-- ddd-anchor:1-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%81%A8%E5%AE%9F%E8%A1%8C%E6%96%B9%E5%BC%8F -->

Amazon ECS uses cluster state to decide where containers run. Use an ECS service for a long-running API. Its tasks can run on Fargate or on EC2 container instances registered with the cluster. AWS manages the underlying hosts for Fargate; with EC2, you manage instance capacity and attributes.

Source: [Schedule your containers on Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/scheduling_tasks.html)

## 2. Task placement and the service scheduler <!-- ddd-anchor:2-%E3%82%BF%E3%82%B9%E3%82%AF%E9%85%8D%E7%BD%AE%E3%81%A8%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%A9%E3%83%BC -->

REPLICA scheduling maintains the specified desired count. EC2 placement applies supported strategies and constraints to candidates meeting requirements such as CPU and memory. Fargate does not support EC2 placement strategies or constraints and tries to balance tasks across the Availability Zones in the selected network. Choosing placement is distinct from maintaining the service's desired state.

Source: [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 3. Deploying the orders API <!-- ddd-anchor:3-%E6%B3%A8%E6%96%87-api-%E3%81%AE%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->

Create an ECS service for the orders API and specify the task definition, networking, desired count, and load balancer integration. Use a capacity provider strategy compatible with each service's Fargate or EC2 compute. Base is the minimum task count to place on one provider; weight controls the relative distribution after the base is met.

Sources: [Schedule your containers on Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/scheduling_tasks.html) and [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 4. Replacing failed tasks <!-- ddd-anchor:4-%E9%9A%9C%E5%AE%B3%E6%99%82%E3%81%AE%E7%BD%AE%E3%81%8D%E6%8F%9B%E3%81%88 -->

The service scheduler replaces stopped or failed tasks to maintain desired count. Placement is reevaluated for the compute option and supported requirements. EC2 services default to spreading across Availability Zones unless configured with a different placement strategy. Fargate also tries to balance across AZs, but neither guarantees an even distribution. Availability Zone rebalancing is a separate feature that corrects uneven placement in a running service when its settings and prerequisites allow.

Source: [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 5. Deployment updates and operational checks <!-- ddd-anchor:5-%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4%E6%9B%B4%E6%96%B0%E3%81%A8%E7%A2%BA%E8%AA%8D%E7%82%B9 -->

Deployment configuration controls how a service rolls out new tasks and retires old ones. Check desired count, compute option (Fargate or EC2), capacity providers, placement constraints, and Availability Zone distribution. Fargate does not support DAEMON scheduling. On EC2, DAEMON places one task on each eligible container instance, unlike the orders API's REPLICA scheduling strategy.

Source: [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 6. Example deployment: Fargate and EC2 services on ECS <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Becs-%E3%81%AE-fargate-%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%81%A8-ec2-%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9 -->
This example compares two separate services in one ECS cluster, one on Fargate and the other on EC2, using a common orders API task definition.

| Functional role | Component in this example |
|---|---|
| Long-running service definitions | Two ECS service configurations |
| Maintain task count and replace tasks | ECS service control and capacity strategy |
| Compute selection and placement | ECS service control and capacity strategy |
| Compute without customer-managed hosts | Tasks on a Fargate capacity provider |
| Compute with customer-managed hosts | Container instances in an EC2 Auto Scaling group |
| Load balancer | Application Load Balancer and separate target groups |

- **Shared Amazon ECR image**. Both services use the same version of the orders API image.

Do not mix Fargate and Auto Scaling group capacity providers in one strategy. This example switches routes to compare the two compute options.

The shared task definition uses `awsvpc`, supported by both Fargate and EC2. A shared definition must satisfy both sets of requirements, including Fargate CPU, memory, and runtime platform requirements. Each task receives its own ENI. The ALB forwards through a separate IP target group for each service. On EC2, distinguish container instances from the orders API tasks they run. The customer manages instance capacity and OS updates, task definitions, the application, networking, and permissions. AWS operates the Fargate hosts and ECS scheduler; the customer manages task definitions, the application, desired count, and capacity strategy. ALB and ECR are separate services; the customer configures rules, images, and permissions. This example combines official guidance and has not been tested as deployed.

Customers cannot connect to the underlying Fargate hosts. They manage task settings and applications.

Official documentation
- [ECS shared responsibility](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/security-shared-model.html)
- [Fargate host access](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-security-considerations.html)
- [Amazon ECS launch types and capacity providers](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/capacity-launch-type-comparison.html)
- [Amazon ECS capacity providers for EC2 workloads](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/asg-capacity-providers.html)
- [Use an Application Load Balancer for Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/alb.html)
- [ECS task networking with awsvpc](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-networking-awsvpc.html)

- [Amazon ECS task placement](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-placement.html)
- [Amazon ECS Availability Zone rebalancing](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-rebalancing.html)
- [Amazon ECS task definition parameters](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html)
