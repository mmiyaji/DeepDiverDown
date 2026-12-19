# Publishing and subscribing to data in Amazon DataZone <!-- ddd-anchor:amazon-datazone-%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E5%85%AC%E9%96%8B%E3%81%A8%E8%B3%BC%E8%AA%AD -->

## 1. DataZone and Amazon SageMaker Catalog <!-- ddd-anchor:1-datazone-%E3%81%A8-amazon-sagemaker-catalog -->

Amazon DataZone organizes asset publishing, discovery, and subscriptions around domains and projects. Amazon SageMaker Catalog is built on DataZone and integrated into the SageMaker Unified Studio experience. This diagram shows the DataZone portal workflow.

[AWS Reference Architecture: Building a Unified Catalog with Amazon DataZone](https://docs.aws.amazon.com/reference-architecture-diagrams/latest/data-analytics/unified-catalog-datazone.html)、[Amazon SageMaker vs Amazon DataZone](https://docs.aws.amazon.com/datazone/latest/userguide/sagemaker-datazone.html)

## 2. Inventory and publishing <!-- ddd-anchor:2-%E3%82%A4%E3%83%B3%E3%83%99%E3%83%B3%E3%83%88%E3%83%AA%E3%81%A8%E5%85%AC%E9%96%8B -->

The producer project imports metadata from sources such as AWS Glue Data Catalog into its project inventory. It adds descriptions and glossary terms, then publishes the asset to the business data catalog so users in the domain can find it. The actual asset data stays in the connected source.

[AWS Reference Architecture: Building a Unified Catalog with Amazon DataZone](https://docs.aws.amazon.com/reference-architecture-diagrams/latest/data-analytics/unified-catalog-datazone.html)、[Data Discovery, Subscription, and Consumption](https://docs.aws.amazon.com/datazone/latest/userguide/discover-subscribe-consume-data.html)

## 3. Subscription requests and decisions <!-- ddd-anchor:3-%E8%B3%BC%E8%AA%AD%E7%94%B3%E8%AB%8B%E3%81%A8%E5%88%A4%E6%96%AD -->

A consumer finds a published asset and submits a subscription request specifying the consuming project and the intended use. The producer-side asset owner approves or rejects it. After approval, fulfillment proceeds according to the asset type.

[Data Discovery, Subscription, and Consumption](https://docs.aws.amazon.com/datazone/latest/userguide/discover-subscribe-consume-data.html)

## 4. Granting access to managed and unmanaged assets <!-- ddd-anchor:4-%E7%AE%A1%E7%90%86%E5%AF%BE%E8%B1%A1%E3%81%A8%E9%9D%9E%E7%AE%A1%E7%90%86%E5%AF%BE%E8%B1%A1%E3%81%AE%E6%A8%A9%E9%99%90%E4%BB%98%E4%B8%8E -->

DataZone can fulfill access grants for Lake Formation-managed Glue tables and supported Redshift tables and views. For example, it applies the grant for a Glue table in Lake Formation, enabling the target environment to use it from Athena. For unmanaged assets, an external process can receive the approval event from EventBridge, grant access at the source, and report the outcome.

[Data Discovery, Subscription, and Consumption](https://docs.aws.amazon.com/datazone/latest/userguide/discover-subscribe-consume-data.html)、[Grant Access to Unmanaged Assets](https://docs.aws.amazon.com/datazone/latest/userguide/grant-access-to-unmanaged-asset.html)

## 5. Collecting lineage <!-- ddd-anchor:5-%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8%E3%81%AE%E5%8F%8E%E9%9B%86 -->

Supported AWS Glue and Redshift integrations or OpenLineage-compatible events associate transformation inputs and outputs with assets. Producers can explore lineage from the inventory or published assets, and consumers can start from published assets.

[Data Lineage in Amazon DataZone](https://docs.aws.amazon.com/datazone/latest/userguide/datazone-data-lineage.html)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

“Publish a Glue asset and query it in Athena” follows the orders table from ingestion through fulfillment of the managed grant. “Fulfill an unmanaged subscription” shows an external handler receiving the approval and granting access at the source.

## 7. Implementation example: DataZone data lake environments <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bdatazone-%E3%81%AE%E3%83%87%E3%83%BC%E3%82%BF%E3%83%AC%E3%82%A4%E3%82%AF%E7%92%B0%E5%A2%83 -->

This example creates environments for the producer and subscriber projects with the DataZone DefaultDataLake blueprint. It also shows the notification path for unmanaged assets.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Producer project and owner | DataZone producer project | Publishes assets and reviews subscription requests. |
| Subscriber project | DataZone subscriber project | Has an environment where subscribed data can be used. |
| Project inventory, business data catalog, subscriptions, and fulfillment | Amazon DataZone (domain and portal) | Manages inventory, the published catalog, and subscription status in one domain. |
| Approval event delivery | Amazon EventBridge | Delivers approval events for unmanaged assets. |
| Source table catalog | AWS Glue Data Catalog | Registers the Lake Formation-managed orders table. |
| Underlying orders data | Amazon S3 | Stores the producer's orders files; the table location is registered in Glue Data Catalog. |
| OpenLineage-enabled job | AWS Glue Spark ETL | Emits OpenLineage events in supported versions. |
| Data lake access control | AWS Lake Formation | Grants data access to the subscriber. |
| Subscriber environment and query engine | Amazon Athena workgroup | The subscriber environment queries the table after access is granted. |
| External handler and unmanaged source | External subscription handler | Updates source permissions based on the approval event. |
| Added by the implementation | DefaultDataLake blueprint | Configures the Glue Manage Access role and the data lake environment. |

In this example, the producer and subscriber environments are in the same AWS account and Region. The producer's Glue Spark ETL job writes order files to S3. The subscriber's Athena workgroup reads the S3 files for the table authorized through Lake Formation. The S3 node shows where the input table is stored.

The Glue Manage Access role configured with the blueprint needs permission to work with Lake Formation and Glue. For unmanaged assets, an external owner or implementation receives the EventBridge event and handles the grant.

[AWS Reference Architecture: Building a Unified Catalog with Amazon DataZone](https://docs.aws.amazon.com/reference-architecture-diagrams/latest/data-analytics/unified-catalog-datazone.html)、[Grant Access to Unmanaged Assets](https://docs.aws.amazon.com/datazone/latest/userguide/grant-access-to-unmanaged-asset.html)、[Data Lineage in Amazon DataZone](https://docs.aws.amazon.com/datazone/latest/userguide/datazone-data-lineage.html)、[Amazon DataZone built-in blueprints](https://docs.aws.amazon.com/datazone/latest/userguide/working-with-blueprints.html)

Projects are operating units in DataZone, distinct from individuals. AWS operates the underlying DataZone, Glue, Athena, EventBridge, and Lambda services; the customer configures projects, blueprints, IAM roles, S3 data, jobs, and permissions. This example uses a customer-implemented Lambda function that reacts to EventBridge events, updates source permissions, and reports the grant status for unmanaged assets. It does not directly control AWS internal infrastructure. This integration combines published documentation and has not been tested in operation. [AWS shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html), [EventBridge and Lambda](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-run-lambda-schedule.html)
