# Basic OpenShift architecture <!-- ddd-anchor:openshift-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Reading Guide and Scope <!-- ddd-anchor:1-%E8%AA%AD%E3%81%BF%E6%96%B9%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Follow deployment of an Order API to an OpenShift Container Platform project and exposure through a Service and Route. OpenShift builds on Kubernetes APIs and workloads and combines them with platform capabilities such as identity, images, and routing. The diagram is a logical teaching example.

Sources: [OpenShift Container Platform 4.21 Building applications](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html-single/building_applications/index), [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)

## 2. Projects and API submission <!-- ddd-anchor:2-%E3%83%97%E3%83%AD%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%81%A8-api-%E3%81%B8%E3%81%AE%E6%8A%95%E5%85%A5 -->

The user selects a project, the OpenShift working scope corresponding to a Kubernetes namespace, and submits a Deployment through a client such as `oc apply`. The API server accepts resources and controllers reconcile the declared state.

Source: [OpenShift Container Platform 4.21 Building applications](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html-single/building_applications/index)

## 3. From Deployment to pods <!-- ddd-anchor:3-deployment-%E3%81%8B%E3%82%89-pod-%E3%81%B8 -->

A Deployment manages the Order API pod template. Controllers and the scheduler get the pods assigned to nodes. The kubelet and container runtime start pods on each node. Placement and rollout behavior depend on cluster state and configuration.

Sources: [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Kubernetes Cluster Architecture](https://kubernetes.io/docs/concepts/architecture/)

## 4. Service and Route <!-- ddd-anchor:4-service-%E3%81%A8-route -->

A Service provides a stable endpoint for Order API pods. An OpenShift Route exposes a Service externally using a hostname. DNS settings and router configuration are separate.

Source: [OpenShift Container Platform 4.21 Building applications](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html-single/building_applications/index)

## 5. Reconciliation after worker failure <!-- ddd-anchor:5-worker-%E9%9A%9C%E5%AE%B3%E6%99%82%E3%81%AE%E5%86%8D%E8%AA%BF%E6%95%B4 -->

If an Order API pod is lost during a worker failure, actual state diverges from the Deployment’s desired state. Controllers and the scheduler reconcile it, but placing a replacement depends on surviving nodes, resources, and scheduling constraints. This does not imply a fixed recovery time for OpenShift.

Sources: [Kubernetes Workloads](https://kubernetes.io/docs/concepts/workloads/), [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)

## 6. Check a rollout <!-- ddd-anchor:6-%E6%9B%B4%E6%96%B0%E3%81%AE%E7%A2%BA%E8%AA%8D -->

Updating a Deployment creates a new ReplicaSet, and progress can be inspected. Use an OpenShift CLI command such as `oc rollout status` to watch it and consider rolling back to a prior revision when needed.

Sources: [OpenShift Container Platform 4.21 Building applications](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html-single/building_applications/index), [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)

## 7. Implementation example: OpenShift Ingress Controller <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Bopenshift-%E3%81%A8-ingress-controller -->
Install OpenShift on customer-provisioned RHCOS control-plane and worker VMs on VMware vSphere, and expose the Order API through the default Ingress Controller.

| Functional role | Component in this example |
|---|---|
| Configuration submission client | oc CLI |
| Cluster management API | API L4 load balancer and RHCOS control-plane VMs |
| Application deployment and scheduling reconciliation | OpenShift control plane |
| Node agent | kubelet and CRI-O on RHCOS workers |
| Orders API execution unit | Orders API Deployment / Pod |
| Internal access to the orders API | Order API ClusterIP Service |
| External access route | Application L4 load balancer, TLS Route, and HAProxy router |

- **Wildcard DNS for the apps domain**. Resolve Route hostnames to the application load balancer.

Select the TLS termination mode on the Route. Edge terminates TLS at the router and uses plaintext to the backend. If the backend leg also requires TLS, choose re-encrypt or passthrough where appropriate.

The application operations diagram shows TCP 6443 on the API load balancer and TCP 80/443 on the application load balancer. A vSphere user-provisioned install also needs the Machine Config Server path on TCP 22623, bootstrap routing, and health checks as specified by Red Hat. The router forwards to pod endpoints for the Route's Service. etcd stores cluster state on each control-plane member's persistent disk.

The example runs router pods on workers and places application and API L4 load balancers and DNS outside the cluster. The customer provisions and operates vSphere VMs, networking, DNS, and load balancers and manages the cluster and workloads through supported OpenShift APIs and settings. Do not assume arbitrary direct editing of RHCOS or OpenShift-managed components.

This design combines public documentation; it is not a customer deployment or a validated topology. VM sizing, redundancy, load balancer product, and TLS termination mode were not determined.

Official documentation
- [OpenShift Ingress and load balancing](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html-single/ingress_and_load_balancing/index)
- [OpenShift Networking Operators](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html-single/networking_operators/index)
- [OpenShift user-provisioned infrastructure on vSphere](https://docs.redhat.com/en/documentation/openshift_container_platform/4.21/html/installing_on_vmware_vsphere/user-provisioned-infrastructure)
