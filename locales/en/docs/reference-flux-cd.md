# Flux CD GitOps and continuous reconciliation <!-- ddd-anchor:flux-cd-%E3%81%AE-gitops-%E3%81%A8%E7%B6%99%E7%B6%9A%E7%9A%84%E3%81%AA%E7%85%A7%E5%90%88 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

This example runs source-controller and kustomize-controller on a user-managed Kubernetes cluster and applies YAML from an external Git repository to that same cluster. Pruning and suspension depend on configuration.

## 2. How it works <!-- ddd-anchor:2-%E4%BB%95%E7%B5%84%E3%81%BF%E3%81%A8%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

- **Source of changes**: Store manifests in Git.
- **Fetch the source**: source-controller reconciles the GitRepository at its configured interval. A configured webhook can request reconciliation between intervals.
- **Fetched artifact**: Publish the fetched revision as a tar.gz artifact.
- **Reconcile configuration**: Build manifests from the artifact, apply them through the Kubernetes API, and reconcile differences at the configured interval. A new source revision also triggers reconciliation without waiting for the interval. The prune setting for managed resources removed from the source is separate from deletionPolicy, which applies when the Kustomization itself is deleted.
- **Live configuration**: The desired specification of the Deployment is updated.

- Source of changes → fetch the source: Fetch the Git revision.
- Fetch the source → fetched artifact: Build the artifact.
- Fetched artifact → reconcile configuration: Retrieve the artifact.
- Reconcile configuration → live configuration: Apply and reconcile the configuration.

## 3. Operational considerations <!-- ddd-anchor:3-%E9%81%8B%E7%94%A8%E4%B8%8A%E3%81%AE%E8%80%83%E6%85%AE -->

This example runs source-controller and kustomize-controller on a user-managed Kubernetes cluster and applies YAML from an external Git repository to that same cluster. Pruning and suspension depend on configuration.

## 4. Implementation example: Flux inside a Kubernetes cluster <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bkubernetes-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E5%86%85%E3%81%AE-flux -->

This example runs source-controller and kustomize-controller on a user-managed Kubernetes cluster and applies YAML from an external Git repository to that same cluster. Pruning and suspension depend on configuration.

This illustrative configuration combines official documentation; it does not represent a specific deployment or a tested setup.

| Function | Component | Description |
| --- | --- | --- |
| Source of changes | External Git repository | Store manifests in Git. |
| Fetch the source | source-controller and GitRepository | source-controller reconciles the GitRepository at its configured interval and fetches the specified Git revision. |
| Fetched artifact | Artifact with revision metadata | Publish the fetched revision as a tar.gz artifact. |
| Reconcile configuration | kustomize-controller and Kustomization | Build manifests from the artifact and apply them through the Kubernetes API. Reconcile drift periodically and also react to new source revisions. |
| Live configuration | Kubernetes API and Deployment | The desired specification of the Deployment is updated. |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [GitRepository](https://fluxcd.io/flux/components/source/gitrepositories/)
- [Kustomization](https://fluxcd.io/flux/components/kustomize/kustomizations/)
- [Flux architecture](https://fluxcd.io/flux/flux-e2e/)
