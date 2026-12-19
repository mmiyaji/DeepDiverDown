# DuckDB Basic Architecture <!-- ddd-anchor:duckdb-%E3%81%AE%E5%9F%BA%E6%9C%AC%E3%82%A2%E3%83%BC%E3%82%AD%E3%83%86%E3%82%AF%E3%83%81%E3%83%A3 -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E4%BD%8D%E7%BD%AE%E3%81%A5%E3%81%91%E3%81%A8%E5%89%8D%E6%8F%90 -->

DuckDB is an analytical SQL database that runs inside the application's process. Rather than running as a separate server, it is embedded in the process as a library. It has a columnar, vectorized execution engine and handles transactions with MVCC. Data can be stored in a single database file, and external files such as Parquet can also be read directly. This diagram is based on the official documentation for the DuckDB 2.0 series. 2.0.0 is an LTS release published on October 21, 2026, with support until at least October 2027 (per the official announcement). Default settings follow what the documentation states and may change between versions.

The main changes in 2.0 are as follows (from the official migration guide and the 2.0.0 announcement post, retrieved December 6, 2026).

- Server mode: with the `quack` extension and the `CONNECT` statement, DuckDB can act as a server for another DuckDB instance (§2).
- Asynchronous I/O: added for reads of Parquet, uncompressed and seekable UTF-8 CSV, and DuckDB's native format. The announcement reports a substantial benefit on object storage such as `s3://`.
- `VARIANT` type: stores semi-structured data separated by its common structures, with support extending to reading and writing Parquet.
- SQL parser: the PostgreSQL-derived parser has been replaced by a new PEG-based parser. Extensions can add grammar. The `legacy_parser` extension restores the old parser.
- SQL additions: `CREATE TRIGGER`, data-modifying CTEs, and `NEAREST` joins (top-k similarity search written in the JOIN clause). For triggers, some combinations, such as BEFORE triggers at row level, are not supported.
- CLI: when it detects that it is being run by an agent, it switches to agent mode, which produces compact output (`-agent`, `-no-agent`).

Points to note when migrating to 2.0 are as follows.

- File format: database files created with 2.0.0 cannot be opened by older versions such as 1.5.6. 2.0.0 can read and write files in the older format. To create files that older versions can also read, use `-storage-version v1.5.6`.
- Lambda syntax: `x -> x + 1` is disabled by default; write `lambda x : x + 1` instead. `SET lambda_syntax = 'enable_single_arrow'` restores it, but this is scheduled for removal in 2.1.
- Effects of the parser change: `~` and `!~` now perform partial matching, and `X'…'` and `B'…'` now produce BLOB and BITSTRING values.
- Execution behavior: if an error occurs inside an explicit transaction, the entire transaction is aborted and a ROLLBACK is required. Integer division by zero with `//` and `%` raises an error (previously NULL).
- The Python client requires Python 3.11 or later.
- In 2.0.1, the change to `MERGE` and `UPDATE ... FROM` behavior when multiple source rows match was reverted due to performance regressions (per the announcement post).

The flow is: client API → SQL parsing and optimization → execution → storage and external files. The internals of each component are covered in the following six diagrams.

1. DuckDB: Vectorized Execution and Parallelism
2. DuckDB: Storage Format and Memory Management
3. DuckDB: Parquet Scans and Row Group Pruning
4. DuckDB: Server Mode and Multiple Writers with Quack
5. DuckDB: Writing to Iceberg Tables
6. DuckDB: MotherDuck Dual Execution

## 2. Client API and Process Boundaries <!-- ddd-anchor:2-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88-api-%E3%81%A8%E3%83%97%E3%83%AD%E3%82%BB%E3%82%B9%E3%81%AE%E5%A2%83%E7%95%8C -->

Clients are available for languages including C, C++, Python, R, Java, Node.js, Go, and Rust. The application opens a connection within the same process and issues SQL. In Python, calling `duckdb.connect()` with no arguments opens an in-memory database, and passing a file name opens a persistent database. A single connection handles only one call at a time; for parallel use, create a separate connection per thread with `cursor()`.

The basic concurrency model is either a single process that reads and writes, or multiple processes that open the database read-only. Multiple threads within a single process can write. To write from multiple processes, use the Quack remote protocol (`INSTALL quack;`) or DuckLake. Quack is RPC over HTTP: one DuckDB instance acts as the server, other DuckDB instances connect to it with the `CONNECT` statement, and it handles multiple writing clients. It was introduced in v1.5.3 and improved in 2.0. However, as of retrieval on December 6, 2026, the official FAQ still describes it as beta and does not recommend production use (the 2.0.0 announcement post only calls it a "polished version" and does not call it stable). Details are covered in "DuckDB: Server Mode and Multiple Writers with Quack". Because DuckDB uses file locks, take care with database files on shared directories or network storage.

