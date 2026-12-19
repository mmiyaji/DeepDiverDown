# Google Cloud Dataflow Pipeline Architecture <!-- ddd-anchor:google-cloud-dataflow-%E3%81%AE%E3%83%91%E3%82%A4%E3%83%97%E3%83%A9%E3%82%A4%E3%83%B3%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Shows how Google Cloud Dataflow runs an Apache Beam pipeline that transforms and aggregates incoming order events and writes the results to BigQuery. Dataflow is a managed execution service for both batch and streaming workloads.

Source: [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)

## 2. Beam pipelines <!-- ddd-anchor:2-beam-%E3%83%91%E3%82%A4%E3%83%97%E3%83%A9%E3%82%A4%E3%83%B3 -->
Users create a Pipeline with the Apache Beam SDK and use PCollections as logical collections for input, intermediate, and output data. They connect transforms such as ParDo to define a processing graph and use the Dataflow Runner to execute it.

Sources: [Use Apache Beam to build pipelines](https://cloud.google.com/dataflow/docs/guides/use-beam) and [Beam programming guide](https://beam.apache.org/documentation/programming-guide/)

## 3. Input and transforms <!-- ddd-anchor:3-%E5%85%A5%E5%8A%9B%E3%81%A8%E5%A4%89%E6%8F%9B -->
This example reads order events from Pub/Sub and uses Beam transforms for validation, keying, and windowed aggregation. The input connector and transform details depend on the pipeline code and selected I/O.

Source: [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)

## 4. Dataflow Runner and workers <!-- ddd-anchor:4-dataflow-runner-%E3%81%A8%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC -->
The Dataflow Runner executes the Beam graph as a Dataflow job. The service manages the workers that run the pipeline across machines and provides an execution environment for batch or streaming workloads.

Source: [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)

## 5. Output and monitoring <!-- ddd-anchor:5-%E5%87%BA%E5%8A%9B%E3%81%A8%E7%9B%A3%E8%A6%96 -->
The pipeline can write the aggregated PCollection to a sink such as BigQuery. The Dataflow monitoring interface and Cloud Monitoring show job status, stage metrics, and bottlenecks.

Sources: [Dataflow monitoring interface](https://cloud.google.com/dataflow/docs/guides/using-monitoring-intf) and [Dataflow product overview](https://cloud.google.com/products/dataflow)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
In the diagram, a Beam Pipeline reads order events from Pub/Sub and aggregates them using PCollections and transforms. The Dataflow Runner distributes the execution across workers. The job writes the results to BigQuery and is monitored separately.

Source: [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)

## 7. References <!-- ddd-anchor:7-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)
- [Use Apache Beam to build pipelines](https://cloud.google.com/dataflow/docs/guides/use-beam)
- [Dataflow monitoring interface](https://cloud.google.com/dataflow/docs/guides/using-monitoring-intf)
- [Dataflow product overview](https://cloud.google.com/products/dataflow)

## 8. Implementation example: Pub/Sub → Dataflow (Beam) → BigQuery <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bpubsub-dataflowbeam-bigquery -->

This example submits an order aggregation pipeline defined in the Apache Beam SDK to Dataflow. The pipeline reads from Pub/Sub, aggregates the orders by window, and writes to BigQuery using a dedicated worker service account.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Order event input | Pub/Sub subscription | Delivers order events from the topic to the Dataflow job. |
| Processing graph definition, distributed data collections, keying, and windowed aggregation | Beam SDK Pipeline, PCollections, and transforms | Defines a processing graph for event validation, event-time windowing, and per-key aggregation. |
| Orchestration and infrastructure for distributed task execution | Dataflow Runner and managed workers | Executes the Beam graph as a distributed streaming job. |
| Analytics table | BigQuery aggregate table | Writes data through BigQueryIO according to the schema. |
| Job monitoring | Dataflow Monitoring | Inspect stage metrics and job status. |

The following components are added in this implementation.

- Worker service account. Grant permissions for Pub/Sub reads, writes to the target BigQuery table, and other requirements for job execution.

On a development machine, submit a Java Beam SDK job with the Dataflow Runner. Use Cloud Storage for staging the dependency JARs and storing temporary files. Dataflow-managed Compute Engine workers aggregate `PubsubIO` input by window and write to a BigQuery table through `BigQueryIO` using the Storage Write API. View job stages and processing status in the Dataflow monitoring interface.

- [Dataflow workers and staging](https://docs.cloud.google.com/dataflow/docs/request-quotas)
- [Streaming writes from Dataflow to BigQuery](https://docs.cloud.google.com/dataflow/docs/guides/write-to-bigquery)

Official documentation

- [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)
- [Use Apache Beam to build pipelines](https://cloud.google.com/dataflow/docs/guides/use-beam)
- [Dataflow monitoring interface](https://cloud.google.com/dataflow/docs/guides/using-monitoring-intf)
- [Dataflow product overview](https://cloud.google.com/products/dataflow)
- [Dataflow security and permissions](https://docs.cloud.google.com/dataflow/docs/concepts/security-and-permissions)
- [Beam Programming Guide](https://beam.apache.org/documentation/programming-guide/)

This example assumes Apache Beam Java SDK 2.78.0 and the Streaming Java Runner without Streaming Engine. The Dataflow support table lists the relevant Java core SDK and Google Cloud I/O modules, but this pipeline has not been tested. When a Java workload requires Dataflow Portable Runner (formerly Runner v2), such as for multiple languages or a custom container, streaming jobs require Streaming Engine. The illustrated job runs on Dataflow-managed Compute Engine workers in a customer-specified VPC and subnet. Google operates the Dataflow, Pub/Sub, BigQuery, and Cloud Storage infrastructure. Customers configure job submission, termination, and monitoring, code, networking, worker service accounts, tables, and permissions. Individual VMs are not assumed to be managed manually. Network paths, windowing, and delivery guarantees are unspecified; the example combines official documentation and has not been run.

- [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

- [Dataflow Portable Runner (formerly Runner v2)](https://docs.cloud.google.com/dataflow/docs/portable-runner)
- [Dataflow SDK support status](https://docs.cloud.google.com/dataflow/docs/support/sdk-version-support-status)
