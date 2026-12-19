# Snowflake Time Travel and Zero-Copy Cloning <!-- ddd-anchor:snowflake-time-travel-%E3%81%A8%E3%82%BC%E3%83%AD%E3%82%B3%E3%83%94%E3%83%BC%E3%82%AF%E3%83%AD%E3%83%BC%E3%83%B3 -->

## 1. Example incident <!-- ddd-anchor:1-%E9%9A%9C%E5%AE%B3%E4%BE%8B -->

A bulk update overwrote amounts in some rows of the orders table. Instead of immediately reverting the production table, the scenario compares the pre-update state under a different name and restores only the affected rows after business review. The timestamps are fictional.

## 2. Querying and cloning past states <!-- ddd-anchor:2-%E9%81%8E%E5%8E%BB%E3%81%AE%E5%8F%82%E7%85%A7%E3%81%A8%E8%A4%87%E8%A3%BD -->

Within object retention, AT/BEFORE can query past states. BEFORE(STATEMENT => id) refers to the instant just before the specified statement completed, not before it started. This can include changes committed by other statements while it was running. AT/BEFORE STATEMENT accepts IDs for queries executed in the last 14 days; this limit is independent of object retention and the QUERY_HISTORY lookback. For an older query, use TIMESTAMP if the relevant historical data is still within retention and you can establish a reliable reference time. Cloning a supported object initially shares unchanged physical data. Changes made after cloning can increase retained data.

## 3. Recovery and retention periods <!-- ddd-anchor:3-%E5%BE%A9%E6%97%A7%E3%81%A8%E4%BF%9D%E6%8C%81%E6%9C%9F%E9%96%93 -->

Use UNDROP to restore a supported dropped object within its retention period. Retention depends on settings, edition, and table type. Eligible data has a nonconfigurable seven-day Fail-safe period after Time Travel ends. Snowflake provides recovery on a best-effort basis after other options have been tried; users cannot directly query or recover Fail-safe data through SQL.

## Scenarios illustrated in the diagrams <!-- ddd-anchor:%E5%9B%B3%E3%81%A7%E7%A2%BA%E8%AA%8D%E3%81%99%E3%82%8B%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

- **Compare with the pre-update state and repair** — Check the current values and the query ID of the erroneous update. → Within retention, create a separately named clone of the state just before the erroneous update. → Keep valid changes made after the incident and repair only the confirmed affected rows.
- **When the retention period has been exceeded** — Check the type and retention period of the target object. → Confirm whether past states can still be queried with SQL; if Fail-safe applies, consult the service provider about next steps.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Time Travel](https://docs.snowflake.com/en/user-guide/data-time-travel)
- [Fail-safe](https://docs.snowflake.com/en/user-guide/data-failsafe)
- [Cloning considerations](https://docs.snowflake.com/en/user-guide/object-clone)

## 4. Implementation example: investigating an erroneous update in Snowflake Enterprise <!-- ddd-anchor:4-%E5%AE%9F%E8%A3%85%E4%BE%8B-snowflake-enterprise-%E3%81%AE%E8%AA%A4%E6%9B%B4%E6%96%B0%E8%AA%BF%E6%9F%BB -->

An example that sets the retention period of a permanent table in advance and creates a verification clone from the point just before the erroneous update.

| Function | Component | Configuration and artifacts |
|---|---|---|
| Recovery team | Data recovery role | Confirms the query ID of the erroneous update and the available history. |
| Production orders table and history within the retention period | Snowflake permanent table ORDERS and Time Travel | Sets DATA_RETENTION_TIME_IN_DAYS to 7 days as an example. |
| Clone for recovery verification | ORDERS_RECOVERY clone | Check that the state is within retention. Use a query ID from the last 14 days with BEFORE STATEMENT to clone the state immediately before the erroneous statement completed. |
| Difference verification and repair | SQL on the verification warehouse | Applies the verified affected rows to the current table. |
| Recovery period handled by the service provider | Snowflake Fail-safe | Nonconfigurable seven-day period after Time Travel when Snowflake can attempt best-effort recovery of eligible data. |

Confirm the differences and target keys in the verification clone before repairing the affected rows in production. Fail-safe is a mechanism, separate from the history that users can query with SQL, through which Snowflake assists in recovering data that meets the eligibility conditions.

Grant the verification role read access to the source table, permission to create clones in the recovery schema, and usage of the verification warehouse. Restrict writes to the production table to the repair role. In this example, the clone is created in a dedicated recovery schema, and future grants on that schema are also reviewed.

- [Access control for CREATE CLONE](https://docs.snowflake.com/en/sql-reference/sql/create-clone)

Sources: [Time Travel](https://docs.snowflake.com/en/user-guide/data-time-travel), [Fail-safe](https://docs.snowflake.com/en/user-guide/data-failsafe), [Cloning considerations](https://docs.snowflake.com/en/user-guide/object-clone), [Snowflake parameters](https://docs.snowflake.com/en/sql-reference/parameters#data-retention-time-in-days), [QUERY_HISTORY view](https://docs.snowflake.com/en/sql-reference/account-usage/query_history)

Snowflake operates the compute and storage infrastructure and the retention of history. Depending on their privileges, users can manage retention periods, clones, warehouses, and repair SQL, but they cannot directly query or recover Fail-safe data; where conditions allow, they request recovery from Snowflake. Roles are privilege settings within the account and are distinct from the individuals doing the work. The 7-day retention and the repair procedure are examples; the actual behavior of this configuration has not been verified. [Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)
