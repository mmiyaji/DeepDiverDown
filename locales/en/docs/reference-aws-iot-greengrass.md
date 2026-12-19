# AWS IoT Greengrass edge processing <!-- ddd-anchor:aws-iot-greengrass-%E3%81%AE%E3%82%A8%E3%83%83%E3%82%B8%E5%87%A6%E7%90%86 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Example of deploying components to edge devices with AWS IoT Greengrass V2.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

AWS IoT Greengrass cloud management deploys components to the Greengrass nucleus on the device. Client devices can connect to a local MQTT broker; a configured MQTT bridge can relay messages to and from AWS IoT Core.

## 3. Design and operational considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E3%81%A8%E5%88%A9%E7%94%A8%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Configure the required local broker, authentication, and MQTT bridge components. Offline buffering and replay depend on configuration and operating conditions. The nucleus runs on the device.

## 4. Example: Greengrass V2 and an MQTT bridge <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bgreengrass-v2-%E3%81%A8-mqtt-bridge -->

Illustrates AWS IoT Greengrass, AWS IoT Core, and an on-site device as separate elements. Configure the MQTT broker, authentication, and bridge separately.

| Function | Component |
|---|---|
| Deployment management | AWS IoT Greengrass |
| Cloud messaging | AWS IoT Core |
| Device runtime | Greengrass Nucleus |
| On-site processing | Edge components |
| Local MQTT | Moquette MQTT broker |
| Message relaying | MQTT bridge |
| Client devices | Sensor / client |

The user operates the Linux core device on site, along with certificates, the nucleus, broker, authentication, and bridge. AWS operates the cloud service infrastructure; the user configures deployments and permissions. Client device auth provides authentication and authorization for local connections. This example combines official sources and has not been tested; validate devices, versions, and connectivity for the deployment.

[How Greengrass works](https://docs.aws.amazon.com/greengrass/v2/developerguide/how-it-works.html)、[Connect client devices](https://docs.aws.amazon.com/greengrass/v2/developerguide/connect-client-devices.html)、[Create deployments](https://docs.aws.amazon.com/greengrass/v2/developerguide/create-deployments.html)。

## 5. Example: Greengrass V2 on an Ubuntu gateway with AWS <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Bubuntu-%E3%82%B2%E3%83%BC%E3%83%88%E3%82%A6%E3%82%A7%E3%82%A4%E3%81%AE-greengrass-v2-%E3%81%A8-aws -->

This example uses the official AWS IoT Greengrass tutorial and depicts Nucleus V2 as a systemd service on an Ubuntu Linux gateway with Java. The AWS account provides Greengrass deployment management, IoT Core, and an S3 bucket for custom artifacts.

| Functional role | Implementing component |
|---|---|
| Deployment and artifacts | AWS IoT Greengrass and Amazon S3; the device's nucleus retrieves and runs components. |
| Device runtime and storage | Nucleus on an Ubuntu gateway, with the Greengrass root on a local SSD |
| On-site MQTT and authentication | Moquette and Client device auth, with the sensor's Thing associated with its X.509 certificate. |
| Relaying and local processing | The MQTT bridge relays selected topics to AWS IoT Core and local Pub/Sub. A Python component subscribes locally. |

AWS operates cloud service infrastructure. The user manages deployment, data, and permissions, as well as the gateway OS and component configuration and updates. This untested example combines official sources; it is not a customer deployment.

The gateway uses an IoT policy, an IAM role for artifact access, and configured client authentication and broker endpoints. Authenticating clients during a cloud outage requires offline authentication enabled on a supported version and previously verified trust information. The MQTT bridge uses QoS 1 on the AWS IoT Core leg, independently of local QoS. Buffering and replay depend on spool configuration and capacity, and on application storage. Not every message is guaranteed to be retained.

- [Greengrass nucleus component](https://docs.aws.amazon.com/greengrass/v2/developerguide/greengrass-nucleus-component.html)
- [Greengrass client device tutorial](https://docs.aws.amazon.com/greengrass/v2/developerguide/client-devices-tutorial.html)
- [Greengrass component artifacts on S3](https://docs.aws.amazon.com/greengrass/v2/developerguide/upload-first-component.html)
- [Greengrass client device auth](https://docs.aws.amazon.com/greengrass/v2/developerguide/client-device-auth-component.html)
- [Greengrass MQTT bridge](https://docs.aws.amazon.com/greengrass/v2/developerguide/mqtt-bridge-component.html)
- [Greengrass core connectivity and system service](https://docs.aws.amazon.com/greengrass/v2/developerguide/configure-greengrass-core-v2.html)
- [AWS IoT Core credential provider](https://docs.aws.amazon.com/iot/latest/developerguide/authorizing-direct-aws.html)

- [Greengrass MQTT bridge delivery](https://docs.aws.amazon.com/greengrass/v2/developerguide/mqtt-bridge-component.html)
- [Greengrass offline authentication](https://docs.aws.amazon.com/greengrass/v2/developerguide/offline-authentication.html)
