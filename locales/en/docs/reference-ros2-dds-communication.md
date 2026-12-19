# ROS 2 and DDS communication <!-- ddd-anchor:ros-2-%E3%81%A8-dds-%E3%81%AE%E9%80%9A%E4%BF%A1 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

An example centered on ROS 2 publish and subscribe for robotics and civilian driving software.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

The sending node publishes messages on a topic; a receiving node with compatible QoS subscribes. The ROS middleware interface connects to the selected middleware implementation. Services and actions are separate communication patterns with different uses.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

ROS 2 is not limited to DDS; an RMW implementation can be selected. Incompatible QoS can prevent communication. Configuration alone does not guarantee real-time behavior or functional safety.

## 4. Example: ROS 2 pub/sub over DDS <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bros-2-%E3%81%A8-dds-%E3%81%AB%E3%82%88%E3%82%8B-pubsub -->

A ROS 2 publisher and subscriber exchange messages on a topic through a DDS-based RMW. The DDS implementation and process placement depend on the environment.

| Function | Component |
|---|---|
| Publisher node | ROS 2 Publisher |
| Named communication channel | ROS 2 Topic |
| Subscriber node | ROS 2 Subscriber |
| Middleware interface | ROS 2 RMW |
| Data distribution implementation | DDS / RTPS implementation |
| Quality of service policies | ROS 2 QoS configuration |

This example uses separate publisher and subscriber hosts, each running middleware. A topic is a logical name, not a central broker. The user manages hosts, networking, RMW, and QoS. Specific implementations and connection settings are not selected. This is an untested example assembled from official documentation.

[ROS 2 topics](https://docs.ros.org/en/rolling/Concepts/Basic/About-Topics.html)、[ROS middleware interface](https://docs.ros.org/en/rolling/Concepts/Intermediate/About-Different-Middleware-Vendors.html)、[ROS 2 QoS](https://docs.ros.org/en/rolling/Concepts/Intermediate/About-Quality-of-Service-Settings.html)。

## 5. Example: ROS 2 Jazzy and Fast DDS on Ubuntu 24.04 <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bubuntu-2404-%E3%81%AE-ros-2-jazzyfast-dds -->

Two Ubuntu 24.04 hosts on the same wired LAN run ROS 2 Jazzy, with `demo_nodes_cpp` running `talker` and `listener` on separate hosts. Both sides use `RMW_IMPLEMENTATION=rmw_fastrtps_cpp`, the same `ROS_DOMAIN_ID`, and `ROS_AUTOMATIC_DISCOVERY_RANGE=SUBNET`.

| Functional role | Implementing component |
|---|---|
| Publisher / Subscriber | Separate publisher `talker` and subscriber `listener` processes |
| Topic | `std_msgs/msg/String`, carried over `/chatter` |
| RMW and DDS | `rmw_fastrtps_cpp` and Fast DDS in each process |
| QoS | Queue depth and reliability settings at both ends |
| Interprocess communication | RTPS on the same LAN. This diagram uses multicast discovery; other discovery arrangements depend on the RMW and its configuration. |

The user manages both Ubuntu hosts, ROS 2, RMW, Domain ID, QoS, and the LAN. This example combines official sources and was not tested in the repository. Confirm version, multicast, and firewall requirements for the environment.

RTPS denotes communication on the network. Fast DDS runs in each process; there is no central topic broker. Domain ID groups discovery and does not replace access control. This demonstration does not establish real-hardware latency bounds or functional safety.

- [ROS 2 Jazzy RMW selection](https://github.com/ros2/ros2_documentation/blob/jazzy/source/How-To-Guides/Working-with-multiple-RMW-implementations.rst)
- [ROS 2 Jazzy discovery range](https://github.com/ros2/ros2_documentation/blob/jazzy/source/Tutorials/Advanced/Improved-Dynamic-Discovery.rst)
- [ROS 2 Jazzy talker](https://github.com/ros2/demos/blob/jazzy/demo_nodes_cpp/src/topics/talker.cpp)
- [ROS 2 Jazzy listener](https://github.com/ros2/demos/blob/jazzy/demo_nodes_cpp/src/topics/listener.cpp)
- [Fast DDS SIMPLE discovery](https://fast-dds.docs.eprosima.com/en/latest/fastdds/discovery/simple.html)
