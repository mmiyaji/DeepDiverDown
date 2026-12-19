# DuckDB：Quack によるサーバーモードと複数の書き込み

## 1. 題材と範囲

1 台の DuckDB を Quack のサーバーにし、別の DuckDB 2 つ（分析担当と取り込みジョブ）が接続して同じ表へ書き込む。2026年12月6日に公式資料で確認できた範囲だけを描く。Quack は FAQ で現在もベータと書かれており、プロトコル・関数名・既定値が変わり得る。この資料の設定名と既定値は 2.0 系の資料（`/docs/2.0/quack/`）に基づく。

- Quack は DuckDB の拡張として実装され、HTTP 上で DuckDB 同士がやり取りするリモートプロトコルである。1 つの DuckDB がクライアント、サーバー、またはその両方になれる。
- 最初の公開は DuckDB 1.5.3（`INSTALL quack;`）。FAQ は、2.0 が性能と安定性を改善した版を同梱すると書く。
- 実装は MIT ライセンスの OSS（`duckdb-quack` リポジトリ）で、自前でもクラウドでも動かせる。MotherDuck は別のプロトコルを持つマネージドサービスで、Quack とは別物である。
- 図に描かない範囲：分散クエリ処理（FAQ は未対応と書く）、MotherDuck の Dual Execution（Quack は未対応）、DuckLake のカタログとしての利用（FAQ は実験的な対応と書く）。

## 2. サーバーの起動と接続

サーバー側で `quack_serve` を呼ぶ。URI の既定はポート 9494 の `quack:localhost`。

```sql
CALL quack_serve('quack:0.0.0.0:9494', token = 'my_token', allow_other_hostname = true);
```

`allow_other_hostname = true` がないと、localhost 以外の名前では起動を拒否する。戻り値に待ち受け URI と、既定の認証関数を使うときの `auth_token` が入る。停止は `quack_stop`、稼働中のサーバーは `quack_server_list()`、接続は `quack_active_connections()` で見る。CLI は `-serve` と `-connect` でも同じことができる。

クライアント側は、トークンを渡して `ATTACH` する。

```sql
ATTACH 'quack:server.example.com' AS qk (TOKEN 'my_token');
CONNECT qk;      -- Run subsequent SQL on the server
SELECT count(*) FROM events;
DISCONNECT;      -- Return to the local database
```

- `ATTACH` した後は `CREATE TABLE qk.t ...` や `INSERT INTO qk.t ...` がリモートで実行される。`BEGIN; ... COMMIT;` も転送される。
- `CONNECT` は Quack 固有の文ではなく、リモート実行に対応した接続先に使える。公式資料はセッション全体をサーバーへ向ける方法として勧める。
- `ATTACH` はリモートの表定義をすべてクライアントで解釈する。1 つでも解釈できない定義があると `ATTACH` 全体が失敗する。
- `quack_query(uri, sql, token = ...)` は `ATTACH` なしで 1 回だけ問い合わせる。
- トークンは `CREATE SECRET (TYPE quack, TOKEN '...', SCOPE 'quack:...')` に保存して、`ATTACH ... (TYPE quack)` で使える。明示した `TOKEN` が優先される。

## 3. 通信、認証・認可、TLS

- 通信は HTTP。要求と応答は MIME タイプ `application/duckdb`（DuckDB 内部のシリアライズ）で、通信は常にクライアントが始める。サーバーから押し出すことはない。ログでは `/quack` への POST として見える。
- ハンドシェイクの後、1 回の問い合わせは 1 往復で終わる。大きな結果は後続の FETCH 要求で取り、複数スレッドで並行して取れる。
- 認証は接続時（`CONNECTION_REQUEST`）に `quack_authentication_function`（既定 `quack_check_token`）を呼ぶ。既定はクライアントのトークンとサーバーのトークンの比較。サーバーのトークンは、`quack_serve` の `token`、既定の `quack` シークレット、ランダム生成の順で決まる。
- 認可は問い合わせごと（`PREPARE_REQUEST`）に `quack_authorization_function`（既定 `quack_nop_authorization`、すべて許可）を呼ぶ。どちらも `SET GLOBAL` で SQL マクロや拡張の関数に差し替えられる。マクロは単一の式で、INSERT などの更新はできない。
- ローカルの URI は平文の HTTP。それ以外は既定で HTTPS（証明書を指定しないときは自己署名）。公式資料は、インターネットへ直接公開せず、TLS を終端するリバースプロキシ（nginx、Caddy の手順がある）を前に置くことを勧める。
- 設定の例（既定値）：`quack_server_max_connections` 1024、`quack_server_keep_alive_timeout` 300 秒、`quack_default_heartbeat_timeout` 60 秒、`quack_target_batch_bytes` 32 MiB。

