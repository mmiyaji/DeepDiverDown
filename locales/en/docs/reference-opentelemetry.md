# Distributed tracing and sampling with OpenTelemetry <!-- ddd-anchor:opentelemetry-%E3%81%AE%E5%88%86%E6%95%A3%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%B3%E3%82%B0%E3%81%A8%E3%82%B5%E3%83%B3%E3%83%97%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

A fictional Order API calls an Inventory API. The diagram shows application traffic separately from the pipeline that collects spans emitted by instrumentation. The example assumes the sending side is configured to record the relevant spans.

Sources: [OpenTelemetry Context propagation](https://opentelemetry.io/docs/concepts/context-propagation/), [Collector Configuration](https://opentelemetry.io/docs/collector/configuration/)

## 2. Trace Context propagation <!-- ddd-anchor:2-trace-context-%E3%81%AE%E4%BC%9D%E6%92%AD -->

The Order API puts Trace Context into the HTTP request to the Inventory API. When the Inventory API extracts it, it can create child spans with the same Trace ID. Missing instrumentation or propagation affects which spans and parent-child relationships can be observed.

Source: [OpenTelemetry Context propagation](https://opentelemetry.io/docs/concepts/context-propagation/)

## 3. OTLP and the Collector <!-- ddd-anchor:3-otlp-%E3%81%A8-collector -->

SDK exporters send each API's spans to the Collector using OTLP. The traces pipeline consists of receivers, processors, and exporters. Context on business HTTP requests and span data sent over OTLP travel through separate communications.

Sources: [OTLP Specification](https://opentelemetry.io/docs/specs/otlp/), [Collector Configuration](https://opentelemetry.io/docs/collector/configuration/)

## 4. Deciding which traces to keep <!-- ddd-anchor:4-%E4%BF%9D%E6%8C%81%E3%81%AE%E5%88%A4%E5%AE%9A -->

Head sampling decides early in a trace, whereas tail sampling decides from spans it has collected. This example retains traces containing an ERROR span. The Collector must receive the necessary spans before making its decision, and spans for a given Trace ID must reach the same sampling instance. Spans already dropped upstream cannot inform this decision.

Sources: [OpenTelemetry Sampling](https://opentelemetry.io/docs/concepts/sampling/), [Tail Sampling Processor](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/processor/tailsamplingprocessor)

## 5. Compare observations with the design <!-- ddd-anchor:5-%E8%A6%B3%E6%B8%AC%E7%B5%90%E6%9E%9C%E3%81%A8%E8%A8%AD%E8%A8%88%E3%81%AE%E7%85%A7%E5%90%88 -->

The backend can show only spans it receives. If a successful order cannot be found, check the retention rules, instrumentation and context propagation, and collection path before comparing observations with the design. A sample that keeps only errors cannot reveal the error rate across all requests.

Sources: [OpenTelemetry Context propagation](https://opentelemetry.io/docs/concepts/context-propagation/), [Collector Configuration](https://opentelemetry.io/docs/collector/configuration/), [OpenTelemetry Sampling](https://opentelemetry.io/docs/concepts/sampling/)

## 6. Example implementation: routing and sampling gateways on Kubernetes <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bkubernetes-%E3%81%AE%E5%88%86%E9%85%8D%E3%82%B5%E3%83%B3%E3%83%97%E3%83%AA%E3%83%B3%E3%82%B0-gateway -->
Two tiers of OpenTelemetry Collectors run on Amazon EKS EC2 nodes and send order processing traces to Jaeger. The user operates the Collectors and Jaeger on Kubernetes.

| Functional role | Component in this example |
|---|---|
| Order client | HTTP test client |
| Order API and instrumentation | Order API and OpenTelemetry SDK |
| Inventory API and instrumentation | Inventory API and OpenTelemetry SDK |
| Telemetry ingestion | Collector ingress Deployment |
| Trace retention decisions | Collector sampling Deployment |
| Export retained traces | Collector sampling Deployment |
| Distributed trace storage and search | Jaeger ingestion and query Deployment with Amazon OpenSearch Service outside the cluster |

- **Headless Service for the second Collector tier**. The ingress tier resolves the set of sampling replicas.

Route spans with the same Trace ID to the same sampling instance. Changing the backend replica set can change the mapping and split spans from one trace. Observe late arrivals and missed decisions during scaling and restarts; retained traces are not guaranteed complete.

The EKS control plane runs in an AWS-managed VPC. Users can use the Kubernetes API and configure endpoint exposure but have no direct control-plane server access. EKS helps provision and update nodes; users manage applications, Collectors, Jaeger, settings, and permissions. OpenSearch Service is separate from the cluster: AWS operates its infrastructure, while users manage the domain settings and data. This example combines multiple official sources and has not been tested; verify version compatibility, access control, recovery, and scaling before deployment.

The Collector's OTLP endpoint limits client access and uses TLS. Jaeger connects over HTTPS to the OpenSearch domain in the VPC using a dedicated internal user restricted to trace indexes. This setup does not combine the internal user with a domain policy requiring IAM-signed requests; it protects the domain with network reachability restrictions and fine-grained access control. Set retention policies separately for temporary Collector sampling state and trace indexes stored in OpenSearch.

Official documentation
- [OpenTelemetry Collector gateway pattern](https://opentelemetry.io/docs/collector/deploy/gateway/)
- [Tail Sampling Processor](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/processor/tailsamplingprocessor)
- [Jaeger APIs](https://www.jaegertracing.io/docs/latest/apis/)
- [Jaeger storage](https://www.jaegertracing.io/docs/2.23/storage/)
- [Amazon OpenSearch Service access control](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/fgac.html)
- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/create-managed-node-group.html)
