# Inside an ORC File: From Postscript to Streams <!-- ddd-anchor:orc-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%86%85%E9%83%A8postscript-%E3%81%8B%E3%82%89-stream-%E3%81%BE%E3%81%A7 -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

Drill into one ORC [physical file format](reference-file-formats.md) file to see which byte ranges a reader retrieves and in what order. Compare it with [Inside a Parquet File](reference-parquet-internals.md). Sizes and counts are illustrative. Source: [ORC Specification v1](https://orc.apache.org/specification/ORCv1/)

## 2. File layout on disk <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E3%83%90%E3%82%A4%E3%83%88%E9%85%8D%E7%BD%AE -->

| Region (start to end) | Region contents |
| --- | --- |
| Start of file | 3-byte magic: `"ORC"` |
| Stripe 0: Index Data | Per-column Row Index (statistics and positions every 10,000 rows), plus optional bloom filters |
| Stripe 0: Row Data | Per-column streams (`PRESENT`, `DATA`, `LENGTH`, `DICTIONARY_DATA`, and others) |
| Stripe 0: Stripe Footer | Stream list and positions, and column encodings |
| Stripe 1 and later | Remaining stripes |
| Metadata | Per-stripe column statistics |
| File Footer | Schema, stripe list and positions, file-wide column statistics, and row count (Protocol Buffers) |
| Postscript | Compression kind, footer length, version, and `"ORC"` (the Postscript is not compressed) |
| Final byte | Postscript length |

Like Parquet, ORC keeps descriptive metadata at the end of the file, and readers start there. ORC differs in two respects: **the Postscript is uncompressed** and records the footer's compression codec and length, and each stripe has **its own index data and stripe footer**.

## 3. Read Sequence <!-- ddd-anchor:3-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%AE%E9%A0%86%E5%BA%8F -->

1. **Read the File Tail**: Read the last byte to find the Postscript length, then use the Postscript to obtain the compression codec and footer length. Implementations often fetch the tail together in one request.
2. **File Footer**: Read the schema, stripe locations, and file-level column statistics from the footer. Stripe-level statistics are in the separate tail Metadata.
3. **Select Stripes**: Compare predicates with per-stripe statistics, stored in the file-tail metadata section, and skip stripes outside the range.
4. **Stripe Footer and Index Data**: Use the remaining stripe footers to locate streams. If a row index is present, use statistics at the configured row interval to skip groups that cannot match. 10,000 rows is a common setting, not a format constant. When usable, Bloom filters help rule out equality matches.
5. **Read Only the Required Column Streams**: Each column has streams such as PRESENT (null bitmap), DATA, LENGTH, and DICTIONARY_DATA. Issue range GETs only for the locations needed for selected columns and row groups.

## 4. Streams and Encodings <!-- ddd-anchor:4-stream-%E3%81%A8%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0 -->

ORC stores a column in several **streams** organized by role.

- **PRESENT**: Bitmap indicating which values are null, omitted if a column has no null values.
- **DATA**: Encoded values. Integer columns can use RLE v1 or v2 depending on the encoding. RLE v2 includes Short Repeat, Direct, Patched Base, and Delta.
- **LENGTH**: Lengths of strings or binary values.
- **DICTIONARY_DATA**: Dictionary contents for dictionary encoding. DATA stores dictionary IDs.

String columns can use dictionary or direct (DIRECT) encoding. The writer implementation and settings choose the encoding; the file format does not prescribe an automatic choice based only on the number of distinct values. With compression (zlib, snappy, zstd, or lz4), the configured size caps the uncompressed input to each **compression chunk**, and the compressed size can vary. Row-index positions let a reader seek to the chunks it needs. Source: [ORC Specification - Encodings](https://orc.apache.org/specification/ORCv1/)

## 5. Comparison with Parquet <!-- ddd-anchor:5-parquet-%E3%81%A8%E3%81%AE%E6%AF%94%E8%BC%83 -->

| Aspect | Parquet | ORC |
|---|---|---|
| Groups of Rows | Row Group | Stripe (Target Size Depends on Writer and Settings) |
| Fine-Grained Skipping | Optional Page Index | Row Index (Configurable; 10,000 Rows Is One Example) |
| Inside a Column | Column Chunk → Page | Stream（PRESENT／DATA／LENGTH…） |
| Metadata | Thrift Footer | Protocol Buffers Footer and Uncompressed Postscript |

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `open-orc`: Open in this order: final byte → Postscript → File Footer.
- `orc-predicate`: Prune stripes using stripe statistics, skip row groups using row indexes, and fetch only the required column streams.

## 7. Implementation Example: Trino on EKS Reads ORC in S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E3%81%AE-trino-%E3%81%A7-s3-%E3%81%AE-orc-%E3%82%92%E8%AA%AD%E3%82%80 -->

Query a Hive table stored as ORC with Trino. Files are in S3. Supported predicates and available statistics allow the reader to skip unnecessary stripes and row groups.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Stripe and Column Reads | Trino Worker ORC Reader | Interprets compression and metadata from the Postscript and applies predicates and projection to the read. |
| Header "ORC", Stripes, Metadata (Stripe Statistics), File Footer, Postscript + Length, Index Data (Row Index), Row Data (Streams), Stripe Footer | ORC Object in S3 | Stores the header, stripes, indexes, streams, and footers in one file. |

The following components are added in this implementation.

- Configure ORC in the Hive catalog. To use Bloom filters, verify that the files have the indexes and check orc.bloom-filters.enabled.

Official documentation

- [ORC Specification v1](https://orc.apache.org/specification/ORCv1/)
- [ORC Indexes](https://orc.apache.org/docs/indexes.html)
- [Trino object storage file formats](https://trino.io/docs/current/object-storage/file-formats.html)
- [Trino Hive connector](https://trino.io/docs/current/connector/hive.html)


### AWS runtime environment <!-- ddd-anchor:aws-%E4%B8%8A%E3%81%AE%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83 -->

This example deploys the Trino Helm chart on EKS and runs coordinator and worker pods on EC2 nodes. The Hive connector uses AWS Glue Data Catalog as its metastore and reads ORC objects from S3. Set connector.name=hive, hive.metastore=glue, and fs.s3.enabled=true in the catalog. Configure pod IAM permissions, connectivity, Trino operations, and capacity separately. EKS does not provide Trino as a managed service.

| Role | Implementation |
| --- | --- |
| Query planning | Trino Coordinator Pod |
| Reading the file | Trino Worker Pod |
| Table information | AWS Glue Data Catalog |
| Execution environment | EKS / EC2 node group |
| File | Amazon S3 |

[Trino on Kubernetes](https://trino.io/docs/current/installation/kubernetes.html)、[Trino Hive connector](https://trino.io/docs/current/connector/hive.html)、[EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)。

AWS operates the EKS control plane and the EC2, Glue, and S3 infrastructure. You manage the Kubernetes API, nodes, Trino, catalog, files, and permissions. You do not operate EKS control plane servers directly. This is a representative combination of official documentation, not a tested deployment. Networking, index use by Trino version, and actual bytes read have not been verified.
