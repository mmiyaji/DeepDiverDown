# Comparing transformation and orchestration tools <!-- ddd-anchor:%E5%A4%89%E6%8F%9B%E3%81%A8%E3%82%AA%E3%83%BC%E3%82%B1%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | dbt | Apache Airflow | AWS Glue | Azure Data Factory | Google Cloud Dataflow |
| --- | --- | --- | --- | --- | --- |
| Features | Manages **SQL transformations** in dependency order | Defines dependencies with a **Python DAG** | ETL with **Data Catalog integration**. | Combines **copy and control flow** | Uses **Beam** for both batch and streaming |
| Where tasks execute | The **data warehouse** runs SQL | A **worker** via the executor | **Spark workers** sized in DPUs | **Integration Runtime** | **Worker VMs** |
| How execution order is determined | A **dependency graph** based on ref and source | The **scheduler** evaluates DAG dependencies | **Triggers** start jobs | Pipeline **activities** and their dependencies | Optimizes the Beam **execution graph** through fusion |
| Deployment | **dbt Core** in self-managed CI, or dbt Cloud | Self-managed (for example with Celery) or **MWAA** | **Serverless** | **Azure-managed** IR. For private connectivity, choose a supported managed VNet/Private Link setup or a self-hosted IR as appropriate. | **Fully managed** |
| Suitable workloads | **ELT transformations** in the warehouse | **Batch scheduling** and retries | **Format conversion** for inputs in S3 and similar stores | **Copying data** between a wide range of stores | **Streaming aggregates** and writing to BigQuery |
| Common pitfalls | **Does not process data itself** | The **scheduler and metadata database** are essential | Job bookmarks track **processed inputs** for supported sources; they do not roll back or deduplicate output. | Data Flow waits for **cluster startup** | The Streaming Engine **default depends on SDK and configuration**. It is enabled by default for qualifying Java pipelines; check explicit options for other configurations. |

dbt resolves dependencies and generates SQL; the connected data platform executes the model transformations. Compilation does not build models, though it may query metadata or other information on the target. Airflow primarily coordinates task ordering and execution. Azure Data Factory supports control flow as well as Copy and Mapping Data Flow. AWS Glue and Google Cloud Dataflow run transformation jobs on their respective execution platforms.

## SQL transformation <!-- ddd-anchor:sql-%E3%81%AE%E5%A4%89%E6%8F%9B -->

| Aspect | dbt | SQLMesh |
| --- | --- | --- |
| Features | Use **SQL SELECT statements as models** over warehouse raw data, with dependencies in a DAG | **Detect differences in a plan**. With standard changes, versioned physical tables can be promoted by **switching references**. Forward-only changes reuse the existing production table. |
| Data and execution models | In this SQL model example, dbt resolves dependencies from `ref` and `source`, and the **target platform executes the compiled SQL** to build tables or views. | One SQL or Python model represents **one table or view** in this comparison. Changes produce fingerprinted snapshots; a forward-only change can reuse the production table instead of creating a new physical table. |
| Consistency and durability | Tests validate data. `manifest.json` records models, tests, and dependencies. It is a project artifact, not a runtime state database or a guarantee that multiple models commit atomically. | **Physical tables associated with fingerprints**. State is stored separately; PostgreSQL is recommended for production. Unit tests and audits are supported |
| Scaling | Adapters for each target, such as dbt-postgres and dbt-redshift | Python models and macros. Gateways configure connections, such as `connection` and `state_connection` |
| Deployment and operations | With dbt Core on CI or ECS, **users operate it themselves**. dbt Cloud has not been verified. | **A Python process and database operated by the customer**; a managed version was not verified |
| Best uses | **ELT transformations** in the warehouse | Transformations where you need to **see the impact of changes before computing results** |
| Caveats | **Does not process data itself**; SQL runs in the warehouse | For forward-only changes, **development outputs are not reused in production**. ClickHouse, Spark, and Trino cannot be used to store state. |
| License | Unverified | Apache License 2.0 |

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Manage warehouse transformations with SQL and tests → **dbt**
- Use Python to coordinate batch jobs and retries across systems → **Apache Airflow**
- Transform S3 data in Spark and read it in Athena using the same definitions → **AWS Glue**
- Copy data between Azure stores and build transformations without writing code → **Azure Data Factory**
- Aggregate Pub/Sub events and write to BigQuery → **Google Cloud Dataflow**
- Check the impact of changes in a plan, then promote precomputed physical tables by switching references → **SQLMesh**

Check supported sources, pricing, deployment options, and version-specific features in the vendor documentation and contract.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [dbt Materializations](https://docs.getdbt.com/docs/build/materializations)
- [dbt Incremental models](https://docs.getdbt.com/docs/build/incremental-models)
- [dbt Snapshots](https://docs.getdbt.com/docs/build/snapshots)
- [Airflow Scheduler](https://airflow.apache.org/docs/apache-airflow/stable/administration-and-deployment/scheduler.html)
- [Airflow Celery Executor](https://airflow.apache.org/docs/apache-airflow-providers-celery/stable/celery_executor.html)
- [AWS Glue How it works](https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html)
- [AWS Glue job bookmarks](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html)
- [Azure Data Factory Integration runtime](https://learn.microsoft.com/en-us/azure/data-factory/concepts-integration-runtime)
- [Azure Data Factory Mapping data flows](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-overview)
- [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)
- [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)
- [What is dbt?](https://docs.getdbt.com/docs/introduction)
- [SQLMesh overview](https://sqlmesh.readthedocs.io/en/stable/concepts/overview/)
- [SQLMesh plan concepts](https://sqlmesh.readthedocs.io/en/stable/concepts/plans/)
- [SQLMesh configuration guide](https://sqlmesh.readthedocs.io/en/stable/guides/configuration/)
- [SQLMesh GitHub repository](https://github.com/TobikoData/sqlmesh)
- [dbt compile](https://docs.getdbt.com/reference/commands/compile)
