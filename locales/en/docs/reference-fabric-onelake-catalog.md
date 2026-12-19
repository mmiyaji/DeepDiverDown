# Discovering and governing data with Microsoft Fabric OneLake catalog <!-- ddd-anchor:microsoft-fabric-onelake-catalog-%E3%81%AE%E7%99%BA%E8%A6%8B%E3%81%A8%E3%82%AC%E3%83%90%E3%83%8A%E3%83%B3%E3%82%B9 -->

## 1. What OneLake catalog does <!-- ddd-anchor:1-onelake-catalog-%E3%81%AE%E4%BD%8D%E7%BD%AE%E4%BB%98%E3%81%91 -->

OneLake catalog is the entry point for data discovery and governance in Fabric. Explore discovers assets, Govern shows governance posture, and Secure displays and configures roles. Microsoft has announced that it is consolidating Purview Data Governance capabilities in Fabric. This diagram covers Fabric items; when migrating from an existing Purview environment, verify support for every source and capability you need.

[OneLake Catalog Overview](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview)、[Microsoft Data Governance Strategy Update](https://learn.microsoft.com/partner-center/announcements/2026-november#update-on-the-microsoft-data-governance-strategy)

## 2. Explore and item details <!-- ddd-anchor:2-explore-%E3%81%A8%E3%82%A2%E3%82%A4%E3%83%86%E3%83%A0%E8%A9%B3%E7%B4%B0 -->

In Explore, narrow the list of Fabric items and use their details to inspect upstream and downstream lineage, endorsements, sensitivity, and more. When the admin settings permit it and owners make content discoverable, users without access can request it from search results. Visible details and actions depend on item type and permissions.

[OneLake Catalog Overview](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview)、[OneLake Catalog Item Details](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-item-details)、[Discovery Admin Settings](https://learn.microsoft.com/en-us/fabric/admin/service-admin-portal-discovery)

## 3. Govern and domains <!-- ddd-anchor:3-govern-%E3%81%A8%E3%83%89%E3%83%A1%E3%82%A4%E3%83%B3 -->

Govern provides access to domains, endorsements, metadata scans, policies, and other settings. Administrators can review domain and workspace posture and consider recommended governance actions. Govern became generally available in September 2026; this reference describes it as of November 2026.

[OneLake Catalog Overview](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview)、[Govern Your Fabric Data](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-govern)、[What's New in Fabric](https://learn.microsoft.com/fabric/fundamentals/whats-new)

## 4. Secure and query-time authorization <!-- ddd-anchor:4-secure-%E3%81%A8%E3%82%AF%E3%82%A8%E3%83%AA%E6%99%82%E3%81%AE%E8%AA%8D%E5%8F%AF -->

Secure shows workspace and OneLake security roles. Which permissions you can inspect or configure for other users depends on your role. Supported engines enforce OneLake row and column security. User identity access mode for the SQL analytics endpoint is generally available. Third-party engine integration and the Table Read API are documented as public preview and require supported items and authorized integration.

[Secure Your Fabric Data](https://learn.microsoft.com/en-us/fabric/governance/secure-your-data)、[Read Data Secured with OneLake Security](https://learn.microsoft.com/en-us/fabric/onelake/security/read-secured-data)

## 5. How to Read the Scenario <!-- ddd-anchor:5-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

“Inspect the upstream of a certified report” uses Explore to check endorsement and lineage. “Read restricted data” manages workspace and item permissions, and shows a supported engine enforcing row and column restrictions at query time.

## 6. Implementation example: OneLake and the SQL analytics endpoint <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bonelakesql-%E5%88%86%E6%9E%90%E3%82%A8%E3%83%B3%E3%83%89%E3%83%9D%E3%82%A4%E3%83%B3%E3%83%88 -->

Use OneLake catalog to find a Fabric lakehouse and related reports and apply fine-grained permissions at query time.

| Function | Component | Deployment and configuration |
| --- | --- | --- |
| Data consumers | Analyst looking for reports | Checks endorsement, upstream lineage, and terms of use. |
| Administrator or owner | Fabric workspace administrator | Configures endorsements and user permissions. |
| Asset discovery, governance posture, and access management | OneLake catalog (Explore / Govern / Secure) | A single entry point for discovery, governance posture, and role management. |
| Analytics asset | Power BI report | An analytics item discoverable in the catalog. |
| Underlying data | Lakehouse Delta tables in OneLake | The tables belong to a workspace lakehouse and store data files and Delta logs in OneLake. |
| Domains and workspaces | Fabric domains and workspaces | Scope for organizing items and applying workspace roles. |
| Data access roles | OneLake Security | Maps access to table rows and columns to Microsoft Entra identities. |
| Supported query engine | SQL analytics endpoint | Runs queries with the effective permissions of the user's identity. |
| Added by the implementation | Microsoft Entra ID | Authenticates user and group identities. |

This example selects user identity access mode for the SQL analytics endpoint. The signed-in user's OneLake roles govern reads from lakehouse tables. Connecting also requires Read permission on the associated Fabric item, and lakehouse table writes are not supported through the endpoint. Delegated identity mode is separate: it connects to OneLake as the workspace or item owner, while SQL permissions govern users' table access. [SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint), [OneLake security for the SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/onelake/security/sql-analytics-endpoint-onelake-security). Authorized external engine integration is in public preview.

[OneLake Catalog Overview](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-overview)、[OneLake Catalog Item Details](https://learn.microsoft.com/en-us/fabric/governance/onelake-catalog-item-details)、[Secure Your Fabric Data](https://learn.microsoft.com/en-us/fabric/governance/secure-your-data)、[Read Data Secured with OneLake Security](https://learn.microsoft.com/en-us/fabric/onelake/security/read-secured-data)、[OneLake security overview](https://learn.microsoft.com/en-us/fabric/onelake/security/fabric-onelake-security)

Fabric uses the tenant's capacity for SQL compute, and OneLake stores lakehouse files. Customers configure workspaces, capacity, items, OneLake Security roles, and access mode, but do not directly operate Fabric compute or storage nodes. Microsoft Entra identities and Fabric workspaces are separate administration scopes. SQL endpoint access also requires the item's Read permission. This illustrative configuration and its permissions were not tested. [Fabric capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses), [OneLake SQL security](https://learn.microsoft.com/en-us/fabric/onelake/security/sql-analytics-endpoint-onelake-security)
