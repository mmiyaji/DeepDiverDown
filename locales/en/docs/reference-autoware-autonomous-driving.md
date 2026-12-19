# Autoware autonomous driving architecture <!-- ddd-anchor:autoware-%E3%81%AE%E8%87%AA%E5%8B%95%E9%81%8B%E8%BB%A2%E5%87%A6%E7%90%86 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review the flow of information from observations to command outputs in Autoware's modular architecture.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Sensor data is preprocessed. Perception identifies objects and signals; localization uses sensors and maps. Planning generates a trajectory from perception, location, and map information, and control and the vehicle interface produce command outputs.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Architecture and algorithms depend on the vehicle, sensors, and operational design. Using Autoware or completing a simulation does not guarantee real-vehicle functional safety or safe operation.

## 4. Example: Autoware module architecture <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bautoware-%E3%81%AE%E3%83%A2%E3%82%B8%E3%83%A5%E3%83%BC%E3%83%AB%E6%A7%8B%E6%88%90%E4%BE%8B -->

Illustrative roles based on Autoware documentation. Sensors, vehicle-specific interfaces, and algorithms depend on the environment.

| Function | Component |
|---|---|
| Sensor data acquisition | Autoware Sensing |
| Surroundings perception | Autoware Perception |
| Trajectory planning | Autoware Planning |
| Trajectory tracking | Autoware Control |
| Vehicle interface | Autoware Vehicle Interface |
| Sensors | LiDAR, cameras, GNSS, and IMU |
| Localization | Autoware Localization |
| Map | Autoware map |
| Vehicle and actuators | Vehicle-side command targets |

This illustration distinguishes Autoware on a user-managed vehicle computer from sensors and vehicle-side command targets. The user owns computer, map, sensor, and vehicle interface choices. Hardware and vehicle networking are unspecified. This untested example combines official sources and does not document a real vehicle setup.

[Autoware module overview](https://autowarefoundation.github.io/AWSIM-Labs/main/Introduction/Autoware/)、[Autoware Core](https://autowarefoundation.github.io/autoware_core/main/)。

## 5. Example: Autoware and AWSIM Labs on Ubuntu <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bubuntu-%E4%B8%8A%E3%81%AE-autowareawsim-labs -->

An architecture example based on the official AWSIM Labs end-to-end demo. AWSIM Labs and Autoware with ROS 2 Humble run on an Ubuntu 22.04 workstation with an NVIDIA GPU. Autoware's `e2e_simulator.launch.xml` selects an AWSIM Labs vehicle and sensor kit and a map of Nishishinjuku.

| Functional role | Implementing component |
|---|---|
| Vehicle and observations | Virtual Lexus RX 450h and simulated LiDAR, cameras, GNSS, and IMU in AWSIM Labs |
| Sensing, perception, and localization | Autoware ROS 2 modules |
| Trajectory and simulated control | Autoware Planning, Control, and the AWSIM vehicle interface |
| Map | PCD point cloud and Lanelet2 OSM for the demo |
| Interprocess connection | ROS 2 Humble and Cyclone DDS. The official demo uses loopback. |

The user manages the workstation, Autoware, AWSIM Labs, DDS configuration, and maps. This example combines sources and has not been run in this repository. Check compatible versions, GPU, maps, and configuration before running the demo. This example is a local AWSIM Labs simulation and does not require AWS cloud services. Do not assume that another AWSIM demo uses the same vehicle, sensor kit, or configuration.

The vehicle interface targets a model inside the simulator. Physical vehicle integration is a separate engineering and verification problem. The demo does not establish real-vehicle functional safety or performance.

- [AWSIM Labs Quick Start Demo](https://autowarefoundation.github.io/AWSIM-Labs/main/GettingStarted/QuickStartDemo/)
- [AWSIM Labs architecture](https://autowarefoundation.github.io/AWSIM-Labs/main/Introduction/AWSIM/)
- [Autoware module overview](https://autowarefoundation.github.io/AWSIM-Labs/main/Introduction/Autoware/)
