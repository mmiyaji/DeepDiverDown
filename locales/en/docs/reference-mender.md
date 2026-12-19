# Mender overview: server, device authentication, and A/B updates <!-- ddd-anchor:mender-%E3%81%AE%E6%A6%82%E8%A6%81%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%83%87%E3%83%90%E3%82%A4%E3%82%B9%E8%AA%8D%E8%A8%BCab-%E6%9B%B4%E6%96%B0 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Mender distributes over-the-air software updates to device fleets. Mender Server centrally manages deployments, and clients check for updates. The sources were accessed on November 28, 2026. Update types include full OS images, application updates (Update Modules replacing files, directories, or container images), combinations of both, and Enterprise orchestration. The latter uses a Manifest to define per-component artifacts and the update strategy. It coordinates updates and rollback across devices but does not guarantee atomic completion or recovery under arbitrary failures. Delta updates are mentioned as a way to reduce transfer size; their details were not verified. The C++ client is Apache 2.0; the public mender-server repository states Apache License 2.0 unless otherwise noted. Check the terms for Enterprise deployment compositions and images separately. Like Eclipse hawkBit, Mender has a server role that manages device update distribution.

- [Mender overview](https://docs.mender.io/overview/introduction)
- [mendersoftware/mender](https://github.com/mendersoftware/mender)

## 2. Server <!-- ddd-anchor:2-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC -->

Operators register Mender Artifacts and create deployments for devices through the management UI or API. The server spans repositories collected under mender-server on GitHub. Only useradm and tenantadm were confirmed in the sources checked. Details of deployments, inventory, workflows, database products, and storage products were not verified. An evaluation hostname suggests S3-compatible storage without identifying the product. Enterprise deployments require a paid license.

- [mendersoftware/mender-server](https://github.com/mendersoftware/mender-server)

## 3. Device authentication <!-- ddd-anchor:3-%E3%83%87%E3%83%90%E3%82%A4%E3%82%B9%E8%AA%8D%E8%A8%BC -->

A device authentication set combines identity attributes (such as a MAC address), a public key, and a tier (standard, micro, or system). The device keeps its private key and signs authentication requests. States include pending, accepted, rejected, and preauthorized. An administrator can approve a received request or preauthorize an authentication set before it connects. Enterprise also offers client-certificate authentication through mender-gateway. After approval the server issues a JWT; mender-auth holds it and exposes it over D-Bus, and mender-update sends it in the Authorization header on API calls. The default lifetime is one week, with automatic renewal. Tenant tokens and polling intervals were not verified.

- [Device authentication](https://docs.mender.io/overview/device-authentication)

## 4. Client <!-- ddd-anchor:4-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88 -->

The client consists of mender-auth for identity and token handling and mender-update for checking, fetching, applying, and reporting updates. The device periodically polls the server; the default interval was not verified.

## 5. A/B partition updates and rollback <!-- ddd-anchor:5-ab-%E3%83%91%E3%83%BC%E3%83%86%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AE%E6%9B%B4%E6%96%B0%E3%81%A8%E3%83%AD%E3%83%BC%E3%83%AB%E3%83%90%E3%83%83%E3%82%AF -->

A full OS image update writes the image to the inactive partition and reboots into it. Booting the new partition is a trial. The device commits only after the configured checks pass. Rollback requires compatible client and bootloader integration, and recovery conditions depend on the failure. A full-image update requires a reboot and can transfer more data without delta updates. Details of state scripts and bootloader integration were not verified.

- [Mender overview](https://docs.mender.io/overview/introduction)

## 6. Editions <!-- ddd-anchor:6-%E3%82%A8%E3%83%87%E3%82%A3%E3%82%B7%E3%83%A7%E3%83%B3 -->

Hosted Mender and Enterprise are available. The sources checked did not verify feature and pricing differences relative to Open Source and Professional.

## 7. Example: a self-managed server and embedded devices <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%A8%E7%B5%84%E3%81%BF%E8%BE%BC%E3%81%BF%E3%83%87%E3%83%90%E3%82%A4%E3%82%B9 -->

| Function | Component |
| --- | --- |
| Operator | Management UI or API |
| Management UI and API, device authentication, and deployment management | Mender Server (internal service boundaries not verified) |
| Artifact storage | Storage appears to be S3-compatible; the product was not verified. |
| Authentication | mender-auth on the device |
| Check and apply updates | mender-update on the device |
| Update target and rollback | Two OS partitions in an A/B layout |

The user operates Mender Server on their own server and the client on Linux-based embedded devices. The example illustrates official documentation, not a customer case or tested deployment. Bootloader integration, networking, TLS, and fleet size were not verified.

- [Mender Server repository license](https://github.com/mendersoftware/mender-server/blob/main/LICENSE)
- [Mender update checks and rollback](https://docs.mender.io/overview/customize-the-update-process)
- [Mender orchestrated updates](https://docs.mender.io/orchestrate-updates/overview)
