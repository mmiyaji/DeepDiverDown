# Arrow IPC: Stream and file format differences <!-- ddd-anchor:arrow-ipc%E3%82%B9%E3%83%88%E3%83%AA%E3%83%BC%E3%83%A0%E5%BD%A2%E5%BC%8F%E3%81%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%BD%A2%E5%BC%8F%E3%81%AE%E9%81%95%E3%81%84 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This page compares the byte layout and reading paths of the two Arrow IPC formats, based on official documentation as of November 2026. It does not cover record-batch internals (buffer layout) or Flight.

## 2. Shared message sequence <!-- ddd-anchor:2-%E5%85%B1%E9%80%9A%E3%81%AE%E3%83%A1%E3%83%83%E3%82%BB%E3%83%BC%E3%82%B8%E5%88%97 -->

A stream starts with Schema, followed by dictionary and record batches. A referenced dictionary is normally defined before it is used; for all-null dictionary-encoded arrays it can appear after the first record batch. Dictionary deltas or replacements affect later batches. Modern message framing is the 0xFFFFFFFF continuation marker, a 32-bit metadata length, a FlatBuffers Message, padding, and the body. Metadata length includes the Message and padding; the Message separately records the body length. The whole message is a multiple of eight bytes. Files use the same framing but follow different dictionary placement rules.

## 3. End of stream <!-- ddd-anchor:3-%E7%B5%82%E7%AB%AF -->

A stream can end with 0xFFFFFFFF followed by length zero, or by closing the connection. Sequential readers stop at either the marker or the end of the connection.

## 4. File-only components <!-- ddd-anchor:4-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E5%BD%A2%E5%BC%8F%E3%81%A0%E3%81%91%E3%81%AE%E8%A6%81%E7%B4%A0 -->

| Location | Component | Role |
| --- | --- | --- |
| Start of file | `ARROW1` and padding | Identifies the file format and aligns to an eight-byte boundary. |
| After the end marker | Footer | A copy of the Schema and the offsets and sizes of all data blocks. |
| At the end | Footer length and `ARROW1` | The first location the reader checks at the end of the file. |

In a file, dictionary batches need not appear before record batches. Dictionary replacement (multiple non-delta dictionaries with the same ID) is not allowed, and deltas are applied in footer order. The footer's FlatBuffers details are in `File.fbs` and were not examined for this reference.

## 5. How readers differ <!-- ddd-anchor:5-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E7%B5%8C%E8%B7%AF%E3%81%AE%E9%81%95%E3%81%84 -->

- Stream: `pa.ipc.open_stream()`. Reads sequentially from the beginning, in fixed batch order, with no random access. The input only needs to be readable.
- File: `pa.ipc.open_file()`. Reads the footer using its length at the end of the file, then seeks to a numbered batch with `get_batch(i)`. The input must be seekable.

Use the file format to read just one later batch. Use the stream format to keep sending data as it is written or when the input has no known end. The recommended extensions are `.arrow` for files and `.arrows` for streams.

## 6. AWS implementation example: Python on EC2 and S3 <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-awsec2-%E4%B8%8A%E3%81%AE-python-%E3%81%A8-s3 -->

Python on EC2 uses the shared PyArrow writing interface to place a file-format `.arrow` and a stream-format `.arrows` in S3. This representative example combines the documented APIs; it is not an actual deployment. S3 range-read counts and speeds were not tested.

## 7. Unverified details <!-- ddd-anchor:7-%E6%9C%AA%E7%A2%BA%E8%AA%8D%E3%81%AE%E4%BA%8B%E9%A0%85 -->

- Details of the footer's FlatBuffers structure.
- S3 range-read counts and speeds.

Sources: [Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html) and [PyArrow IPC](https://arrow.apache.org/docs/python/ipc.html)
