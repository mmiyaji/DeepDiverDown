# DuckDB: Server Mode and Multiple Writers with Quack <!-- ddd-anchor:duckdbquack-%E3%81%AB%E3%82%88%E3%82%8B%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%83%A2%E3%83%BC%E3%83%89%E3%81%A8%E8%A4%87%E6%95%B0%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

## 1. Subject and scope <!-- ddd-anchor:1-%E9%A1%8C%E6%9D%90%E3%81%A8%E7%AF%84%E5%9B%B2 -->

One DuckDB instance acts as a Quack server and two others (an analyst and an ingestion job) connect to write to the same table. This diagram covers only what official sources confirmed on December 6, 2026. The FAQ still calls Quack beta; the protocol, function names, and defaults may change. Settings and defaults here follow the 2.0 documentation (`/docs/2.0/quack/`).

- Quack is a remote protocol implemented as a DuckDB extension. DuckDB instances communicate over HTTP; an instance can be a client, server, or both.
- Quack first appeared in DuckDB 1.5.3 (`INSTALL quack;`). The FAQ says 2.0 ships a version with better performance and stability.
- The implementation is MIT-licensed open-source software (`duckdb-quack` repository) and can run on your own infrastructure or in the cloud. MotherDuck is a separate managed service with its own protocol.
- Not shown: distributed query processing (unsupported according to the FAQ), MotherDuck Dual Execution (not supported by Quack), and use as a DuckLake catalog (marked experimental in the FAQ).

## 2. Starting the server and connecting <!-- ddd-anchor:2-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%AE%E8%B5%B7%E5%8B%95%E3%81%A8%E6%8E%A5%E7%B6%9A -->

Call `quack_serve` on the server. The default URI is `quack:localhost` on port 9494.

```sql
CALL quack_serve('quack:0.0.0.0:9494', token = 'my_token', allow_other_hostname = true);
```

Without `allow_other_hostname = true`, the server refuses to start with a name other than localhost. The return value includes the listening URI and, when using the default authentication function, `auth_token`. Use `quack_stop` to stop it, `quack_server_list()` to inspect running servers, and `quack_active_connections()` to inspect connections. The CLI also supports `-serve` and `-connect`.

On the client, pass the token to `ATTACH`.

```sql
ATTACH 'quack:server.example.com' AS qk (TOKEN 'my_token');
CONNECT qk;      -- Run subsequent SQL on the server
SELECT count(*) FROM events;
DISCONNECT;      -- Return to the local database
```

- After `ATTACH`, statements such as `CREATE TABLE qk.t ...` and `INSERT INTO qk.t ...` are executed remotely. `BEGIN; ... COMMIT;` is forwarded too.
- `CONNECT` is not Quack-specific; it can target any connection that supports remote execution. The official documentation recommends it to direct the entire session to the server.
- `ATTACH` requires the client to interpret every remote table definition. If even one definition cannot be interpreted, the whole `ATTACH` fails.
- `quack_query(uri, sql, token = ...)` runs a one-off query without `ATTACH`.
- A token can be stored with `CREATE SECRET (TYPE quack, TOKEN '...', SCOPE 'quack:...')` and used by `ATTACH ... (TYPE quack)`. An explicit `TOKEN` takes precedence.

## 3. Transport, authentication, authorization, and TLS <!-- ddd-anchor:3-%E9%80%9A%E4%BF%A1%E8%AA%8D%E8%A8%BC%E8%AA%8D%E5%8F%AFtls -->

- Transport is HTTP. Requests and responses use MIME type `application/duckdb`, DuckDB's internal serialization. The client always initiates exchanges; there is no server push. In logs, requests appear as POSTs to `/quack`.
- After the handshake, a query takes one round trip. Large results require subsequent FETCH requests, which can be issued in parallel by multiple threads.
- At connection time (`CONNECTION_REQUEST`), authentication calls `quack_authentication_function` (default: `quack_check_token`). The default compares the client and server tokens. Token precedence is `quack_serve`'s `token` argument, then the default `quack` secret, then a randomly generated value.
- For each query (`PREPARE_REQUEST`), authorization calls `quack_authorization_function` (default: `quack_nop_authorization`, which permits everything). Both callbacks can be replaced using `SET GLOBAL` with a SQL macro or extension function. A macro is a single expression and cannot perform mutations such as INSERT.
- The local URI uses plain HTTP. Other URIs default to HTTPS, with a self-signed certificate if none is provided. The official documentation recommends a TLS-terminating reverse proxy in front of the server instead of exposing it directly to the internet; it provides nginx and Caddy instructions.
- Example settings (defaults): `quack_server_max_connections` 1024, `quack_server_keep_alive_timeout` 300 seconds, `quack_default_heartbeat_timeout` 60 seconds, and `quack_target_batch_bytes` 32 MiB.

