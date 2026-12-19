# Comparing data ingestion tools <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Kafka Connect | Debezium | Airbyte | Fivetran |
| --- | --- | --- | --- | --- |
| Features | A **connector runtime** for Kafka | **CDC connectors** that stream database changes | Synchronizes data by pairing a **source and a destination** | A **SaaS** service for managing connections |
| Read | A **connector** for each source | Database **change logs** and an initial snapshot, depending on connector and settings. | Depending on the connector, **CDC, cursors, or full refreshes** | Depending on the connector, **change logs, cursors, or full refreshes** |
| Resume position | Source **offsets**; sinks use committed consumer-group offsets. | The connector's **source offsets** | The destination acknowledges source **state** once it has committed all records covered by that state, and the platform persists the acknowledgement. A retry can replay records. | The connection's **checkpoints** |
| Destinations | Between **Kafka and external systems** | In this example, **change events** in Kafka | **Databases, warehouses, and other systems** supported by the destination connector | Supported **warehouses, databases, and other systems** |
| Deployment | Self-managed workers, **MSK Connect**, or similar | Runs **on Kafka Connect** in this example | **Self-managed** or Airbyte Cloud | **Fivetran Cloud** or another supported deployment option |
| Configuration and extension | Deploy connector **plugins** | Configure a database-specific **source connector** | Extend with **Connector Builder** or a CDK | Configure the available **connectors and connections** |

Kafka Connect hosts connectors, while Debezium provides CDC connectors that can run on it. You can use both together. PostgreSQL is a source database and Snowflake is a destination, so they play different roles from the products compared here. See [Snowflake ingestion and incremental processing](index.html#/m/snowflake-ingestion-cdc/struct) for what happens after data arrives.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Use connectors to read and write between Kafka and external systems → **Kafka Connect**
- Turn changes from PostgreSQL logs into Kafka events → **Debezium**
- Define how to read an HTTP API declaratively and sync to different destinations → **Airbyte**
- Manage connections and syncs in a SaaS service, with optional post-load dbt transformations → **Fivetran**

Check each connector, plan, and configuration for supported sources and destinations, CDC support, duplicate handling, and deployment options.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)
- [Debezium Architecture](https://debezium.io/documentation/reference/3.7/architecture.html)
- [Debezium PostgreSQL Connector](https://debezium.io/documentation/reference/3.7/connectors/postgresql.html)
- [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol)
- [Airbyte Sync Modes](https://docs.airbyte.com/platform/using-airbyte/core-concepts/sync-modes)
- [Fivetran Sync Overview](https://fivetran.com/docs/core-concepts/syncoverview)
- [Fivetran Transformations for dbt](https://fivetran.com/docs/transformations/dbt)
