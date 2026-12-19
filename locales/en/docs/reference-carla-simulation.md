# CARLA autonomous driving simulation <!-- ddd-anchor:carla-%E3%81%AE%E8%87%AA%E5%8B%95%E9%81%8B%E8%BB%A2%E3%82%B7%E3%83%9F%E3%83%A5%E3%83%AC%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review how CARLA connects driving software to a virtual environment through a client-server architecture.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The simulator advances the map, vehicle, traffic, and physics, and generates virtual sensor data. An external client receives state and sensor data through the API, sends commands to the simulation, and evaluates the results.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Simulator repeatability is distinct from behavior of physical sensors and vehicles. Check scenarios, time synchronization, versions, and independent safety validation outside the simulation.

## 4. Example: CARLA server and driving client <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bcarla-server-%E3%81%A8%E9%81%8B%E8%BB%A2%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88 -->

Example separating the CARLA server and API client. The user selects the driving stack and evaluation process.

| Function | Component |
|---|---|
| Virtual world and vehicles | CARLA Server |
| Virtual sensors | CARLA sensors |
| Simulator connection | CARLA Python / C++ API |
| Driving logic | Autonomous driving client |
| Map and test conditions | CARLA map and scenario |
| Observation and evaluation | Evaluator and evaluation pipeline |

The CARLA server and driving client run on separate user-managed hosts. The user manages hosts, network, CARLA, test clients, and recordings. Sensors are virtual. This untested example combines official sources; host performance, client implementation, and networking remain unspecified.

[CARLA introduction](https://carla.readthedocs.io/en/latest/start_introduction/)、[CARLA sensors](https://carla.readthedocs.io/en/latest/ref_sensors/)。

## 5. Example: CARLA on a Linux GPU host with a synchronous Python client <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-gpu-%E3%83%9B%E3%82%B9%E3%83%88%E3%81%AE-carla%E5%90%8C%E6%9C%9F-python-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88 -->

The example runs CARLA 0.9.15 in Docker on an NVIDIA GPU-equipped Linux host, with GPU access through NVIDIA Container Toolkit and off-screen rendering. A separate Linux host runs a test program using the matching 0.9.15 Python API. It connects on an isolated LAN to the simulator's default TCP ports 2000 and 2001.

| Functional role | Implementing component |
|---|---|
| Virtual world, vehicles, and sensors | CARLA server's virtual map, vehicles, cameras, and LiDAR |
| Simulator connection and driving logic | Python client and CARLA Python API on another host |
| Test conditions and time | Map and actor settings, synchronous mode, and a fixed time step. One designated client sends ticks. |
| Evaluation material | Server-side binary recording of actor states written by the Recorder, stored outside the container |

The user manages both Linux hosts, the GPU runtime, CARLA, the client, the isolated LAN, and the recording location. This example combines official sources and was not tested in this repository. Verify compatibility among GPU and drivers, container, CARLA server, and Python API.

The Recorder captures simulation data such as actor state for replay, not sensor payloads such as camera images. The client records any required sensor outputs separately. In synchronous mode, one client ticks the server. If a Traffic Manager is used, it needs compatible synchronous settings. None of this represents a real-vehicle connection or demonstrates physical vehicle performance or functional safety.

- [CARLA 0.9.15 Docker guide](https://carla.readthedocs.io/en/0.9.15/build_docker/)
- [CARLA 0.9.15 quick start](https://carla.readthedocs.io/en/0.9.15/start_quickstart/)
- [CARLA synchrony and time-step](https://carla.readthedocs.io/en/0.9.15/adv_synchrony_timestep/)
- [CARLA sensors](https://carla.readthedocs.io/en/0.9.15/ref_sensors/)
- [CARLA recorder](https://carla.readthedocs.io/en/0.9.15/adv_recorder/)
