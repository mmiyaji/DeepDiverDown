# Kafka: Partitions, Log Segments, and Offsets <!-- ddd-anchor:kafka%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E3%83%AD%E3%82%B0%E3%82%BB%E3%82%B0%E3%83%A1%E3%83%B3%E3%83%88offset -->

Based on the official Apache Kafka 4.4 documentation, this traces how a single partition's log is laid out on disk, read by offset, and deleted. Prerequisite: "Apache Kafka Basic Architecture".

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- The scope is the log held by the leader of a single partition. Replication is covered in the next diagram, and Consumer Group assignment in the third diagram.
- The numbers in the diagram (file sizes, offsets) are for illustration only.

## 2. A Partition Is an Append-Only Log <!-- ddd-anchor:2-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AF%E8%BF%BD%E8%A8%98%E5%B0%82%E7%94%A8%E3%81%AE%E3%83%AD%E3%82%B0 -->

- A partition is an ordered, append-only log. Record offsets increase within the partition, but readable records may have gaps between their offsets, for example because of log compaction or transactions.
- For each partition, the consumer's current position is the offset it will read next. This is distinct from its saved committed offset. The consumer can rewind its current position to reread records that are still retained.

## 3. Segment Files <!-- ddd-anchor:3-%E3%82%BB%E3%82%B0%E3%83%A1%E3%83%B3%E3%83%88%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB -->

- The log is split into multiple segments, and each file is named after the first offset of that segment (20 digits). The first one is `00000000000000000000.log`.
- Only the last segment is active and receives appends. When it reaches the limit set by `segment.bytes` or `segment.ms`, it closes and a new segment is created. Normal appends do not target closed segments, but log compaction can replace them.
- In addition to the `.log` file holding the records, each segment has an offset index (`.index`) and a time index (`.timeindex`).

## 4. Appends and the End Position <!-- ddd-anchor:4-%E8%BF%BD%E8%A8%98%E3%81%A8%E6%9C%AB%E5%B0%BE%E3%81%AE%E4%BD%8D%E7%BD%AE -->

- Producer batches are appended to the end of the leader's active segment (LEO: Log End Offset).
- Followers fetch the records. A record is committed for replication once all in-sync replicas have received it. The diagram assumes `read_uncommitted`, with the high watermark as the exclusive read boundary. With `read_committed`, the last stable offset is the boundary and can be below the high watermark while a transaction is open.

## 5. Reading from an Offset <!-- ddd-anchor:5-offset-%E3%81%8B%E3%82%89%E8%AA%AD%E3%82%80 -->

- A read is specified by a 64-bit logical offset and a maximum size.
- The Broker finds the segment containing the offset by binary search over an in-memory list of ranges, converts the offset to a position within the file, and reads from there.
- Messages that are cut off partway can be detected using the size prefix.

## 6. Retention and Deletion <!-- ddd-anchor:6-%E4%BF%9D%E6%8C%81%E3%81%A8%E5%89%8A%E9%99%A4 -->

- Deletion is done per segment. Time-based retention (`retention.ms`) is evaluated using the largest record timestamp within the segment. Size-based retention (`retention.bytes`) is disabled by default and deletes segments starting from the oldest to stay within the limit. When both are enabled, a segment is deleted if either one targets it.
- The active segment is not eligible for deletion until it is closed.
- Log compaction (`cleanup.policy=compact`) is another option and retains the latest value per key. The offsets of retained records do not change, and the active segment is not compacted. With `cleanup.policy=delete,compact`, time- or size-based retention can delete old segments while the remaining segments are compacted. The diagram's deletion example assumes the delete policy alone.

## 7. Storing Committed Offsets <!-- ddd-anchor:7-%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88%E6%B8%88%E3%81%BF-offset-%E3%81%AE%E4%BF%9D%E5%AD%98 -->

- Consumer Group progress is stored in the internal Topic `__consumer_offsets`. If the records at that position have already passed their retention period and been deleted, reading cannot resume from that position.
- `auto.offset.reset` (default `latest`) determines the starting position when no offset has been committed or the committed offset is no longer valid.

## 8. Implementation Example: Log Directory on a Self-Managed Linux Broker Host <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-linux-broker-%E3%83%9B%E3%82%B9%E3%83%88%E3%81%AE%E3%83%AD%E3%82%B0%E3%83%87%E3%82%A3%E3%83%AC%E3%82%AF%E3%83%88%E3%83%AA -->

The Broker runs on a single user-managed Linux host, and segments are stored on local disk (`log.dirs`). The locations of the Producer and Consumer are not specified; they are shown as external clients connecting to the Broker. Because there is only one Broker, the internal Topic is created with `offsets.topic.replication.factor=1`.

| Function | Component |
| --- | --- |
| Producer | KafkaProducer |
| Partition leader | Kafka Broker process |
| Active segment / closed segments | Files on local disk under `log.dirs` |
| Retention-based deletion | Log management within the Broker (`retention.ms` / `retention.bytes`) |
| Consumer and progress storage | KafkaConsumer, `__consumer_offsets` on the Broker |

Disk type, capacity, file system, and how multiple directories are used are not specified. The diagram is an example that combines official materials; its behavior in a real environment has not been verified.

- [Kafka Log Implementation](https://kafka.apache.org/44/implementation/log/)
- [Topic Configs](https://kafka.apache.org/44/configuration/topic-configs/)
- [Broker Configs](https://kafka.apache.org/44/configuration/broker-configs/)

## Unverified <!-- ddd-anchor:%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- The file formats of `.index` and `.timeindex` and the index interval are unconfirmed, as they are not described on the Implementation page that was checked.
- The committed replication range follows the Design page; the high-watermark and last-stable-offset read boundaries follow [KafkaConsumer.endOffsets](https://kafka.apache.org/44/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html).
- The default values of `segment.bytes`, `segment.ms`, and `retention.ms` are not stated in this document (check Topic Configs).

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kafka Log Implementation](https://kafka.apache.org/44/implementation/log/)
- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [Topic Configs](https://kafka.apache.org/44/configuration/topic-configs/)
- [Consumer Configs](https://kafka.apache.org/44/configuration/consumer-configs/)
