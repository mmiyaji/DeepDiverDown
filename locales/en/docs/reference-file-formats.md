# Physical file formats: Parquet, ORC, Avro, Arrow, CSV and JSON <!-- ddd-anchor:%E7%89%A9%E7%90%86%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%83%95%E3%82%A9%E3%83%BC%E3%83%9E%E3%83%83%E3%83%88parquetorcavroarrowcsvjson -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

In a data lake or lakehouse, **physical file formats** define the bytes underneath table formats such as Iceberg, Delta Lake, and Hudi. Formats differ in projection, statistics-based pruning, split reads, and compression. Actual results also depend on data and the writer and reader implementations. This reference compares five families by structure, access pattern, and use case.

This diagram is a logical illustration, not a guarantee about any engine's implementation or defaults. Defaults vary by project version and configuration. Sources: [Apache Parquet](https://parquet.apache.org/docs/file-format/), [Apache ORC Specification](https://orc.apache.org/specification/ORCv1/), [Apache Avro Specification](https://avro.apache.org/docs/current/specification/), and [Apache Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html).

## 2. Row-oriented and columnar files <!-- ddd-anchor:2-%E8%A1%8C%E6%8C%87%E5%90%91%E3%81%A8%E5%88%97%E6%8C%87%E5%90%91 -->

- **Row-oriented** formats (Avro, CSV, and JSON Lines) store the fields of a record together. They can serve record-level ingestion, messages, or CDC. Readers may skip unneeded fields, but row-oriented layouts do not organize separate column ranges for independent reads.
- **Columnar** formats (Parquet, ORC, and Arrow) group values by column. They can support column projection and column-specific encoding or compression, but do not guarantee actual I/O or compression ratio.
- **Hybrid** formats such as Parquet and ORC group rows and arrange each group by column. Readers can split work by row group or stripe and read by column within a group.

## 3. Parquet

The hierarchy is **file, row group, column chunk, and page**. In the plaintext-footer case, the end holds Thrift file metadata, the footer length, and `PAR1`. File metadata gives the schema and row-group and column-chunk locations. Use statistics such as min/max or null counts when available. `PARE` identifies encrypted footers.

- In the plaintext-footer example, read the final eight bytes for the length, then read the footer. Where statistics are usable, rule out unneeded row groups and use the required column-chunk locations. Physical byte ranges and request coalescing depend on the reader.
- A **page index** (Column Index and Offset Index) can let readers skip pages within a row group. A per-column **Bloom filter** can help prune equality searches, such as ID lookups, that min/max cannot rule out.
- Encodings include dictionary encoding, RLE/bit packing, DELTA_BINARY_PACKED, and BYTE_STREAM_SPLIT. Page data sections can be compressed; select a codec per column that the writer and reader support. Parquet recommends LZ4_RAW rather than the legacy LZ4 codec.
- Nested types such as structs, arrays, and maps are flattened into columns using Dremel-style repetition and definition levels.
- A common exchange format across much of the ecosystem, including Spark, Trino, Iceberg, Delta Lake, Hudi, and BigQuery external tables.

