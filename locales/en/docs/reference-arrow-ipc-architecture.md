# Arrow IPC (Feather V2) basic architecture <!-- ddd-anchor:arrow-ipcfeather-v2%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This page describes the byte layout of a single Apache Arrow IPC file (the same format as Feather V2) and how the writer, reader, and storage interact. It draws on official documentation as of November 2026. The diagram is illustrative and was not run or measured in a real environment. Arrow Flight transports IPC messages over RPC but is outside this diagram's scope.

## 2. File components <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E6%A7%8B%E6%88%90%E8%A6%81%E7%B4%A0 -->

IPC arranges messages in a sequence. Under modern framing, the three message types below have a continuation marker (0xFFFFFFFF), metadata length, a FlatBuffers Message, padding, and a body, in that order. Metadata length includes the Message and its padding but excludes the body. A separate field in the Message records the body length. The complete serialized message is aligned to a multiple of eight bytes.

| Component | Contents |
| --- | --- |
| Schema | Column names and types. No message body. |
| Dictionary batch | The value table for a dictionary-encoded column. It has an ID and a delta flag for sending only additions. |
| Record batch | Buffers for columns with the same number of rows. The buffers are placed in the body. |

The diagram illustrates a writer placing the Schema first, then dictionaries, then record batches. A stream normally defines a dictionary before it is first used, with an exception for all-null dictionary-encoded arrays. The file format does not require dictionary batches to precede record batches physically. The file adds leading `ARROW1` magic and a trailing footer, footer length, and `ARROW1`. The footer copies the Schema and stores the location and size of dictionary and record batches. See [Stream and file format differences](reference-arrow-ipc-stream-file.md).

Compression is applied to individual body buffers, with no compression, LZ4 frame, or Zstandard available. One message uses a single codec, but individual buffers can remain uncompressed. The default byte order is little-endian.

## 3. Writer <!-- ddd-anchor:3-%E6%9B%B8%E3%81%8D%E6%89%8B -->

The illustrated writer emits the Schema, writes any dictionary batches first, and appends record batches. On close, the stream writer emits an end marker (0xFFFFFFFF followed by length zero); the file writer also adds a footer. In PyArrow, `pa.ipc.new_file()` creates a file writer and `pa.ipc.new_stream()` creates a stream writer. They share a writing interface.

## 4. Reader <!-- ddd-anchor:4-%E8%AA%AD%E3%81%BF%E6%89%8B -->

A file reader uses the footer to locate blocks and read just the required record batches. In PyArrow, the `pa.ipc.open_file()` reader provides `num_record_batches` and `get_batch(i)`. Input must be seekable. With zero-copy-capable input such as a memory map, buffers that need no decompression or conversion can reference the input directly. Compressed body buffers require separate space for decompression. The official documentation cautions that memory mapping with the higher-level `read_table()` does not reduce resident memory usage.

The format specification does not describe skipping based on statistics or indexes. The footer stores block locations and sizes.

## 5. Storage <!-- ddd-anchor:5-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

IPC files can be stored as normal files on local disks or in object storage. The recommended extension is `.arrow` for the file format (MIME type `vnd.apache.arrow.file`) and `.arrows` for the stream format. Feather V2 is the IPC file format itself, and PyArrow Feather functions default to LZ4 if available. V1 is a distinct legacy format without compression. PyArrow deprecated reading and writing V1 files in 25.0.0.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

The writer writes the Schema and dictionaries first, appends batches, and writes the end marker and footer when closed. The reader starts at the footer and reads just one batch.

## 7. AWS implementation example: Python on EC2 and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B-awsec2-%E4%B8%8A%E3%81%AE-python-%E3%81%A8-s3 -->

A Python process on EC2 uses PyArrow to write `.arrow` to S3, and a separate process reads it with `open_file`. This representative setup combines documentation about the API and the format; it is not a real or verified deployment. The concrete filesystem integration that passes S3 to `open_file`, and the number of range reads required for the footer, were not verified. IAM role permissions are assumptions of the example.

## 8. Self-managed implementation example: Local disk <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B-%E8%87%AA%E5%89%8D%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E3%83%87%E3%82%A3%E3%82%B9%E3%82%AF -->

On a self-managed server, Python writes a local `.arrow`, then opens it with `pa.memory_map()`. The official documentation shows zero-copy reads of buffers that need no decompression or conversion from memory-mapped input. Performance was not verified.

## 9. Unverified details <!-- ddd-anchor:9-%E6%9C%AA%E7%A2%BA%E8%AA%8D%E3%81%AE%E4%BA%8B%E9%A0%85 -->

- How Flight works.
- A comprehensive list of engines that read and write Feather V2.
- Real deployment speeds, compression ratios, and S3 range-read counts.

Sources: [Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html), [PyArrow IPC](https://arrow.apache.org/docs/python/ipc.html), and [PyArrow Feather](https://arrow.apache.org/docs/python/feather.html)