## 4. Concurrent writers <!-- ddd-anchor:4-%E8%A4%87%E6%95%B0%E3%81%AE%E6%9B%B8%E3%81%8D%E8%BE%BC%E3%81%BF -->

Quack lets multiple processes write through the server to the same native DuckDB database. Normally only one process can write directly to a native file. DuckLake with a PostgreSQL catalog is a separate format and storage architecture, not a way for multiple processes to write to the same native file.

- DuckDB documents MVCC and optimistic concurrency control. Appends do not conflict even on the same table. If two transactions update the same row, the later one receives a conflict error and can be retried.
- Quack's own documentation does not explain MVCC or isolation levels. That client writes follow the concurrency rules of DuckDB on the server is an inference from the sources combined. Separate server-side transaction state per connection was not verified.
- The performance figures are vendor-reported. In the announcement, an AWS m8g.2xlarge benchmark in one availability zone reached about 5,434 tx/s with eight threads and individual small INSERTs. The same post notes a DuckDB limit on concurrent inserts into one table. The FAQ gives several thousand writes per second on 8 CPUs and 32 GB as a rough guide.
- Data stays in DuckDB's native format. The FAQ gives a few terabytes as a rough upper range and recommends DuckLake beyond that.

## 5. Release status and differences between sources <!-- ddd-anchor:5-%E7%8A%B6%E6%85%8B%E3%81%A8%E8%B3%87%E6%96%99%E9%96%93%E3%81%AE%E9%A3%9F%E3%81%84%E9%81%95%E3%81%84 -->

- The FAQ describes Quack as beta and warns about breaking changes; it does not treat the 2.0 protocol as stable. The 2.0.0 announcement does not explicitly call it stable. This reference treats it as beta.
- The May announcement aimed for a first production release alongside DuckDB 2.0, but that was a plan at the time. The FAQ still describes Quack in 2.0 as beta and warns of breaking changes.
- The announcement does not detail port selection and other settings. The port and settings here follow the 2.0 reference.

## 6. Official Documentation <!-- ddd-anchor:6-%E5%85%AC%E5%BC%8F%E8%B3%87%E6%96%99 -->

- [Quack: The DuckDB remote protocol (announcement)](https://duckdb.org/2026/05/12/quack-remote-protocol.html)
- [Quack FAQ](https://duckdb.org/quack/faq.html)
- [Quack Remote Protocol (2.0 documentation)](https://duckdb.org/docs/2.0/quack/overview.html)
- [Quack Security](https://duckdb.org/docs/2.0/quack/security.html)
- [Quack Reference](https://duckdb.org/docs/2.0/quack/reference.html)
- [DuckDB Concurrency](https://duckdb.org/docs/2.0/connect/concurrency.html)

## 7. Example deployment: Self-managed Quack server and multiple DuckDB clients <!-- ddd-anchor:7-%E5%AE%9F%E8%A3%85%E4%BE%8B%E8%87%AA%E5%89%8D%E3%81%AE-quack-%E3%82%B5%E3%83%BC%E3%83%90%E3%83%BC%E3%81%A8%E8%A4%87%E6%95%B0%E3%81%AE-duckdb-%E3%82%AF%E3%83%A9%E3%82%A4%E3%82%A2%E3%83%B3%E3%83%88 -->

On a self-managed Linux host, DuckDB runs `quack_serve`; a reverse proxy terminates TLS and forwards requests. Two other machines (an analyst and an ingestion job) use `ATTACH` to write. This illustrative setup combines documented procedures; it is not an actual or tested deployment.

| Function | Implementing component | Deployment and configuration |
| --- | --- | --- |
| Connecting DuckDB clients | Analyst's DuckDB and ingestion job's DuckDB | `ATTACH ... (TOKEN ...)` and `CONNECT`, external to the server. |
| TLS termination and forwarding | Reverse proxy | The official documentation provides nginx and Caddy instructions. They are examples, not evidence that one is preferred. |
| Server-side DuckDB and transactions | DuckDB server process | `quack` extension's `quack_serve`. |
| Authentication token | Server token | `quack_serve`'s `token` argument, or the default `quack` secret. |
| Authentication and authorization | SQL macro looking up the `quack_tokens` table | `SET GLOBAL quack_authentication_function`. Example of managing users by token. |
| Database | Server-side `.duckdb` file | Native format. |

The deployment adds a self-managed Linux server hosting the process and files.

Official documentation

- [Quack Remote Protocol](https://duckdb.org/docs/2.0/quack/overview.html)
- [Quack Security](https://duckdb.org/docs/2.0/quack/security.html)
- [Quack Reference](https://duckdb.org/docs/2.0/quack/reference.html)
- [Securing Quack with a Reverse Proxy](https://duckdb.org/docs/2.0/quack/setup/reverse_proxy.html)
