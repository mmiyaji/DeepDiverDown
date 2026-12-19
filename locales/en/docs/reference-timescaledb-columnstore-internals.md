# TimescaleDB: chunks, columnar batches, and filtering <!-- ddd-anchor:timescaledbchunk%E5%88%97%E3%83%90%E3%83%83%E3%83%81%E3%81%A8%E7%B5%9E%E3%82%8A%E8%BE%BC%E3%81%BF -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

TimescaleDB hypertables organize chunks by their time dimension. SQL time predicates can avoid reading irrelevant chunks. Tune the chunk interval to the workload.

## 2. Data flow <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8C -->

With Hypercore, configured policies or manual operations can convert eligible chunks to columnstore. In 2.18, the new columnstore APIs replaced the legacy compression APIs, which were deprecated. Columnar batches group rows by the segmentby key and order them by the orderby columns. Time-based chunk exclusion is distinct from column-batch filtering or vectorized processing in eligible plans. Not every query avoids decompression, and compression ratios and physical size depend on the data and version.

The PostgreSQL WAL supports durability and crash recovery. Real-time aggregation is disabled by default from 2.13 onward. Enabling it adds only raw data newer than the materialized range at query time; late arrivals into older buckets require refreshing those buckets. Align retention deletion with the refresh window.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Manage WAL, hypertables, columnstore, and aggregates in PostgreSQL with TimescaleDB on one Linux host. Validate behavior with the intended configuration and supported versions.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Run PostgreSQL with TimescaleDB on Linux, with the user managing local data and WAL, backups, columnstore conversion, and refresh policies. Format conversion does not by itself move data to a different storage tier.

| Role | Component |
|---|---|
| Client | Customer SQL client |
| Processing and storage | PostgreSQL and TimescaleDB on Linux |
| Retention and backups | Customer-managed disks and configuration |

A representative design based on public documentation; this repository did not test it in a live environment.

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [Hypercore](https://www.tigerdata.com/docs/learn/columnar-storage/understand-hypercore)
- [Columnstore policy](https://www.tigerdata.com/docs/reference/timescaledb/hypercore/add_columnstore_policy)
- [Continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
- [PostgreSQL WAL](https://www.postgresql.org/docs/current/wal-intro.html)

- [Hypercore query planning](https://www.tigerdata.com/docs/reference/timescaledb/hypercore)
- [Manual columnstore conversion](https://www.tigerdata.com/docs/reference/timescaledb/hypercore/convert_to_columnstore)
- [Real-time aggregate query behavior](https://www.tigerdata.com/docs/learn/continuous-aggregates/real-time-aggregates)
