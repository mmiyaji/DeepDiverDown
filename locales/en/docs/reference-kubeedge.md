# KubeEdge cloud and edge coordination <!-- ddd-anchor:kubeedge-%E3%81%AE%E3%82%AF%E3%83%A9%E3%82%A6%E3%83%89%E3%82%A8%E3%83%83%E3%82%B8%E9%80%A3%E6%90%BA -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review the management and edge components of KubeEdge and how workloads are placed.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The management side runs the Kubernetes API and CloudCore. EdgeCore’s EdgeHub connects to CloudCore’s CloudHub; the CloudCore controllers interact with the Kubernetes API. edged runs edge workloads.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

The management side does not assume any particular cloud provider. Offline capabilities and state synchronization depend on the configuration and workload.

## 4. Example: placing CloudCore and EdgeCore <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bcloudcore-%E3%81%A8-edgecore-%E3%81%AE%E9%85%8D%E7%BD%AE -->

Connects a management Kubernetes cluster to field devices without assuming a particular cloud provider.

| Function | Component |
|---|---|
| Cluster management API | Kubernetes API |
| Management-side gateway | KubeEdge CloudCore / CloudHub |
| Edge runtime | KubeEdge EdgeCore / EdgeHub |
| On-site processing | Edge workload |
| Field device | Field device |

This example separates management-side Kubernetes hosts and field edge devices. The user operates Kubernetes, CloudCore, EdgeCore, devices, connectivity, and authentication, and accesses the Kubernetes API according to assigned permissions. No cloud provider is assumed. This untested example combines multiple sources and is not a customer deployment.

[CloudHub](https://kubeedge.io/docs/architecture/cloud/cloudhub/)、[EdgeHub](https://kubeedge.io/docs/architecture/edge/edgehub/)。

## 5. Example: self-managed Kubernetes and Ubuntu EdgeCore <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E4%B8%BB%E7%AE%A1%E7%90%86-kubernetes-%E3%81%A8-ubuntu-edgecore -->

The management zone runs CloudCore in an Ubuntu Kubernetes cluster using `keadm init`. The Ubuntu edge host provides containerd, joins through `keadm join`, and runs EdgeCore as a systemd service. Both sides use the same KubeEdge release and a compatible Kubernetes version.

| Functional role | Implementing component |
|---|---|
| Cluster management | Kubernetes API server and management-side etcd |
| Management connectivity | CloudHub in the CloudCore pod |
| Device connection and runtime | EdgeCore's EdgeHub and edged, plus containerd |
| Device metadata | MetaManager persists metadata to local SQLite. |
| Local observation processing | A pod on the device and peripherals on the local LAN |

The example uses TLS WebSocket connections initiated by the device to CloudHub. Verify join authentication and reachability of CloudHub and the certificate service for the selected release and configuration. SQLite stores synchronized device metadata; it does not buffer or resend application observations. Offline execution is limited to work whose synchronized configuration, local images, and dependencies remain available.

Management and field systems occupy separate physical zones. CloudCore and the API run in management Kubernetes; EdgeCore and containerd run on edge hosts. The user manages hosts, Kubernetes, KubeEdge, connectivity, authentication, and workloads. Keadm does not install Kubernetes or a container runtime. This untested example combines official sources rather than showing a real deployment. Validate networking, authentication, device protocols, and supported versions before adoption.

- [Installing KubeEdge with Keadm](https://kubeedge.io/docs/setup/install-with-keadm/)
- [KubeEdge container runtime](https://kubeedge.io/docs/setup/prerequisites/runtime/)
- [KubeEdge EdgeHub](https://kubeedge.io/docs/architecture/edge/edgehub/)
- [KubeEdge MetaManager](https://kubeedge.io/docs/architecture/edge/metamanager/)
- [KubeEdge Edged](https://kubeedge.io/docs/architecture/edge/edged/)
- [Kubernetes control plane and etcd](https://kubernetes.io/docs/concepts/architecture/)
