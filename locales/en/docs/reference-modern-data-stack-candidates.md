# Modern Data Stack Reference Candidates <!-- ddd-anchor:%E3%83%A2%E3%83%80%E3%83%B3%E3%83%87%E3%83%BC%E3%82%BF%E3%82%B9%E3%82%BF%E3%83%83%E3%82%AF%E3%81%AE%E3%83%AA%E3%83%95%E3%82%A1%E3%83%AC%E3%83%B3%E3%82%B9%E5%80%99%E8%A3%9C -->

Browse the published materials from the [reference list in the README](../README.md#アーキテクチャリファレンス). Every item in this list has an associated reference.

These teaching materials extend the original Spark (batch) and Kafka (distributed log) references. Each row shows one workflow worth tracing in a diagram.

## Architecture Concepts <!-- ddd-anchor:%E6%A7%8B%E6%88%90%E6%A6%82%E5%BF%B5 -->

| Candidate | Scenario to Illustrate | Official documentation |
|---|---|---|
| Medallion architecture | Keep order data in Bronze, normalize and deduplicate it in Silver, and read Gold aggregates in BI. | [Databricks: Medallion Architecture](https://developers.databricks.com/perspectives/what-is-the-medallion-architecture-in-a-modern-data-lakehouse) |
| Data Lakehouse | Separate object storage, table formats, catalogs, and compute engines so multiple engines can read the same table. | [Databricks: Reference Architecture](https://docs.databricks.com/aws/en/lakehouse-architecture/reference) |
| Data Clean Rooms | Two companies agree on analysis rules, run permitted joins and aggregations, and receive results subject to those rules. | [AWS Clean Rooms](https://docs.aws.amazon.com/clean-rooms/latest/userguide/what-is.html)・[Snowflake](https://docs.snowflake.com/en/user-guide/cleanrooms/getting-started)・[Databricks](https://docs.databricks.com/gcp/en/clean-rooms/) |
| ETL and ELT | Use the same order data to compare transforming it before loading with loading it first and transforming it in the analytics platform. | [AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html)・[dbt](https://docs.getdbt.com/docs/introduction) |

## Storage, Table Formats, and Catalogs <!-- ddd-anchor:%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E5%BD%A2%E5%BC%8F%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

| Candidate | Scenario to Illustrate | Official documentation |
|---|---|---|
| Apache Iceberg | Publish a new snapshot through a commit, then trace references from metadata to manifests and data files. | [Iceberg Specification](https://iceberg.apache.org/spec/) |
| Delta Lake | Write data files, record the changes in the transaction log, and reconstruct the table state from the log and checkpoints. | [Delta Transaction Log Protocol](https://github.com/delta-io/delta/blob/master/PROTOCOL.md) |
| Apache Hudi | Ingest CDC updates and compare how Copy-on-Write and Merge-on-Read write and read the data. | [Hudi Concepts](https://hudi.apache.org/docs/concepts/) |
| Iceberg REST Catalog | A SQL engine resolves a table through the catalog and reads its metadata and data from storage. | [REST Catalog Specification](https://iceberg.apache.org/rest-catalog-spec/) |

## Ingestion, ETL, ELT, and Orchestration <!-- ddd-anchor:%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BFetlelt%E3%82%AA%E3%83%BC%E3%82%B1%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

| Candidate | Scenario to Illustrate | Official documentation |
|---|---|---|
| Kafka Connect | A source connector publishes data from an external system to a Kafka topic; a sink connector delivers it downstream. Trace how distributed workers share tasks and where processing resumes. | [Kafka Connect Overview](https://kafka.apache.org/44/kafka-connect/overview/) |
| Debezium | Follow PostgreSQL CDC from the initial snapshot to continued delivery to Kafka from the change log. | [Debezium Architecture](https://debezium.io/documentation/reference/stable/architecture.html) |
| [Airbyte](reference-airbyte.md) | Follow the source and destination connectors and see how saved state lets an incremental copy resume. | [Airbyte Protocol](https://docs.airbyte.com/platform/understanding-airbyte/airbyte-protocol) |
| [Fivetran](reference-fivetran.md) | Synchronize data from SaaS applications or operational databases, follow the incremental updates, and load the data into a warehouse. | [Fivetran Docs](https://fivetran.com/docs/getting-started) |
| dbt | Transform already loaded data from staging to marts with SQL models that declare their dependencies, then run data tests. | [dbt Introduction](https://docs.getdbt.com/docs/introduction) |
| Apache Airflow | Schedule ingestion, transformation, and quality checks as a DAG and retry an individual task if it fails. | [Airflow Architecture](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/overview.html) |
| AWS Glue | Discover data in the catalog, then use a job to read and transform it and write the output to storage. | [AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/what-is-glue.html) |
| [Azure Data Factory](reference-azure-data-factory.md) | Run a pipeline's copy activity to place data in the destination. | [Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/introduction) |
| [Google Cloud Dataflow](reference-google-cloud-dataflow.md) | Run an Apache Beam pipeline and trace the data from input through aggregation to output. | [Dataflow Overview](https://cloud.google.com/dataflow/docs/overview) |

## Stream Processing <!-- ddd-anchor:%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0%E5%87%A6%E7%90%86 -->

| Candidate | Scenario to Illustrate | Official documentation |
|---|---|---|
| Spark Structured Streaming | Read from Kafka, aggregate by window in micro-batches, and resume from a checkpoint after writing output. | [Structured Streaming](https://spark.apache.org/docs/latest/streaming/index.html) |
| Spark Streaming（DStreams） | The older StreamingContext API processes input as a sequence of RDDs. Use it to read existing designs and compare them with Structured Streaming. | [Spark Streaming](https://spark.apache.org/docs/latest/streaming-programming-guide.html) |
| Apache Flink | Use event time and watermarks to drive windowed aggregation, and restore operator state from a checkpoint after a failure. | [Flink・Stateful Stream Processing](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/stateful-stream-processing/) |
| Kafka Streams | An in-application topology reads Kafka topics, updates its state stores, and restores state from a changelog. | [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/) |

Kafka Connect moves data between Kafka and external systems. Kafka Streams transforms and aggregates data inside an application. Debezium captures database changes and can run with Kafka Connect. [Kafka Connect](https://kafka.apache.org/44/kafka-connect/overview/), [Kafka Streams](https://kafka.apache.org/44/streams/architecture/), and [Debezium](https://debezium.io/documentation/reference/stable/architecture.html).

## Cloud Analytics Platforms and SQL Engines <!-- ddd-anchor:%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E5%88%86%E6%9E%90%E5%9F%BA%E7%9B%A4sql-%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3 -->

| Candidate | Scenario to Illustrate | Official documentation |
|---|---|---|
| Snowflake | Distinguish storage, virtual warehouses, and cloud services. Use separate warehouses for ingestion and BI in this example. | [Snowflake Architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts) |
| Databricks | Prepare ingested lakehouse data with Spark or a similar engine, then read it from Databricks SQL under Unity Catalog governance. | [Databricks: Reference Architecture](https://docs.databricks.com/aws/en/lakehouse-architecture/reference) |
| [Google BigQuery](reference-bigquery.md) | Separate storage from compute and trace a query through stages, slots, and distributed shuffle. | [BigQuery Overview](https://cloud.google.com/bigquery/docs/introduction)・[Query Plan](https://cloud.google.com/bigquery/docs/query-plan-explanation) |
| [Amazon Redshift](reference-redshift.md) | In a provisioned cluster, the leader node plans the query and distributes execution across compute nodes. | [Redshift Architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html) |
| [Microsoft Fabric](reference-microsoft-fabric.md) | Organize data in OneLake, then analyze it from a Lakehouse or Warehouse. | [Microsoft Fabric](https://learn.microsoft.com/en-us/fabric/fundamentals/microsoft-fabric-overview) |
| [Trino](reference-trino.md) | The coordinator plans the query. Workers read data in parallel through connectors. | [Trino Concepts](https://trino.io/docs/current/overview/concepts.html) |

## Operations and Governance <!-- ddd-anchor:%E9%81%8B%E7%94%A8%E3%82%AC%E3%83%90%E3%83%8A%E3%83%B3%E3%82%B9 -->

| Candidate | Scenario to Illustrate | Official documentation |
|---|---|---|
| Data Lineage with OpenLineage | Connect ingestion to BI through Dataset, Job, and Run entities to see what a change upstream could affect. | [OpenLineage Object Model](https://openlineage.io/docs/spec/object-model/) |

## Order for Adding References <!-- ddd-anchor:%E8%BF%BD%E5%8A%A0%E9%A0%86%E3%81%AE%E6%A1%88 -->

1. **Start with the Kafka ecosystem**: Kafka Connect and Debezium, followed by Spark Structured Streaming, Flink, and Kafka Streams. Compare ingestion, transformation, and state recovery using the same order events.
2. **Extend into storage and analytics**: medallion architecture, then Iceberg, Delta Lake, and Hudi, followed by dbt and Snowflake or Databricks. Trace raw order data from storage to analytics-ready tables.
3. **Add cross-organization use cases**: data clean rooms and data lineage. Diagram who can run a query and what results they can receive.

## Topics to Add and Their References <!-- ddd-anchor:%E8%BF%BD%E5%8A%A0%E8%AA%BF%E6%9F%BB%E3%81%A8%E5%AF%BE%E5%BF%9C%E3%83%AA%E3%83%95%E3%82%A1%E3%83%AC%E3%83%B3%E3%82%B9 -->

Use the same order data to compare products and their failure boundaries. The shared example looks up orders for customer 42 from January 25, 2026, inclusive, to February 1, 2026, exclusive. ClickHouse and DuckDB use this predicate to compare how their engines use partitions and execute the query.

| Topic | Related Reference |
|---|---|
| ClickHouse Sparse Indexes and Merges | [ClickHouse](reference-clickhouse.md) |
| DuckDB and Parquet Pushdown | [DuckDB](reference-duckdb.md) |
| Apache Paimon Updates and Changelogs | [Apache Paimon](reference-apache-paimon.md) |
| Table Discovery, Updates, and Publication in Iceberg Catalogs | [Apache Polaris](reference-apache-polaris.md)・[Project Nessie](reference-project-nessie.md) |
| Distributed Tracing and Sampling | [OpenTelemetry](reference-opentelemetry.md) |
| Raft Elections and Quorum | [etcd](reference-etcd-raft.md) |
| GitOps Synchronization and Configuration Drift | [Argo CD](reference-argo-cd.md) |
| PostgreSQL WAL and Logical Decoding | [PostgreSQL](reference-postgresql-logical-decoding.md) |
| Kubernetes Traffic and Network Policies | [Cilium and Hubble](reference-cilium-hubble.md) |
| Metadata, Column-Level Lineage, and Data Contracts | [DataHub](reference-datahub.md)・[OpenMetadata](reference-openmetadata.md) |
| Configuration Validation and CI Decisions | [OPA and Conftest](reference-opa-conftest.md) |
| Avro Schema Compatibility with Kafka | [Apicurio Registry](reference-apicurio-registry.md) |
| History Replay and Retrying External Operations | [Temporal](reference-temporal.md) |

For detailed diagrams, see [Catalog Responsibilities](reference-data-catalog-architecture.md), [Data Warehouse Design Patterns](reference-dwh-design-patterns.md), [Snowflake](reference-snowflake.md), and [Databricks](reference-databricks.md).

## More Candidates: AI Agents and Data Platforms (Research from November 2026) <!-- ddd-anchor:%E8%BF%BD%E5%8A%A0%E5%80%99%E8%A3%9Cai-%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E3%81%A8%E3%83%87%E3%83%BC%E3%82%BF%E5%9F%BA%E7%9B%A42026%E5%B9%B411%E6%9C%88%E8%AA%BF%E6%9F%BB -->

These are **diagram topics** for future additions. Read them alongside the published references above.

| Topic or Technology | Scenario to Illustrate | What to Verify and Where to Read More |
|---|---|---|
| Semantic Layer with dbt MetricFlow | Define sales metrics and dimensions such as time and customer so BI and AI can generate SQL from the same definitions. | Check metric grain, join paths, permissions, and the availability requirements for the interfaces in use. [MetricFlow](https://docs.getdbt.com/docs/build/about-metricflow) and [Semantic Layer](https://docs.getdbt.com/docs/use-dbt-semantic-layer/dbt-sl). |
| AI Agents and MCP | An agent receives a question, discovers the catalogs, metrics, and search tools it is authorized to use, and returns a result with citations. | MCP is a protocol for connecting tools. Design authorization at each connection, input validation, and user identity separately. [MCP Specification](https://modelcontextprotocol.io/specification/2026-07-28) and [MCP Authorization](https://apps.extensions.modelcontextprotocol.io/api/documents/authorization.html). |
| [Document Retrieval for Agents with Databricks AI Search](reference-databricks-ai-search.md) | Index the order terms and use the search tool to retrieve passages relevant to the question and cite them in the answer. | Check index updates, access to search results, and whether the documents and versions used in the answer are recorded. [Databricks Retrieval Tools](https://docs.databricks.com/gcp/en/agents/custom-agents/unstructured-retrieval-tools). |
| Combined Analysis of Structured Data and Documents with Snowflake Cortex Agents | Get order metrics from analytics data and reasons for returns from document search, then cross-check the evidence before answering. | Verify the scope of the search results and the population represented by the aggregates. Snowflake documents Analytical Search as a preview feature. [Cortex Search](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-search/cortex-search-agents) and [Analytical Search](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents-analytical-search). |
| Feature Stores with Feast | Build historical training features from order history and fetch online features at inference time. | Check the training and inference reference times, update lag, and operation of the online store. [Feast Inference Architecture](https://docs.feast.dev/getting-started/architecture/model-inference). |
| Observability for AI Agents with OpenTelemetry | Trace requests, model calls, retrieval, and tool calls to investigate latency and failures. | Check what sensitive information might appear in telemetry and track changes to GenAI semantic conventions. [Agent Observability](https://opentelemetry.io/blog/2025/ai-agent-observability/) and [GenAI Attributes](https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/). |

### Example System Architecture <!-- ddd-anchor:%E3%82%B7%E3%82%B9%E3%83%86%E3%83%A0%E6%A7%8B%E6%88%90%E3%81%AE%E4%BE%8B -->

This example considers the question, “What were last month's sales, and why did returns increase?”

1. The data platform ingests orders and returns, validates and transforms them, and publishes analytics tables and metric definitions.
2. The agent verifies the user's authorization and retrieves sales and return rates using a metrics tool. A document retrieval tool supplies passages relevant to the reasons for returns.
3. Answer with the metric definitions, reporting period, and references to the document results. Use the observability platform to track tool calls and execution results.
4. For configuration changes or external writes, verify the actor and their permissions, and design retries and approvals.

Metric retrieval, document search, and external operations have different permissions and outcomes. Check that numbers agree, citations are valid, access controls are respected, and tool failures are handled correctly.

### Suggested Order for New Diagrams <!-- ddd-anchor:%E8%BF%BD%E5%8A%A0%E3%81%99%E3%82%8B%E5%9B%B3%E3%81%AE%E5%84%AA%E5%85%88%E5%80%99%E8%A3%9C -->

1. **[Analytics Agent with Metrics and Documents](reference-analytics-agent.md)**: Show the semantic layer, authorized tools, SQL execution, and a cited answer in one workflow.
2. **Agent with Document Retrieval**: Emphasize index updates, access control, search, and the evidence used in answers.
3. **Operating Agents**: Show the boundaries between tracing, evaluation, retries, human approval, and external operations.
4. **Online Inference and Features**: Connect feature generation, online retrieval, and model inference to the existing MLflow reference.

## More Candidates: Agent Operations and Online Inference (November 2026) <!-- ddd-anchor:%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E9%81%8B%E7%94%A8%E3%81%A8%E3%82%AA%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E6%8E%A8%E8%AB%96%E3%81%AE%E8%BF%BD%E5%8A%A0%E8%AA%BF%E6%9F%BB2026%E5%B9%B411%E6%9C%88 -->

### Interrupting, Resuming, and Evaluating Agents <!-- ddd-anchor:%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E3%81%AE%E5%81%9C%E6%AD%A2%E5%86%8D%E9%96%8B%E3%81%A8%E8%A9%95%E4%BE%A1 -->

| Aspect | Documentation | Workflow to Illustrate |
|---|---|---|
| State and Resumption | LangGraph can use a checkpointer to save state and accept input when execution resumes after an interruption. Node replay and duplicate external operations need implementation-level safeguards. [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph). | Classify the question → Retrieve metrics → Wait for approval of an external update → Resume after approval. |
| Execution diagnostics | Use OpenTelemetry GenAI semantic conventions to trace agents, models, and tool calls. Verify the conventions and instrumentation your chosen version supports. [OpenTelemetry](https://opentelemetry.io/blog/2026/genai-observability/). | Trace a retry after a failed search and check execution time and call counts. |
| Evaluating Answers and Actions | MLflow uses evaluation data, scorers, and traces to evaluate final answers as well as intermediate behavior such as tool use. [MLflow](https://mlflow.org/docs/latest/genai/eval-monitor/running-evaluation/agents/). | Use test cases to check answer correctness, citations, and use of authorized tools. |

In the diagram, separate the request-handling application, persisted agent state, tools, approval interface, observability platform, and evaluation data. For an external update, link its target and arguments to the approval decision and execution result. Use a deduplication key for external operations that may be retried, and reconfirm when the target or permissions change between approval and execution.

### Feature Stores and Online Inference <!-- ddd-anchor:%E7%89%B9%E5%BE%B4%E9%87%8F%E3%82%B9%E3%83%88%E3%82%A2%E3%81%A8%E3%82%AA%E3%83%B3%E3%83%A9%E3%82%A4%E3%83%B3%E6%8E%A8%E8%AB%96 -->

In this Feast example, define and register features updated by batch or streaming jobs. For training, fetch values from offline history as of each reference time. Materialize the latest values per entity in the online store; at inference time, the application fetches features and passes them to the model. [Feast Components](https://docs.feast.dev/master/getting-started/components/overview) and [Feature Serving and Inference](https://docs.feast.dev/getting-started/architecture/model-inference).

To predict order delays, trace preparation of order history → point-in-time feature retrieval for training → model training and registration → materialization in the online store → feature retrieval and inference at order time. Evaluate missing features, update lag, consistency between training and inference definitions, and leakage of future information into historical features. Connect to [Databricks MLflow Training and Deployment](reference-databricks-mlflow-serving.md) to compare model registration and deployment with feature serving.

### Design Considerations for the Diagrams <!-- ddd-anchor:%E5%9B%B3%E8%A7%A3%E5%80%99%E8%A3%9C%E3%81%AE%E8%A8%AD%E8%A8%88 -->

1. **Agent Approval and Resumption**: Separate saved state, approval, external tools, and retries. Show LangGraph placement alongside execution tracing and evaluation.
2. **Online Features and Inference**: Separate historical data, feature definitions, training data, the online store, and inference serving. Show a Feast deployment example and how it connects to model registration with MLflow.
