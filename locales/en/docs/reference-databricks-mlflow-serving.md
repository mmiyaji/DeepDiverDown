# Versioning with Databricks MLflow and Model Serving <!-- ddd-anchor:databricks-mlflow-%E3%81%A8-model-serving-%E3%81%AE%E7%89%88%E7%AE%A1%E7%90%86 -->

## 1. Example scenario <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90 -->

Follow an order-delay prediction model from training to the version running in production. Accuracy targets and requirements are example-specific and are not assumed here.

## 2. Training and tracking <!-- ddd-anchor:2-%E5%AD%A6%E7%BF%92%E3%81%A8%E8%BF%BD%E8%B7%A1 -->

Use MLflow to record training data, parameters, metrics, and artifacts. Identify the run that produced a model before registration and evaluation.

## 3. Registration and promotion <!-- ddd-anchor:3-%E7%99%BB%E9%8C%B2%E3%81%A8%E6%98%87%E6%A0%BC -->

Use the Unity Catalog model registry to manage names and versions. An alias is a movable reference that selects one version. During promotion, verify that the alias target matches the version selected for deployment.

## 4. Deployment and rollback <!-- ddd-anchor:4-%E9%85%8D%E5%82%99%E3%81%A8%E5%88%87%E3%82%8A%E6%88%BB%E3%81%97 -->

Configure the registered version on a custom Model Serving endpoint and expose the invocation endpoint. During rollback, select an older version and verify the configuration actually running. An alias change alone does not prove deployment succeeded.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Publish a validated prediction model**: train on order data and record its experiment. Verify that the registered version matches the approved version. Deploy that version and check its requests and responses.
- **Roll back after a problem with the new version**: inspect inference results and identify the running version. Select the older version and change the endpoint deployment configuration. Verify results after the rollback.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Logging models with MLflow](https://docs.databricks.com/aws/en/mlflow/models)
- [Unity Catalog model lifecycle](https://docs.databricks.com/aws/en/machine-learning/manage-model-lifecycle/)
- [Creating a Model Serving endpoint](https://docs.databricks.com/aws/en/machine-learning/model-serving/create-manage-serving-endpoints)

## 5. Example: online deployment of a Unity Catalog model <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-unity-catalog-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E3%82%AA%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E9%85%8D%E5%82%99 -->

Select an approved version from experiment results and have the order application call a Databricks custom model endpoint.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Orders table for training | Training table in Unity Catalog | Read features as of each order's timestamp. |
| Training job, experiment records, and model artifacts | Lakeflow Jobs、Databricks Runtime ML、MLflow Experiment | Training runs on classic compute in the customer's AWS account. Databricks manages experiment metadata; artifacts are stored in S3 through a Unity Catalog Volume. |
| Model version registry | Registered model in Unity Catalog | Register the selected artifact as a new model version. |
| Verification and deployment job | Model deployment job | Provide the model name and approved version to the endpoint configuration. |
| Online inference endpoint | Databricks Model Serving | Runs the configured Unity Catalog model on Databricks-managed serverless compute. |
| Order application | Order application's endpoint client | Calls the inference API and retrieves the score. |

The training identity can read the training table and use the artifact Volume, and the experiment specifies the Volume path. The deployment job specifies the approved version. The endpoint creator needs model access and deployment permissions. The order app uses a separate service principal with OAuth M2M and `CAN QUERY` on the endpoint.

- [Classic compute placement](https://docs.databricks.com/aws/en/compute/use-compute)
- [MLflow experiment artifacts and Volumes](https://docs.databricks.com/aws/en/mlflow/experiments)
- [Model Serving endpoint permissions](https://docs.databricks.com/aws/en/machine-learning/model-serving/manage-serving-endpoints)
- [OAuth M2M](https://docs.databricks.com/aws/en/dev-tools/auth/oauth-m2m)

Sources: [Logging models with MLflow](https://docs.databricks.com/aws/en/mlflow/models), [Unity Catalog model lifecycle](https://docs.databricks.com/aws/en/machine-learning/manage-model-lifecycle/), [Create Model Serving endpoints](https://docs.databricks.com/aws/en/machine-learning/model-serving/create-manage-serving-endpoints), and [Query serving endpoints for custom models](https://docs.databricks.com/aws/en/machine-learning/model-serving/score-custom-model-endpoints)

Training uses classic compute in the customer's AWS account. Inference uses Databricks-managed Model Serving compute. In this example, training table and artifact files are in managed S3 storage in the customer's account. The deployment job calls an API from a user-provided runner whose location is unspecified. The user controls training code, versions, endpoint configuration, and permissions and does not operate internal serverless nodes. This example combines official sources and has not been verified for the illustrated versions or topology. [Databricks architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)
