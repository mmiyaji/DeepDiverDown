# Kafka: Replication, ISR, and Failure Recovery <!-- ddd-anchor:kafka%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8-isr%E9%9A%9C%E5%AE%B3%E5%BE%A9%E6%97%A7 -->

Based on the official Apache Kafka 4.4 documentation, this page traces how partition replication is managed through the ISR, up to the point where writes become possible again after a leader failure. Prerequisite: "Apache Kafka Basic Architecture".

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- The subject is partition P0 with a replication factor of 3. In this example, Broker 1 is the leader and Brokers 2 and 3 are followers.
- Log contents are covered in the previous diagram, and group assignments in the next diagram.

## 2. Leaders and Followers <!-- ddd-anchor:2-%E3%83%AA%E3%83%BC%E3%83%80%E3%83%BC%E3%81%A8%E3%83%95%E3%82%A9%E3%83%AD%E3%83%AF%E3%83%BC -->

- Each partition has one leader that handles reads and writes; followers fetch the leader's log and append it to their own copies.
- Leaders are distributed across Brokers. The Producer sends to the leader it looks up from the metadata.

## 3. ISR and Commits <!-- ddd-anchor:3-isr-%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

- The ISR (In-Sync Replicas) is the set of replicas that are keeping up with the leader. A replica is removed from it when its session with the Controller is lost or when its lag exceeds `replica.lag.time.max.ms`.
- The high watermark determines the range available to readers as committed data. It normally advances as all ISR members receive the records. Under the strict minimum ISR rule used by ELR, it cannot advance while the ISR count is below `min.insync.replicas`. ISR changes are recorded in cluster metadata.
- The diagram starts from a state in which Broker 3 has fallen behind and been removed from the ISR.

## 4. acks and min.insync.replicas <!-- ddd-anchor:4-acks-%E3%81%A8-mininsyncreplicas -->

- The producer supports 0, 1, and all as `acks` settings. With `acks=1`, the leader acknowledges after appending to its local log; this does not guarantee that readers can see the record as committed. With `acks=all`, success requires every ISR member to receive the record and the minimum ISR count to be met.
- When the ISR count is below `min.insync.replicas`, a write using `acks=all` fails. Raising this minimum requires more in-sync copies, trading write availability for durability.

## 5. Leader Election <!-- ddd-anchor:5-%E3%83%AA%E3%83%BC%E3%83%80%E3%83%BC%E9%81%B8%E5%87%BA -->

- In the illustrated broker failure, the controller elects Broker 2 because it remains in the ISR. Apache Kafka introduced Eligible Leader Replicas (ELR) in 4.0 and enables the feature by default for new clusters starting in 4.1. With ELR enabled, election first selects from a nonempty ISR. If the ISR is empty, it selects an unfenced ELR member if one exists; otherwise the last known leader is a candidate if it is unfenced.
- ELR-based election is distinct from unclean leader election, which can elect a replica outside the ISR when ordinary candidates are unavailable. Apache Kafka disables `unclean.leader.election.enable` by default. Turning it on can make recovery possible in some cases, at the risk of data loss.

## 6. Recovery After a Failure <!-- ddd-anchor:6-%E9%9A%9C%E5%AE%B3%E5%BE%8C%E3%81%AE%E5%BE%A9%E6%97%A7 -->

- The producer and consumer refresh their metadata and connect to the new leader. The producer retries writes as needed, but success with `acks=all` still requires the ISR count to meet `min.insync.replicas`.
- A follower that had been removed rejoins the ISR once it catches up by fetching from the new leader.
- When the stopped Broker comes back, it fetches as a follower and rejoins the ISR once it has caught up.

## 7. Implementation Example: AWS (Amazon MSK and ECS on Fargate) <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsamazon-msk-%E3%81%A8-ecs-on-fargate -->

A Producer running on Fargate in the same VPC writes to an MSK Provisioned cluster with Standard brokers placed across 3 AZs. The user allows connections to the brokers via security groups, and the tasks connect using IAM authentication. Replication, the ISR, and leader election are handled by Kafka within MSK.

| Function | Component |
| --- | --- |
| Producer | ECS Fargate task |
| Leader/followers (Brokers 1–3) | MSK Standard brokers |
| Controller | KRaft Controller managed by MSK |

AWS operates the underlying infrastructure for MSK and Fargate, while the user configures Topics, the replication factor, `min.insync.replicas`, permissions, and applications. The MSK boundary shows the logical membership of the brokers and KRaft Controllers. The VPC boundary shows the connectivity scope between the Fargate tasks and the brokers. The number of Controllers and their actual network placement are unconfirmed; their positions in the diagram represent logical placement. For MSK clusters newly created on Kafka 4.1 or later, Controller DNS endpoints are not provided, and administrative operations are performed through the brokers. This example combines information from official documentation and has not been verified in a real environment.

- [Creating an MSK Provisioned cluster](https://docs.aws.amazon.com/msk/latest/developerguide/create-cluster-console.html)
- [Amazon MSK and KRaft](https://docs.aws.amazon.com/msk/latest/developerguide/metadata-management.html)
- [MSK IAM access control](https://docs.aws.amazon.com/msk/latest/developerguide/iam-access-control.html)
- [Amazon ECS service definition](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service_definition_parameters.html)
- [Fargate task networking](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html)
- [Connecting to MSK Provisioned](https://docs.aws.amazon.com/msk/latest/developerguide/client-access.html)

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- The default values of `replica.lag.time.max.ms` and `min.insync.replicas` are not stated on the Design page that was checked, so they are not given in this document.
- The placement of MSK replicas across AZs, the default replication factor and `min.insync.replicas`, and whether ELR is enabled are unverified. The defaults for new Apache Kafka clusters are not assumed to apply to MSK.
- The time required for failover during a failure is unconfirmed.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [Producer Configs](https://kafka.apache.org/44/configuration/producer-configs/)
- [Broker Configs](https://kafka.apache.org/44/configuration/broker-configs/)
- [KRaft](https://kafka.apache.org/44/operations/kraft/)
- [Eligible Leader Replicas (ELR)](https://kafka.apache.org/44/operations/eligible-leader-replicas/)
