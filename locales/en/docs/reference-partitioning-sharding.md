# Data Placement and Parallelism: Partitioning and Sharding <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E9%85%8D%E7%BD%AE%E3%81%A8%E4%B8%A6%E5%88%97%E6%80%A7%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%8B%E3%83%B3%E3%82%B0%E3%81%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Using orders as an example, this reference shows how one logical `orders` can be placed across multiple storage units so reads and writes can run in parallel. Diagram nodes represent roles, not production node counts, capacities, replicas, or cloud product configurations. The example combines time partitions on `order_date` with shards based on a hash of `customer_id`.

Partitioning divides one logical table or dataset into physical partitions using a key. Sharding distributes data across independent storage destinations or processing units to scale capacity and throughput horizontally. Terminology and implementation boundaries vary by product. The diagram distinguishes the logical table, time partitions, and hash shards.

Sources: [PostgreSQL Table Partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html), [Apache Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/), and [Amazon DynamoDB Partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html).

## 2. Time Partitioning: Divide the Table by `order_date` <!-- ddd-anchor:2-%E6%99%82%E9%96%93%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3orderdate-%E3%81%A7%E8%A1%A8%E3%82%92%E5%88%86%E3%81%91%E3%82%8B -->

Range-partitioning orders by the month or day of `order_date` lets time-bounded searches skip irrelevant partitions. PostgreSQL can prune partitions from their bounds at plan time or execution time. When older data reaches its retention limit, detaching old partitions is an alternative to deleting large numbers of individual rows.

The same idea applies to file layout in a data lake. An Iceberg transform such as `day(order_date)` groups rows into date-oriented sets of files and helps readers skip unnecessary files. Hidden partitioning tracks the relationship between logical columns and physical placement without requiring users to construct or specify a physical `order_date_day` column. The table's partitioning and the files used to store its data in a filesystem or object store are related but not identical.

