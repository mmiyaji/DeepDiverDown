# Apicurio Registry basic architecture <!-- ddd-anchor:apicurio-registry-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

This page uses the official Apicurio Registry 3.4 documentation to describe components, the information model, storage, and deployment. See “Apicurio Registry: Passing schema IDs with SerDes” for ID handling and “Apicurio Registry: Compatibility rules and versioning” for compatibility and versions.

## 1. Where Apicurio Registry fits <!-- ddd-anchor:1-apicurio-registry-%E3%81%AE%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91 -->

Apicurio Registry is a shared store for event schemas and API definitions. Clients can retrieve updated schemas at runtime without redeploying for each update. It supports formats such as Avro, Protobuf, JSON Schema, OpenAPI, and AsyncAPI. The backend is a Java application running on Quarkus.

The registry does not store message bodies or process streams. Kafka records carry a reference ID rather than a full schema; the actual schema is retrieved from the registry.

## 2. Access through APIs, the web console, and clients <!-- ddd-anchor:2-%E5%85%A5%E5%8F%A3apiweb-%E3%82%B3%E3%83%B3%E3%82%BD%E3%83%BC%E3%83%AB%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88 -->

- **Core Registry API v3**: The REST API at `/apis/registry/v3` handles groups, artifacts, versions, rules, search, and administration (`/admin/export` and `/admin/import`). View its API documentation at `/apis`.
- **Web console**: Browse, search, and add schemas and configure rules. It is separate from the backend and distributed as a separate container image.
- **Other clients**: The CLI, Maven plugin, and SDKs in multiple languages.
- **Confluent-compatible API**: In a Confluent client, use `/apis/ccompat/v7` (`/apis/ccompat/v8` is also supported) as `schema.registry.url`. With no group specified, a subject maps to an artifact ID in the default group. Group selection and group-qualified subject names follow compatibility API settings. Schema IDs on this API default to contentId; `apicurio.ccompat.legacy-id-mode.enabled=true` instead uses globalId. Schema Linking, Data Contract, and KEK/DEK are unsupported by this compatibility API.
- **Kafka client SerDes**: Java serializers and deserializers call the registry API from producers and consumers. Avro and JSON Schema converters for Kafka Connect are also available.

## 3. Information model: Groups, artifacts, and versions <!-- ddd-anchor:3-%E6%83%85%E5%A0%B1%E3%83%A2%E3%83%87%E3%83%AB%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97%E3%82%A2%E3%83%BC%E3%83%86%E3%82%A3%E3%83%95%E3%82%A1%E3%82%AF%E3%83%88%E3%83%90%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3 -->

| Term | Details |
| --- | --- |
| Group | A namespace that groups artifacts. If none is specified, it is `default`. |
| Artifact | A schema or API definition identified by `groupId` and `artifactId`. It has a `artifactType`, such as AVRO. |
| Version | An immutable snapshot of artifact content. Its state is `ENABLED`, `DEPRECATED`, or `DISABLED`. |
| Content | The schema itself. Versions with identical content share the same `contentId` (deduplication). |
| globalId | An automatically assigned, registry-wide unique ID for each version. |
| Branch | An ordered sequence of versions. The default is `latest`. |
| Reference | A link from one artifact to another, such as JSON Schema's `$ref` or Protobuf's `import`. |

A version's content does not change. Add a new version to represent a change. See “Passing schema IDs with SerDes” for when to use `contentId` and `globalId`.

## 4. Rules <!-- ddd-anchor:4-%E3%83%AB%E3%83%BC%E3%83%AB -->

Rules are checks that must pass before a new version is accepted: `VALIDITY` (syntax and semantics), `COMPATIBILITY` (compatibility with earlier versions), `INTEGRITY` (reference integrity), and `GOVERNANCE` (data contract metadata).

- Rules can be configured globally, per group, or per artifact. Artifact rules take precedence over group rules, which take precedence over global rules, evaluated separately per rule type. To stop inheriting a rule, set that same rule to `NONE` at a more specific scope.
- Default global rules can be set with `apicurio.rules.global.<rule-name>` (`compatibility`, `validity`, `integrity`, and `governance`).
- Rules apply when adding versions, publishing drafts, or running `dryRun=true` checks. Violations return HTTP 400 and `ruleViolation`. Previously registered versions are not revalidated when rules change.

See “Compatibility rules and versioning” for compatibility details.

## 5. Storage <!-- ddd-anchor:5-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

