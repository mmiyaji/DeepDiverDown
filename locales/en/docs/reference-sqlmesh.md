# SQLMesh: SQL transformations and virtual data environments <!-- ddd-anchor:sqlmesh-%E3%81%AE-sql-%E5%A4%89%E6%8F%9B%E3%81%A8%E4%BB%AE%E6%83%B3%E3%83%87%E3%83%BC%E3%82%BF%E7%92%B0%E5%A2%83 -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->
SQLMesh is a Python-based data transformation framework that runs models written in SQL or Python on a data warehouse. It is accessible through the CLI, notebooks, and a Python API. The GitHub repository uses Apache License 2.0; its README describes dbt backward compatibility and identifies SQLMesh as a Linux Foundation project. The sources were collected on November 28, 2026. The latest version number was not confirmed from those pages.

- [SQLMesh overview](https://sqlmesh.readthedocs.io/en/stable/concepts/overview/)
- [SQLMesh GitHub repository](https://github.com/TobikoData/sqlmesh)

## 2. Models and projects <!-- ddd-anchor:2-%E3%83%A2%E3%83%87%E3%83%AB%E3%81%A8%E3%83%97%E3%83%AD%E3%82%B8%E3%82%A7%E3%82%AF%E3%83%88 -->
A model produces a table or view. Its body is SQL or Python, with metadata such as the model name. A project requires `config.yaml` or `config.py`. Set the default SQL dialect in `model_defaults`. Settings from environment variables take precedence over `~/.sqlmesh` and project settings, in that order.

- [Configuration guide](https://sqlmesh.readthedocs.io/en/stable/guides/configuration/)

## 3. Planning and applying changes <!-- ddd-anchor:3-%E3%83%97%E3%83%A9%E3%83%B3%E3%81%A8%E9%81%A9%E7%94%A8 -->
`sqlmesh plan [ENVIRONMENT]` creates a plan showing the differences between the local project and the target environment. ENVIRONMENT is the target environment name; if omitted, it defaults to prod. The plan distinguishes directly changed models from indirectly affected models and shows the work before computation starts. Applying the plan runs that work.

Changes are categorized as follows.
- Breaking: Recompute the directly changed model and its downstream models. Changing a WHERE clause is one example.
- Non-breaking: Recompute only the directly changed model. Adding a column is one example.
- Forward-only: Reuse the existing production physical table without recalculation. Development output is for preview and is not reused in production.

Backfill populates a new version's physical table for the model's date range.

- [Plan concepts](https://sqlmesh.readthedocs.io/en/stable/concepts/plans/)

## 4. Virtual data environments <!-- ddd-anchor:4-%E4%BB%AE%E6%83%B3%E3%83%87%E3%83%BC%E3%82%BF%E7%92%B0%E5%A2%83 -->
A plan creates a snapshot with a unique fingerprint for a changed model. Ordinary changes store the variant's data in a separate physical table, while a forward-only production change reuses the existing table. Environments reference snapshots and their physical tables and share physical data when it is safe.

A Virtual Update applies when there are no missing data intervals and only references need to change. It redirects prod to reusable, already computed tables without copying data. Development preview results for forward-only changes are not reused in prod. Snapshot naming and the implementation of reference views were not verified for this example.

## 5. Execution and state management <!-- ddd-anchor:5-%E5%AE%9F%E8%A1%8C%E3%81%A8%E7%8A%B6%E6%85%8B%E3%81%AE%E7%AE%A1%E7%90%86 -->
By default, state (versions and processed intervals) lives in the warehouse's `sqlmesh` schema. A gateway groups `connection` (warehouse), `state_connection` (state store), `test_connection`, and `scheduler`. The default scheduler is `builtin`, using the existing SQL engine for metadata and plan execution. A shared connection for warehouse and state is not recommended for production; PostgreSQL is recommended for state. DuckDB, MySQL, and MSSQL are possible but less extensively tested. The documentation lists ClickHouse, Spark, and Trino as unsupported for state storage.

- [Configuration guide](https://sqlmesh.readthedocs.io/en/stable/guides/configuration/)

## 6. Tests and audits <!-- ddd-anchor:6-%E3%83%86%E3%82%B9%E3%83%88%E3%81%A8%E7%9B%A3%E6%9F%BB -->
Unit tests validate model code against input data and expected output. Normally they run when creating a plan, before application, or on demand via `test`. Audits are SQL queries declared in model metadata that should return zero rows against actual model output. They run after model execution during plan application, or on demand via `audit`.

- [SQLMesh overview](https://sqlmesh.readthedocs.io/en/stable/concepts/overview/)

## 7. Example deployment: a self-managed CI host with PostgreSQL for warehouse and state <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-ci-%E3%83%9B%E3%82%B9%E3%83%88postgresql-%E3%81%AE%E3%82%A6%E3%82%A7%E3%82%A2%E3%83%8F%E3%82%A6%E3%82%B9%E3%81%A8%E7%8A%B6%E6%85%8B -->
| Function | Component |
| --- | --- |
| Model definitions, plans, scheduling, tests, and audits | SQLMesh (Python) and `config.yaml` on the CI host |
| SQL execution, physical tables, and environment references | PostgreSQL server for the warehouse |
| State | Separate PostgreSQL server (`state_connection`) |
| Developers and downstream users | Clients outside the system boundary |

The user operates SQLMesh, PostgreSQL, and the operating systems on their own servers. Separate warehouse and state servers illustrate the recommendation against sharing a production connection. PostgreSQL is documented as both a supported engine and state store, but this exact setup was neither tested nor taken from a production case study. Managed services such as Tobiko Cloud are not shown because the sources consulted did not verify them.
