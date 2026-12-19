# Slowly changing dimensions in a data warehouse: Type 1 and Type 2 <!-- ddd-anchor:dwh-%E3%81%AE-slowly-changing-dimensionstype-1-%E3%81%A8-type-2 -->

## 1. Example scenario <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90 -->

Customer C42 moved from the East region to the West region on January 20. Sales staff need the current region, while historical sales by region may need the region at the time of each order. The dates and times are illustrative.

## 2. Type 1 overwrites <!-- ddd-anchor:2-type-1-%E3%81%AE%E4%B8%8A%E6%9B%B8%E3%81%8D -->

Update the existing dimension row for the same business key. Use this approach for changes or corrections that do not require history. Reaggregating existing facts by current region classifies even orders before the move under the customer’s current region.

## 3. Type 2 keeps history <!-- ddd-anchor:3-type-2-%E3%81%AE%E5%B1%A5%E6%AD%B4 -->

Set the old row’s end time and insert a new row with a new surrogate key. This example uses validity intervals that include the start and exclude the end. Resolve the correct surrogate key using the event time and store it on the fact to retain the region at that time. Watch for overlapping intervals and gaps.

## 4. Late-arriving facts <!-- ddd-anchor:4-%E9%81%85%E5%BB%B6%E3%81%97%E3%81%9F%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88 -->

If an order placed on January 17 arrives after the move, look up the old key using the business event time. If the change to dimension history itself arrives late, decide whether to correct the facts for that period and check the impact on existing reports.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Compare Type 1 and Type 2 on the move date** — Customer C42 moves from East to West. → Type 1 overwrites the region, so previous sales also appear under West, the current region. → Type 2 closes the prior row and assigns a new surrogate key to the West region.
- **Link a late-arriving order to the correct historical row** — An order placed on January 17 arrives after the move. → Use the event time to find the prior row’s surrogate key. → Count the late-arriving order under East, the customer’s region at the time of the order.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kimball Group slowly changing dimension techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- [Power BI SCD guidance](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema)

## 5. Implementation example: Customer attribute history in PostgreSQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-postgresql-%E3%81%AE%E9%A1%A7%E5%AE%A2%E5%B1%9E%E6%80%A7%E5%B1%A5%E6%AD%B4 -->

Keep current and historical customer attributes in separate tables. Link late-arriving orders to the customer attributes in effect when the orders were placed.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Customer C42 moves | landing.customer_changes | Receive the customer business key, new region, and time of change. |
| Transformation that applies history | Customer history update transaction | Close the prior version and insert the new version in the same update transaction. |
| Current Type 1 row | dim_customer_current | Use the customer business key as the primary key and overwrite only the current region. |
| Type 2 validity intervals | dim_customer_history | Store a surrogate key for each version and a half-open validity interval. |
| Late-arriving order line | landing.order_line_updates | Keep the order event timestamp and the customer business key for the order line. |
| Order-line fact | fact_order_line | Match the order event time against the validity intervals and store the matching customer surrogate key as a foreign key. |
| Sales by region | Regional sales SQL view | Provide separate views for the current region and the region at the time of the order. |
| Loader scheduling and execution | Amazon EventBridge Scheduler、Amazon ECS on AWS Fargate、Amazon ECR | A scheduled task uses an image from ECR to call the loader in RDS. |

Use intervals that include the start and exclude the end consistently. If a late-arriving dimension change revises history, recheck the dimension keys on facts that fall within the affected interval.

Keep the input tables, customer tables, order-line fact table, and aggregate views in Amazon RDS for PostgreSQL 16. Amazon EventBridge Scheduler starts Amazon ECS tasks on Fargate periodically. Each task uses TLS to connect to RDS in the same VPC and run the loader. The task uses a dedicated database role with permission to update history and apply order lines.

Assign a unique ingestion ID to each customer change event and serialize updates per customer. Close the old Type 2 row and insert the new row in the same transaction. This example uses `btree_gist` and a range type with an exclusion constraint to prevent overlapping validity intervals for the same customer key. The constraint does not prevent gaps. Match late-arriving order lines using the order event time, not ingestion time, and use the same time basis for order events and validity intervals. If there is no matching row, retain the line for review and reprocessing.

- [Connect to RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ConnectToPostgreSQLInstance.html)
- [Run ECS tasks with EventBridge Scheduler](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/tasks-scheduled-eventbridge-scheduler.html)
- [ECS Fargate task definitions and pulling images from ECR](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html)
- [PostgreSQL 16 range types and exclusion constraints](https://www.postgresql.org/docs/16/rangetypes.html)
- [Extensions for RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-extensions.html)

Sources: [Kimball Group slowly changing dimension techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/), [Power BI SCD guidance](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema), [PostgreSQL CREATE TABLE](https://www.postgresql.org/docs/current/sql-createtable.html)

Scheduler calls ECS RunTask. The loader on Fargate connects to RDS using database credentials supplied through Secrets Manager. The example does not specify how upstream data is loaded into the input tables. AWS operates the service infrastructure; the customer configures tasks, SQL, data, credentials, and permissions. Customers do not operate the Fargate or RDS hosts directly. This example combines official documentation. The SQL, versions, and authentication have not been tested together. [Secrets Manager and ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html), [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
