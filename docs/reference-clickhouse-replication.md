# ClickHouse：レプリケーションと Keeper

## 1. 対象と前提

[ClickHouse の基本アーキテクチャ](reference-clickhouse.md)の「レプリカと Keeper」を掘り下げる。前の図 [MergeTree のパートと疎インデックス](reference-clickhouse-mergetree.md)で作られるパートを、同じシャードの複数サーバーへどう複製するかを追う。複製の対象は `ReplicatedMergeTree` 系のエンジンのテーブル。構成は説明用で、実環境の計測値は含まない。ClickHouse Cloud では SharedMergeTree が使われ、仕組みが異なる（基本アーキテクチャの §9）。

## 2. テーブルの識別：Keeper のパスとレプリカ名

`ReplicatedMergeTree` は、Keeper 上のテーブルのパス（`zoo_path`）とレプリカ名（`replica_name`）を引数に取る。パスは複製表ごとに一意で、同じパスを共有するレプリカの名前はそれぞれ一意にする。パラメーターには `{shard}`、`{replica}` などの置換を使え、値は設定の `<macros>` から取る（`{database}` と `{table}` は組み込み）。`ON CLUSTER` の DDL では、各ノードで異なるべき値を共通の固定値として指定せず、マクロで展開するか既定のエンジン引数を使う。公式の例では `ON CLUSTER` で全ノードに表を作り、`ReplicatedMergeTree` がデータも複製する。

## 3. INSERT：ローカルに書き、あとで複製する

複製は非同期のマルチマスター。INSERT と ALTER は利用できるどのサーバーにも送れる。データはまず受けたサーバーのローカルに書かれ、あとでほかのレプリカへコピーされるので、新しいデータがほかのレプリカで見えるまでに遅れがある。INSERT は既定では 1 つのレプリカの確認だけを待ち、`insert_quorum` を設定すると複数のレプリカの確認を待つ。

再試行を重複排除できるのは、元の INSERT と再試行で重複排除が有効で、同じブロック ID を再現するか同じ論理 INSERT に対して同じ重複排除トークンを使い、対象の記録が設定された件数・時間の保持範囲に残っている場合に限る。保持範囲を過ぎると重複し得る。再試行が最後まで失敗した場合、元の INSERT が記録されたかは分からない。

## 4. マージ：各レプリカで同じ手順

マージは調整される。この図のように各レプリカでローカルにマージする場合、結果のパートを転送せずに済む。ただし、複製ログの経過時間や元のパートの合計サイズなどの設定条件によっては、ローカルでマージする代わりに、すでにマージ済みのパートを別のレプリカから取得することもある。パートの作り方とマージの内容は [MergeTree のパートと疎インデックス](reference-clickhouse-mergetree.md) と同じ。

## 5. Keeper の役割と障害時

Keeper は複製表のメタデータを保持する。更新は状態遷移として複製ログに記録される。Keeper は Raft で合意し、3 台の構成なら 1 台の障害で動作を続ける。ZooKeeper のクライアントから使えるが、データ形式とサーバー間のプロトコルは互換性がなく、同じクラスターに混在できない。高可用性のため 3 台以上を推奨し、本番では専用ホストを勧める。1 ブロックの INSERT で、Keeper に約 10 件のエントリが複数のトランザクションで追加される。

Keeper または ZooKeeper の接続設定がなければ複製表は作れず、既存の複製表は読み取り専用になる。Keeper が設定済みでも、サーバーの起動時に接続できなければ既存の複製表は読み取り専用になる。INSERT 中に Keeper に接続できない、または通信でエラーが起きると、例外が返る。複製表をローカルで読む通常の SELECT は読み取り時に Keeper を参照しないが、最新データの取得を保証しない。公式の例では、1 台を止めて別のレプリカへ書き込んだあと、止めたサーバーを戻すと、欠けたデータを健全なレプリカから自動で同期した。

## 6. 実装例：自前運用（Linux ホストの Server 2 台と Keeper）

公式の複製の例（1 シャード 2 レプリカ、Keeper 3 台）を基にした説明用の構成で、実在の導入事例や動作検証済みの構成ではない。

| 機能 | 担い手 |
| --- | --- |
| INSERT を送るクライアント | `clickhouse-client` |
| レプリカ A、B | 2 台のホストの `ReplicatedMergeTree` の表（`macros` の `replica` で識別） |
| 各レプリカのマージ | 各 Server のバックグラウンドマージ |
| Keeper | 3 台の ClickHouse Keeper（公式の例のポートはクライアント 9181、Keeper 間 9234） |

加わる部品は設定ファイルの `macros` と `zookeeper`。OS、更新、バックアップは運用者が管理する。Kubernetes 上の構成は未確認。

- [ClickHouse の複製](https://clickhouse.com/docs/architecture/replication)
- [ClickHouse Keeper](https://clickhouse.com/docs/guides/sre/keeper/clickhouse-keeper)

## 公式資料

- [ClickHouse データレプリケーション](https://clickhouse.com/docs/engines/table-engines/mergetree-family/replication)
- [ClickHouse の複製（シャードとレプリカの構成例）](https://clickhouse.com/docs/architecture/replication)
- [ClickHouse Keeper](https://clickhouse.com/docs/guides/sre/keeper/clickhouse-keeper)
- [ClickHouse アーキテクチャ概説](https://clickhouse.com/docs/academic_overview)
- [Deduplicating inserts on retries](https://clickhouse.com/docs/concepts/features/operations/insert/deduplicating-inserts-on-retries)
- [MergeTree settings: fetching merged parts](https://github.com/ClickHouse/ClickHouse/blob/master/src/Storages/MergeTree/MergeTreeSettings.cpp)
