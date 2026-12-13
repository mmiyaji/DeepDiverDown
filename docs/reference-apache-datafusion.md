# Apache DataFusion の基本アーキテクチャ

## 1. 題材と範囲

Apache DataFusion は Rust アプリケーションに組み込める SQL クエリエンジンである。メモリ内の列データと結果の受け渡しには Apache Arrow を使う。ローカルの Parquet や CSV は入力であり、Arrow は読み取り後に演算子が扱うメモリ上の形式である。ここでは単一プロセスでファイルを集計する構成を扱う。SQL サービスの認証、ストレージの管理、クラスタ間の実行はこの構成に含まない。

## 2. SQL から物理計画まで

アプリケーションは SessionContext にテーブルを登録し、SQL または DataFrame API で問い合わせる。論理計画はスキャン、フィルタ、集計など「何を求めるか」を表す。論理最適化では不要な列を取り除き、安全に移せる条件をスキャンの近くへ寄せる。物理計画は ExecutionPlan の木であり、演算子、並列化の単位となるパーティション、演算子間の分配を決める。EXPLAIN で計画を確認できる。

## 3. ファイルの読み取りと実行

TableProvider は表のスキーマやフィルタを押し込める範囲をエンジンに伝える。ファイル入力には ListingTable と、そのファイル形式に応じた実装を使う。物理演算子は入力から Apache Arrow の RecordBatch を受け取り、処理結果をバッチで返す。独立したパーティションは並列で処理できる。集計やソートでどこまで途中結果を返せるかは演算子と計画による。

Parquet 集計で確認する順序は、必要な列と条件を読み取り側に渡す、フィルタと集計を実行する、結果バッチをアプリケーションが受け取る、の順である。条件をすべて読み取り側で評価できるとは限らない。残った条件はエンジン側で評価する。

## 4. このエンジンを選ぶ場面

- Rust アプリ内で SQL を実行し、独自の表や関数を組み込みたい場合は DataFusion を検討する。アプリ内にファイルを持つ分析データベースが必要なら [DuckDB の比較](category-batch-sql.md) も確認する。
- インフラをまたぐ分散実行は、単体エンジンの前提にしない。Apache DataFusion Ballista は複数ノード向けの別の拡張である。
- [InfluxDB 3](reference-influxdb3.md) の SQL 実行では DataFusion が使われる。[Vortex](reference-vortex-architecture.md) は拡張クレートを介して DataFusion のファイル入力にできる。どちらも DataFusion 本体に同梱された機能とは区別する。

## 5. 実装例：Rust アプリでローカル Parquet を集計

利用者が運用する 1 台のホストで、Rust アプリが DataFusion をライブラリとして起動する。集計する列と条件を SQL で指定し、DataFusion がローカルの読み取り専用ファイルを参照する。アプリに結果の Arrow バッチを返すまでを図に含める。公式の API とファイル入力を組み合わせた構成例であり、この構成そのものの実行・計測はしていない。

| 機能 | 担い手 |
| --- | --- |
| 問い合わせと結果受け取り | Rust アプリケーションと SessionContext |
| 論理計画・最適化、物理計画 | プランナー、オプティマイザー、ExecutionPlan |
| テーブル登録と読み取り | ListingTable と Parquet の読み取り実装 |
| 保持 | 利用者が管理するローカルの Parquet ファイル |
| 演算と返却 | 物理演算子が処理し、Arrow RecordBatch をアプリケーションに返す |

## 公式資料

- [Apache DataFusion：Introduction](https://datafusion.apache.org/user-guide/introduction.html)
- [Apache DataFusion：Custom Table Provider](https://datafusion.apache.org/library-user-guide/custom-table-providers.html)
- [Apache DataFusion：Reading Explain Plans](https://datafusion.apache.org/user-guide/explain-usage.html)
- [Apache DataFusion：Example Usage](https://datafusion.apache.org/user-guide/example-usage.html)
- [Apache DataFusion Ballista：Architecture](https://datafusion.apache.org/ballista/contributors-guide/architecture.html)
- [InfluxDB 3 Core：Perform a basic SQL query](https://docs.influxdata.com/influxdb3/core/query-data/sql/basic-query/)
- [Vortex：DataFusion integration](https://docs.vortex.dev/developer-guide/integrations/datafusion)
