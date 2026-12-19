# Snowflake: Aggregation before and after joins, and adaptive execution <!-- ddd-anchor:snowflakejoin-%E5%89%8D%E5%BE%8C%E3%81%AE%E9%9B%86%E7%B4%84%E3%81%A8%E9%81%A9%E5%BF%9C%E7%9A%84%E5%AE%9F%E8%A1%8C -->

## 1. Scope and Assumptions <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1%E3%81%A8%E5%89%8D%E6%8F%90 -->

Follow how adaptive execution can add pre-aggregation to reduce processing when a join expands the intermediate row count. This logical illustration combines official sources; it is not a physical deployment diagram or a customer case study.

## 2. Components and roles <!-- ddd-anchor:2-%E6%A7%8B%E6%88%90%E3%81%A8%E5%BD%B9%E5%89%B2 -->

- **Aggregation SQL**: Run analytical SQL with JOIN and GROUP BY.
- **Planning and transformation**: Turn the query into an operator plan and generate candidate placements for aggregation.
- **Left input**: Read one of the tables in the join.
- **Right input**: Read the other table in the join.
- **Pre-aggregation**: Where applicable, aggregate a join input beforehand to reduce its row count.
- **Join**: Join the inputs. Duplicate keys and similar factors can expand the intermediate row count.
- **Final aggregation**: Aggregate the required final result.
- **Runtime decision**: The design can disable pre-aggregation at runtime if it observes too little benefit.
- **Operator diagnostics**: Inspect operators and input/output row counts in Query Profile.

## 3. Processing flow <!-- ddd-anchor:3-%E5%87%A6%E7%90%86%E3%81%AE%E6%B5%81%E3%82%8C -->

1. Turn SQL into an operator plan and consider valid positions for aggregation.
2. Aggregate part of the input early to reduce intermediate rows for the join and final aggregation.
3. Disable ineffective pre-aggregation at runtime and inspect operators in Query Profile.

When a join generates many intermediate rows and aggregation produces few groups, pre-aggregating one join input can reduce the rows processed downstream. In Snowflake's engineering example, the join receives 10,000 rows on its right side and outputs 100,000 without pre-aggregation. With pre-aggregation, it receives 1,000 rows on the right and outputs 10,000. These are row counts in the illustration, not measured timings or a promised improvement for every query.

## 4. Considerations <!-- ddd-anchor:4-%E7%95%99%E6%84%8F%E7%82%B9 -->

The optimization applies when it preserves correctness for the join type and aggregation function. Pre-aggregation is not always beneficial. The diagram shows one side of a join; not every plan uses this order.

## 5. Implementation Example <!-- ddd-anchor:5-%E5%AE%9F%E8%A3%85%E4%BE%8B -->

A logical example of adaptive aggregation placement when running SQL with JOIN and GROUP BY on a Snowflake virtual warehouse. Compare processed row counts and operators in Query Profile.

| Function | Component |
| --- | --- |
| Aggregation SQL | Aggregation SQL |
| Planning and transformation | Snowflake query optimization |
| Left input | Left table |
| Right input | Right table |
| Pre-aggregation | Added Aggregate operator |
| Join | Join operator |
| Final aggregation | Final Aggregate operator |
| Runtime decision | Adaptive pre-aggregation |
| Operator diagnostics | Query Profile |

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Aggregation placement overview](https://www.snowflake.com/en/blog/engineering/aggregation-placement-an-adaptive-query-optimization-for-snowflake/)
- [Optima Planning](https://www.snowflake.com/en/blog/engineering/snowflake-optima-planning-query-performance/)
