# Analytics Agent Using Metrics and Documents <!-- ddd-anchor:%E6%8C%87%E6%A8%99%E3%81%A8%E6%96%87%E6%9B%B8%E3%82%92%E4%BD%BF%E3%81%86%E5%88%86%E6%9E%90%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This example aggregates sales and return rates, retrieves documents about why items were returned, and answers with numbers and sources. Verify user permissions, metric definitions, and search scope.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The agent checks authentication and authorization when it receives a question. The metric definitions and queries aggregate analytics data, while document search returns relevant documents and their sources from an index. The agent includes the reporting period and sources in its answer and observes execution. Evaluators check figures, sources, access controls, and failure outcomes.

dbt Semantic Layer provides metric definitions and interfaces for querying them. A separate search tool retrieves documents. Design how both tools receive user identity and access constraints for the chosen environment.

## 3. Evaluation and Operations <!-- ddd-anchor:3-%E8%A9%95%E4%BE%A1%E3%81%A8%E9%81%8B%E7%94%A8 -->

Evaluate the reporting period, agreement between metric definitions and numbers, relevance of search results, and whether the answer contains only material the user can access. Treat retrieved content as external data, not instructions to run unconditionally. Logs may contain questions and search results, so define what is logged and for how long. For external actions, design execution identity, approval, and duplicate prevention on retries.

See [Storage Strategy for AI Agent Infrastructure](reference-agent-storage-strategy.md) for storage and recovery of execution state, memory, the search index, and execution logs.

## 4. Implementation Example: An Agent on ECS with dbt and Databricks <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Becs-%E4%B8%8A%E3%81%AE%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88dbtdatabricks -->

A conceptual example combining separate services. The agent application queries metrics through dbt Semantic Layer and calls a Databricks AI Search tool. Configure authentication, authorization, networking, and service integration for the target environment.

| Function | Example Components |
|---|---|
| Questions and answers | User Analytics Interface and Agent Application |
| User and Tool Permissions | Application Authentication and Authorization |
| Metrics and Data | dbt Semantic Layer and Analytics Warehouse |
| Document search | Databricks AI Search Tool and Index, with Documents in a Delta Table |
| Execution Observability and Evaluation | OpenTelemetry Collector, Tracing Backend, and Evaluator |
| Log Management | Logging and retention policy |

References: [dbt Semantic Layer](https://docs.getdbt.com/docs/use-dbt-semantic-layer/dbt-sl), [Databricks Agent Search Tools](https://docs.databricks.com/gcp/en/agents/custom-agents/unstructured-retrieval-tools), [AI Search Indexes](https://docs.databricks.com/aws/en/ai-search/ai-search), and [OpenTelemetry Observability for AI Agents](https://opentelemetry.io/blog/2025/ai-agent-observability/).


### Runtime Infrastructure <!-- ddd-anchor:%E5%85%B7%E4%BD%93%E7%9A%84%E3%81%AA%E5%AE%9F%E8%A1%8C%E5%9F%BA%E7%9B%A4 -->

Deploy a custom agent and an OpenTelemetry Collector sidecar in an AWS ECS task on Fargate, with the collector sending configured telemetry to CloudWatch. This example uses a Cognito user pool for sign-in; the application verifies tokens and authorizes users. dbt Semantic Layer issues metric queries to a Databricks SQL warehouse, and Databricks AI Search queries an index built from a Delta table. Configure dbt and Databricks accounts, tokens, connections, and permissions separately.

| Function | Component Placement |
| --- | --- |
| Agent Execution | Custom Application in an Amazon ECS Task on Fargate |
| Sign-In | Amazon Cognito User Pool and Application Authorization |
| Metric Queries | dbt Semantic Layer and Databricks SQL Warehouse |
| Orders and Returns | Delta Tables on Databricks |
| Document search | Databricks AI Search and Source Delta Table |
| Observability | ECS OpenTelemetry Collector Sidecar and CloudWatch |

AWS operates ECS and Fargate infrastructure; you manage the task definition, application, collection settings, credentials, and permissions. You cannot directly access the underlying Fargate hosts. Treat the dbt platform and Databricks as separate service boundaries from the AWS account and manage settings and access within each account. This is an illustrative design assembled from official documentation. This repository has not tested cross-service connectivity, authorization, or runtime behavior.

User permissions are not automatically propagated to dbt and Databricks. Implement and test authentication, delegation, service connectivity, redaction and retention of logged questions or results, and evaluation. Model selection and the target for inference requests are outside the diagram's scope; no model service is assumed.

[Supported dbt Semantic Layer Platforms](https://docs.getdbt.com/guides/sl-qs), [Cognito User Pools](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools.html), [CloudWatch OpenTelemetry](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/GettingSetup.html), [ECS Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html), and [Fargate Security](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-security-considerations.html).
