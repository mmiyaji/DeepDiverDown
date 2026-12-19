# Weaviate overview (collections, shards, indexes, replication) <!-- ddd-anchor:weaviate-%E3%81%AE%E6%A6%82%E8%A6%81%E3%82%B3%E3%83%AC%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E7%B4%A2%E5%BC%95%E8%A4%87%E8%A3%BD -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Weaviate is a database that stores objects and their vectors and supports hybrid search combining vector search and keyword search (BM25). It is written in Go, and the Community Edition is licensed under BSD-3-Clause. Files in the repository's `wl/` folder are under a commercial license and are stated to require a license key. APIs are REST, gRPC, and GraphQL. Vectorization is done either by integrated modules such as OpenAI, Cohere, HuggingFace, and Google, or with user-provided vectors. Generative search, re-ranking, RBAC, and object TTL are also documented. Deployment options are Docker, Kubernetes (Helm), Weaviate Cloud, and the AWS and GCP marketplaces. Native Windows is not supported (use Docker or WSL). This reflects what was verified as of November 2026; version numbers are unverified except for the example in the documentation (1.36.0 in Docker Compose).

- [Weaviate (GitHub)](https://github.com/weaviate/weaviate)
- [Weaviate deployment](https://docs.weaviate.io/deploy)
- [Weaviate vector quantization](https://docs.weaviate.io/weaviate/concepts/vector-quantization) (retrieved November 28, 2026)
- [Weaviate PQ compression](https://docs.weaviate.io/weaviate/configuration/compression/pq-compression) (retrieved November 28, 2026)
- [Weaviate BQ compression](https://docs.weaviate.io/weaviate/configuration/compression/bq-compression) (retrieved November 28, 2026)
- [Weaviate SQ compression](https://docs.weaviate.io/weaviate/configuration/compression/sq-compression) (retrieved November 28, 2026)
- [Weaviate RQ compression](https://docs.weaviate.io/weaviate/configuration/compression/rq-compression) (retrieved November 28, 2026)

## 2. Ingestion and search flow <!-- ddd-anchor:2-%E7%99%BB%E9%8C%B2%E3%81%A8%E6%A4%9C%E7%B4%A2%E3%81%AE%E6%B5%81%E3%82%8C -->

The node that receives the client request acts as coordinator and routes requests to nodes that hold replicas of the relevant shards. During ingestion, a vectorizer module creates vectors through an external API or a local inference container, attaches them to objects, and stores them. Users can also supply their own vectors. Hybrid search merges vector and BM25 results using relativeScoreFusion or rankedFusion. Filtered HNSW search uses the inverted index to identify matching objects eligible for the results.

## 3. Data structure <!-- ddd-anchor:3-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%A7%8B%E9%80%A0 -->

A collection is a set of objects that share a schema, and each collection has its own vectorizer, index, and replication settings. An object is a JSON document with properties, optional vectors, and a UUID. A single collection can hold multiple named vectors, each with its own index, compression, vectorizer, and distance metric. Cross-references between collections can slow queries, so avoiding them where possible is recommended.

Data is divided into shards. Each shard contains the following three components.

- Vector index (index structure and vector cache)
- Inverted index (for BM25 and filtering)
- Object store (object data, metadata, and vectors)

In multi-tenancy, each tenant has one shard and is isolated by a dedicated vector index. Tenant states are ACTIVE, INACTIVE (local disk), and OFFLOADED (cloud storage; S3 only as of v1.26). The internal format of each store (e.g., LSM) is not described in the retrieved documentation and is unverified.

- [Weaviate data structure](https://docs.weaviate.io/weaviate/concepts/data)

## 4. Replication and sharding <!-- ddd-anchor:4-%E8%A4%87%E8%A3%BD%E3%81%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89 -->

Since v1.25, metadata (collection definitions and tenant states) is committed via Raft. A leader handles changes, and consistency is maintained even if a minority of nodes fail. Before v1.25, a synchronous two-phase commit was used, and a single node outage halted changes. Metadata is replicated to all nodes regardless of the replication factor.

Data replication is leaderless, with no primary or secondary. Each collection has a replication factor that need not match the number of nodes in the cluster. Writes go to the applicable replicas; ONE, QUORUM, and ALL set the minimum number of acknowledgments needed. QUORUM is the number of replicas for the relevant shard divided by two and rounded down, plus one. Write consistency has been configurable since v1.18. Read consistency applies when fetching identified objects, but each shard’s index determines which objects become search candidates. Read repair can be attempted when responses from multiple replicas disagree. Separately, background async replication detects and repairs inconsistencies; since v1.38, it is enabled by default for collections with a replication factor greater than one.

Sharding (since v1.8) splits data across nodes. Three shards at replication factor three produce nine shard copies in total. In an example with even placement across three nodes, each node holds three shard copies.

- [Weaviate replication architecture](https://docs.weaviate.io/weaviate/concepts/replication-architecture)

## 5. Vector indexes <!-- ddd-anchor:5-%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB%E7%B4%A2%E5%BC%95 -->

- HNSW: A multilayer graph with fast queries but slow builds. It supports CRUD and resides in memory, so memory usage scales with the number of vectors. `ef` sets the size of the candidate list; -1 calculates it automatically from the query limit. Deleted objects remain in the graph until asynchronous cleanup.
- flat: A single layer on disk with a small memory footprint, but search time scales with the number of objects. Suited to small collections and per-tenant use in multi-tenancy.
- dynamic (experimental, v1.25 and later): Starts as flat and switches to HNSW when the object count exceeds a threshold (default 10,000). Requires `ASYNC_INDEXING=true`, and the switch is one-way.
- HFresh (v1.36 and later): A cluster-based index with an HNSW centroid index and on-disk posting lists. Only `cosine` and `l2-squared` distances are supported.

There are four quantization methods. PQ (product quantization) splits vectors into segments and replaces each segment with a centroid from a codebook. The default number of centroids is 256, and the training count is 100,000 objects per shard (`trainingLimit`); it supports HNSW only, not flat. SQ (scalar quantization) maps 32-bit floats into 8-bit buckets, compressing about 4x. It requires training, with a default training count of 100,000 objects per shard, and supports HNSW only. BQ (binary quantization) reduces each dimension to 1 bit, compressing 32x. It supports HNSW and flat. RQ (rotational quantization) applies a pseudo-random rotation before quantizing; 8-bit (up to about 4x), 4-bit (up to about 8x), and 1-bit (approaching 32x) are available, with no training required. The ratios describe the vector representation, not a reduction in total memory or storage. Weaviate reported 98–99% recall for 8-bit RQ in internal testing; this is not a guarantee for other workloads. 8-bit is available for HNSW from v1.32 and for flat from v1.35; 1-bit for HNSW from v1.33 and for flat from v1.35; 4-bit is HNSW only, from v1.40. SQ, BQ, and RQ fetch extra candidates using compressed vectors and rescore them with uncompressed vectors. From v1.31, BQ and SQ can also be enabled on existing collections. Once configured, quantization cannot be disabled. PQ training is either manual or automatic with `ASYNC_INDEXING=true` (AutoPQ). The versions in which PQ, BQ, and SQ were introduced are not stated in the retrieved documentation and are unverified.

- [Weaviate vector index](https://docs.weaviate.io/weaviate/concepts/vector-index)

## 6. Deployment modes <!-- ddd-anchor:6-%E9%81%8B%E7%94%A8%E3%81%AE%E5%BD%A2%E6%85%8B -->

Self-hosting uses Docker Compose (development and evaluation) or a Kubernetes Helm chart (configured via `values.yaml`). Weaviate Cloud is a managed version operated by the provider, with high availability through replication and zero-downtime updates available as options. Details of persistent volume configuration, backups to S3, GCS, or the file system, and authentication and RBAC are not described in the retrieved documentation and are unverified.

## 7. Implementation example: 3 nodes on self-hosted Kubernetes <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-kubernetes-%E4%B8%8A%E3%81%AE-3-%E3%83%8E%E3%83%BC%E3%83%89 -->

| Function | Component |
| --- | --- |
| Client | Official client libraries (REST, gRPC) |
| API, collections, metadata consensus, shards, and the three stores | Weaviate node A |
| Data replication | Replicas on other nodes (leaderless) |
| Vectorization | Local inference container (model not fixed) |
| Storage | Node disk |

A configuration in which the user runs Kubernetes and Weaviate on their own servers. This is a representative example based on official documentation, not a deployment case study or a tested configuration. The diagram is simplified to two nodes. The model uses a replication factor of two for illustration, not as a value verified in production. The persistent volume type, consistency level, and authentication are unverified. The internal architecture of the managed version (Weaviate Cloud) has not been confirmed in public documentation and is not diagrammed.

- [Weaviate cluster architecture](https://docs.weaviate.io/weaviate/concepts/replication-architecture/cluster-architecture)
- [Weaviate read and write consistency](https://docs.weaviate.io/weaviate/concepts/replication-architecture/consistency)
- [Weaviate async replication](https://docs.weaviate.io/deploy/configuration/async-rep)
- [Weaviate hybrid search](https://docs.weaviate.io/weaviate/concepts/search/hybrid-search)
- [Weaviate filtering](https://docs.weaviate.io/weaviate/concepts/filtering)
