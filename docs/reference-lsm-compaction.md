# LSM ツリーのフラッシュとコンパクション

## 1. 目的と前提

Cassandra、RocksDB、HBase、ScyllaDB など、書き込みの多いストレージエンジンが使う LSM ツリー（Log-Structured Merge-Tree）で、書き込まれたデータがメモリからファイルへ、ファイルから下の階層へと移されていく流れを追う。レイクハウスのコンパクション（[小ファイルの整理](reference-compaction.md)）とは対象が違うが、「小さく速く書き、後でまとめ直す」という考え方は共通する。階層の数やサイズは実装と設定で異なり、図の値は説明用。出典 [RocksDB Wiki - Compaction](https://github.com/facebook/rocksdb/wiki/Compaction)、[Apache Cassandra - Compaction](https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/index.html)

## 2. 書き込み：WAL と MemTable

この例では書き込みを WAL（commit log）に追記し、メモリ上のキー順の表（MemTable）を更新する。WAL を有効にしても応答前に永続媒体まで同期するとは限らず、障害時に保持される範囲は設定と障害の種類に依存する。既存 SSTable はその場で書き換えず、フラッシュとコンパクションで新しいファイルを作る。

## 3. フラッシュ：MemTable から SSTable へ

この例ではサイズのしきい値などを契機に MemTable を、キー順の不変ファイル（SSTable）としてディスクへフラッシュする。最上位の階層（L0）では、フラッシュでできた SSTable 同士のキー範囲が重なる場合がある。

## 4. コンパクション：階層を下りながらまとめ直す

重なり合う SSTable が増えると、読み取りで確認するファイルが増える。コンパクションは複数の SSTable を読み、キー順にマージして新しい SSTable に書き直す。古い値や削除の印（tombstone）は、参照中のスナップショットに必要な版を失わせず、他のファイルに残る古い値を見せ直さないなど、実装の保持条件を満たす場合にだけ除ける。レベル型（leveled）では L1 以下の各階層の中でキー範囲が重ならないように保ち、下の階層ほど大きくする。サイズ階層型（size-tiered）では同じくらいの大きさの SSTable をまとめる。コンパクションは同じデータを何度も書き直すため、書き込み増幅とディスク I/O の費用がかかる。

## 5. 読み取り

図は通常の Put に対する単一キーの読み取りを単純化した例で、MemTable、候補になる L0 ファイル（新しい順）、下の階層の順に確認する。実際に返すのは読み取り時点で可視な値で、適用される削除の印があれば値なしになる。キー用のブルームフィルターは該当キーを含まない候補を絞るが、範囲削除などの確認は別に必要となる場合がある。レベル型のこの例では、L1 以降は各階層でキーの範囲に合うファイルが最大 1 つになる。

## 6. シナリオの見方

- `flush-compact`：書き込み → フラッシュ → L0 から L1 へのコンパクション → L1 から L2 へのコンパクション。
- `lsm-read`：キーを探して MemTable と各階層を順に確認する。

## 7. 実装例：RocksDB の leveled compaction

ローカルの永続ディレクトリーに RocksDB を組み込み、列ファミリーの leveled compaction を使う例。キーの世代は LSM 木に保存され、名前や状態は RocksDB の設定とファイル配置に現れる。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| キー値を書き読むアプリ | RocksDB を組み込むアプリプロセス | Get と Put によりキー・値を読み書きする。 |
| WAL、MemTable | RocksDB の共有 WAL と列ファミリーの MemTable | 書き込みのログをディスクへ残し、読み取り可能な作業状態を MemTable に持つ。 |
| L0 SSTables、L1、L2 | RocksDB DB パスの SST ファイル群 | L0 はキー範囲が重なり得る。上位レベルでは同じレベルのファイルを重ならないキー範囲に整理する。 |

実装で加わる部品を以下に示す。

- RocksDB MANIFEST。各レベルを構成するファイルの変更を記録し、復旧時に現在の版を組み立てる。

公式資料

- [RocksDB Wiki - Compaction](https://github.com/facebook/rocksdb/wiki/Compaction)
- [Apache Cassandra - Compaction](https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/index.html)
- [RocksDB Leveled Compaction](https://github.com/meta/rocksdb/wiki/Leveled-Compaction)
- [RocksDB MANIFEST](https://github.com/meta/rocksdb/wiki/MANIFEST)

## 8. 実装例：AWS（RocksDB on EC2・Amazon EBS）

Amazon EC2 の Linux インスタンス1台で RocksDB を組み込んだアプリを動かす。同じ可用性ゾーンにある Amazon EBS ボリュームのファイルシステムをマウントし、その上のディレクトリを RocksDB の DB パスに指定する。

| 機能 | 担い手 |
|---|---|
| キー値のアクセス・フラッシュ・コンパクション | EC2 上のアプリに組み込まれた RocksDB |
| 更新直後の MemTable | EC2 上のアプリプロセスのメモリ |
| WAL、MANIFEST、レベルごとの SST ファイル | Amazon EBS 上の RocksDB データディレクトリ |
| ブロックストレージ | EC2 に接続した Amazon EBS ボリューム |

この例では WAL を有効にし、異常停止に備えて応答前に WAL を同期する書き込みには `WriteOptions::sync` を使う。レベル型コンパクションの入力選定、新しい SST の生成、MANIFEST 更新は RocksDB が行う。EBS の IOPS・スループットを選ぶ際はフラッシュとコンパクションの I/O を見込む。

- [RocksDB Leveled Compaction](https://github.com/facebook/rocksdb/wiki/Leveled-Compaction)
- [RocksDB Write Ahead Log](https://github.com/facebook/rocksdb/wiki/Write-Ahead-Log-%28WAL%29)
- [Amazon EBS ボリュームのアタッチ](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

自前例は Linux ホストのアプリプロセス内に RocksDB を組み込み、ローカルディスクに WAL・MANIFEST・SST を保存する。AWS 例では AWS が EC2・EBS 基盤を運用し、利用者が OS、アプリ、DB 設定、アクセス権、バックアップと復旧を管理する。単一ホストの代表例であり、冗長化や実動作は未検証。
