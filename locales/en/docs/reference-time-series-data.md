# Storing, analyzing, and tiering time-series data <!-- ddd-anchor:%E6%99%82%E7%B3%BB%E5%88%97%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E4%BF%9D%E5%AD%98%E5%88%86%E6%9E%90%E3%81%A8%E9%9A%8E%E5%B1%A4%E5%8C%96 -->

## 1. Time-series data <!-- ddd-anchor:1-%E6%99%82%E7%B3%BB%E5%88%97%E3%83%87%E3%83%BC%E3%82%BF -->
Associate each observation time and value with attributes identifying what was measured. Distinguish observation time from ingestion time, and account for time zone, precision, lateness, missing values, duplicates, and order. Products differ in series identity and duplicate-write behavior.

## 2. Time ranges and aggregation <!-- ddd-anchor:2-%E6%99%82%E9%96%93%E7%AF%84%E5%9B%B2%E3%81%A8%E9%9B%86%E8%A8%88 -->
Group data by time, filter by time range and series attributes, and aggregate into time buckets. Retention policies and aggregation resolution can prevent access to the original high-resolution values. Consider counters versus gauges, resets, gaps, late arrivals, bucket boundaries, and recomputation for each use case.

## 3. Hot, warm, and cold retention <!-- ddd-anchor:3-hot-warm-cold-%E3%81%A8%E4%BF%9D%E6%8C%81 -->
Hot, warm, and cold are design categories rather than a standard product implementation. They typically correspond to frequently read and written recent data, less frequent historical queries, and long-term retention. Specify storage, movement criteria, compression, read latency, cost, expiry, deletion, and restore separately for each tier. If raw data and aggregates have different retention windows, align them with the range that can be recomputed after late arrivals. Do not assume automatic movement to object storage or immediate query access.

## 4. Example implementations and mapping <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B%E3%81%A8%E5%AF%BE%E5%BF%9C -->
The following examples combine official documentation. Connectivity and availability have not been tested in these environments.

| Role | TimescaleDB | InfluxDB 3 Core | Prometheus |
|---|---|---|---|
| Ingestion | SQL INSERT | line protocol | Scrape targets |
| Storage | Time-based hypertable chunks | Table tags, fields, and time | Local TSDB, WAL, and blocks |
| Reads | SQL and continuous aggregates | SQL | PromQL |
| Operational boundary | User-managed PostgreSQL | User-managed Core instance | Local TSDB on a single node |

Check refresh settings for TimescaleDB continuous aggregates; real-time aggregation defaults to off from 2.13 onward. Do not conflate InfluxDB 3 Core's tag cardinality handling with 1.x or 2.x products based on TSM. In Prometheus, the metric name and labels identify a series. Local storage does not provide clustered replication. Remote write integrates with external storage, whose retention and redundancy are separate.

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Timescale hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [Timescale continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
- [InfluxDB 3 Core schema](https://docs.influxdata.com/influxdb3/core/write-data/best-practices/schema-design/)
- [InfluxDB 3 line protocol](https://docs.influxdata.com/influxdb3/core/reference/line-protocol/)
- [Prometheus data model](https://prometheus.io/docs/concepts/data_model/)
- [Prometheus local storage](https://prometheus.io/docs/prometheus/latest/storage/)
