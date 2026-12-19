# BigQuery: Query execution and slots <!-- ddd-anchor:bigquery%E3%82%AF%E3%82%A8%E3%83%AA%E5%AE%9F%E8%A1%8C%E3%81%A8%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88 -->

Based on official documentation as of November 2026. The sources reviewed here do not give performance figures, so none are included.

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Describes the flow in which a query job is broken down into stages, executed in parallel on slots, and allocated slots through reservations and the scheduler. Storage formats are covered in [BigQuery: Capacitor and storage optimization](reference-bigquery-storage-optimization.md).

## 2. Jobs and query plans <!-- ddd-anchor:2-%E3%82%B8%E3%83%A7%E3%83%96%E3%81%A8%E3%82%AF%E3%82%A8%E3%83%AA%E8%A8%88%E7%94%BB -->
A query plan lists stages, each containing steps such as READ, FILTER, AGGREGATE, and JOIN. Stage status can be PENDING, RUNNING, COMPLETE, FAILED, or CANCELLED. BigQuery can change the plan during execution. REPARTITION or COALESCE steps can appear depending on skew in shuffled data or the number of small buckets.

Source: [Query plan and timeline](https://docs.cloud.google.com/bigquery/docs/query-plan-explanation)

## 3. Slots <!-- ddd-anchor:3-%E3%82%B9%E3%83%AD%E3%83%83%E3%83%88 -->
A slot is a virtual unit of compute that executes jobs such as SQL queries. Users cannot directly specify the number of slots a single query uses. There are two pricing models: on-demand (per TiB processed, with a cap on the number of slots that can be used concurrently) and capacity-based pricing (reservations).

Source: [Understand slots](https://docs.cloud.google.com/bigquery/docs/slots)

## 4. Reservations and autoscaling <!-- ddd-anchor:4-%E4%BA%88%E7%B4%84%E3%81%A8%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AB -->
Baseline slots are capacity continuously allocated and billed to the reservation, not a fixed allotment for an individual query. When needed, BigQuery autoscales in multiples of 50 slots after using available baseline slots and idle slots if sharing is enabled. Billing is based on the added capacity, not the number of slots actually used. Standard autoscaling is billed per second, with a one-minute minimum for retaining and billing an increase. Enabling fluid scaling on a reservation lets capacity adjust from second to second in the same increments of 50 slots, with no one-minute minimum. During regional contention, Enterprise Plus and Enterprise baseline and committed capacity come first, then Enterprise Plus autoscaling, Enterprise autoscaling, and finally Standard and on-demand capacity.

Source: [Understand slots](https://docs.cloud.google.com/bigquery/docs/slots)

## 5. Fair scheduling <!-- ddd-anchor:5-%E5%85%AC%E5%B9%B3%E3%81%AA%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->
Within a reservation, BigQuery redistributes slots toward fair shares across projects with running queries and then across jobs in each project. Short-term imbalances are possible. This differs from sharing idle slots across reservations of the same edition and region, according to the sharing settings. Reservation-based fairness for distributing shared idle slots is available only in Enterprise and Enterprise Plus; consult the official documentation for the administration project's default when deploying.

Source: [Understand slots](https://docs.cloud.google.com/bigquery/docs/slots)

## 6. Shuffle <!-- ddd-anchor:6-%E3%82%B7%E3%83%A3%E3%83%83%E3%83%95%E3%83%AB -->
Intermediate data between stages is passed through a distributed in-memory shuffle layer. A stage's output volume can be checked with shuffleOutputBytes, and the spilled volume with shuffleOutputBytesSpilled. JOINs appear in the query plan in two forms: broadcast and hash.

Source: [Query plan and timeline](https://docs.cloud.google.com/bigquery/docs/query-plan-explanation)

## 7. Scenario <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->
The job is accepted, and the allocation source is determined from the project's assignment. Slots are allocated to the stages' work units; the slots read columns, pass intermediate data through shuffle, and the final stage's results are returned.

## 8. Implementation example: BigQuery Enterprise reservations and autoscaling <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8B-bigquery-enterprise-%E4%BA%88%E7%B4%84%E3%81%A8%E3%82%AA%E3%83%BC%E3%83%88%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AB -->
| Function | Component | Configuration |
|---|---|---|
| User submitting jobs | Submission terminal using the bq CLI | Submits query jobs |
| Query planning | BigQuery job and query plan | Creates stages |
| Reservations and assignments | Enterprise edition reservation | Baseline and autoscaling maximum, assignment to projects |
| Slot allocation, slots, and shuffle | BigQuery execution infrastructure | Operated by Google; no direct access to workers |
| Managed storage | BigQuery managed storage | Holds tables |

Users operate reservations, assignments, jobs, and IAM. Slot workers and the shuffle layer are operated by Google, and users cannot operate them directly. Execution time and cost are unverified; this is an example configuration assembled from official documentation.

## 9. Unverified Items <!-- ddd-anchor:9-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->
- Google's 2016 architecture article identifies Dremel as the distributed query execution system behind BigQuery. The exact tree topology and number of internal workers in today's implementation have not been verified from public documentation.
- Execution time at different slot counts, autoscaling response time, and shuffle capacity limits are unverified.

## 10. References <!-- ddd-anchor:10-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [Understand slots](https://docs.cloud.google.com/bigquery/docs/slots)
- [Query plan and timeline](https://docs.cloud.google.com/bigquery/docs/query-plan-explanation)
- [Workload management in BigQuery](https://docs.cloud.google.com/bigquery/docs/reservations-intro)
- [BigQuery under the hood (January 28, 2016)](https://cloud.google.com/blog/products/bigquery/bigquery-under-the-hood)
