# Managing infrastructure through the Kubernetes API with Crossplane <!-- ddd-anchor:crossplane-%E3%81%AE-kubernetes-api-%E3%81%AB%E3%82%88%E3%82%8B%E5%9F%BA%E7%9B%A4%E7%AE%A1%E7%90%86 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

This conceptual example installs Crossplane and an AWS provider on a customer-managed Kubernetes cluster and uses configured authentication to manage an AWS S3 bucket. Check provider versions, APIs, permissions, and deletion policies for the chosen environment.

## 2. How it works <!-- ddd-anchor:2-%E4%BB%95%E7%B5%84%E3%81%BF%E3%81%A8%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

- **Declare the request**: Declare the desired state of the external resource to manage.
- **Kubernetes API**: The AWS provider supplies the CRD that defines the resource type. The customer creates a managed resource of that type to submit desired state.
- **Reconcile the external resource**: The provider reconciles desired state with the external resource. Whether it creates, updates, or deletes the resource depends on the management policies and configuration the provider supports. Removing the Kubernetes resource does not necessarily delete the external bucket.
- **Authentication and configuration**: The provider uses the configured credentials.
- **Managed resource target**: Managed through the external API.

- Request declaration → Kubernetes API: Record desired state.
- Kubernetes API → external resource reconciliation: Watch the managed resource.
- Authentication and configuration → external resource reconciliation: Read the authentication configuration.
- External resource reconciliation → managed resource target: Reconcile and make changes through the AWS API.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E8%80%83%E6%85%AE -->

This conceptual example installs Crossplane and an AWS provider on a customer-managed Kubernetes cluster and uses configured authentication to manage an AWS S3 bucket. Check provider versions, APIs, permissions, and deletion policies for the chosen environment.

## 4. Implementation example: Crossplane and the AWS provider in Kubernetes <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bkubernetes-%E3%81%AE-crossplane-%E3%81%A8-aws-provider -->

This conceptual example installs Crossplane and an AWS provider on a customer-managed Kubernetes cluster and uses configured authentication to manage an AWS S3 bucket. Check provider versions, APIs, permissions, and deletion policies for the chosen environment.

This illustrative configuration combines official documentation; it does not represent a specific deployment or a tested setup.

| Function | Component | Description |
| --- | --- | --- |
| Declare the request | S3 Bucket managed resource | Declare the desired state of the external resource to manage. |
| Kubernetes API | Kubernetes API and CRD | The provider supplies the CRD defining the resource type, and the customer creates a managed resource to submit desired state. |
| Reconcile the external resource | AWS provider controller | The provider reconciles the desired state with the external resource. |
| Authentication and configuration | AWS ProviderConfig and credentials | The provider uses the configured credentials. |
| Managed resource target | Amazon S3 bucket | Managed through the external API. |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Crossplane providers](https://docs.crossplane.io/latest/packages/providers/)
- [Managed resources](https://docs.crossplane.io/latest/managed-resources/managed-resources/)
- [Compositions](https://docs.crossplane.io/latest/composition/compositions/)
