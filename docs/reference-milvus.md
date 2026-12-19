# Milvus の概要（層構成・セグメント・インデックス・整合性・デプロイ）

## 1. 概要

Milvus はベクトルを保存して類似検索を行うオープンソースのデータベースである。リポジトリの README は Apache 2.0 ライセンスで配布され、LF AI & Data Foundation 配下のプロジェクトで、Zilliz が主な貢献者と記す。デプロイの形は 3 つあり、Milvus Lite（pip で入れてファイルから動かす）、Standalone（1 台）、Distributed（Kubernetes 前提の分散構成）である。Zilliz Cloud（Serverless・Dedicated・BYOC）は別のマネージドサービスで、この資料の対象外とする。2026 年 11 月時点の公式資料に基づく。

- [Milvus repository](https://github.com/milvus-io/milvus)
- [Milvus release notes](https://milvus.io/docs/release_notes.md)（取得日 2026年11月28日。コーディネーターと Streaming Service の記述の確認）
- [Milvus architecture overview（v2.5.x）](https://milvus.io/docs/v2.5.x/architecture_overview.md)（取得日 2026年11月28日。層の名前のみで個別の部品名なし）
- [Milvus Main Components（v2.5.x）](https://milvus.io/docs/v2.5.x/main_components.md)（取得日 2026年11月28日。旧構成のコーディネーターとワーカーの名前の確認）
- [Milvus 2.6 release notes](https://milvus.io/docs/v2.6.x/release_notes.md)

## 2. 四つの層

アーキテクチャはアクセス層、コーディネーター、ワーカーノード、ストレージ層の 4 層で、データプレーンと制御プレーンを分け、層ごとにスケールと復旧ができる。

- アクセス層：ステートレスな Proxy がクライアントの接続先になり、要求の検証と中間結果の集約を行う。
- コーディネーター：Milvus 2.6 からは MixCoord に統合され、クラスタで有効なものは 1 つ。DDL・DCL・TSO、ストリーミングの割り当て、クエリのトポロジーとビュー、セグメント管理を担う。
- ワーカーノード：ステートレスで、コーディネーターの指示に従う。ストリーミングノードはシャード単位で WAL 上の一貫性と復旧を受け持ち、growing データへの検索に答え、growing を sealed に変換する。クエリノードはオブジェクトストレージから履歴データを読み込んで検索に答える。データノードは compaction とインデックス構築を行う。
- ストレージ層：メタストレージ（資料に載る実装は etcd）、WAL ストレージ（Woodpecker、Pulsar、Kafka）、オブジェクトストレージ（MinIO、AWS S3、Azure Blob Storage）。Woodpecker にはローカルストレージを使う構成と、オブジェクトストレージへ直接書く構成がある。

v2.5.x の Main Components ページは RootCoord・QueryCoord・DataCoord と QueryNode・IndexNode・DataNode を挙げる。2.6 で RootCoord・QueryCoord・DataCoord は MixCoord に統合され、StreamingNode が導入された。IndexNode と旧 DataNode は DataNode に統合され、データを永続化する役割は StreamingNode へ移った。リリースノートの 3.0.x にも MixCoord と Streaming Service の修正項目があるが、導入版は 2.6 である。

- [Milvus architecture overview](https://milvus.io/docs/architecture_overview.md)

## 3. セグメント

データはセグメント単位で扱う。Proxy は書き込みを担当の StreamingNode に渡し、StreamingNode が WAL に追記する。growing セグメントは sealed になる前でも検索対象になるが、書き込んだ内容が見える時点は整合性レベルで決まる。セグメントを締める条件にはサイズやアイドル時間などがあり、StreamingNode がデータをオブジェクトストレージへ書き出す。DataNode は sealed セグメントの compaction とインデックス構築を担当する。検索時は StreamingNode が growing を検索し、sealed の検索を QueryNode に振り分ける。StreamingNode が結果をまとめ、Proxy がシャード間の部分結果を集約する。Milvus 2.6.4 以降は、QueryNode が先にメタデータを読み、フィールドデータやインデックスを必要時に取得する階層型ストレージを利用できる。キャッシュミス時は追加の読み込みが発生する。

- [Milvus architecture overview](https://milvus.io/docs/architecture_overview.md)

## 4. インデックス

メモリ上のインデックスとして、浮動小数点ベクトルに FLAT、IVF_FLAT、IVF_PQ、IVF_SQ8、HNSW 系、SCANN、バイナリに BIN_FLAT と BIN_IVF_FLAT、スパースに SPARSE_INVERTED_INDEX がある。現在の公式資料では浮動小数点の指標に L2、内積、COSINE が含まれる。バイナリは JACCARD と HAMMING、スパースが内積と BM25。ベクトルフィールドごとにインデックスは 1 種類で、変更すると古いものは削除される。取得したページは非推奨と表示され、最新の説明は別ページを参照とされていた。DiskANN などディスク上のインデックスと、データノードでの構築手順は未確認。

- [Milvus in-memory index](https://milvus.io/docs/index.md)
- [Milvus metrics](https://milvus.io/docs/metric.md)

## 5. 整合性レベル

Strong、Bounded staleness（既定）、Session、Eventually の 4 段階がある。内部では GuaranteeTs を使い、クエリノードが検索を実行してよい時点を決める。Strong は最新のシステム時刻まで待つ。Bounded は少し古い時刻でよく、Session は自分の最新の書き込みの時刻を使い、Eventually は確認を省く。TSO の仕組みと WAL による耐久性の詳細は、このページに記載がなく未確認。

- [Milvus consistency level](https://milvus.io/docs/consistency.md)

## 6. デプロイ

Milvus Operator は Kubernetes 上にコンポーネントと依存（etcd、MinIO）を配置する。ここでは Woodpecker とオブジェクトストレージを使うクラスタ用サンプル `milvus_cluster_woodpecker.yaml` を選ぶ。このサンプルには StreamingNode と MixCoord が含まれる。Standalone と分散構成で WAL の既定や選択肢は異なるため、対象の版と配布方法を確認する。前提は Kubernetes クラスタと StorageClass。リソースの種類は `Milvus`（`milvus.io/v1alpha1`）で、`kubectl get milvus` で状態を確認する。

- [Install Milvus cluster with Milvus Operator](https://milvus.io/docs/install_cluster-milvusoperator.md)
- [Woodpecker with Milvus Operator](https://milvus.io/docs/v2.6.x/use-woodpecker.md)

## 7. 実装例：自前の Kubernetes 上のクラスタ（Milvus Operator）

| 機能 | 具体的な担い手 |
| --- | --- |
| クライアント | pymilvus などの SDK |
| Proxy | Milvus Proxy の Pod |
| コーディネーター | Mix Coordinator の Pod |
| ストリーミング・growing セグメント | Streaming Node の Pod |
| 履歴データの検索 | Query Node の Pod |
| compaction・索引構築 | Data Node の Pod |
| メタストレージ | etcd |
| WAL | Woodpecker（オブジェクトストレージへ書く） |
| オブジェクトストレージ | MinIO |

利用者が自前の Kubernetes クラスタで Milvus と依存を運用する構成。Operator のサンプルと概要ページを組み合わせた代表例であり、導入事例や動作検証済みの構成ではない。Woodpecker から MinIO への保存は「オブジェクトストレージへ直接書く」という説明に基づく。Pod の台数、ネットワーク、認証、TLS は未確認。Zilliz Cloud など商用のマネージド版は実装例に含めない。
