# Trino Basic Architecture <!-- ddd-anchor:trino-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

Based on the official Trino 484 documentation, this page outlines the components, data flow, and where execution takes place. Details of Stages and Splits, memory, and pushdown are covered in the “Deep dive into internals” diagrams.

## 1. Where Trino fits <!-- ddd-anchor:1-trino-%E3%81%AE%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91 -->

Trino is a distributed query engine for analyzing terabyte- to petabyte-scale data with SQL, intended for data-warehouse-style aggregation and reporting (OLAP). It is not limited to HDFS and can read many data sources, including RDBMSs and Cassandra. It is not a replacement for general-purpose RDBMSs such as MySQL or PostgreSQL, nor is it designed for OLTP.

The data itself lives outside Trino (in object storage, RDBMSs, and so on); Trino handles the computation.

## 2. Coordinator and Worker <!-- ddd-anchor:2-coordinator-%E3%81%A8-worker -->

- **Coordinator**: Parses SQL, plans queries, and manages workers. It is the endpoint clients connect to, and it coordinates execution through a REST API.
- **Worker**: Executes Tasks to process data. It fetches data from Connectors and exchanges intermediate data with other Workers. On startup it registers with the Coordinator's discovery service and maintains that registration through periodic heartbeats.
- A cluster has one coordinator. For large clusters, a dedicated coordinator is preferable. Setting `node-scheduler.include-coordinator=false` prevents query tasks from being scheduled on the coordinator.
- Workers are started with `coordinator=false`, and the cluster scales out by adding Workers.

## 3. Catalogs and Connectors <!-- ddd-anchor:3-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E3%81%A8-connector -->

- **Connector**: An adapter to a data source, similar to a database driver. It implements the Trino SPI.
- **Catalog**: connection settings for a data source, such as the connector name, URL, and credentials. With static catalog management, a property file at `etc/catalog/<catalog-name>.properties` registers a catalog with that name; replace the catalog-name placeholder with the desired name. `connector.name` is required, and multiple catalogs can use the same connector.
- **Schemas and tables**: The combination of catalog and schema determines what can be queried. Type mappings are defined per Connector.
- The Iceberg Connector is used by configuring a metastore (Hive metastore, AWS Glue, JDBC, REST, Nessie, or Snowflake catalog) and a supported file system (S3, GCS, Azure, or HDFS).

## 4. Data flow <!-- ddd-anchor:4-%E3%83%87%E3%83%BC%E3%82%BF%E3%81%AE%E6%B5%81%E3%82%8C -->

1. The client sends SQL to the Coordinator.
2. The Coordinator creates a distributed query plan and asks the Connector for table metadata and the list of read units (Splits).
3. The Coordinator assigns Splits to Tasks on Workers.
4. Workers read from the data source through the Connector and process the data. Intermediate data between Stages is passed via Exchange.
5. With the direct protocol, results reach the client through the coordinator. With spooling, some result segments may be inline, while spooled segments are placed in object storage. `protocol.spooling.retrieval-mode` selects the retrieval path. `STORAGE` accesses storage directly, while `COORDINATOR_STORAGE_REDIRECT` redirects the client from the coordinator to storage. With `COORDINATOR_PROXY`, the coordinator fetches the segment on the client’s behalf. With `WORKER_PROXY`, the coordinator redirects the client to a worker, which fetches it on the client’s behalf. If the client or server does not support spooling, the connection falls back to the direct protocol.

The difference between a statement (SQL text) and a query (its execution), and the roles of stages, tasks, splits, drivers, operators, and exchanges, are covered in “Trino: Stages, Tasks, Splits, and Exchange.”

## 5. Where it runs <!-- ddd-anchor:5-%E5%8B%95%E3%81%8F%E5%A0%B4%E6%89%80 -->

- Each node is configured with `node.properties` (environment name, node ID, data directory) and `config.properties`. The Coordinator and Workers must use the same environment name.
- Running Trino requires 64-bit Java 25 (25.0.1 or later).
- On Kubernetes, the official Helm chart deploys one Coordinator and multiple Workers. Catalogs are defined under `catalogs` in the Helm values. Pods run on a private network, so external exposure must be configured separately. Workers are best run as a small number of large Pods, and it is recommended not to place multiple Trino Pods on the same physical host.

## 6. Implementation example: Trino on EKS with Glue Catalog and S3 <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Beks-%E4%B8%8A%E3%81%AE-trinoglue-catalogs3 -->

An example that deploys the Trino Helm chart to an EKS EC2 managed node group, running the Coordinator and Workers in separate Pods. The Iceberg Connector resolves table metadata locations through the Glue Data Catalog, and the Coordinator and Workers read the required metadata and data files from Amazon S3. The client sends SQL to the Coordinator over a separately configured connection path (such as port-forward or a Kubernetes Service).

| Function | Component |
| --- | --- |
| Client | External Trino CLI |
| Coordinator, catalog configuration, and connector | Trino Coordinator Pod（Iceberg Connector） |
| Worker and Connector | Trino Worker Pods |
| Metastore | AWS Glue Data Catalog |
| Data source | Iceberg tables on Amazon S3 |
| Execution platform | EKS Kubernetes control plane and EC2 node group |
| AWS access | IAM role associated with the Pod's Kubernetes Service Account |

Specify `iceberg.catalog.type=glue` and `fs.s3.enabled=true` in the catalog. When using EKS IAM roles for service accounts, the officially provided settings are `s3.auth-type=WEB_IDENTITY` for S3 and `hive.metastore.glue.use-web-identity-token-credentials-provider=true` for Glue (the Iceberg Glue catalog accepts the same Glue settings). Both the Coordinator and the Workers need the required S3 and Glue permissions. Roles and policies are not created automatically.

AWS operates the EKS control plane and the underlying EC2, Glue, and S3 infrastructure. The customer uses the Kubernetes API and manages the node groups, Trino deployment, configuration, upgrades, catalogs, S3 data, and IAM permissions. EKS does not operate Trino as a managed service. The diagram is a representative example based on official documentation; it was not tested in a real deployment. The client access method, network paths to Glue and S3, and version compatibility among Trino, Iceberg, and EKS were not verified.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Trino · Use cases](https://trino.io/docs/current/overview/use-cases.html)
- [Trino · Concepts](https://trino.io/docs/current/overview/concepts.html)
- [Trino · Deploying Trino](https://trino.io/docs/current/installation/deployment.html)
- [Trino · Client protocol](https://trino.io/docs/current/client/client-protocol.html)
- [Trino 484 client protocol properties](https://github.com/trinodb/trino/blob/484/docs/src/main/sphinx/admin/properties-client-protocol.md)
- [Trino · Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Trino · Metastores](https://trino.io/docs/current/object-storage/metastores.html)
- [Trino · S3 file system support](https://trino.io/docs/current/object-storage/file-system-s3.html)
- [Trino · Trino on Kubernetes with Helm](https://trino.io/docs/current/installation/kubernetes.html)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
