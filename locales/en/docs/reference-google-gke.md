# Google GKE Standard: managed boundaries and node updates <!-- ddd-anchor:google-gke-standard-%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E5%A2%83%E7%95%8C%E3%81%A8%E3%83%8E%E3%83%BC%E3%83%89%E6%9B%B4%E6%96%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Follow the Google Kubernetes Engine (GKE) managed control plane, Standard node pools, deployment, and replacement. This example uses a regional GKE Standard cluster to show explicit node pool configuration, scaling, and upgrades. Autopilot is a point of comparison, not the mode used here.

Sources: [GKE overview](https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview) and [Choose a cluster mode](https://cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode)

## 2. Managed boundaries <!-- ddd-anchor:2-%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E5%A2%83%E7%95%8C -->
Google Cloud manages the GKE control plane and system components. In Standard, customers choose node pools and infrastructure settings and share responsibility for operating the nodes. In Autopilot, Google takes on more responsibility for nodes, capacity scaling, and infrastructure security settings. Customers still configure workloads and access and protect their applications and data.

Sources: [GKE overview](https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview) and [GKE modes](https://cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode)

## 3. Node model in this example <!-- ddd-anchor:3-%E6%8E%A1%E7%94%A8%E3%81%99%E3%82%8B%E3%83%8E%E3%83%BC%E3%83%89%E6%96%B9%E5%BC%8F -->
Use multiple node pools in a regional Standard cluster. The diagram separates platform and application workloads as an example; GKE Standard does not prescribe two fixed pool types like AKS system and user pools. Node counts, machine types, region, and autoscaling settings have not been selected, so the model has no replica counts. In Autopilot, GKE manages nodes based on pod resource requests rather than requiring the customer to design node pools.

Sources: [About node pools](https://cloud.google.com/kubernetes-engine/docs/concepts/node-pools) and [GKE Autopilot overview](https://cloud.google.com/kubernetes-engine/docs/concepts/autopilot-overview)

## 4. APIs and deployment <!-- ddd-anchor:4-api-%E3%81%A8%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->
Operators manage the cluster with the Google Cloud API or gcloud and apply Deployments through the Kubernetes API. The GKE control plane schedules pods onto node pools, and the nodes pull images from Artifact Registry. A Service and external load balancer provide the user-facing entry point.

Sources: [GKE overview](https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview) and [Artifact Registry with GKE](https://cloud.google.com/artifact-registry/docs/integrate-gke)

## 5. Updates and replacement <!-- ddd-anchor:5-%E6%9B%B4%E6%96%B0%E7%BD%AE%E6%8F%9B -->
GKE upgrades the control plane and nodes separately. For Standard pools, choose an upgrade strategy such as surge or blue-green. Nodes are drained and pods move to other nodes during an upgrade. A pool can be upgraded after the control plane, but these operations need not finish together. The regional Standard control plane is designed to remain available during upgrades, and its SLA covers the eligible control-plane API. It does not guarantee uninterrupted workloads during node upgrades.

Sources: [Manually upgrade a cluster](https://cloud.google.com/kubernetes-engine/docs/how-to/upgrading-a-cluster) and [Manage cluster lifecycle changes](https://cloud.google.com/kubernetes-engine/docs/concepts/managing-clusters)

## 6. Reading the logical diagram <!-- ddd-anchor:6-%E8%AB%96%E7%90%86%E5%9B%B3%E3%81%AE%E8%AA%AD%E3%81%BF%E6%96%B9 -->
Follow the Google Cloud and Kubernetes API entry points to the GKE control plane, illustrative platform and application pools, and workloads. Artifact Registry supplies images, and the external load balancer provides the public entry point. Showing Standard pools makes clear how this differs from Autopilot, where customers do not design the nodes.

Sources: [GKE modes](https://cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode) and [About node pools](https://cloud.google.com/kubernetes-engine/docs/concepts/node-pools)

## 7. Scenario: APIs, deployment, and replacement in order <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E5%90%8C%E3%81%98%E9%A0%86%E5%BA%8F%E3%81%AE-api%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4%E7%BD%AE%E6%8F%9B -->
1. **Submit**: The operator sends cluster settings or a Deployment to the Google Cloud or Kubernetes API.
2. **Schedule**: The GKE control plane assigns pods to Standard pools by role, and the nodes pull images from Artifact Registry.
3. **Expose**: A Service and external load balancer expose the workload externally.
4. **Replace**: After upgrading the control plane, add nodes with the chosen pool strategy, drain and reschedule workloads, and remove old nodes.

## 8. References <!-- ddd-anchor:8-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [GKE overview](https://cloud.google.com/kubernetes-engine/docs/concepts/kubernetes-engine-overview)
- [Choose a cluster mode](https://cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode)
- [About node pools](https://cloud.google.com/kubernetes-engine/docs/concepts/node-pools)
- [Manually upgrade a cluster](https://cloud.google.com/kubernetes-engine/docs/how-to/upgrading-a-cluster)

## 9. Implementation example: regional GKE Standard cluster <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bgke-standard-%E3%81%AE%E3%83%AA%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3%E3%82%AF%E3%83%A9%E3%82%B9%E3%82%BF -->
Use separate platform and application pools in GKE Standard and expose an orders API packaged in Artifact Registry through an external Layer 4 load balancer.

| Functional role | Component in this example |
|---|---|
| Operator | gcloud and kubectl |
| Managed control API | Regional GKE control plane |
| Platform nodes (illustrative placement) | Compute Engine platform pool |
| Application nodes (illustrative placement) | Compute Engine application pool |
| Orders API execution unit | Orders API Deployment / Pod |
| Application exposure and routing | External passthrough Network Load Balancer |
| Container image storage | Artifact Registry |

- **Orders API LoadBalancer Service**: Maps the Service port to the orders API endpoints.

Separating platform and application pools is a placement choice for this example. Configure zone distribution, load balancer type, and node access to the repository to fit the workload.

The external passthrough Network Load Balancer uses node VMs as backends. Service rules on the nodes forward traffic to orders API pods. This example uses `externalTrafficPolicy: Local` so nodes with healthy local pods receive external traffic. Verify the regional control-plane placement separately from the zone configuration for each node pool.

GKE manages the control-plane lifecycle, and the control plane runs in a GKE-managed project. With the appropriate permissions, customers use the Kubernetes API and exposed cluster settings, and configure and manage Standard pools. The outer boundary is the Google Cloud service environment, while the cluster boundary is logical; neither denotes a single customer project or VPC. The load balancer and Artifact Registry are separate services.

This example combines official sources; it is not a real or tested deployment. Verify permissions, networking, and versions before deployment.

Official documentation
- [GKE cluster architecture](https://cloud.google.com/kubernetes-engine/docs/concepts/cluster-architecture)
- [GKE network isolation](https://cloud.google.com/kubernetes-engine/docs/concepts/network-isolation)
- [GKE cluster modes](https://cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode)
- [GKE node pools](https://cloud.google.com/kubernetes-engine/docs/concepts/node-pools)
- [GKE LoadBalancer Services](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/service-load-balancer)
- [Artifact Registry integration with GKE](https://cloud.google.com/artifact-registry/docs/integrate-gke)
- [GKE regional clusters and node locations](https://docs.cloud.google.com/kubernetes-engine/docs/concepts/regional-clusters)
