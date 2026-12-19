# Vector databases compared <!-- ddd-anchor:%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB%E3%83%87%E3%83%BC%E3%82%BF%E3%83%99%E3%83%BC%E3%82%B9%E3%81%AE%E9%81%95%E3%81%84 -->

Self-managed (open-source and source-available)

| Aspect | Qdrant | Milvus | Weaviate |
| --- | --- | --- | --- |
| Features | **Similarity search with metadata filters**. Collections store vectors and their associated payload. | A **distributed, layered architecture** with four layers: access, coordinator, worker, and storage. Each layer can scale and recover independently. | **Hybrid vector and BM25 search**. Written in Go, with REST, gRPC, and GraphQL interfaces. |
| Data and execution models | Collections store vectors and their metadata. Data and indexes are organized into **segments**. | Data is organized in **segments**. Newly ingested data goes into growing segments; segments are sealed when they reach a configured boundary. A vector field has one index type. | A collection is a set of objects that share a schema. A collection can have **multiple named vectors**. Data is split into shards; each shard has a vector index, an inverted index, and an object store. |
| Indexing and search | Nearest-neighbor search with metadata filters. It uses HNSW for dense vectors, with separate indexing for sparse vectors and payload fields. | FLAT, IVF, HNSW, SCANN, binary indexes, and sparse indexes (`SPARSE_INVERTED_INDEX`). Supported metrics depend on the vector and index type; examples include L2, inner product, and cosine similarity. Supported configurations also offer the disk-based DISKANN index. | **HNSW**, flat, dynamic (experimental), and HFresh (v1.36 or later). Quantization details have not been verified. |
| Consistency and durability | In a distributed deployment, reads can compare results from multiple replicas. Collection settings control how many replicas must acknowledge a write. | Four levels: Strong, Bounded staleness, Session, and Eventually. The default is **Bounded staleness**. WAL options are Woodpecker, Pulsar, and Kafka. Durability details have not been verified. | Data replication is **leaderless**, with ONE, QUORUM, and ALL consistency levels. Cluster metadata uses **Raft** from v1.25. Consistency settings trade off availability and agreement between replicas. |
| Scaling | Configure replicas and shards to suit operational requirements. This comparison does not validate deployment procedures. | Worker nodes are stateless, and each tier scales independently. Recommended node counts have not been verified. | Combine sharding, available since v1.8, with replication. The replication factor need not equal the number of nodes. |
| Deployment and operations | The self-managed example uses a **Helm chart** on EKS with EBS. Qdrant Cloud is a separate managed offering and is outside this example. | Milvus comes in Lite, Standalone, and Distributed forms. This example uses the **Milvus Operator** on Kubernetes. Zilliz Cloud is separate and outside this comparison. | Deployment options include Docker Compose, Kubernetes with Helm, Weaviate Cloud, and the AWS and Google Cloud marketplaces. Native Windows deployment is not supported. |
| Best uses | Nearest-neighbor search with metadata filtering | The design searches historical data and recent writes separately. | Keyword and vector search together, with a dedicated shard per tenant in multi-tenant mode. |
| Caveats | Enabling distributed mode alone **does not replicate data**. Check the replication factor and placement separately. | It depends on etcd and object storage. The former coordinator names and differences between versions are **unverified**. | Cross-references can slow queries. Read repair and asynchronous replication **depend on version and configuration**. The `wl/` directory is commercially licensed. |
| License | Apache-2.0 | Apache 2.0 | BSD-3-Clause for the Community Edition. `wl/` uses commercial licensing. |

Based on official documentation as of November 2026. Unverified details are marked as such.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- For self-hosted similarity search with metadata filters → **Qdrant**
- For a Kubernetes deployment that scales components separately → **Milvus**
- Choose deployment modes as your needs grow. Treat any move from Lite or Standalone to Distributed as a migration rather than an online scale-up → **Milvus** (Lite, Standalone, Distributed).
- For BM25 combined with vector search → **Weaviate**
- For separating tenants’ data → **Weaviate**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Qdrant architecture](https://qdrant.tech/documentation/overview/)
- [Qdrant GitHub](https://github.com/qdrant/qdrant)
- [Qdrant installation and storage requirements](https://qdrant.tech/documentation/install/)
- [Milvus repository](https://github.com/milvus-io/milvus)
- [Milvus architecture overview](https://milvus.io/docs/architecture_overview.md)
- [Milvus in-memory index](https://milvus.io/docs/index.md)
- [Milvus consistency level](https://milvus.io/docs/consistency.md)
- [Install Milvus cluster with Milvus Operator](https://milvus.io/docs/install_cluster-milvusoperator.md)
- [Weaviate (GitHub)](https://github.com/weaviate/weaviate)
- [Weaviate deployment](https://docs.weaviate.io/deploy)
- [Weaviate data structure](https://docs.weaviate.io/weaviate/concepts/data)
- [Weaviate replication architecture](https://docs.weaviate.io/weaviate/concepts/replication-architecture)
- [Weaviate vector index](https://docs.weaviate.io/weaviate/concepts/vector-index)
- [Qdrant indexing](https://qdrant.tech/documentation/manage-data/indexing/)
- [Qdrant consistency guarantees](https://qdrant.tech/documentation/scaling/consistency-guarantees/)
- [Qdrant distributed deployment](https://qdrant.tech/documentation/scaling/distributed_deployment/)
- [Milvus on-disk indexes](https://milvus.io/docs/disk_index.md)
- [Milvus deployment modes](https://milvus.io/docs/main_components.md)
- [Weaviate asynchronous replication](https://docs.weaviate.io/deploy/configuration/async-rep)
