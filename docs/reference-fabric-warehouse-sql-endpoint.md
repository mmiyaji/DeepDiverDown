# Microsoft Fabric：Warehouse と SQL 分析エンドポイント

2026 年 11 月時点の公式資料に基づく。

## 1. 二つの SQL 項目

Fabric には T-SQL で使う項目が二つある。Warehouse は読み書きでき、SQL 分析エンドポイントは Delta テーブルを読むだけである。どちらも同じ SQL エンジンで動き、Lakehouse、Warehouse、ミラーリングデータベース、SQL データベースを作ると SQL 分析エンドポイントが自動で付く。

[Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing)、[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 2. 接続

クライアントは TDS で接続し、T-SQL を送る。接続は Warehouse か SQL 分析エンドポイントに渡される。

[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 3. Warehouse

Warehouse は DDL・DML とマルチテーブルの ACID トランザクションを持ち、ビュー、関数、ストアドプロシージャを使える。取り込みは COPY INTO、パイプライン、データフロー、CTAS、INSERT..SELECT で行う。データは Delta Parquet で OneLake に保存される。ストレージと計算は分離され、複数データベースをまたぐクエリを使える。

[Fabric Data Warehouse](https://learn.microsoft.com/en-us/fabric/data-warehouse/data-warehousing)

## 4. SQL 分析エンドポイントとメタデータ同期

SQL 分析エンドポイントは Lakehouse の Tables にある対応する Delta テーブルを検出し、T-SQL から参照できるようにする。エンドポイントからテーブルデータは変更できない。Spark が Delta を更新すると、SQL 側の定義をバックグラウンドで同期する。手動更新も可能。Tables の外のデータは直接公開されず、外部 Delta テーブルは Tables にショートカットを置いて見せられる。Warehouse と SQL 分析エンドポイントは合わせてワークスペースあたり最大 150 項目。Microsoft は通常時の同期遅延を 1 分未満の目安として示すが、実際は数秒から数分に変動し、固定の保証ではない。

[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)

## 5. 権限と容量

SQL 分析エンドポイントの委任 ID モードでは、OneLake データへのアクセスをエンドポイント内の SQL 権限で制御する。ユーザー ID モードではサインイン中の利用者に対する OneLake のロールとポリシーがデータアクセスに適用され、ビューなどの非データオブジェクトには SQL 権限も使える。エンドポイント内だけの SQL 権限は Spark に引き継がれない。他のアクセス経路では OneLake セキュリティやワークスペース権限などを確認する。計算は容量の CU を消費する。

[SQL analytics endpoint](https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-sql-analytics-endpoint)、[Fabric licenses and capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses)

## 6. 実装例 Warehouse と Lakehouse を T-SQL で使う

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| クライアント | SSMS・アプリ | TDS 接続 |
| 接続の振り分け | Fabric の SQL エンドポイント | Warehouse か SQL 分析エンドポイントへ |
| 更新できる SQL | Fabric Warehouse | T-SQL のスキーマとデータ |
| 読み取り専用の SQL | Lakehouse の SQL 分析エンドポイント | ビュー、権限 |
| SQL エンジン | Fabric の SQL エンジン | 共通 |
| Delta の保存 | OneLake | Delta Parquet |
| 計算の単位 | Fabric 容量 | CU |

公式資料を組み合わせた代表構成であり、動作検証済みの導入事例ではない。利用者はワークスペースと容量、SQL のスキーマ、ビュー、権限、データを管理する。SQL エンジンやメタデータ同期の内部は Microsoft が運用し、直接操作できない。
