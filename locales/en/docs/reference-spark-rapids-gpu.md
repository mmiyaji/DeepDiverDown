# Spark RAPIDS: GPU Execution and Fallback <!-- ddd-anchor:spark-rapidsgpu-%E5%AE%9F%E8%A1%8C%E3%81%A8-fallback -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow Spark SQL operations delegated to GPUs and unsupported portions executed on CPUs. This example follows the plug-in's documentation. Check the supported Spark versions separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **SQL / DataFrame**: A Spark application issues a query.
- **Spark Physical Plan**: The plug-in checks operators, expressions, and data types to determine which parts the current setup can replace with GPU implementations.
- **RAPIDS Plug-in**: Replace supported SQL operators with GPU implementations.
- **GPU and Device Memory**: Execute supported columnar operators on the GPU.
- **CPU Fallback**: Spark runs unsupported operators or cases on the CPU.
- **CPU / GPU Data Transfer**: Conversion and data movement at execution boundaries can add cost.
- **Output and Diagnostics**: Produce results. Use explain output and execution metrics to see what ran on the GPU.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. SQL / DataFrame → Spark Physical Plan: Build the physical plan.
2. Spark Physical Plan → RAPIDS Plug-in: Check GPU support.
3. RAPIDS Plug-in → GPU and Device Memory: Execute supported operators.
4. RAPIDS Plug-in → CPU Fallback: Run unsupported operators.
5. CPU Fallback → CPU / GPU Data Transfer: Transfer data.
6. CPU / GPU Data Transfer → GPU and Device Memory: Pass data to the GPU.
7. GPU and Device Memory → Output and Diagnostics: Return results.
8. CPU Fallback → Output and Diagnostics: Return CPU results.

- This example follows RAPIDS 24.12 documentation. Operator and Spark version support vary by release, and Spark 4.3 compatibility was not verified. Use Qualification and explain output to assess the workload.
- Adding GPUs does not necessarily make workloads faster or cheaper. Measure transfer, memory, fallback, and GPU sharing effects.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

The RAPIDS plug-in replaces supported Spark SQL operators with GPU implementations. In this setup, the plan leaves ineligible operators on the CPU, and crossing execution boundaries may require data movement or format conversion. This does not imply transparent CPU retry after arbitrary GPU failures.

GPU memory, concurrent tasks on one GPU, CPU/GPU transfers, and data skew can become bottlenecks. Qualification estimates GPU suitability and runtime from CPU execution event logs; it does not measure GPU execution. Use explain output to examine the plan and reasons for ineligibility. Confirm actual offload and performance using benchmarks and Spark UI execution metrics in the target environment.

Check GPU support and Spark, CUDA, and driver compatibility for the target release. Celeborn remote shuffle and RAPIDS GPU-oriented shuffle are separate implementations; do not assume they can be combined.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. This illustrative deployment combines implementation documentation. It is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

| Functional role | Implementation Components |
| --- | --- |
| SQL / DataFrame | SQL / DataFrame |
| Spark Physical Plan | Driver: Spark Physical Plan |
| RAPIDS plugin | Executor：RAPIDS plugin |
| GPU and Device Memory | Executor: GPU and Device Memory |
| CPU fallback | Executor：CPU fallback |
| CPU / GPU Data Transfer | Executor: CPU / GPU Data Transfer |
| Output and Diagnostics | Output and Diagnostics |

Official documentation: [RAPIDS Accelerator Overview](https://docs.nvidia.com/spark-rapids/user-guide/24.12/getting-started/overview.html), [RAPIDS Accelerator FAQ](https://docs.nvidia.com/spark-rapids/user-guide/24.12/faq.html), [Spark Resource Configuration](https://spark.apache.org/docs/4.3.0/configuration.html).
