# ClickHouse：Distributed テーブルとシャード越えのクエリ

## 1. 対象と前提

[ClickHouse の基本アーキテクチャ](reference-clickhouse.md)の「シャードと Distributed テーブル」を掘り下げる。前の図 [レプリケーションと Keeper](reference-clickhouse-replication.md) で同じシャード内のレプリカができる前提で、複数のシャードを 1 つの表として読み書きする流れを追う。構成は説明用で、実環境の計測値は含まない。

## 2. クラスター定義と Distributed テーブル

`Distributed` テーブルは、クラスター名、データベース、テーブルを引数に取り、必要に応じて分散キー（`sharding_key`）と `policy_name` を指定する。クラスター名はサーバーの設定ファイルの項目を指す。`remote_servers` にシャードとレプリカのホスト、ポート（TCP ポート。通常 9000）を書く。`ON CLUSTER` の分散 DDL はこの定義をひな形に使う。公式の例では、2 つのシャードのクラスターに、`Distributed('cluster_2S_1R', 'test', 'test_table', rand())` の表を作る。`rand()` で挿入を各シャードへランダムに分ける。

## 3. SELECT：全シャードへ並列に問い合わせる

図の通常の読み取りでは、SELECT を全シャードに送り、各シャードの利用可能なレプリカ 1 台に並列で問い合わせる。`optimize_skip_unused_shards` と分散キーで不要と判断できるシャードは省略でき、並列レプリカの設定によっては 1 シャードで複数のレプリカが参加する。遠隔の表のインデックスは、クエリに適用できるときに使う。たとえば GROUP BY では遠隔で部分集約し、途中の集約状態を依頼元サーバーへ返せる。依頼元がそれらを統合して結果をクライアントに返す。レプリカの選択には `load_balancing` を使い、レプリカの `priority` は既定が 1 で、小さい値ほど優先される。接続に失敗すると次のレプリカを試す。

公式の例のように、レプリカが 1 台しかない対象シャードのサーバーを止めると、既定では Distributed テーブルへのクエリが失敗する。読み取れるレプリカが残っていれば、そちらを使える場合がある。`skip_unavailable_shards` は既定で無効。有効にすると利用できないシャードを飛ばして不完全な結果を返し得るが、データを一度も受け取らず全シャードを飛ばした場合はエラーになる。

## 4. INSERT：分散キーとバックグラウンド送信

INSERT には `sharding_key` が必要（シャードが 1 つの場合、または `insert_distributed_one_random_shard` を有効にした場合を除く）。各シャードの割り当ては、シャードの重み（既定 1）に比例する。図の既定のバックグラウンド送信では、受付サーバーのローカルディスクにブロックを一時保存してから送る。キューへの保存は送信先への書き込み完了を意味しない。`distributed_foreground_insert` を有効にすると、送信先への書き込みを待つ。Distributed の `fsync_*` はバックグラウンド送信時の受付サーバー側キューの耐久性設定で、送信先の MergeTree に永続化されたことは保証しない。

## 5. internal_replication と複製表

`internal_replication` の既定は `false` で、Distributed が全レプリカへ書き込み、複製も Distributed が担う。`true` にすると、書き込みは最初の健全なレプリカだけに送られ、複製は表のエンジンに任せる。`Replicated*MergeTree` では `true` を勧める。公式のレプリカの例も `true` にして、データを 1 つのレプリカにだけ書かせている。複製の仕組みは [レプリケーションと Keeper](reference-clickhouse-replication.md) を参照。

## 6. 実装例：自前運用（2 シャード x 各 2 レプリカの Server と Keeper）

公式のシャードの例（2 シャード 1 レプリカ）とレプリカの例（1 シャード 2 レプリカ）を組み合わせた説明用の構成。公式資料にこの組み合わせの手順そのものはなく、実在の導入事例や動作検証済みの構成ではない。

| 機能 | 担い手 |
| --- | --- |
| クラスター定義 | 設定ファイルの `remote_servers` |
| Distributed テーブル、集約 | クライアントが接続する Server の `Distributed` の表 |
| 送信待ち | 同じホストのローカルディスク |
| シャード 1、2 | 各シャードの `ReplicatedMergeTree`（`internal_replication` は `true`） |
| Keeper | 3 台の ClickHouse Keeper |

運用者が OS、更新、バックアップ、容量を管理する。Kubernetes 上の構成は未確認。

- [ClickHouse の水平スケール](https://clickhouse.com/docs/architecture/horizontal-scaling)
- [ClickHouse の複製](https://clickhouse.com/docs/architecture/replication)

## 公式資料

- [ClickHouse Distributed table engine](https://clickhouse.com/docs/engines/table-engines/special/distributed)
- [ClickHouse の水平スケール](https://clickhouse.com/docs/architecture/horizontal-scaling)
- [ClickHouse の複製](https://clickhouse.com/docs/architecture/replication)
