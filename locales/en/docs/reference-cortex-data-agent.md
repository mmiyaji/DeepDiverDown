# Analytics and document search with Snowflake Cortex Agents <!-- ddd-anchor:snowflake-cortex-agents-%E3%81%AE%E5%88%86%E6%9E%90%E3%81%A8%E6%96%87%E6%9B%B8%E6%A4%9C%E7%B4%A2 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example that answers questions using metrics and documents. Check the user's permissions and which search results can be returned.

## 2. Functional layout <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE -->

A user asks a question and the agent checks access. A metrics tool queries analytics data; document search returns relevant documents and citations. The system records the run and a reviewer assesses the result. Integrate authentication and implement access controls for the deployment environment.

## 3. Deployment example <!-- ddd-anchor:3-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Ask a Cortex Agent about sales and related documents from Snowsight. The Snowflake Cortex Agent runs the model and coordinates the tools.

| Function | Component |
|---|---|
| Users and authorization | An authenticated Snowsight session and Snowflake role. Grant the permissions required for the Agent, Analyst, Search, and warehouse. |
| Fetch metrics | Cortex Analyst generates SQL from a sales semantic view and queries Snowflake analytics tables through the configured virtual warehouse. |
| Document search | Cortex Search indexes a Snowflake table whose exposed contents are restricted. The Search warehouse runs the source query for the index. |
| Execution diagnostics | A reviewer with monitoring privileges inspects events recorded in AI_OBSERVABILITY_EVENTS. |

Snowflake operates the underlying infrastructure for Cortex Agents, Search, warehouses, and data services. The customer manages agent configuration, semantic views, exposed documents, roles and permissions, and monitoring settings. No undocumented model runtime or external LLM placement is assumed. This illustrative configuration combines official sources and is untested; verify regions, permissions, models, and search results before deployment.

Grant the invoking role the permissions to use the agent and its tools. Cortex Analyst SQL is evaluated under the roles active in the session, including any active secondary roles. Standard Cortex Search in this example uses the search service owner's rights; restrict what authorized roles can retrieve by limiting the indexed input and grants on the search service. Agent telemetry may expose user questions and tool responses recorded in logs. Limit access to unmasked events to approved audit uses.

- [Configure Cortex Agent tools](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents-manage)
- [Cortex Agent authentication and permissions](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents-setup)
- [Cortex Search owner's rights](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-search/query-cortex-search-service)
- [Monitor Cortex Agent requests](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents-monitor)

Official sources: [Source 1](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-agents) and [Source 2](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-search/cortex-search-agents).
