# AUTOSAR Adaptive Platform services <!-- ddd-anchor:autosar-adaptive-platform-%E3%81%AE%E3%82%B5%E3%83%BC%E3%83%93%E3%82%B9 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review AUTOSAR Adaptive Platform for high-performance ECUs and its integration with Classic.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Adaptive Applications access functional capabilities such as communication, execution management, and persistency through ARA interfaces. Integration between Classic ECU signals and Adaptive services uses an appropriate translation layer.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

The layers illustrate standard roles, not safety certification of a specific product. Classic/Adaptive placement and signal translation are implementation choices.

## 4. Example: standard Adaptive Platform roles <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Badaptive-platform-%E3%81%AE%E6%A8%99%E6%BA%96%E6%A7%8B%E6%88%90%E4%BE%8B -->

Example from the standard showing ARA functional clusters and a Classic ECU connection. The OS and placement of signal translation depend on the implementation.

| Function | Component |
|---|---|
| In-vehicle application | Adaptive Application |
| Standard runtime API | AUTOSAR ARA |
| Service communication | Communication Management |
| Execution and state management | Execution Management |
| Persistent data | Persistency |
| Underlying OS | POSIX OS |
| Connection to a Classic ECU | Classic ECU and signal translation |

A POSIX-compliant OS, the apps, and functional clusters run on the Adaptive ECU. The Classic ECU is a separate target. The user selects and manages ECUs, the OS, AUTOSAR implementations, and communication settings. The link and translation placement are unspecified. This is an untested example based on official specifications.

[AUTOSAR Adaptive Platform](https://www.autosar.org/standards/adaptive-platform/)、[AUTOSAR Classic Platform](https://www.autosar.org/standards/classic-platform)。

## 5. Example: Adaptive and Classic ECU integration based on R24-11 <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Br24-11-%E4%BB%95%E6%A7%98%E3%81%AB%E5%9F%BA%E3%81%A5%E3%81%8F-adaptive-classic-ecu-%E3%81%AE%E9%80%A3%E6%90%BA -->

The public AUTOSAR R24-11 specifications leave signal-to-service translation placement to the vehicle architecture: either a Classic gateway ECU or an Adaptive machine is possible. To illustrate separate logical boundaries, this example chooses Classic-side translation and SOME/IP over Ethernet. It does not show deployment or a connection to a real vehicle.

| Functional role | Components used in this specification-based example |
|---|---|
| Application and runtime | Adaptive Application process, ARA, and POSIX-compliant OS |
| Start, stop, and deployment | Execution Management, Execution Manifest, and Machine Manifest |
| Service communication | Communication Management and the SOME/IP Service Instance Manifest |
| Translation for the Classic ECU | Classic-side Translation SWC translating between SOME/IP service events and Sender/Receiver signals |
| Persistent data | Persistency API. Storage media are chosen by the implementation. |

Adaptive and Classic ECUs are shown on separate hardware, with Ethernet and deployment configuration separate. The user manages both ECU implementations, manifests, communication, and updates. This is an illustrative design from multiple public specifications. No communication-stack product or translation compatibility was verified, and the design was not run. The public specifications define functions and interfaces; specific OS products, boards, deployable ECU images, and real-vehicle certification are outside this example. AUTOSAR's Release Overview describes its internal Demonstrator as a tool for partial specification verification.

- [AUTOSAR Adaptive R24-11 Platform Design](https://www.autosar.org/fileadmin/standards/R24-11/AP/AUTOSAR_AP_EXP_PlatformDesign.pdf)
- [AUTOSAR Adaptive R24-11 Software Architecture](https://www.autosar.org/fileadmin/standards/R24-11/AP/AUTOSAR_AP_EXP_SWArchitecture.pdf)
- [AUTOSAR Classic R24-11 Layered Software Architecture](https://www.autosar.org/fileadmin/standards/R24-11/CP/AUTOSAR_CP_EXP_LayeredSoftwareArchitecture.pdf)
- [AUTOSAR Adaptive R24-11 Release Overview](https://www.autosar.org/fileadmin/standards/R24-11/AP/AUTOSAR_AP_TR_ReleaseOverview.pdf)

- [AUTOSAR R24-11 Glossary: Signal-to-Service Translation](https://www.autosar.org/fileadmin/standards/R24-11/FO/AUTOSAR_FO_TR_Glossary.pdf)
