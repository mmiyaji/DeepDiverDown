# HydraDB graph database on object storage <!-- ddd-anchor:hydradb-%E3%81%AE%E3%82%AA%E3%83%96%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E5%9E%8B%E3%82%B0%E3%83%A9%E3%83%95 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Separates graph queries from asynchronous indexing and keeps state in object storage.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The query node handles graph reads, writes, and queries. The indexer builds indexes from stored data and publishes them to object storage.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Do not treat S3-compatible storage as identical to AWS S3. Check latency, consistency modes, disaster recovery, operational maturity, and licensing.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Self-managed example in which HydraDB graph-node and graph-indexer share S3-compatible object storage. The storage product and location are not specified.

| Function | Component |
|---|---|
| Graph users | Bolt / HTTPS clients |
| Queries and mutations | HydraDB graph-node |
| Durable data and logs | S3-compatible object storage |
| Index construction | HydraDB graph-indexer |
| Traversal index | Stored graph index |

The operator manages the graph-node and graph-indexer hosts and their configuration. No S3-compatible product, provider, or location is chosen, so do not assume Amazon S3 or AWS. This is an unverified design assembled from several sources; validate compatibility, authentication, durability, and recovery before adoption.

[HydraDB architecture](https://github.com/hydra-db/hydradb/blob/main/architecture.md)、[HydraDB](https://github.com/hydra-db/hydradb)。

## 5. Deployment example: AWS EKS, HydraDB Helm chart, and S3 <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ekshydradb-helms3 -->

This example uses the public Helm chart from HydraDB v0.2.0. It places `graph-node` and independent `graph-indexer` on EKS and uses the chart's AWS IRSA configuration to associate a pod service account with an IAM role for S3. Configure the Bolt / HTTPS endpoints and TLS for public access.

| Functional role | Implementing component |
|---|---|
| Graph users, queries, and mutations | Bolt / HTTPS clients and the `graph-node` pod on an EC2 node |
| Durable data and logs | SlateDB WAL, manifests, and SST files in an Amazon S3 bucket |
| Index construction and publication | The `graph-indexer` pod on an EC2 node publishes CSC index generations and a pointer to the current generation to Amazon S3. |

The EKS control plane runs in an AWS-managed VPC. Customers control its Kubernetes API and exposure settings but cannot access the underlying servers directly. AWS operates the S3 infrastructure; the customer manages data, bucket configuration, permissions, and HydraDB. S3 and STS are separate services outside the EKS cluster. This unverified design combines official sources; validate versions, access paths, and recovery during implementation.

Pod-local storage is used for caches and temporary work. The Helm example is scoped to v0.2.0, which is AGPL-3.0. The source is available under Elastic License 2.0 in v0.6.0; that tag does not contain the same Helm chart. Assess licensing, operational track record, recovery from severe failures, and SLAs separately for the release you deploy.

- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [HydraDB Helm chart and AWS networking](https://github.com/hydra-db/hydradb/blob/v0.2.0/charts/hydradb/README.md)
- [HydraDB architecture](https://github.com/hydra-db/hydradb/blob/main/architecture.md)
- [HydraDB v0.2.0 AGPL-3.0 license](https://github.com/hydra-db/hydradb/blob/v0.2.0/LICENSE)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/iam-roles-for-service-accounts.html)
