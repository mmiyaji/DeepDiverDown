# Data warehouse aggregate tables and semantic layers <!-- ddd-anchor:dwh-%E3%81%AE%E9%9B%86%E7%B4%84%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%A8%E3%82%BB%E3%83%9E%E3%83%B3%E3%83%86%E3%82%A3%E3%83%83%E3%82%AF%E3%83%AC%E3%82%A4%E3%83%A4%E3%83%BC -->

## 1. Detail and aggregate grains <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%AE%E6%98%8E%E7%B4%B0%E3%81%A8%E9%9B%86%E7%B4%84 -->

Each detail row represents one order line. Daily aggregates have one row per order date, category, and currency, for dashboards that repeatedly query the same detail. Keep the detail so calculations outside the aggregate's scope remain possible.

## 2. Metric definitions and query paths <!-- ddd-anchor:2-%E6%8C%87%E6%A8%99%E3%81%AE%E5%AE%9A%E7%BE%A9%E3%81%A8%E7%B5%8C%E8%B7%AF -->

Sales are additive when the definition and currency match. For average unit price, divide total sales by total quantity instead of summing or averaging partial averages. In this example, unit price is undefined when total quantity is zero. Do not sum distinct buyer counts by category; deduplicate customers across the relevant detail rows. The diagram explicitly chooses the aggregate or detail path for each metric and set of filters. It does not demonstrate automatic rewriting of arbitrary queries by dbt or BigQuery.

## 3. Freshness and recalculation <!-- ddd-anchor:3-%E9%AE%AE%E5%BA%A6%E3%81%A8%E5%86%8D%E9%9B%86%E8%A8%88 -->

Distinguish current-day and historical data. Define the late-arrival window and how to regenerate affected date, category, and currency aggregates. If a correction changes the date, category, or currency, recalculate both the old and new keys. Display the last refresh time in the sales report and reconcile results against the detail.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Choose a path for daily sales and buyer counts** — Return sales by day and category from the aggregate table. → For buyers across all categories, count distinct customers from the detail.
- **Reaggregate the affected day after a late order** — An order line arrives after the order date. → Regenerate the affected date, category, and currency aggregates. → Publish recalculated sales and the refresh time.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kimball Group aggregate facts and additivity](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- [dbt Semantic Layer architecture](https://docs.getdbt.com/docs/use-dbt-semantic-layer/sl-architecture)

## 4. Implementation example: Daily aggregation and recalculation in BigQuery <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%AE%E6%97%A5%E6%AC%A1%E9%9B%86%E7%B4%84%E3%81%A8%E5%86%8D%E8%A8%88%E7%AE%97 -->

Use date-partitioned detail and aggregate tables in BigQuery and recalculate only affected dates with scheduled SQL.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Late order events | Affected-date records | Record which dates to recalculate based on late-arriving lines. |
| Order-line fact | sales.fact_order_line | Detail table partitioned by order date. |
| Incremental aggregation and regeneration | BigQuery scheduled SQL | Reaggregate facts for affected dates and replace only the aggregate rows for those dates. |
| Aggregate by date, category, and currency | sales.daily_category_currency | Store quantities and amounts at the order-date, category, and currency grain. |
| Metric definitions and query routing | SQL views for aggregate and detail paths | Choose the source according to whether the metric can be rolled up; count distinct buyers from the detail. |
| BI and daily reports | Daily sales and buyer report | Review the defined metrics and the underlying data's as-of time. |

Use the date, category, and currency aggregate table for additive measures. Calculate distinct buyers from detail instead of summing partial counts by category. Treat the schedule time and the order dates being processed separately.

Load order-event correction CSVs from Cloud Storage into `landing.order_corrections` with BigQuery load jobs. Place the bucket and dataset in the same location. The GoogleSQL detail correction job updates `sales.fact_order_line` and records both the old and new order dates in one transaction. A later scheduled query in BigQuery Data Transfer Service rereads detail for the committed affected dates.

The aggregate job replaces rows for the affected dates and records the affected order dates, detail data's as-of time, and job completion time in refresh history. Give the detail correction and aggregate jobs the table permissions each needs. Analysts query published views in BigQuery Studio, and operators reconcile job history with refresh history.

- [Load CSV data from Cloud Storage](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery scheduled queries](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)
- [BigQuery multi-statement transactions](https://docs.cloud.google.com/bigquery/docs/transactions)
- [BigQuery JOBS view](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

Sources: [Kimball Group aggregate facts and additivity](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/), [dbt Semantic Layer architecture](https://docs.getdbt.com/docs/use-dbt-semantic-layer/sl-architecture), [BigQuery partitioned tables](https://docs.cloud.google.com/bigquery/docs/creating-partitioned-tables), [BigQuery scheduled queries](https://docs.cloud.google.com/bigquery/docs/scheduling-queries), [BigQuery logical views](https://docs.cloud.google.com/bigquery/docs/views-intro)

This example combines official features. The SQL, job ordering, permissions, deduplication, and recovery have not been tested in a real deployment. Google operates the BigQuery and Cloud Storage infrastructure. The customer configures data, SQL, schedules, service accounts, and IAM. The diagram does not depict customers operating internal execution servers. Schedules alone do not guarantee job completion order. Design upstream-success checks and retry policies separately, and verify that the bucket and dataset have compatible locations.
