# RKE2 architecture <!-- ddd-anchor:rke2-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Cluster roles <!-- ddd-anchor:1-%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF%E3%83%BC%E3%81%AE%E5%BD%B9%E5%89%B2 -->

RKE2 is a Kubernetes distribution that starts and monitors Kubernetes components according to each node's role. This example uses a fixed registration address and distinguishes RKE2 servers from agents. Rancher Manager is a separate product for managing multiple clusters; Kubernetes' scheduler places the pods here.

## 2. Fixed registration address and control plane <!-- ddd-anchor:2-%E5%9B%BA%E5%AE%9A%E7%99%BB%E9%8C%B2%E3%82%A2%E3%83%89%E3%83%AC%E3%82%B9%E3%81%A8%E5%88%B6%E5%BE%A1%E3%83%97%E3%83%AC%E3%83%BC%E3%83%B3 -->

Agents join the servers through TCP 9345 at the fixed registration address. Kubelet reaches the Kubernetes API on TCP 6443 through client-side load balancing in the agent. This example also exposes TCP 6443 at the fixed address for external Kubernetes API clients. The API, controllers, and scheduler on the server side handle desired state; etcd stores cluster state. The server and etcd represent logical roles in the diagram.

## 3. Running the orders API on an agent <!-- ddd-anchor:3-agent-%E3%81%A7%E6%B3%A8%E6%96%87-api-%E3%82%92%E8%B5%B7%E5%8B%95 -->

The Deployment creates orders API pods, and the scheduler selects nodes that meet placement constraints. The selected agent's kubelet and containerd start pod containers. If agent heartbeats stop, the control plane tracks the node's state. With another eligible node and an available control plane, controllers can create replacement pods and the scheduler can place them.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [RKE2 · Architecture](https://docs.rke2.io/architecture)
- [RKE2 · High Availability](https://docs.rke2.io/install/ha)
- [SUSE Rancher Manager · Rancher Architecture](https://ranchermanager.docs.rancher.com/reference-guides/rancher-manager-architecture/)
- [Kubernetes · Node heartbeats](https://kubernetes.io/docs/concepts/architecture/nodes/#node-heartbeats)

## 4. Implementation example: highly available RKE2 <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Brke2-%E3%81%AE%E9%AB%98%E5%8F%AF%E7%94%A8%E6%80%A7%E6%A7%8B%E6%88%90 -->
This example deploys three server VMs and agent VMs in a data center, using an external load balancer for a fixed registration address.

| Functional role | Component in this example |
|---|---|
| Deployment ownership | Operator workstation using kubectl |
| Fixed registration address | External Layer 4 load balancer |
| Cluster control and API | rke2-server VM × 3 |
| Cluster state store | Embedded etcd and local persistent disk on each rke2-server |
| Node registration and execution agent | rke2-agent VM |
| Orders API execution unit | Orders API Deployment / Pod |

- **Node registration token**: Provide the token at registration so an agent can join the cluster.

Include the fixed address in the TLS subject alternative names. Treat the token as a secret. The RKE2 setup does not require Rancher Manager.

Keep each server's data directory on persistent disk. Securely retain etcd snapshots and the original server token used when they were taken. If agents use a separate join token, it cannot substitute for the server token during recovery.

The customer operates VMs, RKE2 servers and agents, the external load balancer, tokens, and backups. The customer manages Kubernetes resources with kubectl and configures and upgrades RKE2. Agents register through the fixed address, while kubelet connects to the API through the agent's client-side load balancer.

This example combines official guidance and has not been deployed or tested. Choose VM sizing, agent count, a load balancer, backup storage, and restore procedures when designing the deployment.

Official documentation
- [RKE2 High Availability](https://docs.rke2.io/install/ha)
- [RKE2 Architecture](https://docs.rke2.io/architecture)
- [RKE2 backup and restore](https://docs.rke2.io/datastore/backup_restore)
