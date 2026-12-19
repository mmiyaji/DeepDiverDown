# Connection and revocation with Databricks OpenSharing (Delta Sharing) <!-- ddd-anchor:databricks-opensharingdelta-sharing%E3%81%AE%E6%8E%A5%E7%B6%9A%E3%81%A8%E5%A4%B1%E5%8A%B9 -->

## 1. Sharing model <!-- ddd-anchor:1-%E5%85%B1%E6%9C%89%E3%81%AE%E3%83%A2%E3%83%87%E3%83%AB -->

The provider defines a share in Unity Catalog and grants recipients read access. This example shares order aggregates only. The feature also appears in documentation under its former name, Delta Sharing.

## 2. Databricks-to-Databricks

This path is for providers and recipients in Unity Catalog-enabled workspaces. Identify the recipient and create a recipient-side catalog from the share. Supported asset types depend on the sharing path.

## 3. Databricks-to-Open

A compatible external client reads the share using the OpenSharing protocol. Authentication depends on the provider's configuration, and issued credentials require management.

## 4. Stop sharing <!-- ddd-anchor:4-%E5%85%B1%E6%9C%89%E3%81%AE%E5%81%9C%E6%AD%A2 -->

Revocation stops new retrieval through the share and issuance of new storage access. Previously issued temporary cloud tokens may remain valid until expiration. Revocation does not delete copies already acquired; address those through contracts and operations.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Compare access through Databricks and external clients** — Select shared assets and recipients. → Read through a share-backed catalog in a Unity Catalog-enabled recipient workspace. → External clients connect to the protocol using the configured authentication method.
- **Revoke a recipient's access** — Check current shared assets and recipients. → Revoke future access. Handle previously acquired data through contractual procedures.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [OpenSharing concepts](https://docs.databricks.com/aws/en/opensharing)
- [OpenSharing SQL reference](https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-sharing)

## 5. Example implementation: per-recipient OpenSharing configuration <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-opensharing-%E3%81%AE%E5%8F%97%E9%A0%98%E8%80%85%E5%88%A5%E5%85%AC%E9%96%8B -->

Share the same aggregate table with another Databricks account and external tools using two recipient configurations.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Provider administrator | Provider's Unity Catalog administrator | Choose the aggregate table and recipients. |
| Order aggregate table | sales.orders_summary | Delta table managed by the provider's Databricks workspace, with files in the provider's Amazon S3. |
| Define shared assets and recipients, and revoke access | OpenSharing SHARE, RECIPIENT, and privileges | Register recipients separately by access path and grant or revoke access to the share. |
| Recipient-side data catalog | Recipient Unity Catalog shared catalog | Create it from the Databricks-to-Databricks provider and share. |
| Recipient-side query compute | Recipient's Databricks SQL Warehouse | Read the shared catalog in the recipient environment. |
| Sharing endpoint for external clients | Delta Sharing endpoint for open sharing | Provides the sharing protocol for external tools. |
| External analytics client | Python Delta Sharing client | Uses a recipient credential file and reads files through time-limited access. |

Use separate recipient configurations for Databricks-to-Databricks and external clients. Revocation prevents issuance of new access through the share, but temporary cloud tokens already issued may remain valid until expiration. Recipients manage copies they already exported.

The Databricks recipient's sharing ID identifies its metastore. Authorized recipient-side users access the shared catalog via a SQL Warehouse. The external recipient in this example uses a bearer token obtained via an activation link. Instead of receiving permanent IAM access to the provider's S3 bucket, the recipient reads eligible files using time-limited access issued by the sharing service.

- [Databricks-to-Open authentication and data retrieval](https://docs.databricks.com/aws/en/opensharing/share-data-open)
- [Recipients using bearer tokens](https://docs.databricks.com/aws/en/opensharing/create-recipient-token)

Sources: [OpenSharing concepts](https://docs.databricks.com/aws/en/opensharing), [OpenSharing SQL reference](https://docs.databricks.com/aws/en/sql/language-manual/sql-ref-sharing), [Create an OpenSharing recipient](https://docs.databricks.com/aws/en/opensharing/create-recipient), [Create an OpenSharing share](https://docs.databricks.com/aws/en/opensharing/create-share)

The provider and recipient Databricks accounts, the provider's AWS S3 storage, and external recipients occupy distinct domains. The recipient uses a serverless SQL Warehouse in the Databricks-managed compute plane. The provider configures data, recipients, and permissions. External recipients connect with bearer credentials without operating Databricks internals. This example combines multiple official sources and was not tested. [Databricks architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
