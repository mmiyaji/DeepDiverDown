# Apache AGE: graph storage and openCypher within SQL <!-- ddd-anchor:apache-age-%E3%81%AE%E3%82%B0%E3%83%A9%E3%83%95%E4%BF%9D%E5%AD%98%E3%81%A8-sql-%E5%86%85%E3%81%AE-opencypher -->

## 1. Overview <!-- ddd-anchor:1-%E6%A6%82%E8%A6%81 -->

Apache AGE is a PostgreSQL extension for working with relational and graph data in the same database. Graph queries use openCypher and are called from SQL. The name stands for “A Graph Extension.” AGE was inspired by AgensGraph, a fork of PostgreSQL 10. Based on official documentation available in November 2026.

[AGE Manual: Overview](https://age.apache.org/age-manual/master/intro/overview.html)

## 2. Supported PostgreSQL versions <!-- ddd-anchor:2-%E5%AF%BE%E5%BF%9C%E3%81%99%E3%82%8B-postgresql-%E3%83%90%E3%83%BC%E3%82%B8%E3%83%A7%E3%83%B3 -->

The README lists source compatibility with PostgreSQL 11–18, while the setup manual lists 11–15. For a deployment, pin an AGE release for the chosen PostgreSQL major version and check whether it is final or a release candidate. At the time of review, the official download page lists AGE 1.7.0 as stable for PostgreSQL 18. GitHub Releases shows PG18 1.8.0 as Latest but uses the tag PG18/v1.8.0-rc0; PG15/v1.8.0-rc0 is marked Pre-release. Consult the official download page as well when choosing a stable deployment release. The README’s range does not imply final artifacts for the same AGE release across every PostgreSQL major version. Building and connecting in this example were not tested.

[apache/age (GitHub)](https://github.com/apache/age) / [AGE Manual: Setup](https://age.apache.org/age-manual/master/intro/setup.html)

## 3. Installation and per-connection setup <!-- ddd-anchor:3-%E5%B0%8E%E5%85%A5%E3%81%A8%E6%8E%A5%E7%B6%9A%E3%81%94%E3%81%A8%E3%81%AE%E8%A8%AD%E5%AE%9A -->

Build from source using `make install`; if `pg_config` is not on PATH, set `PG_CONFIG`. Alternatively, use the `apache/age` Docker image. Run the following commands.

- `CREATE EXTENSION age;` (once per database)
- `LOAD 'age';` (for each connection)
- `SET search_path = ag_catalog, "$user", public;` (for each connection)

Install AGE before granting CREATE privileges to other roles. If `ag_catalog` already exists and is owned by another role, `CREATE EXTENSION age` fails.

[apache/age (GitHub)](https://github.com/apache/age)

## 4. ag_catalog and graph registration <!-- ddd-anchor:4-agcatalog-%E3%81%A8%E3%82%B0%E3%83%A9%E3%83%95%E3%81%AE%E7%99%BB%E9%8C%B2 -->

Graph names and namespaces (schemas) are registered in `ag_catalog.ag_graph`. Each graph has one PostgreSQL namespace. For labels, `ag_catalog.ag_label` stores the name, graph, ID, kind (v for vertex, e for edge), relation, and sequence name. Avoid running DML or DDL directly in a graph’s reserved namespace.

[AGE Manual: Graphs](https://age.apache.org/age-manual/master/intro/graphs.html)

## 5. Vertex and edge storage <!-- ddd-anchor:5-%E9%A0%82%E7%82%B9%E8%BE%BA%E3%81%AE%E4%BF%9D%E5%AD%98 -->

Each graph namespace gets the parent tables `_ag_label_vertex` and `_ag_label_edge`. Use `create_vlabel()` for vertex labels and `create_elabel()` for edge labels; they are stored as tables named `<graph_name>."<label_name>"`. Cypher `CREATE` can create the labels as well. The manual excerpts consulted did not specify the columns of the label tables.

[AGE Manual: Graphs](https://age.apache.org/age-manual/master/intro/graphs.html)

## 6. agtype

AGE uses its own agtype for results and properties. The documentation describes it as a superset of JSON and a custom implementation of JSONB. Vertices and edges are identified by a graphid, derived from a label ID and a per-label sequence. IDs may overlap across graphs.

- Vertex attributes: id, label, properties
- Edge attributes: id, startid, endid, label, properties (exactly one label)
- Path: starts with a vertex, then alternates edges and vertices

[AGE Manual: Data Types](https://age.apache.org/age-manual/master/intro/types.html)

## 7. Calling openCypher within SQL <!-- ddd-anchor:7-sql-%E5%86%85%E3%81%AE-opencypher-%E5%91%BC%E3%81%B3%E5%87%BA%E3%81%97 -->

Place `cypher(graph_name, query_string, parameters)` in the FROM clause and define result columns with AS. A column definition is required even if the query returns no results.

```sql
SELECT * FROM cypher('graph_name', $$ ... $$) AS (result1 agtype, result2 agtype);
```

The parameter map is only for prepared statements. The Advanced Cypher Queries page covers joins and CTEs; this example did not verify them.

[AGE Manual: Cypher Query Format](https://age.apache.org/age-manual/master/intro/cypher.html)

## 8. Limitations <!-- ddd-anchor:8-%E5%88%B6%E9%99%90 -->

- Cypher cannot be called within a SQL expression. Placing `cypher()` in the SELECT list produces “cypher(...) in expressions is not supported.” Use a subquery.
- On a connection with autocommit disabled, writes from `create_graph` or `cypher` are not visible to other sessions until commit. psycopg 3 defaults to autocommit off; new pgJDBC connections default to on. Check the application or connection pool settings.
- The sources consulted did not provide an official list of index limits and supported openCypher features.

[apache/age (GitHub)](https://github.com/apache/age) / [AGE Manual: Cypher Query Format](https://age.apache.org/age-manual/master/intro/cypher.html)

## 9. Example deployment: self-managed PostgreSQL server <!-- ddd-anchor:9-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-postgresql-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC -->

| Function | Component |
| --- | --- |
| Client | psql or an application |
| SQL entry point and regular tables | PostgreSQL server |
| cypher() | AGE extension installed in PostgreSQL |
| Graph registration, vertices, and edges | ag_catalog and tables in the graph namespaces |

This is a representative configuration, not a documented case study or a tested deployment. Node count, replication, and availability on managed cloud services were not verified.

- [Official Apache AGE releases](https://github.com/apache/age/releases)
- [psycopg transaction handling](https://www.psycopg.org/psycopg3/docs/basic/transactions.html)
- [JDBC connection and auto-commit contract](https://docs.oracle.com/en/java/javase/21/docs/api/java.sql/java/sql/Connection.html)
