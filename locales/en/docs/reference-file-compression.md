# File compression formats and analytical data I/O <!-- ddd-anchor:%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%9C%A7%E7%B8%AE%E5%BD%A2%E5%BC%8F%E3%81%A8%E5%88%86%E6%9E%90%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E8%AA%AD%E3%81%BF%E6%9B%B8%E3%81%8D -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->
Compare lossless compression and decompression in both columnar analytical files and ordinary compressed files. Compression is not encryption. File formats, archives, and codecs are distinct layers.

## 2. Processing flow <!-- ddd-anchor:2-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->
On write, encode the input values as needed, then compress and store the data. The reader uses the format and metadata to identify the required range and codec, decompresses the data, and then decodes it. Rather than wrapping an entire Parquet file in gzip, Parquet can compress the data blocks of data and dictionary pages in column chunks. Selective reads based on footer metadata and statistics, and page skipping where supported by the implementation and data, are separate features.

## 3. Common approaches and selection <!-- ddd-anchor:3-%E4%B8%BB%E8%A6%81%E6%96%B9%E5%BC%8F%E3%81%A8%E9%81%B8%E3%81%B3%E6%96%B9 -->
| Mode | Characteristics and considerations |
|---|---|
| gzip / DEFLATE | A widely used compressed data format. gzip, raw DEFLATE, and zlib are not interchangeable formats. |
| Zstandard（Zstd） | Compression levels adjust the trade-off between speed, size, and memory. Dictionary compression is also available, but requires decoder support and dictionary management. |
| Snappy | Designed for speed rather than the highest compression ratio. Data and implementation affect results. |
| LZ4 | Designed for fast compression. Parquet's legacy `LZ4` codec is deprecated; the specification recommends the more interoperable `LZ4_RAW`. |
| Brotli | One of the codecs Parquet supports. Check which implementations support it and which compression levels they provide. |
| Uncompressed | Avoids CPU work for compression, but may increase I/O and storage. |

Actual compression ratio, CPU use, memory use, read speed, and cloud transfer volume depend on the data, compression level, page size, selected columns, and implementation. Check read and write support in the target engine and compare using representative data. Compressing an entire file as one gzip stream makes independent reads from arbitrary offsets difficult for ordinary readers. Tar and ZIP group files in archives, while gzip primarily compresses streams. `.tar.gz` combines tar packaging with gzip compression. ZIP handles entries in an archive and is not the same format as gzip.

## 4. Implementation example: PyArrow Parquet and gzip <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bpyarrow-parquet-%E3%81%A8-gzip -->
In the first example, specify `compression='zstd'` in the PyArrow Parquet writer to compress encoded data and dictionary pages in a Parquet file. The reader finds the required metadata and pages and uses the matching codec before decoding the values. PyArrow's API also supports selecting codecs per column. The second example streams a single CSV through gzip compression and decompression. CSV serialization and gzip compression are separate steps.

| Function | Parquet example | gzip example |
|---|---|---|
| Input and encoding | Arrow table and Parquet column encoding | Convert tabular data to CSV text |
| Compression | Zstd compression of Parquet pages | gzip / DEFLATE stream |
| Storage | Parquet file with metadata | `.csv.gz` file |
| Restoration | The Parquet reader decompresses and decodes | Parse CSV after gzip decompression |

[Parquet compression](https://parquet.apache.org/docs/file-format/data-pages/compression/)、[Parquet column chunks](https://parquet.apache.org/docs/file-format/data-pages/columnchunks/)、[PyArrow write_table](https://arrow.apache.org/docs/python/generated/pyarrow.parquet.write_table.html)、[Snappy](https://github.com/google/snappy/blob/main/README.md)、[Zstd manual](https://github.com/facebook/zstd/blob/dev/doc/zstd_manual.html)、[RFC 1952](https://www.rfc-editor.org/rfc/rfc1952)、[GNU gzip](https://www.gnu.org/s/gzip/manual/html_node/Advanced-usage.html)。


### Example runtime environment <!-- ddd-anchor:%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83%E3%81%AE%E4%BE%8B -->

In both examples, set up Python with PyArrow or the gzip module, as appropriate, on a Linux Amazon EC2 instance, and store input and compressed files on an attached EBS volume. EC2 and EBS provide compute and storage; the Python library runs Zstd or gzip processing. Design redundancy and backups separately for the single-instance setup.

| Compute and storage | Component |
| --- | --- |
| Encoding, compression, decompression, and decoding | Python / PyArrow or gzip on EC2 |
| Stored files | EBS volume attached to EC2 |

[Amazon EC2 instances](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/Instances.html)、[Amazon EBS volumes](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volumes.html)。

AWS operates EC2 and EBS infrastructure. The user manages the OS, Python, input and output files, access permissions, and backups. These are illustrative examples based on official documentation; codec versions, compression ratios, and runtime behavior were not tested.
