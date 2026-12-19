# Amazon Redshift: Distribution Keys, Sort Keys, and Managed Storage <!-- ddd-anchor:amazon-redshift%E5%88%86%E6%95%A3%E3%82%AD%E3%83%BC%E3%82%BD%E3%83%BC%E3%83%88%E3%82%AD%E3%83%BC%E3%81%A8%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
This document covers how a table definition's distribution style determines where rows are placed, and how written data is persisted to Redshift Managed Storage (RMS) and cached on local SSDs for reads. It is based on official documentation as of November 2026.

## 2. Distribution styles <!-- ddd-anchor:2-%E5%88%86%E6%95%A3%E3%82%B9%E3%82%BF%E3%82%A4%E3%83%AB -->
When you create a table, you specify one of AUTO, EVEN, KEY, or ALL. If you omit it, AUTO is used.

- AUTO: Selects the distribution style based on the table data, including its size. For example, a small table may start with ALL. As it grows, Redshift may switch to KEY if there is a suitable distribution key, or to EVEN if no column is suitable. This is not a fixed sequence; changes happen in the background.
- EVEN: The leader distributes rows to slices in round-robin fashion. Column values are not considered.
- KEY: Rows are distributed by the values in one column. For two tables distributed on the join key, matching values are placed on the same slice.
- ALL: A copy of the entire table is placed on every node. Storage is multiplied by the number of nodes, and updates are costly. Suited to tables that are updated infrequently.

For internal Redshift tables, the distribution style determines row placement within the cluster instead of user-defined partitions. Spectrum external tables can define partitions with PARTITIONED BY; this is separate from internal table distribution.

Source: [Distribution styles](https://docs.aws.amazon.com/redshift/latest/dg/c_choosing_dist_sort.html)

## 3. Row distribution and slices <!-- ddd-anchor:3-%E6%8C%AF%E3%82%8A%E5%88%86%E3%81%91%E3%81%A8%E3%82%B9%E3%83%A9%E3%82%A4%E3%82%B9 -->
The leader node receives SQL and creates a plan, and slices within the compute nodes share the work on rows. The amount of redistribution when the join key does not match the distribution key is not verified within the scope of this diagram.

Source: [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 4. RMS and local cache <!-- ddd-anchor:4-rms-%E3%81%A8%E3%83%AD%E3%83%BC%E3%82%AB%E3%83%AB%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5 -->
Data is persisted to RMS, which is separate from the compute nodes. RMS uses AWS-managed durable storage on Amazon S3 and a fast local SSD cache. The S3 backing RMS is separate from the customer buckets used for operations such as COPY. The sources reviewed here did not establish sort-key types, block sizes, or zone-map skipping.

Source: [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 5. Example implementation: KEY-distributed table and RMS on an RA3 cluster <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-ra3-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%81%AE-key-%E5%88%86%E6%95%A3%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%81%A8-rms -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Load and query requests | SQL client | Sends COPY, INSERT, SELECT |
| Table definition | CREATE TABLE | DISTSTYLE・DISTKEY・SORTKEY |
| Leader, slices, blocks | RA3 leader node and compute nodes | Row distribution and parallel processing |
| Cache | Local SSDs on RA3 nodes | Automatically managed |
| Persistence | Redshift Managed Storage | Separate from the user's S3 buckets |
| Automatic optimization | Automatic table optimization | Applies to the dimensions set to AUTO: distribution style or sort key. It does not change the example’s explicit KEY distribution, but the sort key can still be AUTO. |

AWS operates the infrastructure for the nodes and RMS; the user manages table design, data, and permissions. This is a representative configuration assembled from official documentation; performance is not verified.

Sources: [Distribution styles](https://docs.aws.amazon.com/redshift/latest/dg/c_choosing_dist_sort.html), [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html), [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)
