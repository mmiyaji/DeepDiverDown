# Iceberg の分散スキャン：データ分散とファイル取得

## 1. 目的と前提

Iceberg テーブルを Trino や Spark などの分散 SQL エンジンで検索するとき、性能を左右するのは「どのファイルを読まずに済ませるか（データ分散と絞り込み）」と「残ったファイルをどう分けて並列に取りに行くか（ファイル取得）」の二つである。このリファレンスでは、`events` テーブル（`day(event_ts)` と `bucket(16, user_id)` でパーティション化）を例に、コーディネーターがメタデータで読み取り計画を作り、Worker がオブジェクトストレージから並列に範囲取得する流れを追う。削減できる読み取り量はエンジンの実装と実際のファイル・クエリに依存する。

ファイル数、Worker 数、Split サイズ、統計の有無はエンジン設定やテーブル生成条件に依存する。図中の数（6 分割、同時 4 Task など）は説明用の例であり、実環境の値を主張しない。出典 [Iceberg Specification](https://iceberg.apache.org/spec/)

## 2. データ分散：隠しパーティションと変換

Iceberg はパーティション値を利用者に列として書かせず、`day(event_ts)`、`bucket(N, user_id)`、`truncate` などの変換（transform）でソース列から導出する（隠しパーティショニング）。そのため `WHERE event_ts >= TIMESTAMP '...'` のように元の列で書いた述語からも、エンジンがパーティション述語を導出してプルーニングできる。

`bucket` はハッシュで異なるキーを複数の bucket に振り分ける。同じキーは同じ bucket に入るため、単一のホットキーは分散できず、件数の均等化も保証しない。等値検索（`user_id = 42`）では対象の bucket に絞れるが、範囲検索に bucket の順序を使うことはできない。パーティション仕様は進化（partition evolution）でき、古い仕様で書かれたファイルと新しい仕様のファイルは、それぞれの仕様に従って絞り込まれる。出典 [Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/)、[Iceberg Specification - Partition Transforms](https://iceberg.apache.org/spec/#partition-transforms)

## 3. 3 段階のメタデータ・プルーニング

読み取り計画は、ストレージのディレクトリ一覧（LIST）ではなく、メタデータの木をたどって作る。

以下は Avro の Manifest List を使う format v2・v3 のスナップショットを例にした流れである。v1 では Manifest List は任意で、無ければスナップショットが Manifest を直接列挙する。v4 の新規スナップショットは Manifest List の代わりに root manifest を使う。

1. **Manifest List**：スナップショットが参照する Manifest ごとに、パーティション列の要約（下限・上限、null の有無）を持つ。述語と重ならない Manifest は開かずに丸ごと除外する。
2. **Manifest**：データファイルごとのパーティション値と、列ごとの下限・上限、値数、null 数などの統計を持つ。これで述語に合わないデータファイルを除外する。
3. **データファイル内**：Parquet の Row Group 統計やページ索引などで、ファイル内の不要な範囲を読み飛ばす（エンジンとファイル生成条件に依存）。

1 と 2 はコーディネーター側のメタデータ処理であり、オブジェクトストレージへの LIST を避けられることが大規模テーブルでの計画時間の差になる。述語列でのソートは列統計の値域を狭め、2 と 3 の効果を高めることがある。ソートされていなくても、統計で対象外と分かるファイルや範囲は除外できる（[ソートとプルーニング](reference-sorting-pruning.md) 参照）。出典 [Iceberg Specification - Manifests](https://iceberg.apache.org/spec/#manifests)、[Iceberg Performance](https://iceberg.apache.org/docs/latest/performance/)

## 4. Delete ファイルの取り込み

format v2 では、位置削除（ファイルパスと行位置）や等値削除（列値の一致）を、データファイルを書き換えずに記録できる。v3 の新規の位置削除は削除ベクトル（Puffin ファイル内のビットマップ）で記録し、v2 方式の位置削除ファイルは新規に書かない。v2 から更新した表に残る位置削除ファイルは引き続き読める。v3 では等値削除も使える。計画時に、各データファイルに適用する削除情報をスキャンタスクに含め、Worker は読みながら削除行を除く。削除情報が増えて突き合わせの負荷が高くなった場合は、コンパクションで軽減できる。出典 [Iceberg Specification - Row-level Deletes](https://iceberg.apache.org/spec/#row-level-deletes)

## 5. Split への分割と Worker への割り当て

残ったデータファイル（と対応する削除情報）から、スキャンタスク（Split）を作る。Manifest の `split_offsets`（Parquet の Row Group 境界など）は任意であり、エンジンは利用可能な境界や設定に応じて大きいファイルを分割し、小さいファイルをまとめることがある。Spark の Iceberg 読み取りでは `read.split.target-size`（既定 128 MB）や、1 ファイルを開く固定コストの見積もり `read.split.open-file-cost`（既定 4 MB）がまとめ方に影響する。Trino で Split の生成と配布が順次進む場合は、すべての Split の計画を待たずに読み取りを始められる。

オブジェクトストレージではデータの置き場所と計算ノードが分離しているため、HDFS のような「データのあるノードで処理する」局所性はほぼ前提にならない。どの Worker もどのファイルでも読めるので、割り当ては主に負荷の均等化で決まる。出典 [Iceberg Configuration - Read properties](https://iceberg.apache.org/docs/latest/configuration/#read-properties)、[Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)

## 6. ファイル取得：範囲 GET と列の読み飛ばし

Parquet リーダーは、ファイル末尾のフッター（スキーマ、Row Group と列チャンクの位置、統計）を使い、読み飛ばせない Row Group の必要な列を範囲 GET で取得できる（列投影）。辞書エンコーディングされた列では、値を復号するために辞書ページも必要になる。実際の取得範囲と削減量は、投影する列・使える統計・リーダーの実装に依存し、ファイル全体を取得しないとは限らない。Manifest のファイルサイズを使えば、末尾の位置を知るための問い合わせを省ける実装もある。細かい範囲 GET の往復待ちを減らすために、近い範囲の結合やフッターのキャッシュを使うエンジンもある。出典 [Apache Parquet - File Format](https://parquet.apache.org/docs/file-format/)、[Apache Parquet - Encodings](https://parquet.apache.org/docs/file-format/data-pages/encodings/)

## 7. 性能を壊すもの

- **小さなファイルが多い**：Manifest が肥大して計画が遅くなり、ファイルごとのオープンとフッター読み取りが積み上がる。コンパクション（`rewrite_data_files`）でまとめる。
- **Manifest の断片化**：コミットごとに Manifest が増えると、計画時に読むメタデータが増える。`rewrite_manifests` で整理する。
- **統計が効かない並び**：述語列の値域が広く重なると、ファイルや範囲を除外しにくい。ソートで値域が狭くなることはあるが、未ソートでも統計が対象外と示す範囲は除外できる。
- **偏った分散**：パーティションや bucket の偏りで一部の Split が大きいと、遅い Task が全体の完了を決める（[シャッフルとスキュー](reference-shuffle-skew.md) 参照）。

出典 [Iceberg Maintenance](https://iceberg.apache.org/docs/latest/maintenance/)

## 8. シナリオの見方

- `pruned-scan`：日付とユーザーで絞った検索。Manifest List → Manifest → Split → 並列の範囲 GET までを順に追う。
- `delete-merge`：Delete ファイルがあるテーブルの読み取り。計画時の対応づけと Worker 側の除外を追う。
- `small-files`：小さなファイルが多い場合に、計画とファイル取得の両方でコストが増える様子を追う。

## 9. 物理ファイルの配置

Iceberg テーブルの実体は、オブジェクトストレージ上のテーブル位置（例 `s3://lake/db/events/`）の下にある 2 種類のファイル群である。

表は Avro の Manifest List と位置削除ファイルを使う format v2 の配置例である。

| パス（テーブル位置からの相対パス） | ファイルの役割 |
| --- | --- |
| `metadata/00042-<uuid>.metadata.json` | テーブルメタデータ（JSON。gzip 圧縮も可） |
| `metadata/snap-<snapshot-id>-<uuid>.avro` | Avro 形式の Manifest List |
| `metadata/<uuid>-m0.avro` | Avro 形式の Manifest |
| `data/event_ts_day=2026-11-01/user_id_bucket=7/00000-12-<uuid>.parquet` | データファイル |
| `data/event_ts_day=2026-11-01/user_id_bucket=7/00001-12-<uuid>-deletes.parquet` | 位置削除ファイル |

- データファイルの場所は Manifest に**完全パスで記録**される。ディレクトリ名のパーティション表記は人が見るための慣習で、読み取りはこのパスを使わず、ディレクトリを LIST しない。そのためパーティション仕様を変えても既存ファイルを移動する必要がない。
- `write.object-storage.enabled=true` は、オブジェクトパスにハッシュを含めて複数のプレフィックスへ分散するレイアウトを使う。S3 のプレフィックスごとのリクエストレートはスケーリングの目安であり、固定上限ではない。プレフィックス分散は負荷集中を緩和し得るが、急な負荷増加の際にスロットリングが発生しないことは保証しない。出典 [Amazon S3 performance guidance](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html)
- コミットは新しい `metadata.json` を書き、カタログのポインタを差し替えることで行う。既存のデータファイルは書き換えない（イミュータブル）ので、読み手は古いスナップショットのファイルを読み続けられる。

出典 [Iceberg Specification - File System Operations](https://iceberg.apache.org/spec/#file-system-operations)、[Iceberg AWS - Object Store File Layout](https://iceberg.apache.org/docs/latest/aws/#object-store-file-layout)

## 10. ファイル形式：メタデータは Avro、データは Parquet

| 層 | 形式 | 理由 |
|---|---|---|
| テーブルメタデータ | JSON | 小さく、コミットのたびに丸ごと書き直す |
| Manifest List / Manifest | Avro（行指向） | 1 エントリ＝1 ファイルの記録を順に読み、統計で除外するため全列を使う。スキーマ付きで進化に強い |
| データファイル | Parquet（既定）／ORC／Avro | 分析は少数の列を大量の行で読むため、列指向の Parquet・ORC が基本。Avro はストリーミングの書き込みなど行単位で扱う用途 |
| Delete ファイル | データと同じ形式／削除ベクトルは Puffin | 位置削除はファイルパスと行位置の列を持つ |

**Parquet の内部構造**は、ファイル → Row Group（行の塊、既定 128 MB 目安：`write.parquet.row-group-size-bytes`）→ 列チャンク → ページ（既定 1 MB 目安：`write.parquet.page-size-bytes`）の入れ子で、末尾のフッターに全 Row Group・列チャンクの位置と、記録されていれば統計が入る。§6 の列投影による範囲 GET はこの構造を利用する。Row Group の境界は任意の `split_offsets` として記録できる。これを分割に使う場合、大きな Row Group は並列度を制限し得る一方、小さな Row Group は統計やフッターの量を増やす。

**Avro** はブロック単位で書かれ、ブロック間に同期マーカー（sync marker）がある。途中のバイト位置から読み始めても次のマーカーで同期できるので、分割して並列に読める。

出典 [Iceberg Specification - File Formats](https://iceberg.apache.org/spec/#appendix-a-format-specific-requirements)、[Apache Parquet - File Format](https://parquet.apache.org/docs/file-format/)、[Apache Avro Specification - Object Container Files](https://avro.apache.org/docs/current/specification/#object-container-files)

## 11. エンコーディングと圧縮

Parquet の列データは、まず**エンコーディング**（値の表現を詰める）、次に**圧縮コーデック**（バイト列を縮める）の 2 段で小さくなる。

- **エンコーディング**：値の種類が少ない列は辞書エンコーディング（値を辞書番号に置換）と RLE／ビットパッキング、単調に増える整数や時刻は差分エンコーディング（DELTA_BINARY_PACKED）が効く。ソートして書くと同じ値や近い値が並び、エンコーディングと統計の両方が効きやすくなる。
- **圧縮コーデック**：Iceberg の Parquet 書き込みの既定は **zstd**（`write.parquet.compression-codec`。1.4 以降。以前は gzip）。ほかに snappy・lz4（速いが縮みは小さい）、gzip（縮むが遅い）、無圧縮を選べる。Avro は `write.avro.compression-codec`（既定 gzip）、メタデータ JSON は `write.metadata.compression-codec`（none／gzip）で指定する。
- **圧縮の単位はページ**（Avro はブロック）。ファイル全体を一つの gzip にするわけではないので、圧縮しても列チャンク単位の範囲 GET と Row Group 単位の分割はそのまま使える。CSV を丸ごと gzip した場合のように「分割できない」問題は起きない。
- **トレードオフ**：高い圧縮率は転送バイト数を減らし得るが、圧縮・解凍の CPU コストはコーデックと設定によって異なる。転送と CPU のどちらが支配的かはワークロードによるため、zstd などの効果は実際の読み取りで確認する。

出典 [Iceberg Configuration - Write properties](https://iceberg.apache.org/docs/latest/configuration/#write-properties)、[Apache Parquet - Encodings](https://parquet.apache.org/docs/file-format/data-pages/encodings/)、[Apache Parquet - Compression](https://parquet.apache.org/docs/file-format/data-pages/compression/)

## 12. 物理読み取りシナリオの見方

`physical-read` では、Avro の Manifest からデータファイルの完全パスとサイズを得て、Parquet のフッター→Row Group→列チャンク（zstd 圧縮のページ）を範囲 GET し、Worker が解凍・デコードするまでを追う。

## 13. 実装例：Trino・Iceberg REST カタログ・S3

Trino が REST カタログを介して Iceberg の events テーブルを解決し、S3 上のメタデータと Parquet ファイルを分散して読む例。削除ファイルと形式のサポートは利用する Trino と Iceberg の組み合わせで確認する。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| SQL の利用者 | Trino CLI の SQL クライアント | イベント時刻と利用者 ID の条件を Coordinator に送る。 |
| SQL とファイル範囲の計画、読み取り範囲の割当待ち | Trino Coordinator と Iceberg Split 管理 | スナップショットの情報から読み取り単位を計画し Worker に割り当てる。 |
| Manifest List、Manifests、Delete Files、metadata.json、Data Files (Parquet) | S3 上の Iceberg メタデータとデータ | metadata.json、マニフェスト、データファイル、該当する削除ファイルを管理されたパスに持つ。 |
| 分散タスクの実行、Parquet の列データ読取 | Trino Worker の Iceberg Task と Parquet Reader | 担当範囲から必要な列を読み、該当する削除条件をクエリ処理で適用する。 |

実装で加わる部品を以下に示す。

- Iceberg REST カタログ。テーブルの解決に必要なカタログ API を提供し、Trino 側で接続先を設定する。

公式資料

- [Apache Iceberg Specification](https://iceberg.apache.org/spec/)
- [Iceberg Partitioning](https://iceberg.apache.org/docs/latest/partitioning/)
- [Iceberg Performance](https://iceberg.apache.org/docs/latest/performance/)
- [Iceberg Configuration](https://iceberg.apache.org/docs/latest/configuration/)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Apache Parquet File Format](https://parquet.apache.org/docs/file-format/)
- [Apache Avro Specification](https://avro.apache.org/docs/current/specification/)
- [Iceberg AWS - Object Store File Layout](https://iceberg.apache.org/docs/latest/aws/#object-store-file-layout)
- [Trino S3 file system support](https://trino.io/docs/current/object-storage/file-system-s3.html)

## 14. 実装例：AWS（Trino on EKS・Glue・S3）

Amazon EKS のマネージドノードグループに Amazon EC2 を使い、Trino の Helm チャートで Coordinator と Worker の Pod を配備する。AWS が EKS のコントロールプレーンとノードグループを管理し、利用者が Trino の構成とバージョンを管理する。

| 機能 | 担い手 |
| --- | --- |
| SQL の受け付け、メタデータの絞り込み、Split の計画 | Trino Coordinator Pod |
| Split の実行、Parquet と削除ファイルの読み取り | Trino Worker Pods |
| テーブル名と現在のメタデータ位置の解決 | AWS Glue Data Catalog |
| メタデータ JSON、マニフェスト、データファイル、削除ファイル | Amazon S3 |

Trino の Iceberg Connector に `iceberg.catalog.type=glue` と `fs.s3.enabled=true` を設定し、Glue と S3 に必要な権限を Pod に付与する。ここでは Iceberg format version 2 の Parquet テーブルを使う。Split の計画とファイル取得は Trino が行う。

- [Trino on Kubernetes with Helm](https://trino.io/docs/current/installation/kubernetes.html)
- [Trino Iceberg connector](https://trino.io/docs/current/connector/iceberg.html)
- [Trino native S3 file system](https://trino.io/docs/current/object-storage/file-system-s3.html)
- [EKS マネージドノードグループ](https://docs.aws.amazon.com/eks/latest/userguide/managed-node-groups.html)

REST カタログ例は利用者管理の Linux ホストで Trino Coordinator と Worker、別ホストで REST カタログを実行する。カタログの製品、永続バックエンドと認証方式は未指定である。AWS 例は AWS が EKS 制御プレーン・EC2・Glue・S3 の基盤を運用し、利用者が Kubernetes API、ノード、Trino、カタログと権限を管理する。内部制御プレーンサーバーは直接操作しない。いずれも公式資料を組み合わせた代表例で、ネットワーク、削除形式、バージョンと実動作は未検証。

- [Trino deployment](https://trino.io/docs/current/installation/deployment.html)
