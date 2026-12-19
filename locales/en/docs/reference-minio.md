# MinIO overview: S3-compatible API, erasure coding, and distribution changes <!-- ddd-anchor:minio-%E3%81%AE%E6%A6%82%E8%A6%81s3-%E4%BA%92%E6%8F%9B-api%E6%B6%88%E5%A4%B1%E8%A8%82%E6%AD%A3%E6%8F%90%E4%BE%9B%E5%BD%A2%E6%85%8B%E3%81%AE%E5%A4%89%E6%9B%B4 -->

Sources retrieved November 28, 2026.

## 1. Overview, distribution, and licensing <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81%E3%81%A8%E6%8F%90%E4%BE%9B%E5%BD%A2%E6%85%8B%E3%83%A9%E3%82%A4%E3%82%BB%E3%83%B3%E3%82%B9%E3%81%AE%E7%8F%BE%E7%8A%B6 -->

MinIO is an object store with an S3-compatible API. The GitHub `minio/minio` repository was archived April 25, 2026, and its README says that the repository is no longer maintained. The community edition is distributed as source only: no new prebuilt binaries are provided, and previous binaries are no longer updated. It lists GNU AGPL v3.0 for the software and CC BY 4.0 for documentation. Build from source with Go 1.24 or later using `go install`, or build a Docker image.

AIStor is a separate product with separate licensing from the community edition. Official documentation describes Free for a single compute resource, distinct from licensing for distributed deployments. This overview makes no general claim about capacity or purpose restrictions; check the terms that apply to your use. When following older references such as `docs.min.io/enterprise/aistor-object-store/` and `min.io/docs/minio/linux/...`, distinguish current AIStor documentation from the archived community edition.

- [MinIO GitHub repository](https://github.com/minio/minio)
- [MinIO Pricing](https://www.min.io/pricing)

## 2. Request flow <!-- ddd-anchor:2-%E8%A6%81%E6%B1%82%E3%81%AE%E6%B5%81%E3%82%8C -->

S3 client requests reach a MinIO server through a load balancer. The server checks authentication and authorization and selects where to store the object. The Linux overview covers installation, load balancing, encryption in transit and at rest, and optional FIPS mode separately. IAM, external identity-provider, and KES details were not verified in the material consulted.

- [MinIO AIStor Linux](https://docs.min.io/enterprise/aistor-object-store/installation/linux/)

## 3. Erasure sets and durability <!-- ddd-anchor:3-%E6%B6%88%E5%A4%B1%E8%A8%82%E6%AD%A3%E3%82%BB%E3%83%83%E3%83%88%E3%81%A8%E8%80%90%E4%B9%85%E6%80%A7 -->

The following describes AIStor. Applicability to the archived community edition was not verified.

- Drives in a server pool are grouped into erasure sets of equal size. Default sets use 2–16 drives. From AIStor `RELEASE.2026-02-02T23-40-11Z`, `MINIO_ERASURE_SET_DRIVE_COUNT` can increase the maximum to 32. The set size is fixed when the pool is initialized.
- Writes split the object into K data shards and M parity shards, where N = K + M. Parity (EC:N) ranges from zero to half the set. Production requires EC:3 or higher, and automatic defaults for five or fewer drives are intended for development and testing. The default in the 16-drive example is EC:4. Changing parity does not rewrite existing objects.
- Reads require any K healthy shards. Writes target all N and normally require K acknowledgements, or K+1 if parity is exactly half the set. This prevents both sides of a partition from accepting writes.
- If some drives are offline during a PUT but write quorum remains, AIStor can increase the object's parity according to configuration. `MINIO_ERASURE_PARITY_UPGRADE_BUDGET` limits the permanent capacity cost of that additional parity, defaulting to 1% of erasure-set capacity per outage.
- Healing reconstructs missing data or parity shards from the remaining shards as long as read quorum remains. Recovery generally cannot proceed once quorum is lost.
- In Kubernetes, spread zones can place shards across racks or availability zones.
- The sources consulted did not verify protection against bit rot.

- [MinIO AIStor Erasure Coding](https://docs.min.io/enterprise/aistor-object-store/operations/core-concepts/erasure-coding/)

## 4. Server pools and expansion <!-- ddd-anchor:4-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%83%97%E3%83%BC%E3%83%AB%E3%81%A8%E6%8B%A1%E5%BC%B5 -->

Drives belong to server pools, and each pool forms its own erasure sets. Add pools to expand capacity. The syntax, filesystem, ports, and configuration files were not verified in the individual procedures.

## 5. Implementation example: distributed Linux deployment <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8Blinux-%E4%B8%8A%E3%81%AE%E5%88%86%E6%95%A3%E6%A7%8B%E6%88%90 -->

| Function | Component |
| --- | --- |
| Client | Application using an S3-compatible SDK or CLI |
| Interface | Customer-provided load balancer |
| API, authentication, erasure coding, and healing | MinIO server on each node |
| Drives | Local drives on each node |
| Expansion | Operations staff add server pools |

An untested example of a distributed deployment on customer-managed Linux servers and drives. If using AIStor, check the license for distributed deployment. Evaluate the archived community source and its maintenance status separately. This diagram does not prescribe node counts, drive counts, or parity.
- [MinIO AIStor licenses](https://docs.min.io/aistor/operations/licenses/)
- [MinIO AIStor storage-class and parity settings](https://docs.min.io/aistor/reference/aistor-server/settings/storage-class/)
