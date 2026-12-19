# OpenTofu infrastructure as code and state encryption <!-- ddd-anchor:opentofu-%E3%81%AE-iac-%E3%81%A8%E7%8A%B6%E6%85%8B%E6%9A%97%E5%8F%B7%E5%8C%96 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

This example uses a pre-created S3 backend and enables OpenTofu's own state encryption. Configure it explicitly and manage keys and recovery procedures. Simply enabling it makes existing plaintext state unreadable, so back up that state first and follow the documented migration procedure. Check Terraform compatibility by version and feature.

## 2. How it works <!-- ddd-anchor:2-%E4%BB%95%E7%B5%84%E3%81%BF%E3%81%A8%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

- **Configuration**: Declares resources and dependencies.
- **Plan and apply**: Plan computes proposed changes; apply makes changes and updates state.
- **State and encryption**: Can encrypt state and plans when configured. Plan for key storage and recovery.
- **Resource operations**: The provider calls external APIs.
- **Managed resources**: Created or updated through the API.

- Configuration → plan and apply: Read the configuration.
- State and encryption → plan and apply: Read and decrypt state.
- Plan and apply → Resource operations: Request changes during apply.
- Resource operations → managed resources: Create or update through the API.
- Plan and apply → State and encryption: Encrypt and persist state during apply.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E8%80%83%E6%85%AE -->

This example uses a pre-created S3 backend and enables OpenTofu's own state encryption. Configure it explicitly and manage keys and recovery procedures. Simply enabling it makes existing plaintext state unreadable, so back up that state first and follow the documented migration procedure. Check Terraform compatibility by version and feature.

## 4. Example deployment: OpenTofu on Linux with AWS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-%E3%81%AE-opentofu-%E3%81%A8-aws -->

This example uses a pre-created S3 backend and enables OpenTofu's own state encryption. Configure it explicitly and manage keys and recovery procedures. Simply enabling it makes existing plaintext state unreadable, so back up that state first and follow the documented migration procedure. Check Terraform compatibility by version and feature.

This illustrative configuration combines official documentation; it does not represent a specific deployment or a tested setup.

| Function | Component | Description |
| --- | --- | --- |
| Configuration | OpenTofu configuration on Linux | Declares resources and dependencies. |
| Plan and apply | tofu CLI on Linux | Plan computes proposed changes; apply makes changes and updates state. |
| State and encryption | Encrypted state in Amazon S3 | Can encrypt state and plans when configured. Plan for key storage and recovery. |
| Resource operations | AWS provider plug-in | The provider calls external APIs. |
| Managed resources | Amazon EC2 instances | Created or updated through the API. |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [OpenTofu state encryption](https://opentofu.org/docs/language/state/encryption/)
- [OpenTofu state](https://opentofu.org/docs/language/state/)
- [OpenTofu S3 backend](https://opentofu.org/docs/language/settings/backends/s3/)
