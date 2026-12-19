# Calico overview: policy, Felix, Typha, BIRD, CNI, and data planes <!-- ddd-anchor:calico-%E3%81%AE%E6%A6%82%E8%A6%81%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BCfelixtyphabirdcni%E3%83%87%E3%83%BC%E3%82%BF%E3%83%97%E3%83%AC%E3%83%BC%E3%83%B3 -->

Based on official documentation retrieved on November 28, 2026.

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Calico provides networking and network policy for Kubernetes and other environments. In Kubernetes, its CNI plugin assigns pod IPs, and policies control traffic. The projectcalico/calico GitHub repository lists the Apache-2.0 license. The current official documentation identifies Calico Open Source 3.33. A paid cloud offering, Calico Cloud, is also available. The latest release date and CNCF project status were not verified.

- [About Calico](https://docs.tigera.io/calico/latest/about/)
- [projectcalico/calico](https://github.com/projectcalico/calico)

## 2. Components <!-- ddd-anchor:2-%E3%82%B3%E3%83%B3%E3%83%9D%E3%83%BC%E3%83%8D%E3%83%B3%E3%83%88 -->

- Felix runs on each node with endpoints and programs routes, ACLs, and interfaces into the kernel. It also reports unhealthy status.
- BIRD is a BGP daemon. It advertises routes that Felix puts in the kernel routing table to other nodes. It can also run as a route reflector at scale.
- confd watches BGP configuration in the datastore, generates BIRD configuration files, and reloads BIRD.
- Typha sits between the datastore and clients such as Felix and confd. It caches state, consolidates connections, and fans out changes. Calico installations managed by the operator include Typha. Manifest-based installations depend on the supplied manifests and configuration.
- calico-node bundles Felix, BIRD, and confd on each node. BIRD and confd do not run in `CALICO_NETWORKING_BACKEND=none` policy-only mode.
- calico-kube-controllers watches the Kubernetes API and updates Calico resources through policy, namespace, serviceaccount, workloadendpoint, and node controllers.
- The datastore is either the Kubernetes API, which requires no separate datastore, or etcd, for non-Kubernetes environments or multi-cluster setups.
- calicoctl is the CLI for Calico objects. It needs connectivity to the datastore.

[Calico component architecture](https://docs.tigera.io/calico/latest/reference/architecture/overview)

## 3. Network policy <!-- ddd-anchor:3-%E3%83%8D%E3%83%83%E3%83%88%E3%83%AF%E3%83%BC%E3%82%AF%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC -->

A Calico NetworkPolicy is namespaced and selects workload endpoints in that namespace. A Calico GlobalNetworkPolicy is not namespaced and can also select host endpoints, in addition to workload endpoints such as pods or VMs. Standard Kubernetes NetworkPolicy is a separate API that targets pods.

Use `spec.selector` to select endpoints. Rule sources and destinations can use selectors, namespace selectors, and CIDRs (`nets`). Define ingress and egress separately. If `types` is omitted, the directions are inferred from the ingress and egress rules. Applicable tiers and the policies within them are evaluated by ascending `order`. Allow and Deny end evaluation; Log records the packet and continues. Pass skips the remaining policies in that tier and continues to the next applicable tier, or to the endpoint's profiles if none remain. Allow rules in standard Kubernetes NetworkPolicy are additive. Do not assume existing connections reflect changes immediately; verify using a new connection.

[Calico network policy](https://docs.tigera.io/calico/latest/network-policy/get-started/calico-policy/calico-network-policy)

## 4. Data planes <!-- ddd-anchor:4-%E3%83%87%E3%83%BC%E3%82%BF%E3%83%97%E3%83%AC%E3%83%BC%E3%83%B3 -->

The feature matrix lists eBPF, Windows, nftables, iptables, and VPP. Component documentation describes Felix controlling traffic through iptables. Behavior, restrictions, and version coverage for the other data planes were not verified.

## 5. CNI plugin and IPAM <!-- ddd-anchor:5-cni-%E3%83%97%E3%83%A9%E3%82%B0%E3%82%A4%E3%83%B3%E3%81%A8-ipam -->

The CNI plugin is installed on each node and invoked through the standard CNI configuration. The IPAM plugin assigns pod IPs from Calico IP pool resources.

## 6. Operating interfaces <!-- ddd-anchor:6-%E9%81%8B%E7%94%A8%E3%81%AE%E5%85%A5%E5%8F%A3 -->

Administrators use kubectl or calicoctl to manage policies and IP pools. With the Calico API server, kubectl can manage `projectcalico.org/v3` resources. For Istio, Dikastes applies Layer 3 through Layer 7 policy; this diagram does not cover it.

## 7. Implementation example: self-managed Kubernetes cluster <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-kubernetes-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

| Function | Component |
| --- | --- |
| Administrator | kubectl / calicoctl |
| Datastore and policies | NetworkPolicy and Calico resources stored through the Kubernetes API server |
| State distribution | calico-typha |
| Program rules and routes; distribute routes with BGP | calico-node (Felix, BIRD, confd) |
| Data plane | Linux kernel (iptables) |
| Pod connectivity | Calico CNI plugin and IPAM |

The customer operates the cluster, nodes, and Calico on their own servers. This is a representative design based on official documentation, not a real or tested deployment. Node count, BGP peer topology, and alternative data planes such as eBPF were not verified.
