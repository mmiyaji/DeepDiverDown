# Memgraph のインメモリグラフ DB 構成

## 1. 概要

Memgraph はインメモリのグラフ DB である。データモデルは公式資料が「Labeled Property Graph」と明記し、ノードとリレーションシップがプロパティを持つ。ノードは複数のラベルを持て、リレーションシップは必ず 1 つのタイプを持ち作成後に変えられない。事前のスキーマ定義は要らない。クエリは Cypher で書き、Bolt で接続する。永続化には WAL とスナップショットを使い、Kafka などのストリームからも取り込める。公式資料は「高性能なインメモリのグラフ DB」と説明し、Neo4j とほとんどのクエリで互換とする。2026 年 11 月時点の公式資料に基づく。

[Memgraph overview](https://memgraph.com/docs/memgraph/overview)

## 2. Cypher と Bolt

公式 Docker の例では 7687 番ポートに接続する。公式の対応 Bolt バージョンは 1、4.0、4.1、4.3、5.2。Java の公式例は Neo4j Java ドライバーの v5 以降を使う。Bolt で接続できることは、すべての Cypher 構文や機能に互換性があることを意味しない。

[Client libraries](https://memgraph.com/docs/client-libraries)

## 3. ストレージモード

モードは 3 つある。`IN_MEMORY_TRANSACTIONAL` が既定で、ACID を保証する。`IN_MEMORY_ANALYTICAL` は取り込みと分析が速く、メモリ消費が少ない。ただし分離性の保証がなく、失敗した書き込みのロールバックもない。`ON_DISK_TRANSACTIONAL` は RocksDB にデータを置き、RAM を超える量を扱える。実験的な機能で、スナップショット分離のみに対応する。トランザクションが使うグラフオブジェクトは RAM に収まる必要がある。インスタンス全体のメモリ上限は `--memory-limit`（MiB）で指定する。

[Storage memory usage](https://memgraph.com/docs/fundamentals/storage-memory-usage)

## 4. 永続化（WAL とスナップショット）

トランザクショナルなインメモリモードでは、構成に応じてスナップショットと WAL を使う。スナップショットは定期的に作成でき、`CREATE SNAPSHOT;` で手動作成もできる。保持数は `--storage-snapshot-retention-count`（既定 3）。`--data-recovery-on-startup` が `true`（既定）の場合は最新のスナップショットを復元し、利用可能な後続 WAL を再生する。WAL の有効化には定期スナップショットが必要。分析モードでは WAL と定期スナップショットを作らず、オンディスクモードは RocksDB 自身の WAL を使う。

[Backup and restore](https://memgraph.com/docs/database-management/backup-and-restore)

## 5. ストリーム連携

Kafka、Redpanda、Pulsar から取り込める。Python の変換モジュールを読み込み、`CREATE KAFKA STREAM`（Pulsar は `CREATE PULSAR STREAM`）でストリームを作り、`START STREAM` で開始する。開始したストリームは最後にコミットしたオフセットから再開する。Kafka のストリームは at-least-once で、重複はあり得る。認証情報は暗号化されずにディスクへ保存される。

[Data streams](https://memgraph.com/docs/data-streams)

## 6. レプリケーションと HA

MAIN は読み書き、REPLICA は読み取りを受ける。ASYNC は REPLICA を待たずに MAIN でコミットする。SYNC は応答かタイムアウトを待つが、レプリカが応答しなくても MAIN はコミットできる。Memgraph 3.13 以降はこの失敗を警告で返す。STRICT_SYNC は二相コミットで必要な REPLICA の確認が得られない場合に中止する。Community 版のフェイルオーバーは手動。Enterprise HA は Raft に基づくコーディネーターで自動フェイルオーバーする。オンディスクモードはレプリケーションも HA も非対応。この構成の可用性や稼働結果は未検証。

[Replication](https://memgraph.com/docs/clustering/replication)
[High availability](https://memgraph.com/docs/clustering/high-availability)

## 7. 実装例：自前サーバーの MAIN・REPLICA 構成

| 機能 | 具体的な担い手 |
| --- | --- |
| クエリの受付 | Memgraph MAIN (Bolt and Cypher) |
| グラフの保持 | MAIN のインメモリストレージ |
| 永続化 | MAIN のデータディレクトリ（snapshots・wal） |
| ストリーム取り込み | Memgraph のストリームと Kafka |
| 複製 | REPLICA |
| 自動フェイルオーバー | コーディネーター（Enterprise） |

代表的な構成であり、導入事例や動作検証済みの構成ではない。台数、ネットワーク、Kafka の構成は未確認。

- [Memgraph Java driver example](https://memgraph.com/docs/database/client-libraries/java)
- [Memgraph durability](https://memgraph.com/docs/database/fundamentals/data-durability)
- [Memgraph replication modes](https://memgraph.com/docs/database/database-management/clustering/replication/how-replication-works)