Select a storage backend in configuration (`apicurio.storage.kind`). The official documentation lists the following choices.

| Option | Role |
| --- | --- |
| Embedded H2 | Default. In memory and lost on restart. For development and testing. |
| PostgreSQL | Recommended for production and easier to manage for operations such as backup and restore. `APICURIO_STORAGE_KIND=sql`, `APICURIO_STORAGE_SQL_KIND=postgresql`. |
| Kafka（KafkaSQL） | For teams without database operating experience or environments that require storing data in Kafka. `APICURIO_STORAGE_KIND=kafkasql`. |
| GitOps | Read-only. Loads data from a Git repository; changes are made by Git commits. |
| KubernetesOps | Experimental and read-only. Set `kubernetesops` in the operator's custom resource. |

In the operator custom resource, set `spec.app.storage.type` to `postgresql`, `mysql`, `kafkasql`, or `kubernetesops`; omission selects H2. KafkaSQL uses Kafka as the primary data store and writes changes to the `kafkasql-journal` topic. Each replica rebuilds embedded H2 from the journal. See “Passing schema IDs with SerDes” for the implementation example.

## 6. Deployment and scaling <!-- ddd-anchor:6-%E5%8B%95%E3%81%8F%E5%A0%B4%E6%89%80%E3%81%A8%E5%8F%B0%E6%95%B0 -->

- The backend (`app`) and UI (`ui`) run in separate pods and can scale horizontally without local state. Specify `app.replicas` and `ui.replicas` in the operator's custom resource.
- Multiple replicas with SQL storage require replication and failover on the database side. Do not use embedded H2 with multiple replicas.
- With KafkaSQL, make the Kafka cluster highly available (for example, three brokers, replication factor three, and `min.insync.replicas: 2`).
- The Docker image is `apicurio/apicurio-registry`. The HTTP port is 8080. Health endpoints `/health/ready` and `/health/live`, and `/metrics`, are on the management port 9000.
- On Kubernetes, Apicurio Registry Operator takes `ApicurioRegistry3` (`registry.apicur.io/v1`) and creates Ingress, NetworkPolicy, PodDisruptionBudget (`maxUnavailable: 1` by default), and related resources. Ingress is HTTP only; the customer provides TLS.
- Authentication uses OpenID Connect; Keycloak is an example.

## 7. Implementation example: On-premises Kubernetes, Operator, and PostgreSQL <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E3%82%AA%E3%83%B3%E3%83%97%E3%83%AC%E3%83%9F%E3%82%B9-kubernetesoperatorpostgresql -->

Install Apicurio Registry Operator in Kubernetes in the customer's data center and use `ApicurioRegistry3` to deploy the registry's `app` and `ui`. Storage is customer-provided PostgreSQL (`spec.app.storage.type: postgresql`); a Kubernetes Secret provides the database password.

| Function | Component |
| --- | --- |
| Registrar | Connect from outside the cluster with the web console, CLI, REST API, or Maven plugin. |
| Kafka client | Application outside the cluster |
| REST API, compatibility API, rules, and information model | Registry application pod (Deployment) |
| Web console | Registry UI pod (Deployment) |
| Storage | PostgreSQL（`sql.dataSource.url`） |
| Additional implementation components | Operator, `ApicurioRegistry3` resource, database-password Secret, and Ingress |

Ingress is created from `spec.app.ingress.host` and `spec.ui.ingress.host`. The official PostgreSQL example only uses `postgresql.my-project.svc`; it does not prescribe whether PostgreSQL runs inside or outside the cluster. This diagram uses a customer-managed database outside the cluster. The setup combines official documentation and was not tested in a working environment.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Introduction to Apicurio Registry](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-intro-to-the-registry.html)
- [Apicurio Registry concepts and glossary](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-concepts-glossary.html)
- [Managing artifacts using the REST API](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-managing-registry-artifacts-api.html)
- [Apicurio Registry content rules](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-intro-to-registry-rules.html)
- [Confluent Schema Registry compatibility](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-confluent-schema-registry-compatibility.html)
- [Installing Apicurio Registry storage on OpenShift](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-installing-registry-storage-openshift.html)
- [Installing using Docker](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-installing-registry-docker.html)
- [Deploying using the Operator](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-deploying-registry-operator.html)
- [Deploying for high availability](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-registry-high-availability.html)
- [Configuration reference](https://www.apicur.io/registry/docs/apicurio-registry/3.4.x/getting-started/assembly-config-reference.html)
