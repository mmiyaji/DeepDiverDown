# MCP Toolbox for Databases

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Let an agent access a database safely through predefined tools.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

An MCP client discovers and invokes tools. The server uses its configured data source and query to return results. Manage tool configuration separately from the database.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Access depends on database permissions and tool configuration. Set read-only permissions, authentication, allowed SQL, handling for sensitive information, and query load limits explicitly.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

A self-hosted example connects custom MCP Toolbox tools to PostgreSQL and queries them from an MCP client. It does not require a cloud service.

| Function | Component |
|---|---|
| Agent / MCP client | Agent / MCP client |
| MCP tool server | MCP Toolbox |
| Database | PostgreSQL |
| Query result | Query result |
| Connection and tool definitions | Toolbox configuration |
| Tool administrator | Tool administrator |

The operator runs Toolbox and PostgreSQL on separate hosts and manages SQL definitions, authentication, database data, and backups. The client runtime and AI model provider are unspecified. This untested example combines official references; check database permissions and connectivity during implementation.

[MCP Toolbox introduction](https://googleapis.github.io/mcp-toolbox/)、[MCP Toolbox repository](https://github.com/googleapis/mcp-toolbox)。

## 5. Deployment example: Google Cloud Run and Cloud SQL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bgoogle-cloud-%E3%81%AE-cloud-runcloud-sql -->

Deploy the Apache-2.0 MCP Toolbox container to Cloud Run in the same Google Cloud project and provide read-only tools for Cloud SQL for PostgreSQL. This example uses Toolbox v1.16 configuration syntax.

| Functional role | Implementing component |
|---|---|
| Agent and client | MCP client authorized to invoke Cloud Run |
| MCP server | Toolbox container deployed to Cloud Run |
| Database | Cloud SQL for PostgreSQL |
| Query result | Client receiving the MCP response |
| Connection and tool definitions | `tools.yaml` mounted as a file from Secret Manager |
| Tool administrator | Operator managing the configuration file and Cloud Run revisions |

Google operates the infrastructure for Cloud Run, Cloud SQL, and Secret Manager. The customer configures and manages services and revisions, runtime identity, secrets, database users, and data. This example does not specify a model API. It combines official sources and is untested; verify permissions, private connectivity, and supported versions before deployment.

Toolbox's `cloud-sql-postgres` source opens an encrypted connection through the Go Connector. Grant the Cloud Run runtime service account access to the target secret and permissions to connect to Cloud SQL; configure database login and table-read permissions. If using a private IP, connect Cloud Run to the appropriate VPC. Google Cloud operates the container and database infrastructure. The operator manages SQL exposed through tools, parameters, database privileges, and container updates.

- [MCP Toolbox v1.16 — Cloud Run](https://mcp-toolbox.dev/v1.16.0/documentation/deploy-to/cloud-run/)
- [MCP Toolbox v1.16 — Cloud SQL for PostgreSQL Source](https://mcp-toolbox.dev/v1.16.0/integrations/cloud-sql-pg/source/)
- [Cloud SQL connections from Cloud Run](https://cloud.google.com/sql/docs/postgres/connect-run)
- [Cloud Run secrets](https://cloud.google.com/run/docs/configuring/services/secrets)
- [MCP Toolbox license](https://github.com/googleapis/mcp-toolbox/blob/main/LICENSE)
