# AWS Glue: Data Catalog and crawlers <!-- ddd-anchor:aws-gluedata-catalog-%E3%81%A8%E3%82%AF%E3%83%AD%E3%83%BC%E3%83%A9%E3%83%BC -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This covers the flow from a crawler scanning data and inferring a schema through to registering tables and partitions in the Data Catalog, as well as how Athena, EMR, and Glue jobs reference the registered definitions. Job execution is covered in a separate diagram (AWS Glue: Job execution and workers).

## 2. Crawler execution <!-- ddd-anchor:2-%E3%82%AF%E3%83%AD%E3%83%BC%E3%83%A9%E3%83%BC%E3%81%AE%E5%AE%9F%E8%A1%8C -->

One run can scan more than one data store and then create or update catalog tables. Recrawl scope depends on the configuration. For an S3 incremental crawl, the first run scans the entire source and subsequent runs add only new partitions, without detecting changes to or deletions of existing partitions. Source: [Using crawlers to populate the Data Catalog](https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html)

## 3. Classification and schema inference <!-- ddd-anchor:3-%E5%88%86%E9%A1%9E%E3%81%A8%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E6%8E%A8%E8%AB%96 -->

The crawler tries custom classifiers in the configured order and uses the first result with certainty 1.0. If no custom classifier returns 1.0, it tries the built-ins. If no classifier returns 1.0, it uses the highest positive certainty, or UNKNOWN if none is positive. The crawler downloads compressed files to identify their format. Source: [Using crawlers to populate the Data Catalog](https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html)

## 4. Tables and partitions <!-- ddd-anchor:4-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%A8%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3 -->

Table definitions are written to the database configured for the crawler, or to the default database if none is specified. Each table has a classification based on the selected classifier’s result. Table names come from the S3 prefix or folder name; a hash suffix is appended if a name collides.

Within the folder hierarchy that the Include path points to, if the schemas of multiple folders are broadly similar, the crawler creates partitions rather than separate tables. For example, the hierarchy `sales/year=2019/month=Jan/day=1` becomes a single table with the keys year, month, and day. To create separate tables instead, specify each table's root folder as a separate data store. Source: [Using crawlers to populate the Data Catalog](https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html)

## 5. Referencing engines <!-- ddd-anchor:5-%E5%8F%82%E7%85%A7%E3%81%99%E3%82%8B%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3 -->

ETL jobs use Data Catalog tables as sources and targets. The Glue job bookmarks documentation explains that using Data Catalog tables and crawlers lets you track added partitions, and that you can select the target partitions with pushdown predicates. [Job bookmarks](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html)

In Athena, a table maps to an S3 prefix, and objects with different schemas under the same prefix are not distinguished as separate tables. If a crawler creates multiple tables from one prefix, a query can return no results. Use a separate include path for each schema. Source: [Using crawlers to populate the Data Catalog](https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html) Access from EMR was not verified here.

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Select `crawl-and-query` step by step. The crawler scans the target, the classifier returns a schema, and tables and partitions are registered. Athena, EMR, and Glue jobs then reference the same definitions.

## 7. Assumptions and scope <!-- ddd-anchor:7-%E5%89%8D%E6%8F%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

The Data Catalog does not hold the actual data; it manages technical metadata such as tables, jobs, and connections. The actual data remains in the original data store. Source: [AWS Glue components](https://docs.aws.amazon.com/glue/latest/dg/components-overview.html)

## 8. Implementation example: Registering CSV files in S3 with an AWS Glue crawler <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-glue-%E3%82%AF%E3%83%AD%E3%83%BC%E3%83%A9%E3%83%BC%E3%81%A7-s3-%E3%81%AE-csv-%E3%82%92%E7%99%BB%E9%8C%B2 -->

This is a representative example of scanning the raw prefix in S3 with a Glue crawler and registering tables and partitions in the Data Catalog. The configuration is assembled from official documentation, and its actual behavior is untested.

| Function | Component |
| --- | --- |
| Crawler start | Glue crawler schedule or manual run |
| Data to crawl | raw prefix in Amazon S3 |
| Crawler, classifiers | Glue crawler with built-in and custom classifiers |
| Table definitions, partitions | Glue Data Catalog |
| SQL query engine | Amazon Athena |
| Spark/Hive cluster | Amazon EMR |
| ETL jobs | Glue Spark ETL job |

The component added by the implementation is an IAM role. AWS operates the crawler and catalog services; the customer manages crawler targets and policies, custom classifiers, definitions, permissions, and data.

## 9. Unverified Items <!-- ddd-anchor:9-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The configuration and permissions for referencing the Data Catalog from EMR, update and deletion policies when schemas change, crawl duration, and behavior in a real environment have not been confirmed.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Using crawlers to populate the Data Catalog](https://docs.aws.amazon.com/glue/latest/dg/add-crawler.html)
- [AWS Glue components](https://docs.aws.amazon.com/glue/latest/dg/components-overview.html)
- [Crawler prerequisites](https://docs.aws.amazon.com/glue/latest/dg/crawler-prereqs.html)
- [Tracking processed data using job bookmarks](https://docs.aws.amazon.com/glue/latest/dg/monitor-continuations.html)
- [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [Incremental crawls for new partitions](https://docs.aws.amazon.com/glue/latest/dg/incremental-crawls.html)
- [AWS Glue classifier selection and certainty](https://docs.aws.amazon.com/glue/latest/dg/add-classifier.html)
