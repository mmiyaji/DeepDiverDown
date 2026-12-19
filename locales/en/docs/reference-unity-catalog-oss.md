# Unity Catalog OSS: Unified catalog and external engine connectivity <!-- ddd-anchor:unity-catalog-oss-%E3%81%AE%E7%B5%B1%E4%B8%80%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%A8%E5%A4%96%E9%83%A8%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E6%8E%A5%E7%B6%9A -->

## 1. Managed objects and metadata <!-- ddd-anchor:1-%E7%AE%A1%E7%90%86%E5%AF%BE%E8%B1%A1%E3%81%A8%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF -->

Unity Catalog OSS is an open catalog that manages catalogs, schemas, tables, volumes, functions, and models on one server. It is an LF AI & Data project. Metadata is stored in a database; the official documentation explains how to use PostgreSQL. Each server has one metastore.

[Unity Catalog OSS Docs](https://unitycatalog.io/docs/)

## 2. REST API

The official documentation lists the Unity Catalog REST API (catalogs, tables, volumes, and more), Unity Control API (users and tokens), UC Delta API, and Iceberg REST Catalog API. OSS 0.7.0 enabled managed Iceberg table creation and commits by default, and the official demonstration for that version covers reads and writes. The 0.8.0 guide also documents creating, reading, and writing managed Iceberg tables on S3. Verify the operations supported by each client, version, and table type.

[Unity Catalog OSS Docs](https://unitycatalog.io/docs/)

## 3. Connect from engines <!-- ddd-anchor:3-%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%8B%E3%82%89%E3%81%AE%E6%8E%A5%E7%B6%9A -->

Spark uses the `io.unitycatalog.spark.UCSingleCatalog` connector to register a UC catalog as a Spark catalog. Configure the URI and authentication method (a `static` token or `oauth`). The Spark integration page lists Delta as a supported format. Other listed integrations include DuckDB, Python, pandas, Polars, and Java clients.

[Unity Catalog Spark integration](https://unitycatalog.io/docs/integrations/unity-catalog-spark/)

## 4. Authentication and privileges <!-- ddd-anchor:4-%E8%AA%8D%E8%A8%BC%E3%81%A8%E6%A8%A9%E9%99%90 -->

Users are identified by email address and registered via SCIM 2.0. Exchange an external IdP token for a UC token at `/auth/tokens`. Enable authorization with `server.authorization=enable`; when it is disabled, all requests are allowed. Objects have owners, and privileges such as `SELECT`, `MODIFY`, and `READ VOLUME` are granted individually to other principals. The parent `USE CATALOG` and `USE SCHEMA` privileges are also required; privileges other than `OWNER` are inherited by child objects. Groups and service principals are not supported.

[Unity Catalog OSS authentication and authorization](https://unitycatalog.io/docs/server/auth/)

## 5. Temporary credentials <!-- ddd-anchor:5-%E4%B8%80%E6%99%82%E8%AA%8D%E8%A8%BC%E6%83%85%E5%A0%B1 -->

The Spark connector requests short-lived storage credentials from the server for table reads and writes. Renewal (`renewCredential.enabled`) is enabled by default. The catalog does not proxy direct storage access. To govern access, withhold direct storage privileges and require users to use server-issued credentials.

[Unity Catalog Spark integration](https://unitycatalog.io/docs/integrations/unity-catalog-spark/), [Unity Catalog OSS authentication and authorization](https://unitycatalog.io/docs/server/auth/)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

“Read a table with Spark” shows privilege grants, authorization, location resolution, credential retrieval, and direct reads from storage. “Connect an Iceberg REST client” shows only the table resolution path. Names are illustrative.

## 7. Implementation example: Self-hosted server and AWS S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%A8-aws-s3 -->

An example that runs the UC server, Spark, and PostgreSQL on self-hosted infrastructure and reads S3 files using temporary credentials.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Administrator | `bin/uc` CLI | Manage users and privileges. |
| Engine | Spark with the UC connector | Configure the URI and token. |
| Authentication, REST API, authorization, objects, and credential issuance | UC server | Run on a self-hosted server. |
| Metadata database | PostgreSQL | Self-host this component. |
| Storage | Amazon S3 | Store the files. |
| Added by the implementation | AWS STS | Issuer of short-lived credentials for S3. |

For AWS S3, Unity Catalog OSS assumes the storage IAM role through AWS STS and issues temporary credentials scoped to the requested S3 path and operation. The official documentation describes this path, but this example’s configuration and runtime behavior have not been verified.

## Assumptions and verification limits <!-- ddd-anchor:%E5%89%8D%E6%8F%90%E3%81%A8%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

- The November 2026 example uses connector `0.7.0` for Spark 4.1. The December 10, 2026 OSS `0.8.0` release and its Spark compatibility table were also checked. When moving to a newer version, verify the connector, Spark, and Delta Spark combination.
- The 0.8.0 guide demonstrates REST access to managed Iceberg on S3. That release also adds credential-vending configurations for S3-compatible storage and GCS. This reference does not exhaustively verify interoperability by engine, operation, or credential type.
- The OSS server has no built-in group or service-principal identities. The documented privilege list does not include `ALL PRIVILEGES`. OSS 0.8.0 added `MANAGE` and `BROWSE`, so the previous lack of support does not apply to that release. Do not assume full parity with the managed Databricks edition.

- [Unity Catalog OSS 0.7.0 release](https://github.com/unitycatalog/unitycatalog/releases/tag/v0.7.0)
- [Unity Catalog OSS 0.8.0 release](https://github.com/unitycatalog/unitycatalog/releases/tag/v0.8.0)
- [OSS managed Iceberg REST client guide](https://unitycatalog.io/docs/how-to/iceberg-rest/)
- [OSS credential vending](https://unitycatalog.io/docs/explanation/credential-vending/)
- [OSS Spark compatibility](https://unitycatalog.io/docs/how-to/configure-spark/)
- [OSS privileges reference](https://unitycatalog.io/docs/explanation/uc-basics/)
