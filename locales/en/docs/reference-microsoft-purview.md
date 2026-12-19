# Microsoft Purview Data Map and Unified Catalog <!-- ddd-anchor:microsoft-purview-%E3%81%AE-data-map-%E3%81%A8-unified-catalog -->

## 1. Scope and migration <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E7%AF%84%E5%9B%B2%E3%81%A8%E7%A7%BB%E8%A1%8C -->

This diagram applies to existing Microsoft Purview Data Governance environments. On November 12, 2026, Microsoft announced the retirement of Unified Catalog, Data Map, Workflows, and classic capabilities. New governance accounts can no longer be created; existing capabilities are supported in maintenance mode through November 12, 2027. Governance capabilities are moving to the OneLake catalog in Microsoft Fabric. Purview data security and compliance capabilities continue.

[Microsoft Purview Data Governance Overview](https://learn.microsoft.com/en-us/purview/data-governance-overview)、[Microsoft Data Governance Strategy Update](https://learn.microsoft.com/partner-center/announcements/2026-november#update-on-the-microsoft-data-governance-strategy)

## 2. Data Map scanning and lineage <!-- ddd-anchor:2-data-map-%E3%81%AE%E3%82%B9%E3%82%AD%E3%83%A3%E3%83%B3%E3%81%A8%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8 -->

Register and scan data sources to ingest technical metadata such as schemas into Data Map. Automatic classification and lineage coverage vary by source. With Azure Data Factory integration, inputs and outputs from supported activities are added as lineage.

[Microsoft Purview Data Map Scans and Ingestion](https://learn.microsoft.com/en-us/purview/data-map-scan-ingestion)、[Data Map Supported Sources](https://learn.microsoft.com/en-us/purview/data-map-data-sources)

## 3. Data products in Unified Catalog <!-- ddd-anchor:3-unified-catalog-%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E8%A3%BD%E5%93%81 -->

Group assets by business purpose into data products within a governance domain. Consumers can search for assets or data products and see their business context, owners, and terms of use.

[Microsoft Purview Data Governance Overview](https://learn.microsoft.com/en-us/purview/data-governance-overview)、[Microsoft Purview Unified Catalog](https://learn.microsoft.com/en-us/purview/unified-catalog)

## 4. Requesting and granting access <!-- ddd-anchor:4-%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9%E7%94%B3%E8%AB%8B%E3%81%A8%E4%BB%98%E4%B8%8E -->

When a user submits a request in Unified Catalog, approvers or privacy reviewers are notified according to configuration. The final approver or designated access provider grants access to the source asset and records completion. Catalog viewing roles and source data permissions are evaluated separately.

[Microsoft Purview Data Governance Overview](https://learn.microsoft.com/en-us/purview/data-governance-overview)、[Unified Catalog Data Product Access Policies](https://learn.microsoft.com/en-us/purview/unified-catalog-data-product-access-policies)、[Request Access to Data Products](https://learn.microsoft.com/en-us/purview/unified-catalog-data-product-access-requests)

## 5. How to Read the Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

An orders data product in an existing tenant illustrates table and job metadata collection, catalog discovery, approval, and grant fulfillment. The Microsoft Fabric OneLake catalog node links to a separate diagram for the migration destination.

## 6. Implementation example: existing Purview, Azure SQL, and Data Factory <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E6%97%A2%E5%AD%98-purviewazure-sqldata-factory -->

This example scans Azure SQL Database and relates Data Factory inputs and outputs in an existing Purview Data Governance tenant.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Data product owner | Data product owner | Defines the Unified Catalog product description and request conditions. |
| Data consumers | Analyst | Views and requests access to the orders data product. |
| Access provider | Database access provider | Grants Azure SQL permissions according to the approval. |
| Registration and scanning | Purview scan | Collects Azure SQL metadata and adds it to Data Map. |
| Asset metadata and classification aggregation | Purview Data Map | Aggregates automatic classifications and Data Factory runtime relationships. |
| Data product catalog, access requests, and approval | Unified Catalog (data products and access) | Links request and approval history to the product discovery interface. |
| Data source | Azure SQL Database | Stores orders data and checks access when a connection is made. |
| Connected data transformation platform | Azure Data Factory | Sends inputs and outputs for supported activities to Purview. |
| Successor governance platform | Microsoft Fabric OneLake catalog | Reference to the migration destination for the existing service. |
| Added by the implementation | Purview managed VNet integration runtime | Runs in a Purview-managed VNet and reads Azure SQL through a managed private endpoint. |

The scanning identity needs read permissions on Azure SQL Database and network access. For a private connection, use an integration runtime created in Purview and a managed private endpoint approved on the Azure SQL Database side. Azure Data Factory executes pipelines and sends lineage for supported activities to Data Map. [Purview managed virtual networks and private endpoints](https://learn.microsoft.com/en-us/purview/catalog-managed-vnet). New governance accounts can no longer be created, and support is scheduled to end on November 12, 2027.

[Microsoft Data Governance Strategy Update](https://learn.microsoft.com/partner-center/announcements/2026-november#update-on-the-microsoft-data-governance-strategy), [Microsoft Purview Data Map Scans and Ingestion](https://learn.microsoft.com/en-us/purview/data-map-scan-ingestion), [Unified Catalog Data Product Access Policies](https://learn.microsoft.com/en-us/purview/unified-catalog-data-product-access-policies), [Register and scan Azure SQL Database](https://learn.microsoft.com/en-us/purview/register-scan-azure-sql-database)

In this example, register Purview's system-assigned managed identity as an Entra user in Azure SQL and grant the read permissions required for metadata and classification. Configure the Purview-managed VNet and private endpoint, and have the SQL owner approve the connection. The managed VNet cannot be administered directly outside Purview. Customers configure Data Factory, Azure SQL, scanning, approvals, and source permissions. Fabric is shown only as the migration destination; an existing connection is not assumed. This configuration has not been tested in operation. [Azure SQL scans](https://learn.microsoft.com/en-us/purview/register-scan-azure-sql-database), [Managed virtual networks and private endpoints](https://learn.microsoft.com/en-us/purview/data-governance-private-endpoints-managed-virtual-network)
