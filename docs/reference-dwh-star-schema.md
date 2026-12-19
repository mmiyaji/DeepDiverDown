# DWH のスタースキーマとファクトの粒度

## 1. 粒度を宣言する

fact_order_line の1行は「1注文の1明細」。注文ヘッダ、明細、支払いでは粒度が異なる。売上例では各明細の純額を円で持つ。注文ヘッダの金額は明細に繰り返し持たせず、同じ定義の明細純額を足して注文の純売上を求める。値引き・税・返品の扱いは別途定義する。

## 2. ファクトとディメンション

ファクトは金額や数量と日付・顧客・商品のキーを持つ。ディメンションはラベルや分類を供給し、明細から対応する1行を引けるキーを持つ。注文明細に対する商品名の履歴が必要なら SCD の設計を確認する。

## 3. 集計の条件

同じ金額定義・通貨の明細は合計できる。注文数は明細数と違うので、注文IDを重複排除して数えるか、用途に合う別粒度のファクトを設ける。比率は集計後の分子・分母から再計算する。

## 4. 結合で崩れる例

一つの商品に複数の販促タグを直接結合すると、明細がタグ数だけ複製される。配賦のルールを決める、タグを集合として絞る、別の粒度で集計するといった対処を検討する。

## 図で確認するシナリオ

- **注文1件の売上と明細件数を集計** — 注文42に、1,200円と600円の明細を1行ずつ登録する。 → 日付・顧客・商品ディメンションの属性で、両方の明細を含む条件に絞る。 → 純売上は1,800円、明細数は2件、注文IDを重複排除した注文数は1件になる。
- **タグ結合の多重計上を見つける** — 販促タグが2つある商品を確認する。 → 1,200円の明細をタグ2行と結合した場合、その明細が二重計上される。 → 対象タグを持つ商品の集合として明細を絞り、元の粒度で集計する。

## 公式資料

- [Kimball Group の次元モデリング技法](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)
- [Fact Tables and Dimension Tables](https://www.kimballgroup.com/2003/01/fact-tables-and-dimension-tables/)
- [Power BI のスタースキーマ設計](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema)

## 5. 実装例 BigQuery の受注明細スタースキーマ

注文明細を日付でパーティション化し、同じ商品に付いた販促タグでファクトを絞り込む例。

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| 受注イベントとマスター入力 | landing の受注・マスター入力表 | `landing.order_events` に注文 ID と明細 ID を保持し、マスターは別の入力表に置く。 |
| 受注明細ファクト | sales.fact_order_line | 注文日でパーティション化し、注文 ID と明細 ID の組を一意にロードする。 |
| 日付ディメンション | sales.dim_date | カレンダー属性を日付キーで参照する。 |
| 顧客ディメンション | sales.dim_customer | 顧客の属性を顧客キーで参照する。 |
| 商品ディメンション | sales.dim_product | 商品とカテゴリの属性を商品キーで参照する。 |
| 商品と販促タグの関係 | sales.bridge_product_promo_tag | 商品と販促タグの対応を管理し、集計時には対象商品の集合を絞る。 |
| BI／集計結果 | sales.monthly_sales SQL ビュー | 通貨と期間をそろえて売上を集計する。 |

タグの複数一致で明細を増やさないよう、タグ条件を `EXISTS` などの存在判定に使う。売上は単位と通貨をそろえ、ロード時にキーの一意性を検証する。

この例では Cloud Storage バケットと BigQuery データセットを同じ Google Cloud プロジェクトとロケーションに置き、クエリジョブもそのデータセットのロケーションで実行する。受注・商品・顧客マスターの CSV を BigQuery のロードジョブで入力表に取り込む。ロード済みのバッチを GoogleSQL のクエリジョブで読み、`sales` のディメンション、販促タグのブリッジ、ファクトを更新する。更新は BigQuery Data Transfer Service のスケジュールされたクエリで起動し、ジョブ実行・入力の読み取り・出力の書き込み権限を持つ専用サービスアカウントで実行する。時刻指定だけではバッチ入力の準備完了を保証しないため、更新前にロード完了を確認する。

BigQuery の主キー・外部キー宣言は整合性を強制しないため、変換時に明細キーを検査し、重複やディメンションの参照漏れを確認する。分析者は BigQuery Studio で `sales.monthly_sales` を問い合わせ、運用者はジョブ履歴でロード・変換の完了を確認する。

- [Cloud Storage からの CSV ロード](https://docs.cloud.google.com/bigquery/docs/loading-data-cloud-storage-csv)
- [BigQuery のスケジュールされたクエリ](https://docs.cloud.google.com/bigquery/docs/scheduling-queries)
- [BigQuery の主キーと外部キー](https://docs.cloud.google.com/bigquery/docs/primary-foreign-keys)
- [BigQuery の JOBS ビュー](https://docs.cloud.google.com/bigquery/docs/information-schema-jobs)

出典 [Kimball Group の次元モデリング技法](https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/)、[Fact Tables and Dimension Tables](https://www.kimballgroup.com/2003/01/fact-tables-and-dimension-tables/)、[Power BI のスタースキーマ設計](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema)、[BigQuery パーティション表](https://docs.cloud.google.com/bigquery/docs/creating-partitioned-tables)、[BigQuery 論理ビュー](https://docs.cloud.google.com/bigquery/docs/views-intro)

Google は BigQuery と Cloud Storage のサービス基盤を運用し、利用者はデータ、SQL、スケジュール、サービスアカウントと IAM を設定する。SQL ジョブの内部計算ノードを直接操作するものではない。ファクト・ディメンション・ビューは BigQuery 内の論理データであり、個別サービスではない。公式資料を組み合わせた例で、ロード・更新・検査の SQL と結果は実動作未検証。[BigQuery overview](https://docs.cloud.google.com/bigquery/docs/introduction)
