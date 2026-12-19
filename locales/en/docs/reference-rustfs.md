# RustFS S3-compatible object storage <!-- ddd-anchor:rustfs-%E3%81%AE-s3-%E4%BA%92%E6%8F%9B%E3%82%AA%E3%83%96%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Store objects through an S3-compatible API using distributed disks.

## 2. Architecture and Processing <!-- ddd-anchor:2-%E6%A9%9F%E8%83%BD%E9%85%8D%E7%BD%AE%E3%81%A8%E5%87%A6%E7%90%86 -->

Clients read and write objects through an S3-compatible API and storage nodes persist data to disk. Distributed deployments use erasure coding.

## 3. Design considerations <!-- ddd-anchor:3-%E8%A8%AD%E8%A8%88%E4%B8%8A%E3%81%AE%E6%B3%A8%E6%84%8F -->

Check supported operations per version in the official RustFS S3 compatibility matrix. Do not assume all API operations or encryption formats are compatible. A single node with one disk has no redundancy.

## 4. Example Implementation <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

Example RustFS Helm deployment with multiple pods and PVCs. Kubernetes hosting and PVC providers are not fixed in this design.

| Function | Component |
|---|---|
| Object user | S3-compatible client |
| Object API | RustFS S3 API |
| Storage nodes | Distributed RustFS pods |
| Persistent disks | Kubernetes PVC |
| Storage operator | Operator |
| Placement and redundancy settings | RustFS Helm configuration |

The operator manages Kubernetes nodes, RustFS, authentication, PVCs, and backups. The PVC provider and placement are unspecified, and an S3-compatible API does not imply Amazon S3. This example combines official references and has not been tested. Validate storage and disaster recovery before adoption.

[RustFS Helm deployment](https://docs.rustfs.com/en/installation/cloud-native)、[S3 compatibility](https://docs.rustfs.com/en/reference/s3-compatibility)。

## 5. AWS example: EKS, distributed RustFS Helm, and EBS <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-eksrustfs-%E5%88%86%E6%95%A3-helmebs -->

Deploy the official Helm chart to an EC2 node group on Amazon EKS. This example chooses four pods and four data PVCs per pod. A StorageClass backed by EBS CSI provisions EBS for each data PVC and for any log PVC used for file logging.

| Functional role | Implementing component |
|---|---|
| Client application and object API | S3-compatible client inside the cluster and the RustFS Kubernetes Service |
| Storage nodes | RustFS StatefulSet running on EKS EC2 |
| Persistent disks | Pod EBS volumes provisioned through CSI |
| Configuration and operations | Helm settings, authentication Secret, RustFS erasure coding, and operations staff |

The EKS control plane runs in an AWS-managed VPC. The customer manages Kubernetes API access and endpoint exposure but does not access control-plane servers directly. The customer manages RustFS and CSI settings, authentication, data, upgrades, and backups; AWS runs the EBS infrastructure. EBS CSI creates and attaches volumes. This is an untested combination of official documentation; verify versions, AZ placement, and recovery before adoption.

RustFS stores objects and provides the API; Amazon EBS provides block devices. EBS and pod placement depend on AZ constraints, so plan PVC placement and RustFS failure tolerance explicitly. This chart example uses an internal Service. RustFS uses Apache-2.0, and operators are responsible for upgrades, backups, and recovery.

- [EKS Control Plane](https://docs.aws.amazon.com/eks/latest/best-practices/control-plane.html)
- [RustFS Kubernetes Helm installation](https://docs.rustfs.com/en/installation/cloud-native)
- [RustFS deployment and Apache-2.0](https://docs.rustfs.com/en/installation)
- [RustFS S3 compatibility](https://docs.rustfs.com/en/reference/s3-compatibility)
- [Amazon EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)
- [Amazon EKS EBS CSI driver](https://docs.aws.amazon.com/eks/latest/userguide/ebs-csi.html)
- [RustFS supported S3 operations](https://docs.rustfs.com/en/reference/s3-compatibility)
