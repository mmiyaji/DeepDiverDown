# RisingWave: incremental materialized view maintenance <!-- ddd-anchor:risingwave%E3%83%9E%E3%83%86%E3%83%AA%E3%82%A2%E3%83%A9%E3%82%A4%E3%82%BA%E3%83%89%E3%83%93%E3%83%A5%E3%83%BC%E3%81%AE%E5%A2%97%E5%88%86%E6%9B%B4%E6%96%B0 -->

Based on the official docs at docs.risingwave.com, follow how `CREATE MATERIALIZED VIEW` becomes actors that keep results up to date as input changes. This builds on the RisingWave architecture diagram and its frontend, meta, and compute roles.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- The scope covers materialized view creation, backfill, incremental maintenance, and time-based state cleanup.
- The next diagram covers Hummock storage and compaction. The one after that covers barriers and recovery.
- The sources do not detail the internal representation of view changes. This reference covers only the behavior described in the documentation.

## 2. Materialized views and where state lives <!-- ddd-anchor:2-%E3%83%9E%E3%83%86%E3%83%AA%E3%82%A2%E3%83%A9%E3%82%A4%E3%82%BA%E3%83%89%E3%83%93%E3%83%A5%E3%83%BC%E3%81%A8%E7%8A%B6%E6%85%8B%E3%81%AE%E7%BD%AE%E3%81%8D%E5%A0%B4%E6%89%80 -->

- A materialized view stores the result of a view expression. RisingWave updates it when relevant events arrive, and queries read the precomputed result.
- The documentation describes recomputing only the affected results when upstream data changes. There is no `REFRESH MATERIALIZED VIEW` command.
- A source does not store data. Tables and materialized views are stored and queryable within RisingWave. A sink does not store data; it delivers it externally.
- An upsert source created with `CREATE SOURCE` does not provide the old row on updates. Joins, aggregates, and windows that require retractable input cannot use it directly. To query current row state, use a suitable table that materializes that state.

## 3. Plans, fragments, and actors <!-- ddd-anchor:3-%E8%A8%88%E7%94%BBfragmentactor -->

- The frontend plans the query and sends the fragmented plan to Meta. Meta assigns actors to streaming nodes.
- **Fragment**: Part of a streaming plan, comprising a pipeline of SQL operators run by parallel actors. Adjust parallelism with `ALTER FRAGMENT`.
- **Actor**: A lightweight thread that distributes computation. Multiple actors run concurrently across CPU cores.
- You can configure parallelism for views, tables, and sinks.

## 4. Backfill <!-- ddd-anchor:4-%E3%83%90%E3%83%83%E3%82%AF%E3%83%95%E3%82%A3%E3%83%AB -->

- `CREATE MATERIALIZED VIEW` backfills available existing input before proceeding to incremental processing. It cannot restore external source history that has already expired. The time required depends on factors including the amount of available data.
- Snapshot backfill is enabled by default and improves isolation between backfill and streaming, but it does not eliminate all resource contention. Disable it with `SET streaming_use_snapshot_backfill=false;`.
- The statement returns after backfill completes. Use `SET BACKGROUND_DDL=true;` to run it in the background.

## 5. Operator state and reads <!-- ddd-anchor:5-%E6%BC%94%E7%AE%97%E5%AD%90%E3%81%AE%E7%8A%B6%E6%85%8B%E3%81%A8%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

- Hash aggregation and hash join state is cached in memory. Cache misses are read from Hummock.
- Hash aggregation uses point lookups (Get); hash joins use range scans (Iter). Retained tombstones and older versions can affect Iter, as shown in the next diagram.
- RisingWave supports cascading materialized views that use an existing materialized view as input. Downstream results are also maintained incrementally. This example does not verify client-visible update latency or the internal representation of changes.

## 6. Time-based state cleanup <!-- ddd-anchor:6-%E6%99%82%E9%96%93%E3%81%AB%E3%82%88%E3%82%8B%E7%8A%B6%E6%85%8B%E3%81%AE%E6%95%B4%E7%90%86 -->

- **Watermark**: A bound that tracks event-time progress. Set it using a defined expression in `WATERMARK FOR column_name AS expression`. How events older than the watermark are handled depends on the operator. With `EMIT ON WINDOW CLOSE`, final results are emitted after the watermark reaches the window end.
- **`WITH TTL`**: Removes expired table rows based on the watermark. This TTL cleanup does not send retractions downstream or automatically undo previously computed results.
- **Temporal filter**: A WHERE or HAVING predicate that includes `NOW()`. Rows outside the range are removed from state and retractions are sent downstream. Stepwise boundaries such as `DATE_TRUNC` can cause expirations to bunch up and spike load. A continuous range such as `NOW() - INTERVAL '1 hour'` can spread the work out.

## 7. Implementation example: EKS and S3 on AWS <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ekss3 -->

This uses the same AWS design as the RisingWave architecture example. Frontend pods plan queries, Meta pods assign actors, and Compute pods run backfill, actors, and time-based state cleanup. State and the rows of tables and views are stored in Hummock on S3.

A SQL client connects to a Frontend pod over the PostgreSQL protocol. The Frontend handles `SELECT` and returns the updated view results.

| Function | Component |
| --- | --- |
| SQL client | psql or another SQL client |
| Planning, fragmentation, and returning `SELECT` results | Frontend Pod |
| Actor placement | Meta Pod |
| Backfill, actors, and watermark or temporal-filter processing | Compute Pod |
| Operator state, views, and upstream tables | Hummock on Amazon S3 |
| Metadata | RDS for PostgreSQL (added in this implementation) |

Component roles and operational ownership match the architecture example. External upstream sources are not shown. The diagram is a representative design assembled from official material, not a tested deployment. Version compatibility and specific IAM permissions were not verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [RisingWave · CREATE MATERIALIZED VIEW](https://docs.risingwave.com/sql/commands/sql-create-mv)
- [RisingWave · Key concepts](https://docs.risingwave.com/reference/key-concepts)
- [RisingWave · Architecture](https://docs.risingwave.com/get-started/architecture)
- [RisingWave · Source, Table, MV, and Sink](https://docs.risingwave.com/get-started/source-table-mv-sink)
- [RisingWave · CREATE SOURCE vs CREATE TABLE](https://docs.risingwave.com/ingestion/create-source-vs-create-table)
- [RisingWave · Watermarks](https://docs.risingwave.com/processing/watermarks)
- [RisingWave · Temporal filters](https://docs.risingwave.com/processing/sql/temporal-filters)
- [RisingWave · Specific bottlenecks](https://docs.risingwave.com/performance/specific-bottlenecks)
