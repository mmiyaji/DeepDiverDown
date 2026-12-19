# Neo4j property graph and native graph storage <!-- ddd-anchor:neo4j-%E3%81%AE%E3%83%97%E3%83%AD%E3%83%91%E3%83%86%E3%82%A3%E3%82%B0%E3%83%A9%E3%83%95%E3%81%A8%E3%83%8D%E3%82%A4%E3%83%86%E3%82%A3%E3%83%96%E3%81%AE%E3%82%B0%E3%83%A9%E3%83%95%E4%BF%9D%E5%AD%98 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Neo4j is a graph database for property graphs. Queries use Cypher. Data is stored as node and relationship records, and writes are recorded in the transaction log. Clustering is an Enterprise Edition feature. Based on official documentation available in November 2026.

[Neo4j Operations Manual](https://neo4j.com/docs/operations-manual/current/introduction/)

## 2. Property graphs and Cypher <!-- ddd-anchor:2-%E3%83%97%E3%83%AD%E3%83%91%E3%83%86%E3%82%A3%E3%82%B0%E3%83%A9%E3%83%95%E3%81%A8-cypher -->

Nodes can have zero or more labels and key-value properties. A relationship has a start node, an end node, one type, and a direction; it can also have properties. The official material explains that relationships are stored natively alongside nodes rather than reconstructed with joins. The term “index-free adjacency” did not appear in the sources consulted.

Cypher is Neo4j’s declarative query language. The current manual covers Cypher 25, and from Neo4j 2025.06 onward new language features are added only to Cypher 25. Pattern matching syntax and the relationship to GQL were outside the excerpts consulted and were not verified.

[Graph database concepts](https://neo4j.com/docs/getting-started/get-started-with-neo4j/graph-database/)
[Cypher Manual](https://neo4j.com/docs/cypher-manual/current/introduction/)

## 3. Native graph storage <!-- ddd-anchor:3-%E3%83%8D%E3%82%A4%E3%83%86%E3%82%A3%E3%83%96%E3%81%AE%E3%82%B0%E3%83%A9%E3%83%95%E4%BF%9D%E5%AD%98 -->

Choose the store format with `db.format`. `block` is recommended for Enterprise and has been the default for new databases since 5.22 when no format is set. Starting with 2026.11.0, `block` is also the default for new Community databases when no format is set; previously the Community default was `aligned`. Changing the default does not migrate existing stores. `standard` and `high_limit` were deprecated in 5.23.

The `aligned`, `standard`, and `high_limit` formats store graph data in linked-list-like structures on disk. The sources consulted did not specify the record layouts for the node, relationship, and property stores or the pointers between records (relationship chains).

The `block` format consists of the following files:

| File | Details |
| --- | --- |
| `block.x1.db` | A small store with fixed 128-byte blocks for node data (labels and properties) and relationship data |
| `block.node.xd.db`、`block.relationship.xd.db` | Dynamic node and relationship records that do not fit into 128-byte blocks |
| `block.relationship.dense.db` | Per-node-root B+ trees for nodes with many relationships |
| `block.big_values.db` | Property values larger than about 31 bytes, such as long strings and arrays |

Properties are stored in node and relationship blocks, with small values inlined. Small-store records can reference dynamic records.

[Store formats](https://neo4j.com/docs/operations-manual/current/database-internals/store-formats/)

## 4. Transactions and logs <!-- ddd-anchor:4-%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E3%83%AD%E3%82%B0 -->

Operations on graphs, indexes, and schemas run inside ACID transactions. Locks and memory held by a transaction are released upon completion. Isolation levels and deadlock handling were not verified in the material consulted.

Writes affecting data, indexes, and constraints are recorded in the transaction logs. The default location is `<NEO4J_HOME>/data/transactions/<database-name>`, using the database name in place of the final placeholder. Deleting logs manually is unsupported. `db.tx_log.rotation.size` defaults to 256 MiB, and `db.tx_log.rotation.retention_policy` defaults to `2 days 2G`.

A checkpoint flushes outstanding updates from memory to the store files. On startup after a crash, Neo4j replays transactions whose store updates were not confirmed. Checkpoints limit replay work and allow old transaction logs whose updates are persisted to be pruned. The default for `db.checkpoint` is PERIODIC (100,000 transactions or 15 minutes). CONTINUOUS and VOLUMETRIC are Enterprise features.

[Transaction logs](https://neo4j.com/docs/operations-manual/current/database-internals/transaction-logs/)
[Checkpointing](https://neo4j.com/docs/operations-manual/current/database-internals/checkpointing/)
[Transaction management](https://neo4j.com/docs/operations-manual/current/database-internals/transaction-management/)

## 5. Clusters: Raft primaries and secondaries <!-- ddd-anchor:5-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BFraft-%E3%81%AE-primary-secondary -->

A cluster is a pool of servers hosting multiple databases. A database copy is either a primary or a secondary; restrict which kind a server can host via `modeConstraint` (PRIMARY, SECONDARY, or NONE).

- Primary: One primary per database serves as writer. A commit requires synchronous replication to a majority of its voting primaries, not every primary. If the leader is lost, the remaining voting members hold an election.
- Secondary: Receives transaction logs asynchronously and scales reads. It does not vote and can lag. Losing a secondary does not change the write quorum but may reduce read capacity.
- Writes require a majority of the database’s voting primaries. To tolerate F faults requires at least M = 2F + 1 voting primaries (three for one fault, five for two). The official guidance generally advises against more than 11 primaries for the system database.
- Secondaries, and by default primaries that are not the writer, can serve reads. Bookmarks provide read-your-own-writes behavior.

Detailed Raft election and log replication procedures were outside the material consulted and were not verified.

[Clustering introduction](https://neo4j.com/docs/operations-manual/current/clustering/introduction/)

## 6. Community and Enterprise compared <!-- ddd-anchor:6-community-%E3%81%A8-enterprise-%E3%81%AE%E9%81%95%E3%81%84 -->

| Item | Community | Enterprise |
| --- | --- | --- |
| Role | For single-instance deployments | For production cluster deployments |
| Clustering | Not applicable | Available |
| Backup | Offline dump | Adds online backup and restore |
| Security | Not described in the sources consulted | Adds role-based access control, LDAP, and other features |
| Store formats | For new databases, `block` by default from 2026.11.0; previously `aligned` | `block` is recommended and the default; `high_limit` is Enterprise-only |
| Checkpointing | PERIODIC、VOLUME | Adds CONTINUOUS and VOLUMETRIC |

The material did not explicitly confirm whether Community can create databases beyond `system` and the default database (the creation guide is labeled Enterprise Edition). This table is limited to the documented features consulted, not a complete feature matrix.

[Operations Manual overview](https://neo4j.com/docs/operations-manual/current/introduction/)

## 7. Example deployment: self-managed Enterprise cluster <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE-enterprise-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

| Function | Component |
| --- | --- |
| Client | Application’s Neo4j driver |
| Cypher, stores, and logs | Neo4j Enterprise on each server |
| Writer primary | One primary copy |
| Synchronous replication peers | Other primaries |
| Read-serving copy | Secondary copy |

This is a representative configuration, not a documented case study or a tested deployment. Server count, networking, and driver routing configuration were not verified.

- [Neo4j store format version matrix](https://neo4j.com/docs/operations-manual/current/database-internals/store-formats/)
- [Neo4j cluster architecture](https://neo4j.com/docs/operations-manual/current/clustering/introduction/)
