# Wide-table grain and BigQuery nesting <!-- ddd-anchor:%E3%83%AF%E3%82%A4%E3%83%89%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%AE%E7%B2%92%E5%BA%A6%E3%81%A8-bigquery-%E3%81%AE%E3%83%8D%E3%82%B9%E3%83%88 -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

Order O-101 has a header total of JPY 1,200 and two lines for JPY 700 and JPY 500. The examples present the same analytical data in a flattened table and in a table with BigQuery nested and repeated fields.

Source: [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested)

## 2. What one row means and which fields repeat <!-- ddd-anchor:2-1%E8%A1%8C%E3%81%AE%E6%84%8F%E5%91%B3%E3%81%A8%E8%A4%87%E8%A3%BD%E3%81%95%E3%82%8C%E3%82%8B%E9%A0%85%E7%9B%AE -->

A flat wide table uses the order ID and line-item ID together as its grain, repeating customer region and the order total on each line. A nested table instead has one row per order ID and stores line items in an `ARRAY<STRUCT>`. Reading orders with their line items or counting the lines can require fewer joins or reaggregations in the nested design. The right structure depends on the workload and data volume.

Sources: [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested), [BigQuery: Work with arrays](https://docs.cloud.google.com/bigquery/docs/arrays)

## 3. Fanout and double counting <!-- ddd-anchor:3-%E3%83%95%E3%82%A1%E3%83%B3%E3%82%A2%E3%82%A6%E3%83%88%E3%81%A8%E4%BA%8C%E9%87%8D%E8%A8%88%E4%B8%8A -->

Summing the order total across the two lines of the same order produces JPY 2,400. To sum order totals, first use one row per order ID. Other orders can have the same total, so `SUM(DISTINCT ...)` on the amount does not deduplicate orders. Even in the nested table, after `UNNEST` expands the lines to two rows, the parent total appears on both rows. Aggregate order totals before expansion and line amounts at line grain.

Sources: [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested), [BigQuery: Work with arrays](https://docs.cloud.google.com/bigquery/docs/arrays)

## 4. Late changes and update grain <!-- ddd-anchor:4-%E5%BE%8C%E7%9D%80%E5%A4%89%E6%9B%B4%E3%81%A8%E6%9B%B4%E6%96%B0%E3%81%AE%E5%8D%98%E4%BD%8D -->

In this example, a late correction changes the second line to JPY 450 and the order total to JPY 1,150. In the flat table, find the line by its line key and update the repeated total on every row of the order. In the nested table, find the order row by order ID and rebuild its array from the latest lines. When updating with `MERGE`, deduplicate the source rows for the update grain and use change time or source sequence to determine which is newest.

Source: [BigQuery: Data manipulation language](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/dml-syntax)

## 5. Implementation example: Order and line rows in BigQuery <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%A7%E3%81%AE%E6%B3%A8%E6%96%87%E8%A1%8C%E3%81%A8%E6%98%8E%E7%B4%B0%E8%A1%8C -->

Build two analytical tables from synthetic order data and apply the same late line correction from one ingestion batch.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Order headers and lines | landing.orders and landing.order_items | Keep headers and lines in separate tables at their respective grains. |
| Order table generation | BigQuery SQL to rebuild affected orders | Build rows for both layouts from the latest headers and lines for affected orders. |
| Order-line-grain wide table | reporting.order_lines_wide | One row per line, repeating the order total and allowing lines to be filtered by order attributes. |
| Order-grain nested table | reporting.orders_nested | Group order lines in ARRAY<STRUCT>, with one row per order ID. |
| Order and order-line aggregation | BigQuery SQL views at order and order-line grain | The order view reads order rows; the line view expands the lines using UNNEST. |

Inspect common flat-table analyses and nested-table order analysis with separate queries. For `MERGE` or scoped replacement, make source rows unique at each update grain.

Use BigQuery load jobs in the same location as Cloud Storage to load header, line, and correction CSVs into separate input tables. Do not load arrays from CSV. A BigQuery GoogleSQL job gathers all lines for each affected order and builds `ARRAY<STRUCT>`. Scheduled queries run under a dedicated service account and process batches that have finished loading.

To publish updates to both existing tables atomically, group the DML that changes both tables in one multi-statement transaction. This does not cover DDL that creates or replaces permanent tables, nor does it guarantee that separately issued analytical queries see the same generation. Analysts query the order and line views in BigQuery Studio, and operators reconcile job history with the processed batches.

- [Load CSV data from Cloud Storage](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery scheduled queries](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)
- [BigQuery multi-statement transactions](https://docs.cloud.google.com/bigquery/docs/transactions)
- [BigQuery JOBS view](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

Sources: [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested), [BigQuery: Work with arrays](https://docs.cloud.google.com/bigquery/docs/arrays), [BigQuery: Data manipulation language](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/dml-syntax), [BigQuery logical views](https://docs.cloud.google.com/bigquery/docs/views-intro)

This example combines official features. The SQL, job ordering, permissions, deduplication, and recovery have not been tested in a real deployment. Google operates the BigQuery and Cloud Storage infrastructure. The customer configures data, SQL, schedules, service accounts, and IAM. The diagram does not depict customers operating internal execution servers. Schedules alone do not guarantee job completion order. Design upstream-success checks and retry policies separately, and verify that the bucket and dataset have compatible locations.
