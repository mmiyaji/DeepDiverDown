# Iceberg v3: Metadata, Deletes, and Row Lineage <!-- ddd-anchor:iceberg-v3%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%81%A8%E5%89%8A%E9%99%A4%E8%A1%8C%E3%81%AE%E7%B3%BB%E8%AD%9C -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Trace an Iceberg table from its catalog pointer through schemas, snapshots, data files, and delete information, including Variant and deletion vectors. The diagram illustrates one v3 layout.

## 2. References and Query Planning <!-- ddd-anchor:2-%E5%8F%82%E7%85%A7%E3%81%A8%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B%E3%81%AE%E6%B5%81%E3%82%8C -->
The catalog manages the table's current metadata location. The table metadata JSON holds the format version, schemas and field IDs, partition specs, snapshots, and references. The selected snapshot points to a manifest list, which locates data and delete manifests. Each data-manifest entry describes a file's location, partition, record counts, and column statistics, where available. Readers use this metadata with predicates to select files.

The table schema defines the Variant column. A Variant value's own `metadata` contains the dictionary of field names in that value. The Variant `metadata` is distinct from Iceberg table metadata. Bounds for individual paths are optional; missing bounds do not justify pruning. The selected files and schema can vary by snapshot.

## 3. v3 Deletes and Row Lineage <!-- ddd-anchor:3-v3-%E3%81%AE%E5%89%8A%E9%99%A4%E3%81%A8%E8%A1%8C%E3%81%AE%E7%B3%BB%E8%AD%9C -->
Iceberg v3 does not allow new position delete files; writers can use a deletion vector (DV) to represent deleted positions in a data file. The DV is a Puffin blob, and the delete manifest records its target data file and the Puffin location, offset, and length. A snapshot can have at most one applicable DV per data file. Position delete files can remain after a v2 upgrade. When a writer creates a DV, it merges existing applicable DV and position deletes for that data file. A reader using an applicable DV does not also apply separate position delete files to that file. Equality deletes remain valid in v3 and follow separate applicability rules.

v3 row lineage uses `_row_id` and `_last_updated_sequence_number` for row identity and last-change information. Metadata inheritance through fields such as `first-row-id` means a row ID need not appear as a regular column in every data file. An upgrade to v3 does not modify existing snapshots. Older snapshots with no row-ID inheritance metadata read row IDs as null. Row lineage is not a complete change history or a list of delete events.

## 4. Caveats <!-- ddd-anchor:4-%E6%B3%A8%E6%84%8F%E7%82%B9 -->
The catalog manages the pointer to published metadata, not data files themselves. Snapshot, partition, sequence-number, and other rules govern which deletes apply to which data files. Do not apply all table deletes to all files. New writes become visible through a metadata commit. Concurrent updates, snapshot retention and expiration, and cleanup of unreferenced files depend on operational policy and catalog implementation.

## 5. Implementation Example: Iceberg REST Catalog and File Storage <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Biceberg-rest-catalog-%E3%81%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->
This conceptual layout uses the REST Catalog and S3-compatible MinIO from Iceberg's Spark quickstart. It shows data and delete manifests, Puffin DVs, and Parquet Variant separately to explain v3. It does not imply that the quickstart's default Spark and Iceberg runtime combination writes v3 or produces DVs. MinIO is not AWS S3.

| Function | Component |
|---|---|
| Resolve References | Iceberg REST Catalog |
| Catalog state | JdbcCatalog and SQLite in the quickstart REST fixture. Put the SQLite file on a persistent volume if state must survive container recreation. |
| Format and Table Definition | Table Metadata JSON in Storage |
| Select Files | Snapshot, manifest list, and data/delete manifests |
| Row Data | Variant Column in a Parquet Data File |
| Deleted Positions | Deletion Vector Stored in Puffin |
| Row Lineage | v3 Row ID and Last-Updated Sequence with Inheritance Metadata |
| Planning and Reads | Compatible Iceberg Reader / Engine |

[Iceberg Specification](https://iceberg.apache.org/spec/), [Iceberg Variant Overview](https://iceberg.apache.org/blog/variant-in-apache-iceberg/), and [Spark Quickstart](https://iceberg.apache.org/spark-quickstart/).

[Apache Iceberg — Default Storage Location for the REST Fixture](https://apache.googlesource.com/iceberg/+/refs/heads/main/docker/iceberg-rest-fixture/README.md)

## 6. Implementation Example: AWS EMR on EC2, Glue Data Catalog, and S3 <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2glue-data-catalogs3 -->

Use Amazon EMR on EC2 release `emr-spark-8.1.0`. This release includes AWS builds of Spark 4.1.1 and Iceberg 1.11.0 and supports Variant shredding, deletion vectors, and row lineage. Specify Iceberg `format-version=3` and configure Spark with a GlueCatalog whose warehouse is in Amazon S3.

| Functional role | AWS component |
|---|---|
| Table Reference | AWS Glue Data Catalog Tracks the Current Metadata Location |
| Table Definition, Field IDs, and Snapshot | Iceberg `metadata.json` in S3 |
| Manifest list and data/delete manifests | Metadata File in S3 for the Same Table |
| Data Files and Name Dictionary Within Variant Values | Parquet in Amazon S3 |
| Deletion Vectors | Puffin File Under the Same S3 Table Prefix |
| Row Lineage | Data File Row Values or Values Inherited from Iceberg Metadata |
| Reads and Planning | Spark Driver, Executors, and Iceberg Runtime on EMR EC2/YARN |

The user submits the Spark job to the Amazon EMR cluster on EC2. Spark resolves the table through Glue, uses the manifests in S3 for planning, and applies applicable DVs when reading Parquet. Check support for the v3 features in use in any other engine that connects.

- [Amazon EMR Release Guide — AWS runtime for Apache Spark 8.1.0](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-spark810-release.html)
- [AWS Prescriptive Guidance — Iceberg table format v3](https://docs.aws.amazon.com/prescriptive-guidance/latest/apache-iceberg-on-aws/table-spec-v3.html)
- [Amazon EMR Release Guide — Use an Iceberg cluster with Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-iceberg-use-spark-cluster.html)
- [Apache Iceberg Specification](https://iceberg.apache.org/spec/)

The self-managed example is a conceptual deployment of the REST fixture and MinIO on a Linux Docker host. SQLite in the fixture is for trials, not production persistence. A client combination that can generate and read v3 Variant, DVs, and row lineage was not tested. AWS documents Spark 4.1.1-amzn-0 and Iceberg 1.11.0-amzn-0 in EMR Spark 8.1.0, and describes Spark v3 support, but the depicted combination of features was not tested. AWS operates the EMR, EC2, Glue, and S3 infrastructure; you manage jobs, the cluster, data, and permissions. The example does not use Athena because official documentation does not list Iceberg v3 support.
