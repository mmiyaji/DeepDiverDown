# Microsoft Fabric：OneLake とショートカット

2026 年 11 月時点の公式資料に基づく。

## 1. ショートカットとは

ショートカットは OneLake 上のオブジェクトで、他の保存先をフォルダのように見せる。ショートカット自体を削除する操作にはショートカット側の書き込み権限が必要だが、ターゲットの削除権限は不要で、元データは残る。内部のファイルやフォルダを削除する操作は別で、ショートカット側とターゲット側の両方で必要な権限があれば元データを削除する。ターゲットの移動・改名・削除ではショートカットが壊れうる。

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 2. Tables と Files での置き方

Lakehouse の Tables では、直下の最上位にだけ置ける。ターゲットが Delta などの対応形式なら、Lakehouse がテーブルとして認識し、スキーマを自動で同期する。Files では任意の階層に置け、形式を問わず、テーブル検出は行われない。作成は Fabric のポータルと REST API で行う。

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 3. 内部ショートカットと読み手

内部ショートカットは OneLake 内の別の保存先を指す。同一テナントでは通常、呼び出し元の ID を渡すが、ショートカット作成時に設定した接続 ID での委任も選べる。クロステナントの内部ショートカットはパブリック プレビューで、委任認証が必要。これとは別に、Direct Lake on SQL や委任 ID モードの T-SQL での読み取りでは、ターゲットに呼び出し元ではなく呼び出し側項目の所有者の ID が渡り、呼び出し元に見える内容は適用される OneLake セキュリティ ロールで制御される。この読み取り経路は書き込み・削除権限の付与を意味しない。エンジンで利用できるデータ形式は異なり、Fabric 外からは対応する OneLake API を使える。

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)、[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 4. 外部ショートカットと接続

外部の種類には S3、S3 互換、ADLS Gen2、Azure Blob Storage、Dataverse、Google Cloud Storage、OneDrive・SharePoint があり、対応するオンプレミスのターゲットにはデータゲートウェイを使用する。外部ショートカットは接続による委任で、接続の指定にはその接続への権限が必要。Iceberg は適合するストレージ上の表を仮想 Delta メタデータで読ませる経路で、任意のストレージに使える独立した REST ターゲットとは限らない。提供状況と対応版は種類ごとの公式資料を確認する。

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 5. キャッシュと制限

キャッシュは S3、S3 互換、GCS と対応するゲートウェイ経由のショートカットが対象で、クラウド間のエグレス費用を減らせる。保持期間は 1〜28 日で、1 GB を超えるファイルは対象外。アクセスで保持期間がリセットされ、参照元により新しい版があれば参照元から読み直してキャッシュを更新する。主な制限は、1 項目あたり 100,000 ショートカット、外部ショートカットが参照するユニーク接続は 1 項目あたり 100、一つのパスに 10 ショートカット、直接の連鎖は 5 まで。ショートカット経由の書き込みや削除は、ショートカット側とターゲット側の双方に操作に必要な権限がある場合に限る。

[OneLake shortcuts](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcuts)

## 6. 実装例 ADLS と S3 を参照する Lakehouse

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| 読み手 | Spark ノートブック、SQL 分析エンドポイント | Spark はファイルと表、SQL エンドポイントは登録済みの表を読む |
| Lakehouse | Fabric Lakehouse | Tables と Files |
| Tables のショートカット | ADLS Gen2 の Delta を指す | テーブルとして認識 |
| Files のショートカット | S3 のバケットを指す | ファイルとして読む |
| 接続 | Fabric の接続 | ADLS・S3 の資格情報 |
| キャッシュ | ワークスペースの設定 | 保持期間 1〜28 日 |
| 外部ストレージ | Azure の ADLS Gen2、AWS の S3 | 利用者のアカウントに属する |

公式資料を組み合わせた代表構成であり、動作検証済みの導入事例ではない。Fabric ワークスペースは Fabric の枠、ADLS は Azure の枠、S3 は AWS の枠に置く。S3 のバケットは Fabric の一部ではなく、利用者の AWS アカウントのサービスである。

- [OneLake shortcut security](https://learn.microsoft.com/en-us/fabric/onelake/onelake-shortcut-security)
- [OneLake shortcut creation REST API](https://learn.microsoft.com/en-us/rest/api/fabric/core/onelake-shortcuts/create-shortcut)
- [Use Iceberg tables with OneLake](https://learn.microsoft.com/en-us/fabric/onelake/onelake-iceberg-tables)
