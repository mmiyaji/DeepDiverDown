# Milvus overview (layers, segments, indexes, consistency, deployment) <!-- ddd-anchor:milvus-%E3%81%AE%E6%A6%82%E8%A6%81%E5%B1%A4%E6%A7%8B%E6%88%90%E3%82%BB%E3%82%B0%E3%83%A1%E3%83%B3%E3%83%88%E3%82%A4%E3%83%B3%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9%E6%95%B4%E5%90%88%E6%80%A7%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Milvus is an open-source database that stores vectors and performs similarity search. According to the repository README, it is distributed under the Apache 2.0 license, is a project under the LF AI & Data Foundation, and has Zilliz as its main contributor. There are three deployment modes: Milvus Lite (installed via pip and backed by a local file), Standalone (a single machine), and Distributed (a distributed configuration that assumes Kubernetes). Zilliz Cloud (Serverless, Dedicated, BYOC) is a separate managed service and is out of scope for this document. Based on official documentation as of November 2026.

- [Milvus repository](https://github.com/milvus-io/milvus)
- [Milvus release notes](https://milvus.io/docs/release_notes.md) (retrieved November 28, 2026; used to confirm the descriptions of the coordinator and Streaming Service)
- [Milvus architecture overview (v2.5.x)](https://milvus.io/docs/v2.5.x/architecture_overview.md) (retrieved November 28, 2026; layer names only, no individual component names)
- [Milvus Main Components (v2.5.x)](https://milvus.io/docs/v2.5.x/main_components.md) (retrieved November 28, 2026; used to confirm the names of the coordinators and workers in the older architecture)
- [Milvus 2.6 release notes](https://milvus.io/docs/v2.6.x/release_notes.md)

## 2. The four layers <!-- ddd-anchor:2-%E5%9B%9B%E3%81%A4%E3%81%AE%E5%B1%A4 -->

The architecture has four layers: access, coordination, worker nodes, and storage. This separates the data and control planes and lets each layer scale and recover independently.

- Access layer: stateless Proxies serve as the client connection point, validating requests and aggregating intermediate results.
- Coordinator: Starting with Milvus 2.6, the coordinator roles are consolidated into MixCoord, with one active instance per cluster. It handles DDL, DCL, and TSO, streaming assignment, query topology and views, and segment management.
- Worker nodes: stateless, and follow instructions from the coordinator. Streaming nodes are responsible, per shard, for consistency and recovery on the WAL, serve searches on growing data, and turn growing segments into sealed segments. Query nodes load historical data from object storage and serve searches. Data nodes perform compaction and index building.
- Storage layer: metadata storage (etcd in the documentation), WAL storage (Woodpecker, Pulsar, Kafka), and object storage (MinIO, AWS S3, Azure Blob Storage). Woodpecker can use local storage or write directly to object storage, depending on configuration.

The v2.5.x Main Components page lists RootCoord, QueryCoord, DataCoord, QueryNode, IndexNode, and DataNode. Milvus 2.6 consolidated RootCoord, QueryCoord, and DataCoord into MixCoord and introduced StreamingNode. It also merged IndexNode and the former DataNode into DataNode and moved data persistence to StreamingNode. The 3.0.x release notes list fixes for MixCoord and Streaming Service, but the architecture changed in 2.6.

- [Milvus architecture overview](https://milvus.io/docs/architecture_overview.md)

## 3. Segments <!-- ddd-anchor:3-%E3%82%BB%E3%82%B0%E3%83%A1%E3%83%B3%E3%83%88 -->

Data is organized into segments. The Proxy sends writes to the responsible StreamingNode, which appends them to the WAL. Growing segments can be searched before sealing, but the consistency level determines when a write becomes visible. Sealing policies include segment size and idle time; StreamingNode flushes the data to object storage. DataNode compacts sealed segments and builds indexes. For a search, StreamingNode searches growing data and delegates sealed-data searches to QueryNode. StreamingNode merges its results, and the Proxy aggregates partial results across shards. From Milvus 2.6.4, optional tiered storage allows QueryNode to load metadata first and fetch field data or indexes on demand. A cache miss requires an additional read.

- [Milvus architecture overview](https://milvus.io/docs/architecture_overview.md)

## 4. Indexes <!-- ddd-anchor:4-%E3%82%A4%E3%83%B3%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9 -->

In-memory indexes include FLAT, IVF_FLAT, IVF_PQ, IVF_SQ8, HNSW-family indexes, and SCANN for floating-point vectors; BIN_FLAT and BIN_IVF_FLAT for binary vectors; and SPARSE_INVERTED_INDEX for sparse vectors. The current documentation lists L2, inner product, and COSINE among the metrics for floating-point vectors. Binary metrics are JACCARD and HAMMING, and sparse metrics are inner product and BM25. Each vector field has only one index type; changing it deletes the old index. The retrieved index page was marked as deprecated and referred readers elsewhere for updated information. On-disk indexes such as DiskANN and the index build procedure on DataNode are outside the verified scope here.

- [Milvus in-memory index](https://milvus.io/docs/index.md)
- [Milvus metrics](https://milvus.io/docs/metric.md)

## 5. Consistency levels <!-- ddd-anchor:5-%E6%95%B4%E5%90%88%E6%80%A7%E3%83%AC%E3%83%99%E3%83%AB -->

There are four levels: Strong, Bounded staleness (the default), Session, and Eventually. Internally, GuaranteeTs is used to determine the point at which a query node may execute a search. Strong waits until the latest system time. Bounded accepts a slightly older timestamp, Session uses the timestamp of the client's own latest write, and Eventually skips the check. Details of the TSO mechanism and WAL-based durability are not described on this page and are unverified.

- [Milvus consistency level](https://milvus.io/docs/consistency.md)

## 6. Deployment <!-- ddd-anchor:6-%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->

Milvus Operator deploys the components and dependencies (etcd, MinIO) on Kubernetes. This example selects cluster sample `milvus_cluster_woodpecker.yaml`, which uses Woodpecker with object storage and includes StreamingNode and MixCoord. WAL defaults and available options differ between standalone and distributed deployments; check the target release and distribution method. Prerequisites are a Kubernetes cluster and a StorageClass. The resource kind is `Milvus` (`milvus.io/v1alpha1`); to check its status, use `kubectl get milvus`.

- [Install Milvus cluster with Milvus Operator](https://milvus.io/docs/install_cluster-milvusoperator.md)
- [Woodpecker with Milvus Operator](https://milvus.io/docs/v2.6.x/use-woodpecker.md)

## 7. Implementation example: cluster on self-managed Kubernetes (Milvus Operator) <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-kubernetes-%E4%B8%8A%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BFmilvus-operator -->

| Function | Component |
| --- | --- |
| Client | SDKs such as pymilvus |
| Proxy | Milvus Proxy Pod |
| Coordinator | Mix Coordinator Pod |
| Streaming and growing segments | Streaming Node Pod |
| Search over historical data | Query Node Pod |
| Compaction and index building | Data Node Pod |
| Metadata storage | etcd |
| WAL | Woodpecker (writes to object storage) |
| Object storage | MinIO |

A configuration in which the user operates Milvus and its dependencies on their own Kubernetes cluster. This is a representative example combining the Operator sample and the overview page; it is not a deployment case study or a configuration verified to work. Writing from Woodpecker to MinIO is based on the description that it "writes directly to object storage." Pod counts, networking, authentication, and TLS are unverified. Commercial managed offerings such as Zilliz Cloud are not included in the implementation example.
