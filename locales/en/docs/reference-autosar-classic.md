# AUTOSAR Classic Platform layers <!-- ddd-anchor:autosar-classic-platform-%E3%81%AE%E5%B1%A4 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review the core microcontroller software layers specified by AUTOSAR Classic Platform.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Application software components use the RTE to communicate with other components and platform services. BSW includes services, ECU abstraction, and microcontroller abstraction, and connects to hardware.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

AUTOSAR is a standard. The diagram does not represent a particular product or a certified ECU. Check licensing terms and the applicable release.

## 4. Example: standard Classic Platform roles <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bclassic-platform-%E3%81%AE%E6%A8%99%E6%BA%96%E6%A7%8B%E6%88%90%E4%BE%8B -->

Generic ECU architecture based on the AUTOSAR Classic specification, not a certified implementation.

| Function | Component |
|---|---|
| Embedded applications | Classic Application SWC |
| Application runtime | AUTOSAR RTE |
| System and communication services | Classic BSW Services |
| Hardware abstraction | ECU / MCU Abstraction |
| Microcontroller | Automotive microcontroller |

SWCs, the RTE, BSW, and the abstraction layers are shown as software on a Classic ECU with one MCU. The user selects the ECU, implementation, generation tools, configuration, and deployment. This is an untested illustration from the specifications, not a specific ECU product or verified deployment.

[AUTOSAR Classic Platform](https://www.autosar.org/standards/classic-platform)、[AUTOSAR standards](https://www.autosar.org/standards/r24-11)。

## 5. Example: CAN bench in the Classic Platform Workflow Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B%E6%A8%99%E6%BA%96-workflow-example-%E3%81%AE-can-%E3%83%99%E3%83%B3%E3%83%81 -->

This CAN bench with two ECUs is based on the first Classic Platform Workflow Example. The ECU Extract describes the part of the system assigned to an ECU, with ARXML as its exchange format. The diagram only shows the relationship between the application, generated RTE, BSW configuration, and a target-specific HEX artifact. It does not cover the entire current Workflow Example or provide deployment instructions.

| Functional role | Components used in this specification-based example |
|---|---|
| Embedded application and RTE | SWCs assigned to the ECU and a generated RTE |
| Platform services and abstraction | Classic BSW, CAN Interface, and CAN Driver for the target |
| Runtime and communication | Two ECUs with CAN-capable MCUs and a bench CAN bus |
| Build dependencies | ECU Extract, target MCU BSW/MCAL, and toolchain |

The diagram separates development-host artifacts from ECU A, the bench target. ECU B and the CAN bus are outside ECU A. It specifies no hardware or operational procedure. The untested bench diagram combines official sources and does not select products. The documentation does not prescribe a combination of MCU, BSW product, generation tools, or certified vehicle. Check usage terms for each chosen implementation and tool.

- [AUTOSAR Classic Platform Workflow Example](https://www.autosar.org/standards/classic-platform)
- [AUTOSAR R24-11 Classic Layered Software Architecture](https://www.autosar.org/fileadmin/standards/R24-11/CP/AUTOSAR_CP_EXP_LayeredSoftwareArchitecture.pdf)
- [AUTOSAR R24-11 releases](https://www.autosar.org/standards/r24-11)
