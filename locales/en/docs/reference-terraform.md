# Terraform configuration planning and application <!-- ddd-anchor:terraform-%E3%81%AE%E6%A7%8B%E6%88%90%E8%A8%88%E7%94%BB%E3%81%A8%E9%81%A9%E7%94%A8 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

This example uses a pre-created S3 bucket and enables use_lockfile for the S3 backend. Terraform acts when invoked; by itself it does not continuously reconcile infrastructure. State can contain sensitive information and requires appropriate permissions and protection.

## 2. How it works <!-- ddd-anchor:2-%E4%BB%95%E7%B5%84%E3%81%BF%E3%81%A8%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

- **HCL configuration**: Declares resources and dependencies.
- **Plan and apply**: Planning normally reads remote resources and compares configuration and state. Apply makes the changes.
- **State storage**: Records resource mappings and can lock state on supported backends.
- **Resource operations**: The provider calls external APIs.
- **Managed resources**: Created or updated through the API.

- HCL configuration → plan and apply: Read the configuration.
- State storage → plan and apply: Read state.
- Plan and apply → Resource operations: Request changes during apply.
- Resource operations → managed resources: Create or update through the API.
- Plan and apply → State storage: Persist state during apply.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E8%80%83%E6%85%AE -->

This example uses a pre-created S3 bucket and enables use_lockfile for the S3 backend. Terraform acts when invoked; by itself it does not continuously reconcile infrastructure. State can contain sensitive information and requires appropriate permissions and protection.

## 4. Example deployment: Terraform CLI on Linux with AWS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-%E3%81%AE-terraform-cli-%E3%81%A8-aws -->

This example uses a pre-created S3 bucket and enables use_lockfile for the S3 backend. Terraform acts when invoked; by itself it does not continuously reconcile infrastructure. State can contain sensitive information and requires appropriate permissions and protection.

This illustrative configuration combines official documentation; it does not represent a specific deployment or a tested setup.

| Function | Component | Description |
| --- | --- | --- |
| HCL configuration | .tf files on Linux | Declares resources and dependencies. |
| Plan and apply | Terraform CLI on Linux | Planning normally reads remote resources and compares configuration and state. Apply makes the changes. |
| State storage | State and lockfile in Amazon S3 | Records resource mappings and can lock state on supported backends. |
| Resource operations | AWS provider plug-in | The provider calls external APIs. |
| Managed resources | Amazon EC2 instances | Created or updated through the API. |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Terraform plan](https://developer.hashicorp.com/terraform/cli/commands/plan)
- [State](https://developer.hashicorp.com/terraform/language/state)
- [S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3)
