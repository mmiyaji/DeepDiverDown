# Basic Snowflake architecture <!-- ddd-anchor:snowflake-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Separate storage, virtual warehouses, and cloud services, using different compute resources for ingestion and BI queries.

Source: [Snowflake key concepts and architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)

## 2. Storage <!-- ddd-anchor:2-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->
Persistent data is stored in cloud storage and scales independently of virtual warehouse compute.

## 3. Virtual warehouses <!-- ddd-anchor:3-%E4%BB%AE%E6%83%B3%E3%82%A6%E3%82%A7%E3%82%A2%E3%83%8F%E3%82%A6%E3%82%B9 -->
Virtual warehouses are compute clusters that execute SQL loads and queries. Separate warehouses can serve different workloads.

## 4. Cloud services <!-- ddd-anchor:4-%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9 -->
The service layer coordinates requests through functions such as authentication, metadata, optimization, and orchestration. Snowflake manages and updates the infrastructure.

Source: [Snowflake key concepts and architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)

## 5. Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
Separate loading and analytics into workload-specific virtual warehouses. Check AWS, Azure, or Google Cloud deployment details, editions, and permissions against requirements. The detailed diagrams compare workload-specific processing.

| Diagram component | Detailed reference | What to observe |
|---|---|---|
| Load warehouse | [Ingestion and incremental processing](reference-snowflake-ingestion-cdc.md) | Snowpipe、Snowpipe Streaming、Streams／Tasks、Dynamic Tables |
| BI warehouse | [Query performance and warehouses](reference-snowflake-query-performance.md) | Concurrency, micro-partitions, and result reuse |
| Load warehouse (bulk file loading; Snowpipe Streaming is serverless) | [Snowpipe Streaming intake and ingestion](reference-snowflake-snowpipe-streaming-internals.md) | Direct and Kafka Connect paths, buffers, PIPE, and serverless jobs |
| BI warehouse (read optimization) | [Optima: partition reads and reorganization](reference-snowflake-optima-internals.md), [Aggregation before and after joins](reference-snowflake-aggregation-placement.md) | Additional metadata, indexes and plan improvements, Classic and Optima Clustering, and aggregation placement |
| Horizon Catalog | [Classification, protection, and auditing](reference-snowflake-horizon-catalog.md) | Classification, tagging and masking, access history, and lineage |
| Cloud storage | [Time Travel and clones](reference-snowflake-time-travel.md) | History, recovery from unintended changes, and Fail-safe boundaries |
| Secure Data Sharing | [Publishing and revoking shares](reference-snowflake-secure-sharing.md) | Provider views, recipient use, and revocation |

## 6. References <!-- ddd-anchor:6-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Snowflake key concepts and architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)

## 7. Internal use and cross-account sharing <!-- ddd-anchor:7-%E7%A4%BE%E5%86%85%E3%81%AE%E5%88%A9%E7%94%A8%E3%81%A8%E3%82%A2%E3%82%AB%E3%82%A6%E3%83%B3%E3%83%88%E9%96%93%E5%85%B1%E6%9C%89 -->

Use Horizon Catalog capabilities to plan classification and masking for internal users, and define externally shared data through sharing views. In the same-region direct sharing example, a recipient creates a read-only database from a share and queries the shared data with its own compute. [Horizon Catalog](https://docs.snowflake.com/en/user-guide/snowflake-horizon) · [Secure Data Sharing](https://docs.snowflake.com/en/user-guide/data-sharing-intro)

## 8. Example implementation: Snowflake and Amazon S3 <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B-snowflake-%E3%81%A8-amazon-s3 -->

Put order files in Amazon S3 and run ingestion and BI using separate Snowflake virtual warehouses.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Source | Amazon S3 order files | Land CSV files in the input bucket. |
| Authentication, metadata coordination, cataloging, and governance | Snowflake Cloud Services and Horizon Catalog | Coordinate identity and requests and discover assets within the same Snowflake account. |
| Compute for batch ingestion | LOAD_WH | Run COPY INTO on a virtual warehouse. |
| Persistent table storage | Snowflake ORDERS table | Store orders in a Snowflake-managed table. |
| SQL compute for BI | BI_WH | Use a separate virtual warehouse for BI queries. |
| BI users | BI client | Select BI_WH and run SQL. |
| Read-only data sharing | Snowflake Direct Share | Specify approved views as shared objects. |
| Data recipient | Recipient account in the same region | Create a read-only database from the share. |

Specify the allowed S3 path on the external stage. `LOAD_WH` and `BI_WH` can use the same table data. Configure ingestion and BI capacity separately; the recipient supplies compute for its queries.

Sources: [Snowflake key concepts and architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts), [Secure Data Sharing](https://docs.snowflake.com/en/user-guide/data-sharing-intro), and [Snowflake S3 storage integration](https://docs.snowflake.com/en/user-guide/data-load-s3-config-storage-integration)


### AWS and Snowflake authentication boundary <!-- ddd-anchor:aws-%E3%81%A8-snowflake-%E3%81%AE%E8%AA%8D%E8%A8%BC%E5%A2%83%E7%95%8C -->

The input S3 bucket is in the customer's AWS account. Snowflake uses a storage integration and an IAM role with a trust relationship and privileges for the permitted path. The external stage is configured in Snowflake, while LOAD_WH compute executes the load. A direct share is defined in the provider's Snowflake account; the recipient uses a separate account and its own warehouse. Configure IAM permissions, Snowflake privileges, and sharing requirements explicitly.

[Snowflake S3 storage integration](https://docs.snowflake.com/en/user-guide/data-load-s3-config-storage-integration), [Snowflake Secure Data Sharing](https://docs.snowflake.com/en/user-guide/data-sharing-intro).

Snowflake manages compute, storage, and cloud services infrastructure. Users configure SQL, warehouse sizes, stages, storage integrations, roles, and sharing recipients. Snowflake-managed internal table storage is separate from the input S3 bucket in the diagram. Users do not operate internal compute nodes or storage infrastructure. The recipient uses a warehouse in a separate account. This example combines official sources and was not tested. [Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)
