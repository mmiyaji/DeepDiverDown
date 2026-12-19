# Google Cloud Dataflow: Job Optimization and Workers <!-- ddd-anchor:google-cloud-dataflow%E3%82%B8%E3%83%A7%E3%83%96%E3%81%AE%E6%9C%80%E9%81%A9%E5%8C%96%E3%81%A8%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Follows an Apache Beam pipeline as it becomes a Dataflow job, is optimized, and runs on workers. This flow is shared by batch and streaming jobs.

## 2. Building the execution graph <!-- ddd-anchor:2-%E5%AE%9F%E8%A1%8C%E3%82%B0%E3%83%A9%E3%83%95%E3%81%AE%E6%A7%8B%E7%AF%89 -->

Beam runs the pipeline launch code locally and turns calls to sources, sinks, and transforms into nodes in the execution graph. Code inside `DoFn` executes on the workers. During construction, it checks for the existence and accessibility of Cloud Storage buckets, BigQuery tables, and Pub/Sub topics and subscriptions.

Source: [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)

## 3. Submission and validation <!-- ddd-anchor:3-%E6%8A%95%E5%85%A5%E3%81%A8%E6%A4%9C%E8%A8%BC -->

In the documented Dataflow lifecycle, the execution graph is serialized to JSON and submitted to the service. After validation, it becomes a job and the submitter receives a job ID for monitoring. The example illustrates direct submission from a development machine, not template launch or the internal wire format of the Portable Runner.

Source: [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)

## 4. Graph optimization <!-- ddd-anchor:4-%E3%82%B0%E3%83%A9%E3%83%95%E3%81%AE%E6%9C%80%E9%81%A9%E5%8C%96 -->

The service may modify the graph. The main change is step fusion: intermediate PCollections are not materialized within fused sections. As long as data dependencies are preserved, steps may execute in a different order from the one specified. Dataflow performs local partial combining before aggregations such as `GroupByKey`. For bounded data it combines as much as possible; for unbounded data it may skip partial combining to prioritize low latency.

Source: [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)

## 5. Worker execution <!-- ddd-anchor:5-%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC%E3%81%A7%E3%81%AE%E5%AE%9F%E8%A1%8C -->

The service distributes work across workers and threads. It parallelizes horizontally across workers and vertically across CPU cores and threads on each VM. The public documentation reviewed does not explain exactly how stages are assigned, so the diagram shows only the assignment relationship.

Sources: [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle) and [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Build the execution graph locally, stage its dependencies, and submit it as JSON. The service validates and optimizes the job, then workers execute its fused stages. Write the results to the sink and use the job ID to check its status.

## 7. Implementation example: Submitting a Java Beam job to Dataflow on Google Cloud <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bjava-beam-%E3%82%B8%E3%83%A7%E3%83%96%E3%82%92-dataflow-%E3%81%B8%E6%8A%95%E5%85%A5google-cloud -->

This example uses Apache Beam Java SDK 2.78.0 on a development machine to build the execution graph and submit it with the Dataflow Runner. Dataflow’s support table lists the applicable Java core SDK and Google Cloud I/O modules for this release. Cloud Storage stages dependencies and holds temporary files. The Dataflow service validates and optimizes the job, and managed Compute Engine workers process data and write it to BigQuery. The example configuration has not been run.

| Function | Component |
| --- | --- |
| Pipeline code and execution graph | Java Beam SDK on a development machine |
| Dependency staging location | Cloud Storage |
| Validated job, graph optimization, and fused stages | Dataflow service |
| Workers | Dataflow-managed Compute Engine VMs |
| Output destination | BigQuery table |
| Job monitoring | Dataflow job monitoring interface |

Google operates Dataflow and the underlying service infrastructure. Customers configure job submission, termination, and monitoring, as well as code, networking, worker service accounts, tables, and permissions. The diagram omits the managed services’ internals. For Cloud Storage staging, see the [documentation on workers and staging](https://docs.cloud.google.com/dataflow/docs/request-quotas). The pipeline lifecycle page does not cover staging or worker VM management.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Which steps are fused depends on the graph; this specific example has not been tested. The stage assignment internals, worker VM startup order, and behavior in a live environment have not been verified. This is a representative configuration assembled from official documentation.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)
- [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)
- [Dataflow workers and staging](https://docs.cloud.google.com/dataflow/docs/request-quotas)
- [Dataflow monitoring interface](https://cloud.google.com/dataflow/docs/guides/using-monitoring-intf)

- [Dataflow pipeline lifecycle](https://docs.cloud.google.com/dataflow/docs/pipeline-lifecycle)
- [Dataflow SDK support status](https://docs.cloud.google.com/dataflow/docs/support/sdk-version-support-status)
