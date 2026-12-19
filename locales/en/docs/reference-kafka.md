# Apache Kafka Basic Architecture <!-- ddd-anchor:apache-kafka-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

Based on the official Apache Kafka 4.4 documentation, this shows the main components involved from when an event is written by a Producer to a Broker's log until it is read by a Consumer Group. Log contents, replication, group assignment, Streams, and Connect are covered in the individual diagrams under "Mechanism Deep Dives".

## 1. Scope and reading guide <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E8%AA%AD%E3%81%BF%E6%96%B9 -->

- Kafka is a distributed log that appends events to Topics and retains them; it is not a processing engine. Aggregation and transformation are performed on the client side, for example by Kafka Streams.
- The Topic `orders` in the diagram is an example with 3 partitions and a replication factor of 3. The leaders of P0, P1, and P2 are placed on Broker 1, 2, and 3 respectively. The number of nodes and their placement are illustrative examples.
- Suggested learning order: logs and segments, replication and ISR, Consumer Groups, Kafka Streams, Kafka Connect.

## 2. Topics, Partitions, and Brokers <!-- ddd-anchor:2-topic%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3broker -->

- A Topic is divided into multiple partitions. A partition is an append-only, ordered log, and ordering is guaranteed only within a partition.
- Each partition has copies (replicas), one of which acts as the leader and handles reads and writes. The remaining followers replicate the leader's log.
- A Broker is a server that holds partition replicas and handles client requests. Leaders are distributed across Brokers.

## 3. Producer Writes <!-- ddd-anchor:3-producer-%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

- The Producer looks up the leader of the target partition from metadata and sends directly to that Broker. The partition is chosen by methods such as hashing the key.
- `acks` selects when to acknowledge success. With `acks=all`, all replicas in the ISR must acknowledge the append and the ISR must meet the minimum size. With `acks=1`, the leader can acknowledge its append before the record is committed and visible to consumers. See “Kafka: Replication, ISR, and Recovery” for details.

## 4. Consumer Group Reads and Offsets <!-- ddd-anchor:4-consumer-group-%E3%81%AE%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97%E3%81%A8%E3%82%AA%E3%83%95%E3%82%BB%E3%83%83%E3%83%88 -->

- Consumers fetch data from Brokers (pull). Within the same group, a given partition is read by only one Consumer at a time. Different groups can read the same log, each at its own position.
- The next position to read is represented by an offset. When a Consumer commits, the Group Coordinator Broker stores it in the internal Topic `__consumer_offsets`. Partition assignment is covered in "Kafka: Consumer Groups and Rebalancing".

## 5. KRaft Controller and Metadata <!-- ddd-anchor:5-kraft-controller-%E3%81%A8%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF -->

- In KRaft mode, the Controller holds the cluster metadata (Topics, partitions, leaders, ISR) as a metadata log replicated using Raft. `process.roles` can be set to `broker`, `controller`, or both.
- Use dedicated controller nodes in critical environments; combined mode is not recommended. Three or five controllers is typical. A majority must be able to communicate to keep the controller quorum operational.
- In a dynamic quorum, brokers and controllers use the endpoints in `controller.quorum.bootstrap.servers` to discover the quorum. This list does not define voter membership. In a static quorum, `controller.quorum.voters` lists each controller’s ID and endpoint.

## 6. Log Storage <!-- ddd-anchor:6-%E3%83%AD%E3%82%B0%E3%81%AE%E4%BF%9D%E5%AD%98 -->

- A partition's log is stored on the Broker's disk (`log.dirs`) as a sequence of segment files. Segment structure, offsets, and retention and deletion are covered in "Kafka: Partitions, Log Segments, and Offsets".
- Data is not deleted when consumed; it is removed starting from the oldest segments according to retention settings (time and size).

## 7. Failover from Leader Failure <!-- ddd-anchor:7-%E3%83%AA%E3%83%BC%E3%83%80%E3%83%BC%E9%9A%9C%E5%AE%B3%E3%81%8B%E3%82%89%E3%81%AE%E5%88%87%E3%82%8A%E6%9B%BF%E3%81%88 -->

