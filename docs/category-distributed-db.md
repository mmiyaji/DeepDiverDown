# 分散 SQL データベースの違い

自前運用型

| 観点 | TiDB | CockroachDB | YugabyteDB |
| --- | --- | --- | --- |
| 特徴 | **計算層と保存層を分けた** 分散 SQL。任意で列指向の TiFlash を足せる | **全ノードが SQL を受け付ける** 分散 SQL。既定の分離レベルは SERIALIZABLE | **PostgreSQL 互換の YSQL と Cassandra 系の YCQL** の 2 つの API を持つ分散 SQL |
| データモデル・実行モデル | 行と索引を KV キーに変換し、連続するキー範囲を **Region** に分ける。TiDB サーバーは行データを持たない | SQL を KV 操作に変換し、ソート済みの連続区間 **レンジ** に分ける。自分で処理できない要求は担当ノードへ転送する | テーブルを **タブレット** に分ける。主キーで 1 つに決まる。ハッシュとレンジのシャーディングを選べる |
| 一貫性・耐久性の仕組み | Region ごとに Raft グループを作り、複数 TiKV に置く。複製数と配置は設定による。TiDB の REPEATABLE READ はスナップショット分離で、READ COMMITTED も対応する（トランザクションモードによる） | レンジごとに Raft。レンジの投票レプリカの過半数にログを複製する（既定の投票レプリカ数は 3）。分散トランザクションの成功通知には必要な書き込みの成功を別途確認する | タブレットごとに Raft。タブレットの Raft ログを投票レプリカの過半数へ永続化する。複数タブレットの取引はステータスタブレットで確定し、HLC と MVCC に基づいて読み取る。分離レベルは API・版・設定による |
| 拡張のしかた | PD が Region の配置を担う。TiKV ノードを足す手順の詳細は未確認 | 複製係数は複製ゾーンで、クラスタ・データベース・テーブルの単位に設定する。ノード追加の手順は未確認 | YB-TServer がタブレットを保持する。レンジシャーディングは増加に応じて動的に分割される。ノード追加の手順は未確認 |
| 運用の形態 | TiDB・PD・TiKV と、必要に応じて TiFlash を運用する。単一ホストの TiUP playground は学習用で、本番の可用性を示さない | `cockroach start` で 3〜5 台を `--join` し、`cockroach init`、証明書、NTP を利用者が運用する。入口の分散に HAProxy を使える | YB-Master（カタログ・調整）と YB-TServer を利用者が運用する。YB-Master は 3 台の例。ユニバース間は xCluster の非同期複製 |
| 得意な用途 | 同じデータを TiKV（行）と TiFlash（列）で扱う HTAP | 複数ノードで整合性のある SQL を使う OLTP。適切な配置の 3 投票レプリカで、クォーラムを失わない場合に 1 レプリカ障害に耐える | クラウドネイティブな OLTP。公式資料のゾーン障害時 RPO 0、RTO 約 3 秒は適切に配置した同期構成の説明で、xCluster の保証や本例の測定値ではない |
| 注意点 | TiFlash は **対象表ごとにレプリカを設定** する。非同期の TiFlash は読み取り時点までの複製進捗を確認する。この構成は実運用で未検証 | HLC の整合性にはノードの時刻同期が必要。PostgreSQL ワイヤプロトコルに対応するが、全機能の互換を意味しない | 範囲検索はハッシュシャーディングが不得手。レンジシャーディングはホットスポットが起きうる。YCQL は非トランザクションモードの xCluster のみ。YSQL のトランザクションモードでも非同期のためゼロ RPO は保証しない |
| ライセンス | 自前運用の TiDB 本体は Apache License 2.0 | 新しい自前運用版は **CockroachDB Software License**。利用する版の契約条件、Enterprise Free の適格性・更新・テレメトリは公式 FAQ を確認する | データベース本体は Apache License 2.0。管理基盤 YugabyteDB Anywhere は Polyform Free Trial License 1.0.0 |

内容は 2026 年 11 月時点の公式資料に基づきます。確認できなかった点は「未確認」と書いています。

## 選び方

- 同じデータで行単位の更新と列指向の分析を両立する → **TiDB**
- 全ノードが SQL を受け、SERIALIZABLE を既定にする（ライセンス条件を確認のうえ） → **CockroachDB**
- PostgreSQL 互換の API と Cassandra 系の API を併用し、ライセンスを Apache 2.0 にしたい → **YugabyteDB**

## 公式資料

- [TiDB architecture](https://docs.pingcap.com/tidb/stable/tidb-architecture/)
- [TiDB storage](https://docs.pingcap.com/tidb/stable/tidb-storage/)
- [TiFlash replicas](https://docs.pingcap.com/tidb/stable/create-tiflash-replicas/)
- [TiUP playground](https://docs.pingcap.com/tidb/stable/tiup-playground/)
- [CockroachDB Architecture overview](https://docs.cockroachlabs.com/docs/stable/architecture/overview)
- [CockroachDB Transaction layer](https://docs.cockroachlabs.com/docs/stable/architecture/transaction-layer)
- [CockroachDB Replication layer](https://docs.cockroachlabs.com/docs/stable/architecture/replication-layer)
- [CockroachDB Licensing FAQs](https://docs.cockroachlabs.com/docs/stable/licensing-faqs)
- [yugabyte-db（GitHub）](https://github.com/yugabyte/yugabyte-db)
- [YugabyteDB architecture](https://docs.yugabyte.com/preview/architecture/)
- [YugabyteDB Sharding data across nodes](https://docs.yugabyte.com/preview/architecture/docdb-sharding/sharding/)
- [YugabyteDB Replication in DocDB](https://docs.yugabyte.com/preview/architecture/docdb-replication/replication/)
- [YugabyteDB xCluster replication](https://docs.yugabyte.com/preview/architecture/docdb-replication/async-replication/)
- [TiDB source license](https://github.com/pingcap/tidb/blob/master/LICENSE)
- [TiDB transaction isolation](https://docs.pingcap.com/tidb/stable/transaction-isolation-levels/)
- [TiFlash replica consistency](https://docs.pingcap.com/tidb/stable/tiflash-overview/)
- [CockroachDB PostgreSQL compatibility](https://www.cockroachlabs.com/docs/stable/postgresql-compatibility)
- [YugabyteDB transactional I/O path](https://docs.yugabyte.com/stable/architecture/transactions/transactional-io-path/)
