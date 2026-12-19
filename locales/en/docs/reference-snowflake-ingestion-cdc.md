# Snowflake: Ingestion and Incremental Processing <!-- ddd-anchor:snowflake%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%A8%E5%A2%97%E5%88%86%E5%87%A6%E7%90%86 -->

## 1. Use Case and Architecture <!-- ddd-anchor:1-%E7%94%A8%E9%80%94%E3%81%A8%E6%A7%8B%E6%88%90 -->

Order events are consolidated into RAW_ORDERS and then flow into an orders table that reflects updates and into analytics tables. The upstream ingestion method and the downstream method for triggering transformations can be chosen independently.

## 2. File Loading <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E3%83%AD%E3%83%BC%E3%83%89 -->

In a setup where files arriving in an external stage are detected through cloud event notifications, Snowpipe loads them using a predefined COPY INTO statement. Because the file is the unit of loading, this approach also suits backfills and per-date handoffs.

## 3. Row Streaming <!-- ddd-anchor:3-%E8%A1%8C%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0 -->

With the high-performance Snowpipe Streaming architecture, clients send rows through a channel and pipe to the target table. A Named Channel’s committed offset token is a progress checkpoint, not proof that every row was inserted. Match it to source progress and check for rejected rows separately.

## 4. Streams and Tasks <!-- ddd-anchor:4-streams-%E3%81%A8-tasks -->

A stream tracks a read position over a table's changes. The position advances when a task consumes the stream's delta with DML and commits an update such as a MERGE. Merely inspecting the stream's contents with SELECT does not advance the position.

## 5. Dynamic Tables

You define a SELECT query and set a target lag relative to the base tables. Snowflake tracks the dependencies, and incremental refresh can be selected for supported query plans. Target lag is a target value and can be exceeded when processing takes a long time. If you need task side effects, strict execution order, or fine-grained MERGE control, compare this approach with Streams/Tasks.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Ingest files and update the current state** — Snowpipe loads the daily file into RAW after receiving its arrival notification. → A task reads unconsumed changes from the stream. → The task commits a MERGE, updating the current state and advancing the stream offset.
- **From continuous ingestion to a defined aggregate** — The source sends order events to a channel row by row. → Commits to RAW are mapped to the source's resume position. → The aggregate is refreshed from the tables it depends on, with the target lag in mind. → BI reads the results of the most recent refresh.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Snowpipe](https://docs.snowflake.com/en/user-guide/data-load-snowpipe-intro)
- [Snowpipe Streaming](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/data-load-snowpipe-streaming-overview)
- [Streams and Tasks](https://docs.snowflake.com/en/user-guide/data-pipelines-intro)
- [Dynamic Tables decision guide](https://docs.snowflake.com/en/user-guide/dynamic-tables/decision-guide)

## 6. Implementation Example: File and Row-Stream Ingestion in Snowflake <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-snowflake-%E3%81%AE%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E8%A1%8C%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0%E5%8F%96%E8%BE%BC -->

An example that uses file ingestion through an external stage and row ingestion through the SDK as separate input paths.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Arriving order files | Amazon S3 order files | Order files are placed in an S3 bucket. |
| Added by the implementation | Snowflake external stage | A stage that references the S3 bucket is defined on the Snowflake side. |
| Notification-driven file ingestion | Snowflake-managed Amazon SQS and Snowpipe AUTO_INGEST | Loads files from the external stage upon receiving S3 file-creation notifications. |
| Order event sender | Sender app on ECS on Fargate | Sends events using the Java SDK for the Snowpipe Streaming high-performance architecture. |
| Continuous row ingestion | Snowpipe Streaming ingest service | Snowflake operates the ingest service. The service applies the named PIPE definition and writes the rows to `RAW_ORDERS`. |
| Row ingestion definition and resume position | Named PIPE and Named Channel | The user defines the PIPE’s target table and column mapping. The SDK opens a Named Channel and maps its committed offset token to the source resume position. Check rejected rows separately. |
| Order change landing table, unprocessed changes, and read position | RAW_ORDERS and Stream | Manages the landing table and the unconsumed change range in the same Snowflake schema. |
| Change-apply job | Task MERGE | Applies changes to the target table using the order key and the source sequence. |
| Current order state table | ORDERS_CURRENT | Holds the current state of validated orders. |
| Order aggregate with a freshness target | Daily aggregate Dynamic Table | Refreshes query results with a configured target lag. |
| Compute resources | Transformation/refresh warehouse and BI warehouse | The former runs the task's MERGE and the Dynamic Table refreshes; the latter runs BI queries. |

Choose the ingestion path based on the use case. If the same event can arrive on both paths, deduplicate it when applying changes. A dynamic table’s target lag guides refresh scheduling; it does not guarantee that each individual change is reflected within that time.

File ingestion uses a Snowflake storage integration that references an AWS IAM role and grants access only to the target S3 prefix. The ECS sender app uses key-pair authentication as a dedicated Snowflake user. Grant the sender role `USAGE` on the database and schema. On `RAW_ORDERS`, grant `INSERT` to the sender role, and on the named PIPE, grant `OPERATE`. Allow the BI role to read the aggregate table and use the BI warehouse.

- [Snowpipe Streaming SDK connection and authentication](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-high-performance-configurations)
- [Snowpipe Streaming access control](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-access-control)
- [Named Channels and offset tokens](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-channels)
- [Snowpipe Streaming PIPE definition](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-pipe-object)
- [Warehouses for Dynamic Table refreshes](https://docs.snowflake.com/en/user-guide/dynamic-tables-warehouses)
- [Amazon ECS services](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_services.html)

Sources: [Snowpipe](https://docs.snowflake.com/en/user-guide/data-load-snowpipe-intro), [Snowpipe Streaming](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/data-load-snowpipe-streaming-overview), [Streams and Tasks](https://docs.snowflake.com/en/user-guide/data-pipelines-intro), [Dynamic Tables decision guide](https://docs.snowflake.com/en/user-guide/dynamic-tables/decision-guide), [Snowpipe auto-ingest from S3](https://docs.snowflake.com/en/user-guide/data-load-snowpipe-auto-s3)

The S3 input, the sender app's ECS/Fargate, and the IAM role belong to the customer AWS side; Snowpipe's notification SQS belongs to the Snowflake-managed AWS side; and tables, pipes, and warehouses belong to the Snowflake account side. Users can configure IAM trust and access, external stages, pipes, channels, tasks, Dynamic Tables, warehouses, and SQL privileges. This does not mean they directly manage Snowflake-managed queues or the internal compute and storage infrastructure. The source is illustrative and does not prescribe the method used by an actual event source. This combination and the resume handling have not been verified to work. [Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts), [S3 storage integration](https://docs.snowflake.com/en/user-guide/data-load-s3-config-storage-integration), [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
