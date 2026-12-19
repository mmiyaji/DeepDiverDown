# Metrics monitoring with Prometheus and Grafana <!-- ddd-anchor:prometheus-%E3%81%A8-grafana-%E3%81%AB%E3%82%88%E3%82%8B%E3%83%A1%E3%83%88%E3%83%AA%E3%82%AF%E3%82%B9%E7%9B%A3%E8%A6%96 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
An example in which Prometheus collects and stores target metrics, Grafana visualizes them, and Alertmanager sends notifications.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Targets or exporters expose an HTTP endpoint for metrics. Prometheus scrapes it periodically and stores the metrics as time-series data. It runs queries and evaluates recording and alerting rules, sending alerts to the notification component. Operators check dashboards and notifications.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Prometheus primarily handles numeric time-series metrics; this diagram does not show it as the sole store for logs and distributed traces. Pull-based collection needs network access to targets and a way to discover them. Design for label cardinality, retention, missing data, alert thresholds, notification routing, availability, and operational ownership. Grafana and Alertmanager are separate components.

## 4. Example implementation: Prometheus, Grafana, and Alertmanager <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bprometheusgrafanaalertmanager -->
Prometheus scrapes instrumented application or exporter endpoints and stores samples in a local time-series database. Grafana queries the Prometheus data source. Alerts triggered by Prometheus rules go to Alertmanager for grouping and routing. Users choose where to deploy the components.

| Function | Component |
|---|---|
| Metrics exposure | Application instrumentation or exporter |
| Scraping, storage, and rules | Prometheus |
| Visualization | Grafana |
| Notifications | Alertmanager and notification recipients |

In this example, users manage application and monitoring hosts separately and operate Prometheus, Grafana, Alertmanager, the local TSDB, and networking. Users manage settings, queries, and destinations. This example combines official sources and has not been tested; choose the OS, persistent disks, backups, and recipients when deploying it.

[Prometheus overview](https://prometheus.io/docs/introduction/overview/)、[Grafana and Prometheus](https://prometheus.io/docs/visualization/grafana/)、[Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/)。

## 5. Example implementation: EKS, Managed Prometheus, and Managed Grafana <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Beksmanaged-prometheusmanaged-grafana -->

Applications on EKS EC2 nodes expose Prometheus-format metrics and an Amazon Managed Service for Prometheus (AMP) managed scraper collects them periodically. Amazon Managed Grafana queries AMP workspace data. AMP evaluates rules, and Alertmanager routes notifications to Amazon SNS.

| Function | Component |
| --- | --- |
| Targets and exposed endpoints | Application Pods on EKS/EC2 with /metrics |
| Collection | AMP managed scraper |
| Time-series storage and rule evaluation | AMP workspace, rules, and Alertmanager |
| Dashboard | Amazon Managed Grafana |
| Notifications | Amazon SNS topic and subscribers |

The EKS control plane runs in an AWS-managed VPC. Users manage the Kubernetes API endpoint and cluster settings without directly accessing control-plane servers. AWS operates the managed scraper, AMP, Grafana, and SNS infrastructure; users manage settings, permissions, data, and alert content. These separate services run outside the EKS nodes. This example combines official sources and has not been tested; verify supported versions and networking before deployment.

Configure EKS private API access, target discovery, subnets, and IAM permissions for the scraper. Add AMP as a Grafana data source and configure workspace authentication and permissions. AMP Alertmanager can route directly only to an SNS topic in the same AWS account; configure its publish permission and subscriptions separately. This is a managed alternative with different operational responsibilities, not a drop-in swap for a self-hosted Prometheus server.

[EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html), [AMP managed collectors for EKS](https://docs.aws.amazon.com/prometheus/latest/userguide/AMP-collector-how-to.html), [Amazon Managed Grafana and Prometheus](https://docs.aws.amazon.com/grafana/latest/userguide/amazon-prometheus-data-source.html), [AMP Alertmanager](https://docs.aws.amazon.com/prometheus/latest/userguide/AMP-alert-manager.html), [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html).
