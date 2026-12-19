# AWS Glue Data Catalog, Lake Formation Permissions, and Iceberg REST <!-- ddd-anchor:aws-glue-data-catalog-%E3%81%A8-lake-formation-%E3%81%AE%E6%A8%A9%E9%99%90%E3%81%A8-iceberg-rest -->

Based on official documentation as of November 2026.

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

The Glue Data Catalog holds metadata for databases and tables (schemas, partitions, and storage locations in S3). Tables are registered automatically with a Glue crawler or defined manually. Iceberg, Hudi, and Delta Lake tables can also be registered. The examples use sales_db.orders in the account's default catalog.

## 2. Resolution from AWS Engines <!-- ddd-anchor:2-aws-%E3%81%AE%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%8B%E3%82%89%E3%81%AE%E8%A7%A3%E6%B1%BA -->

Integrated engines such as Athena, EMR, Redshift Spectrum, and Glue ETL request metadata from the Data Catalog. The Data Catalog checks the requester's permissions with Lake Formation and returns only the metadata the requester is permitted to view. If a table is managed by Lake Formation (its S3 location is registered), the engine requests temporary access from Lake Formation and reads S3 with the credentials it receives. Column-, row-, and cell-level filtering is applied on the engine side. Tables not managed by Lake Formation are evaluated against S3 bucket policies and IAM policies.

Coverage varies by engine. Athena SQL can read supported tables with table, column, row, and cell-level permissions. Athena Spark with Apache Spark 3.5 supports Full Table Access when configured and the session execution role has full access to the table; this is not a fine-grained access path. The integration does not cover EMR on EKS or Hive on EMR Serverless. AWS Glue for Apache Spark 5.0 and later supports fine-grained reads of supported S3-backed Iceberg and Hive tables. AWS’s permissions matrix requires full table access for Iceberg writes from Athena SQL and Spark on EMR on EC2. Athena cannot run DDL on Lake Formation-registered Iceberg tables, and Lake Formation itself cannot manage permissions for Iceberg operations such as MERGE and UPDATE.

## 3. Iceberg REST Endpoint <!-- ddd-anchor:3-iceberg-rest-%E3%82%A8%E3%83%B3%E3%83%89%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

The endpoint is `https://glue.<region>.amazonaws.com/iceberg`. Replace the region placeholder with the AWS Region to use. The Glue REST documentation covers Iceberg v1 and v2 (v2 is the default; request v1 explicitly) for tables in Amazon S3 object storage or Amazon S3 Tables. Support for Iceberg v3 in S3 Tables, or for VARIANT in Glue Spark ETL 6.0, is not a guarantee of v3 support through this REST path. In Spark, set `warehouse` to the catalog ID (the account ID for the default catalog) and configure `rest.sigv4-enabled=true` and `rest.signing-name=glue`. The API supports GetConfig and operations such as creating, retrieving, updating, and deleting namespaces and tables. Namespaces have a single level; use the catalog hierarchy for additional levels.

There are two authentication methods.

- SigV4: the default for the AWS SDKs and AWS engines.
- OAuth 2.0 Bearer: for external partners and engines. The user's JWT is exchanged through AWS Sign-In for a short-lived access token for Glue (RFC 8693 token exchange) and presented in `Authorization: Bearer`. Glue validates the token and applies Lake Formation permissions on each request. S3 credentials vended by LoadTable are scoped within the assumed IAM role and the Lake Formation permissions.

The token exchange setup procedure is documented in the AWS Sign-In guide and has not been verified in this diagram.

## 4. Lake Formation Permissions and Credential Vending <!-- ddd-anchor:4-lake-formation-%E3%81%AE%E6%A8%A9%E9%99%90%E3%81%A8%E3%82%AF%E3%83%AC%E3%83%87%E3%83%B3%E3%82%B7%E3%83%A3%E3%83%AB%E3%83%99%E3%83%B3%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0 -->

A data lake administrator or a delegated user grants permissions on databases, tables, and columns, and registers the table's S3 location. Registration is the prerequisite for Lake Formation to broker S3 access with temporary credentials. This mechanism is called credential vending.

