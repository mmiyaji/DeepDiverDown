# Iceberg v3 Variant: Storing and Reading Semi-Structured Data <!-- ddd-anchor:iceberg-v3-variant%E5%8D%8A%E6%A7%8B%E9%80%A0%E5%8C%96%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E4%BF%9D%E5%AD%98%E3%81%A8%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
This document explains the Iceberg format version 3 `variant` type by separating it into the column's logical schema, the per-row values, and the Parquet physical layout and file statistics. The table's spec version is distinct from product versions such as those of the Iceberg library or Spark.

## 2. Type and Physical Layout <!-- ddd-anchor:2-%E5%9E%8B%E3%81%A8%E7%89%A9%E7%90%86%E9%85%8D%E7%BD%AE -->
The table schema declares column `payload` as `variant`, and the column is assigned an Iceberg field ID. Within a Variant, an object represents name-value pairs and an array represents a sequence of values that may have different types; the shape may differ from row to row. Adding or removing internal fields is separate from Iceberg column schema changes. Types such as date, timestamp, decimal, and binary can also be represented.

In the unshredded Parquet representation, `payload` has `metadata` and `value`. Here, `metadata` is the field-name dictionary of the Variant value, not the table's `metadata.json` or the Parquet footer. Field IDs within an object are indexes into this dictionary and are distinct from Iceberg column field IDs. `value` holds the typed values, structure, and offsets. Avro and ORC also have an unshredded representation with `metadata` and `value`.

## 3. Shredding and Statistics <!-- ddd-anchor:3-shredding-%E3%81%A8%E7%B5%B1%E8%A8%88 -->
Parquet shredding is a physical optimization that separates frequently used fields inside a Variant into typed columns under `typed_value`. Values that do not fit the typed layout, and any remaining values, are stored in the untyped representation alongside it, and readers reconstruct the Variant by combining whichever parts are available. Even when different data files use different physical layouts, the logical column keeps the same Iceberg field ID. Writers can infer a typed layout per file.

Manifest file statistics may include value counts and null counts for Variant columns. Lower and upper bounds for internal paths are optional and are recorded as a Variant keyed by normalized JSON paths. When path bounds are present and the engine supports them, files that cannot match a predicate can be pruned during planning. Without statistics, pruning is not guaranteed, and the data is read to evaluate the predicate. Parquet column statistics and page skipping are a separate layer from file-level pruning based on Iceberg manifests.

## 4. Usage and Compatibility <!-- ddd-anchor:4-%E5%88%A9%E7%94%A8%E3%81%A8%E4%BA%92%E6%8F%9B%E6%80%A7 -->
A Variant column cannot be a partition source or identifier field, does not support type promotion, and defaults to null. It is not the same as a JSON string or a fixed struct. Consult the engine's functions and settings for behavior with missing fields, type mismatches, and nulls. Support for Iceberg v3 tables does not by itself ensure that an engine can read or write Variant or shredded Variant.

A 2026 Apache Iceberg article attributes reading on Spark 4.0 to Iceberg 1.10.0 and shredded writes on Spark 4.0/4.1 to 1.11.0. For Flink, the same article, as of its writing, distinguishes unshredded support from shredded writes planned for the future. Before adoption, reverify for each product and version.

[Apache Iceberg 1.12.0](https://iceberg.apache.org/blog/apache-iceberg-1.12.0-release/#data-types-variant-and-geospatial) later added support for writing shredded Variant to Parquet from compatible Flink 2.x runtimes. Check the exact Flink and Iceberg runtime combination before adopting it.

## 5. Implementation Example: Spark SQL 4.1, Iceberg 1.11, Parquet <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-sql-41iceberg-111parquet -->
An example that creates a format version 3 table using Spark 4.1 with the corresponding Iceberg 1.11 runtime. Running it requires a compatible runtime plus catalog and storage configuration. `write.parquet.shred-variants` is an optional write property; the layout inferred for each data file and whether statistics are present may differ from file to file.

```sql
CREATE TABLE events (id BIGINT, payload VARIANT)
USING iceberg
TBLPROPERTIES ('format-version' = '3', 'write.parquet.shred-variants' = 'true');
INSERT INTO events VALUES
  (1, parse_json('{"event":"login","country":"JP"}')),
  (2, parse_json('{"event":"purchase","amount":99}'));
SELECT id, variant_get(payload, '$.event', 'string') AS event FROM events;
```

| Function | Component |
|---|---|
| Creating and querying values | Spark SQL `parse_json` / `variant_get` |
| Table schema and column IDs | Iceberg table metadata |
| Physical row representation | Parquet Variant `metadata` / `value` / optional `typed_value` |
| Files and optional statistics | Iceberg Manifest |

[Iceberg Variant overview](https://iceberg.apache.org/blog/variant-in-apache-iceberg/), [Iceberg specification](https://iceberg.apache.org/spec/), [Iceberg write properties](https://iceberg.apache.org/docs/latest/configuration/).

## 6. Implementation Example: AWS (EMR Serverless, Glue, S3) <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsemr-serverlessglues3 -->

This example uses EMR Serverless `emr-spark-8.2.0`. In this release, Spark is `4.1.3-amzn-0` and Iceberg is `1.11.0-amzn-0`. According to the AWS support matrix, Variant with shredding is supported in Amazon EMR 8.1.0 and later.

| Function | Component |
| --- | --- |
| Spark job and worker management | Amazon EMR Serverless |
| SQL, table definitions, and scan planning | Spark driver on EMR Serverless |
| Writing and reading Parquet Variant data | Spark executors on EMR Serverless |
| Current Iceberg metadata location | AWS Glue Data Catalog |
| Schemas, manifests, and Variant Parquet files | Amazon S3 |

Set the job's `spark.jars` to `/usr/share/aws/iceberg/lib/iceberg-spark4-runtime.jar`, and configure an Iceberg catalog with `type=glue` in the Spark session. Specify `format-version=3` for the table; this example uses `write.parquet.shred-variants=true`. The Parquet `typed_value` layout and the statistics available depend on the actual files.

- [EMR Serverless emr-spark-8.2.0](https://docs.aws.amazon.com/emr/latest/EMR-Serverless-UserGuide/release-version-emr-spark-8.2.0.html)
- [Iceberg support in Amazon EMR Spark](https://docs.aws.amazon.com/prescriptive-guidance/latest/apache-iceberg-on-aws/working-with-iceberg-in-amazon-emr-spark.html)
- [Variant in Apache Iceberg](https://iceberg.apache.org/blog/variant-in-apache-iceberg/)

The self-managed example assumes Spark Standalone on Linux and a Hadoop catalog on HDFS. For the AWS example, the officially published versions for emr-spark-8.2.0 are Spark 4.1.3-amzn-0 and Iceberg 1.11.0-amzn-0. AWS operates the Serverless, Glue, and S3 infrastructure, while users manage jobs, SQL, catalogs, data, and permissions. Worker hosts are not accessed directly. Both examples are representative configurations assembled from documentation; detailed support for Variant shredding, statistics, and path predicates, as well as actual writes and reads, is unverified.

- [Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)
- [Iceberg Spark Configuration](https://iceberg.apache.org/docs/latest/spark-configuration/)
