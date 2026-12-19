# dbt MetricFlow and the semantic layer <!-- ddd-anchor:dbt-metricflow-%E3%81%A8%E3%82%BB%E3%83%9E%E3%83%B3%E3%83%86%E3%82%A3%E3%83%83%E3%82%AF%E5%B1%A4 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Follow sales metric definitions, queries by time period, SQL generation, and execution on the analytics platform.

## 2. Querying metrics <!-- ddd-anchor:2-%E6%8C%87%E6%A8%99%E3%81%AE%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B -->

MetricFlow uses metric, dimension, and entity definitions to generate the SQL and join path for a request. The analytics engine executes the generated SQL and the result is returned to the caller. Check the metric granularity, date semantics, and whether the joins are appropriate.

## 3. Example implementation: dbt Semantic Layer <!-- ddd-anchor:3-%E5%AE%9F%E8%A3%85%E4%BE%8Bdbt-semantic-layer -->

| Function | Example implementation |
|---|---|
| Consumption and querying | BI and analytics applications, Semantic Layer API |
| Metric definition and SQL generation | dbt semantic models and metrics, MetricFlow |
| SQL dispatch and execution | dbt Gateway and the connected data platform |
| Access | User and connection authorization settings |

The dbt platform provides the Semantic Layer service infrastructure. Users configure metric definitions, connection credentials, and access. The data platform is a separate provider and execution environment and has not been selected here. This example combines documentation and has not been tested.

MetricFlow definitions and SQL generation are available locally. The dbt-provided service layer, Gateway, and API shown here are hosted dbt Semantic Layer components, subject to plan eligibility. The Gateway dispatches SQL to the connected data platform, which executes it.

References: [dbt Semantic Layer architecture](https://docs.getdbt.com/docs/use-dbt-semantic-layer/sl-architecture), [MetricFlow](https://docs.getdbt.com/docs/build/about-metricflow).


## 4. Example implementation: dbt Semantic Layer and Amazon Redshift <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bdbt-semantic-layer-%E3%81%A8-amazon-redshift -->

Deploy metric definitions on the dbt SaaS platform and use Amazon Redshift to execute the metric query requested through the GraphQL API.

| Function | Component |
| --- | --- |
| Input data and model storage | Load source order data from S3 into Redshift and use the dbt deployment job to build production models. |
| Metric requests and definitions | The BI app queries the dbt SaaS GraphQL API. Metric definitions are deployed to the dbt production environment. |
| Planning and execution | MetricFlow in the SaaS service generates SQL, and Gateway sends it to Redshift. |

The dbt platform and the customer’s AWS account are separate environments. dbt and AWS operate their respective service infrastructure, while users configure metrics, jobs, connections, Redshift data, and permissions. The example does not assume unpublished SaaS execution hosts. It combines multiple official sources and has not been tested. Verify supported versions, plan, credentials, and network connectivity during implementation.

This example requires a plan and production environment eligible for the SaaS Semantic Layer. Separate the credentials that write production models in Redshift from those that read them through the Semantic Layer. Assign a project service token to the read credentials and use Redshift roles and permissions to restrict access to source data. Configure a network path that the dbt SaaS platform can reach, and verify private connectivity options for the plan and deployment.

Official documentation

- [dbt Semantic Layer architecture](https://docs.getdbt.com/docs/use-dbt-semantic-layer/sl-architecture)
- [Supported databases and credentials for the dbt Semantic Layer](https://docs.getdbt.com/docs/use-dbt-semantic-layer/setup-sl)
- [dbt deployment jobs](https://docs.getdbt.com/docs/deploy/deploy-jobs)
- [Loading data into Redshift](https://docs.aws.amazon.com/redshift/latest/dg/t_Loading-data-from-S3.html)
