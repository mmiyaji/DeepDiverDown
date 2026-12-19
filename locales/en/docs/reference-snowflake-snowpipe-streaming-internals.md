# Snowflake: Snowpipe Streaming ingress and ingestion <!-- ddd-anchor:snowflakesnowpipe-streaming-%E3%81%AE%E5%8F%97%E4%BF%A1%E3%81%A8%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

This guide follows rows through the high-performance Snowpipe Streaming architecture, from receipt to writing them to the table. It covers two paths: an application sends rows directly through the SDK or REST, or Snowflake Connector for Kafka (v4) sends them from Kafka topics. The logical diagram is based on Snowflake's 2025 engineering article and the configuration guide as of November 2026.

The official guide lists an aggregate platform limit of up to 20 GB/s (uncompressed) per table. For Snowflake-managed Iceberg, Snowflake quotes ingest-to-queryability as low as 5 seconds in Snowflake and around 30 seconds with an external engine. The Kafka Connector v4 announcement instead quotes up to 10 GB/s per table and 5–10 seconds end to end. These are Snowflake’s published figures, not measurements of this example or guarantees. Billing is in credits per uncompressed GB ingested. The high-performance architecture became generally available on AWS on September 23, 2025, on Azure on November 5, 2025, and on GCP on November 10, 2025. General availability of Kafka Connector v4 was announced separately, on April 20, 2026.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **Event-producing application**: Sends rows directly via the SDK or REST, or publishes events to a Kafka topic.
- **Kafka topic**: Holds events on the Kafka path.
- **Kafka Connect and Connector**: Subscribes to topics and sends rows through a Named Channel for each Kafka partition. Ordering is preserved within each channel, not across channels writing to the same table.
- **Authentication and routing**: Ingress accepts authenticated requests and distributes them to the Buffering Tier according to the Assigner's routing.
- **Load-aware assignment**: The Assigner adjusts assignments based on load information from the Buffering Tier.
- **Temporary buffer**: The Buffering Service holds encrypted rows or blob references and provides load information.
- **Ingestion definition**: A PIPE is a schema-level object that specifies the target table and ingest-time transformations (column reordering, type conversion, expressions).
- **Ingestion jobs**: Snowpipe schedules serverless jobs and distributes the work according to channel throughput.
- **Ingest-time layout**: When configured, builds mini-batches and adjusts the data layout along the clustering key before writing.
- **Row error logging**: If error logging was enabled in advance on the target table, it records the payload and error details for supported rejected rows.
- **Analytical tables**: Writes to Snowflake tables or Snowflake-managed Iceberg tables and makes the data queryable.
- **Reads**: Reads data reflected in the table using SQL.

## 3. Processing flow <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. Rows are received from the SDK or REST, authenticated, and routed to the buffer. On the Kafka path, the Connector subscribes to topics and sends to the same ingress endpoint.
2. Load is observed, and the Assigner adjusts the routing targets.
3. Based on the PIPE definition, serverless jobs fetch data from the buffer.
4. Query loaded rows with SQL. When ingest-time clustering is enabled, internal jobs organize mini-batches before writing. Use channel status to see the rejected-row count, and consult the error log, if enabled in advance, for supported row payloads and error details.

According to the 2025 technical blog, the SDK's Rust core switches between Rowset Mode and File Mode transfers: the former encrypts at Ingress, while the latter uses blobs on an internal stage and references to them. The Assigner receives buffer utilization and adjusts routing. Pre-clustering mini-batches use the channel name to arrange the layout before writing. Refer to the current guide for clustering configuration and supported conditions.

## 4. Considerations <!-- ddd-anchor:4-%E7%95%99%E6%84%8F%E7%82%B9 -->

Ingest-time clustering is optional. Define a clustering key on the target table and, in the named PIPE's `COPY INTO`, enable `CLUSTER_AT_INGEST_TIME`. The actual clustering behavior in this example configuration is unverified. [The PIPE object](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-pipe-object)

Receiving rows and writing them to the table are separate stages. Normally, ON_ERROR=CONTINUE loads valid rows and skips rejected rows. The committed token can advance for a batch with rejected rows, so it is not proof that all rows were inserted. On Named Channel recovery, read the committed token with `last_committed_offset_token`. If it maps to a source position and the required records are still retained, replay records after that position. Use channel status for the rejected-row count and error logging enabled in advance for supported row payloads and error details. Reprocess rejected rows separately when necessary. The internal hosts, buffer durability mechanism, and job scheduling thresholds have not been verified. [Named Channels](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-channels)

## 5. Implementation example: Ingesting from Kafka via Connector v4 into managed Iceberg and querying with SQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bkafka-%E3%81%A8-connector-v4-%E3%81%8B%E3%82%89%E7%AE%A1%E7%90%86-iceberg-%E3%81%B8%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BFsql-%E3%81%A7%E7%85%A7%E4%BC%9A -->

