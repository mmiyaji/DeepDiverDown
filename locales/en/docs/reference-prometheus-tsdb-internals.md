# Prometheus TSDB: WAL, Head, and Blocks <!-- ddd-anchor:prometheus-tsdbwalhead%E3%83%96%E3%83%AD%E3%83%83%E3%82%AF -->

## 1. Scope and Inputs <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%85%A5%E5%8A%9B -->

The metric name and label set identify a time series. The Head is the writable area for new samples, distinct from persisted blocks. Some Head chunks are written to disk and memory-mapped. The WAL supports recovery of the Head after a crash.

## 2. Storage and Reads <!-- ddd-anchor:2-%E4%BF%9D%E5%AD%98%E3%81%A8%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

The local TSDB creates blocks for individual time ranges. Each block has chunks, an index mapping labels to time series, and metadata. Tombstones record deletions. Initial blocks typically span two hours and are compacted later.

## 3. Constraints and Operations <!-- ddd-anchor:3-%E5%88%B6%E7%B4%84%E3%81%A8%E9%81%8B%E7%94%A8 -->

PromQL queries read the Head and persisted blocks. Old blocks are deleted according to time- and size-based retention. During compaction the old and new blocks can temporarily coexist. The local TSDB is single-node; replication and long-term retention require a separate design, such as a remote write destination.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Run Prometheus on a Linux host managed by the user. It scrapes targets and stores the WAL and blocks on local disk. The diagram illustrates a representative setup based on public documentation, not a deployment whose operation or fault tolerance has been tested in a specific environment. Behavior varies by configuration and version.

| Role | Component |
|---|---|
| Execution and Processing | Prometheus Local TSDB on Linux |
| Data and Configuration | User-managed storage and configuration |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Prometheus Storage](https://prometheus.io/docs/prometheus/latest/storage/)
- [Prometheus data model](https://prometheus.io/docs/concepts/data_model/)
