# dbt: Incremental models and snapshots <!-- ddd-anchor:dbt%E5%A2%97%E5%88%86%E3%83%A2%E3%83%87%E3%83%AB%E3%81%A8%E3%82%B9%E3%83%8A%E3%83%83%E3%83%97%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88 -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Shows how an incremental model (`materialized='incremental'`) incorporates rows selected by the model SQL into an existing table, and how a snapshot detects changes and preserves historical row versions. In both cases, the warehouse executes the SQL dbt generates. The warehouse, not the dbt process, detects changes, compares rows, and writes the results.

## 2. Incremental model configuration <!-- ddd-anchor:2-%E5%A2%97%E5%88%86%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E8%A8%AD%E5%AE%9A -->

A model can use `{% if is_incremental() %}` as a conditional branch. Filter the rows by a field such as the update timestamp when appropriate; the selected rows are not inherently limited to those newer than the previous run. Key settings follow.

- `unique_key`: The column or columns used to match existing rows in applicable strategies such as merge or delete+insert. Not all strategies match rows; append is one example. Setting the key does not enforce uniqueness.
- `incremental_strategy`: Strategies include `append`, `merge`, `delete+insert`, and `insert_overwrite`. Available strategies and defaults depend on the adapter.

## 3. Running an incremental model <!-- ddd-anchor:3-%E5%A2%97%E5%88%86%E3%83%A2%E3%83%87%E3%83%AB%E3%81%AE%E5%AE%9F%E8%A1%8C -->

`is_incremental()` is true when the destination table already exists, the model is incremental, and rebuilding the entire table through `--full-refresh` is not in effect. The full_refresh resource configuration takes precedence over that flag. On the first run or when `--full-refresh` applies, dbt builds the table from the SELECT with the incremental branch disabled. On later runs, dbt generates SQL for the selected strategy, for example `MERGE`, or `DELETE` and `INSERT`, using the model’s incremental SELECT. The warehouse reads upstream rows and, for strategies that match rows, uses `unique_key` for matching before writing. Strategies that do not use `unique_key`, such as append, do not deduplicate rows.

## 4. Snapshot definitions <!-- ddd-anchor:4-snapshot-%E3%81%AE%E5%AE%9A%E7%BE%A9 -->

A snapshot preserves versions of changing source rows in a separate table. Specify `unique_key` and a change-detection `strategy` in the definition.

| strategy | Change detection |
| --- | --- |
| timestamp | Treats a row as changed if its `updated_at` column is newer than in the previous version. |
| check | Treats a row as changed if a column in `check_cols` differs from the previous version. You can also specify `all`. |

## 5. Running a snapshot <!-- ddd-anchor:5-snapshot-%E3%81%AE%E5%AE%9F%E8%A1%8C -->

`dbt snapshot` builds and sends SQL comparing current source rows with current versions in the snapshot table. The warehouse detects changes, sets `dbt_valid_to` to close the old version, and adds a new version. Snapshot rows have metadata columns such as `dbt_valid_from` and `dbt_valid_to`. The current version’s `dbt_valid_to` defaults to SQL NULL; supported versions can set a different value using dbt_valid_to_current. Handling of rows deleted from the source depends on hard_deletes in supported versions and adapters. Choices are ignore (default), invalidate, and new_record. Check migration requirements before changing the setting on an existing snapshot.

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

When the conditions for an incremental run are met, dbt uses the model’s incremental branch and sends SQL appropriate to the strategy and adapter. For snapshots, it sends change-detection SQL and the warehouse updates the history.

## 7. Example implementation: dbt Core in self-hosted CI with PostgreSQL <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-ci-%E3%81%AE-dbt-core-%E3%81%A8-postgresql -->

On a self-hosted CI runner, dbt Core and dbt-postgres generate the incremental and snapshot statements and send them to PostgreSQL on a separate self-managed server.

| Function | Component |
| --- | --- |
| Incremental model SQL and snapshot definitions | Project files checked out from Git |
| Generation of incremental and snapshot SQL | dbt Core and dbt-postgres on the CI runner |
| Change detection and writes | PostgreSQL server |
| Upstream tables, incremental model tables, and snapshot tables | PostgreSQL schemas |

The CI product, server location, versions, and connection path are unspecified. This example combines official documentation and has not been tested.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

The number of affected rows, runtime for each strategy, and handling of late-arriving rows have not been verified. Check the documentation for the selected dbt and adapter versions for supported PostgreSQL strategies, defaults, and deletion handling.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Incremental models](https://docs.getdbt.com/docs/build/incremental-models)
- [About incremental strategy](https://docs.getdbt.com/docs/build/incremental-strategy)
- [Snapshots](https://docs.getdbt.com/docs/build/snapshots)
- [Connect Postgres to dbt](https://docs.getdbt.com/docs/local/connect-data-platform/postgres-setup)

- [full_refresh resource config](https://docs.getdbt.com/reference/resource-configs/full_refresh)
- [dbt_valid_to_current](https://docs.getdbt.com/reference/resource-configs/dbt_valid_to_current)
- [hard_deletes](https://docs.getdbt.com/reference/resource-configs/hard-deletes)
