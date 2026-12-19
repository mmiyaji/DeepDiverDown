# Kimball bus architecture and fact constellations <!-- ddd-anchor:kimball-%E3%83%90%E3%82%B9%E3%81%A8%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%82%B3%E3%83%B3%E3%82%B9%E3%83%86%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

## 1. Business process grains <!-- ddd-anchor:1-%E6%A5%AD%E5%8B%99%E3%83%97%E3%83%AD%E3%82%BB%E3%82%B9%E3%81%AE%E7%B2%92%E5%BA%A6 -->

The orders fact has one row per order line; the returns fact has one row per return line. Both use the same product classification, but the date dimension plays different roles: order date and return receipt date.

## 2. Bus matrix <!-- ddd-anchor:2-%E3%83%90%E3%82%B9%E3%83%9E%E3%83%88%E3%83%AA%E3%82%AF%E3%82%B9 -->

Put business processes in rows and dimensions in columns to show where dimensions are used and shared. Align keys and hierarchy values in conformed dimensions so teams group their data using consistent definitions.

## 3. Drilling across <!-- ddd-anchor:3-%E3%83%89%E3%83%AA%E3%83%AB%E3%82%A2%E3%82%AF%E3%83%AD%E3%82%B9 -->

Do not join fact details directly. Aggregate each fact independently to one row per date, category, and currency using conformed definitions. Keep the union of keys seen on either side. For a key present on only one side, show that amount and mark the other as missing. Whether to turn a missing value into zero depends on the metric definition and whether the data has arrived.

## 4. Analysis caveats <!-- ddd-anchor:4-%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Sales in a month and returns received in that month can refer to orders placed in different months. A return rate by order-month cohort requires a separate design that links each return to its original order line and order date. Define the denominator and observation window as well.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Identify the dimensions shared by the facts** — Identify the dimensions used to group orders. → Check which date role and shared product dimension the returns process uses.
- **Display daily sales and returns received that day side by side** — Calculate daily sales from order lines. → Separately calculate the value of returns received that day from return lines. → Align results on the common grouping keys. This differs from the return rate for the original order month.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kimball Group: Conformed Dimensions, Drilling Across, and Bus Matrix](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)

## 5. Implementation example: Drilling across orders and returns in BigQuery <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%AE%E5%8F%97%E6%B3%A8%E8%BF%94%E5%93%81%E6%A8%AA%E6%96%AD%E9%9B%86%E8%A8%88 -->

This BigQuery example uses separate fact tables for orders and returns, both referencing date and product dimensions.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Conformed date dimension | common.dim_calendar | Use the same date table under different aliases for order date and return receipt date. |
| Conformed product dimension | common.dim_product | Share product keys and category definitions across orders and returns. |
| Order-line fact | sales.fact_order_line | Store sales amounts for each order line. |
| Return-line fact | returns.fact_return_line | Store refund amounts for each return line. |
| Sales and returns by date, category, and currency | Separate daily aggregate SQL views | Use separate views to aggregate sales and returns by date, category, and currency. |
| Display sales and returns side by side | Orders and returns comparison view | Align daily results while retaining keys from either side. Do not automatically treat a missing value on one side as zero. |

If defining primary and foreign keys in BigQuery, verify integrity in load jobs or reconciliation queries. Aggregate orders and returns separately before combining them in the comparison view to avoid a many-to-many join between detail rows.

Sources: [Kimball Group: Conformed Dimensions, Drilling Across, and Bus Matrix](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/), [BigQuery logical views](https://docs.cloud.google.com/bigquery/docs/views-intro), [BigQuery primary and foreign keys](https://docs.cloud.google.com/bigquery/docs/primary-foreign-keys)


## 6. Implementation example: Drilling across orders and returns in Amazon Redshift <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-redshift-%E3%81%AE%E5%8F%97%E6%B3%A8%E8%BF%94%E5%93%81%E6%A8%AA%E6%96%AD%E9%9B%86%E8%A8%88 -->

Periodically load orders, returns, and product master data from S3 into Amazon Redshift. Compare the separately aggregated facts using conformed dimensions.

| Function | Component |
| --- | --- |
| Inputs and execution | S3 landing area, EventBridge rule, Redshift Data API, and load SQL. Acceptance of the Data API request does not establish that COPY completed. Check statement status and proceed after the load and its validation succeed. |
| Conformed dimensions and facts | Redshift date and product dimensions, order lines, and return lines. |
| Drilling across | A view compares two Redshift daily aggregates on common keys for date, category, and currency. |

Grant the loader access to the relevant S3 prefix and the necessary write privileges. Give the analytics database role read access to the published comparison view. Redshift primary and foreign keys are informational, so check for duplicate keys and missing references during loading. Aggregate each fact separately and distinguish order date from return receipt date.

Official documentation

- [Kimball Group: Bus matrix and drilling across](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- [Load Redshift from S3](https://docs.aws.amazon.com/redshift/latest/dg/t_Loading-data-from-S3.html)
- [Call the Redshift Data API from EventBridge](https://docs.aws.amazon.com/redshift/latest/mgmt/data-api-calling-event-bridge.html)
- [Redshift CREATE VIEW](https://docs.aws.amazon.com/redshift/latest/dg/r_CREATE_VIEW.html)
- [Redshift table constraints](https://docs.aws.amazon.com/redshift/latest/dg/t_Defining_constraints.html)

The BigQuery example combines Cloud Storage inputs, load jobs, scheduled SQL, and a service account. Google operates the infrastructure; the customer configures data, scheduling, SQL, and permissions. The Redshift example uses S3 inputs and EventBridge with the Data API to execute SQL on a provisioned cluster. The customer manages IAM, scheduling, data, and database privileges. Facts and views are logical data objects, not services. Both examples combine official documentation; SQL execution and permissions have not been tested. [BigQuery schedules](https://docs.cloud.google.com/bigquery/docs/scheduling-queries), [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
