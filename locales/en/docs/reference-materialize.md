# Materialize overview: streaming SQL, incremental views, and clusters <!-- ddd-anchor:materialize-%E3%81%AE%E6%A6%82%E8%A6%81%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%9F%E3%83%B3%E3%82%B0-sql%E5%A2%97%E5%88%86%E3%83%93%E3%83%A5%E3%83%BC%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

Sources were collected on November 28, 2026, and checked against materialize.com/docs and the license file on GitHub. Topics not covered by the sources are marked unverified.

## 1. Overview and licensing <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9 -->

Materialize is a streaming database that continuously processes changes from external sources with SQL and maintains view results incrementally. The documentation describes both indexed views and materialized views as maintaining their results incrementally. Clients connect over PostgreSQL-compatible pgwire or HTTP, with balancerd acting as a proxy.

The code is publicly available under the Business Source License 1.1 (BSL), but it is not open source under the OSI definition. The LICENSE file on GitHub lists these terms.

- Check the Change Date for the specific Licensed Work. The LICENSE at tag v26.34.0 lists July 17, 2030 as its Change Date and Apache License 2.0 as its Change License. Under its terms, the earlier of the Change Date and the fourth anniversary of first public distribution of that version under the license applies.
- Under the Additional Use Grant for tag v26.34.0, aggregate cluster memory limits must be below 24 GiB and aggregate cluster disk limits below 48 GiB per installation. A single application cannot be split across installations to exceed those limits. The grant does not permit a commercial Database Service in which third parties other than your employees and contractors use the product by creating views they control.
- Terms for self-managed use above these limits were not verified.

- [Materialize LICENSE](https://github.com/MaterializeInc/materialize/blob/main/LICENSE)
- [Connect to Materialize via HTTP](https://materialize.com/docs/serve-results/http-api/)
- [Install Self-Managed Materialize](https://materialize.com/docs/self-managed-deployments/installation/install/)
- [Materialize LICENSE for v26.34.0](https://github.com/MaterializeInc/materialize/blob/v26.34.0/LICENSE)
- [Materialize concepts](https://materialize.com/docs/concepts/)

## 2. Components of a self-managed Kubernetes deployment <!-- ddd-anchor:2-%E3%82%B3%E3%83%B3%E3%83%9D%E3%83%BC%E3%83%8D%E3%83%B3%E3%83%88%E8%87%AA%E5%89%8D%E3%81%AE-kubernetes-%E9%81%8B%E7%94%A8 -->

Self-managed deployments run on Kubernetes. The Helm chart installs the Materialize Operator (`orchestratord`), which creates and manages instances from Materialize custom resources. The four components are:

- balancerd: A pgwire and HTTP proxy that routes client connections to environmentd. Runs as a Deployment.
- environmentd: The database control plane. Runs as a StatefulSet.
- clusterd: Compute resources. Runs as a StatefulSet.
- console: The web console. Runs as a Deployment.

Terraform modules and installation guides are available for AWS, Azure, and GCP, along with a local Kind guide. Self-managed deployments require a PostgreSQL metadata database and blob storage. Starting in v26.0, they also require a license key. Key acquisition and license terms vary between Community and Enterprise.

- [Self-managed deployments](https://materialize.com/docs/self-managed-deployments/)

## 3. Clusters and replicas <!-- ddd-anchor:3-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB -->

A cluster groups compute resources: CPU, memory, and scratch disk. It runs sources, sinks, indexes, materialized views, `SELECT`, and `SUBSCRIBE`. Clusters have separate compute resources and failure domains; workloads on the same cluster compete for resources.

Replicas are redundant copies that perform the same work on the same data, not shards. The replication factor sets the replica count, and processing can continue with one healthy replica. More replicas do not increase compute capacity; choose a larger cluster size (`25cc`, `50cc`, and so on) instead. In the cloud service, charges accrue by the second based on size and replica count.

- [Clusters](https://materialize.com/docs/concepts/clusters/)

## 4. Sources and ingestion <!-- ddd-anchor:4-%E3%82%BD%E3%83%BC%E3%82%B9%E3%81%A8%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF -->

A source describes an external system that Materialize reads from and is created with `CREATE SOURCE`. Supported examples include:

- Native CDC: PostgreSQL, MySQL, and SQL Server
- Through Kafka connectors: CockroachDB changefeeds and MongoDB via Debezium
- Message brokers: Kafka and Redpanda
- Webhooks: Amazon EventBridge, Segment, HubSpot, Stripe, and others

The recommended `CREATE TABLE ... FROM SOURCE` syntax handles upstream column additions and removals without downtime. The legacy `FOR` syntax creates subsources automatically. Tables and subsources are read-only: Materialize populates them from upstream changes. On creation it snapshots the upstream data available at that time. Queries against the table are blocked until the snapshot completes. A dedicated cluster is recommended for sources.

- [Sources](https://materialize.com/docs/concepts/sources/)

## 5. Views, indexes, and hydration <!-- ddd-anchor:5-%E3%83%93%E3%83%A5%E3%83%BC%E3%82%A4%E3%83%B3%E3%83%87%E3%83%83%E3%82%AF%E3%82%B9%E3%83%8F%E3%82%A4%E3%83%89%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

A view is a saved query. Ordinary views compute results when queried. Indexed views incrementally maintain results in memory within one cluster, while materialized views incrementally maintain results in durable storage. A materialized view is accessible from other clusters and can be indexed in memory in a particular cluster. An arrangement is an in-memory structure used in incremental processing. Hydration rebuilds in-memory state from Materialize storage without rereading the upstream system directly.

The documentation defines reaction time as data freshness plus query latency.

Materialize uses strict serializable isolation by default for SQL transactions, providing serializability and linearizability. This does not guarantee immediate visibility of upstream data that has not been ingested. The internal layout of durable storage, timestamp assignment, and computation model were not tested in this example.

- [Materialize concepts](https://materialize.com/docs/concepts/)

## 6. Processing flow <!-- ddd-anchor:6-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. A client connects to balancerd, which routes the connection to environmentd.
2. The cluster running the source ingests changes from the upstream system. Creation begins with a snapshot.
3. The cluster incrementally updates indexes and materialized views.
4. Clients run `SELECT` or `SUBSCRIBE` on that cluster to read the results.
5. A sink writes the results to an external system.

## 7. Example deployment: self-managed Kubernetes <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bkubernetes-%E4%B8%8A%E3%81%AE%E8%87%AA%E5%89%8D%E9%81%8B%E7%94%A8 -->

| Function | Component |
| --- | --- |
| Client | A pgwire client or the console |
| Route connections | balancerd Deployment |
| Control plane | environmentd StatefulSet |
| Instance management | Materialize Operator（orchestratord） |
| Compute, views, and indexes | clusterd StatefulSet |
| Storage layer | Blob storage for persistence |
| Upstream and downstream | External sources and sink destinations |

A representative design for running Kubernetes and Materialize on infrastructure you operate. The documented external dependencies are a PostgreSQL metadata database and blob storage. This setup, including server count, node size, and networking, was not tested. Materialize Cloud internals are outside the scope.
