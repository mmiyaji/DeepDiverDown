# Networking and policy: Cilium versus Calico <!-- ddd-anchor:%E3%83%8D%E3%83%83%E3%83%88%E3%83%AF%E3%83%BC%E3%82%AF%E3%81%A8%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC%E3%81%AE%E9%81%95%E3%81%84 -->

Compare CNI and network policy options for controlling traffic between Kubernetes pods.

| Aspect | Cilium | Calico |
| --- | --- | --- |
| Features | **Enforce NetworkPolicy with eBPF and observe network flows with Hubble**. Cilium applies Kubernetes NetworkPolicy. | **Kubernetes CNI and network policy**. Felix programs rules, and deployments configured for BGP use it to distribute routes. |
| Data and execution models | Pod labels and ingress rules determine policy decisions. Cilium Agent runs as a DaemonSet and programs the eBPF datapath on each node; the datapath handles forwarding and verdicts. | Stores policies and IP pools as Calico resources and applies them through Felix on each node. |
| Consistency and durability | NetworkPolicy objects are registered with the Kubernetes API. Hubble reads flows from finite buffers on the nodes; Relay is not a long-term store. | Calico resources are stored through the Kubernetes API or etcd. When enabled, Typha distributes changes to Felix and other clients. |
| Scaling | Add a NetworkPolicy. Use Hubble Relay to aggregate flows from multiple nodes. | Use kubectl or calicoctl to configure selectors and order, and define Allow, Deny, and Log actions. |
| Deployment and operations | The customer manages Cilium, Relay, and policies. The example uses Amazon EKS. | Operate calico-node, Typha, and kube-controllers on a self-managed cluster. |
| Best uses | Inspect whether traffic between pods is allowed or denied. | Control pod-to-pod traffic and distribute routes between nodes through BGP. |
| Caveats | Kubernetes NetworkPolicy allow rules are additive. Forwarding does not prove HTTP success, and a missing flow is not evidence that traffic was allowed or denied. | Check data-plane feature differences for the **selected version and configuration**. Calico policy **Pass** skips the remainder of the current tier and continues evaluation. |
| License | User-space components use Apache-2.0. BPF code templates are dual-licensed under GPL-2.0-only or BSD-2-Clause, as described in the official repository. | Apache-2.0 as listed on GitHub. |

This comparison starts from the November 2026 reference and rechecks policy, observation scope, and licensing against official sources. Verify compatibility for the versions you adopt.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Inspect NetworkPolicy verdicts as individual flows in Hubble → **Cilium**
- View flows from multiple nodes through Relay → **Cilium**
- Use selectors and order with Allow, Deny, and Log actions → **Calico**
- Distribute routes between nodes in a BGP deployment → **Calico**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Introduction to Cilium & Hubble](https://docs.cilium.io/en/stable/overview/intro/)
- [Network Observability with Hubble](https://docs.cilium.io/en/stable/observability/hubble/)
- [About Calico](https://docs.tigera.io/calico/latest/about/)
- [projectcalico/calico](https://github.com/projectcalico/calico)
