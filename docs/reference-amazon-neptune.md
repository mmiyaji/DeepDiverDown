# Amazon Neptune の基本アーキテクチャ

## 1. 概要

Amazon Neptune は AWS のフルマネージドなグラフデータベースである。プロパティグラフ（openCypher、Gremlin）と RDF（SPARQL）を扱い、1 つのクラスターにライター 1 台とリーダー最大 15 台が接続する。データは 3 つの AZ にまたがるクラスターボリュームに置く。2026 年 11 月時点の公式資料に基づく。

[What Is Amazon Neptune?](https://docs.aws.amazon.com/neptune/latest/userguide/intro.html)

## 2. データモデルとクエリ言語

プロパティグラフは openCypher と Gremlin の両方で同じグラフにアクセスできる。W3C の RDF モデルは SPARQL でアクセスする。内部の基本単位は subject・predicate・object・graph の 4 つ組（クアッド）で、graph の位置は RDF では名前付きグラフの識別子、Gremlin ではエッジ ID に使う。プロパティグラフと RDF を同じグラフで混在させられるかは今回の資料で未確認。

[Neptune Graph Data Model](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-data-model.html)

## 3. ライターとリーダー

クラスターはプライマリ DB インスタンス（ライター）1 台と、読み取り専用のリードレプリカ（リーダー）最大 15 台で構成する。書き込みはすべてライターが調整し、ライターは読み取りも受ける。全インスタンスが同じボリュームを共有するため、リーダーの複製遅延は通常 100 ミリ秒よりかなり短いが、書き込み量が多いと長くなることがある。保証値ではない。ライターが落ちるとリーダーの 1 台へ自動フェイルオーバーする。リーダーがない場合は、ライターの再作成までクラスターが使えない。クエリスレッド数は vCPU の 2 倍で、待ち行列は DB インスタンスあたり最大 8,192 件と資料に記載される。

[DB Clusters and Instances](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-db-clusters.html)

## 4. エンドポイント

クラスターエンドポイントは現在のライターに接続する。複数のリーダーがある場合、リーダーエンドポイントは DNS で接続先を切り替える。確立済みの接続のクエリは同じホストに送られる。リードレプリカがない単一インスタンス構成ではリーダーエンドポイントもライターに接続する。インスタンス別エンドポイントのほか、プロビジョンドクラスターでは最大 5 つのカスタムエンドポイントを作れる。ポートの例は 8182。

[Neptune endpoints](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-endpoints.html)

## 5. クラスターボリューム

データは NVMe SSD ベースの単一の仮想ボリューム（クラスターボリューム）に置く。1 つの AWS リージョン内の 3 つの AZ にコピーを持ち、最大 128 TiB（中国リージョンと GovCloud は 64 TiB）まで拡張する。書き込みは 6 つのコピーのうち 4 つが応答した時点で永続化とみなす。ディスク障害はバックグラウンドで自己修復する。連続バックアップは S3 に取る。保存時の暗号化は AWS KMS の鍵で行い、ネットワークは VPC で分離する。ボリュームの内部構成は利用者から直接操作できない。セグメントの大きさなど内部の詳細は未確認。

[Storage, reliability and availability](https://docs.aws.amazon.com/neptune/latest/userguide/feature-overview-storage.html)

## 6. Neptune Analytics との違い

Neptune Database はクラスターボリュームに永続化し、プロパティグラフは openCypher または Gremlin、RDF は SPARQL のみで参照する。Neptune Analytics は別サービスで、S3 または Neptune Database からデータを読み込み、グラフアルゴリズムやベクトル検索を実行する。クエリ言語は openCypher のみ。プロビジョンドグラフのメモリ容量は作成・更新時に m-NCU で指定する。一時利用向けの Graph Sessions の計算料金は稼働中の s-NCU 時間で計算する。この図の構成と性能は未検証。

[Neptune Analytics vs Neptune Database](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/neptune-analytics-vs-neptune-database.html)

[Neptune Analytics Features](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/neptune-analytics-features.html)

## 7. 提供状況

調査時点の AWS 公式一覧では、Neptune Database のサービスエンドポイントに東京（ap-northeast-1）と大阪（ap-northeast-3）がある。Neptune Analytics のプロビジョンドグラフは東京・大阪の両方に掲載され、Graph Sessions の一覧に掲載されるのはこの 2 リージョンでは東京のみ。機能ごとの提供範囲は異なるため、配備時に各公式一覧を確認する。Serverless と Global Database の提供範囲はこの例では検証していない。

[Amazon Neptune endpoints and quotas](https://docs.aws.amazon.com/general/latest/gr/neptune.html)

[Neptune Analytics regional availability](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/analytics-limits.html)

[Neptune Database query queue limits](https://docs.aws.amazon.com/neptune/latest/userguide/access-graph-queuing.html)

## 8. 実装例：AWS 上の Neptune Database クラスター

| 機能 | 具体的な担い手 |
| --- | --- |
| アプリ | 利用者のアプリケーション（Gremlin・openCypher・SPARQL クライアント） |
| 書き込み | ライター（プライマリ DB インスタンス）とクラスターエンドポイント |
| 読み取り | リーダー（リードレプリカ）とリーダーエンドポイント |
| 保存 | クラスターボリューム（3 AZ、6 コピー） |
| バックアップ | S3 への連続バックアップ |
| 分析 | Neptune Analytics のグラフ |

代表的な構成であり、導入事例や動作検証済みの構成ではない。ノード数、インスタンスクラス、VPC・サブネットの構成は未確認。

- [Neptune Analytics graph types](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/gettingStarted-graph-types.html)
- [Neptune Analytics query languages](https://docs.aws.amazon.com/neptune-analytics/latest/userguide/query.html)
