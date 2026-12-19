# Data catalog responsibilities and integration <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%AE%E8%B2%AC%E5%8B%99%E3%81%A8%E9%80%A3%E6%90%BA -->

## 1. Two responsibilities and their authoritative sources <!-- ddd-anchor:1-%E4%BA%8C%E3%81%A4%E3%81%AE%E8%B2%AC%E5%8B%99%E3%81%A8%E6%AD%A3%E6%9C%AC -->

This design pairs a technical catalog with a cross-platform governance catalog in a lakehouse. Engines use the technical catalog to resolve current table state; people use the governance catalog to discover assets from collected technical metadata and business context. Even when one product provides both interfaces, check which assets it handles, which system is authoritative, and where enforcement happens for each operation.

[Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)、[DataHub Metadata Model](https://docs.datahub.com/docs/metadata-modeling/metadata-model)、[Databricks Unity Catalog](https://docs.databricks.com/aws/en/data-governance/unity-catalog)、[Snowflake Horizon Iceberg REST Catalog](https://docs.snowflake.com/en/user-guide/tables-iceberg-access-using-external-query-engine-snowflake-horizon)

## 2. Writing to Iceberg <!-- ddd-anchor:2-iceberg-%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

The engine writes files to storage and submits updates and requirements to the technical catalog. Once a commit succeeds, the new table state can be resolved. In architectures that use credentials from the technical catalog or an identity system, storage validates them before allowing file access.

[Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

## 3. Discovery, lineage, and synchronization <!-- ddd-anchor:3-%E7%99%BA%E8%A6%8B%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8%E3%81%A8%E5%90%8C%E6%9C%9F -->

Collect table names and schemas from the catalog, and derive input and output relationships from job events. Align namespaces and asset identifiers when connecting OpenLineage Jobs, Runs, and Datasets. Record what was ingested and when so users can see how delays and missing relationships affect impact analysis.

[DataHub Metadata Model](https://docs.datahub.com/docs/metadata-modeling/metadata-model)、[OpenLineage Object Model](https://openlineage.io/docs/spec/object-model/)

## 4. Owners, classifications, and policies <!-- ddd-anchor:4-%E6%89%80%E6%9C%89%E8%80%85%E5%88%86%E9%A1%9E%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC -->

Owners are the points of contact for asset changes or use. Classifications describe asset properties, such as whether they contain personal data. Policies specify what is allowed or prohibited under given conditions. The catalog evaluates permissions to find or edit its assets; the engine, storage, or another component on the data path checks access to the underlying data. When tags inform enforcement, decide how tags stay in sync, how they map to authorization rules, and where those rules are enforced.

[OpenMetadata Authorization](https://docs.open-metadata.org/v1.12.x/how-to-guides/admin-guide/roles-policies/authorization)、[Databricks Unity Catalog](https://docs.databricks.com/aws/en/data-governance/unity-catalog)、[DataZone Discovery and Subscription](https://docs.aws.amazon.com/datazone/latest/userguide/discover-subscribe-consume-data.html)、[Microsoft Purview Data Governance](https://learn.microsoft.com/en-us/azure/purview/overview)

## 5. Contracts and validation <!-- ddd-anchor:5-%E5%A5%91%E7%B4%84%E3%81%A8%E6%A4%9C%E8%A8%BC -->

Data contracts define expectations, such as schema, meaning, quality, and freshness, shared by providers and consumers. This design validates data before publication and links the contract version, result, and evaluation time to the affected asset. To block publication on validation failure, define failure conditions and make the publishing step depend on validation.

[Open Data Contract Standard](https://github.com/bitol-io/open-data-contract-standard)

## 6. How representative tools fit together <!-- ddd-anchor:6-%E4%BB%A3%E8%A1%A8%E4%BE%8B%E3%81%AE%E5%AF%BE%E5%BF%9C%E9%96%A2%E4%BF%82 -->

| Interface | Examples | What to look for |
| --- | --- | --- |
| Iceberg technical catalog | Apache Polaris、Project Nessie | REST operations and permissions, or versioning across the catalog |
| Cross-platform metadata platform | DataHub、OpenMetadata | Source ingestion, search, lineage, and data contracts |
| Managed governance | Amazon DataZone、Google Cloud Knowledge Catalog、Microsoft Fabric OneLake catalog | Publishing, discovery, access requests, and permission updates in connected systems |
| Existing governance environment | Microsoft Purview | Existing deployments for asset registration and access requests. New accounts for this governance service can no longer be created; governance capabilities are moving to the OneLake catalog. |
| Platform integration | Snowflake Horizon Catalog、Databricks Unity Catalog | Governance and an interface for accessing Iceberg from external engines |

Product nodes open their detailed models. Consult those models and official documentation for the assets, operations, and permission scopes each product supports.

Microsoft Purview is shown as a reference for existing Data Governance deployments. Microsoft has stopped accepting new accounts for that governance service and will support existing capabilities through November 12, 2027. Microsoft is consolidating governance capabilities in the OneLake catalog in Microsoft Fabric.

[Databricks Unity Catalog](https://docs.databricks.com/aws/en/data-governance/unity-catalog)、[Snowflake Horizon Iceberg REST Catalog](https://docs.snowflake.com/en/user-guide/tables-iceberg-access-using-external-query-engine-snowflake-horizon)、[Apache Polaris](https://polaris.apache.org/)、[Nessie Specification](https://projectnessie.org/develop/spec/)、[DataZone Discovery and Subscription](https://docs.aws.amazon.com/datazone/latest/userguide/discover-subscribe-consume-data.html)、[Knowledge Catalog Metadata Model](https://docs.cloud.google.com/knowledge-catalog/docs/metadata-overview)、[Microsoft Fabric OneLake Catalog](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview)、[Microsoft Data Governance Strategy Update](https://learn.microsoft.com/partner-center/announcements/2026-november#update-on-the-microsoft-data-governance-strategy)

## 7. How to follow the scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

Use an orders table to follow three scenarios: publish an update, collect metadata and inspect downstream reports, then validate a proposed change against a contract and evaluate an access request. Each scenario uses the same asset but exercises different capabilities and examines different state.

## 8. Example implementation: Unity Catalog, Databricks, and Amazon S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bunity-catalogdatabricksamazon-s3 -->

In this Databricks on AWS example, one Unity Catalog provides an Iceberg REST interface along with asset discovery, lineage, and permissions management.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Data publishing pipeline and contract validation | Lakeflow Jobs | Run the publication task after validation. Implement validation logic in SQL or another suitable language. |
| Data consumers | Databricks workspace user | Find assets in Catalog Explorer and request the necessary privileges. |
| Processing engine | Databricks Jobs serverless compute | Run validation and publication in the Databricks account and read or write Iceberg tables. |
| Added by the implementation | External Iceberg client | Access a table through the Unity Catalog Iceberg REST interface. |
| Iceberg REST catalog, metadata, event collection, discovery, lineage, owners, policies, and access requests | Databricks Unity Catalog | Provides the REST interface, workspace lineage, asset discovery, and privilege requests. |
| Data and metadata files | Amazon S3 (managed storage) | Stores files for managed Iceberg tables. |
| Added by the implementation | Contract validation results table | Make the contract version, asset, evaluation time, and pass or fail result available to SQL queries. |
| Iceberg REST and access control | Apache Polaris (comparison) | Example of a separately deployed technical table catalog. |
| Branch-based versioning | Project Nessie (comparison) | Example of versioning at the catalog level. |
| External engine access and governance | Snowflake Horizon Catalog (comparison) | Example of integration with external engines. |
| Asset management and platform governance | Databricks Unity Catalog (details) | See the service details for this example. |
| Cross-platform ingestion and impact analysis | DataHub (comparison) | Example of cross-platform metadata ingestion. |
| Classification and data contract management | OpenMetadata (comparison) | Example of managing classifications and contracts across platforms. |
| Data publishing and subscriptions | Amazon DataZone (comparison) | Example of subscriptions and permission grants. |
| Metadata scanning and approval | Microsoft Purview (comparison for existing deployments) | Example of asset registration and access requests in existing deployments. |
| Structured metadata and data product publishing | Knowledge Catalog (comparison) | Example of metadata management on Google Cloud. |
| Discover analytics assets and review privileges | Microsoft Fabric OneLake catalog (comparison) | Example of discovery and governance in Fabric. |

The design uses the Databricks control plane and serverless compute. An S3 bucket in the organization’s AWS account serves as Unity Catalog managed storage. Managed Iceberg tables require a serverless-enabled workspace, and compute must be able to reach S3. Unity Catalog routes access requests to configured destinations. In Catalog Explorer, authorized reviewers can grant privileges directly or add the requester to a group. [Databricks on AWS architecture](https://docs.databricks.com/aws/en/getting-started/high-level-architecture).

In Lakeflow Jobs, a validation task checks candidate data against schema and quality requirements; the publication task runs only if validation succeeds. The results table is illustrative. The products shown below are independent references, not part of the deployment shown above.

[Databricks Unity Catalog](https://docs.databricks.com/aws/en/data-governance/unity-catalog), [Iceberg in Databricks](https://docs.databricks.com/aws/en/iceberg/), [Unity Catalog lineage](https://docs.databricks.com/aws/en/data-governance/unity-catalog/data-lineage), [Unity Catalog access requests](https://docs.databricks.com/aws/en/data-governance/unity-catalog/manage-privileges/access-requests), [Lakeflow Jobs task dependencies](https://docs.databricks.com/aws/en/jobs/run-if), [Databricks on AWS reference architecture](https://docs.databricks.com/aws/en/assets/files/reference-architecture-databricks-on-aws-037959ba92a5a1e33e244fbe2e19fd3f.pdf)

Databricks operates the control plane and serverless compute. The customer configures S3, IAM roles, jobs, tables, catalog privileges, and external clients. In this example, managed Iceberg files reside in the customer's S3 storage; users do not operate internal compute nodes directly. The products below are comparisons, not a claim of interoperability. The combination of contract validation and REST client access has not been tested. [Databricks architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
