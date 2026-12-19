# Amazon Redshift Cluster and Managed Storage Architecture <!-- ddd-anchor:amazon-redshift-%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Shows an Amazon Redshift provisioned cluster as the relationship among the client, leader node, compute nodes, database, and Redshift Managed Storage (RMS). The Redshift service manages cluster configuration, monitoring, backups, and patching.

Redshift Serverless is a separate offering that specifies capacity in RPUs. See “Amazon Redshift Serverless: RPUs and Scaling” for its architecture. As of November 2026, AWS documents RMS for both RA3 and RG. For data lake queries, RA3 uses Redshift Spectrum, while RG uses an integrated engine on the cluster’s own compute resources. The diagram depicts RA3; operation on RG was not tested.

Source: [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)

## 2. Cluster <!-- ddd-anchor:2-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC -->
In a multi-node configuration like the one shown, the leader is separate from the compute nodes. In a supported single-node configuration, the same node serves both roles. Clients communicate with the leader rather than connecting directly to compute nodes.

Source: [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 3. Leader Node <!-- ddd-anchor:3-%E3%83%AA%E3%83%BC%E3%83%80%E3%83%BC%E3%83%8E%E3%83%BC%E3%83%89 -->
The leader node handles communication with clients, parses SQL to create execution plans, and distributes the compiled code to the compute nodes. It receives intermediate results from the compute nodes, performs the final aggregation, and returns the results to the client.

Source: [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 4. Compute Nodes and Slices <!-- ddd-anchor:4-%E3%82%B3%E3%83%B3%E3%83%94%E3%83%A5%E3%83%BC%E3%83%88%E3%83%8E%E3%83%BC%E3%83%89%E3%81%A8%E3%82%B9%E3%83%A9%E3%82%A4%E3%82%B9 -->
Compute nodes execute the assigned work and return intermediate results to the leader node. Each node is partitioned into slices, which parallelize data and processing based on the table's distribution style and distribution key.

Source: [Architecture components of an Amazon Redshift data warehouse](https://docs.aws.amazon.com/prescriptive-guidance/latest/query-best-practices-redshift/data-warehouse-arch-components.html)

## 5. Redshift Managed Storage
AWS manages RMS for RA3 and RG. It uses local SSDs as a fast cache and Amazon S3 for long-term durable storage. Compute and storage capacity can be managed separately. The S3 backing RMS is separate from the customer-managed landing bucket used by COPY in the example.

Source: [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 6. Query Flow <!-- ddd-anchor:6-%E3%82%AF%E3%82%A8%E3%83%AA%E3%81%AE%E6%B5%81%E3%82%8C -->
The diagram has seven nodes—Client, Leader node, Compute node, Node slice, Database, Redshift Managed Storage, and BI user—and depicts a flow in which the leader distributes the plan, and the compute side processes it in parallel and returns the results.

Sources: [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html), [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)

## 7. References <!-- ddd-anchor:7-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)
- [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)
- [Architecture components of an Amazon Redshift data warehouse](https://docs.aws.amazon.com/prescriptive-guidance/latest/query-best-practices-redshift/data-warehouse-arch-components.html)

## 8. Implementation Example: Amazon Redshift RA3 Private Cluster <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B-amazon-redshift-ra3-%E3%81%AE%E3%83%97%E3%83%A9%E3%82%A4%E3%83%99%E3%83%BC%E3%83%88%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC -->

A configuration that connects to a provisioned RA3 cluster in a private subnet and loads orders from Amazon S3.

| Function | Component | Configuration and artifacts |
|---|---|---|
| SQL client | Amazon Redshift RSQL with VPC connectivity | Connects to the Redshift cluster's SQL endpoint. |
| BI user | BI analyst | Views aggregated results. |
| Query planning and result coordination node | RA3 cluster leader node | Creates execution plans and coordinates distributed processing. |
| Distributed compute nodes / intra-node parallel processing units | RA3 compute nodes and slices | Runs parts of the plan in parallel within each node. |
| Analytical database / separated managed storage | Redshift database and Redshift Managed Storage | Stores the logical database's tables on managed storage. |

Configure subnets and security groups for private connectivity. If the COPY path to S3 is to be controlled on the VPC side, also configure the destinations for enhanced VPC routing. The compute nodes and slices in the diagram show a provisioned cluster example.

This example enables enhanced VPC routing. Create an S3 gateway endpoint associated with the cluster subnet's route table, and configure the route and endpoint policy for the landing bucket in the same Region. The SQL client submits `COPY`, and the target files are read using the IAM role associated with the cluster. The ingested tables are stored in Redshift Managed Storage.

- [Redshift COPY and S3 VPC endpoints](https://docs.aws.amazon.com/redshift/latest/mgmt/enhanced-vpc-working-with-endpoints.html)
- [Connecting with Redshift RSQL](https://docs.aws.amazon.com/redshift/latest/mgmt/rsql-query-tool-starting-tool-connection.html)

Sources: [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html), [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html), [Architecture components of an Amazon Redshift data warehouse](https://docs.aws.amazon.com/prescriptive-guidance/latest/query-best-practices-redshift/data-warehouse-arch-components.html), [Redshift resources in a VPC](https://docs.aws.amazon.com/redshift/latest/mgmt/managing-clusters-vpc.html), [Enhanced VPC routing](https://docs.aws.amazon.com/redshift/latest/mgmt/enhanced-vpc-enabling-cluster.html)

This diagram assumes two or more compute nodes with a separate leader node. AWS operates the underlying infrastructure for Redshift nodes and managed storage, while the user configures SQL, node type and count, networking, data, and IAM and database permissions. Clients run SQL through the leader and are not expected to log in directly to internal nodes. RMS is the service's managed storage and is separate from the user's S3 buckets. This is a representative configuration combining official documentation; the actual connection method and performance have not been verified.
