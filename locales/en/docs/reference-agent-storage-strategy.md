# Storage Strategy for AI Agent Infrastructure <!-- ddd-anchor:ai-%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88%E5%9F%BA%E7%9B%A4%E3%81%AE%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E6%88%A6%E7%95%A5 -->

Consider an analytics agent that can pause and resume a request, consult prior conversations, and retrieve internal documents. Choose storage according to what must be restored after data loss.

## Storage and Recovery Units <!-- ddd-anchor:%E4%BF%9D%E5%AD%98%E5%85%88%E3%81%A8%E5%BE%A9%E6%97%A7%E5%8D%98%E4%BD%8D -->

| Data to Persist | Storage and Identifiers | Recovery After Loss | Related Architecture Diagrams |
|---|---|---|---|
| Execution State and Pending Approval | Use a durable store scoped by tenant and thread. Identify the resume point by checkpoint ID. | Resume from the checkpoint. Check external API writes against operation IDs so that completed side effects are not repeated. | [Analytics Agent](../index.html#/m/analytics-agent/struct), [Agent Approval](../index.html#/m/agent-approval/struct) |
| Memory Across Sessions | Store settings and summaries as individual items in namespaces scoped by tenant and user. Record provenance, last update, and expiration. | Restore the memory store, excluding expired, superseded, and deleted items from reads. | [Hindsight](../index.html#/m/hindsight/struct)、[Graphiti](../index.html#/m/graphiti/struct) |
| Authoritative Documents | Use a document store or object storage. Track document IDs, versions, and read permissions. | Restore authoritative documents and read permissions. Rebuild the index from the restored documents. | [S3-Compatible Object Storage](../index.html#/m/minio/struct) |
| Search Vectors | A search index with document, version, and chunk identifiers. At query time, restrict candidates by tenant and read permissions. | Restore from a snapshot or regenerate vectors from authoritative documents with the same embedding model and chunking settings. Apply updates and deletions around the recovery point. | [Qdrant](../index.html#/m/qdrant/struct)、[Milvus](../index.html#/m/milvus/struct)、[Weaviate](../index.html#/m/weaviate/struct) |
| Traces and Evaluations | Use trace IDs to follow execution and dataset versions and experiment IDs to track evaluations. Decide whether to retain full text and for how long. | Restore the data required for investigations and reproducible evaluations. Use checkpoints, not traces, to decide where to resume execution. | [Langfuse](../index.html#/m/langfuse/struct)、[Arize Phoenix](../index.html#/m/arize-phoenix/struct) |

## From Request to Resumption <!-- ddd-anchor:%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B%E3%81%8B%E3%82%89%E5%86%8D%E9%96%8B%E3%81%BE%E3%81%A7 -->

1. On receipt, identify the tenant, user, and thread, then read the checkpoint and user memory.
2. Retrieve relevant documents and read versions the user can access. Include authoritative document IDs and versions in citations.
3. For an action requiring approval, persist the exact approval target and operation ID before pausing. On resumption, compare the current action with the approved proposal. Send the same operation ID to the external system, or request the stored result if already processed.
4. Record model and search latency, failures, and referenced document IDs in the trace. Decide explicitly whether to store prompt or search result text, and apply necessary redaction before sending telemetry.

## Checks Before Choosing an Architecture <!-- ddd-anchor:%E6%A7%8B%E6%88%90%E3%82%92%E9%81%B8%E3%81%B6%E3%81%A8%E3%81%8D%E3%81%AE%E7%A2%BA%E8%AA%8D -->

- **Resumption**. Stop the process partway through and immediately after an external write, then resume the same thread in a new process. Check that the outcome matches the approved action.
- **Search and Deletion**. Check how changed document permissions and deletions affect search, recovery from snapshots, and memory summaries. Decide the order for replaying deletions so recovery does not expose deleted data.
- **Observability**. Test whether the agent can continue if the observability service stops. Set retained attributes and retention periods to match investigation and audit needs.

## References <!-- ddd-anchor:%E5%8F%82%E7%85%A7%E8%B3%87%E6%96%99 -->

- [LangGraph Persistence](https://docs.langchain.com/oss/python/langgraph/persistence). Distinguishes per-thread checkpoints from stores shared across threads.
- [Qdrant Snapshots](https://qdrant.tech/documentation/operations/snapshots/). Reference for restoring a search index from snapshots.
- [OpenTelemetry Generative AI Semantic Conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/). Reference for attributes used to record model and agent operations.

The storage destinations and recovery steps shown here are design examples. Performance, recovery time, and the time it takes deletions to propagate have not been verified in the combined environment.
