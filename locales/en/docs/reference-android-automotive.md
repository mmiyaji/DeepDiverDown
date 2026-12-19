# Android Automotive OS and VHAL <!-- ddd-anchor:android-automotive-os-%E3%81%A8-vhal -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review Android Automotive OS vehicle APIs and the Vehicle HAL through reference implementations.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

In-vehicle apps use the Car API and Car Service for properties that the implementation supports and that the caller is authorized to access. This AIDL VHAL example uses simulated values in FakeVehicleHardware. Its simulation settings say nothing about property availability or app authorization on a real vehicle.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Android Automotive OS runs in the vehicle and differs from Android Auto, which connects a smartphone. The reference implementation's simulated data does not imply a physical CAN connection.

## 4. Example: AOSP VHAL reference implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Baosp-vhal-%E5%8F%82%E7%85%A7%E5%AE%9F%E8%A3%85 -->

An example reference implementation using FakeVehicleHardware. Physical vehicle hardware integration is OEM-specific.

| Function | Component |
|---|---|
| In-vehicle application | In-vehicle Android app |
| In-vehicle services | Android Car Service |
| Vehicle abstraction API | AIDL Vehicle HAL |
| Simulated vehicle implementation | FakeVehicleHardware |
| Simulated properties | Simulated vehicle properties |

This reference setup places the app, Car Service, VHAL, and simulated values in a user-provided AAOS environment. The user manages the image, apps, permissions, and simulation settings. No physical vehicle ECUs or network are assumed. This untested example combines official sources; no runtime target or version has been selected.

[Vehicle HAL overview](https://source.android.com/docs/automotive/vhal)、[VHAL reference implementation](https://source.android.com/docs/automotive/vhal/reference-implementation)。

## 5. Example: virtual VHAL in Android 15 Cuttlefish <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bandroid-15-cuttlefish-%E3%81%AE%E4%BB%AE%E6%83%B3-vhal -->

An x86-64 Automotive Cuttlefish configuration from AOSP `android-15.0.0_r7`. The AAOS guest runs on a Linux host with virtualization enabled. The guest AIDL VHAL forwards vehicle property requests to `vhal_proxy_server` on the host.

| Functional role | Implementing component |
|---|---|
| In-vehicle apps and services | Test app, Car API, and Car Service in the AAOS guest |
| Vehicle abstraction and host boundary | Guest AIDL VHAL and `GRPCVehicleHardware`, using gRPC over vsock |
| Simulated vehicle implementation | `vhal_proxy_server` and `FakeVehicleHardware` on the Linux host |
| Simulated properties | JSON property definitions and current values in memory |

The user manages the Linux host, Cuttlefish, guest image, apps, and permissions. Host and guest communicate through virtual vsock; this does not include physical ECUs or a vehicle network. This example combines official sources and was not tested in this repository. Verify compatibility between the Android 15 reference sources and the chosen runtime environment.

This setup illustrates only an already authorized test app and simulated properties in a virtual device. Host-side FakeVehicleHardware does not connect to a vehicle network or an OEM implementation. This example does not validate real-vehicle access or behavior.

- [Cuttlefish host requirements](https://source.android.com/docs/devices/cuttlefish/get-started)
- [AOSP Android 15 automotive product](https://android.googlesource.com/device/google/cuttlefish/+/refs/tags/android-15.0.0_r7/vsoc_x86_64_only/auto/aosp_cf.mk)
- [Cuttlefish guest VehicleService](https://android.googlesource.com/device/google/cuttlefish/+/refs/tags/android-15.0.0_r7/guest/hals/vehicle/VehicleService.cpp)
- [Cuttlefish host VHAL proxy](https://android.googlesource.com/device/google/cuttlefish/+/refs/tags/android-15.0.0_r7/host/commands/vhal_proxy_server/VhalProxyServer.cpp)
- [VHAL reference implementation](https://source.android.com/docs/automotive/vhal/reference-implementation)

- [Android CarPropertyManager reference](https://developer.android.com/reference/android/car/hardware/property/CarPropertyManager)
