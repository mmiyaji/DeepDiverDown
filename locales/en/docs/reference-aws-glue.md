# AWS Glue architecture <!-- ddd-anchor:aws-glue-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Data Sources and Crawler <!-- ddd-anchor:1-%E3%83%87%E3%83%BC%E3%82%BF%E3%82%BD%E3%83%BC%E3%82%B9%E3%81%A8-crawler -->

A crawler scans a data store, infers its format and schema, and creates or updates table definitions in the Data Catalog. The actual data remains in the original data store. Source: [AWS Glue concepts](https://docs.aws.amazon.com/glue/latest/dg/components-key-concepts.html)

## 2. Data Catalog

The Data Catalog manages technical metadata such as tables, jobs, and connections. Depending on its configuration, an ETL job can use catalog table definitions for sources or targets. Source: [AWS Glue components](https://docs.aws.amazon.com/glue/latest/dg/components-overview.html)

## 3. Job Execution <!-- ddd-anchor:3-%E3%82%B8%E3%83%A7%E3%83%96%E3%81%AE%E5%AE%9F%E8%A1%8C -->

An ETL job extracts, transforms, and loads data according to its script. For the Spark job shown here, AWS Glue provisions and manages the serverless compute resources. AWS Glue for Ray has been closed to new customers since April 30, 2026; existing customers can continue to use it. Source: [AWS Glue: How it works](https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html)

## 4. Trigger and Workflow <!-- ddd-anchor:4-trigger-%E3%81%A8-workflow -->

Jobs can be started on demand, on a schedule, or by an event. A Workflow chains multiple crawlers, Jobs, and Triggers, and tracks their dependencies and run status together. Source: [AWS Glue workflows](https://docs.aws.amazon.com/glue/latest/dg/workflows_overview.html)

## 5. Targets and Monitoring <!-- ddd-anchor:5-%E3%82%BF%E3%83%BC%E3%82%B2%E3%83%83%E3%83%88%E3%81%A8%E7%9B%A3%E8%A6%96 -->

Transformed results are written to targets such as data lakes or data warehouses. Processing is monitored using job run logs, status, and notifications. Source: [AWS Glue: How it works](https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In the "Prepare order data in S3" scenario, the crawler updates the Catalog, a Trigger starts the Job, and the Job transforms the data and writes it to the analytics area in S3. Select the `catalog-etl` links in order to follow the flow.

## 7. Implementation Example: Converting CSV in S3 to Parquet with AWS Glue <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-glue-%E3%81%A7-s3-%E3%81%AE-csv-%E3%82%92-parquet-%E3%81%AB%E5%A4%89%E6%8F%9B -->

An example that crawls order CSV files under the raw prefix in S3 and reads the registered definition with a Glue Spark job. After processing, Parquet is saved to a separate prefix.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Storage for pre-transformation data and destination for analytics data | raw and curated prefixes in Amazon S3 | Place CSV files in raw and write Parquet to curated. |
| Input schema discovery | Glue Crawler | Classifies data under the raw prefix and updates the table definition. |
| Registry of table definitions | Glue Data Catalog | Holds the schema from the crawl results and the location in S3. |
| Starting processing and controlling dependencies | Glue Workflow and Trigger | Starts the job after the crawler succeeds. |
| Running extraction and transformation | Glue Spark ETL job | Reads input from the catalog, normalizes the types of the required columns, and saves Parquet. |
| Run logs and monitoring | Amazon CloudWatch Logs | Check processing results and errors in the job run logs. |

The following components are added in this implementation.

- An IAM execution role for Glue. Grant the crawler and the job the S3 and Data Catalog access they need, according to their purpose.

The Spark script is placed in S3, and the job is configured with the script path and Glue worker settings. The crawler detects the CSV files in raw. When the Workflow's dependency Trigger starts the job after the crawler succeeds, the job uses the input definition in the AWS Glue Data Catalog and writes the transformed Parquet to a separate curated path.

- [Script location for Glue Spark jobs](https://docs.aws.amazon.com/glue/latest/webapi/API_JobCommand.html)

Official documentation

- [AWS Glue concepts](https://docs.aws.amazon.com/glue/latest/dg/components-key-concepts.html)
- [AWS Glue components](https://docs.aws.amazon.com/glue/latest/dg/components-overview.html)
- [AWS Glue How it works](https://docs.aws.amazon.com/glue/latest/dg/how-it-works.html)
- [AWS Glue workflows](https://docs.aws.amazon.com/glue/latest/dg/workflows_overview.html)
- [Crawler prerequisites](https://docs.aws.amazon.com/glue/latest/dg/crawler-prereqs.html)
- [Logging and monitoring in AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/logging-and-monitoring.html)

Glue provisions and manages the execution resources for Spark jobs in AWS service accounts. Users configure job scripts, worker settings, crawlers, Workflows, data, and permissions, and operate them through the Glue API and console. This is not a setup in which users directly operate the internal virtual resources. This is an order-data example assembled from official documentation; actual behavior is untested. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [AWS Glue for Ray availability](https://docs.aws.amazon.com/glue/latest/dg/awsglue-ray-jobs-availability-change.html)
