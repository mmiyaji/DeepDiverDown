# Automotive Grade Linux for in-vehicle applications <!-- ddd-anchor:automotive-grade-linux-%E3%81%AE%E8%BB%8A%E8%BC%89%E5%9F%BA%E7%9B%A4 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Review the software layers of Automotive Grade Linux (AGL) for in-vehicle applications.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

In-vehicle apps and the HMI use application frameworks and userspace services. The Linux kernel and drivers connect those layers to hardware.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Features depend on the AGL release and image. The diagram shows general IVI layers, not a safety function or certification guarantee.

## 4. Example: IVI layers in AGL <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bagl-%E3%81%AE-ivi-%E5%90%91%E3%81%91%E5%B1%A4%E6%A7%8B%E6%88%90 -->

Example IVI layers based on the official AGL architecture without assuming specific hardware or a particular release.

| Function | Component |
|---|---|
| In-vehicle apps and HMI | AGL App / HMI |
| Application management API | AGL Application Framework |
| Userspace services | AGL Services |
| OS and drivers | Linux kernel / drivers |
| In-vehicle hardware | In-vehicle board |

Linux, the framework, services, and applications run on an in-vehicle board. The user selects and manages the board, release, drivers, and applications. Peer ECUs and the physical network are unspecified. This untested illustration combines official sources and does not show an installation in a real vehicle.

[AGL architecture overview](https://docs.automotivelinux.org/en/vimba/03_Architecture_Guides/01_Introduction/01_Overview/)、[AGL platform](https://docs.automotivelinux.org/en/quillback/03_Architecture_Guides/02_Security_Blueprint/06_Platform/)。

## 5. Example: AGL Unagi 21.0.0 Qt IVI in QEMU <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bagl-unagi-2100-%E3%81%AE-qt-ivi-%E3%82%92-qemu-%E3%81%A7%E5%AE%9F%E8%A1%8C -->

Use QEMU/KVM on a Linux x86-64 development host. The official Unagi 21.0.0 `qemux86-64` includes a Qt IVI ext4 image and a kernel from the same release. A host-side VNC viewer displays the guest.

| Functional role | Implementing component |
|---|---|
| In-vehicle apps and HMI | Qt Homescreen and demo apps |
| Application management API | `applaunchd` gRPC and `systemd` |
| Userspace services | `agl-compositor` / Wayland in the guest |
| OS and drivers | Guest AGL kernel, using QEMU virtual devices |
| Virtual hardware and test display | QEMU/KVM, virtio, and VNC on the Linux host |

The user manages the Linux development host, QEMU, the image, and VNC. Guest virtual devices are not physical vehicle ECUs. No peer ECU or physical vehicle network is assumed. This example combines official sources and was not tested in this repository.

This example covers the Unagi 21.0.0 Qt IVI image for qemux86-64. The release manifest lists applaunchd, systemd, agl-compositor, and Homescreen. Do not assume the same roles in other releases or board images. This is a guest IVI reference setup, not evidence of a physical vehicle connection or safety certification.

- [AGL Unagi quickstart](https://docs.automotivelinux.org/en/unagi/01_Getting_Started/01_Quickstart/01_Using_Ready_Made_Images/)
- [AGL Unagi 21.0.0 Qt IVI image manifest](https://download.automotivelinux.org/AGL/release/unagi/21.0.0/qemux86-64/deploy/images/qemux86-64/agl-ivi-demo-qt-qemux86-64.manifest)
- [AGL Unagi compositor](https://docs.automotivelinux.org/en/unagi/06_Component_Documentation/01_Graphics_Service/01_agl_compositor/)
- [AGL application launcher](https://docs.automotivelinux.org/en/salmon/06_Component_Documentation/Application_Framework/02_Application_Startup/)
