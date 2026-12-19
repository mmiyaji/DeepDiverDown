# Inmon CIF: Integrated EDW and dependent data marts <!-- ddd-anchor:inmon-cif-%E3%81%AE%E7%B5%B1%E5%90%88-edw-%E3%81%A8%E4%BE%9D%E5%AD%98%E5%9E%8B%E3%83%87%E3%83%BC%E3%82%BF%E3%83%9E%E3%83%BC%E3%83%88 -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

This model covers the integrated enterprise data warehouse (EDW) at the center of Bill Inmon’s Corporate Information Factory (CIF), and the data marts it supplies. It uses fictional order, customer, and refund systems. The diagram omits other CIF components such as the ODS.

Sources: [Bill Inmon: Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf), [Bill Inmon: A Tale of Two Architectures](https://williaminmon.substack.com/p/a-tale-of-two-architectures-kimball)

## 2. Integrate operational source data <!-- ddd-anchor:2-%E6%A5%AD%E5%8B%99%E3%82%B7%E3%82%B9%E3%83%86%E3%83%A0%E3%81%8B%E3%82%89%E7%B5%B1%E5%90%88%E3%81%99%E3%82%8B -->

Integration ETL maps each operational system’s data to enterprise definitions. For example, match e-commerce customer number C-15 in the customer master and associate the order with enterprise customer key E-42. Resolve key mappings and business meanings during integration.

Sources: [Bill Inmon: Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf), [Bill Inmon: A Tale of Two Architectures](https://williaminmon.substack.com/p/a-tale-of-two-architectures-kimball)

## 3. Normalized integrated EDW <!-- ddd-anchor:3-%E6%AD%A3%E8%A6%8F%E5%8C%96%E3%81%95%E3%82%8C%E3%81%9F%E7%B5%B1%E5%90%88-edw -->

The CIF EDW stores detailed, integrated data with history. This example uses third normal form (3NF). Customer attributes, order-level fields, and line-level fields live in separate tables linked by keys. 3NF does not preserve history automatically. This example explicitly keeps historical values or a captured value that can reproduce customer attributes at the time of sale. A refund transaction has its own identifier and is recorded with a reference to the original order line.

Sources: [Bill Inmon: Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf), [Bill Inmon: A Tale of Two Architectures](https://williaminmon.substack.com/p/a-tale-of-two-architectures-kimball)

## 4. Dependent data marts <!-- ddd-anchor:4-%E4%BE%9D%E5%AD%98%E5%9E%8B%E3%83%87%E3%83%BC%E3%82%BF%E3%83%9E%E3%83%BC%E3%83%88 -->

Build the marts from integrated EDW data. The sales mart has one row per order line and reports the region at the time of sale and the amount at order time. The finance mart reports order and refund amounts by date and currency. Group order amounts by order date and refunds by refund transaction date; a late refund updates its transaction date in the finance mart.

Sources: [Bill Inmon: Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf), [Bill Inmon: A Tale of Two Architectures](https://williaminmon.substack.com/p/a-tale-of-two-architectures-kimball)

## 5. Comparison with Kimball <!-- ddd-anchor:5-kimball-%E3%81%A8%E3%81%AE%E6%AF%94%E8%BC%83 -->

CIF puts enterprise integration in a normalized EDW. The Kimball bus architecture delivers business-process fact tables incrementally and enables cross-process analysis with conformed dimensions shared by multiple facts. Both integrate through shared definitions, but they differ in the structure that performs the integration and the path to published data.

Sources: [Bill Inmon: A Tale of Two Architectures](https://williaminmon.substack.com/p/a-tale-of-two-architectures-kimball), [Kimball Group: Enterprise Data Warehouse Bus Architecture](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/kimball-data-warehouse-bus-architecture/)

## 6. Implementation example: Integrated EDW and publishing schemas in PostgreSQL <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-postgresql-%E3%81%AE%E7%B5%B1%E5%90%88-edw-%E3%81%A8%E5%85%AC%E9%96%8B%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E -->

This PostgreSQL example uses schemas for incoming data, the integrated EDW, and published marts, then integrates and publishes data in stages.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Order system, customer master, and refund system | Three source tables in the landing schema | Receive order, customer, and refund exports in separate tables with their original keys. |
| Source integration ETL | Integration ETL SQL | Look up customer keys in the mapping table, then load orders, order lines, and refunds into the EDW. |
| Integrated EDW (3NF) | Normalized tables in the edw schema | Define primary and foreign keys on customers, orders, order lines, and refunds. |
| Mart build process | SQL refresh process for the marts | Read the integrated EDW and rebuild each mart at its required grain. |
| Sales mart | sales.order_line materialized view | Provide the region and order amount at order-line grain. |
| Finance mart | finance.daily_amount materialized view | Provide order and refund amounts by date and currency. |
| Start integration and mart refreshes | Amazon EventBridge Scheduler、Amazon ECS on AWS Fargate、Amazon ECR | A scheduled task uses an image from ECR and connects to RDS. |

Calculate both published marts from data committed to the EDW. Refreshing materialized views recomputes them, so decide when to publish a refund that arrives the following day.

Create `landing`, `edw`, `sales`, and `finance` schemas in one Amazon RDS for PostgreSQL 16 database. Amazon EventBridge Scheduler starts an ECS task on Fargate. It processes batches already in the input tables, commits the EDW integration, and then refreshes the sales and finance marts. Separate scheduler invocation permissions from RDS connection and database update permissions.

Recompute the published views with PostgreSQL `REFRESH MATERIALIZED VIEW`. Using `CONCURRENTLY` to allow concurrent reads requires a populated materialized view and a unique index that uses only column names and covers all rows, rather than an expression or partial index. Only one refresh can run on a given materialized view at a time. Refreshing the marts separately after the EDW commit does not guarantee they publish together. Use input batch IDs to decide whether to retry and record the status of the EDW and mart updates.

- [Connect to RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ConnectToPostgreSQLInstance.html)
- [Run ECS tasks with EventBridge Scheduler](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/tasks-scheduled-eventbridge-scheduler.html)
- [ECS Fargate task definitions and pulling images from ECR](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html)
- [PostgreSQL 16 REFRESH MATERIALIZED VIEW](https://www.postgresql.org/docs/16/sql-refreshmaterializedview.html)

Sources: [Bill Inmon: Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf), [Bill Inmon: A Tale of Two Architectures](https://williaminmon.substack.com/p/a-tale-of-two-architectures-kimball), [Kimball Group: Enterprise Data Warehouse Bus Architecture](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/kimball-data-warehouse-bus-architecture/), [PostgreSQL CREATE TABLE](https://www.postgresql.org/docs/current/sql-createtable.html), [PostgreSQL CREATE MATERIALIZED VIEW](https://www.postgresql.org/docs/current/sql-creatematerializedview.html)

Scheduler calls ECS RunTask. The customer-managed loader on Fargate uses database credentials from Secrets Manager to connect to RDS. The example does not specify how input data is delivered. AWS operates the service infrastructure; the customer configures jobs, SQL, data, and access. Customers do not operate Fargate or RDS hosts directly. This example combines official documentation; the SQL and authentication setup have not been tested. [ECS Secrets Manager](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html), [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