## 3. From SQL to Physical Plan <!-- ddd-anchor:3-sql-%E3%81%8B%E3%82%89%E7%89%A9%E7%90%86%E8%A8%88%E7%94%BB%E3%81%BE%E3%81%A7 -->

Each stage of the engine takes the previous stage's output. The parser builds a syntax tree from the query string and does not consult the catalog. The binder uses the catalog to resolve tables, columns, and types. The logical planner builds a tree of logical operators, and the optimizer applies expression rewriting, filter pushdown, join order optimization (the DPhyp algorithm), common subexpression handling, and IN clause rewriting. Finally, the physical plan generator converts it into a tree of physical operators. `EXPLAIN` displays the physical plan without executing it, and `EXPLAIN ANALYZE` executes the query and shows measured metrics for each operator.

## 4. Vectorized, Push-Based Execution <!-- ddd-anchor:4-%E3%83%99%E3%82%AF%E3%83%88%E3%83%AB%E5%8C%96%E3%83%97%E3%83%83%E3%82%B7%E3%83%A5%E5%9E%8B%E3%81%AE%E5%AE%9F%E8%A1%8C -->

Physical operators run on a push-based vectorized execution model. Data flows through the operator tree not row by row but as `DataChunk` batches, each containing a group of rows. The standard number of tuples processed at a time is 2,048. Queries are automatically parallelized across multiple threads. Details are covered in "DuckDB: Vectorized Execution and Parallelism".

## 5. Storage and Buffer Management <!-- ddd-anchor:5-%E3%82%B9%E3%83%88%E3%83%AC%E3%83%BC%E3%82%B8%E3%81%A8%E3%83%90%E3%83%83%E3%83%95%E3%82%A1%E7%AE%A1%E7%90%86 -->

A persistent database is stored in a single database file. Data is divided into row groups (122,880 rows by default), and the file is managed in fixed-size blocks (256 KiB by default). Writes are recorded in the WAL (write-ahead log), and a checkpoint applies the WAL contents to the database file. When the WAL reaches a certain size (16 MiB by default), a checkpoint runs automatically.

The buffer manager caches pages from persistent storage and shares the same memory limit (80% of RAM by default) with intermediate query results. Intermediate results that do not fit in memory spill to disk in a temporary directory. Details are covered in "DuckDB: Storage Format and Memory Management".

## 6. External Files and Extensions <!-- ddd-anchor:6-%E5%A4%96%E9%83%A8%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB%E3%81%A8%E6%8B%A1%E5%BC%B5 -->

Parquet, JSON, HTTP(S) and S3 access, and other features are provided as extensions. Parquet is handled by the `parquet` extension, which lets you query files directly, as in `SELECT * FROM 'file.parquet'`. HTTP(S) and S3 are handled by the `httpfs` extension, which uses Parquet metadata and HTTP Range requests to download only the parts the query needs. For example, selecting a single column retrieves only the metadata and that column's data. Because CSV is a row-based format, the entire file is usually retrieved.

For S3 authentication, `CREATE SECRET (TYPE s3, PROVIDER credential_chain)` lets you use the AWS SDK credential chain (provided by the `aws` extension). Partial reads from S3-compatible servers require support for HTTP Range requests. How external files are read is covered in "DuckDB: Parquet Scans and Row Group Pruning".

Iceberg tables can be written to when a REST catalog is attached with `ATTACH`. Tables read directly with `iceberg_scan` cannot be written to. With a REST catalog, INSERT, UPDATE, DELETE, MERGE INTO, and ALTER TABLE are supported. UPDATE, DELETE, and MERGE INTO support merge-on-read only; copy-on-write is not supported (v2 uses Parquet delete files, v3 uses Puffin deletion vectors). Because the documentation for different versions disagrees on MERGE INTO support, this document follows the 2.0 official documentation. Details are covered in "DuckDB: Writing to Iceberg Tables".

MotherDuck is a managed service for DuckDB, which you connect to with `ATTACH 'md:';`. A dedicated per-user instance (Duckling) runs the cloud side, and Dual Execution decides, for each stage of a query, whether to run it locally or in the cloud. Python custom functions, server-side ATTACH of PostgreSQL and SQLite, and custom and community extensions are not available. Details are covered in "DuckDB: MotherDuck Dual Execution".

