# Amazon Neptune architecture <!-- ddd-anchor:amazon-neptune-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Amazon Neptune is a fully managed AWS graph database. It supports property graphs (openCypher and Gremlin) and RDF (SPARQL). A cluster connects one writer and up to 15 readers to a cluster volume spanning three Availability Zones. Based on official documentation available in November 2026.

[What Is Amazon Neptune?](https://docs.aws.amazon.com/neptune/latest/userguide/intro.html)

## 2. Data models and query languages <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%A2%E3%83%87%E3%83%AB%E3%81%A8%E3%82%AF%E3%82%A8%E3%83%AA%E8%A8%80%E8%AA%9E -->

openCypher and Gremlin can access the same property graph. SPARQL accesses the W3C RDF model. The basic storage unit is a four-part statement (quad): subject, predicate, object, and graph. The graph position holds the named-graph identifier for RDF or the edge ID for Gremlin. The sources consulted did not verify mixing property graph and RDF data in one graph.

[Neptune Graph Data Model](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-data-model.html)

## 3. Writer and reader instances <!-- ddd-anchor:3-%E3%83%A9%E3%82%A4%E3%82%BF%E3%83%BC%E3%81%A8%E3%83%AA%E3%83%BC%E3%83%80%E3%83%BC -->

The cluster has one primary DB instance (the writer) and up to 15 read-only read replicas (readers). The writer coordinates all writes and can also serve reads. All instances share a volume, but reader replication can lag. Lag is generally well under 100 milliseconds, can increase with heavy writes, and is not guaranteed. If the writer fails, Neptune automatically fails over to a reader. With no reader, the cluster is unavailable until the writer is recreated. There are two query threads per vCPU and a documented queue limit of 8,192 queries per DB instance.

[DB Clusters and Instances](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-db-clusters.html)

## 4. Endpoints <!-- ddd-anchor:4-%E3%82%A8%E3%83%B3%E3%83%89%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

The cluster endpoint connects to the current writer. With multiple readers, the reader endpoint rotates connection targets through DNS. Queries on an established connection still go to the same host. With one instance and no read replicas, the reader endpoint also connects to the writer. There are instance endpoints, and a provisioned cluster can have up to five custom endpoints. Port 8182 is an example.

[Neptune endpoints](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-endpoints.html)

## 5. Cluster volume <!-- ddd-anchor:5-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%83%9C%E3%83%AA%E3%83%A5%E3%83%BC%E3%83%A0 -->

Data resides on a single virtual volume backed by NVMe SSDs (the cluster volume). It maintains copies in three Availability Zones within one AWS Region and can grow to 128 TiB (64 TiB in China Regions and GovCloud). A write is considered durable after four of the six copies acknowledge it. Disk failures are repaired in the background. Continuous backups go to S3. AWS KMS keys protect data at rest and a VPC isolates network access. Customers cannot directly operate the volume internals. Details such as segment size were not verified.

[Storage, reliability and availability](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-storage.html)

## 6. How Neptune Analytics differs <!-- ddd-anchor:6-neptune-analytics-%E3%81%A8%E3%81%AE%E9%81%95%E3%81%84 -->

Neptune Database persists data in a cluster volume. Use openCypher or Gremlin for property graph data and SPARQL only for RDF data. Neptune Analytics is a separate service for graph algorithms and vector search using data loaded from S3 or Neptune Database. Its only query language is openCypher. Set a provisioned graph’s memory capacity in m-NCUs when creating or updating it. Temporary Graph Sessions bill compute in s-NCU-hours while running. The design and performance illustrated here were not tested.

[Neptune Analytics vs Neptune Database](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/neptune-analytics-vs-neptune-database.html)

[Neptune Analytics Features](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/neptune-analytics-features.html)

## 7. Availability <!-- ddd-anchor:7-%E6%8F%90%E4%BE%9B%E7%8A%B6%E6%B3%81 -->

At the time of review, AWS lists Neptune Database service endpoints in Tokyo (ap-northeast-1) and Osaka (ap-northeast-3). Neptune Analytics lists both Tokyo and Osaka for provisioned graphs, but only Tokyo of the two for Graph Sessions. Availability varies by feature; check the official lists before deploying. Serverless and Global Database availability was not verified for this example.

[Amazon Neptune endpoints and quotas](https://docs.aws.amazon.com/general/latest/gr/neptune.html)

[Neptune Analytics regional availability](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/analytics-limits.html)

[Neptune Database query queue limits](https://docs.aws.amazon.com/neptune/latest/userguide/access-graph-queuing.html)

## 8. Example deployment: Neptune Database cluster on AWS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E4%B8%8A%E3%81%AE-neptune-database-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC -->

| Function | Component |
| --- | --- |
| Application | Customer application (Gremlin, openCypher, or SPARQL client) |
| Writes | Writer (primary DB instance) and cluster endpoint |
| Read | Readers (read replicas) and reader endpoint |
| Storage | Cluster volume (three Availability Zones, six copies) |
| Backup | Continuous backups to S3 |
| Analytics | Neptune Analytics graph |

This is a representative configuration, not a documented case study or a tested deployment. Instance count, instance class, and VPC and subnet configuration were not verified.

- [Neptune Analytics graph types](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/gettingStarted-graph-types.html)
- [Neptune Analytics query languages](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/query.html)
