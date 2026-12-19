# Lance file architecture <!-- ddd-anchor:lance-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This page covers the byte layout of a single Lance columnar file and how it is written and read. It draws on the File Format specification at lance.org as of November 2026. Managing multiple files as a versioned table belongs to the separate dataset layer and is outside this page's scope.

## 2. File layout <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E4%B8%A6%E3%81%B3 -->

From the beginning, the file contains data pages, column metadata (a protobuf message per column), the column metadata offset table, the global buffer offset table, and a fixed-size footer. The footer contains the location of column metadata 0, the locations of both offset tables, global buffer and column counts, the major and minor version, and the magic value `LANC`. Values are little-endian. Buffers use absolute offsets and need not be contiguous. The implementation generally uses 64-byte alignment. Direct I/O often uses 4,096-byte alignment, but this is not a universal file-format requirement.

## 3. Pages and column metadata <!-- ddd-anchor:3-%E3%83%9A%E3%83%BC%E3%82%B8%E3%81%A8%E5%88%97%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF -->

A page stores rows for one column, and the number of pages can differ by column. Page metadata holds `buffer_offsets`, `buffer_sizes`, the row count `length`, `encoding`, and `priority`, the first row index. A top-level row does not span pages. There are no Parquet-style row groups. Read work can be divided among readers at logical row boundaries; slicing the file bytes does not create separate Lance files. The recommended page size is 8 MB, chosen to make a dedicated I/O operation worthwhile on cloud storage.

## 4. Encodings <!-- ddd-anchor:4-%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0 -->

The container is encoding-agnostic. Each page's encoding is recorded in a self-describing protobuf message. Readers can report an unsupported encoding rather than silently misreading the data. Encodings can vary by column and by page. Default structural encodings include mini-block for small values, full-zip for values larger than roughly 256 bytes, and constant for a single repeated value. Compression options include bit packing, FSST, dictionaries, RLE, zstd, and lz4. See “Page structure and random access” for more detail.

## 5. Global and external buffers <!-- ddd-anchor:5-%E3%82%B0%E3%83%AD%E3%83%BC%E3%83%90%E3%83%AB%E3%83%90%E3%83%83%E3%83%95%E3%82%A1%E3%81%A8%E5%A4%96%E9%83%A8%E3%83%90%E3%83%83%E3%83%95%E3%82%A1 -->

Global buffers can hold a schema, file indexes, column statistics, and other auxiliary data. The File Format specification does not define a statistics encoding, which was not verified here. Large values that would fit only a few rows per page can be stored out of line, with their locations recorded in the page. This file-layer mechanism is distinct from the descriptors in the table-layer [Blob v2 specification](https://lance.org/format/table/blob/). Blob v2 defines Inline, Packed, Dedicated, and External, as well as Managed, which requires capability flags.

## 6. Reading, writing, and storage <!-- ddd-anchor:6-%E8%AA%AD%E3%81%BF%E6%9B%B8%E3%81%8D%E3%81%A8%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

The writer writes data pages, column metadata, offset tables, and the footer, in that order. In the initialization strategy described by the specification, the reader starts at the end of the file (4 KiB locally, or a larger range in cloud storage) and fetches the rest of the metadata if it does not fit. This strategy expects one or two reads, or one if the metadata size is known in advance; it does not guarantee the number of actual I/O operations. Readers can fetch only the columns they need, and adding columns can increase reads. On object storage, a file is one object, and range reads fetch the relevant part of a page.

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Write and read a file. The engine writes the pages, then the column metadata and footer. The reader follows the offset tables from the footer, uses column metadata to select pages, and reads the relevant ranges. For large values, it reads the external buffer.

## 8. Implementation example: EMR on EC2 and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-emr-on-ec2-%E3%81%A8-s3 -->

This representative configuration runs Spark on YARN on EMR on EC2 and uses the Lance Spark connector to read and write Lance files in S3. Lance documentation confirms the connector exists, but its operation on EMR and supported versions were not verified. This is not a documented production deployment.

| Function | Component |
| --- | --- |
| Write engine | Spark executors and the Lance library |
| Read engine | Spark executors and the Lance library |
| Location cache | Search cache in executor memory |
| File storage location | Amazon S3 object |

## 9. Unverified details <!-- ddd-anchor:9-%E6%9C%AA%E7%A2%BA%E8%AA%8D%E3%81%AE%E4%BA%8B%E9%A0%85 -->

The format for column statistics and data skipping and compatibility across specific implementation and version combinations were not verified. Performance figures such as “over 50% less storage” and “up to 68× faster blob reads” are project-reported and were not independently verified.
