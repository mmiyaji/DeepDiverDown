# Kubernetes core architecture <!-- ddd-anchor:kubernetes-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Shows how to deploy an orders API using a standard Kubernetes control plane, worker nodes, Pods, and a Service. The diagram is a logical illustration, not the node count, networking, or availability of a particular cluster.

Sources: [Cluster Architecture](https://kubernetes.io/docs/concepts/architecture/) and [Workloads](https://kubernetes.io/docs/concepts/workloads/).

## 2. Submit to the API <!-- ddd-anchor:2-api-%E3%81%B8%E3%81%AE%E6%8A%95%E5%85%A5 -->

The user sends the desired Deployment state to the API server with a tool such as `kubectl apply`. The API server is the cluster’s API entry point. A Deployment manages Pods through a ReplicaSet, not directly.

Source: [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/).

## 3. Schedule and start Pods <!-- ddd-anchor:3-%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0%E3%81%A8-pod-%E3%81%AE%E8%B5%B7%E5%8B%95 -->

The Deployment controller checks the specified Pod state and reconciles the necessary ReplicaSets. The scheduler assigns unscheduled Pods to nodes, and each node’s kubelet starts Pods through the container runtime. The diagram shows logical handoffs that read and write state through the API server. Placement and rescheduling depend on cluster state and configuration.

Sources: [Cluster Architecture](https://kubernetes.io/docs/concepts/architecture/), [Pods](https://kubernetes.io/docs/concepts/workloads/pods/), and [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/).

## 4. Reach the orders API through a Service <!-- ddd-anchor:4-service-%E7%B5%8C%E7%94%B1%E3%81%AE%E6%B3%A8%E6%96%87-api -->

The selector-based Service in this example provides an entry point without requiring clients to address individual Pod IPs. The control plane records matching Pods in EndpointSlices. The EndpointSlice API became stable in Kubernetes v1.21. Traffic normally goes to eligible endpoints, normally ones that are ready, not necessarily to every Pod that matches the selector. Clients use the Service name instead of individual Pod names.

Source: [Service](https://kubernetes.io/docs/concepts/services-networking/service/).

## 5. Observe a worker failure <!-- ddd-anchor:5-worker-%E9%9A%9C%E5%AE%B3%E3%82%92%E8%A6%B3%E5%AF%9F%E3%81%99%E3%82%8B -->

The control plane monitors Node status and Lease heartbeats updated by the kubelet through the API. Lost Pods do not notify controllers directly. Failure handling and eviction timing depend on node conditions, taints and tolerations, and control-plane settings. When the ReplicaSet controller detects a shortage of active Pods, it creates replacements, and the scheduler selects eligible nodes. Recovery and timing depend on available capacity and configuration. The diagram shows this reconciliation.

Sources: [Workloads](https://kubernetes.io/docs/concepts/workloads/) and [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/).

## 6. Check the rollout <!-- ddd-anchor:6-%E3%83%AD%E3%83%BC%E3%83%AB%E3%82%A2%E3%82%A6%E3%83%88%E3%81%AE%E7%A2%BA%E8%AA%8D -->

A Deployment rolls out when its Pod template (`.spec.template`) changes. Changing only the replica count does not trigger a rollout. With the RollingUpdate strategy, the Deployment uses the ReplicaSet for the new template and gradually replaces old Pods. Use a command such as `kubectl rollout status` to check status; consider rolling back from retained Deployment history if a problem occurs.

Source: [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/).

## 7. Implementation example: kubeadm with stacked etcd <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bkubeadm-%E3%81%A8-stacked-etcd -->
Runs the orders API on on-premises virtual machines using the kubeadm stacked etcd topology.

| Functional role | Component in this example |
|---|---|
| Configuration submission client | kubectl |
| API server | 3 control-plane VMs |
| Replica reconciliation | 3 control-plane VMs |
| Node placement | 3 control-plane VMs |
| Cluster state store | An etcd static Pod and local persistent disk on each control-plane VM |
| Node agent | kubelet and containerd on each worker VM |
| Orders API execution unit | Orders API Deployment / Pod |
| Internal access to the orders API | ClusterIP Service |

- **TCP load balancer for the API**. Distributes connections to port 6443 on the API servers behind a common DNS name.

Enable traffic between control-plane nodes and for the Pod network, and select a CNI implementation separately. An external etcd topology using a separate set of VMs is another option.

By default, kubeadm’s local etcd stores state in `/var/lib/etcd` on each control-plane VM. In this example, that location is on a persistent disk. Use the API TCP load balancer’s shared address for `ControlPlaneEndpoint` and make it reachable from operator machines and workers.

The user operates the VMs, Kubernetes and kubeadm configuration and upgrades, CNI, load balancer, certificates, and etcd backups. Use kubectl to manage Kubernetes API resources within the caller’s authentication and authorization. This example does not choose a CNI implementation; select and configure one across the cluster as part of deployment. The API load balancer is outside the cluster.

This representative configuration combines several official sources; it is neither a real deployment nor a tested configuration. Finalize the VM count, network implementation, image source, and backup destination when deploying.

Official documentation
- [Cluster Networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/)
- [Creating Highly Available Clusters with kubeadm](https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/)
- [Kubernetes Components](https://kubernetes.io/docs/concepts/overview/components/)
- [Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [kubeadm LocalEtcd configuration](https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/)

- [EndpointSlices](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Node health and heartbeats](https://kubernetes.io/docs/concepts/architecture/nodes/)
