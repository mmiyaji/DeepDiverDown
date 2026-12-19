# GraphRAG: Retrieval-augmented generation with graphs <!-- ddd-anchor:graphrag%E3%82%B0%E3%83%A9%E3%83%95%E3%82%92%E5%88%A9%E7%94%A8%E3%81%97%E3%81%9F%E6%A4%9C%E7%B4%A2%E6%8B%A1%E5%BC%B5%E7%94%9F%E6%88%90 -->

## 1. Scope and trend <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%8B%95%E5%90%91 -->
This RAG architecture uses entities and relationships extracted from documents as retrieval cues. Gartner's public 2026 announcement lists GraphRAG as a trend for handling complex questions. This reference cites the announcement, not the full paid report.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Split documents, extract entities and relationships, and build a graph. Summarize communities in the graph. At query time, retrieve graph, summary, and source text information suited to the question. The model answers using the retrieved context. Searching around a specific entity differs from searching across corpus-wide summaries.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Extraction, summarization, and answers can all be wrong. GraphRAG does not guarantee correctness or access control. Manage provenance, permissions, propagation of updates and deletions, and cost; benchmark against ordinary retrieval. If using an LLM for graph extraction, also consider what data it receives and who has access to it.

## 4. Deployment example: Microsoft GraphRAG Local Search <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bmicrosoft-graphrag-%E3%81%AE-local-search -->
Microsoft GraphRAG indexing extracts entities and relationships, generates community summaries, and writes the index to Parquet and a configured vector store by default. Local Search builds context from entities and related text to answer a question. This model shows Local Search; Global Search uses community reports in a separate method. It does not specify a hosting cloud or model provider.

| Function | Component |
|---|---|
| Documents and indexing | Document corpus and GraphRAG indexing pipeline |
| Graph and summaries | Parquet index and configured vector store |
| Retrieval and generation | GraphRAG Local Search and configured generative model |
| Access | Question asker |

[Gartner 2026 announcement](https://www.gartner.com/en/newsroom/press-releases/2026-06-16-gartner-identifies-the-top-trends-for-data-and-analytics), [GraphRAG indexing](https://microsoft.github.io/graphrag/index/overview/), and [GraphRAG overview](https://microsoft.github.io/graphrag/).

## 5. Deployment example: Azure with GraphRAG on a VM, Blob Storage, and Cosmos DB <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bazuregraphrag-on-vmblobcosmos-db -->

The operator installs Python and Microsoft GraphRAG on an Azure Linux VM and runs the `index` and `query --method local` CLI commands. The VM operator manages the runtime and the GraphRAG version.

| Function | Component |
|---|---|
| Index input | Azure Blob Storage input container |
| Document chunking, entity and relationship extraction, and indexing | GraphRAG indexing on a VM |
| Graph, summaries, and vector index | Parquet written to Azure Blob Storage and an Azure Cosmos DB for NoSQL vector store |
| Retrieval and answers | GraphRAG Local Search on a VM |
| Chat and embeddings | Separately deployed chat and embedding models on Azure OpenAI |

Use Blob Storage for GraphRAG input and output and select `cosmosdb` for the vector store. Specify the chat and embedding deployment names and align the vector index dimensions with the embedding model's output. Local Search reads Parquet and the vector index and sends question-relevant context to the model.

- [Azure Virtual Machines](https://learn.microsoft.com/azure/virtual-machines/overview)
- [GraphRAG detailed configuration](https://microsoft.github.io/graphrag/config/yaml/)
- [Getting started with GraphRAG](https://microsoft.github.io/graphrag/get_started/)
- [GraphRAG Local Search](https://microsoft.github.io/graphrag/query/local_search/)
- [Azure Cosmos DB for NoSQL vector search](https://learn.microsoft.com/en-us/azure/cosmos-db/vector-search)

The operator manages the runtime host, GraphRAG configuration, input documents, indexes, credentials, and model selection. The generic example leaves model and index providers and locations unspecified; they may run in different environments. In the Azure example, Azure operates infrastructure for the VM and managed services. The customer manages the VM operating system and application, permissions, data, model deployment, and service settings. Direct access to underlying managed-service hosts is not assumed. This illustrative setup combines sources; versions, authentication, and networking have not been verified end to end.
