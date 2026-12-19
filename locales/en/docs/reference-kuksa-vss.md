# Vehicle data with Eclipse Kuksa and VSS <!-- ddd-anchor:eclipse-kuksa-%E3%81%A8-vss-%E3%81%AE%E8%BB%8A%E4%B8%A1%E3%83%87%E3%83%BC%E3%82%BF -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review signal sharing with Eclipse Kuksa Databroker and Vehicle Signal Specification (VSS).

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

A signal provider translates CAN signals according to DBC-to-VSS mappings and publishes them to the Databroker. Apps obtain the signals through the Databroker API.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

VSS defines signal names, types, and semantics. It does not prescribe transport, DBC mappings, access rights, or update rates. This Eclipse blueprint example illustrates status reads only, not a real-vehicle control path.

## 4. Example: signal sharing in an Eclipse SDV blueprint <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Beclipse-sdv-%E3%83%96%E3%83%AB%E3%83%BC%E3%83%97%E3%83%AA%E3%83%B3%E3%83%88%E3%81%AE%E4%BF%A1%E5%8F%B7%E5%85%B1%E6%9C%89 -->

Read-only example using the CAN Provider and Kuksa Databroker. Actual signals and mappings vary by vehicle.

| Function | Component |
|---|---|
| Vehicle network | CAN bus |
| Signal translation | CAN Provider |
| Vehicle data sharing | Kuksa Databroker |
| In-vehicle application | In-vehicle application |
| Signal mappings | DBC / VSS mapping |
| Vehicle signal definitions | Vehicle Signal Specification |

The CAN Provider, Databroker, and app share one vehicle computer in the diagram. The source ECU and CAN bus are separate. The user selects computer, software, permissions, and the DBC-to-VSS mapping. No real ECU, CAN connection, or vehicle is selected. This untested illustration combines official sources.

[Eclipse SDV blueprint architecture](https://sdv-blueprints.eclipse.dev/docs/e2e-demo-blueprint/architecture/)、[Signal mapping](https://sdv-blueprints.eclipse.dev/docs/e2e-demo-blueprint/signal-mapping/)。

## 5. Example: Eclipse SDV bench on Raspberry Pi 5 with Ankaios <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Braspberry-pi-5-%E3%81%A8-ankaios-%E3%81%AE-eclipse-sdv-%E3%83%99%E3%83%B3%E3%83%81 -->

This example follows only the readback path from the Arduino LED ECU in the official end-to-end Demo Blueprint. Eclipse Ankaios 0.7.0 runs Kuksa Databroker 0.6.0 and CAN Provider 0.4.4 with Podman on Raspberry Pi 5 and Ubuntu 24.04. The containers share the host network namespace in the documented example.

| Functional role | Implementing component |
|---|---|
| Bench analogue of a vehicle network | Arduino MCP2515, bench CAN bus, and Raspberry Pi CAN HAT with SocketCAN |
| Signal translation | Read path in Kuksa CAN Provider |
| Vehicle data sharing | Current VSS values and gRPC in Kuksa Databroker |
| Application reading demo signals | `databroker-cli` on the Pi's diagnostic terminal |
| Signal definitions and mappings | COVESA VSS and the demo's DBC-to-VSS mapping JSON |

The user manages the Pi, Arduino, bench CAN, Ankaios, containers, and signal definitions. This illustrative configuration combines official materials and has not been tested in the repository. Validate hardware, versions, networking, and access controls for the bench environment.

The CAN Provider receives `BlinkerStatus` and updates current values in the Databroker. The diagnostic client subscribes over local gRPC. This describes readback on a physical bench, not real-vehicle CAN integration or validation of vehicle functional safety or performance.

- [Eclipse SDV E2E Demo architecture](https://sdv-blueprints.eclipse.dev/docs/e2e-demo-blueprint/architecture/)
- [Eclipse SDV hardware bill of materials](https://sdv-blueprints.eclipse.dev/docs/e2e-demo-blueprint/hardware/)
- [Eclipse SDV VSS and CAN signal mapping](https://sdv-blueprints.eclipse.dev/docs/e2e-demo-blueprint/signal-mapping/)
- [Eclipse SDV communication workflow](https://sdv-blueprints.eclipse.dev/docs/e2e-demo-blueprint/communication-workflow/)
- [Kuksa Databroker user guide](https://github.com/eclipse-kuksa/kuksa-databroker/blob/main/doc/user_guide.md)
