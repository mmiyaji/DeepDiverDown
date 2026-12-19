# Apache Polaris Iceberg Catalog <!-- ddd-anchor:apache-polaris-%E3%81%AE-iceberg-%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

## 1. Management API and table operations <!-- ddd-anchor:1-%E7%AE%A1%E7%90%86-api-%E3%81%A8%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E6%93%8D%E4%BD%9C -->

Polaris implements the Iceberg REST Catalog. Administrators configure catalogs, principals, roles, and privileges through the Management API. Processing engines use Iceberg REST to operate on namespaces and tables. This example uses an internal catalog and AWS S3 and refers to Polaris 1.9.0, released November 14, 2026. Polaris 1.9.1 was released November 29, 2026; the diagram remains pinned to 1.9.0 and does not validate the deployment on either release.

[Apache Polaris 1.9.0 Documentation](https://polaris.apache.org/releases/1.9.0/)、[Using the Polaris REST APIs with curl](https://polaris.apache.org/guides/rest-api/)

- [Apache Polaris 1.9.0 release](https://polaris.apache.org/downloads/1.9.0/)
- [Apache Polaris 1.9.1 release](https://polaris.apache.org/downloads/1.9.1/)

## 2. Table resolution and writes <!-- ddd-anchor:2-%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E8%A7%A3%E6%B1%BA%E3%81%A8%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

The engine resolves Iceberg metadata using the catalog, namespace, and table. On a write, the engine places files in storage and sends updates and preconditions with an Iceberg REST commit request. The catalog publishes changes that satisfy the preconditions. If there is a conflict, the client reloads the current state.

[Apache Polaris 1.9.0 Documentation](https://polaris.apache.org/releases/1.9.0/)、[Iceberg REST Catalog Spec](https://iceberg.apache.org/rest-catalog-spec/)

## 3. Principals and catalog privileges <!-- ddd-anchor:3-principal-%E3%81%A8%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0%E6%A8%A9%E9%99%90 -->

Assign a principal role to a principal and a catalog role to a principal role. A catalog role belongs to a particular catalog and grants privileges for operations on catalog resources such as namespaces and tables. For example, grant an analytics principal the roles it needs to read tables.

[Role-Based Access Control](https://polaris.apache.org/releases/1.9.0/managing-security/access-control/)

## 4. Storage credentials <!-- ddd-anchor:4-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%81%AE%E8%AA%8D%E8%A8%BC%E6%83%85%E5%A0%B1 -->

In the AWS S3 example, Polaris uses AWS STS to assume the catalog's IAM role and returns temporary credentials scoped to the relevant resources and operations. The engine uses those credentials to access S3 directly. Review the IAM trust relationship and permission scope as well as the Polaris catalog privileges.

[Configuring S3 Storage](https://polaris.apache.org/releases/1.9.0/configuration/configuring-polaris-for-production/configuring-aws-s3-cloud-storage-specific/)

## 5. How to Read the Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

The Read the orders table scenario goes from setting up read privileges to resolving the table, obtaining temporary credentials, and reading its files. The Publish appended files scenario follows the upload and catalog commit. Names and privileges are illustrative.

## 6. Implementation example: Spark, Polaris, and Amazon S3 <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bsparkpolarisamazon-s3 -->

Spark connects to Polaris, which persists catalog state through JDBC, and reads and writes S3.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Catalog administrator | Operator's administration CLI | Create catalogs and roles through the Management API. |
| Processing engine | Apache Spark SQL | Connect over Iceberg REST and read and write files. |
| Management API, Iceberg REST API, roles, and authorization | Polaris Server | One server provides the Management API, Iceberg REST, and authorization. |
| Catalog state | PostgreSQL (JDBC persistence) | Persist catalog state. |
| Credential vending | AWS STS | Issue a short-lived IAM role session. |
| Object storage | Amazon S3 | Store Iceberg metadata and data files. |
| Added by the implementation | Catalog IAM role | Trust the Polaris execution identity and define its permissions on the target bucket. |

Set the trust policy for the catalog IAM role to trust the Polaris execution identity. The scope of Spark's temporary credentials depends on both IAM permissions and Polaris privileges.

[Role-Based Access Control](https://polaris.apache.org/releases/1.9.0/managing-security/access-control/)、[Configuring S3 Storage](https://polaris.apache.org/releases/1.9.0/configuration/configuring-polaris-for-production/configuring-aws-s3-cloud-storage-specific/)、[Polaris JDBC・PostgreSQL・Spark SQL](https://polaris.apache.org/guides/jdbc/)


### AWS runtime environment <!-- ddd-anchor:aws-%E4%B8%8A%E3%81%AE%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83 -->

This example separates the Polaris Server Pod on EKS from Spark SQL on EMR on EC2. The Polaris Helm configuration uses RDS for PostgreSQL as a persistent JDBC metastore. Iceberg data and metadata are stored in S3. Polaris uses a specified IAM role and AWS STS to vend temporary credentials to clients as configured. Configure the Spark and Polaris execution environments separately.

| Role | Components on AWS |
| --- | --- |
| SQL execution | Spark on Amazon EMR on EC2 |
| Catalog APIs and authorization | Polaris Server Pod on EKS |
| Kubernetes runtime | EKS and an EC2 managed node group |
| Catalog state | JDBC persistence in RDS for PostgreSQL |
| Data storage and delegated access | S3, IAM role, and AWS STS |

Configure networking, authentication, secrets, role trust policies, and access scopes. Do not use the default in-memory Polaris persistence, which loses state on restart. Adding an S3 bucket and role does not deploy Polaris or Spark automatically.

[Polaris Helm persistence](https://polaris.apache.org/releases/1.9.0/helm-chart/persistence/)、[Polaris S3](https://polaris.apache.org/releases/1.9.0/configuration/configuring-polaris-for-production/configuring-aws-s3-cloud-storage-specific/)、[Amazon EMR Spark](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-spark.html)、[EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)、[RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_PostgreSQL.html)。

AWS operates the EKS control plane. The user works with the Kubernetes API, manages cluster configuration, and deploys Polaris, without directly accessing control-plane servers. AWS manages the lifecycle of managed node groups, while the user configures nodes and workloads. Spark on EMR runs on EC2 nodes with YARN. AWS operates the RDS, S3, and STS infrastructure; the user configures data, permissions, and role trust. This example combines official documentation; the version combination and actual operation were not tested. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html), [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
