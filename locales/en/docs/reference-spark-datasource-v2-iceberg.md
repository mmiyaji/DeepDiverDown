# Spark: Reading and Writing Iceberg with Data Source V2 <!-- ddd-anchor:sparkdata-source-v2-%E3%81%A8-iceberg-%E3%81%AE%E8%AA%AD%E3%81%BF%E6%9B%B8%E3%81%8D -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Spark and the table connector coordinate pushdown, input splits, writes, and commits. This example follows Apache Spark 4.3 documentation. Check external connector compatibility separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **SQL / DataFrame**: Specify columns, predicates, and a table.
- **Catalog / Table**: Resolve the table and expose connector capabilities to Spark.
- **ScanBuilder Negotiation**: Negotiate filters and required columns with the connector. Spark evaluates any condition the connector did not apply exactly, including conditions used only to prune files, after the scan.
- **Iceberg Metadata**: Use the snapshot and manifests to plan candidate files.
- **InputPartition and Reader**: Tasks read Parquet or other data for each input split.
- **Task DataWriter**: Each task writes data files and returns a commit message to the driver.
- **Driver BatchWrite Commit**: Collect successful task commit messages, and have the connector commit the table update.
- **Data Files**: File locations and the current snapshot are managed separately.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. SQL / DataFrame → Catalog / Table: Resolve the table.
2. Catalog / Table → ScanBuilder Negotiation: Build the scan.
3. SQL / DataFrame → ScanBuilder Negotiation: Negotiate columns and predicates.
4. Iceberg Metadata → ScanBuilder Negotiation: Consult the snapshot and manifests.
5. ScanBuilder Negotiation → InputPartition and Reader: Plan input splits.
6. Data Files → InputPartition and Reader: Read the required files.
7. InputPartition and Reader → Task DataWriter: Write transformed results.
8. Task DataWriter → Data Files: Store data files.
9. Task DataWriter → Driver BatchWrite Commit: Report task commits.
10. Driver BatchWrite Commit → Iceberg Metadata: Commit the table update.

- Data Source V2 can use only capabilities the connector implements. Spark evaluates remaining predicates, so do not equate pushdown with exact filtering.
- Iceberg's write.distribution-mode supports none, hash, and range. Check availability and defaults for the version and configuration in use.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

ScanBuilder negotiates accepted filters and required columns, then planning proceeds through Scan, Batch, InputPartition, and PartitionReaderFactory. The connector returns any condition it does not apply exactly to Spark. A predicate can prune files or row groups without enforcing the predicate exactly on the rows.

Iceberg uses the snapshot and manifests to narrow the files to read. The Parquet reader reads column and row-group data. Manifest pruning and Parquet read optimizations are separate stages.

On writes, DataWriter creates files and a commit message for each task, and BatchWrite on the driver coordinates the commit. In this Iceberg batch example, a successful task does not publish the table update; the table metadata commit does. Abort does not guarantee removal of every previously written file. Check connector behavior and use safe orphan-file maintenance.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. This illustrative deployment combines implementation documentation. It is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

| Functional role | Implementation Components |
| --- | --- |
| SQL / DataFrame | SQL / DataFrame |
| Catalog / Table | Driver：Catalog / Table |
| ScanBuilder Negotiation | Driver: ScanBuilder Negotiation |
| Iceberg Metadata | Iceberg Metadata |
| InputPartition and Reader | Executor: InputPartition and Reader |
| Task DataWriter | Executor: Task DataWriter |
| Driver BatchWrite Commit | Driver: BatchWrite Commit |
| Data file | Data file |

Iceberg metadata and data files reside on self-managed servers outside the Spark Standalone cluster. The storage implementation and host placement are unspecified.

Official documentation: [Spark Data Source V2](https://spark.apache.org/docs/4.3.0/sql-v2-data-sources.html), [Iceberg Spark Writes](https://iceberg.apache.org/docs/latest/spark-writes/), [Iceberg Spark Queries](https://iceberg.apache.org/docs/latest/spark-queries/).
