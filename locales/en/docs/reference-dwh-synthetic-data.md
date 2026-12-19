# Synthetic data in the data warehouse <!-- ddd-anchor:%E3%83%87%E3%83%BC%E3%82%BF%E3%82%A6%E3%82%A7%E3%82%A2%E3%83%8F%E3%82%A6%E3%82%B9%E3%81%AE%E5%90%88%E6%88%90%E3%83%87%E3%83%BC%E3%82%BF -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

This example generates synthetic data from sensitive order data for development and analytical validation, then evaluates its quality and disclosure risk before delivery. Do not assume that source data containing personal information, trained models, evaluation outputs, and release candidates all have the same risk.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

An authorized environment reads the source table and checks types and column constraints before training a synthesizer. Keep the candidate private while evaluating its distributions, correlations, and business constraints against the source. Assess similarity to real data and residual disclosure risk separately. Deliver the candidate only once reviewers approve the purpose and residual risk. Do not release source data or trained models used in evaluation by default.

## 3. Privacy and quality limitations <!-- ddd-anchor:3-%E3%83%97%E3%83%A9%E3%82%A4%E3%83%90%E3%82%B7%E3%83%BC%E3%81%A8%E5%93%81%E8%B3%AA%E3%81%AE%E9%99%90%E7%95%8C -->

Synthetic data aims not to reproduce real rows verbatim. That alone does not guarantee privacy or prevent a model from memorizing training data. Distinguish differentially private synthesis from methods without that guarantee. When using differential privacy, verify what the guarantee covers, including the privacy unit, neighboring datasets, budget, preprocessing, and multiple releases. Quality and proximity metrics are useful checks but cannot prove safety on their own. Evaluate how well the data represents small groups and rare events, as well as bias and downstream analytical error.

[NIST SP 800-226](https://csrc.nist.gov/pubs/sp/800/226/final), [NIST on differentially private synthetic data](https://www.nist.gov/blogs/cybersecurity-insights/differentially-private-synthetic-data), and [NIST SP 800-188](https://csrc.nist.gov/pubs/sp/800/188/final).

## 4. Implementation example: BigQuery and SDV on Cloud Run Jobs <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bbigquery-%E3%81%A8-cloud-run-jobs-%E4%B8%8A%E3%81%AE-sdv -->

Separate source and published tables in BigQuery. Fit and sample the SDV Community `GaussianCopulaSynthesizer` in an authorized Python container running on Cloud Run Jobs. The synthesizer runs in an external Python process, not inside BigQuery. Use tools such as SDMetrics to check quality and privacy metrics and require human approval before release. Tailor authentication, access controls, evaluation criteria, and networking to the environment. This synthesis method does not come with an assumed differential privacy guarantee.

| Function | Component |
|---|---|
| Restricted source data | BigQuery orders table |
| Metadata checks and synthesis | SDV Metadata and GaussianCopulaSynthesizer in Python |
| Validation | SDMetrics and release reviewers |
| Delivery and use | Approved synthetic BigQuery table and developers |

[SDV Community](https://docs.sdv.dev/sdv/explore/sdv-community), [SDMetrics](https://docs.sdv.dev/sdmetrics), [SDMetrics Privacy](https://docs.sdv.dev/sdmetrics/data-metrics/privacy), and [BigQuery access control](https://docs.cloud.google.com/bigquery/docs/access-control).


### Execution environment and permissions <!-- ddd-anchor:%E5%AE%9F%E8%A1%8C%E7%92%B0%E5%A2%83%E3%81%A8%E6%A8%A9%E9%99%90 -->

Batch-run a Python container with SDV and SDMetrics on Cloud Run Jobs. Keep source tables and candidates in BigQuery datasets separate from the published data. Give the job's service account only the access it needs, such as reading the source and writing to the candidate dataset. Copy to the published dataset separately after review. Users build and manage the container, BigQuery client, job execution, evaluation thresholds, and release process. Cloud Run does not provide SDV or anonymization automatically.

| Additional roles | Component |
| --- | --- |
| Batch generation and evaluation | Python container on Cloud Run Jobs |
| Private synthetic candidate | Restricted BigQuery dataset |
| API authentication | Cloud Run job service account |

[Cloud Run Jobs](https://docs.cloud.google.com/run/docs/create-jobs), [Cloud Run job service identity](https://docs.cloud.google.com/run/docs/configuring/jobs/service-identity), and [BigQuery authentication](https://docs.cloud.google.com/bigquery/docs/authentication).
