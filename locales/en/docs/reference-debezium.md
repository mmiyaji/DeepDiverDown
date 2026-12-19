# Debezium Basic Architecture <!-- ddd-anchor:debezium-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope and How to Read This <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2%E3%81%A8%E8%AA%AD%E3%81%BF%E6%96%B9 -->
Debezium converts existing database rows and subsequent changes into events. This overview uses a Debezium source connector running on Kafka Connect to read a PostgreSQL orders table and send its events to Kafka.

Sources: [Debezium Architecture](https://debezium.io/documentation/reference/stable/architecture.html); [PostgreSQL connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 2. Initial Snapshot <!-- ddd-anchor:2-%E5%88%9D%E6%9C%9F%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->
With the PostgreSQL connector's `snapshot.mode=initial`, the connector obtains a read position on first run and emits existing rows as `READ` events. After the snapshot completes, it reads the change stream from the position it secured at the start. The read scope and locking depend on configuration. For details, see [Initial Snapshot and Change Stream](reference-debezium-snapshot-streaming.md).

Source: [Snapshot](https://debezium.io/documentation/reference/stable/connectors/postgresql.html#postgresql-property-snapshot-mode)

## 3. Capturing the Change Log <!-- ddd-anchor:3-%E5%A4%89%E6%9B%B4%E3%83%AD%E3%82%B0%E3%81%AE%E6%8D%95%E6%8D%89 -->
It uses PostgreSQL logical replication to read changes from the WAL. INSERT, UPDATE, and DELETE are converted into events. For the database-side mechanism, see [PostgreSQL Logical Decoding](reference-postgresql-logical-decoding.md).

Source: [PostgreSQL connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 4. Publishing to Kafka <!-- ddd-anchor:4-kafka-%E3%81%B8%E3%81%AE%E7%99%BA%E8%A1%8C -->
The Debezium Source Task publishes change events to Kafka topics. Topic naming, keys, and schema format depend on configuration and converters.

Source: [Debezium Architecture](https://debezium.io/documentation/reference/stable/architecture.html)

## 5. Resume Position and Failures <!-- ddd-anchor:5-%E5%86%8D%E9%96%8B%E4%BD%8D%E7%BD%AE%E3%81%A8%E9%9A%9C%E5%AE%B3 -->
In Kafka Connect distributed mode, source offsets are stored in an internal Kafka offset topic. In standalone mode, the default is a local file. If the initial snapshot under `snapshot.mode=initial` is interrupted before completion, the connector starts it over on restart. Once the initial snapshot has completed, the connector can resume streaming from the saved position if the matching logical replication slot and required WAL are still available and the saved offset is usable with the connector configuration. Events emitted just before an unexpected shutdown can be delivered again. See [Offsets and Replay After Restart](reference-debezium-offset-recovery.md).

Sources: [Debezium Architecture](https://debezium.io/documentation/reference/stable/architecture.html); [Kafka Connect User Guide](https://kafka.apache.org/44/kafka-connect/user-guide/)

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
On the first run, the task reads existing rows and emits events. Once it switches to continuous delivery, it records the change log read position. On restart, it reads back the saved position. Event latency and real-environment output destinations have not been verified.

## 7. References <!-- ddd-anchor:7-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Debezium Architecture](https://debezium.io/documentation/reference/stable/architecture.html)
- [PostgreSQL connector](https://debezium.io/documentation/reference/stable/connectors/postgresql.html)

## 8. Implementation Example: AWS <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Baws -->
One example of building each function in the functional layout (§1–§6) with AWS managed services. The choice of services is only an example; a self-managed Kafka Connect (EC2, EKS) or Amazon Aurora PostgreSQL yields the same functional layout.

| Function | AWS component | Notes |
|---|---|---|
| Source orders DB and logical replication | Amazon RDS for PostgreSQL | Enable the static parameter `rds.logical_replication` in the DB parameter group, then reboot the DB instance to apply the change. One service covers both functions |
| Connector runtime | MSK Connect | AWS manages the Kafka Connect workers. Capacity is specified by worker count and MCUs |
| CDC connector | Debezium connector on MSK Connect | Place the Debezium plugin (zip) in S3 and register it as a custom plugin |
| CDC event destination and CDC offsets | Amazon MSK | Holds CDC events and offsets in separate topics within the same cluster |
| Downstream event processing | AWS Lambda event source mapping and function | The mapping polls the MSK topic and invokes the function |

The Debezium task in MSK Connect reaches RDS and MSK through connection ENIs in the customer's VPC. The PostgreSQL connector runs one source task. In this example MSK Connect uses a single provisioned worker. Create the publication and logical replication slot in the database in advance and set `plugin.name=pgoutput`. Grant the connector's dedicated database user the `rds_replication` role for logical replication, and separately grant `SELECT` on the captured tables so the snapshot can read their rows. This example uses MSK IAM authentication. The MSK Connect service execution role needs permission to publish to the destination topics and access the internal topics.

The Lambda event source mapping uses provisioned mode. The mapping and the function are in separate Lambda-managed VPCs. The mapping connects to MSK through Hyperplane ENIs in the private subnets used by MSK; Lambda manages connectivity for function invocation. The customer VPC in the diagram contains RDS, MSK, and the connection ENIs.

Components not in the functional layout that are added in the implementation:

- Amazon S3: stores the custom plugin zip.
- AWS Secrets Manager: passes DB credentials through a config provider instead of writing them directly into the connector configuration.
- Amazon CloudWatch Logs: destination for worker logs.

Sources: [Working with Logical Replication (Amazon RDS for PostgreSQL)](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.FeatureSupport.LogicalReplication.html); [MSK Connect](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect.html); [MSK Connect Plugins](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-plugins.html); [Using Lambda with Amazon MSK](https://docs.aws.amazon.com/lambda/latest/dg/with-msk.html).

- [Externalizing MSK Connect credentials](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-config-provider.html)
- [MSK Connect offset storage](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-set-offset-storage-topic.html)
- [MSK Connect logging](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-logging.html)
- [Example PostgreSQL CDC architecture on AWS](https://aws.amazon.com/blogs/database/implementing-real-time-change-data-capture-with-debezium-for-amazon-aurora-postgresql-and-amazon-rds-for-postgresql/)
- [MSK Connect workers](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-workers.html)
- [MSK Connect capacity modes](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-capacity.html)
- [MSK Connect service execution role](https://docs.aws.amazon.com/msk/latest/developerguide/msk-connect-service-execution-role.html)
- [Networking for Lambda MSK event sources](https://docs.aws.amazon.com/lambda/latest/dg/with-msk-cluster-network.html)

This example is a representative configuration assembled from official documentation; it is not an actual deployment case or a verified working configuration. AWS operates the service infrastructure for RDS, MSK, MSK Connect, Lambda, S3, Secrets Manager, and CloudWatch Logs. The customer manages DB logical replication and permissions; connector capacity, plugins, and configuration; topics; the Lambda mapping and function code; credentials; and log retention periods. A configuration in which the customer directly operates MSK Connect's internal worker hosts or the Lambda-managed VPCs is not assumed. The config provider is included in the same plugin ZIP as Debezium, and the worker configuration, execution role permissions, and network reachability to Secrets Manager are prepared. The combination of versions and actual behavior are unverified.
