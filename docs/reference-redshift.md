# Amazon Redshift のクラスター・マネージドストレージアーキテクチャ

## 1. 範囲
Amazon Redshift のプロビジョンドクラスターを、クライアント、リーダーノード、コンピュートノード、データベース、Redshift Managed Storage（RMS）の関係として示す。Redshift サービスはクラスターの設定、監視、バックアップ、パッチ適用を管理する。

Redshift Serverless は RPU で容量を指定する別の提供形態で、仕組みは「Amazon Redshift Serverless：RPU とスケーリング」に分ける。2026 年 11 月時点の AWS 資料では、RA3 と RG はいずれも RMS を使う。データレイクのクエリには、RA3 は Redshift Spectrum を使い、RG はクラスター自身の計算資源で動く統合エンジンを使う。この図は RA3 の例であり、RG での動作は検証していない。

出典 [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)

## 2. クラスター
図のような複数ノードの構成では、専用のリーダーノードがコンピュートノードとは別にある。単一ノードをサポートする構成では、同じノードがリーダーと計算の役割を兼ねる。クライアントはリーダーと通信し、コンピュートノードに直接接続しない。

出典 [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 3. リーダーノード
リーダーノードはクライアントとの通信を受け、SQLを解析して実行計画を作り、コンパイルした処理をコンピュートノードへ配布する。コンピュートノードから中間結果を受け、最終集約してクライアントへ返す。

出典 [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 4. コンピュートノードとスライス
コンピュートノードは割り当てられた処理を実行し、中間結果をリーダーノードへ返す。各ノードはスライスに分割され、テーブルの分散スタイルや分散キーに基づいてデータと処理を並列化する。

出典 [Architecture components of an Amazon Redshift data warehouse](https://docs.aws.amazon.com/prescriptive-guidance/latest/query-best-practices-redshift/data-warehouse-arch-components.html)

## 5. Redshift Managed Storage
RA3 と RG の RMS は AWS が管理する。ローカル SSD を高速なキャッシュに使い、長期の耐久ストレージには Amazon S3 を使う。計算とストレージの容量は独立に扱える。RMS の基盤として使われる S3 と、図の COPY で利用者が管理する着地バケットは別である。

出典 [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)

## 6. クエリの流れ
図は Client、Leader node、Compute node、Node slice、Database、Redshift Managed Storage、BI user の7ノードで、リーダーが計画を配布し、コンピュート側が並列処理して結果を戻す流れを表す。

出典 [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)・[Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)

## 7. 参考資料
- [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)
- [Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)
- [Architecture components of an Amazon Redshift data warehouse](https://docs.aws.amazon.com/prescriptive-guidance/latest/query-best-practices-redshift/data-warehouse-arch-components.html)

## 8. 実装例 Amazon Redshift RA3 のプライベートクラスター

プライベートサブネットのプロビジョンド RA3 クラスターに接続し、Amazon S3 から受注をロードする構成。

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| SQL client | VPC 接続済みの Amazon Redshift RSQL | Redshift クラスターの SQL エンドポイントに接続する。 |
| BI user | BI 担当者 | 集計済みの結果を参照する。 |
| クエリ計画・結果調整ノード | RA3 クラスターの Leader node | 実行計画を作り分散処理を調整する。 |
| 分散計算ノード・ノード内の並列処理単位 | RA3 コンピュートノードとスライス | 各ノード内の並列処理単位で計画の一部を実行する。 |
| 分析データベース・分離された管理ストレージ | Redshift データベースと Redshift Managed Storage | 論理データベースのテーブルを管理ストレージ上に保持する。 |

プライベート接続用のサブネットとセキュリティグループを設定する。S3 への COPY 経路を VPC 側で制御する場合は拡張 VPC ルーティングの到達先も構成する。図の計算ノードとスライスはプロビジョンドクラスターの例を示す。

この例は拡張 VPC ルーティングを有効にする。クラスターサブネットのルートテーブルに対応する S3 ゲートウェイエンドポイントを設け、同じリージョンの着地バケットへの経路とエンドポイントポリシーを設定する。SQL クライアントが `COPY` を送信し、クラスターに関連付けた IAM ロールで対象ファイルを読み取る。取り込んだテーブルは Redshift Managed Storage に保持する。

- [Redshift COPY と S3 VPC エンドポイント](https://docs.aws.amazon.com/redshift/latest/mgmt/enhanced-vpc-working-with-endpoints.html)
- [Redshift RSQL の接続](https://docs.aws.amazon.com/redshift/latest/mgmt/rsql-query-tool-starting-tool-connection.html)

出典 [Amazon Redshift provisioned clusters overview](https://docs.aws.amazon.com/redshift/latest/mgmt/overview.html)、[Data warehouse system architecture](https://docs.aws.amazon.com/redshift/latest/dg/c_high_level_system_architecture.html)、[Architecture components of an Amazon Redshift data warehouse](https://docs.aws.amazon.com/prescriptive-guidance/latest/query-best-practices-redshift/data-warehouse-arch-components.html)、[VPC 内の Redshift リソース](https://docs.aws.amazon.com/redshift/latest/mgmt/managing-clusters-vpc.html)、[Enhanced VPC routing](https://docs.aws.amazon.com/redshift/latest/mgmt/enhanced-vpc-enabling-cluster.html)

この図は独立したリーダーノードを持つ 2 台以上のコンピュートノードを前提とする。AWS が Redshift ノードと管理ストレージの基盤を運用し、利用者は SQL、ノードタイプ・台数、ネットワーク、データ、IAM と DB 権限を設定する。クライアントはリーダーを通じて SQL を実行し、内部ノードに直接ログインする想定ではない。RMS はサービスの管理ストレージであり、利用者の S3 バケットとは別である。公式資料を組み合わせた代表構成であり、実際の接続方式や性能は未検証。
