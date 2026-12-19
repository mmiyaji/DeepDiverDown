# K3s architecture <!-- ddd-anchor:k3s-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

This guide uses a small cluster hosting an orders API to illustrate servers and agents in the official K3s architecture. A server is a host running `k3s server`; an agent is a host running `k3s agent`. The diagram shows one illustrative server-and-agent topology.

Source: [K3s Architecture](https://docs.k3s.io/architecture)

## 2. Server and agent <!-- ddd-anchor:2-server-%E3%81%A8-agent -->

The server manages the K3s control plane and datastore. Agents do not host the control plane or datastore and register with the server. In the default setup shown here, both servers and agents run a kubelet, container runtime, and CNI. Experimental agentless servers are an exception: they do not register as nodes or run pods.

Source: [K3s Architecture](https://docs.k3s.io/architecture)

## 3. Deploying the orders API <!-- ddd-anchor:3-%E6%B3%A8%E6%96%87-api-%E3%81%AE%E6%8A%95%E5%85%A5 -->

Users work with Kubernetes resources through the K3s API on the server. Applying the orders API Deployment lets standard Kubernetes controllers and the scheduler reconcile desired pod state and placement. The agent's kubelet and runtime start the pods.

Sources: [K3s Architecture](https://docs.k3s.io/architecture) and [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)

## 4. Access through a Service <!-- ddd-anchor:4-service-%E7%B5%8C%E7%94%B1%E3%81%AE%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9 -->

Use a Service to reach orders API pods. Service endpoints track changes in the backing pods, so clients do not depend on individual pod names or IP addresses.

Source: [Kubernetes Service](https://kubernetes.io/docs/concepts/services-networking/service/)

## 5. Observing an agent failure <!-- ddd-anchor:5-agent-%E9%9A%9C%E5%AE%B3%E3%82%92%E8%A6%B3%E5%AF%9F%E3%81%99%E3%82%8B -->

If an agent host fails, the orders API pods on that host are affected. The control plane tracks cluster state and reconciles it with the Deployment’s desired state. Replacement placement and recovery time depend on agent configuration, available resources, and settings.

Sources: [K3s Architecture](https://docs.k3s.io/architecture) and [Kubernetes Workloads](https://kubernetes.io/docs/concepts/workloads/)

## 6. Implementation example: K3s with embedded etcd <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bk3s-%E3%81%AE%E7%B5%84%E3%81%BF%E8%BE%BC%E3%81%BF-etcd-%E6%A7%8B%E6%88%90 -->
Example deployment of an orders API in a small on-premises cluster with three K3s servers and multiple agents.

| Functional role | Component in this example |
|---|---|
| Configuration submission client | kubectl |
| Cluster control | K3s server VM × 3 |
| Cluster state store | Embedded etcd and local persistent disk on each K3s server |
| Node registration agent | K3s agent VM |
| Node execution and networking | K3s agent VM |
| Orders API execution unit | Orders API Deployment |
| Exposing the orders API | LoadBalancer Service / ServiceLB |

- **Fixed API and registration address**: Connects to servers through an external TCP load balancer.

Embedded etcd requires a voting majority. Include the fixed API and registration address in the TLS SAN of each server certificate. Keep ports used by ServiceLB available on the hosts and manage API and registration access separately from application exposure.

Keep the embedded etcd data directory on each server's persistent disk. Securely retain regular snapshots and the original server token needed to restore them.

The customer manages VMs, K3s configuration and upgrades, the fixed-registration load balancer, and data and snapshots. The customer uses kubectl with the Kubernetes API and manages server settings and agent registration. ServiceLB places pods on nodes where the required ports are free. Traffic arriving through NAT is forwarded to the Service through hostPort. Traffic that reaches the load balancer address without NAT is normally forwarded by Service rules such as those managed by kube-proxy. Configure public ports and eligible nodes to avoid conflicts with ports 80 and 443 used by the default Traefik deployment.

This representative setup combines official sources; it is not a real or tested deployment. Choose the load balancer, node counts, ports, backup destination, and restore procedure during deployment.

Official documentation
- [K3s High Availability Embedded etcd](https://docs.k3s.io/datastore/ha-embedded)
- [K3s Networking Services](https://docs.k3s.io/networking/networking-services)
- [K3s etcd snapshots](https://docs.k3s.io/cli/etcd-snapshot)
