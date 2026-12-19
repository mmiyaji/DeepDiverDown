# Spark Gluten: Native Columnar Execution with Velox <!-- ddd-anchor:spark-glutenvelox-%E3%81%AB%E3%82%88%E3%82%8B%E5%88%97%E6%8C%87%E5%90%91%E3%83%8D%E3%82%A4%E3%83%86%E3%82%A3%E3%83%96%E5%AE%9F%E8%A1%8C -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Convert Spark physical plans to Substrait and execute supported operations natively. This example follows the plug-in's documentation. Check the supported Spark versions separately.

## 2. Components <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E9%83%A8%E5%93%81 -->

- **Spark Physical Plan**: Spark analyzes the query and creates physical operators.
- **Gluten Plan Conversion**: Convert supported operators to a Substrait representation.
- **JNI Boundary**: Bridge planning and execution between the JVM and native code.
- **Velox Native Execution**: C++ columnar operators execute supported portions of the plan.
- **Arrow / ColumnarBatch**: Pass columnar data between components.
- **Spark Fallback and Format Conversion**: In this example, Spark runs portions of the plan deemed ineligible for native execution and converts between rows and columns as needed.
- **Spark UI Execution Metrics**: Inspect native metrics too when assessing fallback and conversion costs.

## 3. Execution and Caveats <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%A8%E6%B3%A8%E6%84%8F%E7%82%B9 -->

1. Spark Physical Plan → Gluten Plan Conversion: Convert supported parts of the plan.
2. Gluten Plan Conversion → JNI Boundary: Pass Substrait.
3. JNI Boundary → Velox Native Execution: Run native operators.
4. Velox Native Execution → Arrow / ColumnarBatch: Return columnar batches.
5. Spark Physical Plan → Spark Fallback and Format Conversion: Run unsupported operators.
6. Spark Fallback and Format Conversion → Arrow / ColumnarBatch: Convert row and column formats.
7. Velox Native Execution → Spark UI Execution Metrics: Expose execution metrics.

- Gluten does not replace Spark. It delegates supported physical operators to a back end such as Velox or ClickHouse.
- The referenced Gluten README lists Spark 3.4, 3.5, 4.0, and 4.1; do not assume Spark 4.3 support. Check fallback, row-column conversion, native memory, and compatibility with the actual environment. Do not assume it uses the same implementation as Photon.

### How It Works Internally <!-- ddd-anchor:%E5%86%85%E9%83%A8%E3%81%AE%E4%BB%95%E7%B5%84%E3%81%BF -->

Gluten converts supported parts of the Spark physical plan to Substrait and passes them to native operators over JNI. It returns Arrow-based columnar batches through Spark's Columnar API.

Plan portions unsupported by the selected back end or settings can fall back to Spark. This is a planning path, not a guarantee of transparent CPU retry for arbitrary native execution errors. Additional ColumnarToRow and RowToColumnar boundaries can add conversion costs, so native-only timings do not establish end-to-end performance.

Evaluate native memory, spill, columnar shuffle, Spark version shims, and native metrics in the Spark UI together.

## 4. Implementation Example: Spark Standalone <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8Bspark-standalone -->

Run Spark Standalone Master and Worker processes on self-managed hosts and run the driver and executors. This illustrative deployment combines implementation documentation. It is neither hardware-tested nor based on a live deployment. Verify the product, Spark, Scala, and JDK combination, security, and input and output separately.

| Functional role | Implementation Components |
| --- | --- |
| Spark Physical Plan | Driver: Spark Physical Plan |
| Gluten Plan Conversion | Driver: Gluten Plan Conversion |
| JNI Boundary | Executor: JNI Boundary |
| Velox Native Execution | Executor: Velox Native Execution |
| Arrow / ColumnarBatch | Executor：Arrow / ColumnarBatch |
| Spark Fallback and Format Conversion | Executor: Spark Fallback and Format Conversion |
| Spark UI Execution Metrics | Spark UI Execution Metrics |

Official documentation: [Apache Gluten Architecture](https://github.com/apache/gluten), [Gluten Configuration](https://github.com/apache/gluten/blob/main/docs/Configuration.md).
