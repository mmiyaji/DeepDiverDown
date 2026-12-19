# Azure Data Factory：Mapping Data Flow の実行

## 1. 対象

Azure Data Factory の Mapping Data Flow を対象とし、パイプラインで管理 Spark がソースから変換、シンクまでを実行する流れを示す。Azure IR のコンピューティング設定、クラスターの起動と TTL を含む。Fabric の Dataflow Gen2 にも Spark ベースの Mapping Data Flow 変換があるが、Fabric の実行・接続構成はこの図の対象外である。

## 2. Data Flow アクティビティ

Data Flow アクティビティはパイプラインに置き、実行する Data Flow の定義と、使う Azure IR を指定する。Data Flow の定義は、ソース、変換、シンクをつないだグラフである。

## 3. Azure IR のコンピューティング設定

Azure IR に、コンピューティングの種類、コア数、TTL（Time to live）を設定する。この設定が、実行に使う Spark クラスターの規模と、クラスターを実行後に保持する時間を決める。

## 4. Spark クラスターの起動と再利用

ADF は Data Flow の実行時に、Azure IR の設定で Spark クラスターを用意する。クラスターは ADF が管理し、利用者は内部のホストへ直接アクセスしない。TTL を設定すると、連続して順番に実行する Data Flow でウォームコンピューティングを再利用できる場合がある。各アクティビティは独立し、実行ごとに新しい Spark コンテキストを使う。並行する Data Flow アクティビティは個別の Spark クラスターで動く。具体的な起動時間と再利用の可否はこの構成では未検証。

## 5. ソースから変換、シンクまで

クラスターは、ソース変換で入力のデータストアを読み、変換を順に適用し、シンク変換で出力のデータストアへ書く。変換はフィルター、結合、集計、派生列などである。

## 6. シナリオ

アクティビティが Data Flow の定義と Azure IR を指定する。IR の設定でクラスターを起動する。TTL が有効で順次実行される場合はウォームコンピューティングを再利用できることがあり、新しい Spark コンテキストへ変換グラフを渡す。Spark がソースを読み、変換を適用し、シンクが出力先へ書く。

## 7. 実装例：ADF の Azure IR と ADLS Gen2

ADF のパイプラインが Data Flow アクティビティを実行する。Azure IR のコンピューティング設定で ADF 管理の Spark クラスターを用意し、ADLS Gen2 の raw を読み、変換して curated に書く。

| 機能 | 担い手 |
| --- | --- |
| Data Flow アクティビティ、Data Flow の定義 | ADF パイプラインと Data Flow の定義 |
| Azure IR のコンピューティング設定 | Azure IR |
| Spark クラスター | ADF 管理の Spark クラスター |
| ソース、変換、シンク | Spark 上の Data Flow の各段 |
| 入力・出力のデータストア | ADLS Gen2 の raw と curated |

Microsoft が運用するのは Spark クラスターを含む ADF のサービス基盤である。利用者が管理するのは、Data Flow の定義、Azure IR のコンピューティング設定、ストレージのデータと権限である。Azure には AWS 用の `management.type` を流用しない。この構成は公式資料を組み合わせた代表例で、動作検証済みの導入事例ではない。

## 8. 未確認

クラスターの起動時間、再利用の判定条件、Spark への変換方式の詳細は未確認である。コア数、TTL、パーティション数の最適値は、データ量と変換内容による。ネットワーク経路と料金は未指定である。

## 公式資料

- [Mapping data flows in Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-overview)
- [Mapping data flow performance and tuning guide](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-performance)
- [Data Flow activity in Azure Data Factory](https://learn.microsoft.com/en-us/azure/data-factory/control-flow-execute-data-flow-activity)

- [Data flow cluster reuse and parallel execution](https://learn.microsoft.com/en-us/azure/data-factory/concepts-data-flow-performance-pipelines)
- [ADF and Fabric Data Factory comparison](https://learn.microsoft.com/en-us/fabric/data-factory/compare-fabric-data-factory-and-azure-data-factory)