## 7. Official Documentation <!-- ddd-anchor:7-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Why DuckDB](https://duckdb.org/why_duckdb)
- [DuckDB Internals Overview](https://duckdb.org/docs/2.0/internals/overview.html)
- [DuckDB Concurrency](https://duckdb.org/docs/2.0/connect/concurrency.html)
- [DuckDB Python API](https://duckdb.org/docs/2.0/clients/python/overview.html)
- [DuckDB Storage Format](https://duckdb.org/docs/2.0/internals/storage.html)
- [DuckDB Core Extensions](https://duckdb.org/docs/2.0/core_extensions/overview.html)
- [DuckDB HTTP(S) Support](https://duckdb.org/docs/2.0/core_extensions/httpfs/https.html)
- [DuckDB S3 API Support](https://duckdb.org/docs/2.0/core_extensions/httpfs/s3api.html)
- [DuckDB Memory Management](https://duckdb.org/2024/07/09/memory-management.html)
- [Announcing DuckDB 2.0.0](https://duckdb.org/2026/10/21/announcing-duckdb-200.html)
- [Migration Guide to DuckDB 2.0](https://duckdb.org/docs/2.0/operations_manual/migration)
- [Quack FAQ](https://duckdb.org/quack/faq.html)
- [Writing to Iceberg](https://duckdb.org/docs/2.0/core_extensions/iceberg/writing_to_iceberg.html)
- [MotherDuck Architecture and Capabilities](https://motherduck.com/docs/concepts/architecture-and-capabilities/)

- [DuckDB 2.0: Tuning Workloads](https://duckdb.org/docs/2.0/guides/performance/how_to_tune_workloads#querying-remote-files)

## 8. Implementation Example: DuckDB Embedded in Python <!-- ddd-anchor:8-%E5%AE%9F%E8%A3%85%E4%BE%8Bpython-%E3%81%AB%E7%B5%84%E3%81%BF%E8%BE%BC%E3%82%80-duckdb -->

An example in which DuckDB inside a Python process uses a local database file and a Parquet file. The application, SQL parsing, execution, and storage are all consolidated in a single process on a single host.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Application, client API | Python program and the duckdb package | Connect with `duckdb.connect('analytics.duckdb')`. |
| Parser, planner, execution, buffer management, extensions | The DuckDB engine in the same process | Install with `pip install duckdb`. |
| Database file and WAL | analytics.duckdb on local disk | Only one process writes. |
| External files | Local orders.parquet | Read directly with `read_parquet`. |

This is an illustrative example assembled from the documentation, not a configuration verified in a real environment.

## 9. Implementation Example: AWS (DuckDB on Fargate, Amazon S3) <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8Bawsduckdb-on-fargateamazon-s3 -->

A standalone Amazon ECS task is launched on AWS Fargate and runs a Python script from an image registered in Amazon ECR. The image includes the DuckDB Python package and the `httpfs` and `aws` extensions matching the same DuckDB release.

| Function | Component |
|---|---|
| Task launch and runtime environment | Amazon ECS and AWS Fargate |
| Application | Python script |
| SQL planning, execution, buffer management, extensions | DuckDB in the same process as Python |
| External files | Parquet on Amazon S3 |

Grant the task IAM role read access to the target objects. DuckDB uses the AWS SDK default credential chain via `CREATE SECRET (TYPE s3, PROVIDER credential_chain)`. In this example, the region is configured and the data is accessed with `read_parquet('s3://…/orders.parquet')`. DuckDB reads the Parquet metadata and fetches the required ranges with S3 Range GETs. The amount retrieved depends on the predicates, per-column statistics, and file layout. This example uses an in-memory database and has no persistent database file or WAL.

- [DuckDB S3 API Support](https://duckdb.org/docs/1.5/core_extensions/httpfs/s3api)
- [DuckDB AWS extension](https://duckdb.org/docs/extensions/aws)
- [AWS SDK container credential provider](https://docs.aws.amazon.com/sdkref/latest/guide/feature-container-credentials.html)
- [ECS task IAM role](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-iam-roles.html)
- [Fargate task definitions for ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html)

The self-managed example runs Python and embedded DuckDB in the same process on a user-managed host. The AWS example launches a Fargate task with RunTask, uses an image from ECR, and reads from S3 using the task role's credentials through the AWS SDK credential chain. The task execution role is configured separately for pulling the image. AWS operates the ECS, Fargate, ECR, and S3 infrastructure, while the user manages the task definition, SQL, data, and permissions. The actual behavior of the network path, credential chain, and extension versions is untested; this example is assembled from the official documentation.