## 4. 複数の書き込み

Quack は、複数のプロセスからサーバー経由で同じ DuckDB ネイティブデータベースへ書き込める。通常はネイティブファイルを直接書くプロセスは 1 つに限られる。PostgreSQL をカタログに使う DuckLake は別のデータ形式・ストレージ構成であり、同じネイティブファイルに複数プロセスで書く仕組みではない。

- 同時実行の方式は、DuckDB の資料では MVCC と楽観的同時実行制御。追記は同じ表に対しても衝突しない。同じ行を 2 つのトランザクションが更新すると、後のほうが衝突エラーになり、再実行する。
- Quack の資料自体は MVCC や分離レベルを説明していない。クライアントの書き込みが、サーバー内の DuckDB の同時実行制御に従うことは、これらの資料の組み合わせからの読み取りである。接続ごとにサーバー側のトランザクションが別になるかは未確認。
- 性能の数値は自己申告。発表記事は、同一ゾーンの AWS m8g.2xlarge で 8 スレッド時に約 5,434 tx/s（小さな INSERT を 1 件ずつ）と書く。同じ表への同時挿入には DuckDB 側の上限があると記事自身が書く。FAQ は 8 CPU・32 GB で毎秒数千件の書き込みが目安という。
- データは DuckDB のネイティブ形式で、FAQ は数 TB までを見込む。それ以上は DuckLake を勧める。

## 5. 状態と資料間の食い違い

- 状態：FAQ は「ベータで、破壊的変更が起こり得る」と書き、2.0 でもプロトコルは安定していないとする。2.0.0 の発表記事は安定版と明記しない。この資料はベータとして扱う。
- 5 月の発表記事は DuckDB 2.0 とともに最初の本番リリースを目指すとしたが、これは当時の計画である。2.0 系の FAQ では引き続きベータで、互換性を壊す変更があり得るとされる。
- 発表記事は、ポート指定やその他の設定を詳しく書かない。ポートと設定は 2.0 系のリファレンスに従った。

## 6. 公式資料

- [Quack: DuckDB のリモートプロトコル（発表記事）](https://duckdb.org/2026/05/12/quack-remote-protocol.html)
- [Quack FAQ](https://duckdb.org/quack/faq.html)
- [Quack Remote Protocol（2.0 ドキュメント）](https://duckdb.org/docs/2.0/quack/overview.html)
- [Quack Security](https://duckdb.org/docs/2.0/quack/security.html)
- [Quack Reference](https://duckdb.org/docs/2.0/quack/reference.html)
- [DuckDB Concurrency](https://duckdb.org/docs/2.0/connect/concurrency.html)

## 7. 実装例：自前の Quack サーバーと複数の DuckDB クライアント

自前の Linux サーバー 1 台で DuckDB が `quack_serve` を実行し、リバースプロキシが TLS を終端して転送する。別の 2 台（分析担当、取り込みジョブ）が `ATTACH` して書き込む。構成は公式資料の手順を組み合わせた代表例であり、実在の導入事例や動作確認済みの構成ではない。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| 接続する DuckDB | 分析担当の DuckDB、取り込みジョブの DuckDB | `ATTACH ... (TOKEN ...)` と `CONNECT`。サーバーの外にある。 |
| TLS の終端と転送 | リバースプロキシ | 公式資料に nginx と Caddy の手順がある。製品は例であり、推奨の 1 つに絞る根拠は未確認。 |
| サーバーになる DuckDB、トランザクション | DuckDB サーバープロセス | `quack` 拡張の `quack_serve`。 |
| 認証トークン | サーバーのトークン | `quack_serve` の `token` または既定の `quack` シークレット。 |
| 認証・認可 | `quack_tokens` 表を引く SQL マクロ | `SET GLOBAL quack_authentication_function`。トークンごとの利用者管理の例。 |
| データベース | サーバー上の `.duckdb` ファイル | ネイティブ形式。 |

実装で加わる部品：自前の Linux サーバー（プロセスとファイルを管理する）。

公式資料

- [Quack Remote Protocol](https://duckdb.org/docs/2.0/quack/overview.html)
- [Quack Security](https://duckdb.org/docs/2.0/quack/security.html)
- [Quack Reference](https://duckdb.org/docs/2.0/quack/reference.html)
- [Securing Quack with a Reverse Proxy](https://duckdb.org/docs/2.0/quack/setup/reverse_proxy.html)
