# Inside an Avro file: headers, blocks, and sync markers <!-- ddd-anchor:avro-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E5%86%85%E9%83%A8%E3%83%98%E3%83%83%E3%83%80%E3%83%BC%E3%83%96%E3%83%AD%E3%83%83%E3%82%AF%E5%90%8C%E6%9C%9F%E3%83%9E%E3%83%BC%E3%82%AB%E3%83%BC -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

This walkthrough drills down into a single Avro Object Container File, a [physical file format](reference-file-formats.md), to show how the row-oriented format is split and read in parallel. Sizes and counts are illustrative. Source: [Avro Specification — Object Container Files](https://avro.apache.org/docs/current/specification/#object-container-files)

## 2. File layout on disk <!-- ddd-anchor:2-%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%AE%E3%83%90%E3%82%A4%E3%83%88%E9%85%8D%E7%BD%AE -->

| File order | Contents |
| --- | --- |
| Header | Magic bytes |
| `"Obj"` + `0x01` (4 bytes) | File metadata (`map`) |
| `avro.schema` (JSON schema) and `avro.codec` (e.g., `null`, `deflate`, `snappy`, or `zstandard`) | Sync marker (in the header) |
| 16 random bytes, generated separately for each file. | Data block 1 |
| In order: object count (`long`), byte count (`long`), serialized records (compression is per block), and a sync marker. | Data block 2 and later |
| The structure of data block 1 repeats. |

Unlike Parquet or ORC, Avro **stores its schema in the header at the beginning of the file and has no footer**. Writers only need to write sequentially and append blocks. This makes Avro suitable for use cases that continually append rows, such as streaming ingestion and message storage.

## 3. Sync markers and split reads <!-- ddd-anchor:3-%E5%90%8C%E6%9C%9F%E3%83%9E%E3%83%BC%E3%82%AB%E3%83%BC%E3%81%A8%E5%88%86%E5%89%B2%E8%AA%AD%E3%81%BF -->

Each block ends with the same 16-byte **sync marker** as the header. For parallel reads, each task receives a byte range whose boundaries can fall anywhere in the file. The task:

1. First reads the header to obtain the schema, codec, and sync marker
2. Scans for the sync marker from the beginning of its assigned range and starts reading at the block boundary immediately after it
3. Stops after reading through the first sync marker past the end of its assigned range

As a result, even when a block spans a range boundary, it is neither read twice nor missed. Compression is applied per block, so decompression can begin partway through a compressed file.

## 4. Schema resolution <!-- ddd-anchor:4-%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E8%A7%A3%E6%B1%BA -->

Records are packed binary data without embedded type information, so reading them requires the writer's schema from the header. When the reader uses a different schema, schema resolution matches fields by name and applies type promotions such as int to long as specified. A field found only in the reader's schema uses its declared default. If there is no default, schema resolution fails. Source: [Avro Schema Resolution](https://avro.apache.org/docs/current/specification/#schema-resolution)

## 5. How Avro differs from columnar formats <!-- ddd-anchor:5-%E5%88%97%E6%8C%87%E5%90%91%E3%81%A8%E3%81%AE%E9%81%95%E3%81%84 -->

Fields absent from the reader's schema can be skipped without materializing their values. Avro is still row-oriented: readers retrieve the values they need from row data blocks. The layout does not support independent column reads, and it provides no column statistics for pruning data blocks. A common pattern is to convert data to Parquet or ORC for analytical storage while using Avro for ingestion, messaging, and metadata such as Iceberg manifest files.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `avro-scan`: A full read that starts at the header and processes each block in order.
- `avro-split`: A split read in which the task responsible for a range within the file uses the sync marker to align to a block boundary.

## 7. Implementation example: Avro split reads in Hadoop MapReduce <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bhadoop-mapreduce-%E3%81%AE-avro-%E5%88%86%E5%89%B2%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->

Two map tasks use AvroKeyInputFormat to read different splits of an Avro Object Container File on HDFS. If a split starts in the middle of a block, the reader aligns to a sync marker before reading.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Task for the first half of the input | Avro record reading by map task A | Reads the first split and stops at the boundary of the blocks assigned to it. |
| Task for the second half of the input | Avro record reading by map task B | Receives the second split and aligns to the next sync position. |
| Header (schema), data blocks, and sync markers | Avro Object Container File on HDFS | The two tasks read the header, data blocks, and sync markers of the same file. |

The following components are added in this implementation.

- Job configuration for AvroKeyInputFormat. Registers the input path and format with the Hadoop job and prepares input splits for the map tasks.

Official documentation

- [Avro Specification - Object Container Files](https://avro.apache.org/docs/current/specification/#object-container-files)
- [Avro Schema Resolution](https://avro.apache.org/docs/current/specification/#schema-resolution)
- [AvroKeyInputFormat](https://avro.apache.org/docs/1.12.0/api/java/org/apache/avro/mapreduce/AvroKeyInputFormat.html)
- [Avro DataFileReader](https://avro.apache.org/docs/1.12.0/api/java/org/apache/avro/file/DataFileReader.html)

## 8. Implementation example: AWS (EMR on EC2 and HDFS) <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsemr-on-ec2hdfs -->

Create a Hadoop cluster in Amazon EMR on EC2 and stage the Avro Object Container File from S3 into the cluster's HDFS. For the EMR custom JAR step, specify a job built for the Hadoop release in use and include `AvroKeyInputFormat` and the corresponding Avro dependencies in the job.

| Function | Component |
|---|---|
| Cluster and step management | Amazon EMR |
| Map task scheduling and execution | Hadoop YARN on EC2 |
| Storage and distribution of the source input and job | Avro file and job JAR in Amazon S3 |
| File to split | The same Avro Object Container File on HDFS |
| Split boundary alignment and decoding | Avro RecordReader inside the map task |

Each map task processes its assigned split. The second task aligns its boundary using an Avro sync marker. The two tasks are illustrative; the actual number of splits depends on the file and the input configuration. HDFS is used as the cluster's working storage; the original file remains in S3.

- [EMR cluster nodes and steps](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)
- [EMR custom JAR steps](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-launch-custom-jar-cli.html)
- [Apache Avro AvroKeyInputFormat](https://avro.apache.org/docs/1.12.0/api/java/org/apache/avro/mapreduce/AvroKeyInputFormat.html)

In the self-managed example, the operator runs YARN and HDFS on a set of Linux Hadoop nodes and submits the job. The example stores map output at a separate HDFS path. In the AWS example, AWS operates the EMR, EC2, and S3 infrastructure, while the user manages the cluster, job, HDFS working data, and permissions. Staging from S3 is assumed to be handled separately. The exact copy procedure, network configuration, and a real deployment with the selected dependency versions have not been verified. Both are representative examples assembled from official documentation.

- [Hadoop MapReduce Tutorial](https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html)
