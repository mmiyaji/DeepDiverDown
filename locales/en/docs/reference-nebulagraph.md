# NebulaGraph architecture <!-- ddd-anchor:nebulagraph-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

NebulaGraph is a distributed graph database. Graph Service (nebula-graphd), Meta Service (nebula-metad), and Storage Service (nebula-storaged) run as separate processes so query processing and storage can scale separately. Based on official 3.8.0 documentation available in November 2026.

[Architecture overview](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/1.architecture-overview/)

## 2. Graph Service（graphd）

Queries pass through the parser (Flex and Bison build the AST), validator (checks the schema), planner (builds a plan and performs rule-based optimization if `enable_optimizer` is true), and executor. In the official 3.8.0 example, graphd’s client port is 9669. graphd handles connections and sessions separately from Storage Service, which holds durable graph data.

[Graph Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/3.graph-service/)

## 3. Meta Service（metad）

Manages schemas (tags, edge types, and properties), users and permissions, space metadata, storage partition locations, TTL definitions, and job records. metad instances form a Raft cluster, with only the leader responding to clients and other components. Three separate machines are recommended for production. Default ports are 9559 for RPC, 9560 for Raft, and 19559 for HTTP.

[Meta Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/2.meta-service/), [Meta configuration](https://docs.nebula-graph.io/3.8.0/5.configurations-and-logs/1.configurations/2.meta-config/)

## 4. Spaces and partitions <!-- ddd-anchor:4-%E3%82%B9%E3%83%9A%E3%83%BC%E3%82%B9%E3%81%A8%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3 -->

Graph spaces isolate data. In `CREATE SPACE`, set `partition_num` (default: 100), `replica_factor` (default: one; three recommended in production; odd only), and `vid_type` (`FIXED_STRING(N)` or `INT64`). These cannot be changed after creation. The 3.8.0 documentation describes interpreting eight-byte vertex IDs numerically and hashing other IDs before taking the remainder by partition count. Out-keys, in-keys, and tag data associated with a vertex go to that vertex’s partition. Each edge has two logical keys for its endpoints; this does not imply exactly double the total storage usage.

[CREATE SPACE](https://docs.nebula-graph.io/3.8.0/3.ngql-guide/9.space-statements/1.create-space/)、[Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)

## 5. Raft and replicas <!-- ddd-anchor:5-raft-%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB -->

Each partition has a Raft group (Multi Group Raft). The leader can commit a write after replication to a majority of that group’s voting replicas. With three replicas, the group can tolerate one failure. This is per-partition consensus, not an atomic commit across multiple nGQL statements. Groups share communication and worker resources. Slow disk I/O can disrupt heartbeats and trigger elections. Learners were not tested in this example.

[Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)

## 6. Storage Service (storaged) and RocksDB <!-- ddd-anchor:6-storage-servicestoraged%E3%81%A8-rocksdb -->

NebulaGraph’s distributed key-value store uses RocksDB as its local storage engine. Its layers are a storage interface translating graph operations into key-value operations, the Multi Group Raft consensus layer, and RocksDB get, put, and scan. In Community Edition, each path in `data_path` gets a RocksDB instance. Default ports are RPC 9779, Admin 9778, Raft 9780, and HTTP 19779. Set the metad address with `meta_server_addrs` (default 127.0.0.1:9559).

[Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/), [Storage configuration](https://docs.nebula-graph.io/3.8.0/5.configurations-and-logs/1.configurations/4.storage-config/)

## 7. nGQL and openCypher <!-- ddd-anchor:7-ngql-%E3%81%A8-opencypher -->

nGQL is a SQL-like declarative query language for traversals, pattern matching, aggregation, updates, access control, and indexes. It is not fully compatible with openCypher 9 and targets compatibility for some DQL constructs, such as `MATCH`, `OPTIONAL MATCH`, and `WITH`. The documentation does not plan compatibility for DDL, DML, DCL, Bolt, APOC, or GDS. It requires a schema, uses `==` for equality, and documents that transactions are unsupported.

[nGQL overview](https://docs.nebula-graph.io/3.8.0/3.ngql-guide/1.nGQL-overview/1.overview/)

## 8. Example deployment: three services on self-managed servers <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%A7%E5%8B%95%E3%81%8B%E3%81%99-3-%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E6%A7%8B%E6%88%90 -->

| Function | Component |
| --- | --- |
| Client | Application sending nGQL |
| Query processing | nebula-graphd |
| Metadata and Raft cluster | nebula-metad (three instances recommended) |
| Data storage | nebula-storaged and its RocksDB instances |

A representative architecture, not a documented case study or tested deployment. The Kubernetes Operator’s StatefulSet configuration, node count, networking, and authentication were not tested.

- [NebulaGraph 3.8.0 client setup](https://docs.nebula-graph.io/3.8.0/2.quick-start/1.quick-start-workflow/)
- [NebulaGraph 3.8.0 storage and replication](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)
