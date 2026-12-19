# Monitoring and analysis with New Relic <!-- ddd-anchor:new-relic-%E3%81%AB%E3%82%88%E3%82%8B%E7%9B%A3%E8%A6%96%E3%81%A8%E5%88%86%E6%9E%90 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
An example that sends application and infrastructure telemetry to New Relic for queries, visualization, and alerts.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Send application and host telemetry to the monitoring platform through appropriate instrumentation or agents. Query and analyze the received data, and notify operators when alert conditions are met. Treat on-host agents and the external SaaS as distinct components.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Infrastructure Agent and APM instrumentation are separate and each requires installation and configuration. Cloud integrations and OTLP may use other paths. Check NRDB retention and ingest limits, attributes, sampling, sensitive log data, and ingest license key management. Configuring an alert condition alone does not automatically resolve an incident.

## 4. Example implementation: New Relic agents and SaaS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bnew-relic-agents-%E3%81%A8-saas -->
The Infrastructure Agent collects host data and configured logs. The APM Agent runs inside the application and sends application performance data to New Relic. If a supported APM agent also forwards logs, choose routes so the host agent does not send duplicates of the same logs. Query relevant NRDB data with NRQL and use it in dashboards and alert conditions. Storage and retrieval vary with ingestion method and signal.

| Function | Component |
|---|---|
| Application performance | New Relic APM Agent inside the application |
| Host and logs | Infrastructure Agent on the host |
| Storage and search | New Relic SaaS: NRDB and NRQL |
| Notifications and investigation | New Relic Alerts, dashboards, and operators |

[Infrastructure monitoring](https://docs.newrelic.com/docs/infrastructure/introduction-infra-monitoring/), [Infrastructure agent behavior](https://docs.newrelic.com/docs/infrastructure/infrastructure-agent/manage-your-agent/agent-behavior/), [NRDB](https://docs.newrelic.com/docs/data-apis/get-started/nrdb-horsepower-under-hood/), [Data limits](https://docs.newrelic.com/docs/data-apis/manage-data/view-system-limits/).


### AWS runtime environment <!-- ddd-anchor:aws-%E4%B8%8A%E3%81%AE%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83 -->

In this example, a Linux Amazon EC2 instance runs the monitored application and the New Relic host Agent. Application APM instrumentation and the host Agent have different roles. New Relic SaaS storage, dashboards, and notifications are off-host. The user configures Agent installation, key protection, the outbound network, and collection and redaction of logs and traces. EC2 itself does not provide SaaS capabilities.

| Role | Execution environment |
| --- | --- |
| Monitored target and host Agent | Amazon EC2 Linux host |
| Ingestion, storage, interface, and notifications | New Relic SaaS |

New Relic provides the SaaS infrastructure; users configure queries, dashboards, and alerts via the public UI or APIs. Internal NRDB topology is not shown. Users manage the EC2 guest OS, Infrastructure Agent, in-app APM Agent, credentials, and collection targets. The Infrastructure Agent and APM Agent independently send data to New Relic. This is an untested representative example assembled from multiple sources; verify agent versions and network paths before deployment.

[Infrastructure agent behavior](https://docs.newrelic.com/docs/infrastructure/infrastructure-agent/manage-your-agent/agent-behavior/), [EC2 shared responsibility](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-security.html), [New Relic Agent documentation](https://docs.newrelic.com/docs/infrastructure/infrastructure-agent/linux-installation/package-manager-install/), [Amazon EC2 instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Instances.html).
