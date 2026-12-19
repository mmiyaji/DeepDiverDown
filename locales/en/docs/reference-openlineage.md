# OpenLineage Architecture Fundamentals <!-- ddd-anchor:openlineage-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Follow the two transformation jobs that turn raw orders into daily sales and the RunEvents sent during those jobs. The example simplifies the relationships among OpenLineage Jobs, Runs, and Datasets.

Source: [OpenLineage Object Model](https://openlineage.io/docs/1.47.0/spec/object-model/)

## 2. Datasets and Jobs <!-- ddd-anchor:2-dataset-%E3%81%A8-job -->

A Dataset represents data used as input or produced as output. A Job is a defined operation that consumes or produces Datasets. This example treats raw orders, order details, and daily sales as separate Datasets.

Source: [OpenLineage Object Model](https://openlineage.io/docs/1.47.0/spec/object-model/)

## 3. Transformation flow <!-- ddd-anchor:3-%E5%A4%89%E6%8F%9B%E3%81%AE%E6%B5%81%E3%82%8C -->

A preparation job reads raw orders and produces order details. An aggregation job reads those details and produces daily sales. Connecting observations across jobs lets you build a lineage graph.

Source: [OpenLineage Object Model](https://openlineage.io/docs/1.47.0/spec/object-model/)

## 4. RunEvent

A RunEvent records a runtime observation. It requires a Job and a Run; input and output Datasets are optional. The run lifecycle emits START and a terminal state: COMPLETE on success, or FAIL or ABORT otherwise.

Source: [OpenLineage Object Model](https://openlineage.io/docs/1.47.0/spec/object-model/)

## 5. Collection and use <!-- ddd-anchor:5-%E5%8F%8E%E9%9B%86%E3%81%A8%E5%88%A9%E7%94%A8 -->

The execution platform or client sends RunEvents to a collector. JobEvents and DatasetEvents record design-time metadata; unlike RunEvents, they are not tied to a Run.

Source: [OpenLineage Object Model](https://openlineage.io/docs/1.47.0/spec/object-model/)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Select “Raw orders to daily sales lineage” to trace the Datasets, the transformation Jobs, and the START and COMPLETE RunEvents.

## 7. Example implementation: Apache Spark and Marquez <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bapache-sparkmarquez -->

In this example, an OpenLineage Spark listener sends runtime events over HTTP to Marquez running in Docker.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Raw orders Dataset | Input Parquet (raw orders) | Input dataset read by Spark. |
| Preparation and aggregation jobs | Apache Spark (preparation and aggregation) | Run both transformations on the same execution platform. |
| Order details Dataset | Intermediate Parquet (order details) | The aggregation job reads the output of the preparation job. |
| Daily sales Dataset | Output Parquet (daily sales) | Output dataset produced by the aggregation job. |
| RunEvent collector | Marquez API | Receives OpenLineage RunEvents over HTTP. |
| Added by the implementation | OpenLineageSparkListener | Builds events from Spark execution metadata. |
| Added by the implementation | Marquez Web UI | The UI shows how jobs and datasets are related using metadata from each run. |

The official local walkthrough uses Spark and Jupyter with the Marquez ingestion API. Configure `spark.extraListeners` and HTTP transport, and use consistent job namespaces and dataset identifiers.

[OpenLineage Object Model](https://openlineage.io/docs/1.47.0/spec/object-model/)、[OpenLineage Getting Started](https://openlineage.io/getting-started/)、[Using OpenLineage with Spark](https://openlineage.io/docs/1.54.0/guides/spark/)

## 8. Example implementation: AWS Glue Spark and Amazon DataZone <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-glue-spark-%E3%81%A8-amazon-datazone -->

Managed AWS Glue Spark jobs transform orders in S3 and send OpenLineage RunEvents to Amazon DataZone.

| Function | Component |
| --- | --- |
| Dataset | Prefixes for raw orders, order details, and daily sales in Amazon S3. |
| Transformation jobs | This example uses Spark ETL jobs on AWS Glue 5.0 and explicitly enables delivery to DataZone. AWS Glue manages the distributed runtime. |
| RunEvent collection | The Glue OpenLineage Spark listener sends events to the DataZone domain's `PostLineageEvent` API. |

In the Glue Studio job details, enable lineage event generation and specify the destination DataZone domain ID. Give each execution role S3 access for its scripts and data and grant `datazone:PostLineageEvent`. Both jobs report order details with the same Dataset name and namespace, allowing DataZone to link upstream and downstream lineage. DataZone retains metadata derived from RunEvents; the order data itself stays in S3.

Official documentation

- [Amazon DataZone data lineage](https://docs.aws.amazon.com/datazone/latest/userguide/datazone-data-lineage.html)
- [Managing AWS Glue ETL jobs](https://docs.aws.amazon.com/glue/latest/dg/managing-jobs-chapter.html)
- [Permissions for AWS Glue ETL jobs](https://docs.aws.amazon.com/glue/latest/dg/getting-started-min-privs-job.html)
- [Amazon DataZone PostLineageEvent API](https://docs.aws.amazon.com/datazone/latest/APIReference/API_PostLineageEvent.html)

The self-managed example assumes Spark local mode on Linux and a Docker Compose deployment of the Marquez API, UI, and PostgreSQL. Input, intermediate, and output paths must be accessible to the Spark host. Connectivity between hosts and storage redundancy are unspecified. The AWS example enables `amazon_datazone_api` in the Glue 5.0 OpenLineage listener. Deployment and event delivery are untested. This is separate from the default AWS Glue Data Catalog lineage path (amazon_glue_api) for supported jobs on Glue 6.1 and later. For Glue 6.1 jobs using fine-grained access control, only the Data Catalog transport is supported. AWS operates the Glue, DataZone, and S3 infrastructure. Users manage their job code, IAM permissions, domain configuration, and data, without directly operating the internal execution hosts. Whether both jobs report the same Dataset identifier has not been verified.
