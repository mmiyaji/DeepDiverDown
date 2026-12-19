# Eclipse hawkBit device updates <!-- ddd-anchor:eclipse-hawkbit-%E3%81%AE%E7%AB%AF%E6%9C%AB%E6%9B%B4%E6%96%B0 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review device software update distribution with Eclipse hawkBit.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The operator manages update artifacts and rollouts. The device updater polls the DDI API, obtains and installs the assigned artifact, and reports the result.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

DDI carries device assignments and result reports, separately from DMF and its RabbitMQ dependency. The device updater verifies supported package signatures and applies the update. Trial boot, commit, and rollback depend on device integration and policy. hawkBit itself does not guarantee recovery or safety certification.

## 4. Example: hawkBit and a device updater <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bhawkbit-%E3%81%A8%E7%AB%AF%E6%9C%AB-updater -->

Uses hawkBit DDI with a device-side updater. The user supplies the verification and installation implementation.

| Function | Component |
|---|---|
| Update operator | Update operator |
| Update distribution management | Eclipse hawkBit |
| Device update client | Device updater |
| Device software | Device software |
| Update payload | Update artifact |

This example separates the user-managed update server and field devices. The user manages the server, updater, installation, authentication, and artifacts. The example combines official sources and was not tested. Specific updater, validation, and recovery methods were not selected.

[Eclipse hawkBit](https://hawkbit.eclipse.dev/)、[Device integration API](https://hawkbit.eclipse.dev/concepts/device-integration/)。

## 5. Example: hawkBit Compose on Linux and devices using SWUpdate <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-%E3%81%AE-hawkbit-compose-%E3%81%A8-swupdate-%E7%AB%AF%E6%9C%AB -->

Run the official monolith/UI Compose configuration with PostgreSQL on a Linux management host. Follow the reference setup for database initialization and the `artifactrepo` volume. This example also gives PostgreSQL a persistent host volume for its data directory and places HTTPS termination in front of device-facing DDI. RabbitMQ in the Compose setup serves DMF; this device path uses DDI.

| Functional role | Implementing component |
|---|---|
| Distribution management | hawkBit UI、Management API、Update Server |
| Artifacts and metadata | SWU files in `artifactrepo`; device and deployment state in PostgreSQL |
| Device update client | SWUpdate / Suricatta on embedded Linux |
| Apply an update and restart | SWUpdate verifies the signature and writes to the standby root filesystem. Device policy controls reboot, and the bootloader selects the boot target. |

The user manages Docker Engine, hawkBit and its dependencies, storage, device SWUpdate, and boot configuration. This untested example combines official sources. Verify version compatibility, authentication, signatures, A/B startup checks, and recovery before adoption.

Device authentication uses separate DDI TargetTokens, HTTPS server verification, and SWU signature verification. The operator manages administrative login and device tokens. The device design handles restarting, boot validation, and rollback, while the agent reports results to DDI. Recovery from connectivity or power loss requires validating device retries, boot configuration, and storage.

- [hawkBit monolith with UI and PostgreSQL Compose](https://github.com/eclipse-hawkbit/hawkbit/blob/master/docker/postgres/docker-compose-monolith-with-ui-postgres.yml)
- [hawkBit monolith and artifact volume](https://github.com/eclipse-hawkbit/hawkbit/blob/master/docker/postgres/docker-compose-monolith-dbinit-postgres.yml)
- [hawkBit PostgreSQL and RabbitMQ dependencies](https://github.com/eclipse-hawkbit/hawkbit/blob/master/docker/postgres/docker-compose-deps-postgres.yml)
- [hawkBit DDI authentication](https://github.com/eclipse-hawkbit/hawkbit/wiki/Authentication)
- [SWUpdate Suricatta daemon](https://sbabic.github.io/swupdate/2024.12/suricatta.html)
- [SWUpdate signed images](https://sbabic.github.io/swupdate/signed_images.html)
- [SWUpdate boot and fallback](https://sbabic.github.io/swupdate/swupdate-best-practise.html)
