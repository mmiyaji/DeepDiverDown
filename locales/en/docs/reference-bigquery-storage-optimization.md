# BigQuery: Capacitor and storage optimization <!-- ddd-anchor:bigquerycapacitor-%E3%81%A8%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%81%AE%E6%9C%80%E9%81%A9%E5%8C%96 -->

Based on official documentation as of November 2026. Points not described in the retrieved documentation are marked "unconfirmed."

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Shows how columnar storage, read pruning via partitioning and clustering, and retention and billing settings interact when tables are stored in BigQuery managed storage. Query execution is covered in [BigQuery: Query execution and slots](reference-bigquery-dremel-slots.md).

## 2. Writes <!-- ddd-anchor:2-%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->
Data is written to tables via batch loads or the Storage Write API. Storage is allocated automatically and replicated across multiple zones. The official documentation states an annual durability of 99.999999999% (a self-reported design value). Stored data is encrypted automatically, and customer-managed keys are also available.

Source: [Overview of BigQuery storage](https://docs.cloud.google.com/bigquery/docs/storage_overview)

## 3. Capacitor
BigQuery uses the columnar Capacitor format, which lets queries read only the columns they reference. Google’s public architecture article describes storing Capacitor-formatted data on Colossus. The current internal file layout was not verified.

Source: [Overview of BigQuery storage](https://docs.cloud.google.com/bigquery/docs/storage_overview)

## 4. Partitioning and clustering <!-- ddd-anchor:4-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%A8%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%AA%E3%83%B3%E3%82%B0 -->
For native tables, a qualifying filter on a partition column such as a date can prune partitions. Clustering supports up to four columns and organizes data into adaptively sized storage blocks based on their values. Predicates on clustering columns can prune blocks; clustering does not guarantee a table-wide sort order. The reduction in bytes read has not been measured here.

Source: [Overview of BigQuery storage](https://docs.cloud.google.com/bigquery/docs/storage_overview)

## 5. Reads <!-- ddd-anchor:5-%E8%AA%AD%E3%81%BF%E5%8F%96%E3%82%8A -->
Query stages read tables in the READ step. How settings that reduce the amount of data read take effect depends on whether the column used in the condition is a partitioning column or a clustering column. The magnitude of the effect is unverified.

Source: [Query plan and timeline](https://docs.cloud.google.com/bigquery/docs/query-plan-explanation)

## 6. Automatic reorganization <!-- ddd-anchor:6-%E8%87%AA%E5%8B%95%E3%81%AE%E5%86%8D%E9%85%8D%E7%BD%AE -->
Google automatically reclusters clustered native tables in the background. For partitioned tables, this happens within each partition and does not consume query capacity. BigQuery Iceberg managed tables document separate optimizations such as adaptive file sizing, automatic clustering, garbage collection, and metadata optimization (see [Iceberg lakehouse](reference-bigquery-lakehouse-iceberg.md)).

## 7. Retention and billing <!-- ddd-anchor:7-%E4%BF%9D%E6%8C%81%E3%81%A8%E8%AA%B2%E9%87%91 -->
For standard native tables, time travel is configurable from two to seven days (default seven) through project defaults and dataset settings. A fixed seven-day fail-safe period follows for emergency recovery; it cannot be queried directly. BigQuery Iceberg managed tables support time travel but not fail-safe. Lakehouse runtime catalog tables use Iceberg snapshot retention settings rather than BigQuery dataset settings. Storage billing is selected per dataset: logical (uncompressed, the default) or physical (compressed). A change takes 24 hours to take effect, and the model cannot be changed again for 14 days. For standard native tables, physical billing charges separately for time travel and fail-safe bytes.

Source: [Overview of BigQuery storage](https://docs.cloud.google.com/bigquery/docs/storage_overview)

## 8. Implementation example: partitioned and clustered managed table <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%AA%E3%83%B3%E3%82%B0%E6%B8%88%E3%81%BF%E3%81%AE%E7%AE%A1%E7%90%86%E8%A1%A8 -->
| Function | Component | Configuration |
|---|---|---|
| Ingestion | Application using the Storage Write API | Writes order rows |
| Table | orders table | Date partitioning, customer ID clustering |
| Columnar files | BigQuery managed storage | Operated by Google; no direct access |
| Read pruning | Query conditions | Filter by date and customer ID |
| Retention and billing | Dataset settings | Time travel period, physical billing |

Users manage table definitions, dataset settings, and IAM. Storage internals and automatic reorganization are operated by Google. The reduction in data read is unverified; this is an example configuration assembled from official documentation.

## 9. Unverified Items <!-- ddd-anchor:9-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->
- Capacitor’s current internal file layout and reclustering timing for a particular workload.
- The behavior of storage write optimization.

## 10. References <!-- ddd-anchor:10-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Overview of BigQuery storage](https://docs.cloud.google.com/bigquery/docs/storage_overview)
- [Query plan and timeline](https://docs.cloud.google.com/bigquery/docs/query-plan-explanation)
- [Storage and compute architecture](https://cloud.google.com/blog/products/bigquery/separation-of-storage-and-compute-in-bigquery)
- [Clustered tables and automatic reclustering](https://docs.cloud.google.com/bigquery/docs/clustered-tables)
- [Time travel and fail-safe](https://docs.cloud.google.com/bigquery/docs/time-travel)
