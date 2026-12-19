# DuckDB: MotherDuck Dual Execution <!-- ddd-anchor:duckdbmotherduck-%E3%81%AE-dual-execution -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

The example joins `customers.csv` on the user's PC with the MotherDuck table `my_db.sales`. Both names are illustrative; no runtime measurements are included. Sources were retrieved December 6, 2026. MotherDuck documentation changes frequently; this account reflects the information published in December 2026.

```sql
ATTACH 'md:';
SELECT c.region, sum(s.amount)
FROM 'customers.csv' c
JOIN my_db.sales s ON s.customer_id = c.id
GROUP BY c.region;
```

## 2. Connecting to md: and using a Duckling <!-- ddd-anchor:2-md-%E3%81%B8%E3%81%AE%E6%8E%A5%E7%B6%9A%E3%81%A8-duckling -->

Connect with `ATTACH 'md:';` or `duckdb.connect("md:my_db")`. If set, the `motherduck_token` environment variable is used automatically. The connection documentation says the first connection takes longer because it loads the MotherDuck extension, verifies its signature, and retrieves catalog metadata.

MotherDuck provides dedicated Ducklings, isolated DuckDB instances, to users, service accounts, and agents. The vendor describes provisioning one or more and startup of about 100 ms; this reference did not measure it. The catalog contains databases, schemas, tables, and views. Data loaded into MotherDuck is stored by the service.

## 3. How Dual Execution splits work <!-- ddd-anchor:3-dual-execution-%E3%81%AE%E5%88%86%E5%89%B2 -->

The documentation describes placing query stages where the data resides.

| Data location | Execution location |
| --- | --- |
| User's PC | Local DuckDB (L) |
| MotherDuck or cloud storage | Cloud (R), connecting directly to the storage provider |
| Join across local data and MotherDuck | MotherDuck plans an efficient join |

Inline data such as `VALUES` is evaluated locally, and MotherDuck tables are read remotely. The sources reviewed do not document the planner's L/R decision rules, including its cost criteria or where it performs the join.

## 4. Execution plans and data transfer <!-- ddd-anchor:4-%E5%AE%9F%E8%A1%8C%E8%A8%88%E7%94%BB%E3%81%A8%E8%BB%A2%E9%80%81 -->

With `EXPLAIN (FORMAT JSON)`, MotherDuck's UI displays a plan tree with an L or R marker for each operator. According to the documentation, a sink/source pair matched by `bridge_id` transfers data between local and remote execution. The sources reviewed do not confirm operator names such as UPLOAD_SOURCE or the CLI's `EXPLAIN` format.

## 5. Unsupported features <!-- ddd-anchor:5-%E5%AF%BE%E5%BF%9C%E3%81%97%E3%81%AA%E3%81%84%E6%A9%9F%E8%83%BD -->

The documentation lists these limitations.

- MotherDuck does not support all DuckDB SQL features. Check with MotherDuck support for a particular feature.
- Custom user-defined Python and native UDFs are not supported.
- Server-side ATTACH to systems such as PostgreSQL or SQLite is not supported.
- Custom and community extensions are not supported.
- MotherDuck offers DuckDB 2.0 on the cloud side. A supported local client need not match the server version. The connection documentation says that, rather than `session_name`, clients earlier than v1.5.2 use `session_hint`.

The architecture documentation does not establish that MotherDuck is implemented solely as an extension without forking DuckDB. Connection documentation mentions loading the MotherDuck extension; the architecture documentation says it builds on DuckDB's engine. The relationship between those two claims is unverified here.

## 6. Official Documentation <!-- ddd-anchor:6-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [MotherDuck Architecture and capabilities](https://motherduck.com/docs/concepts/architecture-and-capabilities/)
- [MotherDuck Running hybrid queries](https://motherduck.com/docs/key-tasks/running-hybrid-queries/)
- [MotherDuck Authenticating and connecting to MotherDuck](https://motherduck.com/docs/key-tasks/authenticating-and-connecting-to-motherduck/)
- [MotherDuck Connecting to MotherDuck](https://motherduck.com/docs/key-tasks/authenticating-and-connecting-to-motherduck/connecting-to-motherduck/)

## 7. Example deployment: DuckDB on a user's PC with MotherDuck <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E5%88%A9%E7%94%A8%E8%80%85%E3%81%AE-pc-%E3%81%AE-duckdb-%E3%81%A8-motherduck -->

DuckDB on the user's PC connects to md: and uses a MotherDuck Duckling, MotherDuck storage, and the user's S3 bucket. This illustrative layout combines official documentation; it is not a production case or a tested deployment. MotherDuck is SaaS, and the documentation reviewed does not identify the infrastructure under the Duckling.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Query SQL, MotherDuck extension, Dual Execution planning, and local execution (L) | DuckDB on a PC with the MotherDuck extension | Runs on the user's PC and connects with a call such as duckdb.connect("md:my_db"). |
| Local data | CSV and Parquet files on the PC | Managed by the user. |
| Authentication and catalog | MotherDuck cloud service | Part of MotherDuck; its internal architecture was not verified. |
| Duckling (R) | Duckling | Part of MotherDuck; a dedicated DuckDB instance for the user. |
| MotherDuck storage | MotherDuck storage | Part of MotherDuck. |
| External cloud data | User-owned S3 bucket | The user's AWS account. How credentials are passed was not verified. |

The following components are added in this implementation.

- motherduck_token environment variable. A credential used automatically at connection time.

Official documentation

- [MotherDuck Architecture and capabilities](https://motherduck.com/docs/concepts/architecture-and-capabilities/)
- [MotherDuck Running hybrid queries](https://motherduck.com/docs/key-tasks/running-hybrid-queries/)
- [MotherDuck Connecting to MotherDuck](https://motherduck.com/docs/key-tasks/authenticating-and-connecting-to-motherduck/connecting-to-motherduck/)
