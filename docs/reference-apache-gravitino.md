# Apache Gravitino のフェデレーションメタデータカタログ

旧版の調査は 2026 年 11 月の GitHub main（2.0.0-SNAPSHOT）を参照した。ここでの Iceberg REST の機能と配置は公開版 2.0.0 の公式資料で確認し、この図の構成自体は実行していない。

## 1. 題材と範囲

Gravitino は異なるソース・種類・リージョンにあるデータを移さず、外部カタログをメタデータの入口としてまとめる。外部データの保存先と、Gravitino が管理するカタログ定義や権限などの内部状態の保存先は別である。

[Apache Gravitino ドキュメント](https://raw.githubusercontent.com/apache/gravitino/main/docs/index.md)

## 2. メタレイクとサーバー API

メタレイクはメタデータ管理の最上位の単位で、カタログを含む。管理者とコネクタは Gravitino サーバーの API を通じて操作する。メタレイクの内部構造の詳細は今回確認していない（未確認）。

## 3. 束ねるカタログ

| 種類 | 対象 |
| --- | --- |
| リレーショナル | Hive、Iceberg、MySQL、PostgreSQL、Paimon、Hudi、Doris、Hologres、StarRocks、Lakehouse generic（OceanBase と ClickHouse は標準配布物に含まれず catalogs-contrib） |
| メッセージング | Kafka |
| ファイルセット | ストレージ上のファイル群 |
| モデル | モデルカタログ（図では省略） |

## 4. アクセス制御

ユーザー・グループ・ロール・権限・セキュアブルオブジェクト・オーナーで構成する。権限はロール経由でのみ付与し、既定は拒否で、DENY は ALLOW に優先する。`gravitino.authorization.enable`（既定 false）で有効にし、`serviceAdmins` の管理者がメタレイクを作る。既定の判定は JcasbinAuthorizer で、Apache Ranger などへ判定を委ねる構成もある。認証は simple（評価用）、basic、OAuth、Kerberos。制約：列単位の制御はなく、ノード間の変更反映に最大でポーリング間隔（既定 3 秒）かかる。

[アクセス制御](https://raw.githubusercontent.com/apache/gravitino/main/docs/security/access-control.md)

## 5. エンジンからの接続

Trino、Spark、Flink、Daft のコネクタは、採用版で対応カタログと機能を確認する。公開版 2.0.0 の Iceberg REST カタログサービスは単独または Gravitino サーバーに組み込む形で動かせる。既定はメモリのバックエンドで、本番では Hive、JDBC、REST などを明示する。Gravitino による REST 側のアクセス制御は組み込み形態で使用する。外部 REST への委譲先と認可の責任を確認する。ストレージ認証情報の払い出しは対応プロバイダー、バックエンドと構成に依存する。

## 6. シナリオの見方

「複数カタログを 1 つのメタレイクから使う」はコネクタ経路、「Iceberg REST で接続する」は REST 経路を追う。例のデータは説明用。

## 7. 実装例：自前環境

社内のサーバーに Gravitino（Java 17 が必要）を置き、既存の Hive Metastore・RDB・Kafka・HDFS を束ねる。

| 機能 | 担い手 |
| --- | --- |
| 管理者 | 運用者（REST API または CLI） |
| クエリエンジン | Trino / Spark / Flink |
| サーバー API・メタレイク・アクセス制御・各カタログ | Gravitino サーバー |
| Iceberg REST | Iceberg REST サービス（単独または組み込み） |
| 外部のメタデータとデータ | Hive Metastore・RDB、Kafka、HDFS など |

公式資料を組み合わせた説明用の構成で、動作検証はしていない。メタデータ自体の保存先、リネージ、高可用性構成は未確認。
