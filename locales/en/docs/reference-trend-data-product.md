# Publishing and using data products <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E3%83%97%E3%83%AD%E3%83%80%E3%82%AF%E3%83%88%E3%81%AE%E5%85%AC%E9%96%8B%E3%81%A8%E5%88%A9%E7%94%A8 -->

## 1. Scope and trend <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%8B%95%E5%90%91 -->
Package data assets, descriptions, contracts, owners, and access procedures around a business use case so consumers can discover, evaluate, and use them. Gartner's 2025 public announcement highlights easy-to-use data products. This reference uses the announcement, not the full paid report.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->
Producers choose assets suited to the use case and register their description, owner, contractual terms such as update frequency, and an access request path. Consumers discover the product in a catalog, review its contents and terms, and request access. Once approved, they use permissions on the underlying assets. Operators measure actual quality and freshness and manage deviations from expectations.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->
Documenting a contract does not automatically monitor quality or guarantee its terms. Separate catalog visibility from permission to read the data. Define who updates it, permitted uses, how quality is measured, and how access is revoked. Logically grouping assets need not copy their physical data.

## 4. Deployment example: Google Cloud Knowledge Catalog and BigQuery <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bgoogle-cloud-knowledge-catalog-%E3%81%A8-bigquery -->
In the producer project's Knowledge Catalog, add a BigQuery managed table from the same project to the product. The owner sets the description and contract terms and maps a Google Group for access requests. In this example, a user requests access for themselves. When the owner approves the request in the Google Cloud console, the user is added to the mapped Google Group. REST API approval requires adding the user separately. Once the group's table-read permission applies, the user can query from a consumer project where they can create jobs. Automated contract measurements are designed separately.

| Function | Component |
|---|---|
| Data offered | Producer's BigQuery managed table |
| Query execution | BigQuery query job in the consumer project |
| Registration, contract, and access requests | Knowledge Catalog data product |
| Data permissions | Asset-level IAM and the access group |
| Management and use | Product owner and consumer |

[Gartner 2025 announcement](https://www.gartner.com/en/newsroom/press-releases/2025-03-05-gartner-identifies-top-trends-in-data-and-analytics-for-2025), [Google Cloud data products](https://docs.cloud.google.com/knowledge-catalog/docs/data-products-overview), [consumer instructions](https://docs.cloud.google.com/knowledge-catalog/docs/use-data-products), [manage products and access groups](https://docs.cloud.google.com/knowledge-catalog/docs/manage-data-products), and [run BigQuery queries](https://docs.cloud.google.com/bigquery/docs/running-queries).

This example combines documented capabilities. Configuration, authentication, connectivity, and recovery have not been tested in a live environment. The provider runs the infrastructure; the customer manages the data, permissions, and job configuration. Direct access to provider-internal hosts is not assumed.
