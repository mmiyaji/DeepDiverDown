# Apache Gravitino federated metadata catalog <!-- ddd-anchor:apache-gravitino-%E3%81%AE%E3%83%95%E3%82%A7%E3%83%87%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

The original November 2026 review used the GitHub main documentation labeled 2.0.0-SNAPSHOT. Iceberg REST capabilities and deployment modes here were checked against the released 2.0.0 documentation. The illustrated deployment itself was not run.

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Gravitino federates catalogs across sources, types, and regions behind a common metadata entry point without moving the underlying data. External data storage is separate from Gravitino's own state for catalog definitions, permissions, and related metadata.

[Apache Gravitino documentation](https://raw.githubusercontent.com/apache/gravitino/main/docs/index.md)

## 2. Metalakes and the server API <!-- ddd-anchor:2-%E3%83%A1%E3%82%BF%E3%83%AC%E3%82%A4%E3%82%AF%E3%81%A8%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC-api -->

A metalake is the top-level metadata-management unit and contains catalogs. Administrators and connectors use the Gravitino server API. This reference does not verify metalake internals.

## 3. Federated catalogs <!-- ddd-anchor:3-%E6%9D%9F%E3%81%AD%E3%82%8B%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

| Type | Scope |
| --- | --- |
| Relational | Hive, Iceberg, MySQL, PostgreSQL, Paimon, Hudi, Doris, Hologres, StarRocks, and Lakehouse generic. OceanBase and ClickHouse are not bundled in the standard distribution; see catalogs-contrib. |
| Messaging | Kafka |
| Filesets | Collections of files in storage |
| Model | Model catalog (not shown) |

## 4. Access control <!-- ddd-anchor:4-%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9%E5%88%B6%E5%BE%A1 -->

Authorization uses users, groups, roles, privileges, securable objects, and owners. Grant privileges through roles; the default is deny and DENY takes precedence over ALLOW. Enable authorization with `gravitino.authorization.enable` (default false); administrators in `serviceAdmins` create metalakes. JcasbinAuthorizer is the default; deployments can delegate decisions to a system such as Apache Ranger. Authentication options include simple (for evaluation), basic, OAuth, and Kerberos. There is no column-level control, and changes can take up to a polling interval to propagate between nodes (three seconds by default).

[Access control](https://raw.githubusercontent.com/apache/gravitino/main/docs/security/access-control.md)

## 5. Engine connections <!-- ddd-anchor:5-%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%8B%E3%82%89%E3%81%AE%E6%8E%A5%E7%B6%9A -->

Check catalog coverage and capabilities for the chosen versions of the Trino, Spark, Flink, and Daft connectors. In released Gravitino 2.0.0, the Iceberg REST catalog service can run standalone or embedded in the Gravitino server. The default backend is in memory; explicitly select a backend such as Hive, JDBC, or REST for production. Gravitino authorization at the REST service requires embedded deployment. For a remote REST catalog, confirm where authorization is enforced. Storage credential vending depends on the supported provider, backend, and configuration.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

“Use multiple catalogs through one metalake” follows the connector path. “Connect through Iceberg REST” follows the REST path. The data are illustrative.

## 7. Implementation example: self-managed environment <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E7%92%B0%E5%A2%83 -->

Run Gravitino on company-managed servers with Java 17 and federate existing Hive Metastore, relational databases, Kafka, and HDFS.

| Function | Component |
| --- | --- |
| Administrator | Operator using the REST API or CLI |
| Query engine | Trino / Spark / Flink |
| Server API, metalake, access control, and catalogs | Gravitino server |
| Iceberg REST | Iceberg REST service (standalone or embedded) |
| External metadata and data | Hive Metastore, relational databases, Kafka, HDFS, and others |

This illustrative architecture combines several official sources and has not been tested. Where the metadata itself is stored, lineage, and the high-availability design remain unverified.
