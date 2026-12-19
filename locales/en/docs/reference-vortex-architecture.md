# Vortex Architecture <!-- ddd-anchor:vortex-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Vortex is a columnar file format and library. This reference uses official documentation available in November 2026 to describe a single file's structure and the relationship among writers, readers, and storage. Vortex is a project of the LF AI & Data Foundation. The data and execution order are illustrative and have not been run or measured in a real environment. Multi-file table management is outside scope.

## 2. File Structure <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E6%A7%8B%E6%88%90 -->

The file starts and ends with the 4-byte `VTXF`. Data segments, optional padding, and the postscript come before the final version tag and postscript length. Those two 2-byte fields sit immediately before the trailing magic.

| Component | Contents |
| --- | --- |
| postscript | DType, root layout, file statistics, and footer locations (offset, length, and alignment). Maximum 65,527 bytes. |
| DType | The root logical type. The root does not need to be a struct. |
| footer | Array, layout, segment, compression (None, LZ4, ZLib, ZStd), and encryption specifications. |
| File Statistics | When present, file-level statistics can rule out files that cannot contain matching rows. |

The default initial read starts at the file tail and requests about 64 KiB, bounded by file length for smaller files. The postscript is designed to make the required footer information available within two round trips. This does not bound the number of reads for the full file or query.

## 3. Writers and Readers <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8F%E5%81%B4%E3%81%A8%E8%AA%AD%E3%82%80%E5%81%B4 -->

The writer encodes columns as arrays and writes segments, the layout tree, footer, and postscript. A query engine passes predicates and columns to the Scan API, which supports filter and projection pushdown. Official pages list integration with [Apache DataFusion](reference-apache-datafusion.md), DuckDB, Spark, and Ray. Feature coverage and differences among engines have not been verified.

## 4. Layout Tree and Statistics <!-- ddd-anchor:4-%E3%83%AC%E3%82%A4%E3%82%A2%E3%82%A6%E3%83%88%E6%9C%A8%E3%81%A8%E7%B5%B1%E8%A8%88 -->

Layouts use a tree to represent column and row splits. The built-in types include:

| Layout | Role |
| --- | --- |
| FlatLayout | Holds one serialized array. |
| StructLayout | Holds a child layout for each struct field. |
| ChunkedLayout | Holds child layouts partitioned along rows. |
| DictionaryLayout | Holds a shared dictionary and a child layout with dictionary indices. |
| ZonedLayout | Holds zone maps (statistics) for pruning. |

The material examined did not describe exactly how zones are built or evaluated. See [Vortex: Nested Encodings and Pruning](reference-vortex-encodings-pruning.md) for the detailed read path.

## 5. Encoded Segments <!-- ddd-anchor:5-%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%89%E6%B8%88%E3%81%BF%E3%82%BB%E3%82%B0%E3%83%A1%E3%83%B3%E3%83%88 -->

Arrays use lightweight encodings such as FastLanes, FSST, and ALP. Many operations can run without decoding the arrays. How encodings are nested has not been verified.

## 6. Storage <!-- ddd-anchor:6-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

Store files in a local filesystem or object storage. Layouts fetch segment buffers lazily from a source. The official pages describe FlatBuffer metadata as enabling O(1) column lookup.

## 7. How to follow the scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

The “Write and Read a File” scenario follows the writer storing segments and a postscript, then the reader fetching the postscript from the tail, locating the footer and root layout, and reading only segments that survive statistical pruning.

## 8. Implementation Example: AWS EC2 and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ec2-%E3%81%A8-s3 -->

A DataFusion or DuckDB process on EC2 uses the Vortex library to write a .vortex file as an S3 object and reads it through the Scan API. This representative configuration combines several sources and has not been tested.

| Functional role | AWS component |
| --- | --- |
| Write side | EC2 Write Job (Vortex Library) |
| Scan API and Read Engine | DataFusion or DuckDB Integrated with Vortex on EC2 |
| File Components | One .vortex Object in S3 |
| Storage | Amazon S3 |

AWS operates EC2 and S3 infrastructure; you manage the guest OS, jobs, data, and permissions. How Vortex reads from S3 and which engine versions are compatible have not been verified.

- [Vortex Documentation](https://docs.vortex.dev/)
- [Vortex File Format](https://docs.vortex.dev/specs/file-format)
- [Vortex Layouts](https://docs.vortex.dev/concepts/layouts)
- [Amazon S3 User Guide](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html)
- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
