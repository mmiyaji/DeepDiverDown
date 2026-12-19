# Object storage compared <!-- ddd-anchor:%E3%82%AA%E3%83%96%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%81%AE%E9%81%95%E3%81%84 -->

Self-managed S3-compatible object storage

| Aspect | RustFS | MinIO |
| --- | --- | --- |
| Features | **S3-compatible object storage written in Rust**. You can read and write objects using supported S3 API operations. | **S3-compatible object storage**. The official Community Edition repository was archived on April 25, 2026. The vendor distributes the Community Edition as source only and offers AIStor separately. |
| Data and execution models | In a distributed deployment, multiple pods spread data across persistent volume claims (PVCs). | Objects are split into K data shards and M parity shards and distributed to an erasure set within a pool. |
| Consistency and durability | Erasure coding distributes shards across multiple PVCs. | Parity is expressed as EC:N. As documented for AIStor, healing reconstructs missing shards. |
| Scaling | Set pod and volume counts, volume sizes, and the StorageClass in Helm values. | Distributed AIStor supports adding server pools. Check the official procedure for your deployment, version, and subscription. |
| Deployment and operations | Install with Helm on a self-managed Kubernetes deployment. The AWS example uses EKS, EC2 nodes, and the EBS CSI driver. | The illustrated self-managed setup uses a load balancer and several servers. Build the community edition from source or install AIStor. |
| Best uses | Run your own S3-compatible storage on Kubernetes. | Self-managed S3-compatible storage. AIStor Enterprise provides commercial support. |
| Caveats | The diagram does not specify node counts or redundancy. Check the compatibility matrix for the S3 operations you need. | The official community repository is read-only. AIStor Free is for single-node deployments; check the applicable license for terms of use. Bit-rot protection and IAM are outside this comparison. |
| License | Apache-2.0 | The archived Community Edition is licensed under AGPL v3. AIStor Free is a no-cost tier that does not permit redistribution. AIStor Enterprise is available under a commercial agreement. |

Based on official documentation as of November 2026. Unverified details are marked as such.

## How to choose <!-- ddd-anchor:%E9%81%B8%E3%81%B3%E6%96%B9 -->

- For self-managed S3-compatible storage deployed to Kubernetes with Helm → **RustFS**
- To set pod and PVC counts and the StorageClass in Helm values → **RustFS**
- For supported multi-node S3-compatible storage → **MinIO** (AIStor Enterprise)
- For no-cost, single-node evaluation → **MinIO** (AIStor Free)

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [RustFS Helm deployment](https://docs.rustfs.com/en/installation/cloud-native)
- [S3 compatibility](https://docs.rustfs.com/en/reference/s3-compatibility)
- [MinIO GitHub repository](https://github.com/minio/minio)
- [MinIO Pricing](https://www.min.io/pricing)
- [AIStor Free Agreement](https://www.min.io/legal/aistor-free-agreement)
- [Scale distributed AIStor](https://docs.min.io/aistor/operations/scaling/)
