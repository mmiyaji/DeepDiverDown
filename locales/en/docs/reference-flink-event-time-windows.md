# Flink: Event Time, Watermarks, and Windows <!-- ddd-anchor:flink%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E6%99%82%E5%88%BB%E3%81%A8%E3%82%A6%E3%82%A9%E3%83%BC%E3%82%BF%E3%83%BC%E3%83%9E%E3%83%BC%E3%82%AF%E3%82%A6%E3%82%A3%E3%83%B3%E3%83%89%E3%82%A6 -->

Based on the stable Flink documentation, this article explains how event-time windows first fire and how they handle late data. Prerequisite: “Flink: Job Graph, Tasks, and Slots.”

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: time, watermarks, and windows in the DataStream API. SQL window functions are not covered.
- State persistence and recovery are covered in the next diagram.

## 2. Event Time vs. Processing Time <!-- ddd-anchor:2-%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88%E6%99%82%E5%88%BB%E3%81%A8%E5%87%A6%E7%90%86%E6%99%82%E5%88%BB -->

- Processing time is the clock of the machine running the operator. It offers low latency and speed, but results depend on arrival speed and failures.
- Event time is when the event occurred, as recorded in the event itself. Out-of-order events can be aggregated by timestamp, but which elements contribute depends on the watermark strategy and allowed lateness. Event time alone does not guarantee deterministic results.

## 3. Watermark Generation and Progression <!-- ddd-anchor:3-watermark-%E3%81%AE%E7%94%9F%E6%88%90%E3%81%A8%E9%80%B2%E3%81%BF%E6%96%B9 -->

- Watermark(t) is a marker asserting that "event time has advanced to t, and no more events with timestamps at or below t should arrive." It flows along with the data, and each operator that receives it advances its event time.
- Sources normally generate watermarks independently for each parallel subtask. An operator with multiple input channels, such as after union or keyBy, advances to the minimum watermark of its non-idle inputs.
- `WatermarkStrategy` combines timestamp extraction with watermark generation. `forBoundedOutOfOrderness(Duration)` sets the expected bound on out-of-order arrival. `withIdleness(Duration)` marks inputs without events for the configured interval as idle, so those inputs do not hold back the minimum watermark. It does not discard records. When the strategy is provided to a Kafka source, watermarks are generated per partition and combined.
- `withWatermarkAlignment` prevents sources in the same group from advancing too far ahead (FLIP-27 sources only).

## 4. Window Assignment <!-- ddd-anchor:4-%E3%82%A6%E3%82%A3%E3%83%B3%E3%83%89%E3%82%A6%E3%81%AE%E5%89%B2%E3%82%8A%E5%BD%93%E3%81%A6 -->

- Tumbling (fixed-length, non-overlapping), Sliding (length and slide interval), Session (gap between activity), Global (one per key; requires a custom trigger).
- Window functions: ReduceFunction and AggregateFunction aggregate incrementally. ProcessWindowFunction buffers all elements and can access window metadata.
- Window state is keyed and scoped to the window; it is created when the first accepted element arrives. For event-time time windows, state is cleared when the watermark reaches the maximum window timestamp plus the allowed lateness.

## 5. Triggers and Window Finalization <!-- ddd-anchor:5-trigger-%E3%81%A8%E3%82%A6%E3%82%A3%E3%83%B3%E3%83%89%E3%82%A6%E3%81%AE%E7%A2%BA%E5%AE%9A -->

- The default trigger for event-time time windows is `EventTimeTrigger`. The first result is emitted when the watermark reaches the maximum window timestamp (1 ms before the exclusive end). State is retained until allowed lateness expires, so the initial firing does not make the result final. The watermark is forwarded downstream unchanged.
- `trigger()` replaces the default. `TriggerResult` values are CONTINUE, FIRE, PURGE, and FIRE_AND_PURGE.

## 6. Late Data <!-- ddd-anchor:6-%E9%81%85%E5%BB%B6%E3%83%87%E3%83%BC%E3%82%BF -->

- An element can still be accepted after the watermark has passed its own timestamp if its window is still open for late data. Allowed lateness (`allowedLateness`) defaults to zero. Once the watermark reaches the window's maximum timestamp plus allowed lateness, the element can no longer be added to that window.
- Elements accepted after the initial firing and before cleanup are added to the window. With `EventTimeTrigger`, this causes a late firing that emits an updated result.
- Elements that are too late for every assigned window go to a separate stream only if `sideOutputLateData(OutputTag)` is configured. Otherwise they are dropped.

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

Timestamped events flow from the source along with watermarks → window state is updated → the first result is emitted when the watermark reaches the maximum window timestamp → accepted late elements emit updated results, while elements that arrive too late go to a configured side output or are dropped.

## 8. Implementation Example: Amazon Managed Service for Apache Flink and MSK <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bamazon-managed-service-for-apache-flink-%E3%81%A8-msk -->

A Managed Service for Apache Flink job aggregates an MSK orders topic using event-time windows and writes to a separate topic.

| Function | Component |
| --- | --- |
| Source | MSK orders topic |
| WatermarkStrategy, windows, state, triggers, late data | Managed Service for Apache Flink application (single job) |
| Sink | MSK aggregates topic |

`Parallelism` (default 1, max 256) and `ParallelismPerKPU` (default 1, max 8) determine the number of KPUs. Changing `maxParallelism` prevents resuming from a previous snapshot (per official docs). If parallelism exceeds 128, set `maxParallelism` explicitly. Whether the state backend can be selected is unconfirmed. AWS operates the runtime infrastructure; the customer manages code and configuration. Actual behavior has not been tested.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Flink · Timely Stream Processing](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/)
- [Flink · Generating Watermarks](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/event-time/generating_watermarks/)
- [Flink · Windows](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/)
- [Flink · Kafka connector](https://nightlies.apache.org/flink/flink-docs-stable/docs/connectors/datastream/kafka/)
- [Managed Service for Apache Flink · How it works](https://docs.aws.amazon.com/managed-flink/latest/java/how-it-works.html)
- [Managed Service for Apache Flink · Application scaling](https://docs.aws.amazon.com/managed-flink/latest/java/how-scaling.html)
