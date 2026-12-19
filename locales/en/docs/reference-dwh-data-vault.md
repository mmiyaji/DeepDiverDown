# Data Vault history and mart design <!-- ddd-anchor:data-vault-%E3%81%AE%E5%B1%A5%E6%AD%B4%E7%AE%A1%E7%90%86%E3%81%A8%E3%83%9E%E3%83%BC%E3%83%88%E8%A8%AD%E8%A8%88 -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

This example uses order and customer data to illustrate the roles of the Raw Vault, Business Vault, and Information Mart in Data Vault 2.0. The conceptual example does not depend on a physical implementation or product.

Sources: [Data Vault 2.0 Introduction](https://datavaultalliance.com/engineering/data-vault-2-0-an-introduction/), [Data Vault Alliance: Centralized Architecture vs Decentralized Architecture](https://datavaultalliance.com/strategy-operating/centralized-vs-decentralized-architecture/)

## 2. Staging and ingestion metadata <!-- ddd-anchor:2-%E3%82%B9%E3%83%86%E3%83%BC%E3%82%B8%E3%83%B3%E3%82%B0%E3%81%A8%E5%8F%96%E8%BE%BC%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF -->

Ingest the order number, customer number, status code, and business change timestamp. Record the load time and data source in staging so downstream processing can trace each input.

Source: [Data Vault Alliance: Building a Real-Time Data Vault](https://datavaultalliance.com/engineering/building-a-real-time-data-vault-in-snowflake/)

## 3. Hubs and Links <!-- ddd-anchor:3-hub-%E3%81%A8-link -->

The Order Hub stores each order number once as a business key, and the Customer Hub does the same for customer numbers. Before integrating additional sources, check that their keys have the same meaning and grain. The Order–Customer Link records the relationship using keys from both Hubs.

Sources: [Data Vault Alliance: Data Vault, Data Mesh, and Polysemes](https://datavaultalliance.com/architecture-data/data-vault-data-mesh-and-polysemes/), [Data Vault Alliance: Building a Real-Time Data Vault](https://datavaultalliance.com/engineering/building-a-real-time-data-vault-in-snowflake/)

## 4. History in Satellites <!-- ddd-anchor:4-satellite-%E3%81%AE%E5%B1%A5%E6%AD%B4 -->

The Order Satellite keeps attribute history for each Order Hub key. When order O-101 changes from P to S, record S in a new row. Load time tells when data was received. To decide when a late status was effective in business terms, also consider the source change time and other evidence.

Sources: [Data Vault Alliance: Data Vault, Data Mesh, and Polysemes](https://datavaultalliance.com/architecture-data/data-vault-data-mesh-and-polysemes/), [Data Vault Alliance: Building a Real-Time Data Vault](https://datavaultalliance.com/engineering/building-a-real-time-data-vault-in-snowflake/)

## 5. Derivations in the Business Vault <!-- ddd-anchor:5-business-vault-%E3%81%AE%E6%B4%BE%E7%94%9F -->

Initially, the example treated status S as processed for shipment. Update the Business Vault calculation to also count returned orders (R) as having gone through shipment. Recompute under the new rule using the source statuses kept in the Raw Vault. The mart's as-of time and business rules determine which historical state to use.

Sources: [Data Vault Alliance: Building a Real-Time Data Vault](https://datavaultalliance.com/engineering/building-a-real-time-data-vault-in-snowflake/), [Data Vault Alliance: Centralized Architecture vs Decentralized Architecture](https://datavaultalliance.com/strategy-operating/centralized-vs-decentralized-architecture/)

## 6. Information Mart grain <!-- ddd-anchor:6-information-mart-%E3%81%AE%E7%B2%92%E5%BA%A6 -->

This example uses one row per order and reports the processed-for-shipment flag and customer as of a chosen time. Combine the Business Vault’s derived values with Raw Vault relationships. Order counts and status breakdowns use the mart’s order grain.

Sources: [Data Vault 2.0 Introduction](https://datavaultalliance.com/engineering/data-vault-2-0-an-introduction/), [Data Vault Alliance: Centralized Architecture vs Decentralized Architecture](https://datavaultalliance.com/strategy-operating/centralized-vs-decentralized-architecture/)

## 7. Implementation example: Raw Vault and shipment status mart in Snowflake <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B-snowflake-%E3%81%AE-raw-vault-%E3%81%A8%E5%87%BA%E8%8D%B7%E7%8A%B6%E6%85%8B%E3%83%9E%E3%83%BC%E3%83%88 -->

Load order-change files from S3 with Snowpipe. Keep staging, the Raw Vault, the Business Vault, and the published mart in separate Snowflake schemas.

| Function | Component | Configuration and artifacts |
|---|---|---|
| File ingestion | Amazon S3, Snowflake-managed SQS, and Snowpipe | Snowpipe responds to S3 object creation notifications by loading files asynchronously from the external stage. Notification or load order is not a guarantee of business change order. |
| Order and customer data | LANDING.ORDERS input rows | Holds loaded order changes ready for downstream processing. |
| Staging | STAGING.ORDERS_LOAD view | Normalize business keys, add load time and record source, and pass rows downstream. |
| Order Hub | RAW.HUB_ORDER | Register unique order business keys. |
| Customer Hub | RAW.HUB_CUSTOMER | Register unique customer business keys. |
| Order–Customer Link | RAW.LINK_ORDER_CUSTOMER | Store pairs of order and customer keys. |
| Order Satellite | RAW.SAT_ORDER_STATE | Append history rows when status changes. |
| Business Vault | BUSINESS.ORDER_SHIPMENT_STATUS view | Calculate the flag for an order processed for shipment. |
| Order Information Mart | MART.ORDER_STATUS table | Choose an analysis as-of time and produce one row per order. |

Use a storage integration for Snowpipe's external stage. Scope the AWS IAM role to the relevant S3 prefix. Snowpipe uses serverless compute managed by Snowflake. The dedicated virtual warehouse in this example runs transformations in the Snowflake task graph. Task dependencies order downstream processing but do not establish that files have finished loading. Confirm which inputs are ready before transforming. Separate Snowflake roles for pipe ownership, transformations, and mart access. The load SQL prevents duplicates when reprocessing Hubs and Links. The Satellite keeps source values and capture times; a change to the shipment-processed rule updates Business Vault calculations and the mart.

Official ingestion documentation: [Auto-ingest from Amazon S3 with Snowpipe](https://docs.snowflake.com/en/user-guide/data-load-snowpipe-auto-s3)

Sources: [Data Vault 2.0 Introduction](https://datavaultalliance.com/engineering/data-vault-2-0-an-introduction/), [Data Vault Alliance: Data Vault, Data Mesh, and Polysemes](https://datavaultalliance.com/architecture-data/data-vault-data-mesh-and-polysemes/), [Data Vault Alliance: Building a Real-Time Data Vault](https://datavaultalliance.com/engineering/building-a-real-time-data-vault-in-snowflake/), [Data Vault Alliance: Centralized Architecture vs Decentralized Architecture](https://datavaultalliance.com/strategy-operating/centralized-vs-decentralized-architecture/), [Snowflake MERGE](https://docs.snowflake.com/en/sql-reference/sql/merge), [Snowflake task graph](https://docs.snowflake.com/en/user-guide/tasks-graphs)

Distinguish the S3 bucket and IAM role in the customer’s AWS account, the Snowflake-managed AWS notification queue, and the stages, tasks, warehouse, and data in the Snowflake account. The customer manages the stage, storage integration, IAM trust, SQL, and warehouse settings, not the underlying Snowflake infrastructure or the notification queue. This example combines official sources; the load and Vault SQL have not been tested. [Snowflake S3 integration](https://docs.snowflake.com/en/user-guide/data-load-s3-config-storage-integration), [Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)
