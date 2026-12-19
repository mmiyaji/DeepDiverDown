# Apicurio Registry: Compatibility rules and versioning <!-- ddd-anchor:apicurio-registry%E4%BA%92%E6%8F%9B%E6%80%A7%E3%83%AB%E3%83%BC%E3%83%AB%E3%81%A8%E3%83%90%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3%E7%AE%A1%E7%90%86 -->

Based on the official Apicurio Registry 3.4 documentation, this page explains schema versions and how compatibility rules accept or reject a new registration. It builds on the registry architecture and how a serializer attaches IDs.

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

- Scope: rule checks when an artifact gains a new version, and the states a version can have.
- The example evolves a fictional Avro `Order` from v1 to v3. It is not a measurement from a live deployment.

## 2. Versions and states <!-- ddd-anchor:2-%E3%83%90%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3%E3%81%A8%E7%8A%B6%E6%85%8B -->

- A version is an immutable snapshot of artifact content, with a `version` string and globalId. Identical content shares a contentId.
- There are three states and transitions among them are allowed. `ENABLED` works normally. `DEPRECATED` remains usable but retrieval adds a warning header recommending migration. With `DISABLED`, metadata remains visible but the content cannot be retrieved.
- A branch is an ordered sequence of versions. The default is `latest`.

## 3. Rule types and enforcement <!-- ddd-anchor:3-%E3%83%AB%E3%83%BC%E3%83%AB%E3%81%AE%E7%A8%AE%E9%A1%9E%E3%81%A8%E9%81%A9%E7%94%A8 -->

- Rule types are `VALIDITY` (`FULL`, `SYNTAX_ONLY`, `NONE`), `COMPATIBILITY` (see below), `INTEGRITY` (`FULL`, `NO_DUPLICATES`, `NO_CIRCULAR_REFERENCES`, `REFS_EXIST`, `ALL_REFS_MAPPED`, `NONE`), and `GOVERNANCE` (`FULL`, `BASIC`, `NONE`).
- Rules can be set globally, per group, or per artifact, with artifact overriding group overriding global. Each rule type is evaluated separately; overriding compatibility does not alter the others. Set `NONE` at a more specific scope to stop inheritance.
- Default global rules can be set using settings such as `apicurio.rules.global.compatibility`. They have the lowest priority.
- Rules apply to adding an initial or later version (including `ifExists=CREATE_VERSION`), publishing drafts, and `dryRun=true` checks. They do not apply when creating or editing drafts or importing data. Changing a rule does not revalidate registered versions.
- Violations return HTTP 400 and `ruleViolation`. `apicurio.rest.legacy-error-codes.enabled=true` returns 409.
- Support varies by artifact type. Avro, Protobuf, JSON Schema, OpenAPI, and XSD support validity, compatibility, and integrity. AsyncAPI, OpenRPC, Thrift, WSDL, GraphQL, Kafka Connect, and XML do not support compatibility checks.

## 4. Compatibility modes <!-- ddd-anchor:4-%E4%BA%92%E6%8F%9B%E6%80%A7%E3%83%A2%E3%83%BC%E3%83%89 -->

| Mode | Versions compared | Guarantee |
| --- | --- | --- |
| `NONE` | None | No check. |
| `BACKWARD` | Previous version | A new reader can read data written with the previous version. |
| `BACKWARD_TRANSITIVE` | All versions | A new reader can read data written with every earlier version. |
| `FORWARD` | Previous version | A reader of the previous version can read data written with the new version. |
| `FORWARD_TRANSITIVE` | All versions | Readers of every earlier version can read data written with the new version. |
| `FULL` | Previous version | Both directions must hold against the previous version. |
| `FULL_TRANSITIVE` | All versions | Both directions must hold against all earlier versions. This is the strictest mode. |

The comparison excludes `DISABLED` versions and includes `DEPRECATED` versions. Marking an older version `DISABLED` excludes it from checks, but can affect consumers that still need to fetch its content from the registry.

