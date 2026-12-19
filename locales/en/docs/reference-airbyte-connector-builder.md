# Airbyte: Defining, testing, and publishing with Connector Builder <!-- ddd-anchor:airbyteconnector-builder-%E3%81%AE%E5%AE%A3%E8%A8%80%E8%A9%A6%E3%81%97%E8%AA%AD%E3%81%BF%E5%85%AC%E9%96%8B -->

## 1. Declare the rules for reading an HTTP API <!-- ddd-anchor:1-http-api-%E3%81%AE%E5%8F%96%E5%BE%97%E3%83%AB%E3%83%BC%E3%83%AB%E3%82%92%E5%AE%A3%E8%A8%80%E3%81%99%E3%82%8B -->

Use Connector Builder to build the source adapter in [Airbyte architecture](reference-airbyte.md). The Builder editor stores authentication, API paths and requests, record extraction, pagination, and cursors in YAML. Declare the API key as a configuration input and supply its value in the source settings.

## 2. Inspect pages and records with a test read <!-- ddd-anchor:2-%E8%A9%A6%E3%81%97%E8%AA%AD%E3%81%BF%E3%81%A7%E3%83%9A%E3%83%BC%E3%82%B8%E3%81%A8%E3%83%AC%E3%82%B3%E3%83%BC%E3%83%89%E3%82%92%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B -->

Start a test read in the workspace’s Builder project. With test input, inspect the API request and response, extracted records, and their types. Match pagination and time filters to the API. A test read checks a sample and does not guarantee connectivity from the sync environment. In Airbyte Cloud, test reads run in Airbyte’s control plane, whereas checks and syncs for published connectors run in the workspace’s data plane. This diagram shows a self-managed deployment.

## 3. Sync using the published definition <!-- ddd-anchor:3-%E5%85%AC%E9%96%8B%E3%81%97%E3%81%9F%E5%AE%9A%E7%BE%A9%E3%81%A7%E5%90%8C%E6%9C%9F%E3%81%99%E3%82%8B -->

Publish the manifest as a custom connector in your workspace so it can be selected when creating a source there. This is separate from publishing to Airbyte’s public catalog. Keep the published definition separate from instance-specific settings. Supply runtime credentials on the source and configure the destination, selected streams, and sync frequency on the connection.

In this example, the sync job queries the orders API by update time using the last saved cursor. The destination acknowledges the commit, and the platform saves the checkpoint after receiving that acknowledgment. Delete capture, timestamp precision, and range boundaries depend on the API and connector configuration.

## 4. Example implementation: Connector Builder and PostgreSQL on self-managed Kubernetes <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-kubernetes-%E3%81%AE-connector-builder-%E3%81%A8-postgresql -->

Register the manifest with Airbyte on self-managed Linux Kubernetes and read an external orders API over HTTPS. The API is assumed to accept a `updated_at` range and pagination parameters. The analytics database and Airbyte configuration database are shown outside the cluster.

| Function | Implementing component |
| --- | --- |
| Connector author | User working in Connector Builder in the Airbyte workspace |
| Manifest and test read | Connector Builder project and Test action |
| HTTP API | Orders API with a range specified by last-updated time and page |
| Published definition | Published source definition in the workspace |
| Scheduled sync | Airbyte connection and sync workload using the custom source |
| Writing and storing records | Airbyte Postgres destination and PostgreSQL analytics server |
| Committed cursor | Sync state in the Airbyte configuration database |

Users manage workspace permissions, orders API credentials, PostgreSQL users, and TLS. The destination user needs permission to create schemas and tables in the target database and to write rows. Do not include values entered for tests in the published YAML. The API implementation, Airbyte and Helm chart combination, and operation in the depicted deployment have not been verified.

- [Connector Builder](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/overview)
- [Connector Builder tutorial](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/tutorial)
- [Incremental Sync](https://docs.airbyte.com/platform/connector-development/connector-builder-ui/incremental-sync)
- [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol)
- [Airbyte platform architecture](https://docs.airbyte.com/platform/understanding-airbyte/high-level-view)
- [Airbyte configuration database](https://docs.airbyte.com/platform/understanding-airbyte/database-data-catalog/config-database-connections)
- [Postgres Destination](https://docs.airbyte.com/integrations/destinations/postgres)
