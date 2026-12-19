# Data clean room architecture <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E3%82%AF%E3%83%AA%E3%83%BC%E3%83%B3%E3%83%AB%E3%83%BC%E3%83%A0%E3%81%AE%E5%9F%BA%E6%9C%AC%E6%A7%8B%E6%88%90 -->

## 1. Collaboration boundaries <!-- ddd-anchor:1-%E5%85%B1%E5%90%8C%E5%88%86%E6%9E%90%E3%81%AE%E5%A2%83%E7%95%8C -->

A publisher and a retailer aggregate advertising effectiveness. Define the participants, who can run queries, and who can receive results. Collaborate without distributing source tables to the other party. This example uses AWS Clean Rooms.

## 2. Inputs and joins <!-- ddd-anchor:2-%E5%85%A5%E5%8A%9B%E3%81%A8%E7%B5%90%E5%90%88 -->

The publisher associates ad exposures and the retailer associates orders. If matching on a shared identifier, confirm that it is available and authorized for use.

## 3. Analysis rules and output constraints <!-- ddd-anchor:3-%E5%88%86%E6%9E%90%E3%83%AB%E3%83%BC%E3%83%AB%E3%81%A8%E5%87%BA%E5%8A%9B%E5%88%B6%E7%B4%84 -->

Configure allowed join columns, aggregate functions, and dimensions. Exclude result rows with fewer than the required number of distinct values in the specified column. Separately assess disclosure risk across repeated queries.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [AWS · AWS Clean Rooms](https://docs.aws.amazon.com/clean-rooms/latest/userguide/what-is.html)
- [AWS aggregation analysis rule](https://docs.aws.amazon.com/clean-rooms/latest/userguide/analysis-rules-aggregation.html)


## 4. Implementation example: AWS Clean Rooms, Glue, and S3 <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-clean-roomsglues3 -->

The publisher and retailer associate data in S3 from their own AWS accounts and aggregate ad effectiveness with Clean Rooms SQL. In this example, the retailer's member runs queries and receives results.

| Function | Component |
| --- | --- |
| Publisher ad exposures and retailer orders | Store input rows in each company's S3 bucket and define the tables in each company's Glue Data Catalog. |
| Joint analysis and output constraints | AWS Clean Rooms configured tables, aggregation analysis rules, and a collaboration. |
| Result delivery | Authorize the retailer to query and receive results. Write aggregates to a retailer-owned S3 bucket that is not a source bucket. |

For each association, provide a service role that lets Clean Rooms read the provider's Glue catalog and S3 data. Limit the output role to the retailer's destination. Do not grant the analyst direct read access to either input bucket as part of the collaboration. The minimum aggregation threshold applies to the number of distinct values in a specified column. Assess disclosure across repeated queries separately.

Official documentation

- [AWS Clean Rooms overview](https://docs.aws.amazon.com/clean-rooms/latest/userguide/what-is.html)
- [Aggregation analysis rule](https://docs.aws.amazon.com/clean-rooms/latest/userguide/analysis-rules-aggregation.html)
- [Associations and input service roles](https://docs.aws.amazon.com/clean-rooms/latest/userguide/associate-configured-table.html)
- [Result settings and running queries](https://docs.aws.amazon.com/clean-rooms/latest/userguide/use-sql-editor.html)
- [Clean Rooms service role](https://docs.aws.amazon.com/clean-rooms/latest/userguide/setting-up-roles.html)

The publisher and retailer each manage their own S3, Glue definitions, and IAM roles. Joint analysis and SQL are managed by AWS Clean Rooms; this diagram does not infer the internal compute topology or service accounts. Participants configure the collaboration, associations, analysis rules, queries, and result destinations according to their permissions. The result-writing role is separate from input roles. This example combines documentation; the aggregation, permissions, and identifiers have not been validated in a live run. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
