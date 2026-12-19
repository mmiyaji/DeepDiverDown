# ベクトルデータベースの違い

自前運用型（OSS・ソース公開）

| 観点 | Qdrant | Milvus | Weaviate |
| --- | --- | --- | --- |
| 特徴 | **属性条件つきの類似検索**。ベクトルと属性をコレクションに保存する | **層を分けた分散構成**。アクセス層・コーディネーター・ワーカー・ストレージの 4 層で、層ごとに拡張・復旧できる | **ベクトル検索と BM25 のハイブリッド検索**。Go 製で、REST・gRPC・GraphQL を持つ |
| データモデル・実行モデル | コレクションにベクトルと属性を登録する。データと索引は **セグメント** に整理される | データは **セグメント** 単位。書き込み直後は growing、容量に達すると sealed になる。ベクトルフィールドごとに索引は 1 種類 | コレクションはスキーマを共有するオブジェクトの集合。1 コレクションに **名前付きベクトルを複数** 置ける。データはシャードに分かれ、シャードごとにベクトル索引・転置索引・オブジェクトストアを持つ |
| 索引と検索の方式 | 属性条件つきの近傍探索。密ベクトルには HNSW を使い、疎ベクトルと属性（payload）の索引は別に設定できる | FLAT、IVF 系、HNSW 系、SCANN、バイナリ用、スパース用（`SPARSE_INVERTED_INDEX`）。検索尺度はベクトルの種類と索引による。L2・内積・COSINE などがあり、対応する構成ではディスク索引 DISKANN も選べる | **HNSW**、flat、dynamic（実験的）、HFresh（v1.36 以降）。量子化の詳細は未確認 |
| 一貫性・耐久性 | 分散構成では読み取り時に複数のレプリカの結果を照合できる。書き込みの確認に必要なレプリカ数はコレクション設定で調整する | 4 段階（Strong、Bounded staleness、Session、Eventually）。既定は **Bounded staleness**。WAL は Woodpecker・Pulsar・Kafka。耐久性の詳細は未確認 | データ複製は **リーダーレス**。一貫性は ONE・QUORUM・ALL。メタデータは v1.25 以降 **Raft**。設定により可用性と一貫性のバランスが変わる |
| 拡張のしかた | 複製とシャードを運用要件に合わせる。手順は未確認 | ワーカーノードがステートレスで、層ごとにスケールする。台数の目安は未確認 | シャーディング（v1.8 から）と複製を組み合わせる。複製係数はノード数と同じでなくてよい |
| 運用の形態 | 自己運用。例は EKS 上の **Helm チャート** + EBS。Qdrant Cloud は別のマネージド提供形態で、この構成例の対象外 | Milvus Lite、Standalone、Distributed（Kubernetes 前提）。分散は **Milvus Operator** で配置する。Zilliz Cloud は別サービスで対象外 | Docker Compose、Kubernetes（Helm）、Weaviate Cloud、AWS・GCP のマーケットプレイス。ネイティブの Windows は非対応 |
| 得意な用途 | 属性で絞りながら近傍を探す検索 | 履歴データと直近の書き込みを分けて検索する構成 | キーワード検索とベクトル検索を併用する検索。テナントごとにシャードを分けるマルチテナント |
| 注意点 | 分散モードを有効にするだけでは **データは複製されない**。複製係数と配置は別に確認する | 依存に etcd と オブジェクトストレージが要る。コーディネーターの旧来の呼び名と版差は **未確認** | cross-reference は問い合わせを遅くしうる。読み出し時の修復と非同期複製は **リリースや設定で異なる**。`wl/` フォルダーは商用ライセンス |
| ライセンス | Apache-2.0 | Apache 2.0 | BSD-3-Clause（Community Edition）。`wl/` は商用 |

内容は 2026 年 11 月時点の公式資料に基づく。確認できなかった点は「未確認」と書く。

## 選び方

- 属性条件つきの類似検索を、自前で運用する → **Qdrant**
- Kubernetes 上で層ごとに拡張する分散構成にする → **Milvus**
- 段階に合わせて配置形態を選ぶ。Lite / Standalone から Distributed への切り替えは、オンライン拡張ではなく移行として計画する → **Milvus**（Lite・Standalone・Distributed）
- BM25 とベクトル検索を併用する → **Weaviate**
- テナントごとにデータを分ける → **Weaviate**

## 公式資料

- [Qdrant architecture](https://qdrant.tech/documentation/overview/)
- [Qdrant GitHub](https://github.com/qdrant/qdrant)
- [Qdrant installation and storage requirements](https://qdrant.tech/documentation/install/)
- [Milvus repository](https://github.com/milvus-io/milvus)
- [Milvus architecture overview](https://milvus.io/docs/architecture_overview.md)
- [Milvus in-memory index](https://milvus.io/docs/index.md)
- [Milvus consistency level](https://milvus.io/docs/consistency.md)
- [Install Milvus cluster with Milvus Operator](https://milvus.io/docs/install_cluster-milvusoperator.md)
- [Weaviate (GitHub)](https://github.com/weaviate/weaviate)
- [Weaviate deployment](https://docs.weaviate.io/deploy)
- [Weaviate data structure](https://docs.weaviate.io/weaviate/concepts/data)
- [Weaviate replication architecture](https://docs.weaviate.io/weaviate/concepts/replication-architecture)
- [Weaviate vector index](https://docs.weaviate.io/weaviate/concepts/vector-index)
- [Qdrant indexing](https://qdrant.tech/documentation/manage-data/indexing/)
- [Qdrant consistency guarantees](https://qdrant.tech/documentation/scaling/consistency-guarantees/)
- [Qdrant distributed deployment](https://qdrant.tech/documentation/scaling/distributed_deployment/)
- [Milvus on-disk indexes](https://milvus.io/docs/disk_index.md)
- [Milvus deployment modes](https://milvus.io/docs/main_components.md)
- [Weaviate asynchronous replication](https://docs.weaviate.io/deploy/configuration/async-rep)
