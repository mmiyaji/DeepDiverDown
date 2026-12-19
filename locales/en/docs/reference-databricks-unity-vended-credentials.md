# Databricks Unity Catalog: Temporary credentials for external engines <!-- ddd-anchor:databricks-unity-catalog%E5%A4%96%E9%83%A8%E3%82%A8%E3%83%B3%E3%82%B8%E3%83%B3%E3%81%B8%E3%81%AE%E4%B8%80%E6%99%82%E8%AA%8D%E8%A8%BC -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Traces how an external engine gets temporary credentials from Unity Catalog and accesses a managed table. This illustrative model combines official documentation; it is not an actual deployment or customer case study.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **External engine**: A compatible external engine authenticates and requests access to a table.
- **Authentication and authorization**: Check the principal’s privileges and the external-access settings.
- **Table resolution**: Provide information about the requested table through a supported API.
- **Short-lived credentials**: Issue temporary storage credentials for the requested table or operation.
- **Credential renewal**: Supported clients renew the credentials during long-running operations.
- **Metadata and data**: The engine uses the credentials to access files in cloud storage.
- **Write coordination**: External writes to supported managed Delta tables require coordination through catalog commits.

## 3. Processing flow <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. Authenticate the external engine, check its privileges, and return temporary credentials.
2. Access storage directly; supported clients renew credentials before expiry.
3. Creating or writing managed Delta tables externally through the Unity REST API requires catalog commits to be enabled for the table and a compatible Delta client.

Unity Catalog checks the principal’s privileges and requested operation, then issues short-lived credentials for the table or path. Verify network reachability for the client and storage, required privileges such as EXTERNAL USE SCHEMA, and supported table and client combinations. Direct file write access cannot replace catalog commits for external writes to managed Delta.

## 4. Considerations <!-- ddd-anchor:4-%E7%95%99%E6%84%8F%E7%82%B9 -->

Support varies by table format, operation, and client. Tables subject to row filters or column masks are excluded from credential vending for direct file access. Cross-engine ABAC reads from supported external clients take a separate path: Databricks serverless compute applies the policies and returns the permitted results. This does not authorize direct file access or writes. For creating and writing managed Delta tables externally through the Unity REST API, Databricks documents Spark 4.0 or 4.1, Unity Catalog’s Spark connector 0.5.0 or later, and Delta Spark 4.3.0 or later. On the Databricks side, Runtime 16.4 or later is required to create, read, or write managed tables with catalog commits enabled, and 18.0 or later to enable or disable catalog commits on an existing table. Do not apply these version requirements to writes through Iceberg REST.

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

This conceptual example has a compatible external Iceberg engine authenticate to Unity Catalog, receive temporary credentials, and read a managed Iceberg table on S3 in the customer’s AWS account. The managed Delta commit step in the table is a separate note about external writes to a different format, not part of this Iceberg read path. Verify external access settings, required privileges, and client support first. This combination has not been tested.

| Function | Component |
| --- | --- |
| External engine | External Spark / Iceberg engine |
| Authentication and authorization | Unity Catalog |
| Table resolution | Unity / Iceberg REST API |
| Short-lived credentials | credential vending |
| Credential renewal | Renewal by a supported client |
| Metadata and data | Table in customer S3 |
| Write coordination | catalog commits (external writes to managed Delta) |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Unity Catalog credential vending](https://docs.databricks.com/aws/en/external-access/credential-vending)
- [Unity Catalog Open APIs](https://www.databricks.com/blog/expanded-interoperability-unity-catalog-open-apis)
- [Unity Catalog managed storage](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)

- [Access Databricks tables from Delta clients](https://docs.databricks.com/aws/en/external-access/unity-rest)
- [Databricks cross-engine ABAC](https://docs.databricks.com/aws/en/external-access/cross-engine-abac)
- [Access Databricks tables from Apache Iceberg clients](https://docs.databricks.com/aws/en/external-access/iceberg)
