# Agent memory with Hindsight <!-- ddd-anchor:hindsight-%E3%81%AE%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E8%A8%98%E6%86%B6 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Store and retrieve agent memory using retain, recall, and reflect.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

An agent passes memory to retain, which extracts and stores facts. Recall searches for relevant memory; reflect uses memory to formulate an answer.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Consider extraction errors, access scope, personal data, deletion, storage, and model costs. Reflect and recall perform different tasks.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

This example uses a self-hosted Hindsight API, an external PostgreSQL database, and a configured model. It does not assume Enterprise-only Memlake or Cloud features.

| Function | Component |
|---|---|
| Agent | Agent using Hindsight |
| Memory ingestion | Hindsight retain |
| Memory storage | PostgreSQL memory data |
| Memory retrieval | Hindsight recall |
| Memory-based response | Hindsight reflect |
| Extraction and response model | Configured LLM |

The Hindsight API and PostgreSQL run on separate user-managed hosts. The user manages data, backups, configuration, and the model connection. No model provider was selected. This example combines sources and was not tested.

[Hindsight](https://github.com/vectorize-io/hindsight)、[Recall and reflect](https://hindsight.vectorize.io/blog/2026/07/24/recall-vs-reflect)。

## 5. Example: Hindsight on Amazon EKS with RDS for PostgreSQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ekshindsightrds-for-postgresql -->

The Hindsight OSS Helm chart places the API on EC2 managed worker nodes in Amazon EKS. The example disables the chart's bundled PostgreSQL and uses external RDS for PostgreSQL with pgvector. It uses synchronous calls without a dedicated worker pod.

| Functional role | Implementing component |
|---|---|
| Agent | External app using the Hindsight SDK to call the API |
| Ingestion, retrieval, and responses | The retain, recall, and reflect Hindsight API operations |
| Memory and index persistence | RDS for PostgreSQL 15 or later and pgvector 0.5.0 or later |
| Model for extraction and responses | External OpenAI API |
| Embedding and reranking | Models loaded in the API process with the compatible Hindsight full image |

The EKS control plane runs in an AWS-managed VPC. The user controls Kubernetes API access and exposure but cannot access the servers directly. AWS operates RDS infrastructure; the user manages database data, access, and configuration. The OpenAI API is outside the AWS account. This example combines official sources and was not tested. Verify the Hindsight, model, RDS extension, and Helm versions, plus connectivity and recovery.

Check that the selected RDS engine supports `vector` and enable it in the Hindsight database. AWS operates Kubernetes and database infrastructure, while the operator manages Hindsight configuration, model connectivity, upgrades, and recovery procedures. This example uses the MIT-licensed self-hosted Hindsight distribution.

- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [Hindsight installation](https://hindsight.vectorize.io/developer/installation)
- [Hindsight storage requirements](https://github.com/vectorize-io/hindsight/blob/main/hindsight-docs/docs/developer/storage.md)
- [Hindsight models](https://hindsight.vectorize.io/developer/models)
- [Hindsight self-hosted licensing](https://hindsight.vectorize.io/cloud-enterprise/overview)
- [RDS for PostgreSQL extension versions](https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-extensions.html)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
