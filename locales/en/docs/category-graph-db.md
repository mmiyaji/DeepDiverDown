# Graph databases compared <!-- ddd-anchor:%E3%82%B0%E3%83%A9%E3%83%95%E3%83%87%E3%83%BC%E3%82%BF%E3%83%99%E3%83%BC%E3%82%B9%E3%81%AE%E9%81%95%E3%81%84 -->

Open-source and self-managed options

| Aspect | Neo4j | Apache AGE | Memgraph | NebulaGraph | JanusGraph |
| --- | --- | --- | --- | --- | --- |
| Features | Property graph with **native storage**; clustering requires Enterprise. | A **PostgreSQL extension** that calls openCypher from SQL. | A primarily **in-memory** graph database. Bolt connectivity does not imply compatibility with every Neo4j query. | Distributed graph database with separate **graphd, metad, and storaged** services. | Gremlin graph database with **pluggable storage and indexing backends**. |
| Data model | Property graph with nodes that have labels and properties, and **relationships**. | Property graph. Vertices and edges are represented as **agtype**. | **Labeled property graph**. Nodes can have multiple labels; each relationship has a single type. **No upfront schema required**. | Tags, edge types, and properties are scoped to a **graph space**. **A schema is required**. | TinkerPop property graph. **Automatic schema creation can be disabled**. |
| Query language | **Cypher**. Cypher 25 availability and defaults depend on Neo4j version and configuration. | Call **openCypher** using `cypher()` in SQL’s FROM clause and define the result columns. It cannot be called as a scalar expression. | **Cypher** over Bolt. The official Java example uses Neo4j Java driver v5 or later. | **nGQL**, with **partial openCypher compatibility**. | **Gremlin**（JanusGraph Server） |
| Data storage | Local store files. If no format is specified, **block** is the default for new Enterprise databases from 5.22 and new Community databases from 2026.11.0. Earlier Community releases defaulted to aligned. | PostgreSQL **tables per label**, registered in `ag_catalog`. | Usually **RAM**. Transactional mode uses **snapshots and WAL** according to configuration. | **RocksDB in each storaged process**. In 3.8.0, partitioning treats eight-byte vertex IDs as numbers and hashes other IDs before applying modulo. | **Storage backend** such as Cassandra or HBase; an **index backend** handles full-text, range, and geospatial search. |
| Scaling and redundancy | A cluster of **primaries and secondaries**. Raft writes require a majority of that database’s voting primaries. With three voting primaries, writes can continue after one fails if the other two are healthy. | PostgreSQL replication for this setup was not verified. | **MAIN and REPLICA**. Automatic failover is an **Enterprise HA feature**. | Per-partition **Raft**; three replicas are recommended. | **Depends on the backend**. JanusGraph server counts were not verified. |
| Best uses | Run relationship traversals in one database. | Add graph queries to **an existing PostgreSQL database**. | Ingest **streams such as Kafka** and visualize them as a graph. | **Partition the data** to host a large graph across machines. | Store a graph on **existing Cassandra or HBase infrastructure**. |
| Caveats | Community **does not support clustering**. Changing the default format for new databases does not migrate existing stores. | Distinguish the **README compatibility range** (PostgreSQL 11–18), the manual’s range (11–15), and release artifacts. Check the intended PostgreSQL major version. For PG18, the official download page lists 1.7.0 as stable; the 1.8.0 entry on GitHub uses the PG18/v1.8.0-rc0 tag. | Analytical mode has **no rollback** and does not use regular WAL or periodic snapshots. Experimental on-disk mode uses RocksDB and does not support replication or high availability. | **Transactions are not supported**. Settings such as `partition_num`, `replica_factor`, and `vid_type` cannot change after creation. | **Operate storage and indexing backends separately**. This backend combination was not tested. |

Managed option

| Aspect | Amazon Neptune |
| --- | --- |
| Features | AWS **fully managed** graph database for both property graphs and RDF. |
| Data model | Property graphs and **RDF** (subject, predicate, object, and graph quads). Language support differs by data model. |
| Query language | **openCypher and Gremlin** for property graphs; **SPARQL** for RDF. |
| Data storage | **Cluster volume** with six copies across three Availability Zones, up to 128 TiB (64 TiB in AWS China Regions and GovCloud). Continuous backups are stored in S3. |
| Scaling and redundancy | **One writer** and up to 15 readers. An available reader is promoted automatically on failure; without one, the cluster is unavailable while the writer is recreated. |
| Best uses | Run a graph on AWS as a **managed service**. In-memory analytics uses **Neptune Analytics**, a separate service. |
| Caveats | Reader endpoint routing uses **DNS for new connections**, not individual queries. Without readers, the endpoint connects to the writer. |

Versions and availability are based on official documentation available in November 2026. Items not checked are marked as not verified.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Follow relationships in Cypher and use clustering for production redundancy → **Neo4j** (Enterprise).
- Query a graph alongside existing PostgreSQL tables within SQL → **Apache AGE**.
- Ingest Kafka streams and query an in-memory graph with Cypher → **Memgraph**.
- Split data into spaces and use per-partition Raft to distribute a large graph → **NebulaGraph**.
- Use Cassandra or HBase for storage and query with Gremlin → **JanusGraph**.
- Use RDF and SPARQL or choose an AWS-managed graph database → **Amazon Neptune**.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Neo4j Operations Manual](https://neo4j.com/docs/operations-manual/current/introduction/)
- [Apache AGE Manual](https://age.apache.org/age-manual/master/intro/overview.html)
- [Apache AGE (GitHub)](https://github.com/apache/age)
- [Memgraph overview](https://memgraph.com/docs/memgraph/overview)
- [NebulaGraph Architecture overview](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/1.architecture-overview/)
- [JanusGraph Documentation](https://docs.janusgraph.org/)
- [Amazon Neptune User Guide](https://docs.aws.amazon.com/neptune/latest/userguide/intro.html)
- [Neo4j store formats](https://neo4j.com/docs/operations-manual/current/database-internals/store-formats/)
- [Apache AGE releases](https://github.com/apache/age/releases)
- [Apache AGE Cypher query format](https://age.apache.org/age-manual/master/intro/cypher.html)
- [Memgraph Java driver](https://memgraph.com/docs/database/client-libraries/java)
- [Memgraph storage modes](https://memgraph.com/docs/database/fundamentals/storage-memory-usage)
- [NebulaGraph 3.8.0 Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)
- [Neptune Database endpoints](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-endpoints.html)
- [Apache AGE official stable downloads](https://age.apache.org/download/)
