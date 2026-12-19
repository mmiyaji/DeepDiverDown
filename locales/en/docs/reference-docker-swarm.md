# Docker Swarm Mode Service Scheduling <!-- ddd-anchor:docker-swarm-mode-%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%82%B9%E3%82%B1%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0 -->

## 1. Services and desired state <!-- ddd-anchor:1-%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9%E3%81%A8%E6%9C%9B%E3%81%BE%E3%81%97%E3%81%84%E7%8A%B6%E6%85%8B -->

In Swarm mode, the service definition specifies the desired state, including the image, command, networks, resources, update policy, and replica count. The manager's orchestrator reconciles the swarm with that state.

Sources: [How services work](https://docs.docker.com/engine/swarm/how-swarm-mode-works/services) and [Swarm mode](https://docs.docker.com/engine/swarm/)

## 2. Task assignment and scheduling <!-- ddd-anchor:2-%E3%82%BF%E3%82%B9%E3%82%AF%E5%89%B2%E3%82%8A%E5%BD%93%E3%81%A6%E3%81%A8-scheduler -->

When a service is deployed, the orchestrator creates the needed tasks and the scheduler selects a node for each. In a replicated service, a slot is a logical replica position. A task moves forward through states such as ASSIGNED, PREPARING, and RUNNING. A container runs that task; Swarm does not move the failed task itself to another node.

Source: [How services work](https://docs.docker.com/engine/swarm/how-swarm-mode-works/services)

## 3. Deploying the orders API <!-- ddd-anchor:3-%E6%B3%A8%E6%96%87-api-%E3%81%AE%E3%83%87%E3%83%97%E3%83%AD%E3%82%A4 -->

Create the orders API as a replicated service and specify replicas, ports, an overlay network, resource reservations, and placement constraints. The scheduler assigns tasks to eligible workers. Unlike this replicated service, a global service runs one task on each eligible node.

Source: [Deploy services to a swarm](https://docs.docker.com/engine/swarm/services)

## 4. Replacing failed tasks <!-- ddd-anchor:4-%E9%9A%9C%E5%AE%B3%E6%99%82%E3%81%AE%E7%BD%AE%E3%81%8D%E6%8F%9B%E3%81%88 -->

If an HTTP listener task fails its health check or crashes, the orchestrator replaces it with a new task according to desired state and the restart policy. Draining a node stops its Swarm service tasks and replaces them on eligible Active nodes. Drain does not affect standalone containers started with docker run or Docker Compose.

Sources: [How services work](https://docs.docker.com/engine/swarm/how-swarm-mode-works/services) and [Administer and maintain a swarm](https://docs.docker.com/engine/swarm/admin_guide/)

## 5. Rolling updates <!-- ddd-anchor:5-%E3%83%AD%E3%83%BC%E3%83%AA%E3%83%B3%E3%82%B0%E6%9B%B4%E6%96%B0 -->

A rolling update follows the configured parallelism and delay. With the default behavior shown here, an updated task reaching RUNNING allows the rollout to advance, and a failure pauses it. UpdateConfig controls the actual rollout. RUNNING alone does not establish that the application is ready to serve requests.

Source: [Apply rolling updates to a service](https://docs.docker.com/engine/swarm/swarm-tutorial/rolling-update)

## 6. Example deployment: Docker Engine and the routing mesh <!-- ddd-anchor:6-%E5%AE%9F%E8%A3%85%E4%BE%8Bdocker-engine-%E3%81%A8-routing-mesh -->
This example rolls out the orders API across Docker Engine manager and worker VMs while keeping it reachable through the same name and published port.

| Functional role | Component in this example |
|---|---|
| Replica count and configuration | Service specification for docker service |
| Placement control | Three Docker Engine swarm manager VMs |
| Task placement decisions | Raft-elected swarm manager leader |
| Management state persistence | Docker data directory on each manager's persistent disk |
| Container execution | Orders API service tasks on worker VMs |
| Container worker nodes | Docker Engine on worker VMs |
| Rolling update policy | Service UpdateConfig |

- **Ingress routing mesh**. A node accepts traffic even if it has no local task and forwards it to a running task for the service.
- **Container registry**. Make the deployment image available for nodes to pull.

This example publishes a port in ingress mode through the routing mesh. Host-mode publishing uses a different traffic path. Configure authentication for private images.

Deploy three manager VMs. Persist Raft state under `swarm` in each manager's Docker data directory, maintain a quorum during normal operations, and keep recovery backups separately. The orders API is treated as a stateless task.

The customer manages the VMs, Docker Engine, managers and workers, service configuration, permissions, and backups. Configure services and rollouts through a manager's Docker CLI or API. The routing mesh accepts traffic at the published port on a node and sends it to a running task. The registry provider and operator are unspecified; it is shown outside the swarm.

This example combines official guidance. It is not a documented or tested deployment. Choose the worker count, networking, registry, image authentication, and backup location at deployment time.

Official documentation
- [Swarm services](https://docs.docker.com/engine/swarm/services/)
- [Swarm mode routing mesh](https://docs.docker.com/engine/swarm/ingress/)
- [Rolling updates](https://docs.docker.com/engine/swarm/swarm-tutorial/rolling-update/)
- [Docker swarm manager operations and backups](https://docs.docker.com/engine/swarm/admin_guide/)

- [Swarm task states](https://docs.docker.com/engine/swarm/how-swarm-mode-works/swarm-task-states/)
- [Drain a node in a Docker swarm](https://docs.docker.com/engine/swarm/swarm-tutorial/drain-node/)
