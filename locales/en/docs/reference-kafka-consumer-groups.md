# Kafka: Consumer Groups and Rebalancing <!-- ddd-anchor:kafkaconsumer-group-%E3%81%A8%E3%83%AA%E3%83%90%E3%83%A9%E3%83%B3%E3%82%B9 -->

Based on the official Apache Kafka 4.4 documentation, this document traces how a Consumer Group divides partitions among its members and reassigns them as members join or leave. Prerequisite: "Apache Kafka Basic Architecture".

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- The scope is a Consumer Group reading a Topic with 6 partitions. Consumers 1 and 2 read it, and we follow Consumer 3 joining and Consumer 1 leaving.
- Log structure is covered in the first diagram, and replication in the second.

## 2. Groups and Assignments <!-- ddd-anchor:2-%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E3%81%A8%E6%8B%85%E5%BD%93 -->

- Consumers with the same `group.id` form one group. Within a group, each partition is read by only one Consumer at a time.
- Different groups can read the same Topic, each from its own position.

## 3. Committing Offsets <!-- ddd-anchor:3-offset-%E3%81%AE%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

- A Consumer commits the offset it will read next. The Group Coordinator Broker receives it and stores it in the internal Topic `__consumer_offsets`.
- `enable.auto.commit` defaults to true (commits periodically in the background). When no stored position exists, the starting position is determined by `auto.offset.reset` (default `latest`).
- Set `isolation.level=read_committed` to read committed transactional records as well as non-transactional records. For a Kafka consume-transform-produce flow that commits output and offsets in one transaction, set `enable.auto.commit=false` and use the producer's `sendOffsetsToTransaction`.

## 4. Rebalance Triggers <!-- ddd-anchor:4-%E3%83%AA%E3%83%90%E3%83%A9%E3%83%B3%E3%82%B9%E3%81%AE%E5%A5%91%E6%A9%9F -->

- The group reassigns partitions when, for example, members join or leave or the partition count of a subscribed Topic changes.
- Under `classic` (the default `group.protocol` setting), a member is treated as having left if its heartbeats stop for longer than `session.timeout.ms` (default: 45 seconds). For a dynamic member, exceeding the maximum interval between `poll()` calls set by `max.poll.interval.ms` (default: 5 minutes) also triggers reassignment. A static member stops sending heartbeats when it exceeds the poll deadline, but its partitions are not reassigned until the session timeout expires. The default heartbeat interval is 3 seconds.
- With `group.protocol=consumer`, broker settings such as `group.consumer.session.timeout.ms` determine the session timeout and heartbeat interval. A server-side assignor computes assignments; the client can optionally select an assignor by name using `group.remote.assignor`.

## 5. Assignment Strategies <!-- ddd-anchor:5-%E5%89%B2%E3%82%8A%E5%BD%93%E3%81%A6%E6%88%A6%E7%95%A5 -->

- Under the `classic` protocol, the client-side `partition.assignment.strategy` defaults to RangeAssignor followed by CooperativeStickyAssignor. RangeAssignor is used by default. Available strategies are Range, RoundRobin, Sticky, and CooperativeSticky; custom implementations are also possible.
- A cooperative strategy (CooperativeSticky) moves only the partitions that need to move, while the others continue to be read. In the diagram, when Consumer 3 joins, only P2 and P5 move.

## 6. Static Membership <!-- ddd-anchor:6-%E9%9D%99%E7%9A%84%E3%83%A1%E3%83%B3%E3%83%90%E3%83%BC%E3%82%B7%E3%83%83%E3%83%97 -->

- Setting `group.instance.id` makes the consumer a static member. A longer session timeout can help avoid rebalances caused by brief interruptions such as a restart.
- For a partition whose assignment has moved, the new owner starts reading from the committed offset.

## 7. Implementation Example: AWS (Amazon MSK and ECS on Fargate) <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsamazon-msk-%E3%81%A8-ecs-on-fargate -->

An ECS consumer service maintains multiple Fargate tasks. The tasks read from MSK Provisioned in the same VPC using a shared `group.id`. The VPC boundary shows the scope of the tasks' network interfaces and broker connectivity. ECS service control is drawn outside the VPC boundary. In the diagram, the cluster's brokers are combined into a single component.

| Function | Component |
| --- | --- |
| Consumer 1〜3 | Fargate tasks of the consumer service (shared `group.id`) |
| Group Coordinator, partition logs | MSK Standard brokers |
| Committed offsets | Internal Topic `__consumer_offsets` on MSK |
| Maintaining the task count | Amazon ECS service |

When ECS scales tasks up or down, the group's membership changes and a rebalance occurs. AWS operates the MSK, ECS, and Fargate infrastructure, while the user configures the application, `group.id`, task count, and IAM permissions. The user allows connections to the brokers through security groups. This example combines official documentation and has not been verified in a real environment.

- [Amazon ECS service definition](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service_definition_parameters.html)
- [MSK IAM access control](https://docs.aws.amazon.com/msk/latest/developerguide/iam-access-control.html)
- [Creating an MSK Provisioned cluster](https://docs.aws.amazon.com/msk/latest/developerguide/create-cluster-console.html)
- [Fargate task networking](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html)
- [Connecting to MSK Provisioned](https://docs.aws.amazon.com/msk/latest/developerguide/client-access.html)

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- Details of rebalancing under the `consumer` protocol (its phases and whether it is blocking) are not covered in the sources reviewed.
- The default values of broker-side group settings on MSK are unconfirmed.
- The "assignment moves" result in the diagram is an illustrative example of a cooperative strategy; actual assignment depends on the assignor and subscription state.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [Consumer Configs](https://kafka.apache.org/44/configuration/consumer-configs/)
- [Apache Kafka Protocol](https://kafka.apache.org/44/design/protocol/)
