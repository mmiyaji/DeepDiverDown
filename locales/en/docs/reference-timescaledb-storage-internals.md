# TimescaleDB: Chunks and Columnar Storage <!-- ddd-anchor:timescaledbchunk-%E3%81%A8%E5%88%97%E6%8C%87%E5%90%91%E4%BF%9D%E5%AD%98 -->

## 1. Scope and Inputs <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%85%A5%E5%8A%9B -->

PostgreSQL treats a hypertable as a table, but internally it is divided into chunks by time range. When query predicates align with those ranges, chunks outside the requested range can be excluded. Choose the chunk interval and indexes to suit the workload.

## 2. Storage and Reads <!-- ddd-anchor:2-%E4%BF%9D%E5%AD%98%E3%81%A8%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97 -->

Hypercore puts new data in the rowstore and converts it to the columnstore according to configuration and policies. segmentby sets the grouping key; orderby sets the order of the columnar data. Both affect read patterns. Conversion to columnar storage does not mean moving data to object storage.

## 3. Constraints and Operations <!-- ddd-anchor:3-%E5%88%B6%E7%B4%84%E3%81%A8%E9%81%8B%E7%94%A8 -->

A continuous aggregate incrementally refreshes time-bucketed aggregates over a hypertable. Check the refresh policy and the window it covers for late arrivals. Real-time aggregates are disabled by default in version 2.13 and later, so aggregate results may not include the latest raw data.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

The user runs PostgreSQL and TimescaleDB on Linux with local disks and manages the hypertable, columnar conversion, and continuous aggregate settings. The diagram illustrates a representative setup based on public documentation, not a deployment whose operation or fault tolerance has been tested in a specific environment. Behavior varies by configuration and version.

| Role | Component |
|---|---|
| Execution and Processing | PostgreSQL and TimescaleDB on Linux |
| Data and Configuration | User-managed storage and configuration |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [Hypercore](https://www.tigerdata.com/docs/learn/columnar-storage/understand-hypercore)
- [Continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
