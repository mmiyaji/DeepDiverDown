# ORC ファイルの内部：Postscript から Stream まで

## 1. 目的と前提

[物理ファイルフォーマット](reference-file-formats.md) の ORC を 1 ファイルの単位までドリルダウンし、読み手がどのバイト範囲をどの順に取るかを追う。[Parquet ファイルの内部](reference-parquet-internals.md) と並べて読むと、両者の違いが分かりやすい。サイズや個数は説明用の例。出典 [ORC Specification v1](https://orc.apache.org/specification/ORCv1/)

## 2. ファイルのバイト配置

| 領域（先頭から末尾の順） | 領域の内容 |
| --- | --- |
| ファイルの先頭 | 3 バイトのマジック：`"ORC"` |
| Stripe 0 の Index Data | 列ごとの Row Index（10,000 行ごとの統計と位置）、任意のブルームフィルター |
| Stripe 0 の Row Data | 列ごとの Stream（`PRESENT`、`DATA`、`LENGTH`、`DICTIONARY_DATA` など） |
| Stripe 0 の Stripe Footer | Stream の一覧・位置・列のエンコーディング |
| Stripe 1 以降 | 残りの Stripe |
| Metadata | Stripe ごとの列統計 |
| File Footer | スキーマ、Stripe の一覧と位置、ファイル全体の列統計、行数（Protocol Buffers） |
| Postscript | 圧縮方式、フッター長、版、`"ORC"`（Postscript 自体は圧縮しない） |
| 最後の 1 バイト | Postscript の長さ |

Parquet と同じく説明は末尾にあり、読み手は末尾から読む。違いは、**Postscript が圧縮されずに置かれ**、その中にフッターの圧縮方式と長さが書かれている点と、各 Stripe が**自分の索引（Index Data）とフッター（Stripe Footer）を持つ**点である。

## 3. 読み取りの順序

1. **末尾を読む**：最後の 1 バイトで Postscript の長さを知り、Postscript から圧縮方式とフッター長を得る。実装は末尾をまとめて取り、1 往復で済ませることが多い。
2. **File Footer**：File Footer からスキーマ、Stripe の位置、ファイル全体の列統計を得る。Stripe ごとの統計は別の末尾 Metadata にある。
3. **Stripe を選ぶ**：Stripe ごとの統計（Stripe 統計はファイル末尾のメタデータ部に置かれる）と述語を照らし、範囲外の Stripe を捨てる。
4. **Stripe Footer と Index Data**：残った Stripe の Stripe Footer で Stream の位置を知る。Row Index があれば、書き込み時に設定した行数間隔の統計で、一致する行がない範囲を読み飛ばせる。10,000 行は一般的な設定例であり、固定値ではない。ブルームフィルターは利用できる場合に、一致し得ない等値条件を判定するのに使う。
5. **必要な列の Stream だけを取る**：列ごとに PRESENT（null のビット列）、DATA、LENGTH、DICTIONARY_DATA などの Stream に分かれているので、必要な列・必要な行グループの位置だけを範囲 GET する。

## 4. Stream とエンコーディング

ORC は 1 つの列を、役割ごとの複数の **Stream** に分けて保存する。

- **PRESENT**：null かどうかのビット列（null が無い列では省略）
- **DATA**：値本体。整数列の例では符号化方式により RLE v1 または v2 を使う。RLE v2 には Short Repeat、Direct、Patched Base、Delta がある。
- **LENGTH**：文字列やバイナリの長さ
- **DICTIONARY_DATA**：辞書エンコーディングの辞書本体（DATA には辞書番号が入る）

文字列列は辞書または直接（DIRECT）エンコーディングを使える。選び方は Writer の実装・設定によるもので、ファイル形式が値の種類の数だけで自動選択する規則ではない。圧縮（zlib・snappy・zstd・lz4）を使う場合、設定値は**圧縮チャンク**ごとの非圧縮入力の最大サイズを示す。圧縮後のサイズはチャンクごとに異なる。Row Index の位置を使えば、必要なチャンクの位置に移動して読み取れる。出典 [ORC Specification - Encodings](https://orc.apache.org/specification/ORCv1/)

## 5. Parquet との比較

| 観点 | Parquet | ORC |
|---|---|---|
| 行の塊 | Row Group | Stripe（目標サイズは書き込み実装と設定による） |
| 細かい読み飛ばし | ページ索引（任意） | Row Index（設定可能、10,000 行は一例） |
| 列の内部 | 列チャンク → ページ | Stream（PRESENT／DATA／LENGTH…） |
| メタデータ | Thrift のフッター | Protocol Buffers のフッター＋圧縮しない Postscript |

## 6. シナリオの見方

- `open-orc`：最後の 1 バイト → Postscript → File Footer の順に開く。
- `orc-predicate`：Stripe 統計で Stripe を捨て、Row Index で行グループを読み飛ばし、必要な列の Stream だけを取る。

## 7. 実装例：EKS の Trino で S3 の ORC を読む

ORC を使う Hive テーブルを Trino で検索する例。ファイルは S3 に置き、対応する述語と利用可能な統計で不要な Stripe や行グループを除外する。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| Stripe と列を読む処理 | Trino Worker の ORC Reader | Postscript から圧縮・メタデータを解釈し、述語と投影を読取に適用する。 |
| Header "ORC"、Stripes、Metadata（Stripe 統計）、File Footer、Postscript + 長さ、Index Data（Row Index）、Row Data（Streams）、Stripe Footer | S3 上の ORC オブジェクト | Header、Stripe、Index、Stream、各フッターを同じファイル内に保持する。 |

実装で加わる部品を以下に示す。

- Hive カタログの ORC 設定。ブルームフィルターも使う場合はファイルにインデックスがあることと orc.bloom-filters.enabled を確認する。

公式資料

- [ORC Specification v1](https://orc.apache.org/specification/ORCv1/)
- [ORC Indexes](https://orc.apache.org/docs/indexes.html)
- [Trino object storage file formats](https://trino.io/docs/current/object-storage/file-formats.html)
- [Trino Hive connector](https://trino.io/docs/current/connector/hive.html)


### AWS 上の実行環境

この例では Trino の Helm チャートを EKS に配置し、EC2 ノード上で Coordinator と Worker の Pod を動かす。Hive Connector は AWS Glue Data Catalog をメタストアとして用い、S3 の ORC オブジェクトを読む。カタログ設定は connector.name=hive、hive.metastore=glue、fs.s3.enabled=true を指定する。Pod の IAM 権限、接続経路、Trino の管理と容量は別途構成する。EKS は Trino 本体をマネージドサービスとして提供するものではない。

| 役割 | 実装 |
| --- | --- |
| クエリ計画 | Trino Coordinator Pod |
| ファイルの読み取り | Trino Worker Pod |
| テーブル情報 | AWS Glue Data Catalog |
| 実行先 | EKS / EC2 ノードグループ |
| ファイル | Amazon S3 |

[Trino on Kubernetes](https://trino.io/docs/current/installation/kubernetes.html)、[Trino Hive connector](https://trino.io/docs/current/connector/hive.html)、[EKS managed node groups](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)。

AWS が EKS 制御プレーンと EC2・Glue・S3 基盤を運用し、利用者が Kubernetes API、ノード、Trino、カタログ、ファイルと権限を管理する。EKS 制御プレーンサーバーは直接操作しない。この構成は公式資料を組み合わせた代表例で、ネットワーク、Trino バージョンごとの索引利用と実際の読み取り量は未検証。
