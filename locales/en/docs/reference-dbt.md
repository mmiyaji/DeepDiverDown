# dbt ELT architecture <!-- ddd-anchor:dbt-%E3%81%AE-elt-%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Shows how SQL models transform loaded order data from staging to marts, following dependencies and running data quality tests.

Source: [What is dbt?](https://docs.getdbt.com/docs/introduction)

## 2. Inputs and models <!-- ddd-anchor:2-%E5%85%A5%E5%8A%9B%E3%81%A8%E3%83%A2%E3%83%87%E3%83%AB -->
In this dbt Core example, SQL SELECT statements over raw warehouse data are reusable models whose dependencies form a DAG. Supported model languages and capabilities depend on the engine and adapter.

## 3. Execution <!-- ddd-anchor:3-%E5%AE%9F%E8%A1%8C -->
Compiled SQL runs on the target data platform to create staging and mart tables or views.

## 4. Tests and context <!-- ddd-anchor:4-%E3%83%86%E3%82%B9%E3%83%88%E3%81%A8%E6%96%87%E8%84%88 -->
Structured context such as tests, lineage, contracts, and metrics helps assess the impact of changes and verify quality.

Source: [What is dbt?](https://docs.getdbt.com/docs/introduction)

## 5. Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
The diagram shows seven nodes: Raw table, dbt project, Model DAG, Warehouse compute, Staging, Mart, and Tests. It traces run and test separately. Runtime and the warehouse product are unspecified.

## 6. References <!-- ddd-anchor:6-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [What is dbt?](https://docs.getdbt.com/docs/introduction)
- [Build dbt projects](https://docs.getdbt.com/docs/build/projects)

## 7. Example implementation: dbt Core and PostgreSQL <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bdbt-core-%E3%81%A8-postgresql -->

An example that runs dbt Core in CI to transform data across PostgreSQL’s raw, staging, and mart schemas. The dbt control process is separate from the database that executes SQL.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Transformation project, model dependency graph, and data quality checks | dbt Core and dbt-postgres in CI | Uses source and ref to establish dependency order, then runs dbt build to create models and run data tests. |
| Raw table, SQL execution engine, prepared intermediate data, and analytics outputs | PostgreSQL SQL execution and three schemas | Reads raw.orders and uses the model SQL to create staging and mart relations. |

The following components are added in this implementation.

- Connection profile in profiles.yml. Specifies the adapter’s connection details and execution target, including the output schema.
- Keeps manifest.json as a parsing artifact containing models, tests, and dependencies.

Official documentation

- [What is dbt?](https://docs.getdbt.com/docs/introduction)
- [Connect Postgres to dbt](https://docs.getdbt.com/docs/local/connect-data-platform/postgres-setup)
- [Manifest JSON file](https://docs.getdbt.com/reference/artifacts/manifest-json)

The diagram shows a customer-managed self-hosted CI runner and a separate customer-managed PostgreSQL server. The runner product, server location, versions, and connection path are unspecified. This combination has not been tested.

## 8. Example implementation: dbt Core on ECS with Fargate and Amazon Redshift <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Becs-on-fargate-%E3%81%AE-dbt-core-%E3%81%A8-amazon-redshift -->

EventBridge Scheduler starts an ECS task on a schedule. dbt Core in the Fargate container transforms the Redshift orders table.

| Function | Component |
| --- | --- |
| Transformation project and dependency graph | dbt Core on Fargate loads the dbt project bundled in the ECR image. |
| SQL execution and data storage | raw, staging, and mart in the same Redshift database. |
| Quality checks | dbt Core generates test SQL, which Redshift executes. |

In this example, users run open-source dbt Core on ECS. Pin a compatible version of dbt-redshift in the image. Grant the EventBridge Scheduler role permission to start ECS tasks, and grant the task execution role access to ECR and Secrets Manager. Pass the dedicated Redshift database user’s credentials to the task, and connect over a private network path with TLS. Grant that database user read access to raw data and write access to the destination schemas.

Official documentation

- [Scheduled ECS tasks with EventBridge Scheduler](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/tasks-scheduled-eventbridge-scheduler.html)
- [Connect dbt Core to Redshift](https://docs.getdbt.com/docs/local/connect-data-platform/redshift-setup)
- [Inject Secrets Manager values into ECS tasks](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/secrets-envvar-secrets-manager.html)
- [dbt build command](https://docs.getdbt.com/reference/commands/build)

AWS operates the underlying infrastructure for Scheduler, ECS, Fargate, ECR, Secrets Manager, and Redshift. Users configure schedules, task definitions, containers, data, credentials, and permissions. The setup does not give users direct access to Fargate hosts. It combines official documentation and has not been tested. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [About the dbt Fusion engine](https://docs.getdbt.com/docs/fusion/about-fusion)