Sources: [Parquet File Format](https://parquet.apache.org/docs/file-format/), [Parquet Page Index](https://parquet.apache.org/docs/file-format/pageindex/), and [Parquet Bloom Filter](https://parquet.apache.org/docs/file-format/bloomfilter/).

## 4. ORC

A columnar format originally developed for Hive. Its structure is **file, stripes, then index data, row data, and stripe footer**. The file footer and postscript sit at the end; the postscript records the compression method and footer length.

- ORC can store **statistics at three levels**: file, stripe, and **row group within a stripe**. The row-index stride depends on writer configuration; 10,000 rows is an example. Whether existing indexes are used depends on the reader and predicate.
- Optionally add Bloom filters per column.
- Integer encodings include RLE variants, and strings can use dictionary or direct encoding. Compression options include zlib, Snappy, Zstd, and LZ4. Check defaults and supported features for the writer and reader versions.
- ORC also underpins Hive ACID tables, which use delta directories for updates. Iceberg can write ORC too.
- ORC is more closely associated with the Hive and Trino ecosystem than Parquet. New lakehouse deployments often choose Parquet.

Sources: [ORC Specification v1](https://orc.apache.org/specification/ORCv1/) and [ORC Indexes](https://orc.apache.org/docs/indexes.html).

## 5. Avro

A row-oriented binary format. It starts with a **header containing the magic bytes, JSON schema, and codec information; data blocks contain a count, byte size, and payload and end with a 16-byte sync marker**.

- The file embeds its schema. The specification defines **schema resolution** between writer and reader, including added fields, defaults, and type promotion. This supports schema evolution in uses such as Kafka messages with a schema registry, landed ingestion data, and Iceberg manifests.
- Sync markers let a reader find the next block boundary after starting inside a file. Compression applies per block, with codecs such as Deflate, Snappy, Zstandard, bzip2, and XZ, so compressed container files can still be split.
- Avro does not store columnar chunks or column statistics. A reader schema can omit unneeded fields, but that is not a mechanism for independent column range reads. When choosing analytical storage, compare the actual access pattern with Parquet or ORC.

Sources: [Avro Specification - Object Container Files](https://avro.apache.org/docs/current/specification/#object-container-files) and [Avro Schema Resolution](https://avro.apache.org/docs/current/specification/#schema-resolution).

## 6. Arrow（IPC／Feather）

Arrow specifies a **columnar in-memory representation**; Feather V2 uses the Arrow IPC file format. IPC files and streams serialize that representation.

- Compatible uncompressed buffers can avoid copies, including through memory mapping, when the reader can reuse them and the layout and byte order match. Compressed buffers require decompression; type conversion or transfer can also require copies. Arrow is used for interchange in pandas, Polars, DuckDB, Spark Python UDFs, and Flight RPC.
- Optional buffer-level compression uses lz4_frame or zstd. The IPC file footer records batch locations for random access, but these are not predicate-pruning statistics such as those in Parquet. Its typical uses are **interchange between engines and temporary data**, rather than long-term storage or large analytical scans.
- Parquet and Arrow often complement one another: store data in Parquet, then load it into Arrow memory for processing.

Sources: [Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html) and [Arrow IPC](https://arrow.apache.org/docs/format/Columnar.html#serialization-and-interprocess-communication-ipc).

## 7. CSV／JSON Lines

Human-readable text formats are widely used for outside data exchange and landing raw data, such as in a bronze layer.

- CSV has no built-in typed table schema. JSON Lines values have JSON types, distinct from column statistics in columnar files. Both require parsing; whether type inference is needed depends on the reader and the supplied schema.
- **Compression and splitting considerations**: an unindexed single gzip stream does not ordinarily allow independent decompression at arbitrary offsets. This diagram shows a typical reader using one task for the file. Whether a reader can use bzip2 blocks or multiple files depends on reader support and record boundaries.
- Embedded newlines, delimiter escaping, and character encodings can make parsing ambiguous. Converting landed data to Parquet or another columnar format is common.

## 8. Compression codec comparison <!-- ddd-anchor:8-%E5%9C%A7%E7%B8%AE%E3%82%B3%E3%83%BC%E3%83%87%E3%83%83%E3%82%AF%E3%81%AE%E6%AF%94%E8%BC%83 -->

| Codec | Reader and writer compatibility checks |
|---|---|
| Snappy | Check Parquet or ORC codec support in the implementation. |
| LZ4 | Distinguish the LZ4 frame used by Arrow IPC from Parquet LZ4_RAW. |
| Zstd | Check codec support and available compression levels. |
| gzip／zlib／DEFLATE | These are different byte formats; match the format expected by the container and reader. |
| bzip2・xz | Verify the compression format and whether the reader supports split reads. |
| Brotli | Check Parquet codec support in the reader and writer you use. |

Transfer, CPU, and memory costs depend on the data, settings, compression unit, selected columns, and implementation. Measure representative data rather than assigning a fixed ranking. Page- or block-level compression can help split or range reads, but does not by itself determine readable offsets or savings.

- [Parquet compression](https://parquet.apache.org/docs/file-format/data-pages/compression/)
- [gzip format](https://www.rfc-editor.org/rfc/rfc1952.html)
- [Zstandard format](https://www.rfc-editor.org/rfc/rfc8878.html)

## 9. Choosing a format <!-- ddd-anchor:9-%E5%BD%A2%E5%BC%8F%E3%81%AE%E9%81%B8%E3%81%B3%E6%96%B9 -->

| Use case | Suitable format | Rationale |
|---|---|---|
| Analytical table storage (lakehouse) | Parquet (or ORC) | Column projection, statistics, and page-level compression |
| Existing Hive-centric infrastructure and ACID use | ORC | Hive integration and stripe/row-group indexes |
| Events, messages, and metadata | Avro | Record-wise appends, schema evolution, and splittable container files |
| Interchange between engines and caches | Arrow IPC | Compatible uncompressed buffers can be reused without copying. |
| External integration and raw data landing | CSV／JSON Lines | Compatibility; convert to a columnar format after ingestion |

## 10. Scenarios <!-- ddd-anchor:10-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `analytic-scan`: follow an analytical Parquet or ORC scan from the footer to statistics and the requested columns.
- `ingest-convert`: convert landed CSV or Avro to Parquet for the analytical layer.
- `interchange`: pass data read from Parquet into another engine using Arrow.
- `gzip-trap`: the reader in this example uses one task for an unindexed single gzip-compressed CSV.

## 11. Implementation example: Apache Spark file conversion and PyArrow IPC <!-- ddd-anchor:11-%E5%AE%9F%E8%A3%85%E4%BE%8Bapache-spark-%E3%81%AE%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%A4%89%E6%8F%9B%E3%81%A8-pyarrow-ipc -->

An example using Apache Spark and PyArrow for ingesting orders, converting them to analytical files, and transferring results to Python. The formats illustrate separate uses; there is no need to duplicate the entire dataset in every format.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Source business events | Order application input events | Prepare example events in CSV, JSON Lines, or Avro. |
| CSV / JSON Lines、Avro | CSV, JSON Lines, or Avro in shared storage | Store interchange text or schema-bearing Avro containers. |
| Ingestion, format conversion, and analytical file queries | Spark SQL data sources and queries | Resolve types, write Parquet, and use SQL to read the separate Parquet and ORC samples. |
| Parquet、ORC | Parquet and ORC analytical files | Store columns using each file format's layout. |
| Columnar data consumer in Python | PyArrow on the PySpark driver | Collect small results as a Table with toArrow. |
| Arrow IPC / Feather | Arrow IPC or Feather interchange file | Write through PyArrow for a compatible reader. |

The following components are added in this implementation.

- Spark's Avro data source module. If reading Avro, provide the module that matches the Spark and Scala environment.

Official documentation

- [Apache Parquet File Format](https://parquet.apache.org/docs/file-format/)
- [Apache ORC Specification v1](https://orc.apache.org/specification/ORCv1/)
- [Apache Avro Specification](https://avro.apache.org/docs/current/specification/)
- [Apache Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html)
- [Spark Avro Data Source Guide](https://spark.apache.org/docs/latest/sql-data-sources-avro.html)
- [Apache Arrow in PySpark](https://spark.apache.org/docs/latest/api/python/tutorial/sql/arrow_pandas.html)
- [Apache Arrow streaming, serialization, and IPC](https://arrow.apache.org/docs/python/ipc.html)

## 12. Implementation example: AWS EMR on EC2, Spark, and S3 <!-- ddd-anchor:12-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2sparks3 -->

In one AWS account, convert order data between file formats with Spark on YARN on an Amazon EMR cluster on EC2. To use `DataFrame.toArrow()`, this example picks `emr-spark-8.1.0`, which includes Spark 4.1.1.

| Functional role | AWS component |
|---|---|
| Source business events | External order application |
| CSV・JSON Lines・Avro | Amazon S3 landing prefix |
| Ingestion and conversion | Job that reads with an EMR Spark data source and writes Parquet |
| Querying Parquet and ORC | Spark SQL reading the analytical prefix in Amazon S3 |
| Columnar data use in Python | PySpark driver and PyArrow collecting small results with `toArrow()` |
| Arrow IPC | Interchange files emitted by PyArrow on the driver when needed |

Select only the inputs needed, such as CSV or Avro, and convert them to analytical Parquet. Read a separately prepared ORC comparison sample. Collect Spark results into Arrow only when they fit in driver memory. Provide the Avro module and PyArrow in the runtime and grant the cluster IAM role the necessary access to the landing and output prefixes.

- [Amazon EMR Release Guide — AWS runtime for Apache Spark 8.1.0](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-spark810-release.html)
- [AWS Prescriptive Guidance — Using columnar formats](https://docs.aws.amazon.com/prescriptive-guidance/latest/spark-tuning-glue-emr/using-columnar-formats.html)
- [Apache Spark 4.1.1 — Avro Data Source](https://spark.apache.org/docs/4.1.1/sql-data-sources-avro.html)
- [PySpark 4.1.1 — DataFrame.toArrow](https://spark.apache.org/docs/4.1.1/api/python/reference/pyspark.sql/api/pyspark.sql.DataFrame.toArrow.html)
- [PyArrow — Streaming, serialization and IPC](https://arrow.apache.org/docs/python/ipc.html)

The self-managed example uses Spark Standalone Master and Worker processes on Linux and reads input and analytical files from shared HDFS. PyArrow and IPC run on the driver. For AWS, AWS operates the EMR, EC2, and S3 infrastructure while the user manages jobs, clusters, data, and permissions. This representative setup combines official documentation. Networking, dependencies, and runtime behavior for each format were not tested.

- [Spark Standalone Mode](https://spark.apache.org/docs/latest/spark-standalone.html)
- [HDFS Architecture](https://hadoop.apache.org/docs/stable/hadoop-project-dist/hadoop-hdfs/HdfsDesign.html)
