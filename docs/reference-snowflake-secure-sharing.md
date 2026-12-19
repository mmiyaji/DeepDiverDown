# Snowflake Secure Data Sharing の公開と失効

## 1. 共有シナリオ

卸先に注文集計を渡す例。モデルは直接共有できる配置のアカウントを対象とする。リージョンやクラウドをまたぐ場合は別途レプリケーションなどの前提を確認する。

## 2. 公開する内容

基表の全列を渡す必要はない。注文集計から配布対象アカウントに応じて行や列を制限する secure view を作成し、必要な権限を share に割り当てる。公開直前に受領側の見え方を確認する。

## 3. 受領側の読み取り

受領側は share から読み取り専用データベースを作り、自分の Warehouse でクエリする。同一リージョンの独立した Snowflake アカウント間の Direct Share では、基表を受領側に複製する必要はなく、通常、受領側がクエリの計算費用を負担する。Reader account は提供側が作成・管理し、その Warehouse のクレジットも提供側に課金される。

## 4. アクセスを終了する

提供側で受領者または対象オブジェクトへの共有アクセスを取り消す。共有の読み取り専用性や権限の失効は、受領者がアクセス中に別の場所へ出力した既存データを削除するものではない。取得済みデータの扱いは取り決めで管理する。

## 図で確認するシナリオ

- **限定ビューを共有して分析する** — 公開用ビューと権限を定義し、受領アカウントを指定する。 → 受領側から共有を参照するデータベースを作る。 → 受領側ウェアハウスが、許可されたデータを読む。
- **共有契約の終了** — 終了前に公開対象と利用状況を確認する。 → 対象の共有を取り消し、以後のクエリを制限する。

## 公式資料

- [Secure Data Sharing の概念](https://docs.snowflake.com/en/user-guide/data-sharing-intro)
- [共有用の secure object](https://docs.snowflake.com/en/user-guide/data-sharing-secure-views)

## 5. 実装例 Snowflake アカウント間の Direct Share

同一リージョンの 2 つの Snowflake アカウント間で、受注の公開用ビューを共有する例。

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| 提供側の管理者 | 提供者側データ管理ロール | 共有先アカウントを選択する。 |
| 提供側の注文集計 | 提供側 SALES.ORDERS_SUMMARY | 社内分析用の集計表。 |
| 共有用のアクセス制御ビュー | SALES.ORDERS_PUBLIC SECURE VIEW | 提供を許可した行・列だけを公開する。 |
| データ公開と受領者の定義・共有の取り消し | Snowflake SHARE と受領者割当 | 共有対象の権限と受領者を変更して以後の参照を制御する。 |
| 受領者の読み取り専用参照口 | 受領側 ORDERS_SHARED データベース | CREATE DATABASE FROM SHARE で作る読み取り専用の参照口。 |
| 受領側のクエリ実行資源 | 受領側の BI_WH | 受領側の計算資源で共有データをクエリする。 |

提供側で Share に受領アカウントを加え、受領側で参照権限を設定する。共有を失効させても、受領者が事前に別の対象へ出力した結果の回収はこの仕組みの対象外である。

この例では提供者が公開用ビューの参照権限を Share に直接付与する。受領側では、インポートしたデータベースの `IMPORTED PRIVILEGES` と `BI_WH` の使用権限を受領側 BI ロールに付与する。公開用ビューの参照に使うソースデータは提供者のアカウントに残り、BI クエリは受領者の Warehouse で動く。

- [インポートしたデータの利用](https://docs.snowflake.com/en/user-guide/data-share-consumers)

出典 [Secure Data Sharing の概念](https://docs.snowflake.com/en/user-guide/data-sharing-intro)、[共有用の secure object](https://docs.snowflake.com/en/user-guide/data-sharing-secure-views)、[Snowflake: Create and configure shares](https://docs.snowflake.com/en/user-guide/data-sharing-provider)

提供者と受領者のアカウントは別の領域である。提供者は Secure View、Share、権限と受領先を設定し、受領者は共有から読み取り専用 DB を作り、自分の Warehouse とロールで参照する。Snowflake は基盤を運用し、各利用者は内部計算・保存ノードを直接操作しない。共有の失効は将来のアクセスを制限し、既に利用者が保存したデータを消去するものではない。この構成は公式資料を組み合わせた例であり、実動作は未検証。[Snowflake architecture](https://docs.snowflake.com/en/user-guide/intro-key-concepts)
