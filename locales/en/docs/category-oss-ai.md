# Comparing New Open-Source Data and AI Technologies <!-- ddd-anchor:oss-%E3%81%AE%E6%96%B0%E3%81%97%E3%81%84%E3%83%87%E3%83%BC%E3%82%BFai-%E6%8A%80%E8%A1%93%E3%81%AE%E9%81%95%E3%81%84 -->

This comparison covers observability for LLM applications only; other diagrams in this category are not included.

| Aspect | Langfuse | Arize Phoenix |
| --- | --- | --- |
| Features | An observability platform that provides **tracing, evaluation, and prompt management** for LLM applications. | Collect traces with **OpenTelemetry/OpenInference instrumentation** and provide evaluation, experiments, and prompt management in one web application |
| Data and execution models | Web receives SDK or OpenTelemetry events, and Worker processes them asynchronously. Traces, observations, and scores are stored in columnar form | Stores projects, traces, spans, datasets, and experiments in SQL. A single server process provides the collector, UI, evaluation, experiments, and prompt management |
| Consistency and durability | Web saves events to S3 and enqueues their references in Redis. Worker reads the events from S3 and writes to ClickHouse | SQLite (default) or PostgreSQL 14 or later. Retention is indefinite by default |
| Scaling | Send records through an SDK, OpenTelemetry, or the API | Place multiple instances sharing PostgreSQL behind a load balancer. Each instance is single-tenant. The vendor directs high-volume ingestion to its separate Arize AX product |
| Deployment and operations | Self-hosted (Web, Worker, ClickHouse, PostgreSQL, Redis/Valkey, and S3-compatible storage). An AWS EKS/Fargate example is also available | Self-host with Docker, Helm, or CloudFormation. One container serves port 6006 (UI and OTLP HTTP) and port 4317 (OTLP gRPC) |
| Best uses | Trace investigation and evaluation for AI applications | LLM application trace investigation, evaluation with LLMs or code, dataset-driven experiments, and prompt versioning. LLM-based evaluation and model runs in the Playground connect to configured local or hosted model providers |
| Caveats | Multiple components. The operator handles Langfuse and ClickHouse upgrades, recovery, and monitoring | In Phoenix v21 and later, authentication follows the bind address when not explicitly configured and is enabled for non-loopback addresses. Do not assume this default on earlier versions. Change the default initial administrator password before production use. Internal ingestion guarantees were not verified |
| License | The core is MIT-licensed; some governance features require a commercial license | Elastic License 2.0 (not an OSI-approved open-source license) |

Based on official documentation as of November 2026. Unverified details are marked as such.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Separate Web from Worker for asynchronous processing and store traces in a columnar database → **Langfuse**
- Operate a self-hosted stack including ClickHouse → **Langfuse**
- Bring tracing, experiments, and prompt management together in a single web application → **Arize Phoenix**
- Start small with only SQLite or PostgreSQL → **Arize Phoenix**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Langfuse architecture](https://langfuse.com/handbook/product-engineering/architecture)
- [Langfuse Self-hosting infrastructure](https://langfuse.com/self-hosting/configuration/scaling)
- [Phoenix (GitHub)](https://github.com/Arize-ai/phoenix)
- [Phoenix self-hosting](https://arize.com/docs/phoenix/self-hosting)
