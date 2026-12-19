# Feast feature store and online inference <!-- ddd-anchor:feast-%E3%81%AE%E7%89%B9%E5%BE%B4%E9%87%8F%E3%82%B9%E3%83%88%E3%82%A2%E3%81%A8%E3%82%AA%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E6%8E%A8%E8%AB%96 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Example that derives features from order records for training and prediction at order time. Follow feature timestamps and freshness.

## 2. Processing <!-- ddd-anchor:2-%E5%87%A6%E7%90%86 -->

A feature pipeline prepares order records. Register feature definitions and retrieve training data from historical features. Training uses values appropriate to each historical observation. A materialization job writes features to the online store. The inference service retrieves the latest available values for an entity when an order arrives. An external model server handles model deployment.

## 3. Operations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8 -->

Avoid including future information about the prediction target in training data. Check update lag, missing features, definition versions, and model-feature compatibility. Design access controls, inference latency targets, and recovery after failed updates.

## 4. Example: Feast with a model server <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bfeast-%E3%81%A8%E3%83%A2%E3%83%87%E3%83%AB%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC -->

Combines the Feast registry, offline store, materialization job, online store, and external model server. Select the actual stores and runtime for the deployment.

| Function | Component |
|---|---|
| History and feature generation | Batch order data and Spark or SQL |
| Feature definitions and training | Feast registry and training pipeline |
| Online-store updates | Feast materialization job |
| Feature serving | Feast online store and Feature Server |
| Inference | Feature retrieval, model server, and order application |

The user selects and manages runtime platforms for Feast, feature definitions, training, and inference, plus the online and offline stores. No provider, product, hosting location, or cloud is assumed. This untested example combines official sources. Verify point-in-time joins, permissions, and recovery before adoption.

Official documentation: [Feast components](https://docs.feast.dev/master/getting-started/components/overview) and [feature serving and inference](https://docs.feast.dev/getting-started/architecture/model-inference).


## 5. Example: Feast, Amazon Redshift, DynamoDB, and SageMaker AI <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bfeastamazon-redshiftdynamodbsagemaker-ai -->

Feast runs historical retrieval and online lookups on ECS on Fargate, using Redshift and DynamoDB. SageMaker AI handles model training and inference.

| Function | Component |
| --- | --- |
| Feature generation and historical data | Raw orders in S3, Spark ETL on Glue, and historical tables in Redshift |
| Feature definitions | Feast file registry in S3. |
| Training and model | Feast on ECS retrieves the point-in-time join results from Redshift as a dataframe or similar result. Application code writes the training dataset to S3 separately from Redshift Offline Store staging; this is not a native Feast export to S3. SageMaker AI trains on the saved dataset. |
| Online materialization and inference | Feast materializes features to DynamoDB. The inference API reads materialized values for the key and passes them to SageMaker AI. Reads are eventually consistent by default and may not immediately see the latest materialized write. Materialization itself can also lag behind updates to the source data. |

AWS operates Fargate and related managed service infrastructure. The user manages Feast configuration, tasks, model, data, and permissions. Historical extraction, materialization, and inference API are separate tasks or services. The user does not access Fargate hosts directly. This example combines official sources and was not tested. Verify compatible versions, network connectivity, job launch, and recovery before adoption.

Confirm support for the Redshift, DynamoDB, and S3 registry combination in the Feast release. Separate Redshift offline-store staging, temporary Glue storage, training data, and model artifacts. Use distinct ECS task roles for registry access, historical export, online materialization, and inference. Redshift, Glue, and SageMaker AI each need access to their own S3 locations.

Official documentation

- [Fargate security](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-security-considerations.html)
- [Feast AWS provider](https://docs.feast.dev/reference/providers/amazon-web-services)
- [Feast Redshift Offline Store](https://docs.feast.dev/reference/offline-stores/redshift)
- [Feast DynamoDB Online Store](https://docs.feast.dev/v0.58-branch/reference/online-stores/dynamodb)
- [Feast Registry](https://docs.feast.dev/v0.28-branch/getting-started/concepts/registry)
- [AWS Glue and Redshift connections](https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-connect-redshift-home.html)
- [SageMaker AI training data](https://docs.aws.amazon.com/sagemaker/latest/dg/model-access-training-data.html)
- [SageMaker AI real-time inference](https://docs.aws.amazon.com/sagemaker/latest/dg/realtime-endpoints-test-endpoints.html)
- [ECS standalone tasks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/standalone-tasks.html)