Sources: [PostgreSQL Partition Pruning](https://www.postgresql.org/docs/current/ddl-partitioning.html#DDL-PARTITIONING-PRUNING), [Apache Iceberg: What Is Partitioning?](https://iceberg.apache.org/docs/latest/partitioning/#what-is-partitioning), and [Apache Iceberg Hidden Partitioning](https://iceberg.apache.org/docs/latest/partitioning/#hidden-partitioning).

## 3. Hash Sharding: Spread Writes Using `customer_id` <!-- ddd-anchor:3-%E3%83%8F%E3%83%83%E3%82%B7%E3%83%A5%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89customerid-%E3%81%A7%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E5%85%88%E3%82%92%E5%88%86%E6%95%A3%E3%81%99%E3%82%8B -->

Time partitioning alone can concentrate today's orders in one storage unit. A deterministic rule such as `hash(customer_id) mod N` can distribute each time partition across multiple shards. A and B represent shards for the same logical time range. Choose the actual shard count and reassignment procedure for each deployment.

DynamoDB similarly uses the partition-key value as input to an internal hash function that determines where to read and write. A high-cardinality key with evenly accessed values can distribute load, while a few heavily accessed values can create hot partitions. This example hashes `customer_id`; if order volume is heavily concentrated in a few customers, consider additional buckets or a different access model.

Sources: [Amazon DynamoDB Partitions and Data Distribution](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html), [DynamoDB Partition Key Design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html), and [DynamoDB Uniform Workload](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-uniform-load.html).

## 4. Write Routing: From Logical Keys to Storage Destinations <!-- ddd-anchor:4-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E3%83%AB%E3%83%BC%E3%83%86%E3%82%A3%E3%83%B3%E3%82%B0%E8%AB%96%E7%90%86%E3%82%AD%E3%83%BC%E3%81%8B%E3%82%89%E4%BF%9D%E5%AD%98%E5%85%88%E3%81%B8 -->

The Orders API writes to the logical table. The router selects a time partition from `order_date` and a hash shard from `customer_id`, then sends the write to the destination identified by both. This is write routing: deciding where to place a row.

With declarative database partitioning, an INSERT into the parent can be routed internally to the matching child partition. An application that constructs physical table names must separately handle the addition of boundaries, time zones, and consistent routing on retries. The arrows show the intended flow; they do not imply replication, transaction, or retry guarantees.

Sources: [PostgreSQL Declarative Partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html#DDL-PARTITIONING-DECLARATIVE) and [PostgreSQL Partitioning Overview](https://www.postgresql.org/docs/current/ddl-partitioning.html#DDL-PARTITIONING-OVERVIEW).

## 5. Reads and Work Distribution: Selective Lookups and Full Aggregations <!-- ddd-anchor:5-%E8%AA%AD%E3%81%BF%E5%87%BA%E3%81%97%E3%81%A8%E3%82%BF%E3%82%B9%E3%82%AF%E5%88%86%E5%89%B2%E9%81%B8%E6%8A%9E%E7%9A%84%E6%A4%9C%E7%B4%A2%E3%81%A8%E5%85%A8%E4%BD%93%E9%9B%86%E8%A8%88 -->

In this example, the router narrows candidates using the date and customer key. Which partitions or shards it can actually exclude depends on the engine, predicates, and settings. Aggregating across all time requires reads across multiple partitions and shards, parallel tasks, and a final merge. These are divisions of execution work, not added storage partitions.

In Trino, a split is a range of input assigned to a task on a worker. Task counts and storage partition counts are independent concerns. Even with higher parallelism, a hot shard, network costs, or the final merge can determine end-to-end latency.

Sources: [Trino Tasks and Splits](https://trino.io/docs/current/overview/concepts.html#split) and [PostgreSQL Partition Pruning](https://www.postgresql.org/docs/current/ddl-partitioning.html#DDL-PARTITIONING-PRUNING).

## 6. Skew and Operational Trade-offs <!-- ddd-anchor:6-%E5%81%8F%E3%82%8A%E3%81%A8%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E3%83%88%E3%83%AC%E3%83%BC%E3%83%89%E3%82%AA%E3%83%95 -->

More partitions or shards do not always make a workload faster. Today's writes for `order_date` concentrate in the current time partition, and a popular customer can make one `customer_id` hash destination hot. Dividing too finely increases planning, metadata, file-count, connection, and merge costs. Range partitioning works well for time-bounded queries and retention but can concentrate writes in the latest ranges. Hash sharding tends to balance placement but makes customer range queries and resharding more complicated.

Define access patterns first, then observe key distributions, reads and writes per partition, file sizes, and latency. DynamoDB recommends distributing activity evenly over partition-key values. PostgreSQL recommends choosing partitions for queries that benefit from pruning and for effective maintenance, rather than increasing partition counts without limit. These nodes illustrate what to test for skew; they do not depict a production design already tuned for it.

Sources: [DynamoDB Partition Key Design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html), [DynamoDB Uniform Workload](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-uniform-load.html), and [PostgreSQL Partition Maintenance](https://www.postgresql.org/docs/current/ddl-partitioning.html#DDL-PARTITIONING-MAINTENANCE).

## 7. Scenario: Order Writes, Customer Lookup, and Monthly Aggregation <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E6%B3%A8%E6%96%87%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF%E9%A1%A7%E5%AE%A2%E6%A4%9C%E7%B4%A2%E6%9C%88%E6%AC%A1%E9%9B%86%E8%A8%88 -->

1. The `order-api` receives an order containing `order_date=2026-11-23` and `customer_id=C42`, and forwards it to `partition-router`.
2. The router selects today's time partition and uses `hash(C42)` to choose the write shard.
3. A customer lookup uses the customer key to narrow the candidate shards for each relevant time range. Without a date filter, it may need to read more than one time partition.
4. For a monthly aggregate, split all time partitions and shards in the month into tasks. `query-worker` computes partial aggregates in parallel.
5. Merge partial results and use metrics to check for hot shards or missing partitions.

This example connects deterministic write placement, read pruning and routing, and parallel analytic tasks. Choose consistency, retries, replicas, resharding, and backfill strategies separately according to the database or table format.

Sources: [PostgreSQL Table Partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html), [Apache Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/), [Amazon DynamoDB Partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html), and [Trino Tasks and Splits](https://trino.io/docs/current/overview/concepts.html#split).

## 8. Adding Nodes and Reassigning Shards <!-- ddd-anchor:8-%E3%83%8E%E3%83%BC%E3%83%89%E8%BF%BD%E5%8A%A0%E3%81%A8%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E3%81%AE%E5%86%8D%E9%85%8D%E7%BD%AE -->

With direct hash modulo node count (hash mod N), changing N can remap most keys and require extensive redistribution. A fixed set of logical slots mapped separately to nodes lets the operator move only the slots assigned to the new node. The diagram moves three of twelve slots; that is not necessarily a quarter of stored bytes. Moving data during live reads and writes requires a product-specific migration and routing cutover that handles concurrent updates. Copying data and switching ownership alone do not guarantee consistency or uninterrupted service.

## 9. Implementation Example: ClickHouse Distributed and Per-Shard MergeTree <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bclickhouse-distributed-%E3%81%A8%E5%90%84%E3%82%B7%E3%83%A3%E3%83%BC%E3%83%89%E3%81%AE-mergetree -->

A ClickHouse Distributed table uses a customer hash to route writes to two shards. Each local table partitions orders by month.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Orders API | Orders API ClickHouse Client | Submits records containing the customer ID and order date. |
| Partition / Shard Router, Logical orders Table | ClickHouse Distributed Table and Coordinator | Distributes rows using the hash and collects partial results from shards during queries. |
| order_date Time Partition, customer_id Hash Shard A | Shard A Local MergeTree Table | Holds orders for its assigned customers, partitioned by order month. |
| order_date Time Partition, customer_id Hash Shard B | Shard B Local MergeTree Table | Uses the same partition expression and holds a different set of customers. |
| Parallel Query Tasks | Reads and Partial Aggregations on Each Shard | Reads parts matching the conditions and returns intermediate aggregate states. |

The following components are added in this implementation.

- Configure remote_servers and the sharding expression. Define shard endpoints, weights, and an expression based on the customer key. For selective queries, verify which predicates and settings allow shard skipping.

Official documentation

- [PostgreSQL Table Partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html)
- [Apache Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/)
- [Amazon DynamoDB Partitions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.Partitions.html)
- [DynamoDB Partition Key Design](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html)
- [Trino Tasks and Splits](https://trino.io/docs/current/overview/concepts.html#split)
- [ClickHouse Distributed table engine](https://clickhouse.com/docs/reference/engines/table-engines/special/distributed)
- [ClickHouse MergeTree table engine](https://clickhouse.com/docs/reference/engines/table-engines/mergetree-family/mergetree)

## 10. Implementation Example: AWS (ClickHouse on EC2 and Amazon EBS) <!-- ddd-anchor:10-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsclickhouse-on-ec2amazon-ebs -->

Use three Linux EC2 instances in the same VPC: one ClickHouse coordinator and two shards, A and B. Attach a dedicated EBS volume in the same Availability Zone as each shard and put that shard's local MergeTree data directory on it.

| Function | Component |
|---|---|
| Write Routing and Partial-Result Merge | ClickHouse Distributed Table on the Coordinator |
| Local Storage and Partial Aggregation | ClickHouse Server and MergeTree on Shards A and B |
| Data Parts in Monthly Partitions | Amazon EBS per Shard |

Define two shards in the coordinator's `remote_servers`. Use `cityHash64(customer_id)` as the Distributed sharding expression and `toYYYYMM(order_date)` as the local table partition expression. Write with `distributed_foreground_insert=1`, selecting the shard by customer key before storing the data in a part in the order-month partition. Prune months within each shard during reads. If the customer predicate can narrow the target shards, check `optimize_skip_unused_shards` and the execution plan. With one server per shard, the operator manages backup and recovery.

- [ClickHouse Distributed](https://clickhouse.com/docs/reference/engines/table-engines/special/distributed)
- [ClickHouse MergeTree](https://clickhouse.com/docs/reference/engines/table-engines/mergetree-family/mergetree)
- [Installing ClickHouse on Debian/Ubuntu](https://clickhouse.com/docs/get-started/setup/self-managed/debian-ubuntu)
- [Attaching an Amazon EBS volume](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

The self-managed design places the coordinator and two shards on separate Linux hosts; you manage ClickHouse and local disks. In the AWS design, AWS operates EC2 and EBS infrastructure, while you manage the OS, ClickHouse, networking, data, backup, and recovery. Both are representative arrangements drawn from documentation, without shard replicas or redundancy assumed. Connectivity, performance, and specific versions were not verified.
