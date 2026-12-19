# Reading an Iceberg table: From catalog to Parquet page <!-- ddd-anchor:iceberg-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E7%B5%8C%E7%94%B1%E3%81%AE%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%8B%E3%82%89%E3%83%9A%E3%83%BC%E3%82%B8%E3%81%BE%E3%81%A7 -->

## 1. Purpose and assumptions <!-- ddd-anchor:1-%E7%9B%AE%E7%9A%84%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow the path when an engine runs `SELECT ... FROM lake.db.events WHERE ...`, from its request to the **catalog** through reading Parquet pages. The example uses a REST catalog implementing the Iceberg REST Catalog specification. Catalogs such as Hive Metastore, AWS Glue, and JDBC have the same role in resolving a table name to its current metadata.json location. Sources: [Iceberg REST Catalog OpenAPI](https://github.com/apache/iceberg/blob/main/open-api/rest-catalog-open-api.yaml), [Iceberg Specification](https://iceberg.apache.org/spec/)

## 2. The catalog’s role <!-- ddd-anchor:2-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%AE%E5%BD%B9%E5%89%B2 -->

The catalog is the sole authority for the table’s **pointer to the current metadata file**. A commit atomically replaces the pointer from the old value to the new one using optimistic concurrency. Data and manifests are read directly from object storage rather than through the catalog.

Main REST catalog calls:

- `GET /v1/config`: Fetch client configuration, such as defaults, overrides, and available endpoints.
- `GET /v1/{prefix}/namespaces/{ns}/tables/{table}` (loadTable): Returns inline table metadata. It returns `metadata-location` for committed metadata; storage settings and credentials depend on support and configuration.
- Authentication can use a token such as OAuth 2.0. With `X-Iceberg-Access-Delegation: vended-credentials`, the catalog can return **temporary storage credentials** scoped to that table’s location (credential vending), avoiding broad bucket permissions for the engine.

