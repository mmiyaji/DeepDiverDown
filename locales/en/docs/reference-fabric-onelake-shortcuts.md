# Microsoft Fabric: OneLake and shortcuts <!-- ddd-anchor:microsoft-fabriconelake-%E3%81%A8%E3%82%B7%E3%83%A7%E3%83%BC%E3%83%88%E3%82%AB%E3%83%83%E3%83%88 -->

Based on official documentation as of November 2026.

## 1. What is a shortcut? <!-- ddd-anchor:1-%E3%82%B7%E3%83%A7%E3%83%BC%E3%83%88%E3%82%AB%E3%83%83%E3%83%88%E3%81%A8%E3%81%AF -->

A OneLake shortcut exposes another storage location as a folder. Deleting the shortcut object requires write permission on the shortcut side, not delete permission at the target, and leaves source data intact. Deleting a file or folder through the shortcut is different: if the required permissions exist on both the shortcut and target sides, the operation deletes the source data. Moving, renaming, or deleting the target can break the shortcut.

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 2. Shortcut placement in Tables and Files <!-- ddd-anchor:2-tables-%E3%81%A8-files-%E3%81%A7%E3%81%AE%E7%BD%AE%E3%81%8D%E6%96%B9 -->

In a lakehouse, shortcuts in Tables can be placed only at the top level. If the target is in a supported format such as Delta, the lakehouse recognizes it as a table and automatically synchronizes its schema. In Files, shortcuts can be placed at any level, support any format, and do not trigger table discovery. Create shortcuts through the Fabric portal or the REST API.

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 3. Internal shortcuts and readers <!-- ddd-anchor:3-%E5%86%85%E9%83%A8%E3%82%B7%E3%83%A7%E3%83%BC%E3%83%88%E3%82%AB%E3%83%83%E3%83%88%E3%81%A8%E8%AA%AD%E3%81%BF%E6%89%8B -->

An internal shortcut points to another location in OneLake. Within a tenant, it normally passes through the caller’s identity, but the creator can choose delegation through a configured connection identity. Cross-tenant internal OneLake shortcuts are in public preview and always use delegated authentication. Separately, reads in Direct Lake on SQL or T-SQL delegated identity mode send the calling item owner’s identity to the target rather than the caller’s. Applicable OneLake security roles still determine what the caller can see. This read path does not grant write or delete permission. Supported data formats vary by engine; clients outside Fabric can use supported OneLake APIs.

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)、[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 4. External shortcuts and connections <!-- ddd-anchor:4-%E5%A4%96%E9%83%A8%E3%82%B7%E3%83%A7%E3%83%BC%E3%83%88%E3%82%AB%E3%83%83%E3%83%88%E3%81%A8%E6%8E%A5%E7%B6%9A -->

External sources include S3, S3-compatible storage, ADLS Gen2, Azure Blob Storage, Dataverse, Google Cloud Storage, OneDrive, and SharePoint. Supported on-premises targets use a data gateway. External shortcuts use delegated access through a connection, and associating the connection requires permission to use it. The Iceberg route exposes qualifying tables on supported storage through virtual Delta metadata; it is not a universal standalone REST target. Check the official documentation for availability and supported versions for each source.

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 5. Caching and limits <!-- ddd-anchor:5-%E3%82%AD%E3%83%A3%E3%83%83%E3%82%B7%E3%83%A5%E3%81%A8%E5%88%B6%E9%99%90 -->

Caching is available for shortcuts to S3, S3-compatible storage, GCS, and supported gateway sources and can reduce cross-cloud egress costs. Retention is 1–28 days, and files over 1 GB are not cached. Access resets retention; when the source has a newer version, OneLake reads from the source and refreshes the cache. Key limits are 100,000 shortcuts per item, 100 distinct connections referenced by external shortcuts per item, 10 shortcuts per path, and 5 direct links in a chain. Writing or deleting through a shortcut requires the permissions for that operation on both the shortcut side and the target side.

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 6. Implementation example: A lakehouse that references ADLS and S3 <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-adls-%E3%81%A8-s3-%E3%82%92%E5%8F%82%E7%85%A7%E3%81%99%E3%82%8B-lakehouse -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Readers | Spark notebook and SQL analytics endpoint | Spark reads files and tables; the SQL endpoint reads registered tables |
| Lakehouse | Fabric Lakehouse | Tables and Files |
| Shortcut in Tables | Points to Delta data in ADLS Gen2 | Recognized as a table |
| Shortcut in Files | Points to an S3 bucket | Read as files |
| Connection | Fabric connection | ADLS and S3 credentials |
| Cache | Workspace settings | Retention of 1–28 days |
| External storage | ADLS Gen2 in Azure and S3 in AWS | Belong to the customer’s accounts |

This representative setup combines official sources; it is not a tested deployment or customer case study. The Fabric workspace is in the Fabric boundary, ADLS is in Azure, and S3 is in AWS. The S3 bucket is not part of Fabric; it is a service in the customer’s AWS account.

- [OneLake shortcut security](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcut-security)
- [OneLake shortcut creation REST API](https://learn.microsoft.com/en-us/rest/api/fabric/core/onelake-shortcuts/create-shortcut)
- [Use Iceberg tables with OneLake](https://learn.microsoft.com/en-us/fabric/onelake/onelake-iceberg-tables)
