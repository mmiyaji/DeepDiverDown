# ワイドテーブルの粒度と BigQuery のネスト

## 1. モデルの範囲

注文 O-101 のヘッダーは総額 1,200 円を持ち、注文明細は 700 円と 500 円の2件とする。ワイドテーブルの例は同じ分析用データを平坦化した表と、BigQuery のネスト・反復フィールドを使った表の2種類で表す。

出典 [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested)

## 2. 1行の意味と複製される項目

平坦なワイドテーブルは 注文 ID と明細 ID の組 を粒度とし、顧客地域や注文総額を各明細行に持つ。ネスト表では注文 ID を粒度とし、`ARRAY<STRUCT>` に注文明細を格納する。注文と明細を一緒に読んだり、明細数を数えたりする場合は、ネスト表で結合や再集計の一部を減らせる。用途やデータの大きさによって適した構造は変わる。

出典 [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested)、[BigQuery: Work with arrays](https://docs.cloud.google.com/bigquery/docs/arrays)

## 3. ファンアウトと二重計上

2明細ある注文の総額列を明細行で合計すると 2,400 円になる。注文 ID ごとに1行にそろえてから、注文単位の総額を集計する。同額の別注文があり得るため、金額に対する `SUM(DISTINCT ...)` では注文単位の重複を取り除けない。ネスト表でも `UNNEST` で明細を2行に展開した後は、親の総額が各行に現れる。注文総額は展開前、明細金額は明細粒度で集計する。

出典 [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested)、[BigQuery: Work with arrays](https://docs.cloud.google.com/bigquery/docs/arrays)

## 4. 後着変更と更新の単位

明細2の後着訂正で明細金額が 450 円、総額が 1,150 円になる例を扱う。平坦な表では明細キーで明細を特定し、複製した総額はその注文に属する全行を更新する。ネスト表では注文 ID で当該行を特定し、最新の明細に基づき配列を再生成する。更新に `MERGE` を使う場合、対象行を更新するソースは粒度にあうように重複を除き、変更時刻やソース順序を使って新旧を判定する。

出典 [BigQuery: Data manipulation language](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/dml-syntax)

## 5. 実装例 BigQuery での注文行と明細行

合成の注文データを二つの分析テーブルに生成し、明細の後着訂正を同じ取込単位から反映する例。

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| 注文ヘッダー・注文明細 | landing.orders と landing.order_items | ヘッダーと明細を粒度ごとに別テーブルに置く。 |
| 注文テーブルの生成 | BigQuery の注文単位の再生成 SQL | 対象注文の最新ヘッダーと明細から、両配置の行を組み立てる。 |
| 明細粒度のワイドテーブル | reporting.order_lines_wide | 1 明細 1 行で総額を複製し、注文情報で明細を絞れるようにする。 |
| 注文粒度のネストテーブル | reporting.orders_nested | ARRAY<STRUCT> に注文明細をまとめ、注文 ID ごとに 1 行とする。 |
| 注文・明細の集計 | 注文用と明細用の BigQuery SQL ビュー | 注文用は注文行を読み、明細用は UNNEST で明細に展開する。 |

平坦表の定型分析とネスト表の注文分析を別々のクエリから確認する。`MERGE` や対象範囲の置き換えには、更新粒度ごとに一意なソースを作る。

Cloud Storage のヘッダー・明細・訂正 CSV を、同じロケーションの BigQuery ロードジョブで別々の入力表へ取り込む。配列は CSV から読み込まず、BigQuery の GoogleSQL ジョブで対象注文の全明細をまとめ、`ARRAY<STRUCT>` を生成する。スケジュールされたクエリは専用サービスアカウントを使い、ロードが完了したバッチを処理する。

二つの既存公開テーブルの更新を原子的に公開する場合は、両方を変更する DML を同じ複数ステートメント トランザクションにまとめる。永続テーブルを作成・置換する DDL は対象外で、別々に発行した分析クエリが同じ世代を見ることまでは保証しない。分析者は BigQuery Studio から注文用・明細用のビューを問い、運用者はジョブ履歴と処理済みバッチを照合する。

- [Cloud Storage からの CSV ロード](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery のスケジュールされたクエリ](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)
- [BigQuery の複数ステートメント トランザクション](https://docs.cloud.google.com/bigquery/docs/transactions)
- [BigQuery の JOBS ビュー](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

出典 [BigQuery: Use nested and repeated fields](https://docs.cloud.google.com/bigquery/docs/best-practices-performance-nested)、[BigQuery: Work with arrays](https://docs.cloud.google.com/bigquery/docs/arrays)、[BigQuery: Data manipulation language](https://docs.cloud.google.com/bigquery/docs/reference/standard-sql/dml-syntax)、[BigQuery 論理ビュー](https://docs.cloud.google.com/bigquery/docs/views-intro)

この構成は公式機能を組み合わせた例で、実環境での SQL、ジョブの順序制御、権限、重複排除、障害復旧は未検証。Google が BigQuery と Cloud Storage のサービス基盤を運用し、利用者はデータ、SQL、スケジュール、サービスアカウントと IAM 権限を設定する。内部の実行サーバーは利用者が直接操作する対象として描いていない。ジョブ間の完了順序はスケジュールだけで保証されないため、前段の成功確認や再実行方針を別途設計する。バケットとデータセットのロケーションの互換性を確認する。
