# Amazon Redshift Serverless: RPUs and Scaling <!-- ddd-anchor:amazon-redshift-serverlessrpu-%E3%81%A8%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Covers Redshift Serverless compute capacity (RPUs), base capacity, price-performance targets, and AI-driven scaling. Based on official documentation as of November 2026.

## 2. RPUs and base capacity <!-- ddd-anchor:2-rpu-%E3%81%A8%E3%83%99%E3%83%BC%E3%82%B9%E5%AE%B9%E9%87%8F -->
This section describes Serverless workgroups with configurable base capacity. Express runs at a service-managed fixed base of 64 RPUs, with an optional maximum capacity of 64–1024 RPUs. In a standard workgroup, one RPU provides 16 GB of memory. The default base is 128 RPUs. From 8 to 512 RPUs, the base increases in steps of 8. A 4-RPU base is available only in select Regions, including Tokyo, and supports up to 32 TB of managed storage. More than 128 TB of managed storage requires a base of at least 32 RPUs. A 1024-RPU base limit is available only in US East (N. Virginia and Ohio), US West (Oregon), and Europe (Ireland and Frankfurt); above 512, the step is 32 RPUs. Changing base capacity can cancel running queries.

Source: [Compute capacity for Amazon Redshift Serverless](https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html)

## 3. AI-driven scaling and optimization <!-- ddd-anchor:3-ai-%E9%A7%86%E5%8B%95%E3%81%AE%E3%82%B9%E3%82%B1%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0%E3%81%A8%E6%9C%80%E9%81%A9%E5%8C%96 -->
The price-performance target is a per-workgroup slider from cost to performance. It is enabled by default and set to Balanced for new workgroups. The service learns from workload history and adjusts RPUs according to query complexity and data volume. Maximum capacity caps RPUs and is separate from the RPU-hour usage limit. The configured breach action determines what happens when that usage limit is reached. AWS recommends observing the workload for 1–3 days after a change; this is not a deadline for the change to take effect. A base capacity of 8–512 RPUs is recommended when optimizing existing workloads. Monitor capacity with CloudWatch ComputeCapacity. SYS_SERVERLESS_USAGE summarizes usage by minute: compute_capacity is the average RPU count, while charged_seconds accumulates billable RPU-seconds calculated after transactions end.

See also: [SYS_SERVERLESS_USAGE](https://docs.aws.amazon.com/redshift/latest/dg/SYS_SERVERLESS_USAGE.html), [CreateUsageLimit](https://docs.aws.amazon.com/redshift-serverless/latest/APIReference/API_CreateUsageLimit.html)

Minimum billing duration and pricing are out of scope. AWS provided the performance and cost figures; they were not verified in a real environment.

Source: [Compute capacity for Amazon Redshift Serverless](https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html)

## 4. Example implementation: Redshift Serverless workgroup <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B-redshift-serverless-%E3%81%AE%E3%83%AF%E3%83%BC%E3%82%AF%E3%82%B0%E3%83%AB%E3%83%BC%E3%83%97 -->

| Function | Component | Configuration and artifacts |
|---|---|---|
| Workgroup | Serverless workgroup | Endpoint, base capacity, max capacity |
| Compute | RPU | Internal architecture not disclosed |
| Price-performance target | Workgroup setting | Set in console |
| Scaling | AI-driven scaling and optimization | Scales RPUs up/down within limits |
| Data | Namespace and RMS | Databases, users, permissions |
| Usage | SYS_SERVERLESS_USAGE | Average RPUs and billable RPU-seconds per minute |

AWS operates the compute and storage infrastructure, and users configure capacity, target, data, and permissions. This is a representative configuration based on official documentation; real-environment performance has not been verified.

Source: [Compute capacity for Amazon Redshift Serverless](https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html)
