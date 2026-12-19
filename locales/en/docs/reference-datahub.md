# The DataHub metadata platform <!-- ddd-anchor:datahub-%E3%81%AE%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E5%9F%BA%E7%9B%A4 -->

## 1. Asset identity and aspects <!-- ddd-anchor:1-%E3%82%A2%E3%82%BB%E3%83%83%E3%83%88%E8%AD%98%E5%88%A5%E3%81%A8-aspect -->

DataHub can represent tables, views, and streams as Datasets. A URN identifies an entity; aspects hold independently updated information such as its schema or owners. When ingesting from multiple sources, configure them so different ingestion paths do not assign different URNs to the same asset.

[DataHub Architecture Overview](https://docs.datahub.com/docs/architecture/architecture/)、[The Metadata Model](https://docs.datahub.com/docs/metadata-modeling/metadata-model)

## 2. Ingestion and indexing <!-- ddd-anchor:2-%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF%E3%81%A8%E7%B4%A2%E5%BC%95 -->

Connectors send source metadata as Metadata Change Proposals (MCPs). They can send them over HTTP to the metadata service (GMS) or via Kafka. The diagram shows HTTP ingestion. The service stores metadata and provides indexes for search and relationship lookup. Storage varies by aspect type.

[DataHub Architecture Overview](https://docs.datahub.com/docs/architecture/architecture/)、[Metadata Ingestion Architecture](https://docs.datahub.com/docs/architecture/metadata-ingestion)、[The Metadata Model](https://docs.datahub.com/docs/metadata-modeling/metadata-model)

## 3. Search, lineage, and owners <!-- ddd-anchor:3-%E6%A4%9C%E7%B4%A2%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8%E6%89%80%E6%9C%89%E8%80%85 -->

Users search by asset name or term, then inspect a Dataset’s owners, domain, and upstream and downstream relationships. Column-level coverage depends on the data source and ingestion path; check what was collected before assessing impact.

[The Metadata Model](https://docs.datahub.com/docs/metadata-modeling/metadata-model)、[About DataHub Lineage](https://docs.datahub.com/docs/features/feature-guides/lineage)、[Domains](https://docs.datahub.com/docs/domains)

## 4. Permissions for metadata operations <!-- ddd-anchor:4-%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%93%8D%E4%BD%9C%E6%A8%A9%E9%99%90 -->

Metadata policies combine resources, operations, and principals. Tags or terms can scope the resources covered. For example, owners can edit descriptions and stewards can edit classification tags. Access to the underlying data is governed by the source system.

[Access Policies](https://docs.datahub.com/docs/authorization/access-policies-guide)

## 5. Contracts and assertions <!-- ddd-anchor:5-%E5%A5%91%E7%B4%84%E3%81%A8-assertion -->

A data contract is associated with a Dataset and references assertions about schema, freshness, or quality. Verification occurs when assertions run and their results are reported. External tools can report those results. Execution in DataHub Cloud Observe depends on the platform, assertion type, and configuration.

[Data Contract Metamodel](https://archive.docs.datahub.com/docs/1.8.0/generated/metamodel/entities/datacontract)、[DataHub Cloud Observe Assertions](https://docs.datahub.com/docs/managed-datahub/observe/assertions)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

“Assess the impact of a column change” uses relationships ingested from sources such as dbt to identify downstream models and their owners. In “Verify a freshness contract,” an external check sends the result for an operator to review.

## 7. Example deployment: DataHub with Docker Compose <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bdatahub-%E3%81%AE-docker-compose -->

This self-managed DataHub example uses separate containers for MySQL, Elasticsearch, and the event broker.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Warehouse and transformation platform | Snowflake datasets and dbt models | Ingest schemas from Snowflake and transformation definitions and dependencies from dbt. |
| Quality and freshness checker | dbt test results | Ingest existing test results as assertions. |
| Users and owners | Analysts and asset owners | Inspect assets and verification results in a browser. |
| Ingestion connectors | DataHub Ingestion CLI | Run the source recipes and send metadata to GMS over HTTP. |
| Metadata API | datahub-gms | Handles entities, aspects, and relationships. |
| Search and asset UI | datahub-frontend-react | Provides search, asset details, and lineage. |
| Metadata store | MySQL | Stores versioned aspects. |
| Search and relationship indexes | Elasticsearch | Support search and relationship queries. |
| Added by the implementation | Kafka brokers | Supports metadata change processing and index updates. |

HTTP ingestion and Kafka-based change processing are separate paths. Adapt production authentication, persistent volumes, and redundancy to the deployment environment. Align asset identifier settings across dbt and the warehouse.

[Metadata Ingestion Architecture](https://docs.datahub.com/docs/architecture/metadata-ingestion)、[The Metadata Model](https://docs.datahub.com/docs/metadata-modeling/metadata-model)、[Data Contract Metamodel](https://archive.docs.datahub.com/docs/1.8.0/generated/metamodel/entities/datacontract)、[DataHub Docker Container Architecture](https://archive.docs.datahub.com/docs/1.2.0/architecture/docker-containers)


Run GMS, the frontend, MySQL, Kafka, Elasticsearch, and change-event consumers on a Docker Compose host. Snowflake and dbt are external ingestion sources, not components hosted there. This combination of Docker services, external connections, and component versions has not been tested together.

## 8. Example deployment: DataHub, RDS, MSK, and OpenSearch on Amazon EKS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-eks-%E4%B8%8A%E3%81%AE-datahubrdsmskopensearch -->

Deploy DataHub with Helm on EC2 nodes in EKS. Store aspects in RDS, process change events from MSK, and update the OpenSearch indexes.

| Function | Component |
| --- | --- |
| Metadata ingestion and verification results | Ingest warehouse and dbt metadata separately. Supply the appropriate artifacts to ingest dbt test definitions and run results as assertions. Ingestion does not rerun these tests. In DataHub Core 1.10.0, the connector can create a DataHub contract from an enforced dbt model contract on the dbt Dataset when `ingest_contracts: true` is enabled (off by default). It does not create a contract on the warehouse sibling and leaves independently authored contracts unchanged by default. This combination has not been tested. |
| API and UI | DataHub GMS and frontend on EKS. |
| Storage and search | Store aspects in RDS for MySQL and use the change log in MSK to update Amazon OpenSearch Service indexes. |

The user operates DataHub OSS and uses the managed RDS, MSK, and OpenSearch services. Match the DataHub Helm chart with supported datastore versions. Configure connectivity and credentials for MSK and a registry supported by the clients (self-managed Confluent Schema Registry in this example). DataHub’s AWS guide does not support using AWS Glue Schema Registry with Python-based ingestion or DataHub Actions. If using IAM authentication for OpenSearch, configure request signing and an IAM role for the pods. Use a dedicated MySQL account over TLS. Configure DataHub login and metadata permissions independently of backend access permissions.

Official documentation

- [DataHub deployment on AWS](https://docs.datahub.com/docs/deploy/aws)
- [DataHub deployment on Kubernetes](https://docs.datahub.com/docs/deploy/kubernetes)
- [DataHub dbt connector](https://docs.datahub.com/docs/generated/ingestion/sources/dbt)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/create-managed-node-group.html)

AWS operates the EKS control plane and the infrastructure for RDS, MSK, and OpenSearch. The user deploys through the Kubernetes API and configures nodes, DataHub, data, and permissions. The user does not directly manage the control-plane servers or the managed services’ hosts. This example combines official guidance; the DataHub, MSK, Schema Registry, and OpenSearch versions and authentication have not been tested together. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [DataHub dbt connector: contract and assertion ingestion](https://docs.datahub.com/docs/generated/ingestion/sources/dbt/#ingesting-dbt-contracts-as-datahub-data-contracts)
