# Comparing time-series data systems <!-- ddd-anchor:%E6%99%82%E7%B3%BB%E5%88%97%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | TimescaleDB | Prometheus | InfluxDB 3 | QuestDB | VictoriaMetrics | Amazon Timestream |
| --- | --- | --- | --- | --- | --- | --- |
| Features | **PostgreSQL extension**; hypertables partition data into time-based chunks | **Scrape-based** metrics collection and alerting | Built on **Arrow and Parquet**, with a built-in Python processing engine | **WAL and column files**, with SQL extensions for time-series workloads | MetricsQL with **PromQL compatibility**; single-node and cluster editions | **Serverless** AWS time-series database (LiveAnalytics) |
| Data storage | **Local disk** on a Linux host (PostgreSQL) | Local **TSDB** with two-hour blocks and a WAL | Stores Parquet in an **object store**; Core also supports a local file-backed configuration | Local table column files; eligible partitions can also be stored as Parquet | `-storageDataPath` (single node), **vmstorage** (cluster) | **Memory and magnetic stores**, managed by AWS |
| Write and ingestion paths | Clients write through **SQL**; rows go to their corresponding chunks | **Scrape** targets; use Pushgateway for suitable short-lived jobs | CLI, HTTP API, **Telegraf**, and client libraries | **ILP**, PGWire, REST `/imp`, and client libraries | **Remote write**, InfluxDB, Graphite, OpenTelemetry, and more | **WriteRecords API**; integrations include Lambda, IoT Core, Kinesis, and Telegraf |
| Query language | **SQL** (PostgreSQL) | **PromQL** | **SQL and InfluxQL**; Flux is not supported | **SQL** (SAMPLE BY, LATEST ON, ASOF JOIN) | **MetricsQL**, compatible with the Prometheus query API | **SQL** with time-series and window functions |
| Retention and tiering | Policies can convert **rowstore to columnstore**; that is not a move to separate storage | **15 days** if neither time nor size retention is configured; a remote-write destination can provide longer retention | The default WAL flush interval is one second, and the default Parquet generation interval is ten minutes. Ingestion time and the range a query can read are separate. | Applying the WAL and choosing the storage format are separate. OSS can manually convert eligible partitions to **Parquet**; Enterprise policies can automate conversion and tiering to storage such as S3. | `-retentionPeriod`, default **31 days** (minimum 24 hours) | Per-table **memory retention from one hour and magnetic retention from one day**; data moves or expires automatically as the applicable period elapses |
| Scaling | Examples mainly use a single host. Multi-node configurations have not been verified. | **Single node**; replication and long-term storage require a separate design | Enterprise can **separate node roles** (ingest, query, compact); Core runs in a single process | OSS is single-node; Enterprise supports primary and replica deployments | Scale **vminsert, vmstorage, and vmselect** independently in the cluster edition | **Serverless**; there is no capacity to provision |
| Best uses | Handling time-series data with existing **PostgreSQL SQL and tables** | **Metrics monitoring** and alerting with Alertmanager | Monitoring and collecting recent data, with historical analysis in Enterprise | Write **aggregations and time joins** in SQL, including late-arriving rows | **Long-term retention and high-volume ingestion** for Prometheus | **SQL analysis of time series** from AWS IoT or application workloads |
| Caveats | For continuous aggregates, **real-time aggregation is disabled by default from version 2.13 onward**. Redundancy is separate. | Local storage is single-node. Remote Read is **not considered a stable API**. | The range a single Core query can read depends on factors such as partitioning. Roughly 72 hours is a guide under default settings, not the data retention period. | With `nosync`, an OS crash or power loss can lose recent commits. Check the Enterprise version and settings as well. | Graphite and OpenTSDB telnet ingestion in the clustered edition are **unverified**. | **LiveAnalytics closed to new customers on June 20, 2025**. AWS says this change does not affect existing workloads. |

Availability and limits follow the linked official documentation. Defaults can vary by version or configuration. This comparison does not benchmark performance.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Add time-series capabilities to an existing PostgreSQL deployment and keep SQL and joins → **TimescaleDB**
- Collect application and exporter metrics and combine alert rules with Alertmanager → **Prometheus**
- Ingest through Telegraf and keep Parquet data in object storage → **InfluxDB 3**
- Write time-aligned joins and fixed-interval aggregations in SQL → **QuestDB**
- Accept Prometheus remote write and extend retention → **VictoriaMetrics**
- Already using Timestream for LiveAnalytics on AWS → **Amazon Timestream** (closed to new customers; AWS points to Timestream for InfluxDB)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [TimescaleDB Hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [TimescaleDB Hypercore](https://www.tigerdata.com/docs/learn/columnar-storage/understand-hypercore)
- [TimescaleDB Continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
- [Prometheus Overview](https://prometheus.io/docs/introduction/overview/)
- [Prometheus Storage](https://prometheus.io/docs/prometheus/latest/storage/)
- [InfluxDB 3 Core and Enterprise architecture](https://www.influxdata.com/blog/influxdb3-core-enterprise-architecture)
- [InfluxDB 3 Core durability](https://docs.influxdata.com/influxdb3/core/reference/internals/durability/)
- [QuestDB Storage engine](https://questdb.com/docs/architecture/storage-engine/)
- [QuestDB Write-Ahead Log](https://questdb.com/docs/concept/write-ahead-log/)
- [VictoriaMetrics Single-node](https://docs.victoriametrics.com/victoriametrics/single-server-victoriametrics/)
- [VictoriaMetrics Cluster version](https://docs.victoriametrics.com/victoriametrics/cluster-victoriametrics/)
- [Amazon Timestream for LiveAnalytics availability change](https://docs.aws.amazon.com/timestream/latest/developerguide/AmazonTimestreamForLiveAnalytics-availability-change.html)
- [Amazon Timestream Storage](https://docs.aws.amazon.com/timestream/latest/developerguide/storage.html)
- [InfluxDB 3 Core configuration options](https://docs.influxdata.com/influxdb3/core/reference/config-options/)
- [QuestDB Parquet partitions](https://questdb.com/docs/concepts/parquet/)
- [QuestDB storage policies](https://questdb.com/docs/concepts/storage-policy/)