Sources: [Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/), [Iceberg Catalogs](https://iceberg.apache.org/docs/latest/catalogs/)

## 3. The read path <!-- ddd-anchor:3-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A%E3%81%AE%E5%85%A8%E7%B5%8C%E8%B7%AF -->

1. **Resolve the table**: Use the inline metadata in the loadTable response, without a separate request for metadata.json. Temporary credentials are returned only when supported and configured.
2. **Select a snapshot**: Obtain `current-snapshot-id` from metadata.json (or select using `snapshots` and `snapshot-log` for time travel), together with the schema, partition spec, and sort order.
3. **Manifest List**: Read the Avro file referenced by the snapshot’s `manifest-list` and prune manifests using partition summaries.
4. **Manifest**: Read the remaining Avro manifests, prune files using partition values and available column statistics, and match the applicable delete files. Entries list the file’s **full path and size**; split_offsets is optional.
5. **Build and distribute splits**: Create splits from the remaining files and distribute them to workers (see [Iceberg distributed scans](reference-iceberg-distributed-scan.md)).
6. **Read Parquet**: A worker can issue a suffix range GET for the footer, then choose row groups and required columns. A compatible page index can narrow the candidate pages; actual row matches are evaluated during the read. Decompress and decode the selected pages (see [Inside a Parquet file](reference-parquet-internals.md)).
7. **Apply deletes**: Exclude rows by matching row positions for position deletes and deletion vectors, or column values for equality deletes. Deletion vectors were introduced in Iceberg v3. The v2 example uses position delete files.

**No storage LIST is required** to discover the files for the scan; their locations come from Iceberg metadata. This does not rule out LIST for discovery outside the catalog or for maintenance.

## 4. Caching and round trips <!-- ddd-anchor:4-%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5%E3%81%A8%E5%BE%80%E5%BE%A9%E5%9B%9E%E6%95%B0 -->

Round-trip counts depend on the implementation and query. In client-side planning, requests typically cover the catalog, manifest list, manifests, and required data ranges. Inline metadata in the catalog response avoids a separate metadata.json request. Engines can reduce requests or overlap reads by, for example:

- Cache metadata.json and manifests in memory or locally (immutable manifests are safe to cache).
- Read manifests in parallel.
- Cache Parquet footers and combine nearby range GETs.

The REST protocol also defines endpoints for server-side scan planning, which decides what files to read. With a compatible catalog and engine, the catalog can handle steps 3 and 4 of the read path.

## 5. How writes interact with reads <!-- ddd-anchor:5-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E5%81%B4%E3%81%A8%E3%81%AE%E9%96%A2%E4%BF%82 -->

In the REST example, the writer creates data files and any required manifests and sends requirements and updates to the catalog. The server validates the requirements, writes new root metadata, and publishes it atomically. For retryable conflicts, refresh and reapply the changes. If the outcome is unknown, verify it instead of blindly resending. In other catalogs that manage commits on the client, the client may write metadata and conditionally update a pointer. Readers remain on the selected snapshot while the required files are retained.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

- `catalog-to-page`: Follow the complete path from the catalog through metadata.json, manifest list, manifest, and Parquet footer to pages.
- `vended-credentials`: Obtain temporary credentials and read only within their scope.
- `concurrent-commit`: The reader stays on its selected snapshot even when a writer commits during the read.

## 7. Example deployment: Trino, Polaris, and Amazon S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Btrinopolarisamazon-s3 -->

This example enables vended credentials for Trino’s Iceberg REST catalog so that Polaris can return temporary credentials for S3.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Coordinator | Trino Coordinator | Coordinates catalog resolution, metadata reads, and task planning. |
| Worker | Trino Workers | Reads assigned files and applies filters. |
| REST Catalog | Polaris Iceberg REST API | Returns metadata for the requested table. |
| Vended Credentials | Temporary credentials vended by Polaris | Returns short-lived credentials obtained from AWS STS to the client. |
| Added by the implementation | AWS STS | Issue a short-lived IAM role session. |
| metadata.json | metadata.json in S3 | Stores snapshots and the table definition. |
| Manifest List (Avro) | Manifest list in S3 (Avro) | Lists the manifests for the selected snapshot. |
| Manifests (Avro) | Manifest in S3 (Avro) | Stores file locations and statistics. |
| Data Files (Parquet) | Parquet files in S3 | Read the selected data files. |
| Delete Files | Position delete files in S3 | Records row positions to delete in Iceberg v2. |
| Added by the implementation | etc/catalog/iceberg.properties | Configure the REST URI and temporary credential retrieval. |

Enable `iceberg.rest-catalog.vended-credentials-enabled` and allow both coordinator and workers to reach distributed storage. This example reads Iceberg v2 tables with position deletes; check the engine’s format support.

[Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)、[Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)、[Trino REST Catalog metastores](https://trino.io/docs/current/object-storage/metastores.html)、[Polaris Configuring S3 Storage](https://polaris.apache.org/releases/1.9.0/configuration/configuring-polaris-for-production/configuring-aws-s3-cloud-storage-specific/)

## 8. Example deployment: Trino and Polaris on EKS with RDS and S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E3%81%AE-trinopolaris-%E3%81%A8-rdss3 -->

Run Trino coordinator and workers and Polaris as pods on EKS EC2 nodes. Polaris persists catalog state to RDS for PostgreSQL over JDBC. Iceberg table metadata and files are in S3. Trino resolves tables through the REST API and accesses S3 with temporary credentials Polaris obtains through AWS STS.

| Function | Component |
| --- | --- |
| Query planning and reads | Trino coordinator and worker pods on EKS |
| REST catalog | Polaris pod on EKS |
| Catalog state | RDS for PostgreSQL |
| Temporary credentials | Polaris, AWS STS, and IAM role |
| Table files | Amazon S3 |
| Execution platform | EKS and an EC2 managed node group |

Check version compatibility between Polaris and Trino, and configure JDBC initialization and authentication, S3 and STS connectivity and IAM permissions, and REST catalog authentication separately. EKS runs the pods; AWS does not operate Trino or Polaris for you.

[Trino on Kubernetes](https://trino.io/docs/current/installation/kubernetes.html)、[Polaris Helm persistence](https://polaris.apache.org/releases/1.9.0/helm-chart/persistence/)、[Polaris S3](https://polaris.apache.org/releases/1.9.0/configuration/configuring-polaris-for-production/configuring-aws-s3-cloud-storage-specific/)、[EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)。

The self-managed example runs Trino and Polaris on customer-administered Linux hosts and persists Polaris state in self-managed PostgreSQL. In the AWS example, AWS operates the infrastructure for the EKS control plane, EC2, RDS, STS, and S3; the customer manages Kubernetes API access, nodes, Trino and Polaris, the database, IAM, and data. No direct control-plane server access is expected. Both are reference designs drawn from official sources. Trino and Polaris versions, authentication, IAM, networking, and delete formats have not been tested together.

- [Trino deployment](https://trino.io/docs/current/installation/deployment.html)
- [Polaris Helm persistence](https://polaris.apache.org/releases/1.9.0/helm-chart/persistence/)
