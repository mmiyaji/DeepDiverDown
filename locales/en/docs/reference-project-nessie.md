# Project Nessie versioned catalog <!-- ddd-anchor:project-nessie-%E3%81%AE%E3%83%90%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3%E7%AE%A1%E7%90%86%E3%82%AB%E3%82%BF%E3%83%AD%E3%82%B0 -->

## 1. Branches, tags, and commits <!-- ddd-anchor:1-%E3%83%96%E3%83%A9%E3%83%B3%E3%83%81%E3%82%BF%E3%82%B0%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88 -->

Nessie manages named catalog references. A branch head advances with commits, while a tag points to a particular commit. To read multiple tables or views from one catalog state, use the same resolved commit for the reads. Separate reads that only name a branch being updated need not resolve to the same commit.

[Nessie Specification](https://projectnessie.org/develop/spec/)

## 2. Content keys and Iceberg snapshots <!-- ddd-anchor:2-%E3%82%B3%E3%83%B3%E3%83%86%E3%83%B3%E3%83%84%E3%82%AD%E3%83%BC%E3%81%A8-iceberg-%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

Look up a content key containing the namespace and table name on the selected reference. An Iceberg table's state at a reference includes identifiers such as its snapshot and schema IDs. A Nessie commit ties together the states of multiple assets, whereas an Iceberg snapshot describes one table's state.

[Nessie Specification](https://projectnessie.org/develop/spec/)

## 3. Validate and publish changes <!-- ddd-anchor:3-%E5%A4%89%E6%9B%B4%E3%81%AE%E6%A4%9C%E8%A8%BC%E3%81%A8%E5%85%AC%E9%96%8B -->

Update and validate several tables on a working branch, then merge that state into the production branch. A normal merge fails if changes on the target conflict. Changing the reference does not require copying object-storage files for each branch.

[Nessie Specification](https://projectnessie.org/develop/spec/)、[Nessie CLI Merge](https://projectnessie.org/nessie-0-107-1/generated-docs/cli-help-MergeBranchStatement/)

## 4. Connecting through Iceberg REST <!-- ddd-anchor:4-iceberg-rest-%E6%8E%A5%E7%B6%9A -->

As of November 2026, the official guide still described Iceberg REST support as experimental. Configure storage and warehouses on the server; clients can select branches or tags by URI. The integration returns one Iceberg snapshot per table, corresponding to the resolved Nessie commit, not the table's entire snapshot history. Select a past state using a Nessie reference, commit ID, or timestamp as described in the guide.

[Configure Nessie with Iceberg REST](https://projectnessie.org/guides/iceberg-rest/)

## 5. How to Read the Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

Initially, `main` and tag `close-jun` point to the same finalized sales and customer tables. Update both tables on working branch `review`. The closing state remains readable after publication if the tag still points to the original commit and the required Iceberg metadata and files are retained. A tag is not a file copy or a backup. Design retention and file cleanup with Nessie references in mind so that files needed by retained references are not removed. The tree is a conceptual view of the references before the merge.

- [Nessie GC](https://projectnessie.org/nessie-0-109-0/gc/)

## 6. Implementation example: Spark, Nessie, and MinIO <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bsparknessieminio -->

Follow the official local Iceberg REST guide to connect Spark and MinIO and try a working branch.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Iceberg engine | Spark SQL | Select a branch through an Iceberg REST client. |
| Data operator | Operator's Nessie CLI | Create and merge branches. |
| Iceberg REST access, branches, tags, and table states | Nessie Server | Provide REST access and resolve references and content keys. |
| Commit history | Nessie in-memory version store | Store trial commit history within the process. |
| Iceberg metadata and files | MinIO (S3-compatible) | Store Iceberg metadata and data in the warehouse. |
| Added by the implementation | Warehouse configuration | Define the object-store endpoint and default table location. |

Define warehouses on the server. The trial stores history in memory. Use a persistent backend when history must survive a restart. As of November 2026, the official guide still described Iceberg REST support as experimental.

[Nessie Specification](https://projectnessie.org/develop/spec/)、[Configure Nessie with Iceberg REST](https://projectnessie.org/guides/iceberg-rest/)、[Getting Started with Nessie and Iceberg REST](https://projectnessie.org/guides/try-nessie/)

The official local Compose stack starts Nessie, MinIO, and Keycloak and provisions a bucket. Spark SQL connects from the host using OAuth and accesses S3-compatible storage with Nessie signing requests. In-memory history is lost on restart. This is a learning setup; the branch operations shown were not tested in this configuration. [Official Compose configuration](https://github.com/projectnessie/nessie/blob/main/docker/catalog-auth-s3/docker-compose.yml)

## 7. Implementation example: AWS with EKS, RDS for PostgreSQL, and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-eksrds-for-postgresqls3 -->

Set up Amazon EKS in the same AWS account. Run the Nessie Helm chart and Spark on Kubernetes on EC2 instances in managed node groups. Create a database and schema for Nessie in RDS for PostgreSQL and connect from its JDBC backend. Place the Iceberg REST warehouse in Amazon S3.

| Functional role | AWS component |
|---|---|
| Iceberg engine | Spark driver and executor Pods on EKS |
| Data operator | Run the Nessie CLI from a location that can reach the API in the cluster |
| Iceberg REST, reference resolution, and table state | Nessie Server Pod on EKS |
| Persist commit history and references | Nessie version store in Amazon RDS for PostgreSQL |
| Iceberg metadata and data files | Amazon S3 warehouse prefix |

Operators use the Nessie API to manage branches and tags. Spark selects a branch over Iceberg REST and resolves tables. The Nessie Pod obtains AWS permissions through its service account and assumes a role for S3 access. In this example, client credential vending is enabled: Spark directly reads and writes S3 with short-lived credentials that Nessie obtains from AWS STS.

- [Project Nessie — Nessie on Kubernetes](https://projectnessie.org/guides/kubernetes/)
- [Project Nessie — Server configuration](https://projectnessie.org/nessie-0-107-4/configuration/)
- [Project Nessie — Configure Nessie with Iceberg REST](https://projectnessie.org/guides/iceberg-rest/)
- [Apache Spark — Running Spark on Kubernetes](https://spark.apache.org/docs/3.5.7/running-on-kubernetes.html)
- [Amazon EKS — Managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [Amazon EKS — IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
- [Amazon RDS for PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/CHAP_PostgreSQL.html)

AWS operates the EKS control-plane infrastructure. The user manages the Kubernetes API configuration, node group settings, and Spark and Nessie Pods, without directly operating control-plane servers. AWS operates the underlying RDS and S3 services; the user manages data, permissions, and configuration. This example combines documentation; the Nessie version, JDBC, credential vending, and Spark combination was not tested. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
