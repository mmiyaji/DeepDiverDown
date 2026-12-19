# Google Cloud Dataflow: Streaming Engine and Autoscaling <!-- ddd-anchor:google-cloud-dataflowstreaming-engine-%E3%81%A8%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Covers Streaming Engine, which moves part of streaming pipeline execution from worker VMs to the Dataflow service, and autoscaling, which adjusts the number of workers. It also contrasts these with Dataflow Shuffle for batch jobs.

## 2. Streaming Engine

Without Streaming Engine, streaming pipeline steps run on the worker VMs. Enabling Streaming Engine offloads some work to the Dataflow service backend, while workers continue to execute user code and other processing. This can reduce worker CPU, memory, and Persistent Disk use. Smaller machine types and boot disks are guidelines; sizing depends on the workload. Applying updates to the service itself does not require redeploying the pipeline.

The official page reviewed does not identify which parts of state, timers, or shuffle move to the service, so the breakdown was not verified.

Source: [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

## 3. Enabling Streaming Engine and its constraints <!-- ddd-anchor:3-%E6%9C%89%E5%8A%B9%E5%8C%96%E3%81%A8%E5%88%B6%E7%B4%84 -->

For new streaming jobs using the Beam SDK for Python 3 version 2.21.0 or later, Streaming Engine is enabled by default when CMEK is not used and the workers are in the same region as the job. From Python SDK 2.45.0, Dataflow Portable Runner (formerly Runner v2) is the only runner available and Streaming Engine cannot be disabled for streaming. Streaming Engine is enabled by default for Go SDK 2.33.0 or later. Java SDK 2.10.0 and later support it; for Java 2.11.0 and later, use --enableStreamingEngine on launch. Streaming Engine is required for Java streaming jobs that use the Portable Runner. To enable it for an already running job without Streaming Engine, drain the job and launch it again with the new setting. That limitation does not apply to all updates: while a Streaming Engine job is running, its minimum and maximum worker counts can be updated without changing the job ID. For code changes or options that cannot be changed in flight, use a compatible replacement job. The limit is 60 GB per key for input in open windows, including buffered elements and custom state. Going beyond it can stall the job and increase system lag. Instead of pinning a zone with `--zone`, use `--region` to select a supported region.

Source: [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

## 4. Horizontal Autoscaling <!-- ddd-anchor:4-%E6%B0%B4%E5%B9%B3%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

Horizontal Autoscaling for streaming jobs adjusts the worker count using inputs such as CPU utilization, pipeline parallelism, and source backlog. A custom unbounded Java source can report backlog through `getSplitBacklogBytes()` or `getTotalBacklogBytes()`. Horizontal Autoscaling is on by default for Streaming Engine jobs, and the latency tier adjusts sensitivity to backlog duration. It does not guarantee a specific latency or immediate scaling. To enable scaling for streaming jobs without Streaming Engine, select the `THROUGHPUT_BASED` algorithm and set the maximum worker count. Streaming Engine allows finer-grained adjustments to the worker count.

Sources: [Dataflow Horizontal Autoscaling](https://docs.cloud.google.com/dataflow/docs/horizontal-autoscaling) and [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

## 5. How this differs from Dataflow Shuffle <!-- ddd-anchor:5-dataflow-shuffle-%E3%81%A8%E3%81%AE%E9%81%95%E3%81%84 -->

Autoscaling is enabled by default for batch jobs. It estimates work by stage and reevaluates every 30 seconds. Without Dataflow Shuffle, workers keep shuffled data on their local disks, which can make scaling down difficult. Dataflow Shuffle moves batch shuffle to the service, while Streaming Engine moves streaming processing. The internal design and exact scope of Dataflow Shuffle were not verified from the documentation reviewed.

Source: [Dataflow Horizontal Autoscaling](https://docs.cloud.google.com/dataflow/docs/horizontal-autoscaling)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Worker VMs read input, share processing with Streaming Engine, and write results to the destination. The autoscaler changes worker counts using metrics such as CPU utilization and backlog. Dataflow Shuffle is for batch jobs and is not shown.

## 7. Implementation example: Java streaming job with Streaming Engine on Google Cloud <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bstreaming-engine-%E3%82%92%E6%9C%89%E5%8A%B9%E3%81%AB%E3%81%97%E3%81%9F-java-%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%9F%E3%83%B3%E3%82%B0%E3%82%B8%E3%83%A7%E3%83%96google-cloud -->

Using Apache Beam Java SDK 2.78.0 as an example, submit a streaming job that reads from Pub/Sub with Streaming Engine enabled. Managed Compute Engine workers execute the user code, and the service handles some of the processing. Results are written to BigQuery. This configuration has not been run. For submission and optimization, see [Job Optimization and Workers](reference-google-cloud-dataflow-job-optimization.md).

| Function | Component |
| --- | --- |
| Streaming input | Pub/Sub subscription |
| Worker VMs | Dataflow-managed Compute Engine VMs |
| Streaming Engine | Dataflow service backend |
| Autoscaler | Dataflow Horizontal Autoscaling |
| Output destination | BigQuery table |
| Job monitoring | Dataflow job monitoring interface |

Google operates the infrastructure for Dataflow, the Streaming Engine backend, Pub/Sub, and BigQuery. Customers configure job submission, Streaming Engine enablement, the maximum worker count, networking, service accounts, tables, and permissions. The internal architecture of Streaming Engine and the autoscaler is not shown because the public documentation reviewed does not verify it. Dataflow Shuffle is for batch jobs and is omitted from both the diagram and example.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The work offloaded by Streaming Engine, how backlog is handled for Pub/Sub input, and Dataflow Shuffle internals have not been verified. This representative configuration combines official documentation and has not been tested in a live environment.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)
- [Dataflow Horizontal Autoscaling](https://docs.cloud.google.com/dataflow/docs/horizontal-autoscaling)
- [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)
- [Dataflow monitoring interface](https://cloud.google.com/dataflow/docs/guides/using-monitoring-intf)

- [Dataflow Portable Runner (formerly Runner v2)](https://docs.cloud.google.com/dataflow/docs/portable-runner)
- [Dataflow streaming job updates](https://docs.cloud.google.com/dataflow/docs/guides/updating-a-pipeline)
- [Apache Beam 2.78.0 release](https://beam.apache.org/blog/beam-2.78.0/)
