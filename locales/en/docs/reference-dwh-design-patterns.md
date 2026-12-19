# Choosing DWH design patterns <!-- ddd-anchor:dwh-%E8%A8%AD%E8%A8%88%E3%83%91%E3%82%BF%E3%83%BC%E3%83%B3%E3%81%AE%E9%81%B8%E3%81%B3%E6%96%B9 -->

## 1. Compare the same scenario <!-- ddd-anchor:1-%E5%90%8C%E3%81%98%E9%A1%8C%E6%9D%90%E3%81%A7%E6%AF%94%E8%BC%83%E3%81%99%E3%82%8B -->

Use orders, products, customers, and returns throughout. You can combine data layers, enterprise integration methods, mart models, and physical structures for querying. Start by defining the metrics, fact grain, and need for history. Open each component to see its detailed diagram.

## 2. Choosing preparation and integration patterns <!-- ddd-anchor:2-%E6%95%B4%E5%82%99%E7%B5%B1%E5%90%88%E3%81%AE%E9%81%B8%E3%81%B3%E6%96%B9 -->

| Goal | Pattern | What to evaluate |
|---|---|---|
| Keep the raw data and improve its quality in stages | [Medallion architecture](reference-medallion.md) | Which layer can serve as the starting point for reprocessing |
| Integrate shared enterprise data and derive marts | [Inmon CIF](reference-dwh-inmon-cif.md) | Responsibilities of the integrated EDW and purpose-specific marts |
| Retain keys and history across sources | [Data Vault](reference-dwh-data-vault.md) | Hubs, Links, Satellites, and downstream business rules |
| Expand across business areas using shared analytical dimensions | [Kimball bus](reference-dwh-kimball-bus.md) | Conformed dimensions and drill-across |

## 3. Choosing analytical models <!-- ddd-anchor:3-%E5%88%86%E6%9E%90%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E9%81%B8%E3%81%B3%E6%96%B9 -->

| Goal | Pattern | What to evaluate |
|---|---|---|
| Aggregate facts by descriptive attributes | [Star schema](reference-dwh-star-schema.md) | Grain and relationships between facts and dimensions |
| Make dimension hierarchies explicit | [Snowflake schema](reference-dwh-snowflake-schema.md) | Where changes are managed and how many joins are needed |
| Reproduce aggregates as they were at the time | [SCD](reference-dwh-slowly-changing-dimensions.md) | Type 1 versus Type 2 and the key in effect at event time |
| Record business events, daily states, or process milestones | [Fact table types](reference-dwh-fact-table-types.md) | Transaction, periodic snapshot, and accumulating snapshot |
| Reduce joins in routine reporting | [Wide tables](reference-dwh-wide-table.md) | Grain and row count when flattening or nesting |

## 4. Serving and recomputation <!-- ddd-anchor:4-%E9%85%8D%E4%BF%A1%E3%81%A8%E5%86%8D%E8%A8%88%E7%AE%97 -->

Use [aggregate tables and a semantic layer](reference-dwh-aggregate-tables.md) to explore shared metric definitions and physical rollups for performance. Check freshness, double counting, fallback to detail, and recomputation when data arrives late.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Deliver shared order metrics to BI** — Set the preparation layers and identify the date and product dimensions shared by orders and returns. → Set the fact grain and decide which metrics require historical attributes. → Publish frequently used metrics and check which grains can be served by pre-aggregated data.
- **Compare multi-source integration and marts** — Compare how the same order data is handled by an integrated EDW and a history-oriented Vault. → Identify business rules and grains for analytical marts. → Consider separating hierarchies or using wide tables for routine delivery as appropriate.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kimball Group dimensional modeling techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- [Databricks medallion architecture](https://docs.databricks.com/aws/en/lakehouse/medallion)
- [Bill Inmon's CIF and Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf)
- [Data Vault Alliance](https://datavaultalliance.com/engineering/data-vault-2-0-an-introduction/)
- [BigQuery nested and repeated columns](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested)
- [dbt Semantic Layer](https://docs.getdbt.com/docs/use-dbt-semantic-layer/sl-architecture)

## 5. Implementation example: comparing DWH designs in BigQuery <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-%E3%81%AE-dwh-%E8%A8%AD%E8%A8%88%E6%AF%94%E8%BC%83%E7%92%B0%E5%A2%83 -->

Use synthetic order CSVs and line items as shared inputs, and create SQL artifacts in separate datasets for each pattern. The table layouts are alternatives, not a single intended production path.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Orders, products, customers, and returns | BigQuery lab_input dataset | Register the order, product, customer, and return tables used for comparison. |
| Medallion architecture | lab_layers dataset | Separate raw, validated, and business-level aggregate tables by stage. |
| Inmon CIF | lab_cif dataset | Build published sales and accounting views from normalized, integrated tables. |
| Data Vault | lab_vault dataset | Create Hubs, Links, and Satellites, as well as derived business structures and published views. |
| Kimball bus and star schema | Dimensions and facts in lab_dimensional | Reuse conformed dimensions for orders and returns, and inspect the order-line star schema. |
| Snowflake schema | Product and category tables in lab_hierarchy | Compare a separate category table with the star schema. |
| SCD | Customer history table in lab_history | Look up customer attributes as of a point in time using validity intervals and surrogate keys. |
| Fact table types | Event, daily snapshot, and progress tables in lab_grain | Create and compare different fact grains for different purposes. |
| Wide tables | Flattened and nested tables in lab_wide | Compare row counts and double counting at the order-line and order grains. |
| Pre-aggregation and metric definitions | Daily rollups and published views in lab_rollup | Compare daily rollup results against order-line results. |
| BI and business reports | BigQuery SQL comparison results | Record results for the same input range and aggregate metrics. |

Set up separate datasets for each candidate and check fact grain and amounts on the same input and order dates. Add shipping history or pre-aggregation if a candidate needs it. Separate BigQuery-specific choices in this comparison from each pattern's logical structure.

Create a Cloud Storage bucket and BigQuery datasets in the same location in a Google Cloud project. Run a load job to import synthetic CSVs into native tables in `lab_input`. Use BigQuery GoogleSQL jobs to create tables, views, and reconciliation results. For recurring runs, use scheduled queries in BigQuery Data Transfer Service and specify a service account with read access to the shared input and write access to the comparison datasets. Review the results in BigQuery Studio.

- [Load CSV data from Cloud Storage into BigQuery](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [Scheduled queries in BigQuery](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)

Sources: [Kimball Group dimensional modeling techniques](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/), [Databricks medallion architecture](https://docs.databricks.com/aws/en/lakehouse/medallion), [Bill Inmon's CIF and Data Warehousing 2.0](https://www.embarcadero.com/images/dm/technical-papers/bill-inmon-data-warehousing-2-0-whitepaper.pdf), [Data Vault Alliance](https://datavaultalliance.com/engineering/data-vault-2-0-an-introduction/), [BigQuery nested and repeated columns](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested), [dbt Semantic Layer](https://docs.getdbt.com/docs/use-dbt-semantic-layer/sl-architecture), [Creating BigQuery datasets](https://docs.cloud.google.com/bigquery/docs/datasets), [BigQuery logical views](https://docs.cloud.google.com/bigquery/docs/views-intro)

Google operates the infrastructure for the managed BigQuery and Cloud Storage services. Users configure projects, datasets, SQL, schedules, service accounts, and IAM permissions. Users do not operate the internal SQL job workers directly. The datasets are logical units for comparison, not separate BigQuery services. This example combines official documentation; neither the comparison SQL nor its results have been verified in a live run. [BigQuery overview](https://docs.cloud.google.com/bigquery/docs/introduction)
