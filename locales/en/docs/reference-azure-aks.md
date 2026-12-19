# Azure AKS: managed boundaries and node updates <!-- ddd-anchor:azure-aks-%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E5%A2%83%E7%95%8C%E3%81%A8%E3%83%8E%E3%83%BC%E3%83%89%E6%9B%B4%E6%96%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E7%AF%84%E5%9B%B2 -->
Follow the Azure Kubernetes Service (AKS) managed control plane, node pools, deployment, and node replacement. This example chooses AKS Standard cluster mode and the Standard pricing tier. Cluster mode and pricing tier are separate choices. AKS Automatic, virtual nodes, and direct management of Virtual Machine Scale Sets are outside this example.

Sources: [AKS core concepts](https://learn.microsoft.com/azure/aks/core-aks-concepts) and [Create node pools](https://learn.microsoft.com/azure/aks/create-node-pools)

## 2. Managed boundaries <!-- ddd-anchor:2-%E3%83%9E%E3%83%8D%E3%83%BC%E3%82%B8%E3%83%89%E5%A2%83%E7%95%8C -->
Azure manages the AKS control plane and provides Kubernetes management components such as the API server and scheduler. Customers manage workloads, networking, identities, node pool configuration, and upgrade policy. Agent nodes run in the customer's subscription, and AKS automates the node pool VM or VMSS lifecycle.

Sources: [AKS core concepts](https://learn.microsoft.com/azure/aks/core-aks-concepts) and [AKS architecture](https://learn.microsoft.com/azure/architecture/reference-architectures/containers/aks-start-here)

## 3. Node model in this example <!-- ddd-anchor:3-%E6%8E%A1%E7%94%A8%E3%81%99%E3%82%8B%E3%83%8E%E3%83%BC%E3%83%89%E6%96%B9%E5%BC%8F -->
Use a system node pool for platform workloads and a user node pool for the application. Node counts, VM SKUs, zones, and autoscaler ranges have not been selected, so the model specifies no replica counts. Virtual Machine Scale Sets are an implementation detail of AKS pools; applications use Kubernetes node pools.

Sources: [Create node pools](https://learn.microsoft.com/azure/aks/create-node-pools) and [Use system node pools](https://learn.microsoft.com/azure/aks/use-system-pools)

## 4. APIs and deployment <!-- ddd-anchor:4-api-%E3%81%A8%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->
Operators manage clusters and pools through the Azure API or CLI and apply Deployments through the Kubernetes API. The AKS control plane schedules pods to system or user pools; nodes pull images from Azure Container Registry (ACR). A Service and Azure Load Balancer provide the user-facing entry point.

Sources: [AKS core concepts](https://learn.microsoft.com/azure/aks/core-aks-concepts) and [Use ACR with AKS](https://learn.microsoft.com/azure/aks/cluster-container-registry-integration)

## 5. Updates and replacement <!-- ddd-anchor:5-%E6%9B%B4%E6%96%B0%E7%BD%AE%E6%8F%9B -->
In this example, a full AKS upgrade updates the control plane first, then each node pool in turn. A rolling upgrade cordons, drains, and replaces nodes; PDBs and spare capacity affect disruption. A control-plane-only upgrade does not upgrade the pools. If staging pool upgrades separately, verify the allowed Kubernetes version skew for the target version.

Sources: [Upgrade AKS control plane](https://learn.microsoft.com/azure/aks/upgrade-aks-control-plane) and [Node image upgrade](https://learn.microsoft.com/azure/aks/node-image-upgrade)

## 6. Reading the logical diagram <!-- ddd-anchor:6-%E8%AB%96%E7%90%86%E5%9B%B3%E3%81%AE%E8%AA%AD%E3%81%BF%E6%96%B9 -->
The administrator enters the AKS boundary through the Azure or Kubernetes API. Follow the control plane to the system pool, user pool, and workloads. ACR supplies images, and the load balancer provides the external entry point. The system/user split shows responsibilities, not a fixed VM count or placement.

Source: [Use system node pools](https://learn.microsoft.com/azure/aks/use-system-pools)

## 7. Scenario: APIs, deployment, and replacement in order <!-- ddd-anchor:7-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E5%90%8C%E3%81%98%E9%A0%86%E5%BA%8F%E3%81%AE-api%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4%E7%BD%AE%E6%8F%9B -->
1. **Submit**: The operator sends cluster settings or a Deployment to the Azure or Kubernetes API.
2. **Schedule**: The AKS control plane assigns pods to the user pool or, where needed, the system pool. The nodes pull images from ACR.
3. **Expose**: A Service and Azure Load Balancer expose the workload externally.
4. **Replace**: During a full upgrade, after the control plane, each node pool is drained and updated with new VMs so pods can be rescheduled.

## 8. References <!-- ddd-anchor:8-%E5%8F%82%E8%80%83%E8%B3%87%E6%96%99 -->
- [AKS core concepts](https://learn.microsoft.com/azure/aks/core-aks-concepts)
- [Create node pools](https://learn.microsoft.com/azure/aks/create-node-pools)
- [Use system node pools](https://learn.microsoft.com/azure/aks/use-system-pools)
- [Upgrade the AKS control plane](https://learn.microsoft.com/azure/aks/upgrade-aks-control-plane)

## 9. Implementation example: AKS Standard, ACR, and Load Balancer <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Baks-standardacrload-balancer -->
Separate AKS system and user pools, and expose the orders API on the user pool through a LoadBalancer Service.

| Functional role | Component in this example |
|---|---|
| Operator | kubectl and Microsoft Entra ID |
| Managed control API | AKS managed control plane |
| Platform node group | Azure VM Scale Set（System） |
| Application node group | Azure VM Scale Set（User） |
| Orders API execution unit | Orders API Deployment / Pod |
| Application exposure and routing | Azure Standard Load Balancer |
| Container image storage | Azure Container Registry |

- **Orders API LoadBalancer Service**: Maps the cloud load balancer to Kubernetes endpoints.

Specify placement in the user pool in the manifest. To strictly prevent application scheduling on the system pool, design taints and tolerations as well.

The public Standard Load Balancer uses nodes as backends. Kubernetes Service rules on the nodes forward traffic to pods. This example uses `externalTrafficPolicy: Local` so nodes with healthy orders API pods receive external traffic.

Microsoft operates the internal control-plane components, which customers cannot modify. With the appropriate permissions customers can use the Kubernetes API and exposed cluster settings. Microsoft and the customer share operation of Standard node pools; the customer sets VM sizes, counts, labels, and taints. The outer boundary is the Azure service environment, and the cluster boundary is logical; it does not place the control plane inside the customer VNet. The Entra tenant is a separate boundary from the subscription.

This example combines official sources; it is not a real or tested deployment. Verify permissions, networking, and versions before deployment.

Official documentation
- [AKS support policies](https://learn.microsoft.com/en-us/azure/aks/support-policies)
- [AKS cluster authentication](https://learn.microsoft.com/en-us/azure/aks/concepts-cluster-authentication)
- [AKS core concepts](https://learn.microsoft.com/azure/aks/core-aks-concepts)
- [AKS baseline architecture](https://learn.microsoft.com/en-us/azure/architecture/reference-architectures/containers/aks/baseline-aks)
- [Use a Standard Load Balancer in AKS](https://learn.microsoft.com/en-us/azure/aks/load-balancer-standard)
