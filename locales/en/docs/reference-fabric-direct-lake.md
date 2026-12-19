# Microsoft Fabric: Direct Lake and Power BI <!-- ddd-anchor:microsoft-fabricdirect-lake-%E3%81%A8-power-bi -->

Based on official documentation as of November 2026.

## 1. What is Direct Lake? <!-- ddd-anchor:1-direct-lake-%E3%81%A8%E3%81%AF -->

Direct Lake is a table storage mode for Power BI semantic models that loads the required columns from OneLake Delta tables into memory. Import copies data for the model. In Direct Lake, refresh instead frames the model by updating the metadata that identifies the files it references. This typically takes a few seconds according to Microsoft, not a guaranteed duration; refresh can also fail.

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 2. Query flow <!-- ddd-anchor:2-%E3%82%AF%E3%82%A8%E3%83%AA%E3%81%AE%E6%B5%81%E3%82%8C -->

Interactions with a report generate DAX queries sent to the semantic model. The VertiPaq engine processes queries in Direct Lake and Import modes. DirectQuery sends queries to the original data source.

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 3. Column loading and memory <!-- ddd-anchor:3-%E5%88%97%E3%81%AE%E8%AA%AD%E3%81%BF%E8%BE%BC%E3%81%BF%E3%81%A8%E3%83%A1%E3%83%A2%E3%83%AA -->

Only the columns needed for a query are loaded into memory. This lets a model work even when the volume of data exceeds the capacity’s memory limit, though increased paging can slow queries down.

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 4. Framing and the two modes <!-- ddd-anchor:4-%E3%83%95%E3%83%AC%E3%83%BC%E3%83%9F%E3%83%B3%E3%82%B0%E3%81%A8%E4%BA%8C%E3%81%A4%E3%81%AE%E3%83%A2%E3%83%BC%E3%83%89 -->

Framing checks the latest Delta log and updates the referenced files. With automatic updates enabled, detected changes trigger framing. Direct Lake on OneLake can use Delta tables from multiple supported Fabric sources. It does not use a SQL analytics endpoint or fall back to DirectQuery. RLS defined only on the SQL endpoint does not apply; check the configured OneLake access controls and semantic-model security. Direct Lake on SQL uses the SQL analytics endpoint of a single supported Fabric data source (a Lakehouse or Warehouse in this example) for table discovery and permission checks. If a non-materialized SQL view or SQL-side RLS prevents a normal Direct Lake read, the affected query can use DirectQuery against that endpoint when fallback is allowed; otherwise it fails. See [OneLake and shortcuts](reference-fabric-onelake-shortcuts.md) for identity handling.

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 5. Capacity guardrails <!-- ddd-anchor:5-%E5%AE%B9%E9%87%8F%E3%81%AE%E3%82%AC%E3%83%BC%E3%83%89%E3%83%AC%E3%83%BC%E3%83%AB -->

Direct Lake requires a Fabric capacity license. For F2–F32, the per-table limits are 1,000 Parquet files, 1,000 row groups, and 300 million rows, with higher limits from F64. The on-disk model-size limit is model-wide. Max Memory limits how much data can be paged in and is separate from these guardrails; increased paging can reduce performance. When a hard guardrail is exceeded, Direct Lake on OneLake refresh fails and the model cannot be queried. Direct Lake on SQL falls back to DirectQuery only where fallback is allowed. Legacy Power BI Premium P SKUs are being retired; use F SKUs for new deployments.

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)、[Fabric licenses and capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses)

## 6. Implementation example: View a lakehouse sales table in Direct Lake <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8B-lakehouse-%E3%81%AE%E5%A3%B2%E4%B8%8A%E3%83%86%E3%83%BC%E3%83%96%E3%83%AB%E3%82%92-direct-lake-%E3%81%A7%E8%A6%8B%E3%82%8B -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Report | Power BI | Connect to the semantic model |
| Model | Direct Lake semantic model | Reference the Delta table |
| Query processing | VertiPaq | Columns in memory |
| Data | Lakehouse Tables in OneLake | Delta Parquet |
| Refresh | Framing | Update file references |
| Switch to DirectQuery | DirectQuery fallback | On SQL only |
| Limit | F SKU guardrails | Depends on capacity size |

This representative setup combines official sources; it is not a tested deployment or customer case study. Users manage workspaces, capacity, models, permissions, and Delta table optimization. They do not operate internal VertiPaq hosts. Direct Lake on OneLake became generally available in March 2026. In December 2026, User Context calculated columns also became generally available. Direct Lake on OneLake evaluates these columns at query time. It does not support Standard calculated columns, and this announcement does not establish general availability for calculated tables.

- [How Direct Lake works](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-how-it-works)
- [Direct Lake security](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-manage)
- [Direct Lake on OneLake GA announcement](https://community.fabric.microsoft.com/blog/fbc_pbiupdatesblog/power-bi-march-2026-feature-summary/5173928)
- [December 2026 Power BI feature summary](https://community.fabric.microsoft.com/blog/fbc_pbiupdatesblog/power-bi-december-2026-feature-summary/5452242)
