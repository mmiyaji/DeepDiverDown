# JanusGraph architecture <!-- ddd-anchor:janusgraph-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

JanusGraph is a graph database that exposes TinkerPop’s property graph model and Gremlin traversal language. A pluggable storage backend stores data, while an optional index backend enables full-text, range, and geospatial searches. Based on official material available in November 2026.

[JanusGraph Documentation](https://docs.janusgraph.org/)

## 2. Gremlin Server and connections <!-- ddd-anchor:2-gremlin-server-%E3%81%A8%E6%8E%A5%E7%B6%9A -->

JanusGraph Server is built on Gremlin Server and lets clients run Gremlin remotely. The default port is 8182. In `conf/gremlin-server/gremlin-server.yaml`, the `graphs` section maps graph names to properties files. Those files specify `gremlin.graph=org.janusgraph.core.JanusGraphFactory` and configure the storage backend. Gremlin Console connection steps were outside the sources consulted and were not verified.

[JanusGraph Server](https://docs.janusgraph.org/operations/server/)

## 3. Storage backends <!-- ddd-anchor:3-%E4%BF%9D%E5%AD%98%E3%83%90%E3%83%83%E3%82%AF%E3%82%A8%E3%83%B3%E3%83%89 -->

The storage layer is pluggable. Official documentation lists Apache Cassandra, Apache HBase, Google Cloud Bigtable, ScyllaDB, Oracle Berkeley DB Java Edition, and InMemory. Cassandra emphasizes availability and HBase emphasizes consistency. Berkeley DB JE is not distributed; the documentation describes it as an option for testing or exploration. Backend-specific characteristics of Bigtable, ScyllaDB, and InMemory were not verified.

[Storage Backends](https://docs.janusgraph.org/storage-backend/)

## 4. Index backends <!-- ddd-anchor:4-%E7%B4%A2%E5%BC%95%E3%83%90%E3%83%83%E3%82%AF%E3%82%A8%E3%83%B3%E3%83%89 -->

Use a mixed-index backend for full-text, numeric range, and geospatial queries. The documentation lists Elasticsearch, Apache Solr, and Apache Lucene. Pass the backend name configured in `index.<backend-name>.backend` to `buildMixedIndex` when creating the index. Set Elasticsearch hosts in `index.search.hostname` (default HTTP port: 9200). JanusGraph 1.2.0 added official support for OpenSearch 2 and 3 through the `elasticsearch` backend; do not assume equivalent support from compatibility settings in 1.1 or earlier.

[Elasticsearch](https://docs.janusgraph.org/index-backend/elasticsearch/)

## 5. Schema <!-- ddd-anchor:5-%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E -->

Define vertex labels with `makeVertexLabel`, edge labels with `makeEdgeLabel`, and property keys with `makePropertyKey`. Edge multiplicity can be MULTI (default), SIMPLE, MANY2ONE, ONE2MANY, or ONE2ONE. Property key cardinality can be SINGLE (default), LIST, or SET. Undefined types are created on first use unless automatic creation is disabled with `schema.default=none`. Use `schema.constraints=true` to restrict the properties accepted by a label and the pairs of vertex labels that an edge can connect. These constraints apply to writes, not reads.

[Schema and Data Modeling](https://docs.janusgraph.org/schema/)

## 6. Index types and vertex-centric indexes <!-- ddd-anchor:6-%E7%B4%A2%E5%BC%95%E3%81%AE%E7%A8%AE%E9%A1%9E%E3%81%A8%E9%A0%82%E7%82%B9%E4%B8%AD%E5%BF%83%E3%82%A4%E3%83%B3%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9 -->

| Type | Stored in | Predicates |
| --- | --- | --- |
| Composite index | Storage backend | Equality only. `unique()` declares uniqueness; on eventually consistent backends or Berkeley DB JE, configure index locking to enforce it under concurrent updates. |
| Mixed index | Index backend | Full text (`textContains`), range, and geospatial. Cannot enforce uniqueness. |
| Vertex-centric index | Storage backend (`edgeStore`) | Equality or range predicates on a vertex’s incident edges |

Create vertex-centric indexes with `buildEdgeIndex(label, name, direction, order, keys...)`. When a vertex has many edges, a supported predicate can narrow the edges read. Key order matters: constrain the leading key with equality before using the next key. Wait for the new index to reach REGISTERED. Run REINDEX if it must cover existing data or use ENABLE_INDEX if existing data should not be indexed. Verify ENABLED before relying on it for queries. In production, `force-index` rejects unindexed global graph queries; it does not guarantee efficient traversals.

[Index Management](https://docs.janusgraph.org/schema/index-management/index-performance/)

## 7. Example deployment: self-managed Cassandra and Elasticsearch <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-cassandra-%E3%81%A8-elasticsearch -->

| Function | Component |
| --- | --- |
| Client | Application or Gremlin Console |
| Gremlin execution and graph access | JanusGraph Server |
| Storage backend | Apache Cassandra |
| Index backend | Elasticsearch |

A representative architecture based on official documentation, not a documented deployment or tested configuration. Node count, replication, authentication, and the version combination were not verified.

- [JanusGraph release notes](https://docs.janusgraph.org/changelog/)
- [JanusGraph graph and vertex-centric indexes](https://docs.janusgraph.org/index-management/index-performance/)
