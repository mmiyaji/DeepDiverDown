# Inside a Parquet file: from the footer to the pages <!-- ddd-anchor:parquet-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%86%85%E9%83%A8%E3%83%95%E3%83%83%E3%82%BF%E3%83%BC%E3%81%8B%E3%82%89%E3%83%9A%E3%83%BC%E3%82%B8%E3%81%BE%E3%81%A7 -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

This walkthrough drills down into a single Parquet file, a [physical file format](reference-file-formats.md), to show which byte ranges a reader retrieves and in what order. It assumes the file is read from object storage with GET requests with the HTTP Range header. Sizes and counts are illustrative; actual values depend on the writer's settings. Source: [Parquet File Format](https://parquet.apache.org/docs/file-format/)

## 2. File layout on disk <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E3%83%90%E3%82%A4%E3%83%88%E9%85%8D%E7%BD%AE -->

| Order from the start | Byte layout |
| --- | --- |
| Start of file | Magic bytes `"PAR1"` (4 bytes) |
| Row Group 0 | Column chunk a (a dictionary page first, if present, followed by data pages), then column chunks b and c |
| Row group 1 and later | Column chunks follow the same layout |
| Optional metadata | Bloom filters, Column Index, and Offset Index |
| Footer | `FileMetaData` (encoded with Thrift Compact) |
| Footer length | 4 bytes, little-endian |
| End of file | Magic bytes `"PAR1"` (4 bytes) |

The header consists of only four magic bytes; **all file-level metadata is in the footer at the end**. The writer writes row groups sequentially from the beginning and writes the footer at the end once all offsets are known. Because the metadata is at the end, the reader reads the tail first.

## 3. Footer (FileMetaData) <!-- ddd-anchor:3-%E3%83%95%E3%83%83%E3%82%BF%E3%83%BCfilemetadata -->

The footer contains:

- The schema (column types, nesting, and repetition) and total row count
- `RowGroup` for each row group: row count, byte count, and `ColumnMetaData` for each column chunk
- `ColumnMetaData`: compression codec, encodings used, value count, compressed and uncompressed sizes, **starting offsets of the data and dictionary pages**, and statistics such as min/max values and null count
- Locations of optional indexes: `column_index_offset`, `offset_index_offset`, and `bloom_filter_offset`
- Key-value metadata, such as writer information or an Arrow schema

The footer grows with the number of row groups and columns. For tables with thousands of columns or files with too many row groups, reading and decoding the footer can itself become a significant cost.

## 4. Read order <!-- ddd-anchor:4-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%AE%E9%A0%86%E5%BA%8F -->

1. **Read the tail**: use the file size (already recorded in the manifest for Iceberg) to fetch the last 8 bytes—the footer length and `PAR1`—with a range GET. Many implementations fetch a larger tail of a few tens of KB to a few MB; if it includes the entire footer, one round trip is enough.
2. **Decode the footer**: obtain the schema and the offsets and statistics for all row groups.
3. **Select row groups**: compare the predicate with column statistics (min/max values and null counts) and skip row groups outside the range. For equality lookups, read bloom filters to skip row groups that definitely do not contain the value.
4. **Select pages**: if the reader supports and can use the Column Index (per-page min/max) and Offset Index (page location and first row number), identify pages in the remaining row groups that may match the predicate and retrieve them using range GETs.
5. **Fetch column chunks**: use range GETs to fetch only the required ranges of the required columns. Many implementations combine nearby ranges into one GET.
6. **Decode the pages**: read the page headers, decompress the page data, and decode levels and values.

