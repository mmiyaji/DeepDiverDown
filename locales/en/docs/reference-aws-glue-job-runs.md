# AWS Glue: Job Runs and Workers <!-- ddd-anchor:aws-glue%E3%82%B8%E3%83%A7%E3%83%96%E3%81%AE%E5%AE%9F%E8%A1%8C%E3%81%A8%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Covers a single run of a Glue Spark ETL job. It traces the start request, worker provisioning, reading input and writing output, Glue job bookmark updates, and logs and metrics. Glue crawlers and the AWS Glue Data Catalog are covered in a separate diagram (AWS Glue: Data Catalog and Crawlers).

## 2. Start and Configuration <!-- ddd-anchor:2-%E8%B5%B7%E5%8B%95%E3%81%A8%E8%A8%AD%E5%AE%9A -->

A job definition includes the script's S3 path, IAM role, AWS Glue version, worker type and count, bookmark setting, retry count (0–10), and timeout. A run starts with this definition and any parameters overridden at launch. The default concurrency limit is one run per job. With queuing disabled, a start request fails when it reaches the limit. With queuing enabled, eligible runs may wait when concurrency limits are reached or resources are temporarily unavailable. AWS documents that queue retries stop after 15 minutes or 10 attempts, whichever comes first, and do not guarantee that the run starts or succeeds. Queue retries are separate from the timeout after a run has started; a run that times out is not retried. Source: [Spark job properties](https://docs.aws.amazon.com/glue/latest/dg/add-job.html)

## 3. Workers and DPUs <!-- ddd-anchor:3-%E3%83%AF%E3%83%BC%E3%82%AB%E3%83%BC%E3%81%A8-dpu -->

1 DPU is 4 vCPUs and 16 GB of memory. DPUs per worker type are 1 for G.1X, 2 for G.2X, 4 for G.4X, and 8 for G.8X, and in each case one worker hosts one Spark executor. G.025X is 0.25 DPU and is intended for streaming jobs on Glue 3.0 and later. G.12X, G.16X, and R.1X–R.8X have longer startup latency and are available only in a limited set of Regions. Jobs on Glue 2.0 and later do not use Maximum capacity; instead, they are specified by worker type and number of workers. Billing is based on the number of DPUs used and the duration of use. Which worker hosts the driver could not be confirmed in official documentation, so the diagram also treats it as a separate component.

## 4. Job Bookmarks <!-- ddd-anchor:4-%E3%82%B8%E3%83%A7%E3%83%96%E3%83%96%E3%83%83%E3%82%AF%E3%83%9E%E3%83%BC%E3%82%AF -->

A bookmark is state kept per job name; it stores the source, transformation, and sink elements separately, distinguished by `transformation_ctx`. The script retrieves the latest state with `job.init` and saves it with `job.commit`. For S3 input, new files are identified by the object's last-modified time, so updated files are reprocessed. For JDBC input, the determination is made using bookmark keys such as the primary key.

There are three settings: Enable, Disable (default), and Pause. Pause does not update the state. Resetting or rewinding does not delete files at the output location, so to avoid duplicates, use a separate output location. Deleting the job also deletes its bookmark. Source: [Job bookmarks](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html)

## 5. Results and Logs <!-- ddd-anchor:5-%E7%B5%90%E6%9E%9C%E3%81%A8%E3%83%AD%E3%82%B0 -->

Executors write to the target. Job metrics can be enabled in the job configuration for CloudWatch. AWS Glue 5.0 jobs support real-time logging; with earlier versions, in-run logging depends on the applicable continuous logging settings. Configure the Spark UI with a log output location. Source: [Spark job properties](https://docs.aws.amazon.com/glue/latest/dg/add-job.html)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Select `run-and-bookmark` in order. The start request and settings determine which workers are allocated. The driver loads the bookmark, and executors read unprocessed inputs and write the output. The bookmark advances on success. The next run can process new S3 files or files updated since the last run. Bookmarks do not guarantee deduplication of output.

## 7. Implementation Example: AWS Glue Spark Job <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-glue-%E3%81%AE-spark-%E3%82%B8%E3%83%A7%E3%83%96 -->

This example runs a Glue Spark job on G.1X workers. It reads S3 input, uses bookmarks to process new or updated files, and writes to a separate S3 prefix. The configuration is based on official documentation and has not been tested.

| Function | Component |
| --- | --- |
| Run start request | Glue Trigger, or a manual or API-initiated run |
| Script and run configuration | Script on S3 and job definition |
| Job run management | Glue job run (Job Run) |
| Spark driver, executors | Workers on Glue-managed execution infrastructure |
| Job bookmarks | Glue per-job state |
| Input data, output location | Amazon S3 |
| Logs and metrics | Amazon CloudWatch Logs and metrics |

The component added in the implementation is the IAM execution role. AWS provisions and operates the workers and job infrastructure, and users cannot directly access the internals. Users manage the job definition, worker type, number of workers, script, permissions, and data. Glue's internal infrastructure configuration could not be confirmed in public documentation, so it has not been added to the diagram. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The following are unconfirmed: which worker hosts the driver, the time required to provision workers, details of where bookmarks are stored, and behavior in a real environment.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Configuring job properties for Spark jobs in AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/add-job.html)
- [Tracking processed data using job bookmarks](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html)
- [AWS Glue How it works](https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html)
- [Logging and monitoring in AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/logging-and-monitoring.html)

- [AWS Glue real-time logging by version](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuous-logging.html)
