# Data warehouse fact tables: Transaction, periodic snapshot, and accumulating snapshot <!-- ddd-anchor:dwh-%E3%81%AE%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E5%AE%9A%E6%9C%9F%E7%B4%AF%E7%A9%8D%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

## 1. One shipping process at three grains <!-- ddd-anchor:1-%E4%B8%80%E3%81%A4%E3%81%AE%E5%87%BA%E8%8D%B7%E5%B7%A5%E7%A8%8B%E3%82%92%E4%B8%89%E3%81%A4%E3%81%AE%E7%B2%92%E5%BA%A6%E3%81%A7%E8%A6%8B%E3%82%8B -->

Fictional warehouse W1 receives, packs, and ships line 1 of order 42. There are no split shipments or cancellations. All times are JST. A business day in this example is a calendar day, with a close at the end of the day. Dates, counts, and elapsed times are illustrative; no production data is used.

Grain defines the business meaning of one row. Three questions—about an order-line milestone event, a warehouse business day, and an order line from receipt to shipment—lead to three corresponding facts.

## 2. Append a transaction fact at each milestone <!-- ddd-anchor:2-%E3%83%88%E3%83%A9%E3%83%B3%E3%82%B6%E3%82%AF%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%81%AF%E5%B7%A5%E7%A8%8B%E3%81%94%E3%81%A8%E3%81%AB%E8%BF%BD%E8%A8%98%E3%81%99%E3%82%8B -->

The grain is one milestone event for one line of an order. Order and line numbers alone cannot distinguish milestones on the same line, so this example also uses an event ID. Include dimension keys for time and milestone, and record the line's unit quantity as measured at that milestone. The same three units pass through order receipt, packing, and shipping. These three events create three rows.

| Event | Order line | Milestone | Date and time (JST) | Unit quantity at the milestone |
| --- | --- | --- | --- | ---: |
| E1 | 42-1 | Order received | 2026-11-18 09:00 | 3 |
| E2 | 42-1 | Packing complete | 2026-11-18 14:30 | 3 |
| E3 | 42-1 | Shipped | 2026-11-20 10:00 | 3 |

No event rows are created on November 19 because no milestones were measured. The shipping event records three units shipped. Adding quantities across milestones counts the same three units multiple times. The daily snapshot counts one shipped order line, not three units.

## 3. Record a periodic snapshot for each warehouse business day <!-- ddd-anchor:3-%E5%AE%9A%E6%9C%9F%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%AF%E5%80%89%E5%BA%AB%E3%81%AE%E5%96%B6%E6%A5%AD%E6%97%A5%E3%81%94%E3%81%A8%E3%81%AB%E8%A8%98%E9%8C%B2%E3%81%99%E3%82%8B -->

The grain is one warehouse on one business day. The two measures have separate definitions: shipments counts order lines shipped during the day; unshipped at close counts lines that have not shipped by the close.

| Business day | Warehouse | Lines shipped that day | Unshipped lines at close |
| --- | --- | ---: | ---: |
| 2026-11-18 | W1 | 0 | 1 |
| 2026-11-19 | W1 | 0 | 1 |
| 2026-11-20 | W1 | 1 | 0 |

Include a row for W1 on November 19 to distinguish a day with no shipments from missing data. One line ships in the period. At period end, zero lines remain unshipped. Adding the three end-of-day balances counts the same line repeatedly, so choose the reporting point in time when reading a balance.

## 4. Update the same order-line row in an accumulating snapshot <!-- ddd-anchor:4-%E7%B4%AF%E7%A9%8D%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%E3%81%AF%E5%90%8C%E3%81%98%E6%98%8E%E7%B4%B0%E8%A1%8C%E3%82%92%E6%9B%B4%E6%96%B0%E3%81%99%E3%82%8B -->

The grain is one order line moving through fulfillment. Insert the initial row when the order is received and update that same row at packing and shipping. Use a date-dimension foreign key for each milestone date and, if needed, keep the exact timestamps separately. Represent a milestone not yet reached using an appropriate dimension key or a null timestamp.

| Immediately after update | Order timestamp | Packing timestamp | Shipping timestamp |
| --- | --- | --- | --- |
| Order received | 11/18 09:00 | Not reached | Not reached |
| Packing complete | 11/18 09:00 | 11/18 14:30 | Not reached |
| Shipped | 11/18 09:00 | 11/18 14:30 | 11/20 10:00 |

The table illustrates successive changes to the same row. The final table contains one row for the order line; elapsed time from receipt to shipment is 49 hours. Use individual events or daily snapshots as well when investigating repeated milestones or the state on a past day.

## 5. Choose a table based on the question <!-- ddd-anchor:5-%E5%95%8F%E3%81%84%E3%81%8B%E3%82%89%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%82%92%E9%81%B8%E3%81%B6 -->

