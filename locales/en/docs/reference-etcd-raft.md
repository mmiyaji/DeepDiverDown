# etcd and Raft quorum <!-- ddd-anchor:etcd-%E3%81%A8-raft-%E3%81%AE%E3%82%AF%E3%82%A9%E3%83%BC%E3%83%A9%E3%83%A0 -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

Follow a fictional Order API's acceptance-capacity setting persisted in an etcd key. Members A, B, and C are voting members. Membership additions and snapshot details are omitted.

Sources: [etcd Failure modes](https://etcd.io/docs/v3.6/op-guide/failures/), [etcd FAQ](https://etcd.io/docs/v3.6/faq/)

## 2. Client and commit <!-- ddd-anchor:2-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

The client sends a Put to a key. The update reaches consensus, commits, and is applied to storage. The diagram's committed configuration summarizes the key as reflected in each member's state machine. A timeout or broken response path alone does not establish whether the request committed.

Source: [etcd API guarantees](https://etcd.io/docs/v3.6/learning/api_guarantees/)

## 3. Log replication in normal operation <!-- ddd-anchor:3-%E9%80%9A%E5%B8%B8%E6%99%82%E3%81%AE%E3%83%AD%E3%82%B0%E8%A4%87%E8%A3%BD -->

A is the initial leader. It replicates new log entries to followers B and C. A current-term entry can be committed once it is replicated to a majority including the leader. With three members, the majority is two.

Sources: [In Search of an Understandable Consensus Algorithm (Raft)](https://raft.github.io/raft.pdf), [etcd FAQ](https://etcd.io/docs/v3.6/faq/)

## 4. Network partition and majority <!-- ddd-anchor:4-%E3%83%8D%E3%83%83%E3%83%88%E3%83%AF%E3%83%BC%E3%82%AF%E5%88%86%E6%96%AD%E3%81%A8%E9%81%8E%E5%8D%8A%E6%95%B0 -->

When A loses communication with B and C, it has no majority and cannot commit writes. In etcd the isolated leader steps down after timeout, and B and C can hold an election. In this scenario B wins, and B and C can then commit writes. Both sides cannot hold a majority at the same time.

Sources: [etcd Failure modes](https://etcd.io/docs/v3.6/op-guide/failures/), [In Search of an Understandable Consensus Algorithm (Raft)](https://raft.github.io/raft.pdf)

## 5. Recovery after a partition <!-- ddd-anchor:5-%E5%88%86%E6%96%AD%E3%81%8C%E8%A7%A3%E6%B6%88%E3%81%97%E3%81%9F%E5%BE%8C -->

When connectivity returns, A follows the leader in the newer term and catches up with committed state. Uncommitted entries that existed only on the old leader can be replaced during log reconciliation. A lost response alone does not tell the client whether its operation succeeded.

Sources: [etcd Failure modes](https://etcd.io/docs/v3.6/op-guide/failures/), [etcd API guarantees](https://etcd.io/docs/v3.6/learning/api_guarantees/)

## 6. AWS implementation example: etcd on EC2 in three AZs <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Baws3-az-%E3%81%AE-ec2-%E3%81%A7%E9%81%8B%E7%94%A8%E3%81%99%E3%82%8B-etcd -->
Keep the acceptance-capacity key across three etcd members and inspect state after a write using etcdctl.

| Functional role | Component in this example |
|---|---|
| Operator | Operator changing configuration |
| State-update client | etcdctl put |
| Member A | etcd on EC2 with a dedicated EBS volume in AZ A |
| Member B | etcd on EC2 with a dedicated EBS volume in AZ B |
| Member C | etcd on EC2 with a dedicated EBS volume in AZ C |
| Committed configuration value | Acceptance-capacity key under etcd MVCC |

- **etcdctl endpoint status**. Identify the leader and inspect each endpoint.

Configure TLS separately for client and member traffic. B winning is just one scenario. Placing all members in one failure domain is not fault tolerance merely because there are multiple VMs.

Run one EC2 instance in each of three Availability Zones in one Region and VPC. Use an EBS SSD in each member's AZ for `--data-dir`. Store the Raft WAL and backend in the member-specific directory. Measure intermember round-trip latency and EBS write latency; confirm the layout can keep a majority available.

Official documentation
- [etcd Clustering Guide](https://etcd.io/docs/v3.6/op-guide/clustering/)
- [etcd Cluster Status](https://etcd.io/docs/v3.6/tasks/operator/how-to-check-cluster-status/)
- [etcd API guarantees](https://etcd.io/docs/v3.6/learning/api_guarantees/)
- [etcd hardware recommendations](https://etcd.io/docs/v3.6/op-guide/hardware/)
- [Attaching an Amazon EBS volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

AWS runs EC2 and EBS. The customer manages each host OS, etcd process, TLS, membership, disks, backups, and recovery. This combines public documentation: the subnet and security group configuration, disk layout, and practical fault tolerance have not been tested.
- [etcd v3.6 failure modes](https://etcd.io/docs/v3.6/op-guide/failures/)
