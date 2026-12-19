# Apicurio Registry: Passing schema IDs with SerDes <!-- ddd-anchor:apicurio-registry%E3%82%B7%E3%83%AA%E3%82%A2%E3%83%A9%E3%82%A4%E3%82%B6%E3%83%BC%E3%81%A8%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E-id-%E3%81%AE%E5%8F%97%E3%81%91%E6%B8%A1%E3%81%97 -->

Using the official Apicurio Registry 3.4 documentation, this page traces a Kafka Java client from the serializer choosing a schema and attaching its ID to the record, to the deserializer fetching the writer schema by ID. It builds on the registry architecture and the artifact, version, contentId, and globalId concepts.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: serializers and deserializers (SerDes) in Kafka producers and consumers. They support Avro, Protobuf, and JSON Schema.
- The `Order` schema is a fictional example explaining the specification, not a measurement from a real deployment.
- See “Compatibility rules and versioning” for compatibility checks.

## 2. Determine artifact coordinates <!-- ddd-anchor:2-%E3%82%A2%E3%83%BC%E3%83%86%E3%82%A3%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%81%AE%E5%BA%A7%E6%A8%99%E3%82%92%E6%B1%BA%E3%82%81%E3%82%8B -->

The serializer determines `groupId`, `artifactId`, and `version` for each record.

- The class configured by `apicurio.registry.artifact-resolver-strategy` selects the coordinates. The default is `TopicIdStrategy`, which derives the artifact ID from the topic and distinguishes keys and values.
- Other strategies include `SimpleTopicIdStrategy`, `RecordIdStrategy`, `TopicRecordIdStrategy`, and `QualifiedRecordIdStrategy`.
- Setting `apicurio.registry.artifact.group-id`, `artifact-id`, or `version` overrides the strategy result.

## 3. Look up or register a schema <!-- ddd-anchor:3-%E3%82%B9%E3%82%AD%E3%83%BC%E3%83%9E%E3%82%92%E6%8E%A2%E3%81%99%E7%99%BB%E9%8C%B2%E3%81%99%E3%82%8B -->

- When `apicurio.registry.find-latest=true` (default `false`) is enabled, look up the latest version of the artifact at those coordinates.
- If `apicurio.registry.auto-register=true` (default `false`) is enabled, register the schema if absent. When it already exists, `apicurio.registry.auto-register.if-exists` (`FAIL`, `CREATE_VERSION`, or `FIND_OR_CREATE_VERSION`, default `FIND_OR_CREATE_VERSION`) determines what happens. The JSON Schema serializer does not support auto-registration.
- Enabling `apicurio.registry.canonicalize=true` (default `false`) treats semantically equivalent schemas as identical for matching.
- For Avro, `apicurio.registry.avro.validate-writer-schema` (default `true`) fails serialization when the data does not conform to the writer schema. Encoding is selected by `apicurio.registry.avro.encoding` (default `BINARY`; `JSON` is also available).

One production option is to disable auto-registration and have a registrar submit schemas in advance under registry rules. The reviewed official documentation did not recommend one approach over the other.

## 4. ID types and placement <!-- ddd-anchor:4-id-%E3%81%AE%E7%A8%AE%E9%A1%9E%E3%81%A8%E7%BD%AE%E3%81%8D%E5%A0%B4%E6%89%80 -->

| Item | Details |
| --- | --- |
| `apicurio.registry.use-id` | `contentId` (default) or `globalId`. Producers and consumers must agree. |
| contentId | ID of the schema content, shared across versions with the same content. |
| globalId | ID of an individual artifact version. |
| `apicurio.registry.id-handler` | ID encoding. The default is `Default4ByteIdHandler` (four bytes). `Legacy8ByteIdHandler` uses an eight-byte integer. |
| `apicurio.registry.headers.enabled` | Default: `false`. With `true`, put the ID in a message header. |

In the payload example, the magic byte (0x00 in 3.4.1) comes first, followed by the ID and format-specific data. The 3.4.1 deserializer first uses a valid header reference when a header handler is enabled and headers are provided. Without such a reference it checks the payload magic byte, and reads the payload ID if it matches. The first byte alone does not automatically discover a header ID; match the producers’ and consumers’ header settings.

## 5. Deserializer: Fetch the writer schema by ID <!-- ddd-anchor:5-deserializerid-%E3%81%8B%E3%82%89-writer-schema-%E3%82%92%E5%8F%96%E3%82%8A%E5%87%BA%E3%81%99 -->

