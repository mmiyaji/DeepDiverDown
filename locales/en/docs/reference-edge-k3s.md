# Edge cluster with K3s <!-- ddd-anchor:k3s-%E3%81%AB%E3%82%88%E3%82%8B%E3%82%A8%E3%83%83%E3%82%B8%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example of a self-managed K3s cluster in an edge environment.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Administrators manage workloads on agents through the Kubernetes API on the K3s server. A single-server setup can use SQLite.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

This single-server diagram is not a highly available setup. If data must be kept through an outage and sent later, the workload or a separate system must provide buffering and retransmission.

## 4. Implementation example: self-managed K3s with one server <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B%E5%8D%98%E4%B8%80%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE%E8%87%AA%E4%B8%BB%E7%AE%A1%E7%90%86-k3s -->

A minimal example using a K3s server, SQLite, and an agent. No cloud service is assumed.

| Function | Component |
|---|---|
| Operator | Operator |
| Management server | K3s Server |
| Edge node | K3s Agent |
| On-site processing | Edge processing pod |
| Cluster state | SQLite |
| On-site sensors | Sensors |

This example places the server and agent on separate on-site hosts. The customer manages the hosts, K3s, networking, workloads, and SQLite backups, and uses the Kubernetes API with appropriate permissions. The example assumes no cloud service. It combines official guidance and has not been tested as a deployment.

[K3s architecture](https://docs.k3s.io/architecture)、[K3s datastore](https://docs.k3s.io/datastore)。

## 5. Implementation example: Ubuntu server and Raspberry Pi on a local LAN <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bubuntu-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%A8-raspberry-pi-%E3%81%AE%E7%8F%BE%E5%A0%B4-lan -->

Place an x86-64 management host running Ubuntu Server 24.04 and a supported Raspberry Pi running Ubuntu 24.04 arm64, such as a Pi 5 with a compatible Server image, on the same private LAN. Run a single K3s server on the management host and a K3s agent on the Pi using systemd. Use an arm64 image for the on-site processing pod and target the Pi for scheduling.

| Functional role | Implementing component |
|---|---|
| Operations and cluster management | kubectl on an operator workstation and the K3s server on Ubuntu |
| Edge execution | K3s agent, kubelet, and containerd on a Raspberry Pi |
| Cluster state persistence | Embedded SQLite on the management host's SSD |
| Data collection | Application in the pod and sensors on the local LAN |

The agent connects to TCP 6443 on the server. With the default Flannel VXLAN backend, the pod network needs UDP 8472 between nodes; confine it to the local network. For the single server, securely back up the SQLite data and the original server token required for restoration. If observations must be buffered and sent after an outage, design separate storage and retransmission for the pod. SQLite stores cluster state, not sensor observations.

The customer manages the OS on both hosts, K3s, API connectivity, sensor integration, and backups. This untested configuration combines multiple official sources; it is not a real deployment. Check supported Pi models, images, sensor protocols, and recovery steps before deployment.

- [K3s architecture](https://docs.k3s.io/architecture)
- [K3s requirements and ports](https://docs.k3s.io/installation/requirements)
- [K3s Flannel network options](https://docs.k3s.io/installation/network-options)
- [K3s datastore backup and restore](https://docs.k3s.io/datastore/backup-restore)
