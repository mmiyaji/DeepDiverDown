# Comparing snowflake and star schemas in a data warehouse <!-- ddd-anchor:dwh-%E3%81%AE%E3%82%B9%E3%83%8E%E3%83%BC%E3%83%95%E3%83%AC%E3%83%BC%E3%82%AF%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E3%81%A8%E3%82%B9%E3%82%BF%E3%83%BC%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E3%81%AE%E6%AF%94%E8%BC%83 -->

## 1. Comparison setup <!-- ddd-anchor:1-%E6%AF%94%E8%BC%83%E3%81%AE%E5%89%8D%E6%8F%90 -->

Both examples use the same orders, products, and categories. A snowflake schema is a modeling pattern that normalizes dimension hierarchies; it does not require the Snowflake data warehouse product. Each fact row represents one order line in both designs.

## 2. Star schema <!-- ddd-anchor:2-%E3%82%B9%E3%82%BF%E3%83%BC%E6%A1%88 -->

Keep the category name in each product dimension row. Sales can be aggregated by category with one join. If category names can change, update all product rows that share that category.

## 3. Snowflake schema <!-- ddd-anchor:3-%E3%82%B9%E3%83%8E%E3%83%BC%E3%83%95%E3%83%AC%E3%83%BC%E3%82%AF%E6%A1%88 -->

The product row stores a category key, and category names are managed in a separate table. Each product belongs to one category in this example. Category names can be updated in one place, but aggregating category sales adds a join from products to categories.

## 4. Choosing a design and retaining history <!-- ddd-anchor:4-%E5%88%A4%E6%96%AD%E3%81%A8%E5%B1%A5%E6%AD%B4 -->

Compare usability, how changes are applied, and execution results under equivalent conditions. Estimated plan costs alone do not establish which design runs faster. How category changes affect historical reports depends on the history design; normalization alone does not retain the category at the time of sale.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Compare the join paths for sales by category** — In the star schema, category attributes are in the product dimension. → The normalized hierarchy adds a join on the category key. → Compare consistency and operating effort using results with the same grain and filters.
- **Category name changes and history** — In the star schema, update the name in every product row in that category. → With a separate category dimension, update the name in the category table. → Define a history policy in either design if historical names must be retained.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Snowflaked Dimensions](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/snowflake-dimension/)
- [Power BI star schema guidance](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema)

## 5. Implementation example: Comparing product hierarchies in PostgreSQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-postgresql-%E3%81%AE%E5%95%86%E5%93%81%E9%9A%8E%E5%B1%A4%E6%AF%94%E8%BC%83 -->

Using the same order lines, create a flat product dimension in one schema and a product dimension with categories in a separate table in another schema. Compare them by asking the same question.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Product and category | star.dim_product | Keep the product key, category name, and category attributes in the same row. |
| Order-line fact (star schema) | star.fact_order_line | Use a fixed order-line grain and reference the product key. |
| Sales by category (star schema) | star.sales_by_category view | Join the fact table to products to aggregate sales. |
| Category | hierarchy.dim_category | Contains the category key and descriptive attributes. |
| Product with category key | hierarchy.dim_product | References the category key as a foreign key. |
| Order-line fact (normalized hierarchy) | hierarchy.fact_order_line | Uses the same order-line grain as the star schema. |
| Sales by category (normalized hierarchy) | hierarchy.sales_by_category view | Join products to the category table and aggregate. |
| Comparing history and joins | SQL results and execution plans for both designs | Aggregate sales over the same period, then compare results and join paths. |
| Storage and SQL execution | Amazon RDS for PostgreSQL、Amazon EC2 | Keep tables and views in RDS and connect from `psql` on EC2. |

Compare amounts and query plans with `EXPLAIN` using the same data and conditions. Whether a category reassignment affects historical sales depends on how history is stored and the policy for effective times.

This comparison places a private Amazon RDS for PostgreSQL instance and an Amazon EC2 test host in a VPC in the same AWS account. Create `star` and `hierarchy` in the same RDS database and load identical inputs from `psql` on EC2. Update table statistics for both designs and compare results and plans using the same filters and aggregation conditions. EXPLAIN reports estimated costs and row counts. To get actual timings and row counts, use EXPLAIN ANALYZE, which executes the query. Permit only the PostgreSQL port from the client’s security group and use TLS to connect.

- [Connect to RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ConnectToPostgreSQLInstance.html)
- [Connect to RDS from EC2 in the same VPC](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/tutorial-connect-ec2-instance-to-rds-database.html)

Sources: [Snowflaked Dimensions](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/snowflake-dimension/), [Power BI star schema guidance](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema), [PostgreSQL CREATE TABLE](https://www.postgresql.org/docs/current/sql-createtable.html), [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/sql-explain.html)

AWS operates the EC2 and RDS infrastructure. The customer manages the EC2 guest OS and psql as well as the RDS database, tables, and permissions. The customer can compare designs using SQL and EXPLAIN but does not directly manage the underlying RDS host. The test inputs and SQL have not been run together. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