## 5. Avro example: Data from two versions back still exists <!-- ddd-anchor:5-avro-%E3%81%AE%E4%BE%8B%E4%BA%8C%E4%B8%96%E4%BB%A3%E5%89%8D%E3%81%8C%E6%AE%8B%E3%82%8B%E5%A0%B4%E5%90%88 -->

| Version | Fields |
| --- | --- |
| v1 | `id: long` |
| v2 | `id: long` and `currency: string` (default `"JPY"`) |
| v3 | `id: long` and `currency: string` (no default) |

The three schemas use the same record name. The v2 addition is compatible with v1 in both directions. v3 removes the default, but v2 data contains `currency`, so a v3 reader can read it. `BACKWARD` compares only with v2 and passes. `BACKWARD_TRANSITIVE` also compares with v1. v1 data lacks `currency`, and v3 has no default, so the check rejects it. Align the comparison window with the data retained in Kafka.

## 6. How checks vary by type <!-- ddd-anchor:6-%E5%9E%8B%E3%81%94%E3%81%A8%E3%81%AE%E6%A4%9C%E6%9F%BB%E3%81%AE%E9%81%95%E3%81%84 -->

- **Avro**: Checks use the Apache Avro library.
- **JSON Schema**: Apitomy Data Models checks drafts 4, 6, 7, 2019-09, and 2020-12. Unknown `$schema` values and unresolved references return HTTP 422 rather than a compatibility result. The checker is conservative and can reject compatible changes. The checker changed in 3.4; `apicurio.compat.json-schema.use-apitomy` is deprecated and must be removed before 4.0.
- **Protobuf**: Checks use the wire format and numeric field tags. Renaming a field is treated as incompatible because it breaks JSON or generated code. When deleting a field, mark both its tag and name as `reserved`.

## 7. Operational use <!-- ddd-anchor:7-%E9%81%8B%E7%94%A8%E3%81%A7%E3%81%AE%E4%BD%BF%E3%81%84%E6%96%B9 -->

- The Confluent-compatible compatibility-check endpoint falls back to `BACKWARD` if no COMPATIBILITY rule applies. This fallback is for the check endpoint only; it is not a default rule for schema registration.
- In CI, use `dryRun=true` to check the rule result without saving. The official documentation does not prescribe a specific CI workflow; it was not verified here.
- Version deletion is allowed only when `apicurio.rest.deletion.artifact-version.enabled` (default `false`) is enabled.

## 8. Implementation example: On-premises Kubernetes, PostgreSQL, and CI <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B%E3%82%AA%E3%83%B3%E3%83%97%E3%83%AC%E3%83%9F%E3%82%B9-kubernetespostgresqlci -->

An example with the registry on Kubernetes in a customer data center using PostgreSQL storage. A CI job registers schemas through the REST API or Maven plugin. Compatibility is set per artifact or group.

| Function | Component |
| --- | --- |
| Registrar | CI job (REST or Maven plugin) |
| Create-version API | Registry application pod |
| Rule and compatibility checks | Registry application pod (the registry holds the rules) |
| Store versions and content IDs | PostgreSQL |
| Additional implementation components | Ingress and `ApicurioRegistry3` resource |

Connect to PostgreSQL using `spec.app.storage.type: postgresql` and `sql.dataSource`. The official documentation does not specify where CI runs, how the job authenticates (such as OIDC), or replica counts. This representative configuration combines official documentation and was not tested in operation.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Schema compatibility modes](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-compatibility-modes.html)
- [Content rules](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-intro-to-registry-rules.html)
- [Content rule reference](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-rule-reference.html)
- [Concepts and glossary](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-concepts-glossary.html)
- [Confluent Schema Registry compatibility](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-confluent-schema-registry-compatibility.html)
- [Deploying using the Operator](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-deploying-registry-operator.html)
- [Configuration reference](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-config-reference.html)
- [Maven plug-in](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-managing-registry-artifacts-maven.html)