| Question | Grain | Table |
| --- | --- | --- |
| When was packing completed? | Order line × milestone event | Transaction |
| How many lines shipped that day, and how many were unshipped at close? | Warehouse × business day | Periodic snapshot |
| How long did it take from order receipt to shipment? | Order line | Accumulating snapshot |

When different fact tables describe the same line, check their grains before joining rows directly. Joining the three event rows to the order-line row repeats the line's elapsed time three times. Aggregate each table separately to the grain required for the analysis before comparing the results.

## 6. Facts without numeric measures <!-- ddd-anchor:6-%E6%95%B0%E5%80%A4%E5%B0%BA%E5%BA%A6%E3%81%AE%E3%81%AA%E3%81%84%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88 -->

A factless fact table records a business relationship or occurrence even without quantities or durations. For example, log an order-line inspection as one row with foreign keys for the line, inspector, and date. Count rows to get the number of inspections. The lack of numeric measures is distinct from the choice of event, period, or full-process grain.

## 7. Official Documentation <!-- ddd-anchor:7-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kimball Group Transaction Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/transaction-fact-table/)
- [Kimball Group Periodic Snapshot Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/periodic-snapshot-fact-table/)
- [Kimball Group Accumulating Snapshot Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/accumulating-snapshot-fact-table/)
- [Kimball Group Factless Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/factless-fact-table/)
- [Kimball Group Additive, Semi-Additive, and Non-Additive Facts](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/additive-semi-additive-non-additive-fact/)

## 8. Implementation example: Shipping process facts in BigQuery <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%AE%E5%87%BA%E8%8D%B7%E5%B7%A5%E7%A8%8B%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88 -->

Build transaction, daily snapshot, progress, and occurrence tables at different grains from shipping milestone events.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Shipping milestone events | landing.shipping_events | Keep the event timestamp and a unique event ID. |
| Event ingestion | BigQuery incremental loading SQL | Append unique events and identify orders whose milestones advanced. |
| Daily warehouse close | Daily close in the same GoogleSQL script | Calculate shipments and outstanding lines for each warehouse and business day. |
| Analyst | SQL views for aggregation and process analysis | Query the table at the grain appropriate for the measure. |
| Transaction fact | warehouse.fact_shipping_event | One row per milestone event, partitioned by event date. |
| Periodic snapshot | warehouse.fact_warehouse_day | Store shipments and outstanding lines for each warehouse and business day. |
| Accumulating snapshot | warehouse.fact_order_line_progress | Update one order line's milestone timestamps with MERGE-style DML. |
| Factless fact table | warehouse.fact_coverage | Store keys for the order lines and milestones that actually occurred. Despite its table name, this is an activity fact, not a coverage table listing eligible order lines and milestones. |

In this example, shipped order-line counts using the same definition can be added across business days. Adding the unshipped line counts across dates does not yield a period-end balance; read the daily snapshot for the reporting point in time.

Place CSVs from the shipping system in Cloud Storage and use a BigQuery load job in the same location to ingest them into `landing.shipping_events`. Run a scheduled query through BigQuery Data Transfer Service under a dedicated service account. The GoogleSQL script reads the selected loaded batch, deduplicates event IDs, updates the transaction, progress, and occurrence tables, then runs the daily close using a warehouse business-day calendar.

Determine business-day boundaries in the warehouse time zone, separately from the scheduled job's start time. Recalculate daily rows for business days affected by late events. Analysts query views at the appropriate grain in BigQuery Studio; operators compare the job history with the business days processed.

- [Load CSV data from Cloud Storage](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery scheduled queries](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)
- [BigQuery JOBS view](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

Sources: [Kimball Group Transaction Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/transaction-fact-table/), [Kimball Group Periodic Snapshot Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/periodic-snapshot-fact-table/), [Kimball Group Accumulating Snapshot Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/accumulating-snapshot-fact-table/), [Kimball Group Factless Fact Tables](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/factless-fact-table/), [Kimball Group Additive, Semi-Additive, and Non-Additive Facts](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/additive-semi-additive-non-additive-fact/), [BigQuery partitioned tables](https://docs.cloud.google.com/bigquery/docs/creating-partitioned-tables), [BigQuery scheduled queries](https://docs.cloud.google.com/bigquery/docs/scheduling-queries), [BigQuery DML](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/dml-syntax)

Google operates the BigQuery and Cloud Storage infrastructure. The customer configures data, GoogleSQL, schedules, service accounts, and permissions. Facts and views are logical data objects, not separate services. Customers do not operate the internal compute nodes directly. This example combines official sources; the load, daily close, and SQL results have not been tested. [BigQuery overview](https://docs.cloud.google.com/bigquery/docs/introduction)
