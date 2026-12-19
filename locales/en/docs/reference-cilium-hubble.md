# Cilium and Hubble: network policy and observability <!-- ddd-anchor:cilium-%E3%81%A8-hubble-%E3%81%AE%E9%80%9A%E4%BF%A1%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC%E3%81%A8%E8%A6%B3%E6%B8%AC -->

## 1. Model scope <!-- ddd-anchor:1-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E7%AF%84%E5%9B%B2 -->

Compare connections to TCP 8080 from checkout and reporting pods to orders API pods in one namespace. This fictional cluster has Cilium policy enforcement and Hubble observability enabled.

Sources: [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/), [Introduction to Cilium & Hubble](https://docs.cilium.io/en/stable/overview/intro/), and [Network Observability with Hubble](https://docs.cilium.io/en/stable/observability/hubble/)

## 2. Kubernetes NetworkPolicy conditions <!-- ddd-anchor:2-kubernetes-networkpolicy-%E3%81%AE%E6%9D%A1%E4%BB%B6 -->

The NetworkPolicy selects orders API pods with `podSelector` and allows ingress on TCP 8080 from pods with the checkout label. Ingress to the selected pods follows the allow rules. This example has no other policy allowing reporting pods and no egress policy restricting the sources. In actual clusters, NetworkPolicy allows are additive. If source egress is isolated, its policy must also allow the connection.

Source: [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)

## 3. Enforcement with Cilium <!-- ddd-anchor:3-cilium-%E3%81%A7%E3%81%AE%E9%81%A9%E7%94%A8 -->

Cilium is the network plugin enforcing the NetworkPolicy. The diagram groups traffic handling in Cilium's eBPF datapath into one component. Connections from checkout pods match the ingress rule; packets from reporting pods are not allowed and are dropped.

Sources: [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/) and [Introduction to Cilium & Hubble](https://docs.cilium.io/en/stable/overview/intro/)

## 4. Flow observation path <!-- ddd-anchor:4-%E3%83%95%E3%83%AD%E3%83%BC%E3%81%AE%E8%A6%B3%E6%B8%AC%E7%B5%8C%E8%B7%AF -->

Hubble observes Cilium network events. Each node's Hubble exposes local flows, and Relay collects the Hubble APIs from multiple nodes and serves them to clients such as the CLI.

Sources: [Introduction to Cilium & Hubble](https://docs.cilium.io/en/stable/overview/intro/), [Network Observability with Hubble](https://docs.cilium.io/en/stable/observability/hubble/), and [Inspecting Network Flows with the CLI](https://docs.cilium.io/en/stable/observability/hubble/hubble-cli/)

## 5. Inspect verdicts in Hubble <!-- ddd-anchor:5-hubble-%E3%81%A7%E5%88%A4%E5%AE%9A%E3%82%92%E7%A2%BA%E3%81%8B%E3%82%81%E3%82%8B -->

In the allowed case, look for `FORWARDED` on the relevant flow. For the denied case, filter by destination pod and `--verdict DROPPED` and check for the `Policy denied` event. TCP forwarding does not establish that HTTP or order processing succeeded. An absent event proves neither allowance nor denial; check node coverage, the buffer's available history, and filters.

Source: [Inspecting Network Flows with the CLI](https://docs.cilium.io/en/stable/observability/hubble/hubble-cli/)

## 6. Implementation example: Cilium Agent and Hubble Relay in Kubernetes <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bkubernetes-%E3%81%AE-cilium-agent-%E3%81%A8-hubble-relay -->
Deploy Cilium and Hubble Relay to Kubernetes and inspect permitted and denied flows to the orders API.

| Functional role | Component in this example |
|---|---|
| Checkout workload | Pods in the checkout Deployment |
| Reporting workload | Pods in the report Deployment |
| Orders API ingress policy | NetworkPolicy manifest |
| Node forwarding and policy verdicts | Cilium Agent DaemonSet / eBPF / Hubble |
| Orders API execution unit | Pods in the order-api Deployment |
| Node-level flow observation | Cilium Agent DaemonSet / eBPF / Hubble |
| Multi-node observability aggregation | Hubble Relay Deployment |
| Flow inspection client | hubble CLI |

- **Relay port-forwarding via kubectl**: Connect to Relay through the API for verification.

Port-forwarding provides access for verification in this example. Use Hubble verdicts to explain whether traffic was allowed; test application health separately.

On the EKS EC2 nodes, this example runs AWS VPC CNI first and configures Cilium chaining with Helm. AWS VPC CNI manages pod IPs and base connectivity; Cilium enforces policies and observes traffic for target pods created through the chained configuration. Existing pods do not gain the new CNI configuration retroactively, so verify that the test pods use the chain. If multiple enforcement mechanisms are enabled, check the scope of each. Operators authenticate to the EKS API and use Relay port-forwarding authorized by Kubernetes RBAC. This example has no long-term flow store, so observation is limited to flows retained by Hubble on the nodes.

The EKS control plane is in an AWS-managed VPC. Customers can use the Kubernetes API and exposed settings, but cannot access the control-plane servers directly. The customer manages nodes in the customer VPC, CNI configuration, Cilium, Hubble, policy, and authentication. AWS VPC CNI sets up IP management and virtual devices, and Cilium attaches eBPF to those devices. This example combines official sources; it is not a real or tested deployment. Verify supported versions, networking, authentication, and permissions before deployment.

Official documentation
- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [Hubble Observability Setup](https://docs.cilium.io/en/stable/observability/hubble/setup/index.html)
- [Hubble Architecture](https://docs.cilium.io/en/stable/observability/hubble/)
- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Cilium chaining with AWS VPC CNI](https://docs.cilium.io/en/stable/installation/cni-chaining-aws-cni/)
- [EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/create-managed-node-group.html)
