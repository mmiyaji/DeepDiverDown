# Monitoring and analysis with Datadog <!-- ddd-anchor:datadog-%E3%81%AB%E3%82%88%E3%82%8B%E7%9B%A3%E8%A6%96%E3%81%A8%E5%88%86%E6%9E%90 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
An example that collects metrics, logs, and traces from monitored hosts or applications and sends them to Datadog for investigation and notification.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Send measurements from targets to the host-side collector, which forwards them to an external monitoring platform. The platform analyzes and displays the received data and notifies operators under configured conditions. Operators use notifications and dashboards to investigate. Distinguish the monitored system's responsibility from the SaaS provider's.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Metrics, logs, and traces differ in collection settings, retention, and billing. Check API key and destination protection, redaction, traffic volume, Agent downtime, and delays. Configure OTLP receiving explicitly. For OTLP logs, enable both general Agent log collection and OTLP log ingestion. The vendor documents support for OTLP traces and metrics from Agent 6.32.0/7.32.0 and for OTLP logs from 6.48.0/7.48.0. Supported features depend on the ingestion method.

## 4. Example implementation: Datadog Agent and Datadog SaaS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bdatadog-agent-%E3%81%A8-datadog-saas -->
Run the Datadog Agent on the host to collect infrastructure metrics and configured logs. Instrumented applications send traces to an enabled APM Agent. Collection components send telemetry to the Datadog intake for each signal; SaaS dashboards and Monitors provide analysis and notifications. Configure APM instrumentation, log collection, Monitors, and recipients separately.

| Function | Component |
|---|---|
| Targets and collection | Instrumented application and host-side Datadog Agent |
| Ingestion and analysis | Datadog SaaS ingestion and analysis interface |
| Notifications | Datadog Monitor and notification recipients |
| Supported | Operator |

[Datadog Agent architecture](https://docs.datadoghq.com/agent/architecture/)、[OTLP endpoint](https://docs.datadoghq.com/opentelemetry/setup/otlp_ingest_in_the_agent/)、[Monitors](https://docs.datadoghq.com/monitors/)。


### AWS runtime environment <!-- ddd-anchor:aws-%E4%B8%8A%E3%81%AE%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83 -->

In this example, a Linux Amazon EC2 instance runs the monitored application and the Datadog host Agent. Application APM instrumentation and the host Agent have different roles. Datadog SaaS storage, dashboards, and notifications are off-host. The user configures Agent installation, key protection, the outbound network, and collection and redaction of logs and traces. EC2 itself does not provide SaaS capabilities.

| Role | Execution environment |
| --- | --- |
| Monitored target and host Agent | Amazon EC2 Linux host |
| Ingestion, storage, interface, and notifications | Datadog SaaS |

Datadog provides the SaaS infrastructure; users configure dashboards, Monitors, and notifications via the UI or public APIs. Internal storage topology is not shown. Users manage the EC2 guest OS and Agent, instrumentation, API keys, and destinations. The Agent initiates encrypted connections to Datadog. This is an untested representative example assembled from multiple sources; verify supported versions, egress destinations, and network paths before deployment.

[Datadog Agent network traffic](https://docs.datadoghq.com/agent/configuration/network/), [EC2 shared responsibility](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security.html), [Datadog Agent documentation](https://docs.datadoghq.com/agent/architecture/), [Amazon EC2 instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Instances.html).
