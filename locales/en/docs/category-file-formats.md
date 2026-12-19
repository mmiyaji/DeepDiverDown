# File formats compared <!-- ddd-anchor:%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%BD%A2%E5%BC%8F%E3%81%AE%E9%81%95%E3%81%84 -->

| Aspect | Apache Parquet | Apache ORC | Apache Avro | Apache Arrow | Vortex | Lance |
| --- | --- | --- | --- | --- | --- | --- |
| Features | A columnar analytics format organized into **row groups, column chunks, and pages**. | Organized into **stripes**, with built-in indexes and statistics. | Object container files carry a **writer schema and row data**, with rows grouped into blocks. | IPC for data exchange **compatible with Arrow’s memory layout**. Includes stream and file formats. | Combines **encodings and layouts**; some operations can work directly on compressed representations. | Supports both **random access** and full scans. |
| Storage layout | **Columnar** | **Columnar** | **Row-oriented** | **Columnar** | **Columnar** | **Columnar** (no row groups in Lance file format 2.0 and later) |
| Encoding and compression | Choose page encodings such as dictionary, RLE, or DELTA. Compression codecs include Snappy and Zstandard. | Choose RLE v2 or dictionary coding by column. Compression codecs include zlib, Snappy, and Zstandard. | Block-level compression. The schema is in the header. | Supports dictionaries. Record batch body buffers may be uncompressed or compressed with LZ4 Frame or Zstandard. | Can nest encodings such as FastLanes, FSST, and ALP. | Layouts such as mini-block and full-zip, with encodings including bit-packing, FSST, and dictionaries. |
| Pruning and access | Footer statistics narrow what must be read. If the writer emits page indexes or Bloom filters and the reader uses them, those can also help. | Three levels of statistics: file, stripe, and row group. | Sync markers separate blocks; the format does not store pruning statistics. | The IPC file footer enables **random access by record batch**. IPC streams lack that index, and the format has no standard predicate-pruning statistics. | Use zone statistics from compatible layouts and available file statistics to narrow candidates. | Use column-page ranges to read target rows. These are distinct from dataset indexes such as Zone Maps. |
| Best uses | Lakehouse **data files** | Analytics on Hive or Trino | **Exchange events or tabular rows**. Message framing, such as for Kafka, differs from object container files. | Exchange between processing systems or temporary data | Scans and point reads on object storage | Row-position lookups, embeddings, and large binary payloads |
| Caveats | Many small files can slow a workload. | Supported by fewer engines than Parquet. | Not well suited to aggregates that read only selected columns. | Lacks statistics designed for long-term storage and large analytical scans. | A **newer format**: engine support and performance were not tested here. | Blob v2 requires file format 2.2 or later. Check **file-version and reader compatibility**. Performance was not measured here. |

CSV and JSON Lines are text formats without built-in schemas or indexes, useful for exchanging data or small datasets. Meta’s Nimble is not shown because its specification was not reviewed here.

A file format determines **what is inside one file**. For example, Avro reader/writer schema resolution is distinct from table-level schema evolution and commits across multiple files. See “Table formats and catalogs” for snapshots, manifests, delete files, and Iceberg v3 deletion vectors stored in Puffin.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Use a broadly supported default for lakehouse data files → **Apache Parquet**
- Use detailed statistics in an existing Hive or Trino deployment → **Apache ORC**
- Stream events or messages row by row with a schema → **Apache Avro**
- Share data across engines with a compatible memory layout, checking when copies can be avoided (for example, when uncompressed) → **Apache Arrow**
- Evaluate a newer format for lightweight compression and point reads → **Vortex**
- Read by row position or store embeddings and large binary payloads → **Lance**

Check Vortex’s supported format editions and encodings, and Lance’s file-version and table-feature requirements, against their documentation. This comparison does not measure speed or test engine compatibility.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Parquet File Format](https://parquet.apache.org/docs/file-format/)
- [ORC Specification v1](https://orc.apache.org/specification/ORCv1/)
- [Avro Specification](https://avro.apache.org/docs/current/specification/)
- [Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html)
- [Vortex（GitHub）](https://github.com/vortex-data/vortex)
- [Lance File Format](https://lancedb.github.io/lance/format/file)
- [Parquet page index](https://parquet.apache.org/docs/file-format/pageindex/)
- [Arrow IPC formats and codecs](https://arrow.apache.org/docs/python/ipc.html)
- [Vortex file specification](https://docs.vortex.dev/specs/file-format)
- [Lance file format versioning](https://lance.org/format/file/versioning/)
- [Iceberg table format specification](https://iceberg.apache.org/spec/)
