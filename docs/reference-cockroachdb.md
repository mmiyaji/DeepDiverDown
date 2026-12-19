# CockroachDB の概要（分散 SQL・トランザクション・レンジ複製・Pebble）

2026 年 11 月時点の公式資料に基づく。資料は docs.cockroachlabs.com の stable 版で、本文に版の記載はない。stable 版のページ内リンクは v26.4 を指し、リリース一覧の先頭も v26.4（一般提供日 2026-10-26）である。パッチ版は未確認。

## 1. 概要と層構成

CockroachDB は SQL を受け付け、キーと値（KV）の操作に変換して複数ノードに分散保存するデータベースである。公式資料は 5 層で説明する。SQL 層（SQL を KV 操作に変換）、トランザクション層（複数の KV を原子的に変更）、分散層（複製したレンジを 1 つの KV 空間として見せる）、複製層（レンジを同期的に複製）、ストレージ層（ディスクの読み書き）である。どのノードも SQL を受け付け、自分で処理できない要求は担当ノードへ転送する。PostgreSQL 互換の接続方式、DistSQL による分散実行は、取得した資料に記載がなく未確認。

- [Architecture overview](https://docs.cockroachlabs.com/docs/stable/architecture/overview)（2026年11月28日取得。版は本文になく、ページ内リンクの v26.4 から読み取った）
- [Releases](https://docs.cockroachlabs.com/docs/releases)（2026年11月28日取得。サポート対象リリース表の先頭が v26.4、一般提供日 2026-10-26。「stable」との明示はない）

## 2. トランザクション

既定は `SERIALIZABLE`。`READ COMMITTED` では文ごとのスナップショットを使い、条件が合えば文単位で自動再試行できるが、すべての失敗を自動再試行するわけではない。書き込みの仮値はインテントとして Raft で複製する。インテントはトランザクションレコード（`PENDING`・`STAGING`・`COMMITTED`・`ABORTED`）を指す。並列コミットは `STAGING` の記録と残りのインテントの複製を並行して進める。STAGING だけでは暗黙のコミットにならない。この経路では、同じトランザクションの未確定書き込みがすべて、レコードと同じ epoch かつレコードの書き込みタイムスタンプ以下で成功したことを確認してから成功を返す。その後にレコードの確定やインテントの解決を進められる。ハイブリッド論理クロック（HLC）で時刻を付ける。クロックのずれは整合性に影響するため、各ノードのクロック同期と設定された最大ずれを確認する。

- [Transaction layer](https://docs.cockroachlabs.com/docs/stable/architecture/transaction-layer)

## 3. レンジと Raft 複製

キー空間はソート済みの連続したレンジに分かれ、既定では各レンジに 3 つの投票レプリカがある。書き込みのログはレンジの Raft グループで投票レプリカの過半数に複製され、各レプリカはログを適用する。耐えられるレプリカ障害数は投票レプリカ数を N とすると floor((N−1)/2) で、ノードや AZ 障害への耐性は配置と残るクォーラムに依存する。リースホルダーがレンジの読み取りと書き込み提案を担当し、リーダーリースでは通常 Raft リーダーと一致する。この図で扱う履歴フォロワーリードは、クローズドタイムスタンプ以前の適格な読み取りが対象で、当該レプリカが必要なログを適用済みであることが条件。クローズドタイムスタンプは、その時刻以前に新しい書き込みが入らない境界である。この経路は現在時刻の読み取りや一定のフェイルオーバー時間を保証しない。

- [Replication layer](https://docs.cockroachlabs.com/docs/stable/architecture/replication-layer)

## 4. ストレージ（Pebble）

各ノードには 1 つ以上のストアがある。ストアは、Go で書かれた組み込み KV の Pebble（LSM ツリー、RocksDB に着想）で、一時的な分散 SQL 用と、それ以外のデータ用の 2 つのインスタンスを持つ。メムテーブルごとに WAL が 1 つあり、書き込みは WAL とメムテーブルに同時に入る。SST は L0〜L6 に並び、コンパクションが下へ統合する。値は MVCC のバージョンで保存され、HLC のタイムスタンプで区別される。古い値は `gc.ttlseconds` を過ぎるとガベージコレクションされ、バックアップと変更フィードが必要とするデータは保護タイムスタンプで残る。同じレンジの 2 つのレプリカが同じノードやストアに置かれることはない。

- [Storage layer](https://docs.cockroachlabs.com/docs/stable/architecture/storage-layer)

## 5. ライセンス

資料によると、24.3.0 のリリース日以降の版と、23.1〜24.2 のその日以降のパッチリリースは、CockroachDB Software License の下にある。自前運用の種別は Enterprise（有償）、Enterprise Free（年間売上 1,000 万ドル未満の企業向けで無料、年次更新とテレメトリが必要、コミュニティサポートのみ）、Trial（30 日）、Evaluation がある。Enterprise Free は自社のハードウェアか自社のクラウドアカウントでの利用に限られる。公式 FAQ では、有効なライセンスキーを一度も登録していないクラスタは初期化から7日後に同時に開ける SQL トランザクションが5に制限されるとしている。社内の非本番開発用途の単一ノード（`start-single-node`、`demo`）の例外から本番の単一ノードにも適用できると判断しない。期限切れのキーでは猶予条件が異なることがある。24.3.0 の正確な日付、オープンソースの扱い、機能ごとの要否は未確認。マネージド版（CockroachDB Cloud）は、クラウドのデプロイが常に有効な Enterprise ライセンスを持つと記載がある以外は未確認。

- [Licensing FAQs](https://docs.cockroachlabs.com/docs/stable/licensing-faqs)

## 6. 実装例：自前のサーバーでのクラスタ

| 機能 | 具体的な担い手 |
| --- | --- |
| クライアント | SQL クライアント（`cockroach sql` など） |
| 入口の分散 | HAProxy（`cockroach gen haproxy` が生成、TCP モード、ポート 26257） |
| SQL・トランザクション・HLC・レンジ・リース・クローズドタイムスタンプ | `cockroach` プロセス（ノード） |
| Raft フォロワー | 別ノードのレプリカ |
| 保存 | 各ノードのローカルディスクの Pebble ストア |

利用者が自前のマシンで `cockroach start`（`--join` に 3〜5 台を指定）、`cockroach init`、証明書（`cockroach cert`）、NTP を運用する構成。ポートは 26257（ノード間とクライアント）と 8080（DB Console）、ノードはマシンごとに 1 つ。資料は 3 ノードで 1 台の障害に耐え、AZ・リージョンの障害には各 3 つ以上を勧める。公式資料に基づく代表例であり、導入事例や動作検証済みの構成ではない。図は 2 ノードに省略している。実運用の台数、`--locality` の設計、証明書の更新は未確認。

- [CockroachDB Parallel Commits](https://www.cockroachlabs.com/blog/parallel-commits/)
- [CockroachDB follower reads](https://www.cockroachlabs.com/docs/stable/follower-reads)
