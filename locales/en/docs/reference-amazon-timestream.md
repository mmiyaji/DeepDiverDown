# Amazon Timestream (Timestream for LiveAnalytics) basic architecture <!-- ddd-anchor:amazon-timestreamtimestream-for-liveanalytics%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Overview and scope <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E5%9B%B3%E3%81%AE%E5%AF%BE%E8%B1%A1 -->

Amazon Timestream is an AWS managed time-series database. This diagram covers **Amazon Timestream for LiveAnalytics**. AWS closed new customer access on June 20, 2025. Existing workloads were unaffected by this change. Existing users of the service with an active payer account can add users and linked accounts under that account. AWS advises new customers to evaluate Timestream for InfluxDB. The wording was unchanged when the official page was retrieved on November 27, 2026.

[Amazon Timestream for LiveAnalytics availability change](https://docs.aws.amazon.com/timestream/latest/developerguide/AmazonTimestreamForLiveAnalytics-availability-change.html)

Closing access to new customers does not end the service for existing customers. The official availability page does not state an end-of-support date.

## 2. LiveAnalytics and InfluxDB <!-- ddd-anchor:2-liveanalytics-%E3%81%A8-influxdb-%E3%81%AE%E9%96%A2%E4%BF%82 -->

Timestream for InfluxDB uses a different engine from LiveAnalytics. In the InfluxDB 2.x example, the DB instance is deployed in a VPC with default port 8086, and Multi-AZ adds a standby in another AZ. AWS announced [Timestream for InfluxDB 3](https://aws.amazon.com/about-aws/whats-new/2025/10/amazon-timestream-influxdb-3/) on October 16, 2025, with Core and Enterprise editions. Do not generalize the 2.x example to all InfluxDB 3 configurations. LiveAnalytics is serverless, with no customer-managed DB instance; this diagram shows only LiveAnalytics. InfluxDB material proposes writing older data to LiveAnalytics for long-term storage, but an official integration was not verified.

[Timestream for InfluxDB](https://docs.aws.amazon.com/timestream/latest/developerguide/timestream-for-influxdb.html)

## 3. Memory and magnetic stores <!-- ddd-anchor:3-%E3%83%A1%E3%83%A2%E3%83%AA%E3%82%B9%E3%83%88%E3%82%A2%E3%81%A8%E3%83%9E%E3%82%B0%E3%83%8D%E3%83%86%E3%82%A3%E3%83%83%E3%82%AF%E3%82%B9%E3%83%88%E3%82%A2 -->

Storage has two tiers. The memory store handles high-throughput writes and fast queries on recent data. The magnetic store handles late-arriving writes, long-term retention, and analytical queries. Both are replicated across AZs in the same Region, and writes are acknowledged after persistence to disk. Data is encrypted in transit and at rest. The magnetic store supports a customer-managed AWS KMS key.

[Storage](https://docs.aws.amazon.com/timestream/latest/developerguide/storage.html)

## 4. Retention <!-- ddd-anchor:4-%E4%BF%9D%E6%8C%81%E6%9C%9F%E9%96%93 -->

Retention is set per table, and data age is based on the point timestamp. Data past memory-store retention moves automatically to the magnetic store and is permanently deleted when it expires there. Retention is cumulative for the normal movement between tiers: for a point recorded and received at about the same time, one week in memory plus one year in the magnetic store gives one year and one week. This does not give late data written directly to the magnetic store the same full interval starting at arrival. Extending retention does not move data back to the memory store.

| Configuration | Minimum | Maximum | Default |
| --- | --- | --- | --- |
| Memory store | 1 hour | 8,766 hours | 6 hours |
| Magnetic store | 1 day | 73,000 days (about 200 years) | 73,000 days |

[Quotas](https://docs.aws.amazon.com/timestream/latest/developerguide/ts-limits.html)

## 5. Ingestion <!-- ddd-anchor:5-%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF -->

Use the WriteRecords API. You can also write through the AWS SDK or CLI, AWS Lambda, AWS IoT Core, Amazon Managed Service for Apache Flink, Amazon Kinesis, Amazon MSK, or Telegraf. Batch load is also available. No schema needs to be predefined; columns are inferred from dimensions and measures. The default is first write wins and duplicates are rejected, but versioned upserts are supported. Each request supports up to 100 records and accepts timestamps up to 15 minutes in the future.

Late data older than the memory-store window can be written when magnetic-store writes are enabled for the table and the data is within magnetic-store retention. An S3 location for rejected records (MagneticStoreRejectedDataLocation) is optional. When configured, the caller needs `s3:PutObject` permission on that bucket. Magnetic-store writes can take up to six hours to become readable, while memory-store visibility is subsecond. Reads are eventually consistent.

[Writes](https://docs.aws.amazon.com/timestream/latest/developerguide/writes.html)

## 6. Queries <!-- ddd-anchor:6-%E3%82%AF%E3%82%A8%E3%83%AA -->

The query engine reads both tiers together without requiring the storage location. SQL supports time-series functions such as smoothing, approximation, and interpolation, window functions, and array and row types. Visualize with Grafana, Amazon Quick, or JDBC BI tools. A query can run for up to one hour. Scheduled queries and UNLOAD appear in the quota table, but their detailed behavior was not verified here.

[What is Amazon Timestream for LiveAnalytics?](https://docs.aws.amazon.com/timestream/latest/developerguide/what-is-timestream.html)

## 7. Operational responsibilities <!-- ddd-anchor:7-%E7%AE%A1%E7%90%86%E5%8C%BA%E5%88%86 -->

LiveAnalytics is serverless and requires no capacity provisioning, although a query TCU limit can be set. AWS operates the infrastructure. Customers control databases and tables, retention, magnetic-store writes, the KMS key, IAM permissions, and the rejected-data S3 bucket. The internal node layout was not found in public documentation and is not shown.

## 8. Implementation example: LiveAnalytics on AWS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E4%B8%8A%E3%81%AE-liveanalytics -->

| Function | Component |
| --- | --- |
| Write sources | Applications, IoT devices, and Telegraf (clients outside AWS) |
| Ingestion | WriteRecords API |
| Recent and historical data | Memory and magnetic stores |
| Retention | Table retention policy |
| Rejected-data destination | User-owned S3 bucket |
| Encryption | Customer-managed KMS key |
| Reads | Timestream query engine and BI tools |

AWS is the only provider. This representative design combines official documentation; it is not a real or validated deployment. As of November 2026, new customers cannot create this setup.
