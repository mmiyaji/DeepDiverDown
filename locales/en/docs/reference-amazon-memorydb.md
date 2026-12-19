# Amazon MemoryDB Architecture <!-- ddd-anchor:amazon-memorydb-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Amazon MemoryDB is a durable in-memory database compatible with Valkey and Redis OSS. Data resides in memory. AWS describes microsecond read latency and single-digit millisecond write latency. Writes are also stored in a Multi-AZ transaction log, enabling use as a primary database without a separate cache. This page follows official documentation reviewed in November 2026.

[What is MemoryDB](https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html)

## 2. Clusters, shards, and nodes <!-- ddd-anchor:2-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E3%83%8E%E3%83%BC%E3%83%89 -->

The dataset is divided into shards. Each has one read/write primary and up to five optional read replicas. When a primary fails, an available replica can be promoted. Nodes run on EC2 instances and use the same node type within a cluster. The AWS configuration example caps primaries plus replicas at 500 nodes. At that limit, 500 shards means no replicas, and one replica per shard limits the count to 250 shards. Over 100 TB is an AWS configuration example, not a fixed capacity: achievable capacity depends on node type and quotas. Clusters run in a VPC, with eligible subnets defined by a subnet group.

[MemoryDB core components](https://docs.aws.amazon.com/memorydb/latest/devguide/components.html)

## 3. Multi-AZ transaction log <!-- ddd-anchor:3-%E3%83%9E%E3%83%AB%E3%83%81-az-%E3%81%AE%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%AD%E3%82%B0 -->

The primary persists writes to the distributed Multi-AZ transaction log before acknowledging success. This allows recovery of acknowledged writes in the log after a node restart or failover within a Region. It is not a no-loss guarantee for all failures or across Regions. The official sources reviewed did not verify the log infrastructure, including its node count or storage media.

[MemoryDB features](https://docs.aws.amazon.com/memorydb/latest/devguide/servicename-feature-overview.html)

## 4. Consistency and replicas <!-- ddd-anchor:4-%E4%B8%80%E8%B2%AB%E6%80%A7%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB -->

Within a Region, a shard primary is strongly consistent: reads reflect successful writes to that shard even after primary failover. Multi-Region replication between Regions is asynchronous, so this guarantee does not extend across Regions. Replica reads are eventually consistent, and reads using `READONLY` can miss recent writes. CloudWatch metrics show lag. Reads from one replica are sequentially consistent, with writes applied in primary execution order.

[Consistency](https://docs.aws.amazon.com/memorydb/latest/devguide/consistency.html)

## 5. How it differs from ElastiCache <!-- ddd-anchor:5-elasticache-%E3%81%A8%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | MemoryDB | ElastiCache |
| --- | --- | --- |
| Role | Durable primary database | A cache; qualifying Valkey configurations can enable durability |
| Write latency examples (AWS-published) | Single-digit milliseconds | Synchronous durability: single-digit milliseconds; asynchronous durability: microseconds |
| Source of durability | Multi-AZ transaction log | Optional Multi-AZ transaction log on eligible configurations |

[ElastiCache durability](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/durability.html) is optional for eligible node-based clusters running Valkey 9.0 or later. It requires cluster mode enabled, Multi-AZ, and at least one replica per shard. Synchronous durability persists a write to the Multi-AZ log before acknowledgment; asynchronous durability acknowledges first, so a failure can lose writes not yet persisted. Published latency examples are not guarantees, do not apply to every ElastiCache configuration, and do not establish feature parity with MemoryDB.

[Related services](https://docs.aws.amazon.com/memorydb/latest/devguide/related-services-choose-between-memorydb-and-redis.html)

## 6. Authentication, snapshots, and availability <!-- ddd-anchor:6-%E8%AA%8D%E8%A8%BC%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E6%8F%90%E4%BE%9B%E7%8A%B6%E6%B3%81 -->

Authentication uses users and ACLs, following Valkey ACL rules. Traffic can use TLS, and data at rest can be encrypted with AWS KMS keys. Automatic snapshots are stored in S3, with retention of up to 35 days.

MemoryDB supports Valkey and Redis OSS. The official documentation lists examples including Redis OSS 6.2 and 7.0, MemoryDB 7.1 (compatible with Redis OSS 7.0, with added vector search), Valkey 7.2.6, and MemoryDB 7.3 (Multi-Region support). The service version need not match the upstream engine version. Upgrading from Redis OSS to Valkey is supported; downgrading is not.

Verify ordinary cluster availability and [Multi-Region](https://docs.aws.amazon.com/memorydb/latest/devguide/multi-region.html) availability separately. Multi-Region was introduced in MemoryDB 7.3 and replicates asynchronously across Regions. This diagram does not guarantee support for unlisted Regions or configurations.

[Engine versions](https://docs.aws.amazon.com/memorydb/latest/devguide/engine-versions.html)
[Regions and AZs](https://docs.aws.amazon.com/memorydb/latest/devguide/regionsandazs.html)

## 7. Implementation example: MemoryDB cluster on AWS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E4%B8%8A%E3%81%AE-memorydb-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC -->

| Function | Component |
| --- | --- |
| Client | Application in the VPC (Valkey or Redis OSS client) |
| Authentication | MemoryDB ACL and users |
| Shards (writes) | Primary node for each shard |
| Replicas (reads) | Replica node in another AZ in the same shard |
| Durability | Multi-AZ transaction log operated by AWS |
| Backup | Automatic snapshots in S3 |

AWS patches node operating systems and engines and handles failure detection and recovery. The customer selects the node type, shard and replica counts, ACLs, and parameters. Customers do not operate the log infrastructure directly. This is an illustrative setup, not a deployment case study. Exact AZ placement rules and log internals were not verified.
