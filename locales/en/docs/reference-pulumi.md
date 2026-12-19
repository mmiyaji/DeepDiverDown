# Infrastructure as code with Pulumi programs <!-- ddd-anchor:pulumi-%E3%81%AE%E3%83%97%E3%83%AD%E3%82%B0%E3%83%A9%E3%83%A0%E3%81%8B%E3%82%89%E3%81%AE-iac -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

This example uses Node.js, the Pulumi CLI, and the AWS provider on Linux to manage EC2. The selected backend, Pulumi Cloud, stores state separately from the AWS account containing the managed resources. Continuous drift detection requires a separate service or configuration.

## 2. How it works <!-- ddd-anchor:2-%E4%BB%95%E7%B5%84%E3%81%BF%E3%81%A8%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

- **Infrastructure program**: Registers resources using a language SDK.
- **Execution and diffing**: The language host and engine process declared dependencies and differences.
- **State backend**: Stores state for each stack; other backends are available.
- **Resource operations**: The provider process calls external APIs.
- **Managed resources**: Managed through the provider.

- Infrastructure program → execution and diffing: Register resources.
- State backend → execution and diffing: Read stack state.
- Execution and diffing → resource operations: Request operations for the changes.
- Resource operations → managed resources: Create or update through AWS APIs.
- Execution and diffing → state backend: Save stack state.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E8%80%83%E6%85%AE -->

This example uses Node.js, the Pulumi CLI, and the AWS provider on Linux to manage EC2. The selected backend, Pulumi Cloud, stores state separately from the AWS account containing the managed resources. Continuous drift detection requires a separate service or configuration.

## 4. Example deployment: Pulumi with Node.js and AWS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bnodejs-%E3%81%AE-pulumi-%E3%81%A8-aws -->

This example uses Node.js, the Pulumi CLI, and the AWS provider on Linux to manage EC2. The selected backend, Pulumi Cloud, stores state separately from the AWS account containing the managed resources. Continuous drift detection requires a separate service or configuration.

This illustrative configuration combines official documentation; it does not represent a specific deployment or a tested setup.

| Function | Component | Description |
| --- | --- | --- |
| Infrastructure program | TypeScript program and Node.js | Registers resources using a language SDK. |
| Execution and diffing | Pulumi CLI and engine on Linux | The language host and engine process declared dependencies and differences. |
| State backend | Stack state in Pulumi Cloud | Stores state for each stack; other backends are available. |
| Resource operations | Pulumi AWS provider | The provider process calls external APIs. |
| Managed resources | Amazon EC2 instances | Managed through the provider. |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [How Pulumi works](https://www.pulumi.com/docs/iac/guides/basics/how-pulumi-works/)
- [Providers](https://www.pulumi.com/docs/iac/concepts/providers/)
- [State and backends](https://www.pulumi.com/docs/iac/concepts/state-and-backends/)
