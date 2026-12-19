# Differential privacy in a data warehouse <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E3%82%A6%E3%82%A7%E3%82%A2%E3%83%8F%E3%82%A6%E3%82%B9%E3%81%AE%E5%B7%AE%E5%88%86%E3%83%97%E3%83%A9%E3%82%A4%E3%83%90%E3%82%B7%E3%83%BC -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example architecture for managing the privacy loss that comes with releasing aggregates. Define a privacy unit, such as a person, and distinguish source-table access, analysis rules, aggregation, budget tracking, and published results.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Administrators define the data scope, privacy unit, contribution limits, and permitted privacy budget. Analysts request aggregates through an authorized interface. The engine bounds contributions per privacy unit, adds noise during aggregation, and controls how small groups are handled. It tracks cumulative loss across runs and rejects requests that exceed the budget. Assess error and fitness for purpose, and avoid recording more sensitive inputs or results than the audit needs.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Evaluate ε and δ together with the mechanism, privacy unit, and neighboring-dataset definition. A smaller ε generally means more noise and a trade-off in utility. Bounds on numeric contributions and the number of groups affect sensitivity and results. Review composition across queries and releases, the scope of budget accounting, and alternative paths that would give users direct raw-data access. Thresholding or masking alone is not differential privacy.

[NIST SP 800-226](https://csrc.nist.gov/pubs/sp/800/226/final)、[BigQuery differential privacy](https://docs.cloud.google.com/bigquery/docs/differential-privacy)。

## 4. Implementation example: BigQuery analysis rules <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bbigquery-%E3%81%AE%E5%88%86%E6%9E%90%E3%83%AB%E3%83%BC%E3%83%AB -->

Create a view over the protected BigQuery table with a privacy policy. Authorized analysts run `WITH DIFFERENTIAL_PRIVACY` aggregates. Define the privacy unit column, per-query conditions, and available budget in the view's analysis rule. Control direct access to the source table separately. A query can specify options such as ε within the allowed limits; otherwise the analysis rule supplies the applicable values. Bound contributions to aggregate functions explicitly when needed.

BigQuery parameter-driven privacy budgeting is in Preview; differential privacy enforcement in BigQuery data clean rooms is generally available. Account for the fact that updating the analysis rule resets its view budget. Choose parameter values for the deployment rather than treating particular values as defaults or recommendations. Google states that implementation limitations prevent it from guaranteeing the privacy properties of the output data.

| Function | Component |
|---|---|
| Source data | Restricted BigQuery table |
| Policy and budget | BigQuery view with a privacy policy and analysis rule |
| Aggregation and output | GoogleSQL differential privacy aggregates and results |
| Oversight | Policy administrators and analysis reviewers |

[BigQuery analysis rules](https://docs.cloud.google.com/bigquery/docs/analysis-rules), [differential privacy aggregate functions](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/aggregate-dp-functions), and [BigQuery usage and limitations](https://docs.cloud.google.com/bigquery/docs/differential-privacy).


## 5. Implementation example: user-level differential privacy in AWS Clean Rooms <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-clean-rooms-%E3%81%AE%E3%83%A6%E3%83%BC%E3%82%B6%E3%83%BC%E5%8D%98%E4%BD%8D%E3%81%AE%E5%B7%AE%E5%88%86%E3%83%97%E3%83%A9%E3%82%A4%E3%83%90%E3%82%B7%E3%83%BC -->

Associate data in the provider's S3 bucket with an AWS Clean Rooms collaboration. Deliver only aggregates with differential privacy to the analysis side.

| Function | Component |
| --- | --- |
| Collected source data | The provider's S3 and AWS Glue Data Catalog. Associate a configured table with AWS Clean Rooms. |
| Analysis permissions and privacy unit | Collaboration query permissions and a custom analysis rule. Configure a user identifier column as the privacy unit. |
| Differential privacy aggregation | The Clean Rooms SQL engine adds noise to supported aggregates and manages the privacy budget. |
| Save results | Use a result recipient's S3 bucket that is not a source bucket. Write the output with the result-delivery service role. |

This example assumes a SQL collaboration with data stored in S3. Separate the provider's input role from the recipient's output role, and do not grant analysts direct access to the source data. Protection applies within the scope of supported queries run within budget with an identifier that consistently represents the same person. Govern releases across budget increases or renewals, separate collaborations, and other delivery paths. If analyzing data about the same people repeatedly, assess cumulative disclosure across monthly renewals. Evaluate error and fitness for use with small groups even when the service permits a query.

Official documentation

- [AWS Clean Rooms Differential Privacy](https://docs.aws.amazon.com/clean-rooms/latest/userguide/differential-privacy.html)
- [Custom analysis rule with differential privacy](https://docs.aws.amazon.com/clean-rooms/latest/userguide/custom-diff-privacy.html)
- [Clean Rooms budget and noise settings](https://docs.aws.amazon.com/clean-rooms/latest/userguide/dp-settings.html)
- [Preparing data tables for Clean Rooms](https://docs.aws.amazon.com/clean-rooms/latest/userguide/working-with-data-tables.html)
- [Clean Rooms service role](https://docs.aws.amazon.com/clean-rooms/latest/userguide/setting-up-roles.html)
- [Clean Rooms result recipient settings](https://docs.aws.amazon.com/clean-rooms/latest/userguide/use-sql-editor.html)

### Execution, permissions and validation assumptions

BigQuery executes the protected SQL as a managed service; the analyst submits an authorized query, while the customer configures datasets, view access, analysis rules and IAM. Google-operated infrastructure is not directly controlled by the customer. The example combines documented features and has not been tested as a complete deployment. Its privacy unit, bounds, budget and access controls require validation against the actual data and use case.

For the Clean Rooms example, the provider configures a service role to read S3 and Glue metadata; the result recipient configures a separate service role to write to its S3 bucket. Glue and input S3 resources must be in the collaboration's AWS Region, and customer-managed KMS keys can require additional permissions. AWS operates the managed service and S3/Glue infrastructure; members control their roles, data, collaboration settings and analysis rules. This is a representative combination of official features, not a tested deployment; identities, membership, applicable DP SQL, output permissions and privacy-budget behavior must be checked in the intended environment.

[BigQuery access control](https://docs.cloud.google.com/bigquery/docs/access-control), [AWS Clean Rooms service roles](https://docs.aws.amazon.com/clean-rooms/latest/userguide/setting-up-roles.html).
