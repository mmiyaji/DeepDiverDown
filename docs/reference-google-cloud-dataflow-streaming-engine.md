# Google Cloud Dataflow：Streaming Engine とオートスケーリング

## 1. 対象

ストリーミングジョブで、パイプライン実行の一部をワーカー VM から Dataflow サービス側へ移す Streaming Engine と、ワーカー数を増減するオートスケーリングを扱う。バッチジョブ向けの Dataflow Shuffle との違いにも触れる。

## 2. Streaming Engine

Streaming Engine を使わないストリーミングジョブでは、パイプラインのステップをワーカー VM 側で実行する。Streaming Engine を有効にすると、一部の処理を Dataflow サービスのバックエンドに移すが、ユーザーコードなどの実行には引き続きワーカー VM を使う。ワーカーの CPU、メモリ、Persistent Disk の使用量を抑えられる場合がある。小さいマシンタイプやブートディスクは目安で、必要なサイズは処理負荷による。サービス自体の更新を適用するために、パイプラインを再デプロイする必要はない。

サービス側へ移る処理の内訳（状態、タイマー、シャッフル）は、取得した公式ページに個別の記述がなく未確認である。

出典 [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

## 3. 有効化と制約

Python 3 の Beam SDK 2.21.0 以降では、CMEK を使わずワーカーとジョブが同じリージョンにある新規ストリーミングジョブで Streaming Engine が既定で有効になる。Python SDK 2.45.0 以降は Dataflow Portable Runner（旧 Runner v2）のみで、ストリーミングで Streaming Engine を無効にできない。Go SDK 2.33.0 以降では Streaming Engine が既定で有効である。Java SDK 2.10.0 以降は Streaming Engine に対応し、2.11.0 以降では起動時に --enableStreamingEngine を使う。Java でも Portable Runner を使うストリーミングには Streaming Engine が必要である。稼働中の非 Streaming Engine ジョブに後から有効化するには、drain して設定を変え、新しく起動する。その制約はすべての更新に当てはまるわけではない。Streaming Engine の稼働中ジョブではワーカー数の最小値と最大値をジョブ ID を変えずに更新できる。コードや対応外の設定の変更には、互換性を確認した置換ジョブを使う。開いたウィンドウの入力は、バッファ済み要素とカスタム状態を含めて 1 キーあたり 60 GB までで、超えるとジョブが進まずシステム遅延が増える。ゾーンは `--zone` で固定せず、`--region` でサポート対象のリージョンを指定する。

出典 [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

## 4. 水平オートスケーリング

ストリーミングジョブの水平オートスケーラーは CPU 使用率、処理の並列度、入力バックログなどをもとにワーカー数を調整する。カスタムの無界ソースは Java の `getSplitBacklogBytes()` または `getTotalBacklogBytes()` でバックログを報告できる。Streaming Engine を使うジョブでは水平オートスケーリングが既定で有効で、遅延ティアはバックログの継続時間に対する感度を調整する。一定の遅延や即時のスケールを保証する設定ではない。Streaming Engine を使わないストリーミングジョブで有効にするには、アルゴリズムを `THROUGHPUT_BASED` にし、最大ワーカー数を設定する。Streaming Engine は、より細かい単位でワーカー数を変えられる。

出典 [Dataflow Horizontal Autoscaling](https://docs.cloud.google.com/dataflow/docs/horizontal-autoscaling)・[Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)

## 5. Dataflow Shuffle との違い

バッチジョブのオートスケーリングは既定で有効で、ステージごとの仕事量を見積もり、30 秒ごとに再評価する。Dataflow Shuffle を使わないパイプラインでは、ワーカーがシャッフルしたデータをローカルディスクに持つため、縮小がうまくいかないことがある。つまり、バッチのシャッフルのサービス側への移行が Dataflow Shuffle、ストリーミング処理の移行が Streaming Engine という対応で読める。ただし Dataflow Shuffle の内部と適用範囲を説明するページは取得しておらず、詳細は未確認である。

出典 [Dataflow Horizontal Autoscaling](https://docs.cloud.google.com/dataflow/docs/horizontal-autoscaling)

## 6. シナリオ

ワーカー VM が入力を読み、Streaming Engine と分担して処理して出力先へ書く。オートスケーラーが CPU 使用率やバックログなどの指標からワーカー数を変える。Dataflow Shuffle はバッチジョブ向けで、図には描かない。

## 7. 実装例：Streaming Engine を有効にした Java ストリーミングジョブ（Google Cloud）

Apache Beam Java SDK 2.78.0 を例に、Pub/Sub から読むストリーミングジョブで Streaming Engine を有効にして Dataflow へ投入する。管理される Compute Engine ワーカーでユーザーコードを実行し、サービス側で一部の処理を担う。結果は BigQuery に書く。この組み合わせの実動作は未検証。投入と最適化は [ジョブの最適化とワーカー](reference-google-cloud-dataflow-job-optimization.md) を参照する。

| 機能 | 担い手 |
| --- | --- |
| ストリームの入力 | Pub/Sub サブスクリプション |
| ワーカー VM | Dataflow 管理の Compute Engine VM |
| Streaming Engine | Dataflow サービスのバックエンド |
| オートスケーラー | Dataflow の水平オートスケーリング |
| 出力先 | BigQuery のテーブル |
| ジョブの監視 | Dataflow のジョブ監視画面 |

Google は Dataflow、Streaming Engine のバックエンド、Pub/Sub、BigQuery の基盤を運用し、利用者はジョブの投入、Streaming Engine の有効化、最大ワーカー数、ネットワーク、サービスアカウント、テーブルと権限を設定する。Streaming Engine とオートスケーラーの内部構成は公開資料で確認できないため図に描かない。Dataflow Shuffle はバッチ向けのため、この図と実装例には部品を置かない。

## 8. 未確認

Streaming Engine が移す処理の内訳、Pub/Sub 入力でのバックログの扱い、Dataflow Shuffle の内部は未確認である。この構成は公式資料を組み合わせた代表例で、実環境の動作は未検証である。

## 公式資料

- [Dataflow Streaming Engine](https://docs.cloud.google.com/dataflow/docs/streaming-engine)
- [Dataflow Horizontal Autoscaling](https://docs.cloud.google.com/dataflow/docs/horizontal-autoscaling)
- [Dataflow documentation](https://cloud.google.com/dataflow/docs/overview)
- [Dataflow monitoring interface](https://cloud.google.com/dataflow/docs/guides/using-monitoring-intf)

- [Dataflow Portable Runner (formerly Runner v2)](https://docs.cloud.google.com/dataflow/docs/portable-runner)
- [Dataflow streaming job updates](https://docs.cloud.google.com/dataflow/docs/guides/updating-a-pipeline)
- [Apache Beam 2.78.0 release](https://beam.apache.org/blog/beam-2.78.0/)
