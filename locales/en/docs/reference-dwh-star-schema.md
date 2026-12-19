# Data warehouse star schemas and fact table grain <!-- ddd-anchor:dwh-%E3%81%AE%E3%82%B9%E3%82%BF%E3%83%BC%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E3%81%A8%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%81%AE%E7%B2%92%E5%BA%A6 -->

## 1. Declare the grain <!-- ddd-anchor:1-%E7%B2%92%E5%BA%A6%E3%82%92%E5%AE%A3%E8%A8%80%E3%81%99%E3%82%8B -->

Each row in fact_order_line represents one line on one order. Order headers, order lines, and payments have different grains. The example stores each line’s net amount in yen. Instead of repeating the order-header amount on every line, sum the consistently defined net line amounts to calculate the order’s net sales. Define the treatment of discounts, tax, and returns separately.

## 2. Facts and dimensions <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%81%A8%E3%83%87%E3%82%A3%E3%83%A1%E3%83%B3%E3%82%B7%E3%83%A7%E3%83%B3 -->

The fact table holds measures such as amounts and quantities, along with date, customer, and product keys. Dimensions supply labels and classifications, and their keys let an order line look up one corresponding row. If order lines need historical product names, review the slowly changing dimension design.

## 3. When measures can be aggregated <!-- ddd-anchor:3-%E9%9B%86%E8%A8%88%E3%81%AE%E6%9D%A1%E4%BB%B6 -->

Line amounts can be added when they use the same monetary definition and currency. Order count is not line count: count distinct order IDs or use a separate fact table at a grain that fits the question. Recalculate ratios from the aggregated numerator and denominator.

## 4. How a join can overcount <!-- ddd-anchor:4-%E7%B5%90%E5%90%88%E3%81%A7%E5%B4%A9%E3%82%8C%E3%82%8B%E4%BE%8B -->

Joining a product directly to multiple promotion tags duplicates each line once per tag. Possible remedies are to define an allocation rule, filter by a set of tagged products, or aggregate at a different grain.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Calculate sales and line count for one order** — Add two lines to order 42, one for JPY 1,200 and the other for JPY 600. → Filter by date, customer, and product attributes using conditions that include both lines. → Net sales are JPY 1,800, with two lines and one distinct order ID.
- **Find double counting from a tag join** — Find a product with two promotion tags. → Joining its JPY 1,200 line to two tag rows counts the same line twice. → Filter order lines by the set of products with selected tags and aggregate at the original grain.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kimball Group dimensional modeling techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- [Fact Tables and Dimension Tables](https://www.kimballgroup.com/2003/01/fact-tables-and-dimension-tables/)
- [Power BI star schema guidance](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema)

## 5. Implementation example: BigQuery order-line star schema <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%AE%E5%8F%97%E6%B3%A8%E6%98%8E%E7%B4%B0%E3%82%B9%E3%82%BF%E3%83%BC%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E -->

This example partitions order lines by date and filters the fact table by promotion tags assigned to products.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Order events and master data inputs | Landing tables for orders and master data | Keep the order ID and line ID in `landing.order_events`, and keep master data in separate input tables. |
| Order-line fact | sales.fact_order_line | Partition by order date and load one row per unique combination of order ID and line ID. |
| Date dimension | sales.dim_date | Look up calendar attributes by date key. |
| Customer dimension | sales.dim_customer | Look up customer attributes by customer key. |
| Product dimension | sales.dim_product | Look up product and category attributes by product key. |
| Product-to-promotion-tag relationship | sales.bridge_product_promo_tag | Maintain product-to-tag mappings and filter the set of products included in aggregations. |
| BI and aggregate results | sales.monthly_sales SQL view | Aggregate sales for a consistent period and currency. |

Use the tag condition in an existence check such as `EXISTS` so multiple matching tags do not multiply order lines. Standardize units and currencies for sales and validate key uniqueness during loading.

This example places the Cloud Storage bucket and BigQuery dataset in the same Google Cloud project and location, and runs query jobs in the dataset’s location. Use BigQuery load jobs to ingest CSVs for orders, products, and customers into input tables. A GoogleSQL query job reads the loaded batch and updates the dimensions, promotion-tag bridge, and fact table in `sales`. BigQuery Data Transfer Service schedules the update using a dedicated service account with permission to run jobs, read inputs, and write outputs. The schedule alone does not confirm that the input batch is ready; verify load completion before updating.

BigQuery does not enforce primary-key and foreign-key declarations. Validate order-line keys during transformation, checking for duplicates and unmatched dimension references. Analysts query `sales.monthly_sales` in BigQuery Studio; operators use the job history to confirm that loading and transformation finished.

- [Load CSV data from Cloud Storage](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery scheduled queries](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)
- [BigQuery primary and foreign keys](https://docs.cloud.google.com/bigquery/docs/primary-foreign-keys)
- [BigQuery JOBS view](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

Sources: [Kimball Group dimensional modeling techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/), [Fact Tables and Dimension Tables](https://www.kimballgroup.com/2003/01/fact-tables-and-dimension-tables/), [Power BI star schema guidance](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema), [BigQuery partitioned tables](https://docs.cloud.google.com/bigquery/docs/creating-partitioned-tables), [BigQuery logical views](https://docs.cloud.google.com/bigquery/docs/views-intro)

Google operates the BigQuery and Cloud Storage infrastructure. The customer configures data, SQL, schedules, service accounts, and IAM. Customers do not manage query jobs’ internal compute nodes directly. Fact tables, dimensions, and views are logical data objects in BigQuery, not separate services. This example combines official sources; the load, update, and validation SQL and their results have not been tested. [BigQuery overview](https://docs.cloud.google.com/bigquery/docs/introduction)
