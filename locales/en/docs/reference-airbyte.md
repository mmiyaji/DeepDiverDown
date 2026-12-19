# Airbyte architecture <!-- ddd-anchor:airbyte-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Connections and connectors <!-- ddd-anchor:1-connection-%E3%81%A8-connector -->
An Airbyte connection links a source connector and a destination connector. It defines which data to sync, how to read and write it, and when to sync it. This example replicates orders from an API to an analytics warehouse.

1. [PostgreSQL initial snapshot and CDC](reference-airbyte-postgres-cdc.md)
2. [Connector Builder: declaration, test reads, and publishing](reference-airbyte-connector-builder.md)

Sources: [Connections and streams](https://docs.airbyte.com/platform/using-airbyte/getting-started/set-up-a-connection); [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol).

## 2. Reading with the source connector <!-- ddd-anchor:2-source-connector-%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->
Source connectors read supported streams in Full Refresh or Incremental mode. This incremental HTTP API example uses the cursor from the last saved state and starts at the position configured for the source on the first run. Not all connectors use the same incremental method.

Sources: [Sync Modes](https://docs.airbyte.com/platform/using-airbyte/core-concepts/sync-modes); [Incremental Sync](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/incremental-sync).

## 3. Sync jobs and the destination connector <!-- ddd-anchor:3-sync-job-%E3%81%A8-destination-connector -->
Each run of a connection is a sync. The sync job receives records and state from the source. The destination connector stores the records using a supported mode. Append and Overwrite are examples; available modes, including deduplication, depend on the connector.

Sources: [Connections and streams](https://docs.airbyte.com/platform/using-airbyte/getting-started/set-up-a-connection); [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol); [Sync Modes](https://docs.airbyte.com/platform/using-airbyte/core-concepts/sync-modes).

## 4. State and checkpointing <!-- ddd-anchor:4-state-%E3%81%A8%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->
The source emits state. The destination returns it after committing the corresponding records, and the platform persists the checkpoint after receiving that acknowledgment. The platform passes the saved state to the source on the next run. If a failure occurs after commit but before the acknowledgment is saved, records may be read again; checkpointing does not guarantee exactly-once delivery.

Source: [Airbyte Protocol — State & Checkpointing](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol).

## 5. Resuming syncs and handling schema changes <!-- ddd-anchor:5-%E5%86%8D%E9%96%8B%E3%81%A8%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E5%A4%89%E6%9B%B4 -->
A connection can run repeatedly on a schedule or on demand. Editing state or changing the schema may require a rerun or resync; no particular schedule or internal deployment layout is assumed.

Sources: [Connections and streams](https://docs.airbyte.com/platform/using-airbyte/getting-started/set-up-a-connection); [Modifying connection state](https://docs.airbyte.com/platform/cloud/managing-airbyte-cloud/manage-connection-state); [Schema change management](https://docs.airbyte.com/platform/using-airbyte/schema-change-management).

## 6. Example implementation: Connector Builder and PostgreSQL on self-managed Kubernetes <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-kubernetes-%E3%81%AE-connector-builder-%E3%81%A8-postgresql -->

Deploy Airbyte on self-managed Linux Kubernetes. A custom HTTP source uses the order API’s update timestamp as its cursor. This assumes the API supports a time filter and the required ordering. The Airbyte configuration database and analytics PostgreSQL database are self-managed servers outside the Kubernetes cluster.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Orders API | orders endpoint of the order API | Serves orders with update-time parameters and pagination. |
| Source API adapter | Custom Airbyte source | Define incremental retrieval with pagination and updated_at in Connector Builder. |
| Sync scope and scheduling; unit of execution | Airbyte connection and sync job | Runs through management pods and sync workloads on self-managed Kubernetes. |
| Incremental resume position | PostgreSQL server for Airbyte configuration | In this setup, the platform saves the sync checkpoint in the configuration database after receiving the destination’s acknowledgment. |
| Output adapter | Airbyte Postgres Destination | Writes incoming records to the connected database. |
| Analytics database | PostgreSQL server for analytics | Stores synchronized orders in the analytics schema. |

The following components are added in this implementation.

- Publish the custom source’s YAML manifest to the workspace. Declare the API authentication method and input fields, pagination, and cursor. Enter credential values when creating the source.

Users manage Airbyte deployment and upgrades, connectivity from Kubernetes to both databases and the external API, credentials, and TLS. The analytics database user needs privileges to create tables and any required schemas and to write rows. Log storage and the host count are unspecified.

Official documentation

- [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol)
- [Connections and streams](https://docs.airbyte.com/platform/using-airbyte/getting-started/set-up-a-connection)
- [Sync Modes](https://docs.airbyte.com/platform/using-airbyte/core-concepts/sync-modes)
- [Incremental Sync](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/incremental-sync)
- [Connector Builder](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/overview)
- [Airbyte platform architecture](https://docs.airbyte.com/platform/understanding-airbyte/high-level-view)
- [Airbyte configuration database](https://docs.airbyte.com/platform/understanding-airbyte/database-data-catalog/config-database-connections)
- [Airbyte Postgres Destination](https://docs.airbyte.com/integrations/destinations/postgres)

## 7. Example implementation: Airbyte on Amazon EKS with RDS and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-eks-%E4%B8%8A%E3%81%AE-airbyterdss3 -->

Use Helm to self-manage Airbyte on EKS with EC2 nodes. A custom source fetches incremental changes from the orders API and stores them in RDS for PostgreSQL for analysis.

| Function | Component |
| --- | --- |
| Sync definition and submission | Airbyte management pods installed through Helm. Configure the cursor and sync frequency for the connection. |
| Incremental input and sync | Sync pods on EKS EC2 nodes. The declarative source reads the orders API. |
| Incremental resume position | RDS for PostgreSQL for the Airbyte platform. |
| Output and logs | The Postgres destination writes to the dedicated analytics RDS for PostgreSQL database. The diagram uses the configuration database for platform settings and sync checkpoints, and S3 for workload logs and related data. Depending on the version and configuration, object storage can also hold workload state artifacts. |

Pin the Airbyte version and Helm chart combination, and verify custom-source and external-storage support for the selected edition. In this self-managed setup, users operate EKS and Airbyte. Configure the order API credentials, PostgreSQL users and TLS for both databases, and S3 IAM permissions for EKS. The API must be reachable over HTTPS and support incremental retrieval by update timestamp.

Official documentation

- [Deploy Airbyte on Kubernetes](https://docs.airbyte.com/platform/deploying-airbyte)
- [Airbyte object storage for state and logs](https://docs.airbyte.com/platform/deploying-airbyte/integrations/storage)
- [Airbyte configuration database connection and sync state](https://docs.airbyte.com/platform/understanding-airbyte/database-data-catalog/config-database-connections)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/create-managed-node-group.html)
- [Connector Builder](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/overview)
- [Postgres Destination](https://docs.airbyte.com/integrations/destinations/postgres)

This AWS example combines official documentation and has not been tested. AWS operates the EKS control plane and the EC2, RDS, and S3 infrastructure. Users manage the Kubernetes API, worker nodes, Airbyte, connector settings, and data and permissions for the databases and S3. EKS workers and RDS are shown in the same customer VPC. S3 and the EKS control plane are shown as logically belonging to the AWS account. Compatibility among the Airbyte edition, version, and Helm chart has not been verified.

- [Deploying Airbyte](https://docs.airbyte.com/platform/deploying-airbyte)
