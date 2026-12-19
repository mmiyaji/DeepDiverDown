# Basic Databricks architecture <!-- ddd-anchor:databricks-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Ingest external data, transform tables in storage, then query, serve, and analyze them under Unity Catalog governance.

Source: [Databricks reference architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference)

## 2. Source and ingestion <!-- ddd-anchor:2-source-%E3%81%A8-ingest -->
The reference architecture is organized into Source, Ingest, Transform, Query/Process, Serve, Analysis, and Storage lanes. Choose batch or streaming ingestion.

## 3. Storage and transformation <!-- ddd-anchor:3-storage-%E3%81%A8-transform -->
Store data and AI assets in object storage and prepare them with Spark or other compute. The table format and runtime depend on the deployment.

## 4. Governance and usage <!-- ddd-anchor:4-governance-%E3%81%A8%E5%88%A9%E7%94%A8 -->
Unity Catalog governs data and permits queries from Databricks SQL and other supported paths. Choose analytics and serving targets for the use case.

Source: [Databricks reference architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference)

## 5. Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
Follow ingestion and table preparation through Unity Catalog to analytics, external sharing, and model training. Explore processing boundaries and operational checks in the detailed diagrams.

| Diagram component | Detailed reference | What to observe |
|---|---|---|
| Lakeflow and ingestion | [Lakeflow CDC and data quality](reference-databricks-lakeflow.md) | Connect、Auto Loader、Spark Declarative Pipelines、Jobs |
| Unity Catalog | [Permissions, storage, and lineage](reference-databricks-unity-catalog.md) | Metastore, workspace, managed and external tables, and column lineage |
| Databricks SQL | [Query profiles, Photon, and caching](reference-databricks-sql-performance.md) | SQL Warehouse, Photon, result and disk caches, and Query Profile |
| Delta tables | [Liquid clustering, deletion vectors, and file pruning](reference-databricks-liquid-clustering-internals.md) | Clustering, logical row deletion, pruning with statistics and runtime keys |
| Stateful streaming | [RocksDB state and checkpoints](reference-databricks-streaming-state-internals.md) | RocksDB, changelogs, and recovery after a failure |
| OpenSharing | [Connections and revocation for sharing](reference-databricks-open-sharing.md) | Sharing paths for Databricks and external clients |
| MLflow and Model Serving | [Model versioning](reference-databricks-mlflow-serving.md) | Training tracking, Unity Catalog registration, and inference deployment |
| AI Search | [Index updates and retrieval](reference-databricks-ai-search.md) | Delta Sync, embeddings, retrieval, and access permissions |

## 6. References <!-- ddd-anchor:6-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Databricks reference architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference)
- [Lakebase](https://docs.databricks.com/aws/en/oltp/)

## 7. Data sharing <!-- ddd-anchor:7-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E5%85%B1%E6%9C%89 -->

Place partner-facing order aggregates in an OpenSharing share and configure recipients and access scope. Supported authentication methods and asset types differ between Databricks recipients and external clients. [OpenSharing](https://docs.databricks.com/aws/en/opensharing)

## 8. Machine learning and deployment <!-- ddd-anchor:8-%E6%A9%9F%E6%A2%B0%E5%AD%A6%E7%BF%92%E3%81%A8%E9%85%8D%E5%82%99 -->

Train on prepared tables and track experiments and artifacts with MLflow. Register the selected model as a version in Unity Catalog and, if needed, deploy an explicit version to Model Serving. [Model lifecycle](https://docs.databricks.com/aws/en/machine-learning/manage-model-lifecycle/) · [Model Serving](https://docs.databricks.com/aws/en/machine-learning/model-serving/)

## 9. Example implementation: orders lakehouse on Databricks on AWS <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8B-databricks-on-aws-%E3%81%AE%E6%B3%A8%E6%96%87%E3%83%AC%E3%82%A4%E3%82%AF%E3%83%8F%E3%82%A6%E3%82%B9 -->

Register an S3 landing area and use a Databricks workspace as the operating unit for ingestion, BI, sharing, and model deployment.

| Function | Component | Configuration and artifacts |
|---|---|---|
| External data source | Arriving files in Amazon S3 | Put input files in source-specific prefixes. |
| Incremental ingestion, transformation, and data quality | Lakeflow Spark Declarative Pipelines | Discover arriving files with Auto Loader and apply quality rules in a downstream stage of the same pipeline. |
| Object storage | Delta table storage | Managed table storage follows catalog configuration. |
| Permissions and lineage catalog | Unity Catalog | Manage permissions, data namespaces, and lineage. |
| SQL query compute | Databricks SQL Warehouse | Serve order aggregates. |
| Analytics consumers | Databricks dashboard | Display SQL Warehouse aggregates. |
| Share data with a separate organization | OpenSharing share and recipient | Manage shared assets and recipients. |
| Model registration and deployment | MLflow and Model Serving | Register model artifacts and deploy an approved version. |

Separate the landing files' external location from storage for prepared managed Delta tables. Grant BI, sharing, and model-deployment privileges according to usage.

Sources: [Databricks reference architectures](https://docs.databricks.com/aws/en/lakehouse-architecture/reference), [OpenSharing](https://docs.databricks.com/aws/en/opensharing), [Model Serving](https://docs.databricks.com/aws/en/machine-learning/model-serving/), [Databricks S3 external locations](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/s3), and [Auto Loader](https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader/)


### Authentication and model deployment boundaries <!-- ddd-anchor:%E8%AA%8D%E8%A8%BC%E3%81%A8%E3%83%A2%E3%83%87%E3%83%AB%E9%85%8D%E5%82%99%E3%81%AE%E5%A2%83%E7%95%8C -->

Define S3 access through an AWS IAM role, then associate it with a Databricks storage credential and Unity Catalog external location. These are settings in separate services. MLflow tracks training, Unity Catalog manages model versions, and the Model Serving endpoint runs inference. Tracking an experiment does not deploy an endpoint.

| Additional configuration and execution | Component |
| --- | --- |
| Storage permissions | AWS IAM role |
| Register the S3 path | Unity Catalog external location and storage credential |
| Training runs and model versions | MLflow and Unity Catalog |
| Inference runtime | Databricks Model Serving |

[Unity Catalog external location](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/s3), [Model Serving](https://docs.databricks.com/aws/en/machine-learning/model-serving/).

This example uses serverless compute for pipelines and SQL Warehouse, and classic compute on EC2 in the customer's AWS account for training. Databricks operates the control plane and serverless compute plane. Users configure workspaces, pipelines, SQL warehouses, clusters, models, and permissions without operating serverless hosts. Unity Catalog managed tables are logical objects; data files reside in customer-configured S3 managed storage in this example. The configuration and versions shown combine official sources and were not tested together. [Databricks networking architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)

## Additional note: November 2026 <!-- ddd-anchor:%E8%A3%9C%E8%B6%B32026-%E5%B9%B4-11-%E6%9C%88%E6%99%82%E7%82%B9 -->

Lakebase is managed Postgres built into Databricks for OLTP applications alongside lakehouse data. The AWS release notes announce Lakebase general availability on January 22, 2026. Check availability for individual features, regions, and cloud platforms separately. This diagram covers analytics, sharing, and ML paths, not Lakebase.
