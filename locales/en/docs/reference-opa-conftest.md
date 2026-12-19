# Pull request policy checks with OPA and Conftest <!-- ddd-anchor:opa-%E3%81%A8-conftest-%E3%81%AB%E3%82%88%E3%82%8B-pr-%E3%81%AE%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC%E3%83%81%E3%82%A7%E3%83%83%E3%82%AF -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

A fictional GitHub pull request CI check validates a team rule requiring a CPU request on the orders API Deployment. The diagram covers pre-merge evaluation.

Sources: [Conftest Usage](https://www.conftest.dev/) and [GitHub About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## 2. Prepare the inputs <!-- ddd-anchor:2-%E5%85%A5%E5%8A%9B%E3%82%92%E3%81%9D%E3%82%8D%E3%81%88%E3%82%8B -->

In this example, CI checks out the pull request's test merge commit and passes its Deployment YAML to Conftest. This differs from a workflow that tests only the PR head. If templates are used, render the final manifests to check. Verify that the input revision matches the commit associated with the reported check.

Sources: [Conftest Usage](https://www.conftest.dev/) and [GitHub Troubleshooting required status checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## 3. Evaluation with Rego and Conftest <!-- ddd-anchor:3-rego-%E3%81%A8-conftest-%E3%81%AE%E8%A9%95%E4%BE%A1 -->

Rego defines conditions over structured input. The example `deny` returns a reason if a container in the orders API lacks `resources.requests.cpu`. Conftest parses and evaluates the YAML and exits nonzero for violations from `deny` or violation rules. Ordinary `warn` results are warnings, which can be treated as failures through configuration.

Sources: [Open Policy Agent Policy Language](https://www.openpolicyagent.org/docs/policy-language), [Conftest Usage](https://www.conftest.dev/), and [Conftest Options](https://www.conftest.dev/options/)

## 4. Merge requirements <!-- ddd-anchor:4-%E3%83%9E%E3%83%BC%E3%82%B8%E6%9D%A1%E4%BB%B6 -->

The CI job reports Conftest failure as a failed check. Require the matching check on the commit GitHub evaluates for branch protection; an expected reporting app can also be configured. Verify the latest applicable result after a fix. Reviews and other merge requirements apply separately, and cluster admission controls are a distinct deployment-time gate.

Sources: [GitHub About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) and [GitHub Troubleshooting required status checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## 5. Implementation example: pre-merge policy checks in GitHub Actions <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bgithub-actions-%E3%81%AE%E3%83%9E%E3%83%BC%E3%82%B8%E5%89%8D%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC%E6%A4%9C%E6%9F%BB -->
Evaluate the orders API Kubernetes manifests in a GitHub pull request with Conftest and make successful validation a requirement for merging into main.

| Functional role | Component in this example |
|---|---|
| Orders API developer | Developer on GitHub |
| Changes under review | GitHub Pull Request |
| Orders API deployment definition | deployment.yaml in Git |
| Deployment policy | policy/*.rego in Git |
| CI job | policy-ci job on a GitHub-hosted Ubuntu runner |
| Policy evaluation | Pinned Conftest CLI on the same ephemeral VM |
| Check result used for merge eligibility | Required policy-ci check |
| Protected branch | Protected main branch |

- **GitHub Actions workflow YAML**: Defines triggering events and jobs in .github/workflows.

Pin CLI and action versions for reproducibility. Keep the job's reported check name aligned with the name GitHub requires for merging, and design the workflow without giving the evaluated PR write access.

Run on `pull_request`, and limit the checkout `GITHUB_TOKEN` to `contents: read`. Assign code owners to the workflow, Rego policy, and CODEOWNERS file. Require the check and code owner approval on protected main. GitHub uses Conftest's result as an input to its merge decision. Cluster admission controls are configured separately.

GitHub provides the hosted runner VM and service infrastructure. The customer configures the workflow, Conftest version, Rego, permissions, protection rules, and approvals. Conftest runs inside the runner, not as a separate managed service. This representative setup combines official documentation and was not tested in this repository. Verify pinned-version compatibility and branch protection settings before deployment.

Official documentation
- [Conftest](https://www.conftest.dev/)
- [GitHub Actions: Events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request)
- [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitHub-hosted runners](https://docs.github.com/en/actions/how-tos/manage-runners/github-hosted-runners)
- [GitHub CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
