# Databricks Unity Catalog：外部エンジンへの一時認証

## 1. 対象と前提

外部エンジンが Unity Catalog から一時認証情報を取得し、管理された表へアクセスする経路を追う。 公式資料を組み合わせた説明用のモデルで、実機の配置や導入事例ではない。

## 2. 構成と役割

- **外部エンジン**：外部の互換エンジンが認証してテーブルへのアクセスを要求する。
- **認証と権限判定**：プリンシパルの権限と外部アクセス設定を確認する。
- **テーブル解決**：対応する API を通じて対象の表情報を提供する。
- **短期認証情報**：要求されたテーブルや操作に応じた一時的なストレージ認証情報を発行する。
- **認証情報の更新**：長時間処理では対応クライアントが認証情報を更新する。
- **メタデータとデータ**：エンジンは取得した資格情報を使ってクラウドストレージ上のファイルにアクセスする。
- **書き込みの調整**：対応する管理 Delta テーブルの外部書き込みでは catalog commits による調整が必要。

## 3. 処理の流れ

1. 外部エンジンを認証し、権限を確認して一時資格情報を返す。
2. ストレージに直接アクセスし、対応クライアントは期限前に更新する。
3. Unity REST API 経由で管理 Delta テーブルを外部から作成・書き込みする場合、catalog commits が有効な表と対応する Delta クライアントが必要。

Unity Catalog はプリンシパルの権限と要求した操作を確認し、表またはパスに対する短期認証情報を発行する。クライアントとストレージへのネットワーク到達性、EXTERNAL USE SCHEMA などの必要な権限、対応するテーブルとクライアントを確認する。管理 Delta への外部書き込みの catalog commits は、ファイルに直接書けることだけでは置き換えられない。

## 4. 留意点

テーブル形式・操作・クライアントによって対応範囲が異なる。行フィルターや列マスクが適用される表は、ファイルに直接アクセスするための credential vending の対象外。対応する外部クライアントによる cross-engine ABAC の読み取りは別経路で、Databricks のサーバーレス計算基盤がポリシーを適用した結果を返す。これを直接のファイルアクセスや書き込みの許可とみなさない。Unity REST API で管理 Delta を外部から作成・書き込みする構成に限ると、Databricks の案内は Spark 4.0 または 4.1、Unity Catalog Spark コネクタ 0.5.0 以降、Delta Spark 4.3.0 以降を挙げる。Databricks 側では catalog commits 有効の管理テーブルを作成・読み書きするために Databricks Runtime 16.4 以降、既存表の有効化・無効化には 18.0 以降が必要。このバージョン条件を Iceberg REST の書き込みに転用しない。

## 5. 実装例

外部の互換 Iceberg エンジンが Unity Catalog に認証して一時資格情報を受け取り、顧客 AWS アカウントの S3 にある管理 Iceberg テーブルを読む概念例。表中の管理 Delta の commit 処理は、別形式の外部書き込み条件を示す補足であり、この Iceberg 読み取り経路の一部ではない。外部アクセス設定、必要権限とクライアント対応を事前に確認する。この組み合わせの実動作は未検証。

| 機能 | 担い手 |
| --- | --- |
| 外部エンジン | 外部 Spark / Iceberg エンジン |
| 認証と権限判定 | Unity Catalog |
| テーブル解決 | Unity / Iceberg REST API |
| 短期認証情報 | credential vending |
| 認証情報の更新 | 対応クライアントの更新処理 |
| メタデータとデータ | 顧客 S3 のテーブル |
| 書き込みの調整 | catalog commits（管理 Delta の外部書き込み時） |

## 公式資料

- [Unity Catalog credential vending](https://docs.databricks.com/aws/en/external-access/credential-vending)
- [Unity Catalog Open APIs](https://www.databricks.com/blog/expanded-interoperability-unity-catalog-open-apis)
- [Unity Catalog の管理ストレージ](https://docs.databricks.com/aws/en/connect/unity-catalog/cloud-storage/managed-storage)

- [Access Databricks tables from Delta clients](https://docs.databricks.com/aws/en/external-access/unity-rest)
- [Databricks cross-engine ABAC](https://docs.databricks.com/aws/en/external-access/cross-engine-abac)
- [Access Databricks tables from Apache Iceberg clients](https://docs.databricks.com/aws/en/external-access/iceberg)
