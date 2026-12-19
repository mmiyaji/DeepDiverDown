# InfluxDB 3 Core: WAL and Parquet <!-- ddd-anchor:influxdb-3-corewal-%E3%81%A8-parquet -->

## 1. Scope and Inputs <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%85%A5%E5%8A%9B -->

This reference covers the InfluxDB 3 Core Parquet engine. It validates input and buffers it in memory. By default, it responds after flushing the WAL to object storage. With no_sync=true, it can respond before the write is durable.

## 2. Storage and Reads <!-- ddd-anchor:2-%E4%BF%9D%E5%AD%98%E3%81%A8%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

After the WAL is durable, data moves into a queryable buffer, and older data is persisted to object storage as Parquet. The official documentation gives defaults of one second for WAL flushes and ten minutes for Parquet persistence, but these vary by version and configuration. Recent Parquet data is cached in memory.

## 3. Constraints and Operations <!-- ddd-anchor:3-%E5%88%B6%E7%B4%84%E3%81%A8%E9%81%8B%E7%94%A8 -->

Queries read both the recent buffer and Parquet data or its cache. Object storage can be configured to use the local file backend, S3, or other supported backends. Do not assume that Core, Clustered, and Enterprise use the same deployment layout or features. Verify the storage backend's consistency requirements, permissions, and backups.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

The user configures the Core process and the file object store on Linux, keeping the WAL and Parquet data as local files. The diagram illustrates a representative setup based on public documentation, not a deployment whose operation or fault tolerance has been tested in a specific environment. Behavior varies by configuration and version.

| Role | Component |
|---|---|
| Execution and Processing | InfluxDB 3 Core and File Storage on Linux |
| Data and Configuration | User-managed storage and configuration |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [InfluxDB 3 Core durability](https://docs.influxdata.com/influxdb3/core/reference/internals/durability/)
- [Core object storage](https://docs.influxdata.com/influxdb3/core/object-storage/)
- [Core storage engine](https://docs.influxdata.com/influxdb3/core/reference/internals/storage-engine/)
