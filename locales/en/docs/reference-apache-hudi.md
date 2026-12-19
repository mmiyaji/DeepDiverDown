# Apache Hudi Basic Architecture <!-- ddd-anchor:apache-hudi-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Ingesting Update Events <!-- ddd-anchor:1-%E6%9B%B4%E6%96%B0%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E3%81%AE%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF -->

Hudi ingests updates, inserts, and deletes as table commits and manages versions of the files in storage. Incremental and CDC queries use the commit timeline to determine the range to read. Source: [Hudi Concepts](https://hudi.apache.org/docs/concepts/)

## 2. Copy-on-Write

Copy-on-Write (CoW) writes new columnar base files for the file groups affected by an update. A snapshot query reads only the base files, so it needs no read-time merge, but updates tend to require more write I/O. Source: [Hudi Concepts](https://hudi.apache.org/docs/concepts/)

## 3. Merge-on-Read

In this Merge-on-Read (MoR) example, updates to existing records are appended to delta logs. A snapshot query logically merges base files and logs at read time without writing a new base file. Compaction persists the merged result in a new base file. The diagram illustrates Avro data blocks inside a delta log; `hoodie.logfile.data.block.format` supports Avro, HFile, and Parquet block formats. Sources: [Hudi Concepts](https://hudi.apache.org/docs/concepts/) and [Hudi Configurations](https://hudi.apache.org/docs/configurations/)

## 4. Timeline and Queries <!-- ddd-anchor:4-%E3%82%BF%E3%82%A4%E3%83%A0%E3%83%A9%E3%82%A4%E3%83%B3%E3%81%A8%E3%82%AF%E3%82%A8%E3%83%AA -->

A snapshot query reads the latest committed state. The `latest_state` incremental query returns the latest values for keys changed in the selected range, not each change event. A CDC query returns inserts, updates, and deletes in the range, including before and after values and operation types, for tables where CDC is available. Starting in Hudi 1.0, incremental and CDC query ranges and their corresponding checkpoints use commit completion time rather than requested instant time. Check the Hudi runtime and table versions before applying this to the examples below. A read-optimized MoR query reads only the latest available base files and does not return updates present only in delta logs. Sources: [Hudi Concepts](https://hudi.apache.org/docs/concepts/) and [Hudi SQL Queries](https://hudi.apache.org/docs/sql_queries/)

## 5. How to Read the Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

In "Ingest CDC updates," update events are committed; with CoW the base files are rewritten, and with MoR the updates are appended to logs; the data is then read with a snapshot or incremental query. Selecting the `upsert-cdc` links in order lets you compare them.

## 6. Implementation Example: Hudi Streamer, Kafka, Spark <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bhudi-streamerkafkaspark -->

An example, based on the Hudi Docker demo, that ingests Kafka changes with Hudi Streamer on Spark and compares table layouts.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| CDC / update events | Kafka order-update topic | Holds the changes that Hudi Streamer reads. |
| Hudi Timeline | Hudi timeline (`.hoodie`) | Records the state of commits and table maintenance. |
| Copy-on-Write Base Files | COW table on a distributed file system | Stores updated base files. |
| Merge-on-Read Log Files | MOR table on a distributed file system | Maintains update logs and base files. |
| Compactor | Hudi Streamer asynchronous compaction | Merges MOR change logs into base files. |
| Query Engine | Spark SQL | Reads Hudi tables. |
| Analysis results | Spark SQL aggregation results | Returns the query results to users. |
| Added by the implementation | Hudi Streamer（Spark） | Ingests from Kafka and applies updates by key. |

The Docker demo's Spark master / worker, Kafka broker, and HDFS NameNode / DataNode run as containers on localhost. Streamer reads from Kafka and writes tables to HDFS, and Spark SQL reads them. The order data and continuous mode in the diagram are illustrative modifications based on the demo; the official demo itself uses stock price data. In the official demo, compaction is disabled during MoR ingestion and run separately. This is an example that combines configurations, and this order-data configuration has not been verified to work. Copy-on-Write and Merge-on-Read are tried in separate tables. For Merge-on-Read, asynchronous compaction can be selected in Hudi Streamer's continuous mode. Configure ordering and record keys to match the data contract.

[Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/)、[Apache Hudi Concepts](https://hudi.apache.org/docs/concepts/)、[Hudi Streamer Deployment](https://hudi.apache.org/docs/deployment/)、[Hudi Compaction](https://hudi.apache.org/docs/compaction/)

## 7. Implementation Example: AWS EMR on EC2, MSK, Glue Data Catalog, S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2mskglue-data-catalogs3 -->

Within a single AWS account, EMR manages an EC2 cluster. Hudi Streamer is submitted to Spark on YARN and reads events, delivered by an upstream producer with order keys and update contents attached, from an Amazon MSK Kafka topic. Separate S3 table prefixes are used to compare CoW and MoR.

| Functional role | AWS component |
|---|---|
| Update events and ingestion | Amazon MSK Kafka topic and Hudi Streamer on EMR |
| Timeline | `.hoodie` within each table's S3 prefix |
| CoW base files; MoR base and log files | Each table's S3 prefix |
| Compaction | Asynchronous compaction within the Spark application running the MoR writer |
| Queries and analysis results | Spark SQL and Hudi reads on EMR; downstream analytics users |

Enabling Hudi's Hive sync and configuring Glue Data Catalog as the metastore allows the table schema and location to be synchronized. The processing that chooses among the Hudi timeline, base files, and logs depending on the query type resides on the Spark side. Configure network reachability to MSK and Kafka client authentication, and grant the cluster's IAM role the required S3 and Glue operations.

- [Amazon EMR Release Guide — How Hudi works](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-hudi-how-it-works.html)
- [Apache Hudi — Streamer deployment](https://hudi.apache.org/docs/deployment/)
- [Apache Hudi — Compaction](https://hudi.apache.org/docs/compaction/)
- [Amazon MSK Developer Guide](https://docs.aws.amazon.com/msk/latest/developerguide/what-is-msk.html)
- [Amazon EMR Management Guide — Understanding Amazon EMR clusters](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)

For each EMR release, you must verify the bundled Hudi and Spark versions and their compatibility with Streamer, as well as the Kafka connection and Glue sync settings. The combination in this document has not been verified to work. AWS operates the service infrastructure for EMR, EC2, storage, and so on, while the user manages the cluster, guest OS, jobs, data, and permissions. Software on EC2 can be operated via SSH or application interfaces, but this does not mean direct access to the internal infrastructure of managed services.

- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