1. Try the header reference first when a header handler is enabled, then read the payload ID if the payload carries the magic byte.
2. Query the registry using the ID type selected by `use-id`. Cache the result.
3. The 3.4.1 schema-cache retry layer defaults to retrying only HTTP 429, up to `apicurio.registry.retry-count` times (default 3) at `apicurio.registry.retry-backoff-ms` intervals (default 300 ms). `apicurio.registry.retry.transient-errors=true` also allows retries for HTTP 502, 503, and 504 and retriable connection failures. This is separate from the retry policy of the underlying HTTP client.
4. If normal schema resolution fails, a configured `apicurio.registry.fallback.provider` can provide an alternate reference. The default provider still needs configured fallback coordinates (`fallback.group-id`, `artifact-id`, and `version`); it does not automatically choose a fallback artifact.
5. Decode the data. For Avro, `apicurio.registry.avro-datum-provider` (default `DefaultAvroDatumProvider`) handles Generic, Specific, and Reflect; `apicurio.registry.use-specific-avro-reader=true` selects Specific. For Protobuf, if `apicurio.registry.deserializer.value.return-class` is not set, the deserializer returns `DynamicMessage`. Based on configuration, the payload can contain a type reference or message indexes before the Protobuf message. Do not assume raw Protobuf bytes always begin immediately after the schema ID.

## 6. Caching <!-- ddd-anchor:6-%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->

- Lookups by group and artifact coordinates are cached for `apicurio.registry.check-period-ms` (default 30000). With `0`, fetch every time.
- Lookups by ID are cached without expiration.
- If `apicurio.registry.fault-tolerant-refresh=true` (default `false`) is enabled, a cache refresh failure is logged rather than surfaced as an error.

## 7. Writer and reader schemas <!-- ddd-anchor:7-writer-schema-%E3%81%A8-reader-schema -->

The consumer uses the record ID to obtain the writer schema used when the data was written. Avro schema resolution combines it with the consumer's reader schema.

| Version | Fields |
| --- | --- |
| v1 | `id: long` |
| v2 | `id: long` and `currency: string` (default `"JPY"`) |

When a v2 consumer reads data written with v1, `currency` is absent from the writer schema and is supplied from the reader schema's default `"JPY"`. The Apicurio documentation reviewed does not describe a dedicated reader-schema setting or verify whether Specific readers use the generated class's schema.

## 8. Implementation example: On-premises Kubernetes, Kafka, and KafkaSQL <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E3%82%AA%E3%83%B3%E3%83%97%E3%83%AC%E3%83%9F%E3%82%B9-kuberneteskafkakafkasql -->

Producer and consumer pods on Kubernetes, Kafka, and the registry using KafkaSQL run in the customer's data center. Because the registry uses Kafka as storage, schema history also goes in the `kafkasql-journal` topic.

| Function | Component |
| --- | --- |
| Producer, serializer, and producer-side SchemaResolver | Producer pod (Java and SerDes library) |
| Order event topic | Kafka orders topic |
| Deserializer, consumer-side SchemaResolver, and fallback | Consumer pod (Java and SerDes library) |
| Registry API | Registry application pod (`APICURIO_STORAGE_KIND=kafkasql`) |
| Additional implementation components | `kafkasql-journal` topic, embedded H2 in each pod, and registry Service |

KafkaSQL uses Kafka as its primary data store. Each replica replays the journal from the beginning to rebuild embedded H2. Each replica uses an automatically generated UUID consumer group; there is no rebalancing across replicas. The journal must use `cleanup.policy: delete`, `retention.ms: -1`, and `retention.bytes: -1`; otherwise the registry does not start. Set the Kafka endpoint in the operator custom resource using `spec.app.storage.kafkasql.bootstrapServers` or configure the environment variable `APICURIO_KAFKASQL_BOOTSTRAP_SERVERS`.

The official documentation does not prescribe using the same Kafka cluster for event data and the journal. This diagram puts them together. Broker counts, authentication, pod counts, and version combinations are unverified; the design combines official documentation.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Validating Kafka messages using SerDes in Java clients](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-using-kafka-client-serdes.html)
- [Configuring Kafka SerDes in Java clients](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-configuring-kafka-client-serdes.html)
- [Apicurio Registry concepts and glossary](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-concepts-glossary.html)
- [Installing Apicurio Registry storage on OpenShift](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-installing-registry-storage-openshift.html)
- [Deploying for high availability](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-high-availability.html)
- [Installing using Docker](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-installing-registry-docker.html)
