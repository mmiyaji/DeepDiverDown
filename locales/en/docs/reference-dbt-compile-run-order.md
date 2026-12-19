# dbt: Parsing, compilation, and execution order <!-- ddd-anchor:dbt%E8%A7%A3%E6%9E%90%E3%82%B3%E3%83%B3%E3%83%91%E3%82%A4%E3%83%AB%E3%81%A8%E5%AE%9F%E8%A1%8C%E9%A0%86%E5%BA%8F -->

## 1. Scope <!-- ddd-anchor:1-%E5%AF%BE%E8%B1%A1 -->

Shows how dbt Core parses a project, compiles models into SQL in dependency order, and sends it to the warehouse during `dbt run`. dbt generates and sends SQL; the warehouse reads and writes rows and performs joins and aggregations. The dbt process does not process the data itself.

## 2. Parsing and the manifest <!-- ddd-anchor:2-%E8%A7%A3%E6%9E%90%E3%81%A8-manifest -->

dbt reads model SQL and the sources, tests, and settings in YAML. It collects references from Jinja’s `ref()` and `source()`, then writes nodes and dependencies to the `target/manifest.json` artifact. ref references models, seeds, or snapshots and establishes dependencies. source references a source declared in the project and does not specify what loaded its data.

## 3. Execution order <!-- ddd-anchor:3-%E5%AE%9F%E8%A1%8C%E9%A0%86 -->

dbt builds a directed acyclic graph (DAG) from references in the manifest and schedules selected nodes in dependency order. Models with satisfied dependencies can run concurrently up to the configured `threads` limit. If a model fails, models depending on it are skipped.

## 4. SQL by materialization <!-- ddd-anchor:4-materialization-%E3%81%94%E3%81%A8%E3%81%AE-sql -->

Compilation expands Jinja and resolves `ref` to the corresponding relation name. For the SQL models illustrated here, the materialization determines how the SELECT runs and how its result is stored.

| materialization | Statements issued by dbt (overview) |
| --- | --- |
| view | Creates or replaces a view with `CREATE VIEW` containing the SELECT. |
| table | Creates or replaces a table with the SELECT result. |

The exact DDL, such as replacement through an intermediate table, depends on the adapter. Incremental models and snapshots are covered in a separate diagram.

## 5. Warehouse-side processing <!-- ddd-anchor:5-%E3%82%A6%E3%82%A7%E3%82%A2%E3%83%8F%E3%82%A6%E3%82%B9%E5%81%B4%E3%81%AE%E5%87%A6%E7%90%86 -->

The adapter opens a connection and sends the generated statements. The warehouse reads upstream tables, runs joins and aggregations, and creates views or tables. It returns the execution status and details such as rows affected. `dbt compile` does not create models, but may connect to the warehouse and execute SQL to retrieve metadata or run introspective macros. Use dbt parse to parse the project code without connecting.

## 6. Scenarios <!-- ddd-anchor:6-%E3%82%B7%E3%83%8A%E3%83%AA%E3%82%AA -->

`dbt run` parses the project, builds the graph, determines execution order, compiles and sends SQL for each model, and receives the results.

## 7. Example implementation: dbt Core in self-hosted CI with PostgreSQL <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D-ci-%E3%81%AE-dbt-core-%E3%81%A8-postgresql -->

The operator installs dbt Core and dbt-postgres on a self-hosted CI runner and specifies the PostgreSQL connection in `profiles.yml`. dbt parses the project checked out from Git and writes the manifest to the runner’s `target` directory. A separate self-managed PostgreSQL server executes the SQL it receives.

| Function | Component |
| --- | --- |
| Model SQL and YAML | Project checked out from Git |
| Parsing, dependency graph, execution order, and compilation | dbt Core on the CI runner |
| manifest.json | target directory on the runner |
| Adapter and connection | dbt-postgres |
| Warehouse SQL execution | PostgreSQL server |
| Source and upstream model tables, plus view and table models | PostgreSQL schemas |

The CI product, server location, versions, and connection path are unspecified. This example combines official documentation and has not been tested.

## 8. Unverified Items <!-- ddd-anchor:8-%E6%9C%AA%E7%A2%BA%E8%AA%8D -->

Production runtime, the impact of `threads`, and warehouse load and costs have not been verified. The exact DDL depends on the adapter, and the statements generated for PostgreSQL have not been tested.

## Official documentation <!-- ddd-anchor:%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [About dbt compile command](https://docs.getdbt.com/reference/commands/compile)
- [Manifest JSON file](https://docs.getdbt.com/reference/artifacts/manifest-json)
- [Materializations](https://docs.getdbt.com/docs/build/materializations)
- [ref function](https://docs.getdbt.com/reference/dbt-jinja-functions/ref)
- [Connect Postgres to dbt](https://docs.getdbt.com/docs/local/connect-data-platform/postgres-setup)

- [dbt parse command](https://docs.getdbt.com/reference/commands/parse)
- [source function](https://docs.getdbt.com/reference/dbt-jinja-functions/source)
