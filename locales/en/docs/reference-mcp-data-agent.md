# Data analytics agent using MCP <!-- ddd-anchor:mcp-%E3%82%92%E4%BD%BF%E3%81%86%E3%83%87%E3%83%BC%E3%82%BF%E5%88%86%E6%9E%90%E3%82%A8%E3%83%BC%E3%82%B8%E3%82%A7%E3%83%B3%E3%83%88 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example that answers questions using metrics and documents. Check the user's permissions and which search results can be returned.

## 2. Functional layout <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE -->

A user asks a question and the agent checks access. A metrics tool queries analytics data; document search returns relevant documents and citations. The system records the run and a reviewer assesses the result. Integrate authentication and implement access controls for the deployment environment.

## 3. Deployment example <!-- ddd-anchor:3-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Identify what runs each function. Configure what is recorded from runs and how long records are retained.

| Function | Component |
|---|---|
| Users | Users |
| MCP client | MCP client |
| Authorization server | Authorization server |
| Metrics tool | Metrics tool |
| Analytics data | Analytics data |
| Document search tool | Document search tool |
| Document data | Document data |
| Execution trace | Execution trace |
| Operator | Operator |

In this example the operator manages the MCP host and tool runtime separately and configures authorization, tool permissions, data, and observability. An external LLM API is assumed, but its model and provider and the data storage product and placement are unspecified. This illustrative layout combines official sources and has not been tested; verify identity, authorization, and data scope during implementation.

Official sources: [Source 1](https://modelcontextprotocol.io/docs/learn/architecture) and [Source 2](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization).


## 4. Deployment example: MCP client and read-only tools on ECS on Fargate <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Becs-on-fargate-%E3%81%AE-mcp-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88%E3%81%A8%E8%AA%AD%E5%8F%96%E3%83%84%E3%83%BC%E3%83%AB -->

Run an MCP host and two read-only MCP servers on ECS on Fargate. Bedrock formulates the answer; the host performs retrieval and obtains metrics.

| Function | Component |
| --- | --- |
| MCP client and LLM | The Fargate host validates Bedrock's proposed tool calls and issues MCP requests to the servers. |
| Authorization | Pre-registered Cognito OAuth client and resource-specific scopes. MCP servers validate JWTs. |
| Metrics | A dedicated Fargate task retrieves authorized aggregates through a fixed Athena workgroup. |
| Query | A separate Fargate task searches documents in RDS for PostgreSQL. |
| Observability | Send decisions and run results to CloudWatch Logs. |

AWS operates infrastructure for Fargate, Bedrock, Athena, RDS, and other services. The customer manages the agent and tool code, tasks, authentication and authorization, data, and logs. The host, metrics, and search run in separate Fargate tasks; direct access to the underlying hosts is not assumed. This untested reference setup combines official sources; verify token audience, identity integration, permissions, and service connectivity during implementation.

Publish Protected Resource Metadata for each MCP server. The client uses the authorization code flow with PKCE and specifies the target server's URI. Each server verifies issuer, signature, expiration, audience for that server, and the tool scope, then enforces the user's data scope server-side. Use separate IAM task roles for downstream AWS API calls. Do not forward the JWT downstream; restrict SQL and S3 query result locations at the server. Keep credentials and unnecessary document content out of model inputs, and check which fields are written to CloudWatch and whether Bedrock model invocation logging is enabled.

Official documentation

- [Fargate security](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-security-considerations.html)
- [MCP HTTP authorization specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization)
- [Cognito scopes and resource binding](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-define-resource-servers.html)
- [Bedrock client-side tool use](https://docs.aws.amazon.com/bedrock/latest/userguide/tool-use-client-side.html)
- [Athena workgroups](https://docs.aws.amazon.com/athena/latest/ug/workgroups-manage-queries-control-costs.html)
- [PostgreSQL full-text search](https://www.postgresql.org/docs/current/functions-textsearch.html)
- [Bedrock model invocation logging](https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html)
