# Comparing ETL and ELT architectures <!-- ddd-anchor:etl-%E3%81%A8-elt-%E3%81%AE%E6%AF%94%E8%BC%83%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Shared input <!-- ddd-anchor:1-%E5%85%B1%E9%80%9A%E3%81%AE%E5%85%A5%E5%8A%9B -->

Both ETL and ELT deliver source data, such as orders, to an analytics platform. The difference is whether transformation happens before or after loading into the target. Source: [AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/components-key-concepts.html)

## 2. The ETL path <!-- ddd-anchor:2-etl-%E3%81%AE%E7%B5%8C%E8%B7%AF -->

ETL extracts source data, transforms and cleans it, then loads the transformed data into the target. An AWS Glue job is one managed example. Source: [AWS Glue concepts](https://docs.aws.amazon.com/glue/latest/dg/components-key-concepts.html)

## 3. The ELT path <!-- ddd-anchor:3-elt-%E3%81%AE%E7%B5%8C%E8%B7%AF -->

ELT first loads raw data into the analytics platform, then transforms it using compute on that platform. For example, dbt uses SQL models to turn data already loaded in a warehouse into trusted data products. Source: [dbt introduction](https://docs.getdbt.com/docs/introduction)

## 4. Where transformation runs <!-- ddd-anchor:4-%E5%A4%89%E6%8F%9B%E3%81%AE%E7%BD%AE%E3%81%8D%E5%A0%B4%E6%89%80 -->

ETL transforms data before loading it into the analytical target. Transformation does not have to run on the source or in the same job as data movement. ELT retains a raw layer and derives staging models, marts, and other models in the target. The split, update method, and quality checks depend on the product and design.

## 5. Choosing between the approaches <!-- ddd-anchor:5-%E9%81%B8%E6%8A%9E%E3%81%AE%E8%A6%B3%E7%82%B9 -->

ETL illustrates masking or reducing data volume before loading; ELT illustrates keeping raw data for reuse and reprocessing with SQL. The approaches are not mutually exclusive: one platform can combine ingestion jobs and SQL models. Sources: [AWS Glue](https://docs.aws.amazon.com/glue/latest/dg/), [dbt introduction](https://docs.getdbt.com/docs/introduction)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In the daily order aggregation example, ETL transforms data before loading it into the curated layer. ELT loads the raw layer first and models it in the warehouse. Select the `compare-etl-elt` links in order to compare the paths.

## 7. Implementation example: AWS Glue, Amazon Redshift, and dbt <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-glueamazon-redshiftdbt -->

Use the same order inputs in S3 to compare ETL, where Glue transforms before loading, with ELT, where Redshift loads before transformation.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Order data source | Amazon S3 input bucket | Keep the same order files as the original input for both paths. |
| Transformation before loading | AWS Glue ETL job | Extract and transform the data, then load it into Redshift. |
| Curated Table | Curated ETL tables in Redshift | Store the output transformed by Glue. |
| Raw Landing | Raw schema in Redshift | Stores rows that COPY loaded into the target table's column types, before analytical transformations. |
| Post-load SQL transformations | SQL transformation in Redshift | Run SQL from dbt models in Redshift. |
| Added by the implementation | dbt Core and dbt-redshift on ECS with Fargate | Run an image from ECR and send transformation SQL to Redshift. |
| Added by the implementation | Step Functions Standard | Start Glue ETL. For ELT, start the ECS task only after confirming through the Redshift Data API that COPY succeeded. |
| Analytics Mart | Redshift analytics marts | Keep each path in a separate schema for comparison. |
| BI / Consumer | BI client for Redshift | Query aggregated order sales. |
| Added by the implementation | Temporary S3 location for Glue | Holds temporary data during transfer between Glue and Redshift. |

ETL uses temporary S3 storage when Glue writes transformed results to Redshift. ELT uses Redshift `COPY` to load untransformed input into the `raw` schema, then `dbt-redshift` runs SQL. Build the two marts in separate schemas rather than loading the same mart twice.

Step Functions starts Glue and ECS through service integrations. For ELT, query COPY status using its statement ID and start dbt only after it reaches FINISHED. Do not start downstream processing after FAILED or ABORTED. Scope Glue and Redshift IAM roles to the required S3 locations. Separate the dbt container launch role from the Redshift transformation login, and let BI users read only the required mart.

- [Step Functions integration with Glue jobs](https://docs.aws.amazon.com/step-functions/latest/dg/connect-glue.html)
- [Step Functions integration with ECS tasks](https://docs.aws.amazon.com/step-functions/latest/dg/connect-ecs.html)
- [Amazon Redshift Data API](https://docs.aws.amazon.com/redshift/latest/mgmt/data-api.html)

[AWS Glue concepts](https://docs.aws.amazon.com/glue/latest/dg/components-key-concepts.html)、[AWS Glue Redshift connections](https://docs.aws.amazon.com/glue/latest/dg/aws-glue-programming-etl-connect-redshift-home.html)、[Amazon Redshift COPY from S3](https://docs.aws.amazon.com/redshift/latest/dg/t_loading-tables-from-s3.html)、[dbt Redshift setup](https://docs.getdbt.com/docs/local/connect-data-platform/redshift-setup)

The diagram shows a provisioned Redshift cluster, dbt running as an ECS task on Fargate, and Glue running a managed Spark job. AWS operates the service infrastructure; the customer manages jobs, tasks, cluster settings, data, and permissions. The customer does not operate the internal Fargate or Glue hosts directly. This example combines official sources and has not been tested in a real deployment. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
