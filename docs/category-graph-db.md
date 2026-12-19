# グラフデータベースの違い

OSS・自前運用型

| 観点 | Neo4j | Apache AGE | Memgraph | NebulaGraph | JanusGraph |
| --- | --- | --- | --- | --- | --- |
| 特徴 | **ネイティブ保存** のプロパティグラフ。クラスタは Enterprise | **PostgreSQL の拡張**。SQL の中で openCypher を呼ぶ | **インメモリ** を中心とするグラフ DB。Bolt で接続できるが、Neo4j の全クエリとの互換を意味しない | **graphd・metad・storaged** の 3 サービスに分けた分散グラフ DB | **保存と索引を差し替える** Gremlin のグラフ DB |
| データモデル | プロパティグラフ（ラベル・プロパティつきのノードと **リレーションシップ**） | プロパティグラフ。頂点・辺は **agtype** で扱う | **ラベル付きプロパティグラフ**（ノードは複数ラベル、リレーションシップは 1 タイプ）。**事前のスキーマ定義は不要** | **スペース** ごとにタグ・エッジタイプ・プロパティ。**スキーマ必須** | TinkerPop のプロパティグラフ。**スキーマは自動作成も止められる** |
| クエリ言語 | **Cypher**。Cypher 25 の利用可否や既定値は Neo4j の版と設定による | **openCypher** を SQL の FROM 句の `cypher()` で呼び、結果列を定義する。スカラー式としては呼べない | **Cypher**（Bolt で接続。公式 Java 例は Neo4j Java ドライバー v5 以降） | **nGQL**。openCypher とは **一部だけ互換** | **Gremlin**（JanusGraph Server） |
| データの置き場所 | 自前のファイル。**block 形式** は Enterprise 5.22 以降と Community 2026.11.0 以降の新規 DB の既定（未指定時）。旧 Community の既定は aligned | PostgreSQL の **ラベルごとのテーブル**。登録は `ag_catalog` | 通常は **RAM**。トランザクショナルモードは設定に応じて **スナップショットと WAL** を使う | **各 storaged の RocksDB**。3.8.0 は 8 バイトの頂点 ID を数値として読み、その他はハッシュ化してから剰余で割り当てる | **保存バックエンド**（Cassandra・HBase など）。全文・範囲・地理は **索引バックエンド** |
| スケールと冗長化 | **primary と secondary** のクラスタ。Raft の書き込みにはデータベースの投票 primary の過半数が必要。3 投票レプリカなら残り 2 台が健全なときに 1 台の障害に耐える | PostgreSQL 側のレプリケーションは未確認 | **MAIN と REPLICA**。自動フェイルオーバーは **Enterprise の HA** | パーティションごとの **Raft**。レプリカ数は 3 を推奨 | **バックエンド任せ**。JanusGraph 側の台数構成は未確認 |
| 得意な用途 | 関係をたどる問い合わせを 1 つのデータベースで | **既存の PostgreSQL** にグラフを足す | **Kafka などのストリーム** を取り込んでグラフで見る | **データを分割** して、大きなグラフを複数台で持つ | **Cassandra や HBase の既存基盤** の上でグラフを持つ |
| 注意点 | Community は **クラスタ対象外**。新規 DB の既定形式変更だけで既存ストアは移行されない | **README の対応範囲**（11〜18）とマニュアル（11〜15）、正式成果物は区別する。対象 PostgreSQL メジャー版用のリリースを確認する（例：公式ダウンロードは PG18 用の安定版を 1.7.0 と掲載し、GitHub の 1.8.0 は PG18/v1.8.0-rc0 タグ） | 分析モードは **ロールバックなし**、通常の WAL・定期スナップショットなし。実験的なオンディスクモードは RocksDB を使い、レプリケーション・HA 非対応 | **トランザクション非対応**。作成後に変えられない `partition_num`・`replica_factor`・`vid_type` がある | 保存と索引のバックエンドを **別に運用** する。組み合わせの検証は未確認 |

マネージド型

| 観点 | Amazon Neptune |
| --- | --- |
| 特徴 | AWS の **フルマネージド** のグラフ DB。プロパティグラフと RDF の両方を扱う |
| データモデル | プロパティグラフと **RDF**（subject・predicate・object・graph のクアッド）。言語の対応はデータモデルごとに異なる |
| クエリ言語 | プロパティグラフは **openCypher・Gremlin**、RDF は **SPARQL** |
| データの置き場所 | **クラスターボリューム**。3 AZ に 6 コピー、最大 128 TiB（AWS 中国リージョンと GovCloud は 64 TiB）。連続バックアップは S3 |
| スケールと冗長化 | **ライター 1 台** とリーダー最大 15 台。利用可能なリーダーがあれば自動昇格し、いなければライターの再作成まで停止する |
| 得意な用途 | AWS 上で **運用を任せて** グラフを持つ。メモリ上の分析は **Neptune Analytics**（別サービス） |
| 注意点 | リーダーエンドポイントの振り分けは **新規接続ごとの DNS** であり、クエリ単位ではない。リーダーがいなければライターに接続する |

製品の版と提供段階は 2026 年 11 月時点の公式資料に基づきます。確認できなかった点は「未確認」と書いています。

## 選び方

- Cypher で関係をたどり、本番はクラスタで冗長化する → **Neo4j**（Enterprise）
- 既存の PostgreSQL のテーブルと同じ SQL の中でグラフも引く → **Apache AGE**
- Kafka のストリームを取り込み、メモリ上のグラフに Cypher を投げる → **Memgraph**
- スペースを分け、パーティションごとの Raft で大きなグラフを複数台に置く → **NebulaGraph**
- Cassandra や HBase を保存先にし、Gremlin で問い合わせる → **JanusGraph**
- RDF と SPARQL を使う、または運用を AWS に任せる → **Amazon Neptune**

## 公式資料

- [Neo4j Operations Manual](https://neo4j.com/docs/operations-manual/current/introduction/)
- [Apache AGE Manual](https://age.apache.org/age-manual/master/intro/overview.html)
- [Apache AGE (GitHub)](https://github.com/apache/age)
- [Memgraph overview](https://memgraph.com/docs/memgraph/overview)
- [NebulaGraph Architecture overview](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/1.architecture-overview/)
- [JanusGraph Documentation](https://docs.janusgraph.org/)
- [Amazon Neptune User Guide](https://docs.aws.amazon.com/neptune/latest/userguide/intro.html)
- [Neo4j store formats](https://neo4j.com/docs/operations-manual/current/database-internals/store-formats/)
- [Apache AGE releases](https://github.com/apache/age/releases)
- [Apache AGE Cypher query format](https://age.apache.org/age-manual/master/intro/cypher.html)
- [Memgraph Java driver](https://memgraph.com/docs/database/client-libraries/java)
- [Memgraph storage modes](https://memgraph.com/docs/database/fundamentals/storage-memory-usage)
- [NebulaGraph 3.8.0 Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)
- [Neptune Database endpoints](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-endpoints.html)
- [Apache AGE official stable downloads](https://age.apache.org/download/)
