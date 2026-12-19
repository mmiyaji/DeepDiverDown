# Amazon Redshift Serverless：RPU とスケーリング

## 1. 範囲
Redshift Serverless の計算容量（RPU）、ベース容量、価格性能ターゲット、AI 駆動のスケーリングを扱う。2026 年 11 月時点の公式資料に基づく。

## 2. RPU とベース容量
以下はベース容量を設定できる Serverless ワークグループの説明。Express はサービスが管理する固定 64 RPU ベースで、任意の最大容量は 64〜1024 RPU。通常のワークグループで 1 RPU は 16 GB のメモリを持つ。既定のベースは 128 RPU で、8〜512 RPU は 8 RPU 刻み。4 RPU ベースは東京など指定リージョンのみで、マネージドストレージは最大 32 TB。128 TB を超えるマネージドストレージには 32 RPU 以上が必要。ベース上限 1024 RPU は米国東部（バージニア北部・オハイオ）、米国西部（オレゴン）、欧州（アイルランド・フランクフルト）に限られ、512 RPU を超える範囲は 32 RPU 刻み。ベース容量の変更で実行中のクエリが取り消されることがある。

出典 [Compute capacity for Amazon Redshift Serverless](https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html)

## 3. AI 駆動のスケーリングと最適化
価格性能ターゲットはコスト優先から性能優先までのスライダーで、ワークグループごとに設定する。新規ワークグループでは既定で有効でバランスに設定される。サービスはワークロードの履歴から学び、クエリの複雑さとデータ量に応じて RPU を調整する。最大容量は RPU の上限で、RPU 時間の使用量制限とは別の設定。使用量制限に達したときの動作は設定したアクションに従う。変更の影響を見るには 1〜3 日の観察が推奨されるが、反映期限ではない。既存ワークロードの最適化にはベース容量 8〜512 RPU が推奨される。CloudWatch の ComputeCapacity で容量を監視できる。SYS_SERVERLESS_USAGE は 1 分単位の集計で、compute_capacity は平均 RPU、charged_seconds はトランザクション終了後に計上される課金対象の累積 RPU 秒。

補足 [SYS_SERVERLESS_USAGE](https://docs.aws.amazon.com/redshift/latest/dg/SYS_SERVERLESS_USAGE.html)、[CreateUsageLimit](https://docs.aws.amazon.com/redshift-serverless/latest/APIReference/API_CreateUsageLimit.html)

最小課金時間と料金は本資料の対象外。性能・コストに関する数値は AWS の説明であり、実環境では未検証。

出典 [Compute capacity for Amazon Redshift Serverless](https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html)

## 4. 実装例 Redshift Serverless のワークグループ

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| ワークグループ | Serverless ワークグループ | エンドポイント、ベース容量、最大容量 |
| コンピュート | RPU | 内部構成は非公開 |
| 価格性能ターゲット | ワークグループ設定 | コンソールで設定 |
| スケーリング | AI 駆動のスケーリングと最適化 | 上限内で RPU を増減 |
| データ | ネームスペースと RMS | データベース、ユーザー、権限 |
| 使用量 | SYS_SERVERLESS_USAGE | 1 分ごとの平均 RPU と課金対象 RPU 秒 |

AWS が計算基盤とストレージ基盤を運用し、利用者は容量、ターゲット、データ、権限を設定する。公式資料に基づく代表構成であり、実環境の性能は未検証。

出典 [Compute capacity for Amazon Redshift Serverless](https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-capacity.html)
