# Slack real-time messaging (2023 engineering article) <!-- ddd-anchor:slack-%E3%81%AE%E3%83%AA%E3%82%A2%E3%83%AB%E3%82%BF%E3%82%A4%E3%83%A0%E3%83%A1%E3%83%83%E3%82%BB%E3%83%BC%E3%82%B8%E3%83%B3%E3%82%B02023-%E5%B9%B4%E5%85%AC%E9%96%8B%E8%A8%98%E4%BA%8B -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E7%AF%84%E5%9B%B2 -->
This is the architecture that delivers messages and events to online clients as described in Slack Engineering's April 11, 2023 article, [Real-time Messaging](https://slack.engineering/real-time-messaging/). It reflects the architecture described at publication, not necessarily Slack's current internals. It describes traffic for Slack's own clients, not the public RTM API for external apps. The article does not establish a specific database, persistence details, delivery guarantees, or exact retry mechanisms.

## 2. Components and connections <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81%E3%81%A8%E6%8E%A5%E7%B6%9A -->
- On startup, the **client** gets a token and connection details from Webapp and establishes a WebSocket to a nearby region.
- **Envoy** terminates TLS at the edge and forwards traffic to the Gateway Server. The article also describes its use for load balancing.
- The **Gateway Server (GS)** is a stateful in-memory service that tracks connected users and channel subscriptions. It runs in several regions, with a mechanism to move connections from an unhealthy region to a nearby healthy one.
- **Webapp** is the Hacklang backend serving the client API. The gateway fetches user and channel membership information from it.
- The **Admin Server (AS)** is a stateless relay between Webapp and Channel Servers. It uses the channel ID and consistent hashing to locate the appropriate Channel Server.
- The **Channel Server (CS)** is a stateful in-memory service that keeps part of its assigned channels' history and sends events to gateways subscribed to those channels. Channel here covers both ordinary Slack channels and abstract IDs representing users or other entities.
- **CHARM and Consul** manage the Channel Server consistent hash ring and service discovery. The article describes Channel Servers registering with Consul and the Admin and Channel Servers discovering configuration.
- The **Presence Server** keeps online presence in memory. Clients look up presence through the gateway and receive changes for a subset of the users visible on screen.

## 3. Regular messages and transient events <!-- ddd-anchor:3-%E9%80%9A%E5%B8%B8%E3%81%AE%E3%83%A1%E3%83%83%E3%82%BB%E3%83%BC%E3%82%B8%E3%81%A8%E4%B8%80%E6%99%82%E3%82%A4%E3%83%99%E3%83%B3%E3%83%88 -->
For a regular chat message, the client sends it through the **Webapp API → Admin Server → appropriate Channel Server**. The Channel Server fans it out to subscribed gateways in each region, which deliver it to connected recipients. When a client connects, its gateway fetches the user's channel memberships and subscribes asynchronously to the corresponding Channel Servers. A consistent hash ring determines the Channel Server for each channel.

Transient events such as typing indicators are not persisted to the database. The client sends them through **WebSocket → Gateway → Channel Server**, and subscribed gateways deliver them. This is separate from the regular message path. The article describes state-changing events such as reactions as following the regular message path.

## 4. Design choices and unknowns <!-- ddd-anchor:4-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E8%A6%8B%E3%81%A9%E3%81%93%E3%82%8D%E3%81%A8%E6%9C%AA%E7%A2%BA%E8%AA%8D%E4%BA%8B%E9%A0%85 -->
Key design choices are consistent-hash distribution, separate regions for client connections, channel-based subscriptions and fan-out, presence notifications limited to visible users, and replacement of stateful components. The article does not establish server counts, subscription counts per channel, resynchronization after WebSocket reconnect, loss, duplication or ordering guarantees, or undocumented persistence flows. Performance figures are historical, not an SLA or current guarantee.

## 5. Deployment example: Slack as described in the article <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%A8%98%E4%BA%8B%E3%81%AB%E7%A4%BA%E3%81%95%E3%82%8C%E3%81%9F-slack-%E3%81%AE%E6%A7%8B%E6%88%90 -->
The layout maps features to Slack Client, Envoy, Webapp, Admin Server, Channel Server, Gateway Server, Presence Server, CHARM, and Consul as described in the article. Regions A and B illustrate delivery across regions; they do not denote countries or an actual region count. The Slack Services boundary is logical and does not imply a particular cloud provider or account.

| Function | Components described in the article |
|---|---|
| API and connection setup | Slack Webapp |
| Connection termination and subscriptions | Envoy and each region's Gateway Server |
| Routing regular messages | Admin Server and consistent hash ring |
| Channel delivery | Channel Server and subscribed Gateway Servers |
| Placement and service discovery | CHARM and Consul |
| Online presence | Presence Server and Gateway |

[Slack Engineering: Real-time Messaging](https://slack.engineering/real-time-messaging/)、[Envoy overview](https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy)、[Consul service discovery](https://developer.hashicorp.com/consul/docs/discover)。

The 2D and 3D regions are logical groupings from the public article, not actual hosts, cloud or network boundaries, or present-day architecture. We do not infer multi-region placement for servers other than Gateways.