AWS integrated engines obtain credentials as trusted callers. Third-party engines can use the same mechanism through `GetTemporaryGlueTableCredentials` and `GetTemporaryGluePartitionCredentials`. These APIs are disabled by default and are enabled either through IAM session tag validation or through the option to "allow external engines S3 access when they have full table access." The latter applies to full table access without column or row filters.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Athena reads a Lake Formation-managed table** — The engine retrieves table metadata through the Glue Data Catalog API. → Lake Formation checks the requester's permissions and limits what is vended to the permitted scope. → The engine receives temporary credentials and reads the data in S3.
- **External Spark reads a table through Iceberg REST** — The external engine exchanges the user's JWT for an OAuth access token. → It sends REST requests with the Bearer token and resolves namespaces and tables. → Glue applies Lake Formation permissions on each request. On LoadTable, it vends S3 credentials scoped within those permissions.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Glue Iceberg REST Endpoint](https://docs.aws.amazon.com/glue/latest/dg/connect-glu-iceberg-rest.html)
- [How Lake Formation Works](https://docs.aws.amazon.com/lake-formation/latest/dg/how-it-works.html)
- [Lake Formation Application Integration (Credential Vending)](https://docs.aws.amazon.com/lake-formation/latest/dg/using-cred-vending.html)
- [Lake Formation and Other AWS Services](https://docs.aws.amazon.com/lake-formation/latest/dg/working-with-services.html)
- [Glue Data Catalog Overview](https://docs.aws.amazon.com/glue/latest/dg/catalog-and-crawler.html)

## 5. Implementation Example: Using the Glue Data Catalog and Lake Formation from AWS Engines and In-House Spark <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-glue-data-catalog-%E3%81%A8-lake-formation-%E3%82%92-aws-%E3%81%AE%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%A8%E7%A4%BE%E5%86%85-spark-%E3%81%8B%E3%82%89%E4%BD%BF%E3%81%86 -->

An example in which the catalog of a single AWS account is read by Athena, EMR, and Redshift Spectrum through the Glue API and Lake Formation, and by in-house Spark through Iceberg REST and OAuth.

| Function | Component | Configuration and artifacts |
|---|---|---|
| AWS query engines | Amazon Athena, Spark on EMR on EC2 (YARN), Redshift Spectrum | Retrieves metadata through the Glue Data Catalog API and reads S3 with temporary credentials. |
| External query engine | In-house Spark | Connects to Iceberg REST with an OAuth token. |
| Token exchange | AWS Sign-In | Exchanges the JWT for a short-lived access token for Glue. |
| Iceberg REST endpoint / Glue Data Catalog API | AWS Glue | Exposes the same catalog through two paths. |
| Databases and tables | sales_db.orders in the Glue Data Catalog | Points to the storage location in S3. |
| Lake Formation permissions, registered locations, and vending | AWS Lake Formation | Granting permissions, registering S3 paths, and vending temporary credentials. |
| Table data | Amazon S3 | Holds the data files. |

AWS operates Glue and Lake Formation; the user manages permissions, location registration, and EMR cluster configuration. Supported EMR releases, permission settings for Redshift Spectrum external schemas, and the Sign-In setup procedure have not been confirmed. This example is a configuration assembled from official documentation, and its actual behavior has not been tested.

Sources: [Glue Iceberg REST Endpoint](https://docs.aws.amazon.com/glue/latest/dg/connect-glu-iceberg-rest.html), [How Lake Formation Works](https://docs.aws.amazon.com/lake-formation/latest/dg/how-it-works.html), [Credential Vending](https://docs.aws.amazon.com/lake-formation/latest/dg/using-cred-vending.html), [Lake Formation and Other AWS Services](https://docs.aws.amazon.com/lake-formation/latest/dg/working-with-services.html), [Glue Data Catalog Overview](https://docs.aws.amazon.com/glue/latest/dg/catalog-and-crawler.html)

- [Lake Formation permissions by engine](https://docs.aws.amazon.com/lake-formation/latest/dg/working-with-services.html)
- [Full Table Access for Athena Spark](https://docs.aws.amazon.com/athena/latest/ug/notebooks-spark-lakeformation.html)
- [Athena Iceberg support and limitations](https://docs.aws.amazon.com/athena/latest/ug/querying-iceberg.html)
- [Amazon S3 Iceberg v3 support by engine](https://docs.aws.amazon.com/AmazonS3/latest/userguide/working-with-apache-iceberg-v3.html)
