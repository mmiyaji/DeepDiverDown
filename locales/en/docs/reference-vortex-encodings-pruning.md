# Vortex: Nested Encodings and Pruning <!-- ddd-anchor:vortex%E5%85%A5%E3%82%8C%E5%AD%90%E3%81%AE%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0%E3%81%A8%E8%AA%AD%E3%81%BF%E9%A3%9B%E3%81%B0%E3%81%97 -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

Follow how Vortex narrows reads and operates on encoded arrays within one file. This reference uses official documentation available in November 2026. The project's own performance figures are neither quoted nor independently verified here. Data and execution order are illustrative and no real deployment was measured.

## 2. Predicate Pushdown <!-- ddd-anchor:2-%E6%9D%A1%E4%BB%B6%E3%81%AE%E6%8A%BC%E3%81%97%E4%B8%8B%E3%81%92 -->

The engine passes predicates and required columns to the Scan API. According to the official documentation, it supports filter and projection pushdown. Predicates enter at the root of the layout tree.

## 3. Zone Maps and Lazy Segment Retrieval <!-- ddd-anchor:3-%E3%82%BE%E3%83%BC%E3%83%B3%E3%83%9E%E3%83%83%E3%83%97%E3%81%A8%E3%82%BB%E3%82%B0%E3%83%A1%E3%83%B3%E3%83%88%E3%81%AE%E9%81%85%E5%BB%B6%E5%8F%96%E5%BE%97 -->

ZonedLayout holds zone-map statistics for filter pruning. Available statistics, such as min/max bounds, can rule out an entire zone without reading its data child. A surviving zone need not contain matching rows; row-level predicate evaluation is separate. Zone size and available statistics depend on the layout strategy.

Layouts retrieve segment buffers from a segment source as needed. They can read only required ranges from storage such as local disks, object storage, or remote caches. FlatLayout holds one serialized array.

## 4. Nested Encodings <!-- ddd-anchor:4-%E5%85%A5%E3%82%8C%E5%AD%90%E3%81%AE%E3%82%A8%E3%83%B3%E3%82%B3%E3%83%BC%E3%83%87%E3%82%A3%E3%83%B3%E3%82%B0 -->

Lightweight encodings such as FastLanes, FSST, and ALP compress arrays. The materials examined did not describe how encodings are selected and layered or which combinations are allowed.

## 5. Computing on Compressed Data <!-- ddd-anchor:5-%E5%9C%A7%E7%B8%AE%E3%81%97%E3%81%9F%E3%81%BE%E3%81%BE%E3%81%AE%E6%BC%94%E7%AE%97 -->

Vortex operates directly on the encoding when a suitable kernel exists for the operation, type, and encoding. Otherwise it converts the array to canonical form and evaluates the operation there. Conversion scope and cost depend on the execution plan and implementation.

## 6. How to read the scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA%E3%81%AE%E8%A6%8B%E6%96%B9 -->

The “Filtered Read” scenario follows predicates through zone-map pruning, retrieval of remaining segments, array reconstruction, and evaluation on encoded arrays. It also shows the path that decodes data when needed.

## 7. Implementation Example: AWS EC2 and S3 <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8Baws-%E3%81%AE-ec2-%E3%81%A8-s3 -->

DataFusion or DuckDB on EC2 performs a filtered read of an S3 object through its Vortex integration. This representative configuration combines several sources and has not been tested.

| Functional role | AWS component |
| --- | --- |
| Filters and Column Selection | DataFusion or DuckDB on EC2 |
| Layout Tree, Zone Maps, and Evaluation | Vortex Library on EC2 (Scan Implementation) |
| Source of Segments | .vortex Object in S3 |

AWS operates EC2 and S3; you manage the guest OS, library versions, data, and permissions.

- [Vortex Documentation](https://docs.vortex.dev/)
- [Vortex Layouts](https://docs.vortex.dev/concepts/layouts)
- [Amazon S3 User Guide](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html)
- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