- In the example, an in-sync follower remains after the broker stops, and the controller elects the new leader from the ISR. Apache Kafka introduced Eligible Leader Replicas (ELR) in 4.0 and enables the feature by default for new clusters starting with 4.1. The ISR still takes priority. If it is empty, an eligible ELR replica may be elected. Producers and consumers refresh metadata and connect to the new leader.
- Electing a new leader does not by itself restore `acks=all` writes: the ISR must meet `min.insync.replicas`. With ELR’s strict minimum ISR, the high watermark also cannot advance while the ISR is below that minimum.

## 8. Implementation Example: Self-Managed Kafka with a Separate KRaft Quorum <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E5%88%86%E9%9B%A2-kraft-%E3%82%AF%E3%82%A9%E3%83%BC%E3%83%A9%E3%83%A0%E3%81%AE-kafka%E8%87%AA%E5%89%8D -->

A configuration that runs the Broker group and the KRaft Controller group on separate hosts. The hosts and network are depicted as a user-managed data center (on-premises). This is not a deployment configuration tied to a specific site or node count.

| Function | Component |
| --- | --- |
| Producer | Java KafkaProducer |
| Controller | KRaft Controller process on dedicated hosts |
| Broker 1〜3 | Kafka Broker process on Linux hosts |
| Log storage | Local disk on each Broker host (`log.dirs`) |
| Consumer | KafkaConsumers with the same `group.id` |

The configuration of Topic `orders` (3 partitions, replication factor 3) is held as metadata managed by the Controller. Hosts, disks, network, and updates are operated by the user. The diagram is an example combining official features; its behavior in a real environment has not been verified.

- [KRaft](https://kafka.apache.org/44/operations/kraft/)
- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [Producer Configs](https://kafka.apache.org/44/configuration/producer-configs/)

## 9. Implementation Example: AWS (Amazon MSK and ECS on Fargate) <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsamazon-msk-%E3%81%A8-ecs-on-fargate -->

Within a VPC in the same AWS account, ECS Fargate tasks connect to MSK Provisioned with Standard brokers placed across 3 AZs. KRaft mode is used.

| Function | Component |
| --- | --- |
| Producer | Fargate tasks launched by the ECS producer service |
| Brokers 1–3, log storage | Amazon MSK Provisioned Standard brokers |
| Controller | KRaft Controller managed by MSK |
| Consumer | Two Fargate tasks launched by the ECS consumer service |
| Application deployment | Amazon ECS、AWS Fargate、Amazon ECR |

Clients connect to IAM-authenticated brokers using the ECS task role's credentials. Pulling images from ECR uses the task execution role and requires a route to ECR (NAT or VPC endpoints). AWS operates the MSK and Fargate infrastructure; the user manages the applications, topics, permissions, and service configuration. The MSK boundary indicates logical membership and does not represent the Controllers' network placement. Broker numbers and leader assignments are illustrative. This is a representative example combining official documentation, not a verified, working deployment.

- [Creating an MSK Provisioned cluster](https://docs.aws.amazon.com/msk/latest/developerguide/create-cluster-console.html)
- [Amazon MSK and KRaft](https://docs.aws.amazon.com/msk/latest/developerguide/metadata-management.html)
- [MSK IAM access control](https://docs.aws.amazon.com/msk/latest/developerguide/iam-access-control.html)
- [Amazon ECS service definition](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service_definition_parameters.html)
- [Amazon ECS IAM roles](https://docs.aws.amazon.com/AmazonECS/latest/bestpracticesguide/security-iam-roles.html)

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- MSK's default placement of replicas across AZs, and the storage type.
- The number and placement of MSK-managed Controllers. The Controller count in the diagram is an example based on the KRaft documentation's recommendation (3 or 5).

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [Apache Kafka Protocol](https://kafka.apache.org/44/design/protocol/)
- [KRaft](https://kafka.apache.org/44/operations/kraft/)
- [Producer Configs](https://kafka.apache.org/44/configuration/producer-configs/)
- [Consumer Configs](https://kafka.apache.org/44/configuration/consumer-configs/)