The user's application publishes order events containing `order_id` and `event_ts` to a Kafka topic. Kafka and Kafka Connect run on separate Linux hosts in a user-managed data center, and Snowflake Connector v4 subscribes to the topic and sends data through Snowpipe Streaming Named Channels to a named PIPE. The PIPE's `COPY INTO` maps the input columns to a managed Iceberg table. The table is an Iceberg v3 example using `CATALOG = 'SNOWFLAKE'` and `EXTERNAL_VOLUME = 'SNOWFLAKE_MANAGED'`, with `ERROR_LOGGING = TRUE` set. Snowflake stores the data files and metadata and maintains compaction. A SQL client used for queries reads committed order events. When sending directly from the SDK, replace the Connector portion with the SDK inside the application. The host placement is an assumption for illustration. Key management, network paths, and Connector/Kafka version combinations are untested. [CREATE PIPE](https://docs.snowflake.com/en/sql-reference/sql/create-pipe) [Snowpipe Streaming with Iceberg tables](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-high-performance-iceberg) [Kafka Connector Iceberg ingestion](https://docs.snowflake.com/en/user-guide/kafka-connector/iceberg)

| Function | Component |
| --- | --- |
| Event-producing application | User-operated order application |
| Kafka topic | User-operated Kafka |
| Kafka Connect and Connector | Kafka Connect and Snowflake Connector v4 |
| Sender authentication, authorization, and data routing | Sending user and role, and the Snowpipe Streaming ingest service. Ingress within the service authenticates and routes the data. |
| Load-aware assignment and temporary buffering | Snowflake-operated Assigner and Buffering Tier |
| Ingestion definition | User-created named PIPE |
| Ingestion and pre-write clustering | Snowflake-operated serverless jobs. Clustering is optional |
| Row error logging | Snowflake error table |
| Ingestion result | Managed Iceberg table using Snowflake storage |
| SQL queries | User's SQL client and query Virtual Warehouse |

The Connector connects to the Snowflake account URL over TLS and uses JWT key-pair authentication. The user registers the public key on the sending user. Grant the sending role `USAGE` on the database and schema, `INSERT` on the target table, and `OPERATE` on the named PIPE. Because this example uses Snowflake storage, no privileges on a user-owned external volume are required. Choose the project's network restrictions and SDK version to fit its requirements. [SDK configuration](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-high-performance-configurations) [Access control](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-access-control)

The PIPE administrator creates a named PIPE in an authorized database and schema and defines the target table and column mapping for `COPY INTO`. Creation, modification, and deletion of auto-created default PIPEs are managed by Snowflake. Snowflake also operates Ingress, the Assigner, the Buffering Tier, and the serverless job execution infrastructure. The diagram shows their published processing and the account's logical boundaries. [The PIPE object](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-pipe-object) [Snowpipe Streaming engineering architecture](https://www.snowflake.com/en/blog/engineering/next-gen-snowpipe-streaming-architecture/)

Grant the query role `SELECT` on the target table and `USAGE` on the database, schema, and warehouse. The query Virtual Warehouse is used for SQL after commit. Ingestion and the PIPE's column transformations are performed by Snowflake-managed serverless jobs. The region, the account's configuration values, and actual behavior are unverified. [Virtual warehouses](https://docs.snowflake.com/en/user-guide/warehouses-overview) [Snowflake privileges](https://docs.snowflake.com/en/user-guide/security-access-control-privileges)

Server-side validation errors and Kafka Connect-side errors raised in converters originate in different places. The latter never reach Snowflake, so error handling on the Kafka side is required. The point at which data becomes visible in Snowflake SQL is not necessarily the same as when the Iceberg snapshot seen by external engines is updated. Appending row events and reflecting current state from CDC are separate processes. The scope is Snowflake-managed Iceberg tables, distinct from writing to Iceberg tables managed by an external catalog.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Inside next-generation Snowpipe Streaming](https://www.snowflake.com/en/blog/engineering/next-gen-snowpipe-streaming-architecture/)
- [Current Snowpipe Streaming specifications](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/data-load-snowpipe-streaming-overview)
- [Snowflake Connector for Kafka](https://docs.snowflake.com/en/user-guide/kafka-connector)
- [From Kafka to Iceberg](https://www.snowflake.com/en/blog/engineering/kafka-topics-iceberg-tables-snowflake/)
- [Ingestion design and performance](https://www.snowflake.com/en/blog/engineering/efficient-snowflake-ingestion-query-ready/)
- [The PIPE object](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-pipe-object)
- [Access control](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-access-control)
- [SDK configuration](https://docs.snowflake.com/en/user-guide/snowpipe-streaming/snowpipe-streaming-high-performance-configurations)
- [Virtual warehouses](https://docs.snowflake.com/en/user-guide/warehouses-overview)
