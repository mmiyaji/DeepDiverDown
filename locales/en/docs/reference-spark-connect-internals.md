# Spark Connect: separating the client from the driver <!-- ddd-anchor:spark-connect%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88%E3%81%A8-driver-%E3%81%AE%E5%88%86%E9%9B%A2 -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

The client sends an unresolved plan. The Spark server executes it and returns Arrow batches. Based on Apache Spark 4.3 documentation; verify external connector versions separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **Thin client**: The application or notebook builds DataFrame operations.
- **Unresolved logical plan**: The client serializes the plan with Protocol Buffers.
- **Optional authentication proxy**: Authenticate before forwarding gRPC traffic where needed in this remote setup. This is separate from the connection token used by Spark 4.3's experimental locally managed server.
- **Spark Connect server / driver**: Builds a Spark logical plan from the gRPC request and passes it into normal Spark execution.
- **Executor**: Runs the tasks planned by the driver across the cluster.
- **Arrow result batches**: Results return to the client as Arrow batches over gRPC.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. Thin client → unresolved logical plan: Build the logical plan.
2. Unresolved logical plan → optional authentication proxy: Send Protocol Buffers over gRPC.
3. Optional authentication proxy → Spark Connect server / driver: Forward the request.
4. Spark Connect server / driver → executor: Run tasks.
5. Executor → Arrow result batches: Return results.
6. Arrow result batches → thin client: Return the Arrow batches.

- Spark Connect was introduced in 3.4, not Spark 4. The client and driver run in separate processes. Direct RDD and SparkContext operations are not supported.
- The authentication proxy is optional. Design network boundaries, encryption, and session management for the deployment.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

The client encodes an unresolved logical plan with Protocol Buffers and sends it to the Spark server via gRPC over HTTP/2. The server resolves it and uses the normal Spark SQL planning and execution path.

Results return as Arrow batches. The client cannot access the driver's JVM internals, RDDs, or SparkContext directly. Check dependencies on older PySpark internal fields during migration.

For remote Spark Connect, configure the network boundary, TLS, and authentication for the deployment. An authenticating proxy can sit in front of gRPC over HTTP/2. The experimental locally managed server in Spark 4.3 is a separate setup that includes an auth token in per-user connection information.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. The diagram maps their roles as follows. This illustrative deployment combines implementation documentation; it is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

- Thin client: Client or storage outside the cluster.
- Unresolved logical plan: Client or storage outside the cluster.
- Optional authentication proxy: Client or storage outside the cluster.
- Spark Connect server / driver: Driver side.
- Executor: Executor side.
- Arrow result batches: Driver side.

Official sources: [Spark Connect Overview](https://spark.apache.org/docs/4.3.0/spark-connect-overview.html), [Connect Application Development](https://spark.apache.org/docs/4.3.0/app-dev-spark-connect.html).
