# Distributed SQL databases compared <!-- ddd-anchor:%E5%88%86%E6%95%A3-sql-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%99%E3%83%BC%E3%82%B9%E3%81%AE%E9%81%95%E3%81%84 -->

Self-managed options

| Aspect | TiDB | CockroachDB | YugabyteDB |
| --- | --- | --- | --- |
| Features | Distributed SQL with **separate compute and storage**. TiFlash is an optional columnar engine. | Distributed SQL where **every node accepts SQL**. Default isolation is SERIALIZABLE. | Distributed SQL with two APIs: **PostgreSQL-compatible YSQL and Cassandra-style YCQL**. |
| Data and execution models | Encodes rows and indexes as KV keys and groups contiguous key ranges into **Regions**. The TiDB server does not store table rows itself. | Translates SQL into KV operations across contiguous, sorted **ranges**. A node forwards requests to the responsible node when it cannot serve them locally. | Splits tables into **tablets** according to their primary key. Supports hash or range sharding. |
| Consistency and durability | Each Region has a Raft group, with replicas placed on TiKV nodes according to replica count and placement settings. TiDB implements REPEATABLE READ as snapshot isolation and also supports READ COMMITTED depending on transaction mode. | Each range uses Raft to replicate its log to a majority of voting replicas (three voters by default). A distributed transaction is acknowledged only after verifying that the required writes succeeded. | Each tablet uses Raft to persist its log on a majority of voting replicas. A multi-tablet transaction is committed through a status tablet; reads use HLC and MVCC. Isolation depends on API, version, and configuration. |
| Scaling | PD handles Region placement. The details of adding TiKV nodes have not been verified. | Replication zones configure replication factors at cluster, database, or table level. Node addition procedures were not verified. | YB-TServers host tablets. Range-sharded tablets can split as data grows. Node addition procedures were not verified. |
| Deployment and operations | Operate TiDB, PD, and TiKV, with TiFlash when needed. A single-host TiUP Playground is for learning and does not demonstrate production availability. | Use `cockroach start` with `--join` to specify three to five nodes, and operate `cockroach init`, certificates, and NTP. HAProxy can distribute incoming connections. | Operate YB-Master for catalog and coordination and YB-TServer for tablets. The example uses three YB-Masters. xCluster replicates asynchronously between universes. |
| Best uses | HTAP over the same data using row-oriented TiKV and columnar TiFlash. | OLTP with consistent SQL across nodes. Three suitably placed voting replicas can tolerate one replica failure if quorum remains. | Cloud-native OLTP. The vendor’s RPO of zero and RTO of about three seconds for a zone outage describe a suitably placed synchronous deployment, not an xCluster guarantee or a measurement from this example. |
| Caveats | **Configure TiFlash replicas for each table that needs them**. An asynchronous TiFlash replica checks its progress against the read timestamp. This setup was not validated in production. | HLC consistency requires clock synchronization across nodes. The PostgreSQL wire protocol is supported, but this does not mean full feature compatibility. | Hash sharding is less suitable for range scans; range sharding can create hotspots. YCQL supports only nontransactional xCluster. Even transactional YSQL xCluster is asynchronous and does not guarantee zero RPO. |
| License | The self-managed TiDB core is Apache License 2.0. | Newer self-managed versions use the **CockroachDB Software License**. Check the official FAQ for the current terms and Enterprise Free eligibility, renewal, and telemetry for your version. | The core database uses Apache License 2.0. The YugabyteDB Anywhere management platform uses the Polyform Free Trial License 1.0.0. |

Based on official documentation available in November 2026. Items that were not checked are marked as not verified.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Combine row-oriented updates and columnar analytics over the same data → **TiDB**.
- Use SQL on any node and SERIALIZABLE by default, after checking license terms → **CockroachDB**.
- Use PostgreSQL-compatible and Cassandra-derived APIs with an Apache 2.0 core database → **YugabyteDB**.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [TiDB architecture](https://docs.pingcap.com/tidb/stable/tidb-architecture/)
- [TiDB storage](https://docs.pingcap.com/tidb/stable/tidb-storage/)
- [TiFlash replicas](https://docs.pingcap.com/tidb/stable/create-tiflash-replicas/)
- [TiUP playground](https://docs.pingcap.com/tidb/stable/tiup-playground/)
- [CockroachDB Architecture overview](https://docs.cockroachlabs.com/docs/stable/architecture/overview)
- [CockroachDB Transaction layer](https://docs.cockroachlabs.com/docs/stable/architecture/transaction-layer)
- [CockroachDB Replication layer](https://docs.cockroachlabs.com/docs/stable/architecture/replication-layer)
- [CockroachDB Licensing FAQs](https://docs.cockroachlabs.com/docs/stable/licensing-faqs)
- [yugabyte-db（GitHub）](https://github.com/yugabyte/yugabyte-db)
- [YugabyteDB architecture](https://docs.yugabyte.com/preview/architecture/)
- [YugabyteDB Sharding data across nodes](https://docs.yugabyte.com/preview/architecture/docdb-sharding/sharding/)
- [YugabyteDB Replication in DocDB](https://docs.yugabyte.com/preview/architecture/docdb-replication/replication/)
- [YugabyteDB xCluster replication](https://docs.yugabyte.com/preview/architecture/docdb-replication/async-replication/)
- [TiDB source license](https://github.com/pingcap/tidb/blob/master/LICENSE)
- [TiDB transaction isolation](https://docs.pingcap.com/tidb/stable/transaction-isolation-levels/)
- [TiFlash replica consistency](https://docs.pingcap.com/tidb/stable/tiflash-overview/)
- [CockroachDB PostgreSQL compatibility](https://www.cockroachlabs.com/docs/stable/postgresql-compatibility)
- [YugabyteDB transactional I/O path](https://docs.yugabyte.com/stable/architecture/transactions/transactional-io-path/)
