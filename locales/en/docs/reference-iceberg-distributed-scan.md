# Distributed Scans in Iceberg: Data Distribution and File Retrieval <!-- ddd-anchor:iceberg-%E3%81%AE%E5%88%86%E6%95%A3%E3%82%B9%E3%82%AD%E3%83%A3%E3%83%B3%E3%83%87%E3%83%BC%E3%82%BF%E5%88%86%E6%95%A3%E3%81%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%8F%96%E5%BE%97 -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

With distributed SQL engines such as Trino or Spark, two factors shape Iceberg scan performance: which files can be skipped through data layout and pruning, and how the remaining reads can be partitioned and fetched in parallel. The example follows an `events` table partitioned by `day(event_ts)` and `bucket(16, user_id)`. The coordinator plans reads from metadata and workers request byte ranges from object storage in parallel. Actual I/O savings depend on the engine, the files, and the query.

File counts, Worker counts, Split sizes, and whether statistics are available depend on engine settings and on how the table was written. The numbers in the diagrams (6 splits, 4 concurrent Tasks, etc.) are illustrative examples and make no claim about real-world values. Source: [Iceberg Specification](https://iceberg.apache.org/spec/)

## 2. Data Distribution: Hidden Partitioning and Transforms <!-- ddd-anchor:2-%E3%83%87%E3%83%BC%E3%82%BF%E5%88%86%E6%95%A3%E9%9A%A0%E3%81%97%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E5%A4%89%E6%8F%9B -->

Iceberg derives partition values from source columns with transforms such as `day(event_ts)`, `bucket(N, user_id)`, and `truncate`, instead of requiring users to write those values as columns. This is hidden partitioning. The engine can therefore derive a partition predicate from a filter on the original column, such as `WHERE event_ts >= TIMESTAMP '...'`, and use it for pruning.

`bucket` hashes distinct keys into buckets. The same key stays in the same bucket, so this does not spread a single hot key or guarantee balanced row counts. An equality predicate (`user_id = 42`) can prune to one bucket, but bucket order does not help with range predicates. Partition evolution allows files written under old and new specs to be pruned according to their respective specs. See [Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/) and [Iceberg Specification - Partition Transforms](https://iceberg.apache.org/spec/#partition-transforms).

## 3. Three-Stage Metadata Pruning <!-- ddd-anchor:3-3-%E6%AE%B5%E9%9A%8E%E3%81%AE%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%83%97%E3%83%AB%E3%83%BC%E3%83%8B%E3%83%B3%E3%82%B0 -->

The read plan is built by walking the metadata tree, not by listing storage directories (LIST).

The example follows a format v2 or v3 snapshot with an Avro manifest list. In v1, the manifest list is optional: a snapshot without one lists its manifests directly. A new v4 snapshot uses a root manifest instead of a manifest list.

1. **Manifest List**: For each Manifest referenced by the snapshot, holds a summary of the partition columns (lower and upper bounds, and whether nulls are present). Manifests that do not overlap the predicate are excluded wholesale without being opened.
2. **Manifest**: Holds each data file's partition values along with per-column statistics such as lower and upper bounds, value counts, and null counts. These are used to exclude data files that do not match the predicate.
3. **Within data files**: Parquet Row Group statistics, page indexes, and similar structures are used to skip unneeded ranges within a file (depends on the engine and on how the file was written).

Stages 1 and 2 use coordinator-side metadata and avoid object-store LIST calls, which can improve planning time for large tables. Sorting by predicate columns may tighten statistics and make stages 2 and 3 more effective. Unsorted data can still be pruned wherever statistics rule out files or ranges (see [Sorting and pruning](reference-sorting-pruning.md)). Sources: [Iceberg Specification - Manifests](https://iceberg.apache.org/spec/#manifests) and [Iceberg Performance](https://iceberg.apache.org/docs/latest/performance/).

## 4. Incorporating Delete Files <!-- ddd-anchor:4-delete-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%8F%96%E3%82%8A%E8%BE%BC%E3%81%BF -->

Format v2 can record position deletes (file path and row position) and equality deletes (matching column values) without rewriting data files. Format v3 records new positional deletions using deletion vectors (bitmaps in Puffin files), not new v2-style position delete files. Readers can still read existing position delete files in tables upgraded from v2. Equality deletes remain available in v3. Planning associates applicable deletes with each data file and includes them in scan tasks; workers exclude deleted rows while reading. Compaction can reduce the work of matching deletes when many accumulate. See [Iceberg Specification - Row-level Deletes](https://iceberg.apache.org/spec/#row-level-deletes).

## 5. Dividing Work into Splits and Assigning Them to Workers <!-- ddd-anchor:5-split-%E3%81%B8%E3%81%AE%E5%88%86%E5%89%B2%E3%81%A8-worker-%E3%81%B8%E3%81%AE%E5%89%B2%E3%82%8A%E5%BD%93%E3%81%A6 -->

The remaining data files and associated deletes form scan tasks (splits). A manifest can optionally record `split_offsets`, such as Parquet row group boundaries. Depending on available boundaries and settings, the engine may split large files and combine small ones. For Spark Iceberg reads, `read.split.target-size` (128 MB by default) and `read.split.open-file-cost` (4 MB by default, estimating the fixed cost to open one file) influence grouping. When Trino generates and schedules splits incrementally, reads can begin before all splits have been planned.

Object storage separates data placement from compute, so a scan generally cannot assume HDFS-style data locality, where work runs on the node that stores the data. Any worker can read any file, so the work is assigned mainly to balance load. Sources: [Iceberg Configuration - Read properties](https://iceberg.apache.org/docs/latest/configuration/#read-properties), [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)

## 6. File Retrieval: Range GETs and Column Skipping <!-- ddd-anchor:6-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%8F%96%E5%BE%97%E7%AF%84%E5%9B%B2-get-%E3%81%A8%E5%88%97%E3%81%AE%E8%AA%AD%E3%81%BF%E9%A3%9B%E3%81%B0%E3%81%97 -->

A Parquet reader can use the file footer (schema, row group and column chunk locations, and statistics) to fetch required columns from row groups it cannot skip, using range GETs for column projection. Dictionary-encoded values also require the dictionary page for decoding. Actual ranges and savings depend on projected columns, available statistics, and the reader; avoiding a whole-file fetch is not guaranteed. Readers that use the file size from the manifest may avoid a separate request to locate the footer. Some engines merge nearby ranges or cache footers to reduce the round trips of small GETs. See [Apache Parquet - File Format](https://parquet.apache.org/docs/file-format/) and [Apache Parquet - Encodings](https://parquet.apache.org/docs/file-format/data-pages/encodings/).

## 7. What Degrades Performance <!-- ddd-anchor:7-%E6%80%A7%E8%83%BD%E3%82%92%E5%A3%8A%E3%81%99%E3%82%82%E3%81%AE -->

- **Many small files**: Manifests bloat and planning slows, while per-file opens and footer reads add up. Consolidate them with compaction (`rewrite_data_files`).
- **Manifest fragmentation**: As Manifests accumulate with each commit, the metadata read at planning time grows. Consolidate them with `rewrite_manifests`.
- **Poor clustering for statistics**: Broad, overlapping ranges on predicate columns make pruning harder. Sorting can narrow ranges, but unsorted data can still be pruned wherever statistics rule out a match.
- **Skewed distribution**: When partition or bucket skew makes some Splits large, the slowest Task determines overall completion (see [Shuffle and Skew](reference-shuffle-skew.md)).

Source: [Iceberg Maintenance](https://iceberg.apache.org/docs/latest/maintenance/)

## 8. How to read the scenarios <!-- ddd-anchor:8-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `pruned-scan`: A query filtered by date and user. Traces the sequence Manifest List → Manifest → Split → parallel range GETs.
- `delete-merge`: Reading a table that has Delete files. Traces the association at planning time and the exclusion on the Worker side.
- `small-files`: Traces how costs grow in both planning and file retrieval when there are many small files.

## 9. Physical File Layout <!-- ddd-anchor:9-%E7%89%A9%E7%90%86%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E9%85%8D%E7%BD%AE -->

An Iceberg table physically consists of two kinds of files under the table location in object storage (e.g., `s3://lake/db/events/`).

The table shows a format v2 layout with an Avro manifest list and a position delete file.

| Path (relative to the table location) | File role |
| --- | --- |
| `metadata/00042-<uuid>.metadata.json` | Table metadata (JSON; can be gzip-compressed) |
| `metadata/snap-<snapshot-id>-<uuid>.avro` | Manifest List (Avro) |
| `metadata/<uuid>-m0.avro` | Manifest (Avro) |
| `data/event_ts_day=2026-11-01/user_id_bucket=7/00000-12-<uuid>.parquet` | Data file |
| `data/event_ts_day=2026-11-01/user_id_bucket=7/00001-12-<uuid>-deletes.parquet` | Position delete file |

- Data file locations are **recorded in the manifest as full paths**. Partition notation in directory names is a human-readable convention: reads do not infer partitioning from directory names or list directories. Existing files therefore need not be moved when the partition spec changes.
- `write.object-storage.enabled=true` uses a hashed object path layout to spread requests across prefixes. S3 per-prefix request rates describe scaling guidance, not hard ceilings. Spreading requests can reduce concentration, but does not guarantee that sudden load increases will avoid throttling. See [Amazon S3 performance guidance](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html).
- A commit is performed by writing a new `metadata.json` and swapping the catalog's pointer. Existing data files are never rewritten (they are immutable), so readers can continue reading files from older snapshots.

Sources: [Iceberg Specification - File System Operations](https://iceberg.apache.org/spec/#file-system-operations), [Iceberg AWS - Object Store File Layout](https://iceberg.apache.org/docs/latest/aws/#object-store-file-layout)

## 10. File Formats: Avro for Metadata, Parquet for Data <!-- ddd-anchor:10-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%BD%A2%E5%BC%8F%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AF-avro%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AF-parquet -->

| Layer | Format | Rationale |
|---|---|---|
| Table Metadata | JSON | Small, and rewritten in full on every commit |
| Manifest List / Manifest | Avro (row-oriented) | Records (1 entry = 1 file) are read sequentially, and all columns are used for statistics-based exclusion. Carries its own schema, so it handles evolution well |
| Data file | Parquet (default) / ORC / Avro | Analytics reads a few columns across many rows, so columnar Parquet or ORC is the norm. Avro is for row-oriented use cases such as streaming writes |
| Delete files | Same format as data / Puffin for deletion vectors | Position deletes carry file path and row position columns |

**Parquet layout** nests file → row group (target 128 MB by default via `write.parquet.row-group-size-bytes`) → column chunk → page (target 1 MB by default via `write.parquet.page-size-bytes`). The footer records row group and column chunk locations, plus statistics where written. Section 6 uses this structure for range reads with column projection. Row group boundaries can be recorded as optional `split_offsets`. When splitting uses these boundaries, large row groups can limit parallelism and small row groups can enlarge statistics and footers.

**Avro** is written in blocks, with sync markers between blocks. Even when reading starts from an arbitrary byte offset, the reader can resynchronize at the next marker, so files can be split and read in parallel.

Sources: [Iceberg Specification - File Formats](https://iceberg.apache.org/spec/#appendix-a-format-specific-requirements), [Apache Parquet - File Format](https://parquet.apache.org/docs/file-format/), [Apache Avro Specification - Object Container Files](https://avro.apache.org/docs/current/specification/#object-container-files)

## 11. Encoding and Compression <!-- ddd-anchor:11-%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0%E3%81%A8%E5%9C%A7%E7%B8%AE -->

Parquet column data is shrunk in two stages: first **encoding** (compacting the representation of values), then a **compression codec** (shrinking the byte stream).

- **Encoding**: Columns with few distinct values benefit from dictionary encoding (replacing values with dictionary indexes) and RLE/bit-packing; monotonically increasing integers and timestamps benefit from delta encoding (DELTA_BINARY_PACKED). Writing sorted data places identical or similar values next to each other, making both encoding and statistics more effective.
- **Compression codec**: The default for Iceberg Parquet writes is **zstd** (`write.parquet.compression-codec`; since 1.4, previously gzip). Options also include snappy and lz4 (fast but with lower compression), gzip (higher compression but slower), and no compression. Avro uses `write.avro.compression-codec` (default gzip); metadata JSON uses `write.metadata.compression-codec` (none or gzip).
- **Compression is applied per page** (per block for Avro). Because the whole file is not a single gzip stream, column-chunk-level range GETs and Row Group-level splitting still work after compression. The "unsplittable" problem seen when gzipping an entire CSV file does not arise.
- **Trade-off**: Higher compression can reduce transferred bytes, but compression and decompression CPU costs depend on the codec and its settings. Whether transfer or CPU dominates depends on the workload, so evaluate codecs such as zstd with representative reads.

Sources: [Iceberg Configuration - Write properties](https://iceberg.apache.org/docs/latest/configuration/#write-properties), [Apache Parquet - Encodings](https://parquet.apache.org/docs/file-format/data-pages/encodings/), [Apache Parquet - Compression](https://parquet.apache.org/docs/file-format/data-pages/compression/)

## 12. How to Read the Physical-Read Scenario <!-- ddd-anchor:12-%E7%89%A9%E7%90%86%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

`physical-read` traces the path from obtaining data files' full paths and sizes from the Avro Manifest, through range GETs of the Parquet footer → Row Group → column chunks (zstd-compressed pages), to decompression and decoding by the Worker.

## 13. Implementation Example: Trino, Iceberg REST Catalog, and S3 <!-- ddd-anchor:13-%E5%AE%9F%E8%A3%85%E4%BE%8Btrinoiceberg-rest-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0s3 -->

An example in which Trino resolves the Iceberg events table through a REST catalog and reads metadata and Parquet files on S3 in a distributed manner. Verify delete file and format support against the specific combination of Trino and Iceberg in use.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| SQL user | Trino CLI SQL client | Sends conditions on event time and user ID to the Coordinator. |
| Planning of SQL and file ranges; read ranges pending assignment | Trino Coordinator and Iceberg Split management | Plans read units from snapshot information and assigns them to Workers. |
| Manifest List、Manifests、Delete Files、metadata.json、Data Files (Parquet) | Iceberg metadata and data on S3 | Holds metadata.json, manifests, data files, and applicable delete files at managed paths. |
| Distributed task execution; reading Parquet column data | Trino Worker Iceberg Tasks and Parquet Reader | Reads the needed columns from its assigned range and applies the applicable delete conditions during query processing. |

The following components are added in this implementation.

- Iceberg REST catalog. Provides the catalog API needed to resolve tables; the endpoint is configured on the Trino side.

Official documentation

- [Apache Iceberg Specification](https://iceberg.apache.org/spec/)
- [Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/)
- [Iceberg Performance](https://iceberg.apache.org/docs/latest/performance/)
- [Iceberg Configuration](https://iceberg.apache.org/docs/latest/configuration/)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Apache Parquet File Format](https://parquet.apache.org/docs/file-format/)
- [Apache Avro Specification](https://avro.apache.org/docs/current/specification/)
- [Iceberg AWS - Object Store File Layout](https://iceberg.apache.org/docs/latest/aws/#object-store-file-layout)
- [Trino S3 file system support](https://trino.io/docs/current/object-storage/file-system-s3.html)

## 14. Implementation Example: AWS (Trino on EKS, Glue, S3) <!-- ddd-anchor:14-%E5%AE%9F%E8%A3%85%E4%BE%8Bawstrino-on-eksglues3 -->

Uses Amazon EC2 for Amazon EKS managed node groups and deploys Coordinator and Worker Pods with the Trino Helm chart. AWS manages the EKS control plane and node groups, while the user manages Trino's configuration and version.

| Function | Component |
| --- | --- |
| Accepting SQL, metadata pruning, Split planning | Trino Coordinator Pod |
| Executing Splits; reading Parquet and delete files | Trino Worker Pods |
| Resolving table names and current metadata locations | AWS Glue Data Catalog |
| Metadata JSON, manifests, data files, delete files | Amazon S3 |

Set `iceberg.catalog.type=glue` and `fs.s3.enabled=true` on Trino's Iceberg connector, and grant the Pods the permissions required for Glue and S3. This example uses an Iceberg format version 2 Parquet table. Trino performs Split planning and file retrieval.

- [Trino on Kubernetes with Helm](https://trino.io/docs/current/installation/kubernetes.html)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Trino native S3 file system](https://trino.io/docs/current/object-storage/file-system-s3.html)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)

The REST catalog example runs the Trino coordinator and workers on user-managed Linux hosts, with the REST catalog on a separate host. The catalog product, persistence backend, and authentication method are unspecified. In the AWS example, AWS operates the underlying EKS control plane, EC2, Glue, and S3 infrastructure; the customer manages the use of the Kubernetes API, nodes, Trino, catalog, and permissions. The internal control-plane servers are not operated directly. Both are representative examples assembled from official documentation. Networking, delete formats, versions, and actual runtime behavior have not been verified.

- [Trino deployment](https://trino.io/docs/current/installation/deployment.html)
