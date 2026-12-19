# The OpenMetadata metadata platform <!-- ddd-anchor:openmetadata-%E3%81%AE%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E5%9F%BA%E7%9B%A4 -->

## 1. Ingestion, storage, and search <!-- ddd-anchor:1-%E5%8F%8E%E9%9B%86%E4%BF%9D%E5%AD%98%E6%A4%9C%E7%B4%A2 -->

Ingestion workflows collect metadata from external sources and register it through the OpenMetadata Server API. The server stores the catalog in MySQL or PostgreSQL and updates the search engine’s indexes. The diagram uses Elasticsearch.

[Docker Deployment Architecture](https://docs.open-metadata.org/v1.12.x/deployment/docker)、[System and Components](https://docs.open-metadata.org/v1.12.x/developers/architecture/code-layout)

## 2. Glossary, classification, and ownership <!-- ddd-anchor:2-%E7%94%A8%E8%AA%9E%E9%9B%86%E5%88%86%E9%A1%9E%E6%89%80%E6%9C%89%E8%80%85 -->

A glossary standardizes business terms and definitions. Classification tags describe assets, for example whether they contain personal information or how critical they are. Users can narrow results by owner or tag and compare asset descriptions and schemas.

[Data Discovery](https://docs.open-metadata.org/v1.12.x/how-to-guides/data-discovery/discover)、[Data Governance](https://docs.open-metadata.org/v1.12.x/how-to-guides/data-governance)

## 3. Table- and column-level lineage <!-- ddd-anchor:3-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E5%88%97%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8 -->

Record relationships between assets such as pipelines, databases, and dashboards so users can trace upstream and downstream dependencies. Supported ingestion paths can collect column lineage; authorized staff can manually add missing relationships.

[Column-Level Lineage](https://docs.open-metadata.org/v1.12.x/how-to-guides/data-lineage/column)

## 4. Roles and policies <!-- ddd-anchor:4-%E3%83%AD%E3%83%BC%E3%83%AB%E3%81%A8%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC -->

Catalog permissions can use team membership and roles along with conditions such as asset ownership or tags. For example, restrict changes to personal-information tags to stewards. Access to the underlying data is authorized by the source system.

[Data Governance](https://docs.open-metadata.org/v1.12.x/how-to-guides/data-governance)、[Roles and Policies](https://docs.open-metadata.org/v1.12.x/how-to-guides/admin-guide/roles-policies/authorization)

## 5. Defining and validating data contracts <!-- ddd-anchor:5-%E3%83%87%E3%83%BC%E3%82%BF%E5%A5%91%E7%B4%84%E3%81%AE%E5%AE%9A%E7%BE%A9%E3%81%A8%E6%A4%9C%E8%A8%BC -->

Use a contract to define expected schema, semantics, quality, and service levels for an asset. Which elements can be validated depends on the asset type and configuration. Run validation and inspect the results through the API or UI. Supported fields can be imported or exported in Open Data Contract Standard (ODCS) 3.1 format. Not every field or quality rule maps, and declaring an SLA does not itself enforce it on the underlying data.

[Creating Data Contracts](https://docs.open-metadata.org/v1.12.x/how-to-guides/data-contracts/spec)、[Data Contracts API](https://docs.open-metadata.org/v1.12.x/api-reference/data-contracts)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

“Assess the downstream impact of a column containing personal information” shows how to inspect tags, owners, and downstream reports for `customer_email`. “Validate a contract for a published table” shows how to record schema requirements and review validation results.

## 7. Example deployment: OpenMetadata with Docker Compose <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bopenmetadata-%E3%81%AE-docker-compose -->

Use separate containers for OpenMetadata Server, Airflow for ingestion, PostgreSQL, and Elasticsearch. Ingest metadata for a BigQuery orders table and a Looker dashboard that uses it.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Database and BI | BigQuery | Provides table metadata and query logs for lineage. |
| Database and BI | Looker | Retrieve dashboards, charts, and LookML Explores through the API. |
| Data team | Data steward | Manages classification and contracts. |
| Data consumers | Catalog users | Search for assets and dependencies. |
| Metadata and lineage ingestion | OpenMetadata ingestion container | Run BigQuery and Looker connectors separately. Specify which database service the Looker ingestion should reference. |
| Metadata API, search, lineage UI, data contracts, and validation | OpenMetadata Server（API・Web） | Provides the API and search UI, contract retrieval, and validation. |
| Metadata database | PostgreSQL | Stores catalog entities and relationships. |
| Search engine | Elasticsearch | Indexes the catalog. |
| Added by the implementation | Airflow scheduler | Starts ingestion workflows. |
| Added by the implementation | LookML files on GitHub | Grant read access to the repository to collect relationships between LookML views and source tables. |

BigQuery lineage coverage depends on available query logs and connector permissions. In this example, tracing Looker to source tables requires reading LookML from GitHub, with references expressed in `sql_table_name` or as plain SQL in `derived_table`. LookML Liquid variables are not supported for this lineage. Whether individual columns can be traced to the report depends on the granularity of the relationships collected. Use matching versions of the server and ingestion container.

[Docker Deployment Architecture](https://docs.open-metadata.org/v1.12.x/deployment/docker), [Data Contracts API](https://docs.open-metadata.org/v1.12.x/api-reference/data-contracts), [OpenMetadata Docker Quickstart](https://docs.open-metadata.org/v1.12.x/quick-start/local-docker-deployment), [BigQuery connector](https://docs.open-metadata.org/v2.0.x/connectors/database/bigquery), [Looker connector](https://docs.open-metadata.org/v2.0.x/connectors/dashboard/looker), [OpenMetadata lineage ingestion](https://docs.open-metadata.org/v2.0.x/connectors/ingestion/lineage)


Run OpenMetadata, Airflow, PostgreSQL, and Elasticsearch on a Docker Compose host. BigQuery, Looker, and GitHub are external endpoints, each requiring authentication and network access. This example combines official guidance; connector and server versions and live external connections have not been tested together.

## 8. Example deployment: OpenMetadata, RDS, and OpenSearch on Amazon EKS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-eks-%E4%B8%8A%E3%81%AE-openmetadatardsopensearch -->

Example Helm deployment with native Kubernetes ingestion enabled. Ingestion runs in Kubernetes Jobs managed by the OMJob Operator; RDS and OpenSearch are dependencies outside the cluster.

| Function | Component |
| --- | --- |
| Ingestion | OMJob Operator on EKS and Kubernetes Jobs that run the connectors. |
| API, UI, and data contracts | OpenMetadata Server. Queries quality-check results and evaluates contract conditions. |
| Persistence and search | RDS for MySQL stores metadata, and OpenSearch stores the search index. |

Operate OpenMetadata on your EKS cluster and use AWS managed services for RDS and OpenSearch. Pin compatible versions of the server, Operator, and ingestion image, and verify database and search engine compatibility for the selected release and configuration. Set up dedicated database and OpenSearch users, TLS, and Kubernetes Secrets. Configure OpenMetadata login, staff roles, and ingestion bot API tokens separately from storage authentication. Record contract results in the catalog. The source platforms control access to the underlying data.

Official documentation

- [OpenMetadata deployment on AWS EKS](https://docs.open-metadata.org/v2.1.x/deployment/kubernetes/eks)
- [OpenMetadata Kubernetes Orchestrator](https://docs.open-metadata.org/v1.12.x/deployment/ingestion/kubernetes)
- [OpenMetadata Data Contracts API](https://docs.open-metadata.org/v1.12.x/api-reference/data-contracts)
- [OpenMetadata upgrade on Kubernetes](https://docs.open-metadata.org/v1.12.x/deployment/upgrade/kubernetes)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/create-managed-node-group.html)

AWS operates the EKS control plane and the infrastructure for RDS and OpenSearch. Users configure Kubernetes API access, nodes, the OpenMetadata deployment, data, and permissions. They do not directly manage control-plane servers or managed service hosts. The OpenMetadata v2.1.x EKS guide supports either RDS for MySQL 8 or later or RDS for PostgreSQL 15 or later, with Amazon OpenSearch 3.x (minimum 3.4.0). This deployment combination has not been tested. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [OpenMetadata official Helm chart](https://github.com/open-metadata/openmetadata-helm-charts/tree/main/charts/openmetadata)
- [OpenMetadata official AWS Terraform module](https://registry.terraform.io/modules/open-metadata/openmetadata/aws)
- [ODCS 3.1 support in OpenMetadata](https://open-metadata.org/blog/announcing-openmetadata-1-12)
