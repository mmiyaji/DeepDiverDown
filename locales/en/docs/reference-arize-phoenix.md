# Arize Phoenix overview (trace collection, storage, evaluation, experimentation, and prompt management). <!-- ddd-anchor:arize-phoenix-%E3%81%AE%E6%A6%82%E8%A6%81%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B9%E5%8F%8E%E9%9B%86%E4%BF%9D%E5%AD%98%E8%A9%95%E4%BE%A1%E5%AE%9F%E9%A8%93%E3%83%97%E3%83%AD%E3%83%B3%E3%83%97%E3%83%88%E7%AE%A1%E7%90%86 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Phoenix is a source-available observability platform for experimenting with, evaluating, and troubleshooting LLM applications. It provides tracing, evaluations, datasets, experiments, prompt management, and a Playground. Elastic License 2.0 (ELv2) restricts offering substantial functionality to third parties as a hosted or managed service. The GitHub README states that some code is patent-protected. The vendor says the self-hosted software has no usage fees or feature limits, can keep data in your environment, and can run air-gapped. Sources were originally accessed on November 28, 2026.

- [Phoenix (GitHub)](https://github.com/Arize-ai/phoenix)
- [Phoenix self-hosting](https://arize.com/docs/phoenix/self-hosting)

## 2. Instrumentation <!-- ddd-anchor:2-%E8%A8%88%E8%A3%85 -->

Phoenix is built on OpenTelemetry and is described as language- and framework-independent. OpenInference provides automatic instrumentation and lists integrations for many frameworks and LLM providers. Instrumentation in the application creates spans and sends them to Phoenix. The support list and versions were not verified.

- [Phoenix (GitHub)](https://github.com/Arize-ai/phoenix)

## 3. Collector and interface <!-- ddd-anchor:3-%E3%82%B3%E3%83%AC%E3%82%AF%E3%82%BF%E3%83%BC%E3%81%A8%E7%94%BB%E9%9D%A2 -->

Phoenix is a containerized application with a web UI, trace collector, and SQL database. `PHOENIX_PORT` (6006 by default) serves the UI and OTLP HTTP (`/v1/traces`); `PHOENIX_GRPC_PORT` (4317 by default) accepts OTLP gRPC. Enabling `PHOENIX_ENABLE_PROMETHEUS` exposes Prometheus metrics on port 9090 (disabled by default). The collector's internal queues and persistence guarantees were not documented in the sources checked.

- [Phoenix architecture](https://arize.com/docs/phoenix/self-hosting/architecture)
- [Phoenix configuration](https://arize.com/docs/phoenix/self-hosting/configuration)

## 4. Storage <!-- ddd-anchor:4-%E4%BF%9D%E5%AD%98 -->

SQLite is the default and creates a file in a temporary directory if `PHOENIX_SQL_DATABASE_URL` is unset. The vendor recommends SQLite for local development and individual use, and PostgreSQL 14 or later for production and multiple users. `PHOENIX_WORKING_DIR` (default: `~/.phoenix/`) is the location for saving, loading, and exporting; a persistent volume is recommended for SQLite. Stored data includes projects, traces, datasets, and experiments. PostgreSQL supports a separate schema through `PHOENIX_SQL_DATABASE_SCHEMA` and a read replica through `PHOENIX_SQL_DATABASE_READ_REPLICA_URL`. Retention is controlled by `PHOENIX_DEFAULT_RETENTION_POLICY_DAYS` (0 by default, meaning indefinite) and can be overridden for each project in the UI.

The documented scaling example places multiple instances sharing one PostgreSQL database behind a load balancer. Each instance is single-tenant; use separate instances for team isolation. The vendor directs large-scale ingestion and OLAP users to Arize AX, a separate product outside this reference's scope.

- [Phoenix architecture](https://arize.com/docs/phoenix/self-hosting/architecture)
- [Phoenix configuration](https://arize.com/docs/phoenix/self-hosting/configuration)

## 5. Evaluation, datasets, experiments, and prompts <!-- ddd-anchor:5-%E8%A9%95%E4%BE%A1%E3%83%87%E3%83%BC%E3%82%BF%E3%82%BB%E3%83%83%E3%83%88%E5%AE%9F%E9%A8%93%E3%83%97%E3%83%AD%E3%83%B3%E3%83%97%E3%83%88 -->

The GitHub README describes evaluations, datasets, experiments, prompt management, and the Playground. Response and retrieval quality can be assessed using LLM judges, code-based checks, or human evaluation. Datasets are versioned collections of examples for experiments, evaluations, and fine-tuning. Experiments track and compare changes to prompts, models, and retrieval. Prompt management includes versioning, tagging, and testing. The Playground compares models, tunes parameters, and replays recorded LLM calls. LLM-based evaluations and model runs in the Playground connect to configured providers, which can be hosted or local, for example using Ollama or vLLM. The README also lists a built-in AI agent (PXI) and a remote MCP server; their details were not verified.

- [Phoenix (GitHub)](https://github.com/Arize-ai/phoenix)

## 6. Authentication <!-- ddd-anchor:6-%E8%AA%8D%E8%A8%BC -->

Authentication supports OAuth2, LDAP, and local accounts, with role-based access control. `PHOENIX_HOST` defaults to `127.0.0.1` (`::` in the Docker image and Helm chart). In Phoenix v21 and later, when `PHOENIX_ENABLE_AUTH` is unset, authentication is enabled for non-loopback bind addresses and disabled for loopback. The initial administrator `admin@localhost` has default password `admin` (`PHOENIX_DEFAULT_ADMIN_INITIAL_PASSWORD`), which must be changed for production. The sources checked did not state a fixed default value for `PHOENIX_ENABLE_AUTH`.

- [Phoenix configuration](https://arize.com/docs/phoenix/self-hosting/configuration)
- [Phoenix self-hosting](https://arize.com/docs/phoenix/self-hosting)

## 7. Example implementation: Phoenix container and PostgreSQL on self-managed servers <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E4%B8%8A%E3%81%AE-phoenix-%E3%82%B3%E3%83%B3%E3%83%86%E3%83%8A%E3%81%A8-postgresql -->

| Function | Component |
| --- | --- |
| LLM application and instrumentation | Application with OpenInference instrumentation |
| Collector, interface, authentication, evaluations, experiments, and prompts | Phoenix server (Docker Hub container) |
| SQL database | PostgreSQL (14 or later) |
| Configured model provider | Model called by LLM-based evaluation or the Playground, deployed locally or hosted |

The operator runs Phoenix, PostgreSQL, and the OS on their own servers. This is a representative example based on official documentation, not a customer case or a tested deployment. Documented options include Docker, Compose, Helm, AWS CloudFormation, and templates for Railway, Render, Google Cloud Run, and Azure. The official connection settings cover Phoenix Cloud URLs, but this example does not cover that service's internals or current plans. Arize AX is a separate product. Production server counts, TLS, backups, and versions were not verified.
