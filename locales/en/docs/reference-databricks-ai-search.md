# Index updates and retrieval with Databricks AI Search <!-- ddd-anchor:databricks-ai-search-%E3%81%AE%E7%B4%A2%E5%BC%95%E6%9B%B4%E6%96%B0%E3%81%A8%E6%A4%9C%E7%B4%A2 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example that reflects document changes in a search index and lets an agent answer using retrieved results and sources. AI Search supports vector similarity search and search combining vectors and keywords. [Databricks AI Search](https://docs.databricks.com/aws/en/ai-search/ai-search)

## 2. Functional layout <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE -->

Update source documents and synchronize changes into the index. In the selected mode, an embedding model converts text to vectors. The search tool sends the query to the endpoint and retrieves matching documents from the index. The agent uses retrieved text and sources in its response. Operators monitor synchronization and result freshness.

## 3. Synchronization, retrieval, and permissions <!-- ddd-anchor:3-%E5%90%8C%E6%9C%9F%E6%A4%9C%E7%B4%A2%E3%81%A8%E6%A8%A9%E9%99%90 -->

A Delta Sync Index synchronizes changes from a supported source table. Continuous mode runs automatically; Triggered mode runs at creation and on explicit synchronization requests. Storage Optimized endpoints support Triggered mode only. Users update a Direct Vector Access Index through the API or SDK. Databricks can generate embeddings, or users can supply precomputed embeddings. [Create an index](https://docs.databricks.com/aws/en/ai-search/create-ai-search) and [Synchronization API](https://docs.databricks.com/api/ai-search/v1/index)

Search modes include ANN, hybrid, and full-text keyword search (Beta). Check requirements for each endpoint and index configuration. Index users need Unity Catalog catalog and schema usage privileges and SELECT on the index, and may also require permissions on the embedding endpoint. Do not treat index access as inheritance of source table row- or column-level permissions. [Search methods and permissions](https://docs.databricks.com/aws/en/ai-search/query-ai-search)

## 4. Example implementation: AWS agent and Databricks Delta Sync <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E4%B8%8A%E3%81%AE%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E3%81%A8-databricks-delta-sync -->

Store source documents in Amazon S3 and ingest them into a Delta table, then use Databricks-managed embeddings, a Delta Sync Index, and an AI Search Endpoint. A Python agent uses the AI Bridge Retriever Tool. Users and applications, the Databricks workspace, AWS document storage, and operations are shown in separate layers.

| Function | Component |
|---|---|
| Questions and answers | User and Python agent |
| Invoke search | AI Bridge Retriever Tool、AI Search Endpoint |
| Documents and updates | Unity Catalog Delta table and Delta Sync pipeline |
| Embeddings and index | Embedding Model Serving、Delta Sync Index |
| Permissions and monitoring | Unity Catalog permissions and index operator |
| Synchronization mode | Triggered or Continuous configuration |
| Source documents | Amazon S3 |

Sources: [Agent retrieval tools](https://docs.databricks.com/gcp/en/agents/custom-agents/unstructured-retrieval-tools), [Create an AI Search index](https://docs.databricks.com/aws/en/ai-search/create-ai-search), and [S3 and Unity Catalog](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/s3).

### Application execution and document ingestion on AWS <!-- ddd-anchor:aws-%E4%B8%8A%E3%81%AE%E3%82%A2%E3%83%97%E3%83%AA%E5%AE%9F%E8%A1%8C%E3%81%A8%E6%96%87%E6%9B%B8%E5%8F%96%E8%BE%BC -->

In this example, a container with a Python agent and AI Bridge retriever runs on ECS/Fargate and connects to Databricks AI Search. Databricks Auto Loader ingests the source documents from S3 into a Delta table. Configure Auto Loader checkpoints, file parsing and chunking, permissions, Databricks credentials, and networking separately. The example does not prescribe which LLM the agent uses.

| Additional roles | Component |
| --- | --- |
| Agent runtime | Python container on ECS/Fargate |
| Incremental document ingestion | Databricks Auto Loader and Delta table |
| Source documents | Amazon S3 |

[Databricks Auto Loader](https://docs.databricks.com/aws/en/ingestion/cloud-object-storage/auto-loader)、[ECS on Fargate](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/getting-started-fargate.html)。

In this example, Auto Loader runs in a serverless pipeline, and the managed Delta table's files reside in the S3 location configured for Unity Catalog managed storage in the customer's AWS account. Databricks operates the AI Search index and embedding endpoint; the example does not assume undocumented storage or placement details. Users configure endpoints, indexes, synchronization modes, embedding models, and permissions through the UI, API, or SDK without operating internal hosts. Standard endpoints require the source's Change Data Feed. This example combines several sources; its authentication, network, and model combination has not been tested. [AI Search requirements](https://docs.databricks.com/aws/en/ai-search/create-ai-search), [Databricks architecture](https://docs.databricks.com/aws/en/security/network/deployment-architecture/), [Managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)

## 5. Checks <!-- ddd-anchor:5-%E7%82%B9%E6%A4%9C -->

Evaluate search relevance, synchronization lag, embedding models, user permissions, and citation display. The AI Search MCP server is in Public Preview and requires Databricks-managed embeddings to query an index. The Python agent in the diagram uses the AI Bridge retrieval tool, not that MCP connection. [AI Search MCP](https://docs.databricks.com/aws/en/agents/mcp-tools/ai-search)
