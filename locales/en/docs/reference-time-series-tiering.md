# Time-Series Data Retention and Tiering <!-- ddd-anchor:%E6%99%82%E7%B3%BB%E5%88%97%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E4%BF%9D%E6%8C%81%E3%81%A8%E9%9A%8E%E5%B1%A4%E5%8C%96 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Choose storage locations and data granularity based on how much time-series data must be retained and how often it is accessed. Hot, warm, and cold are design labels, not fixed product features or universal retention periods.

## 2. Workflow <!-- ddd-anchor:2-%E6%B5%81%E3%82%8C -->
Store recent raw data and aggregate it over time windows. Retain the raw data and aggregates for as long as each is needed. For long-term storage, plan what to keep, the format, encryption, data movement, restoration steps, and restoration time. Align expiration and deletion with backup and legal retention requirements.

## 3. Considerations <!-- ddd-anchor:3-%E6%B3%A8%E6%84%8F%E7%82%B9 -->
Do not delete raw data while late arrivals or corrections can still require recomputation. Compression and aggregation do not necessarily move data to external storage. Querying the cold tier requires a product capability or a restore path; cost and performance depend on the destination and configuration.

## 4. Example Implementation: TimescaleDB and COPY <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Btimescaledb-%E3%81%A8-copy -->
On a single Linux host running PostgreSQL with TimescaleDB, store raw data in a hypertable and hourly aggregates in a continuous aggregate. The user configures a refresh policy, exports selected data to a host file with COPY, and manages storage and restoration separately. Do not assume automatic migration to cold storage. Design the continuous aggregate's refresh window, retention, and restoration, and verify the runtime environment, permissions, and backups.

| Role | Implementation |
|---|---|
| Raw Data | hypertable |
| Time-Based Aggregation | continuous aggregate |
| Export | User-Initiated COPY and Files |

## 5. References <!-- ddd-anchor:5-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->

- [Timescale hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [Timescale continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
- [PostgreSQL COPY](https://www.postgresql.org/docs/current/sql-copy.html)
