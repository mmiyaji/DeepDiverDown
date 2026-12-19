# Amazon Redshift：Spectrum と Iceberg レイクハウス

## 1. 範囲
Redshift から S3 のデータレイクを読む経路（外部スキーマ、Glue Data Catalog、Spectrum）、Iceberg 表の扱い、zero-ETL による運用 DB の取り込みを扱う。2026 年 11 月時点の公式資料に基づく。

## 2. Spectrum と外部スキーマ
Redshift Spectrum は、データを Redshift の表にロードせずに S3 上のファイルを問い合わせる。処理の多くは Spectrum 層で行われ、データは S3 に残る。複数のクラスターが同じデータを複製せずに同時に問い合わせられる。外部スキーマは Data Catalog のデータベースと IAM ロールを指定して作り、Lake Formation の権限と組み合わせられる。

出典 [Amazon Redshift Spectrum](https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html)

## 3. Iceberg 表
Glue Data Catalog に登録した Iceberg v1・v2 表を読み取れる。RA3 は Spectrum を使い、本ページの RA3 構成は読み取りのみ。v3 は対応パッチの RG または Redshift Serverless（4 RPU ワークグループを除く）に限られる。RG と Serverless は自身のコンピュートを使い、追加の Spectrum 料金はない。Athena や EMR など ACID 対応のエンジンが更新する表を Redshift が同時に読める。Redshift は Iceberg メタデータの統計でファイル読み取りを絞り、新しいパーティションを自動検出する。性能のため Glue の列統計の生成が推奨される。ローカル表への取り込みは INSERT INTO または CREATE TABLE AS を使い、COPY は使えない。Lake Formation のきめ細かい制御を利用できる。Iceberg 表上のマテリアライズドビューは v3 では作成できず、v3 の複合型（struct、list、map、variant）も読み書きできない。AWS は対応する RG と Serverless 向けの書き込みを案内しており、2026 年 11 月 16 日には複数文トランザクション、書き込み競合解決、時刻指定読み取り（AS OF TIMESTAMP）の商用リージョンでの提供を告知した。操作別の形式と権限の制約があり、RA3 には適用しない。SageMaker Lakehouse 経由の接続は本資料では未確認。

補足 [Iceberg v3 features](https://docs.aws.amazon.com/redshift/latest/dg/iceberg-v3-features.html)、[AWS guidance on Iceberg v3 support](https://docs.aws.amazon.com/prescriptive-guidance/latest/apache-iceberg-on-aws/table-spec-v3.html)、[November 2026 AWS announcement](https://aws.amazon.com/about-aws/whats-new/2026/11/redshift-time-travel-multi-statement/)

出典 [Using Apache Iceberg tables with Amazon Redshift](https://docs.aws.amazon.com/redshift/latest/dg/querying-iceberg.html)

## 4. zero-ETL
zero-ETL 統合は、ソースから Redshift のクラスターまたは Serverless ワークグループへ、初回ロードの後に変更を複製し、データは統合から作る Redshift の宛先データベースに格納される。資料が現在のサポートとして挙げるソースは、Aurora MySQL・PostgreSQL、DynamoDB、RDS for MySQL・Oracle・PostgreSQL、Oracle Database@AWS、Salesforce・SAP・ServiceNow などのアプリケーション、自己管理の MySQL・PostgreSQL・SQL Server・Oracle。ソースごとの Preview・GA の区別は、取得した資料に書かれておらず未確認。

出典 [Zero-ETL integrations](https://docs.aws.amazon.com/redshift/latest/mgmt/zero-etl-using.html)

## 5. 実装例 RA3 クラスターから Iceberg 表を参照し、Aurora を zero-ETL で取り込む

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| コンピュート | RA3 クラスター | ローカル表と外部表の結合 |
| 外部スキーマ | CREATE EXTERNAL SCHEMA | Data Catalog のデータベースと IAM ロール |
| カタログ・権限 | Glue Data Catalog、Lake Formation | 表の定義と権限 |
| データレイクのスキャン | Redshift Spectrum | RA3 の場合 |
| Iceberg v1・v2 表 | S3 のメタデータとデータファイル | Athena が更新し、RA3 は読み取りのみ |
| 運用 DB の取り込み | Aurora と zero-ETL 統合 | 宛先データベース |

公式資料を組み合わせた代表構成であり、実在の導入事例や動作検証済みの構成ではない。性能と料金は未検証。

出典 [Amazon Redshift Spectrum](https://docs.aws.amazon.com/redshift/latest/dg/c-using-spectrum.html)、[Using Apache Iceberg tables with Amazon Redshift](https://docs.aws.amazon.com/redshift/latest/dg/querying-iceberg.html)、[Zero-ETL integrations](https://docs.aws.amazon.com/redshift/latest/mgmt/zero-etl-using.html)
