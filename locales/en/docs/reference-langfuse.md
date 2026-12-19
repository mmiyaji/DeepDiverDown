# AI application observability with Langfuse <!-- ddd-anchor:langfuse-%E3%81%AB%E3%82%88%E3%82%8B-ai-%E3%82%A2%E3%83%97%E3%83%AA%E3%81%AE%E5%8F%AF%E8%A6%B3%E6%B8%AC%E6%80%A7 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Collect, store, evaluate, and investigate LLM and agent execution traces.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Applications send records of model calls and tool use. Web receives them, an asynchronous worker processes them, and observation data and settings are stored separately. Operators use the UI for investigation and evaluation.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Inputs and outputs can contain sensitive information. Verify retention, permissions, trace volume, and the failure and upgrade behavior of each store.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

A self-hosted Langfuse deployment combining Web and Worker with ClickHouse, PostgreSQL, Redis or Valkey, and S3-compatible blob storage. No particular cloud is assumed.

| Function | Component |
|---|---|
| AI application | Instrumented AI application |
| Trace intake and UI | Langfuse Web |
| Asynchronous processing | Langfuse Worker |
| Observation data | ClickHouse |
| Operators and evaluators | Operators and evaluators |
| Pending processing | Redis / Valkey |
| Settings and administrative data | PostgreSQL |
| Event and attachment storage | S3-compatible blob storage |

In this example the user runs Langfuse, ClickHouse, PostgreSQL, and Redis or Valkey on their own hosts. The S3-compatible storage provider and placement are unspecified; this does not imply Amazon S3. The user manages data, configuration, authentication, and backups. This is an untested example assembled from multiple sources, with no assumed AI model provider or execution location.

[Langfuse architecture](https://langfuse.com/handbook/product-engineering/architecture)、[Self-hosting infrastructure](https://langfuse.com/self-hosting/configuration/scaling)。

## 5. Example implementation: AWS EKS/Fargate and Langfuse v4 <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-eks-fargatelangfuse-v4 -->

This example uses the official Langfuse AWS Terraform module. It deploys Langfuse v4 Web and Worker to EKS Fargate with Helm chart v2. The in-cluster ClickHouse option shown here deploys the ClickHouse Kubernetes Operator and cert-manager and uses EFS for ClickHouse and Keeper persistence. When external ClickHouse is selected, the module does not create that operator, cert-manager, the in-cluster ClickHouse deployment, or its dedicated EFS file system. Langfuse v4 requires ClickHouse 25.12 or later.

| Functional role | Implementing component |
|---|---|
| AI application, operators, and evaluators | SDK-instrumented applications and web UI users connect through the ALB |
| Trace intake and UI | Langfuse Web Pod on Fargate |
| Asynchronous processing | Langfuse Worker Pod on Fargate |
| Observation data | ClickHouse on EKS, persisted to EFS alongside Keeper |
| Pending processing | ElastiCache for Redis |
| Settings and administrative data | Aurora PostgreSQL Serverless v2 |
| Event and attachment storage | Amazon S3 |

The EKS control plane is in an AWS-managed VPC; users can use the API and configure its exposure but do not directly access the control-plane servers. AWS operates Fargate and the underlying managed services; users manage their Pods, application settings, data, and permissions. Aurora, ElastiCache, S3, EFS, and ALB are independent services outside the EKS cluster. This topology combines official sources and has not been tested in this repository. Check supported versions, EFS settings, and recovery procedures before deployment.

Web stores events in S3 and sends their references to the Redis job queue. Worker reads the referenced S3 events and writes them to ClickHouse. Web uses ClickHouse to query observation data. EKS, Fargate, Aurora, ElastiCache, S3, and EFS are AWS managed services; the deployment operator manages Langfuse and ClickHouse upgrades, data recovery procedures, and monitoring. Langfuse core is MIT-licensed; some additional governance features require a commercial license.

- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [Langfuse AWS Terraform v4](https://langfuse.com/self-hosting/deployment/aws)
- [Langfuse platform architecture](https://langfuse.com/handbook/product-engineering/architecture)
- [ClickHouse requirements for Langfuse v4](https://langfuse.com/self-hosting/deployment/infrastructure/clickhouse)
- [Langfuse self-hosting license](https://langfuse.com/resources/engineering/clarifications)
