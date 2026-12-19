# Argo CD GitOps synchronization and self-healing <!-- ddd-anchor:argo-cd-%E3%81%AE-gitops-%E5%90%8C%E6%9C%9F%E3%81%A8%E3%82%BB%E3%83%AB%E3%83%95%E3%83%92%E3%83%BC%E3%83%AB -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

Manage the Deployment for a fictional orders API from a single Git source. The model focuses on desired-manifest generation, diff detection, and synchronization in Argo CD.

Sources: [Argo CD Architectural Overview](https://argo-cd.readthedocs.io/en/stable/operator-manual/architecture/) and [Argo CD Automated Sync Policy](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/)

## 2. Components and differences <!-- ddd-anchor:2-%E3%82%B3%E3%83%B3%E3%83%9D%E3%83%BC%E3%83%8D%E3%83%B3%E3%83%88%E3%81%A8%E5%B7%AE%E5%88%86 -->

The Application specifies the source in Git, the deployment destination, and the sync policy. The Repository Server generates desired manifests from the source, and the Application Controller compares them with the live state obtained from Kubernetes. A difference marks the application OutOfSync.

Sources: [Argo CD Architectural Overview](https://argo-cd.readthedocs.io/en/stable/operator-manual/architecture/) and [Argo CD Diffing Customization](https://argo-cd.readthedocs.io/en/stable/user-guide/diffing/)

## 3. Automated sync and self-healing <!-- ddd-anchor:3-%E8%87%AA%E5%8B%95%E5%90%8C%E6%9C%9F%E3%81%A8%E3%82%BB%E3%83%AB%E3%83%95%E3%83%92%E3%83%BC%E3%83%AB -->

With automated sync enabled, Argo CD can sync when a new Git revision leaves the Application OutOfSync. In this single-source example, also enable `selfHeal` to resync when only the live cluster changes. `prune`, which removes resources deleted from Git during sync, is a separate setting. Self-healing can correct drift at the same revision; it does not guarantee unconditional retries after a failed sync. If sync fails, check the result and retry settings.

Source: [Argo CD Automated Sync Policy](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/)

## 4. Orders API replica count <!-- ddd-anchor:4-%E6%B3%A8%E6%96%87-api-%E3%81%AE%E3%83%AC%E3%83%97%E3%83%AA%E3%82%AB%E6%95%B0 -->

This example does not use an HPA and does not ignore `spec.replicas` in diffs. It shows syncing from two to three replicas after a Git change, then self-healing after an operator changes the live replica count from three to one. Check manifest synchronization and readiness of all pods separately.

Sources: [Argo CD Architectural Overview](https://argo-cd.readthedocs.io/en/stable/operator-manual/architecture/), [Argo CD Automated Sync Policy](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/), and [Argo CD Diffing Customization](https://argo-cd.readthedocs.io/en/stable/user-guide/diffing/)

## 5. Implementation example: declarative sync with Argo CD and Helm <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bargo-cd-%E3%81%A8-helm-%E3%81%AE%E5%AE%A3%E8%A8%80%E5%90%8C%E6%9C%9F -->
Use two Amazon EKS clusters, one for operations and one for the orders API. The customer installs Argo CD on EC2 nodes in the operations cluster and syncs the GitHub Helm chart to the orders API cluster.

| Functional role | Component in this example |
|---|---|
| Git repository | Orders API Helm chart in a private GitHub repository |
| Operator | Operator using kubectl |
| Sync target and policy declaration | Argo CD Application custom resource |
| Fetch and generate deployment manifests | argocd-repo-server Deployment |
| Compare desired and live state | argocd-application-controller |
| Target cluster control API | Target Kubernetes API |
| Live orders API configuration | Orders API Deployment on the target cluster |

- **Argo CD Redis cache**: Caches manifests and computed results.

Helm generates manifests; the Application Controller synchronizes them. To revert live edits, check selfHeal as well as automated sync.

Configure repo-server with GitHub App credentials that can read the target Git repository. EKS API authentication is separate: use Pod Identity in the operations cluster to associate the management role with the relevant service accounts for the Application Controller, ApplicationSet Controller, and Argo CD server. Register a target cluster IAM role that the management role can assume, and grant only the required sync permissions through target EKS access entries and Kubernetes RBAC. Provide private network access to the target API, and constrain allowed sources, destinations, and resources with AppProject. GitHub handles merge approvals; Argo CD applies the sync policy.

Both EKS control planes are in AWS-managed VPCs. Customers can access the Kubernetes API and configure exposed settings, but cannot directly access control-plane servers. Customers operate and configure Argo CD, Redis, and the target application on EC2 nodes, along with IAM and RBAC. GitHub is outside AWS. This representative setup combines official sources; it is not a real or tested deployment. Verify compatible versions, networking, authentication, and permissions before deployment.

Official documentation
- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [Argo CD Architecture](https://argo-cd.readthedocs.io/en/stable/operator-manual/architecture/)
- [Argo CD Helm guide](https://argo-cd.readthedocs.io/en/stable/user-guide/helm/)
- [Argo CD High Availability](https://argo-cd.readthedocs.io/en/stable/operator-manual/high_availability/)
- [Argo CD authentication to EKS](https://argo-cd.readthedocs.io/en/stable/operator-manual/declarative-setup/#eks)
- [Private repositories in Argo CD](https://argo-cd.readthedocs.io/en/stable/user-guide/private-repositories/)
