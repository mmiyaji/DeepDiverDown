# Metadata management in Google Cloud Knowledge Catalog <!-- ddd-anchor:google-cloud-knowledge-catalog-%E3%81%AE%E3%83%A1%E3%82%BF%E3%83%87%E3%83%BC%E3%82%BF%E7%AE%A1%E7%90%86 -->

## 1. Name and migration <!-- ddd-anchor:1-%E5%90%8D%E7%A7%B0%E3%81%A8%E7%A7%BB%E8%A1%8C -->

On April 10, 2026, Dataplex Universal Catalog was renamed Knowledge Catalog. Existing metadata carries over, and Dataplex API, CLI, and IAM identifiers remain in use. The older Data Catalog is a separate service that began a phased shutdown on June 1, 2026. When migrating legacy tag templates or entry groups, check IAM for the corresponding aspect types or entry groups.

[Knowledge Catalog Release Notes](https://docs.cloud.google.com/knowledge-catalog/docs/release-notes)、[Transition from Dataplex Universal Catalog](https://docs.cloud.google.com/knowledge-catalog/docs/transition-dataplex-universal-catalog)、[Transition from Data Catalog](https://docs.cloud.google.com/dataplex/docs/transition-to-dataplex-catalog?hl=en)

## 2. Ingesting entries <!-- ddd-anchor:2-entry-%E3%81%AE%E5%8F%8E%E9%9B%86 -->

Assets such as BigQuery tables are automatically registered in entry groups for their respective Google Cloud services. An entry represents an individual asset. Supported external sources can be ingested through options such as connectors.

[About Metadata in Knowledge Catalog](https://docs.cloud.google.com/knowledge-catalog/docs/metadata-overview)

## 3. Aspects and search <!-- ddd-anchor:3-aspect-%E3%81%A8%E6%A4%9C%E7%B4%A2 -->

An aspect type defines metadata fields and their types. Instances of it, called aspects, can be attached to entries or elements such as columns. For example, add the intended use and operational contact to an analytics table and a classification to a column. Viewing and editing catalog metadata is subject to IAM for the relevant resource.

[About Metadata in Knowledge Catalog](https://docs.cloud.google.com/knowledge-catalog/docs/metadata-overview)、[Manage Aspects and Enrich Metadata](https://docs.cloud.google.com/knowledge-catalog/docs/enrich-entries-metadata)、[Manage Access with IAM](https://docs.cloud.google.com/knowledge-catalog/docs/iam-and-access-control)

## 4. Lineage <!-- ddd-anchor:4-%E3%83%AA%E3%83%8D%E3%83%BC%E3%82%B8 -->

Lineage collected from supported services is associated with assets so you can investigate upstream and downstream dependencies. Check supported sources and collection coverage. The Lakehouse runtime catalog for Lakehouse for Apache Iceberg (formerly BigLake) is Google's recommended managed metastore and provides an Iceberg REST catalog endpoint. The legacy BigLake metastore (classic) is deprecated; only the runtime catalog supports that REST endpoint. Tables registered in the Lakehouse runtime catalog are automatically registered in Knowledge Catalog, which indexes their technical metadata. [Lakehouse runtime catalog integration with Knowledge Catalog](https://docs.cloud.google.com/lakehouse/docs/lakehouse-basics)

[Knowledge Catalog Release Notes](https://docs.cloud.google.com/knowledge-catalog/docs/release-notes)、[About Data Lineage](https://docs.cloud.google.com/knowledge-catalog/docs/about-data-lineage)

## 5. Data products and access groups <!-- ddd-anchor:5-%E3%83%87%E3%83%BC%E3%82%BF%E8%A3%BD%E5%93%81%E3%81%A8%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97 -->

Data products group related assets around a use case. The owner creates an access group and assigns the IAM roles for the relevant assets to principals such as the associated Google group. When the owner approves an individual's request in the console, the user is added to the associated Google group. When approving through the REST API, configure group membership or other applicable access separately. Access to the actual data is evaluated at the connected source, such as BigQuery.

[Manage Access with IAM](https://docs.cloud.google.com/knowledge-catalog/docs/iam-and-access-control)、[About Data Products](https://docs.cloud.google.com/knowledge-catalog/docs/data-products-overview)、[Manage Data Products](https://docs.cloud.google.com/knowledge-catalog/docs/manage-data-products)

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

Use a BigQuery orders table to add an intended use, contact, and column classification to its existing entry and investigate the transformation history. Then approve a request for the orders data product in the console and obtain query access through an access group.

## 7. Implementation example: Knowledge Catalog and BigQuery <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bknowledge-catalogbigquery -->

A Google Cloud example linking a BigQuery orders table to an access group that requires approval.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Data product owner | Data product operator | Manages access groups and metadata in the Google Cloud console. |
| Data consumers | BigQuery user | Requests the data product using an individual identity. |
| Entry Group・Entry・Aspect Type・Aspect | Knowledge Catalog（Entry・Aspect） | Manages the automatically created entry for the BigQuery table and its custom aspects. |
| Lineage | Google Cloud Data Lineage API | Records inputs and outputs for supported BigQuery jobs. |
| Data products and access requests | Knowledge Catalog data product | Manages related assets and access requests. |
| Analytics platform asset | BigQuery table | Stores the orders data in the producer's BigQuery-managed storage and controls reads with asset-level IAM. |
| Groups and asset access | Google groups and IAM roles | Maps users to asset permissions through the access group. |
| Query execution | BigQuery query job | Runs in the consumer project and reads the producer's asset. |

Assign permissions on the relevant supported resources to the group. Membership changes can take time to propagate after console approval. For REST API approval, update group membership separately. In this example the data product and data are in the producer's Google Cloud project, and queries run from the consumer project. The user needs both `bigquery.jobs.create` in the consumer project and data-read permission on the producer's table. [Running BigQuery queries](https://docs.cloud.google.com/bigquery/docs/running-queries).

[About Metadata in Knowledge Catalog](https://docs.cloud.google.com/knowledge-catalog/docs/metadata-overview)、[About Data Lineage](https://docs.cloud.google.com/knowledge-catalog/docs/about-data-lineage)、[Manage Data Products](https://docs.cloud.google.com/knowledge-catalog/docs/manage-data-products)、[Use data products](https://docs.cloud.google.com/knowledge-catalog/docs/use-data-products)

Google Cloud operates the underlying Knowledge Catalog and BigQuery services. The producer manages the data product, entries, aspects, data, and IAM. The consumer runs BigQuery jobs with permissions in the consumer project. A Google group represents membership and an IAM principal, not a compute service within a project. When approving through REST, update group membership separately. This configuration combines published documentation; neither the setup nor its specific permissions have been tested in operation. [BigQuery query jobs](https://docs.cloud.google.com/bigquery/docs/running-queries), [Data products](https://docs.cloud.google.com/knowledge-catalog/docs/manage-data-products)
