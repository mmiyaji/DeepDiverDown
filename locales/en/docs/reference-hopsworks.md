# Hopsworks feature store (feature groups, online and offline stores, write paths, and feature views). <!-- ddd-anchor:hopsworks-%E3%81%AE%E7%89%B9%E5%BE%B4%E9%87%8F%E3%82%B9%E3%83%88%E3%82%A2%E3%83%95%E3%82%A3%E3%83%BC%E3%83%81%E3%83%A3%E3%83%BC%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E3%82%AA%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E3%82%AA%E3%83%95%E3%83%A9%E3%82%A4%E3%83%B3%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E7%B5%8C%E8%B7%AF%E3%83%95%E3%82%A3%E3%83%BC%E3%83%81%E3%83%A3%E3%83%BC%E3%83%93%E3%83%A5%E3%83%BC -->

Sources accessed November 28, 2026: official Hopsworks documentation (shown as the latest, although the page includes a notice saying it is not the latest) and the GitHub README.

## 1. Overview, licensing, and deployment options <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9%E6%8F%90%E4%BE%9B%E5%BD%A2%E6%85%8B -->

Hopsworks is an ML platform centered on a feature store that can also be used on its own. It uses KServe to deploy models, and its model registry is designed for KServe. Its vector-search indexes are based on OpenSearch k-NN. It provides multi-tenant projects, versioning and lineage for ML assets, and data sharing across projects. It also includes a data science environment with Jupyter, Python and Spark jobs, Airflow, and Git integration.

The GitHub README lists AGPL-V3 as the license. It lists three deployment options: serverless (beta, app.hopsworks.ai), Managed Hopsworks running in the user's AWS, Azure, or GCP environment, and on-premises deployment on user-owned hardware. The minimum on-premises requirements are CentOS/RHEL 8.x or Ubuntu 22.04, 32 GB RAM, 8 CPUs, and 100 GB of free disk space. The README also says it can run in air-gapped data centers. Paid commercial plan details were not verified.

- [Hopsworks overview](https://docs.hopsworks.ai/latest/concepts/hopsworks/)
- [logicalclocks/hopsworks（GitHub）](https://github.com/logicalclocks/hopsworks)

## 2. Feature groups and online/offline stores <!-- ddd-anchor:2-%E3%83%95%E3%82%A3%E3%83%BC%E3%83%81%E3%83%A3%E3%83%BC%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E3%81%A8%E3%82%AA%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E3%82%AA%E3%83%95%E3%83%A9%E3%82%A4%E3%83%B3%E3%81%AE%E3%82%B9%E3%83%88%E3%82%A2 -->

A feature group is a feature table with a primary key and optionally event_time, a partition key, and foreign keys to other groups. These are indexing columns, not features selected for the model. The group stores values before transformation; feature views handle transformations later.

The online store uses RonDB and defaults to keeping only each entity's latest values. Adding event_time and a TTL allows multiple rows per entity. Groups with an embedding column can have a vector index. The offline store retains history for training datasets and batch inference. Data normally lives in Hopsworks but can also reside on external file systems through data sources. External tables (such as Snowflake, BigQuery, Redshift, or S3) can be connected as read-only external feature groups; they cannot be ingested into or updated through that interface. Queries run at read time.

The write API documentation uses Hudi for the offline write paths shown here. The overview diagram also labels Delta, but verify the deployment and version before assuming a storage format for the entire offline store.

- [Feature group overview](https://docs.hopsworks.ai/latest/concepts/fs/feature_group/fg_overview/)
- [External feature groups](https://docs.hopsworks.ai/latest/concepts/fs/feature_group/external_fg/)

## 3. Write paths <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E7%B5%8C%E8%B7%AF -->

There are three write APIs. The Stream API (Python and Spark) writes to a Kafka topic first. Hopsworks updates the online store through OnlineFS and writes the offline store through Hudi DeltaStreamer jobs. Kafka delivers at least once; the official documentation describes idempotent online upserts and offline deduplication. These are per-path duplicate-handling mechanisms, not evidence of an atomic commit across both stores. This is the only write path for Python clients and is also recommended for Spark to keep online and offline features consistent.

The Batch API (Spark only) bypasses Kafka and uses the HDFS API to write directly to Hudi tables in Hopsworks. This suits large backfills. Spark clients must be able to reach Hopsworks data nodes. The Connector API connects external tables as offline feature groups without ingesting their data. Flink support was not documented in the sources checked.

- [Write APIs](https://docs.hopsworks.ai/latest/concepts/fs/feature_group/write_apis/)

## 4. Feature views and inference <!-- ddd-anchor:4-%E3%83%95%E3%82%A3%E3%83%BC%E3%83%81%E3%83%A3%E3%83%BC%E3%83%93%E3%83%A5%E3%83%BC%E3%81%A8%E6%8E%A8%E8%AB%96 -->

A feature view is a logical entry point that joins features from multiple feature groups. It joins along foreign keys from a root feature group (the group containing labels in supervised learning). The view has no primary key of its own and uses foreign keys from the label group as serving keys. Training data can be split into training, validation, and test sets; extra filtering applies only to the training data. Online lookups return a vector of the latest feature values for the serving key.

Transformation functions are attached to individual features, and training and inference use the same transformation, including values fitted to training-data statistics. Feature groups keep pre-transformation values so each view can transform them differently. The official offline API describes point-in-time joins using event_time: join the latest feature value that is no newer than the observation timestamp used for training.

- [Feature view overview](https://docs.hopsworks.ai/latest/concepts/fs/feature_view/fv_overview/)

## 5. Model registration and deployment <!-- ddd-anchor:5-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%99%BB%E9%8C%B2%E3%81%A8%E9%85%8D%E5%82%99 -->

Trained models are registered in the model registry and deployed with KServe. Inference requests can be logged to Kafka, and model metrics can be viewed in Grafana and Prometheus. The overview diagram shows both online and batch inference. Detailed batch inference procedures were not verified.

## 6. Example implementation: self-managed Hopsworks on Linux (open-source edition) <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-linux-%E4%B8%8A%E3%81%AE-hopsworksoss-%E7%89%88 -->

| Function | Component |
| --- | --- |
| Feature pipeline | Spark and Python jobs on Hopsworks |
| Write intermediary | Kafka |
| Online-store updates | OnlineFS |
| Offline-store updates | Hudi DeltaStreamer job |
| Online store | RonDB |
| Offline store | Hudi table |
| Training data and vector retrieval | Feature View API |
| Training | Training job |
| Model deployment | Model registry and KServe |

The operator runs Hopsworks and its infrastructure on their own servers. This is a representative example based on official documentation, not a customer case or a tested deployment. Node counts, component placement, and the role of HopsFS were not verified.

## 7. Example implementation: Managed Hopsworks in the user's cloud account <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E5%88%A9%E7%94%A8%E8%80%85%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E3%82%A2%E3%82%AB%E3%82%A6%E3%83%B3%E3%83%88%E4%B8%8A%E3%81%AE-managed-hopsworks -->

The README says Managed Hopsworks runs in users' AWS, Azure, or GCP environments. The diagram uses AWS as a representative example and depicts the same component roles as the self-managed example. Mappings to specific cloud services (such as Kubernetes and storage) and the division of operational responsibility between the vendor and user were not documented in the sources checked.
