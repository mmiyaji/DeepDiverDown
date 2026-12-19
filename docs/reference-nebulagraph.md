# NebulaGraph の基本アーキテクチャ

## 1. 概要

NebulaGraph は分散グラフ DB である。Graph Service（nebula-graphd）、Meta Service（nebula-metad）、Storage Service（nebula-storaged）の 3 つが別プロセスで動き、問い合わせ処理とストレージを分けて拡張できる。2026 年 11 月時点の公式資料（3.8.0）に基づく。

[Architecture overview](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/1.architecture-overview/)

## 2. Graph Service（graphd）

問い合わせは Parser（Flex・Bison で AST を作る）、Validator（スキーマとの照合）、Planner（実行計画を作り、`enable_optimizer` が true ならルールで最適化）、Executor の順に処理する。3.8.0 の公式構成例では graphd のクライアントポートは 9669。グラフの永続データを保持する Storage Service とは別で、接続やセッションは graphd が扱う。

[Graph Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/3.graph-service/)

## 3. Meta Service（metad）

スキーマ（タグ、エッジタイプ、プロパティ）、ユーザーと権限、全スペースのメタデータ、ストレージのパーティションの位置、TTL の定義、ジョブの記録を管理する。metad 同士は Raft クラスターを組み、リーダーだけがクライアントや他コンポーネントに応答する。本番は別マシンに 3 台を推奨する。既定のポートは RPC 9559、Raft 9560、HTTP 19559。

[Meta Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/2.meta-service/)、[Meta 設定](https://docs.nebula-graph.io/3.8.0/5.configurations-and-logs/1.configurations/2.meta-config/)

## 4. スペースとパーティション

スペースは互いに分離されたデータの単位で、`CREATE SPACE` で `partition_num`（既定 100）、`replica_factor`（既定 1、本番は 3 を推奨、奇数のみ）、`vid_type`（`FIXED_STRING(N)` または `INT64`）を指定する。3 項目とも作成後に変更できない。3.8.0 の説明では頂点 ID が 8 バイトなら数値として読み、それ以外はハッシュ化してからパーティション数で剰余を取る。頂点自身に関連する out-key、in-key、タグデータは同じパーティションに入る。エッジは両端に対応する 2 つの論理キーを持つが、全体のストレージ使用量が厳密に 2 倍になるわけではない。

[CREATE SPACE](https://docs.nebula-graph.io/3.8.0/3.ngql-guide/9.space-statements/1.create-space/)、[Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)

## 5. Raft とレプリカ

パーティションごとに Raft グループを持つ（Multi Group Raft）。リーダーの書き込みをそのグループの投票レプリカの過半数が複製するとコミットできる。3 レプリカならそのグループは 1 台の停止に耐えられる。この合意はパーティション単位で、複数の nGQL 文を一括コミットする仕組みではない。グループは通信層とスレッドプールを共有する。ディスク I/O が遅いとハートビートを妨げ、再選出が起きることがある。Learner はこの例では未検証。

[Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)

## 6. Storage Service（storaged）と RocksDB

独自の KVStore で、ローカルのストレージエンジンに RocksDB を使う。階層は、グラフ操作を KV 操作に変換するストレージインターフェース、Multi Group Raft の合意層、RocksDB の get・put・scan の 3 つ。Community Edition では `data_path` に書いたパスごとに RocksDB のインスタンスができる。既定のポートは RPC 9779、Admin 9778、Raft 9780、HTTP 19779。`meta_server_addrs`（既定 127.0.0.1:9559）で metad を指定する。

[Storage Service](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)、[Storage 設定](https://docs.nebula-graph.io/3.8.0/5.configurations-and-logs/1.configurations/4.storage-config/)

## 7. nGQL と openCypher

クエリ言語は nGQL。SQL に近い宣言型で、走査、パターンマッチ、集計、更新、アクセス制御、インデックスを扱う。openCypher 9 とは完全互換ではなく、DQL の一部（`MATCH`、`OPTIONAL MATCH`、`WITH` など）に互換を持たせる設計である。DDL、DML、DCL、Bolt プロトコル、APOC・GDS の互換は予定にない。スキーマは必須で、等価演算子は `==`、トランザクションは非対応と記載されている。

[nGQL overview](https://docs.nebula-graph.io/3.8.0/3.ngql-guide/1.nGQL-overview/1.overview/)

## 8. 実装例：自前のサーバーで動かす 3 サービス構成

| 機能 | 具体的な担い手 |
| --- | --- |
| クライアント | nGQL を送るアプリ |
| 問い合わせ処理 | nebula-graphd |
| メタデータ・Raft クラスター | nebula-metad（3 台推奨） |
| データの保持 | nebula-storaged と各 RocksDB |

代表的な構成であり、導入事例や動作検証済みの構成ではない。Kubernetes の NebulaGraph Operator の StatefulSet 構成、台数、ネットワーク、認証は未検証。

- [NebulaGraph 3.8.0 client setup](https://docs.nebula-graph.io/3.8.0/2.quick-start/1.quick-start-workflow/)
- [NebulaGraph 3.8.0 storage and replication](https://docs.nebula-graph.io/3.8.0/1.introduction/3.nebula-graph-architecture/4.storage-service/)
