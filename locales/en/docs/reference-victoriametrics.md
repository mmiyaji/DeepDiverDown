# Basic VictoriaMetrics architecture <!-- ddd-anchor:victoriametrics-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

VictoriaMetrics is an open-source time-series database queried with MetricsQL, which is compatible with PromQL. It is available as a single-binary version or a cluster version. Based on official documentation as of November 2026.

[Single-node VictoriaMetrics](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/)

## 2. Single-node version <!-- ddd-anchor:2-%E5%8D%98%E4%B8%80%E3%83%8E%E3%83%BC%E3%83%89%E7%89%88 -->

One binary handles both ingestion and queries without external dependencies. Data is stored in the `-storageDataPath` directory. The default port is 8428. Set retention with `-retentionPeriod`; the default is one month (31 days), and the minimum is 24 hours. It serves the Prometheus query API (including `/api/v1/query` and `/api/v1/query_range`) and the web UI (`/vmui`) on the same port. Use `/snapshot/create` for snapshots, vmbackup for backups, and vmrestore for restoration.

## 3. Cluster components <!-- ddd-anchor:3-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E7%89%88%E3%81%AE%E6%A7%8B%E6%88%90 -->

| Component | Role | Port |
| --- | --- | --- |
| vminsert | Accepts ingestion and routes it to vmstorage via consistent hashing of the metric name and all labels | HTTP 8480 |
| vmstorage | Stores raw data and returns data matching a time range and label filters | HTTP 8482, vminsert ingestion 8400, vmselect RPC 8401 |
| vmselect | Queries data from all vmstorage nodes to answer requests | HTTP 8481 |

vmstorage nodes are shared-nothing: they are unaware of each other and neither communicate nor share data. When running multiple vminsert or vmselect instances, place an HTTP load balancer such as vmauth or nginx in front and route `/insert` to 8480 and `/select` to 8481.

[Cluster version](https://docs.victoriametrics.com/victoriametrics/cluster-victoriametrics/)

## 4. Tenants and replication <!-- ddd-anchor:4-%E3%83%86%E3%83%8A%E3%83%B3%E3%83%88%E3%81%A8%E3%83%AC%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

The cluster write URL is `http://<vminsert>:8480/insert/<accountID>/<suffix>`, and its read URL is `http://<vmselect>:8481/select/<accountID>/prometheus/<suffix>`. `accountID` and `projectID` are 32-bit integers; `projectID` defaults to 0. The vminsert flag `-replicationFactor=N` replicates each sample to N distinct vmstorage nodes. For data already replicated to N nodes, a replica remains available with up to N−1 unavailable nodes. Maintaining N copies of newly ingested data while N−1 nodes are unavailable requires at least 2N−1 vmstorage nodes. On vmselect, `-dedup.minScrapeInterval=1ms` prevents marking responses as partial if fewer nodes than the configured replication factor are unavailable; it does not create replicas. For multiple availability zones, the vendor documents independent clusters per AZ with vmagent in front.

## 5. Ingestion compatibility <!-- ddd-anchor:5-%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E4%BA%92%E6%8F%9B -->

The single-node version accepts Prometheus remote write and Prometheus-format scraping, InfluxDB line protocol (HTTP, TCP, UDP), Graphite, OpenTSDB (telnet and `/api/put`), Datadog, New Relic, OpenTelemetry, Zabbix Connector, JSON lines (`/api/v1/import`), CSV, and native format. The remote write endpoints are `http://<addr>:8428/api/v1/write` for single-node and `http://<vminsert>:8480/insert/<tenant>/prometheus` for cluster. Cluster vminsert accepts Prometheus remote write, JSON lines, native format, CSV, Prometheus text, OpenTelemetry, Datadog, InfluxDB, New Relic, and OpenTSDB HTTP. Graphite and OpenTSDB telnet ingestion paths in the cluster were not individually verified.

[Prometheus integration](https://docs.victoriametrics.com/victoriametrics/integrations/prometheus/)

## 6. Choosing between single-node and cluster <!-- ddd-anchor:6-%E5%8D%98%E4%B8%80%E3%83%8E%E3%83%BC%E3%83%89%E7%89%88%E3%81%A8%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E7%89%88%E3%81%AE%E9%81%B8%E3%81%B3%E6%96%B9 -->

The vendor describes the cluster version as supporting single-node features and recommends the simpler single-node version for ingestion below one million data points per second. That number is guidance, not a performance guarantee. Also consider label cardinality, query load, retention, and availability requirements. For clusters, the vendor recommends more, smaller vmstorage nodes.

## 7. Example implementation: self-managed cluster <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E6%A7%8B%E6%88%90 -->

| Function | Component |
| --- | --- |
| Ingestion source | Prometheus（remote write）、vmagent |
| Ingestion and query entry points | vmauth |
| Ingestion | vminsert |
| Storage | Multiple vmstorage nodes |
| Query | vmselect |
| Users | Grafana and similar clients |

This is a representative setup, not a customer case or a tested deployment. vmagent and vmauth settings, instance counts, authentication, and Grafana connection settings were not verified.
