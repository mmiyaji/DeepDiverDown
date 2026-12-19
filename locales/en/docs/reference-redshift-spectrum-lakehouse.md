# Amazon Redshift: Spectrum and Iceberg Lakehouse <!-- ddd-anchor:amazon-redshiftspectrum-%E3%81%A8-iceberg-%E3%83%AC%E3%82%A4%E3%82%AF%E3%83%8F%E3%82%A6%E3%82%B9 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Covers the paths for reading an S3 data lake from Redshift (external schemas, Glue Data Catalog, Spectrum), the handling of Iceberg tables, and the ingestion of operational databases via zero-ETL. Based on official documentation as of November 2026.

## 2. Spectrum and external schemas <!-- ddd-anchor:2-spectrum-%E3%81%A8%E5%A4%96%E9%83%A8%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E -->
Redshift Spectrum queries files in S3 without loading the data into Redshift tables. Much of the processing takes place in the Spectrum layer, and the data remains in S3. Multiple clusters can query the same data concurrently without duplicating it. An external schema is created by specifying a Data Catalog database and an IAM role, and can be combined with Lake Formation permissions.

Source: [Amazon Redshift Spectrum](https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html)

## 3. Iceberg tables <!-- ddd-anchor:3-iceberg-%E8%A1%A8 -->
Redshift can read Iceberg v1 and v2 tables registered in the Glue Data Catalog. RA3 uses Spectrum; the RA3 example on this page is read-only. v3 requires a supported patch on RG or Redshift Serverless (excluding 4-RPU workgroups). RG and Serverless use their own compute without a separate Spectrum charge. Redshift can read tables while ACID-compliant engines such as Athena and EMR update them. Redshift uses Iceberg metadata statistics to prune file reads and detects new partitions automatically. AWS recommends generating Glue column statistics for performance. Use INSERT INTO or CREATE TABLE AS to load local tables; COPY is not supported for this purpose. Lake Formation provides fine-grained access control. You cannot create materialized views on v3 tables, or read or write their complex types (struct, list, map, and variant). AWS documents writes on supported RG and Serverless configurations. On November 16, 2026, it announced multi-statement transactions, automatic write-conflict resolution, and point-in-time reads (AS OF TIMESTAMP) in commercial Regions. Format and permissions constraints vary by operation; this does not apply to RA3. Connectivity via SageMaker Lakehouse was not verified for this reference.

See also: [Iceberg v3 features](https://docs.aws.amazon.com/redshift/latest/dg/iceberg-v3-features.html), [AWS guidance on Iceberg v3 support](https://docs.aws.amazon.com/prescriptive-guidance/latest/apache-iceberg-on-aws/table-spec-v3.html), [November 2026 AWS announcement](https://aws.amazon.com/about-aws/whats-new/2026/11/redshift-time-travel-multi-statement/)

Source: [Using Apache Iceberg tables with Amazon Redshift](https://docs.aws.amazon.com/redshift/latest/dg/querying-iceberg.html)

## 4. zero-ETL
After an initial load, a zero-ETL integration replicates source changes to a Redshift cluster or Serverless workgroup. Data is stored in the Redshift destination database created from the integration. The documentation lists Aurora MySQL and PostgreSQL; DynamoDB; RDS for MySQL, Oracle, and PostgreSQL; Oracle Database@AWS; applications such as Salesforce, SAP, and ServiceNow; and self-managed MySQL, PostgreSQL, SQL Server, and Oracle. Preview or GA status for each source is not specified in the retrieved documentation and has not been verified here.

Source: [Zero-ETL integrations](https://docs.aws.amazon.com/redshift/latest/mgmt/zero-etl-using.html)

## 5. Implementation example: Querying Iceberg tables from an RA3 cluster and replicating data from Aurora via zero-ETL <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-ra3-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%81%8B%E3%82%89-iceberg-%E8%A1%A8%E3%82%92%E5%8F%82%E7%85%A7%E3%81%97aurora-%E3%82%92-zero-etl-%E3%81%A7%E5%8F%96%E3%82%8A%E8%BE%BC%E3%82%80 -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Compute | RA3 cluster | Join local and external tables |
| External schema | CREATE EXTERNAL SCHEMA | Data Catalog database and IAM role |
| Catalog and permissions | Glue Data Catalog、Lake Formation | Table definitions and permissions |
| Data lake scan | Redshift Spectrum | For RA3 |
| Iceberg v1 and v2 tables | Metadata and data files in S3 | Athena updates; RA3 reads only |
| Operational database ingestion | Aurora and zero-ETL integration | Destination database |

This is a representative configuration assembled from official documentation; it is not a real-world deployment or a configuration verified to work. Performance and pricing have not been verified.

Sources: [Amazon Redshift Spectrum](https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html), [Using Apache Iceberg tables with Amazon Redshift](https://docs.aws.amazon.com/redshift/latest/dg/querying-iceberg.html), [Zero-ETL integrations](https://docs.aws.amazon.com/redshift/latest/mgmt/zero-etl-using.html)
