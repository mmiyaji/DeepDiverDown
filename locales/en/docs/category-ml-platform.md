# Comparing AI and machine learning platforms <!-- ddd-anchor:ai%E6%A9%9F%E6%A2%B0%E5%AD%A6%E7%BF%92%E5%9F%BA%E7%9B%A4%E3%81%AE%E9%81%95%E3%81%84 -->

This table compares feature stores. It does not include the Databricks diagrams from the same category.

| Aspect | Feast | Hopsworks |
| --- | --- | --- |
| Features | Feature store that uses features derived from order history for both **historical training retrieval (values as of past timestamps)** and **online lookup (the latest value by entity)** | A **feature-store-centered ML platform** with feature transformations defined in feature views |
| Data and execution models | The registry stores feature definitions. Historical retrieval queries existing offline data; materialization writes the latest values by entity to the online store, and the Feature Server serves them via an API. Model training and inference run separately. | **Feature groups** are tables with primary keys and event_time; **feature views** join them |
| Consistency and durability | Point-in-time joins prevent training from using future feature values. Rerun failed materializations; monitor freshness, missing values, and definition versions | The documented Kafka Stream API path delivers at least once. OnlineFS uses idempotent upserts and Hudi deduplicates to **handle replayed records**; this does not imply one atomic commit across both stores. |
| Scaling | Choose and combine offline storage, online storage, and execution backends. Redshift, DynamoDB, and SageMaker AI are an illustrative combination, not a verified deployment | Connect external tables in Snowflake, BigQuery, Redshift, or S3 as **external feature groups**. Uses Spark or Python jobs and KServe for deployment |
| Deployment and operations | Self-managed or deployed with AWS managed services | Serverless (beta), managed in the customer's cloud, or on premises |
| Best uses | Share historical features between training and low-latency inference | Use the same feature definitions and transformations for training and low-latency inference |
| Caveats | Point-in-time correctness, update latency, missing values, privileges, and high availability were not covered | The documented Python client write path uses the Stream API. Hudi describes that managed offline path, not external reads from sources such as Delta Lake. Check the Hopsworks version and feature-group configuration. |
| License | Apache-2.0, as stated in the official Feast repository. | AGPL-V3 |

Based on official documentation as of November 2026. Unverified details are marked as such.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Use historical features for both training and online inference → **Feast**
- Choose and combine existing stores and execution backends → **Feast**
- Share definitions and transformations between training and inference → **Hopsworks**
- Connect external tables such as Snowflake and BigQuery as features → **Hopsworks**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Feast components](https://docs.feast.dev/master/getting-started/components/overview)
- [Feature serving and inference in Feast](https://docs.feast.dev/getting-started/architecture/model-inference)
- [Hopsworks overview](https://docs.hopsworks.ai/latest/concepts/hopsworks/)
- [logicalclocks/hopsworks（GitHub）](https://github.com/logicalclocks/hopsworks)
- [Feast source and license](https://github.com/feast-dev/feast)
- [Hopsworks feature group write APIs](https://docs.hopsworks.ai/latest/concepts/fs/feature_group/write_apis/)
