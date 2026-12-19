# TimescaleDB time-series architecture <!-- ddd-anchor:timescaledb-%E3%81%AE%E6%99%82%E7%B3%BB%E5%88%97%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

TimescaleDB is a PostgreSQL extension that uses SQL and hypertables. A hypertable creates chunks by time range and can be configured with additional partitioning.

## 2. Data flow <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8C -->

Incoming rows go to the chunk for their time range. Hypercore uses rowstore and columnstore, with policies to convert eligible chunks. The segmentby and orderby settings determine the grouping and order of columnar data.

Continuous aggregates refresh results by time bucket incrementally. Real-time aggregation, off by default from 2.13 onward, can add raw data newer than the materialized range at query time. Late arrivals into already materialized buckets require a refresh that covers those buckets. Columnstore conversion does not imply a move to separate storage.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

The user operates PostgreSQL with TimescaleDB on Linux and stores chunks and aggregate data on local disk. Validate behavior with the intended configuration and supported versions.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Configure PostgreSQL and the TimescaleDB extension on Linux, and issue SQL from a client. The user manages the host, database, disks, retention, backups, and authentication. This single-host example is not redundant.

| Role | Component |
|---|---|
| Client | Customer SQL client |
| Processing and storage | PostgreSQL with TimescaleDB on Linux |
| Retention and backups | Customer-managed disks and configuration |

A representative design based on public documentation; this repository did not test it in a live environment.

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [Hypercore](https://www.tigerdata.com/docs/learn/columnar-storage/understand-hypercore)
- [Columnstore policy](https://www.tigerdata.com/docs/reference/timescaledb/hypercore/add_columnstore_policy)
- [Continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
- [PostgreSQL WAL](https://www.postgresql.org/docs/current/wal-intro.html)

- [Real-time aggregates and historical refresh](https://www.tigerdata.com/docs/learn/continuous-aggregates/real-time-aggregates)