Sources: [Parquet Page Index](https://parquet.apache.org/docs/file-format/pageindex/) and [Parquet Bloom Filter](https://parquet.apache.org/docs/file-format/bloomfilter/)

## 5. Column chunks and pages <!-- ddd-anchor:5-%E5%88%97%E3%83%81%E3%83%A3%E3%83%B3%E3%82%AF%E3%81%A8%E3%83%9A%E3%83%BC%E3%82%B8 -->

A column chunk is a sequence of pages. Each page starts with a page header containing its type, compressed and uncompressed sizes, value count, and encoding.

- **Dictionary page**: at most one, at the start of the column chunk. If the column has few distinct values, the writer stores the values once in the dictionary page and writes dictionary IDs to data pages using RLE and bit packing. If the dictionary grows too large, the writer switches to a non-dictionary encoding such as PLAIN for the rest of the chunk.
- **Data page**: three sections—repetition levels, definition levels, and values. In v1, all sections are compressed together. In v2, the levels are stored separately without compression, so a reader can identify nulls or array boundaries without decompressing the values.
- **Compression is per page**: a fetched page can be decompressed independently, but decoding dictionary-encoded values requires the dictionary page. Whether pages that cannot match the predicate can be skipped before issuing range GETs depends on the optional page indexes (Column Index and Offset Index), the predicate, and reader support.

Sources: [Parquet Data Pages](https://parquet.apache.org/docs/file-format/data-pages/) and [Parquet Encodings](https://parquet.apache.org/docs/file-format/data-pages/encodings/)

## 6. Nested types: repetition and definition levels <!-- ddd-anchor:6-%E5%85%A5%E3%82%8C%E5%AD%90%E3%81%AE%E5%9E%8B%E7%B9%B0%E3%82%8A%E8%BF%94%E3%81%97%E3%83%AC%E3%83%99%E3%83%AB%E3%81%A8%E5%AE%9A%E7%BE%A9%E3%83%AC%E3%83%99%E3%83%AB -->

Structs, arrays, and maps are flattened into leaf columns. Values carry a **definition level**, which indicates how deeply a value is present and thus where a null occurs, and a **repetition level**, which indicates the nesting depth at which a new repetition starts and thus where an array element boundary occurs. These levels allow reconstruction of the original nested structure using the Dremel approach. Both are zero and omitted for a required, flat column.

## 7. Sizing trade-offs <!-- ddd-anchor:7-%E3%82%B5%E3%82%A4%E3%82%BA%E3%81%AE%E5%8B%98%E6%89%80 -->

| Unit | Too large | Too small |
|---|---|---|
| File | Less parallelism and slower writes | More manifest and footer reads |
| Row Group | Fewer split points, less parallelism, and higher memory use | Larger footer and higher overhead for managing statistics |
| Page | Coarser pruning granularity | A larger share of bytes devoted to page headers and indexes |

Iceberg's defaults provide a starting point: 128 MB for row groups and 1 MB for pages (`write.parquet.row-group-size-bytes`, `write.parquet.page-size-bytes`).

## 8. How to read the scenarios <!-- ddd-anchor:8-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `open-file`: read the last 8 bytes, then the footer, to obtain the schema and offsets.
- `prune-and-read`: use statistics and bloom filters to prune row groups, then use the page indexes to fetch and decode only the pages needed.
- `point-lookup`: for an ID equality lookup, use a bloom filter to prune row groups that min/max statistics cannot rule out.

## 9. Implementation example: reading Parquet from S3 with Trino on EKS <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E3%81%AE-trino-%E3%81%A7-s3-%E3%81%AE-parquet-%E3%82%92%E8%AA%AD%E3%82%80 -->

This example reads Parquet files from S3 through a Trino Hive catalog. Index usage depends on the file writer, available statistics, predicates, and reader configuration.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Reading, decompressing, and decoding column data | Parquet reader in a Trino worker | Identifies the target columns, row groups, and pages where indexes can be used, then decompresses and decodes the fetched data. |
| Header "PAR1"、Row Groups、Column Chunks、Bloom / Column / Offset Index、Footer (FileMetaData)、Footer length + "PAR1"、Dictionary Page、Data Pages | Parquet object in S3 | Stores the file tail and its sections in the same object. Dictionaries and indexes are used if present. |

The following components are added in this implementation.

- Hive catalog reader configuration. Check the settings for using Parquet column indexes and bloom filters.

Official documentation

- [Parquet File Format](https://parquet.apache.org/docs/file-format/)
- [Parquet Page Index](https://parquet.apache.org/docs/file-format/pageindex/)
- [Parquet Bloom Filter](https://parquet.apache.org/docs/file-format/bloomfilter/)
- [Parquet Data Pages](https://parquet.apache.org/docs/file-format/data-pages/)
- [Trino object storage file formats](https://trino.io/docs/current/object-storage/file-formats.html)
- [Trino Hive connector](https://trino.io/docs/current/connector/hive.html)


### AWS runtime environment <!-- ddd-anchor:aws-%E4%B8%8A%E3%81%AE%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83 -->

This example deploys the Trino Helm chart on EKS and runs coordinator and worker pods on EC2 nodes. The Hive connector uses the AWS Glue Data Catalog as a metastore and reads Parquet objects from S3. Set connector.name=hive, hive.metastore=glue, and fs.s3.enabled=true in the catalog configuration. Configure pod IAM permissions, connectivity, and Trino operations and capacity separately. EKS does not provide Trino itself as a managed service.

| Role | Implementation |
| --- | --- |
| Query planning | Trino Coordinator Pod |
| Reading the file | Trino Worker Pod |
| Table information | AWS Glue Data Catalog |
| Execution environment | EKS / EC2 node group |
| File | Amazon S3 |

[Trino on Kubernetes](https://trino.io/docs/current/installation/kubernetes.html)、[Trino Hive connector](https://trino.io/docs/current/connector/hive.html)、[EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)。

AWS operates the EKS control plane and the EC2, Glue, and S3 infrastructure. The operator uses the Kubernetes API and manages the nodes, Trino, catalog, data, and permissions. Users do not access the EKS control plane servers directly. This representative configuration is assembled from official documentation; networking, index support across Trino versions, and actual pruning rates have not been verified.
