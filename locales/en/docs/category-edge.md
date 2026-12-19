# Edge computing: device update distribution <!-- ddd-anchor:%E3%82%A8%E3%83%83%E3%82%B8%E3%82%B3%E3%83%B3%E3%83%94%E3%83%A5%E3%83%BC%E3%83%86%E3%82%A3%E3%83%B3%E3%82%B0%E3%81%AE%E9%81%95%E3%81%84 -->

Compare how software updates are distributed to devices.

| Aspect | Eclipse hawkBit | Mender |
| --- | --- | --- |
| Features | **Manage software update distribution to devices**. Operators manage artifacts and rollouts, while devices poll the DDI API to retrieve updates. | Authenticated OTA updates. Supported **A/B root filesystem updates** can be configured with automatic rollback. |
| Data and execution models | Manages artifacts, rollouts, and deployment state. The DDI example uses a pull model. PostgreSQL and an artifact volume are choices for this self-managed example, not universal product requirements. | Assigns Mender Artifacts to devices through deployments. Devices check periodically in a pull model. |
| Consistency and durability | Works with a device-side updater, for example SWUpdate with Suricatta. | In a supported A/B root filesystem setup, write to the inactive slot. Commit after the new slot boots; if switching or committing fails, the compatible bootloader and client restore the previous slot. |
| Scaling | Use the management UI, Management API, and DMF over AMQP. | Use an Update Module to update apps or containers. **Mender Orchestrator in the Enterprise plan** coordinates multiple components; check availability and compatible versions before choosing it. |
| Deployment and operations | Self-managed. The example uses Docker Compose for hawkBit, PostgreSQL, RabbitMQ, and a UI. | Self-hosted or Hosted Mender. |
| Best uses | Update distribution and rollout management for devices such as embedded Linux systems. | Full OS updates for embedded Linux systems, including automotive deployments. |
| Caveats | Select, configure, and verify a device-side updater for signature verification, update application, and rollback. Rollout management alone is not automotive OTA safety certification. | The documented self-managed server uses MongoDB for server data and object storage for artifacts. **Root filesystem updates** require a reboot. Update Module reboot and rollback behavior depends on the module. |
| License | EPL-2.0, as stated in the official Eclipse hawkBit repository. | The public client and server repositories use Apache-2.0 unless otherwise noted. **Hosted and Enterprise** terms and feature availability are separate. |

This comparison starts from the November 2026 reference and rechecks distribution, device-side apply and recovery behavior, and licensing against official sources. The exact version and configuration combination has not been tested.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- Self-host rollout management and choose your own device-side updater → **Eclipse hawkBit**
- Integrate management UI, Management API, or AMQP with existing operations → **Eclipse hawkBit**
- Use A/B partition updates and automatic rollback together → **Mender**
- Update the full operating system on embedded or automotive Linux devices → **Mender**
- Update just the application or container through an Update Module → **Mender**

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Eclipse hawkBit](https://hawkbit.eclipse.dev/)
- [Device integration API](https://hawkbit.eclipse.dev/concepts/device-integration/)
- [Mender overview](https://docs.mender.io/overview/introduction)
- [mendersoftware/mender](https://github.com/mendersoftware/mender)
