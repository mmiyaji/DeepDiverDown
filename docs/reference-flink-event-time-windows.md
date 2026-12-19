# Flink：イベント時刻とウォーターマーク・ウィンドウ

Flink の stable 版ドキュメントを基準に、イベント時刻でウィンドウが初回発火し、遅延データを扱う仕組みを追う。前提は「Flink：ジョブグラフ・Task とスロット」。

## 1. 対象と前提

- 対象は DataStream API の時刻・Watermark・ウィンドウ。SQL のウィンドウ関数は扱わない。
- 状態の保存と復旧は次の図で扱う。

## 2. イベント時刻と処理時刻

- 処理時刻は、Operator を動かすマシンの時計。遅延が小さく速いが、到着の速さや障害に結果が左右される。
- イベント時刻はレコードに付くイベントの発生時刻。順序が乱れても時刻を基準に集計できるが、どの要素が結果に反映されるかは Watermark の生成方法と許容遅延に依存する。イベント時刻だけで結果の決定性が保証されるわけではない。

## 3. Watermark の生成と進み方

- Watermark(t) は「イベント時刻が t まで進み、t 以下のイベントはもう来ないはず」という印。データと一緒に流れ、受けた Operator が時刻を進める。
- Source は通常、並列 Subtask ごとに独立して Watermark を生成する。複数の入力チャネルを持つ Operator（union や keyBy の後など）は、アイドルでない入力の Watermark の最小値で進む。
- `WatermarkStrategy` はタイムスタンプ抽出と Watermark 生成を組にする。`forBoundedOutOfOrderness(Duration)` は想定する順序の乱れの上限を指定する。`withIdleness(Duration)` は一定時間イベントがない入力をアイドルと見なし、その入力が Watermark の最小値を止めないようにする。レコードを破棄する設定ではない。Kafka の Source に渡すと、パーティションごとに生成して統合する。
- `withWatermarkAlignment` は、同じグループの Source が先に進みすぎるのを防ぐ（FLIP-27 の Source のみ）。

## 4. ウィンドウの割り当て

- Tumbling（固定長・重ならない）、Sliding（長さとずらし幅）、Session（活動の間隔）、Global（キーごとに 1 つ。専用の Trigger が必要）。
- ウィンドウの関数：ReduceFunction・AggregateFunction は増分で集計する。ProcessWindowFunction は全要素を保持し、ウィンドウのメタデータを使える。
- ウィンドウの状態はウィンドウごとのキー付き状態で、最初の受理された要素で作られる。イベント時刻の時刻ウィンドウでは、Watermark が最大タイムスタンプに許容遅延を足した値に達すると状態を削除する。

## 5. Trigger とウィンドウの確定

- イベント時刻の時刻ウィンドウの既定は `EventTimeTrigger`。Watermark が最大タイムスタンプ（排他的な終端の 1 ms 前）に達すると初回の結果を出す。状態は許容遅延の期限まで残るので、初回発火で結果が固定されるわけではない。Watermark はそのまま下流へ流れる。
- `trigger()` で既定を置き換えられる。`TriggerResult` は CONTINUE・FIRE・PURGE・FIRE_AND_PURGE。

## 6. 遅延データ

- Watermark が要素のタイムスタンプを過ぎていても、その要素の属するウィンドウが期限内なら受理される。許容遅延（`allowedLateness`）の既定は 0。対象のウィンドウの最大タイムスタンプと許容遅延の合計に Watermark が達すると、そのウィンドウには新たに追加できない。
- 初回発火後も期限までに届いた要素はウィンドウに追加され、`EventTimeTrigger` では更新結果を出す遅延発火になる。
- 期限切れのためどの対象ウィンドウにも追加できなかった要素は、`sideOutputLateData(OutputTag)` を設定したときだけ別ストリームに流す。指定しなければ破棄する。

## 7. シナリオ

時刻付きのイベントが Source から Watermark と一緒に流れる → ウィンドウの状態を更新する → Watermark が最大タイムスタンプに達すると初回の結果を出す → 許容遅延内の要素では更新結果を出し、遅すぎる要素は設定済みの side output に回すか破棄する。

## 8. 実装例：Amazon Managed Service for Apache Flink と MSK

MSK の注文トピックを、Managed Service for Apache Flink のジョブがイベント時刻のウィンドウで集計し、別のトピックへ書く。

| 機能 | 担い手 |
| --- | --- |
| Source | MSK 注文トピック |
| WatermarkStrategy・ウィンドウ・状態・Trigger・遅延データ | Managed Service for Apache Flink アプリケーション（1 つのジョブ） |
| Sink | MSK 集計トピック |

`Parallelism`（既定 1、最大 256）と `ParallelismPerKPU`（既定 1、最大 8）で KPU が決まる。`maxParallelism` を変えると、以前のスナップショットから再開できない（公式資料）。並列度が 128 を超える場合は、`maxParallelism` を明示する。状態バックエンドの選択可否は未確認。AWS が実行基盤を運用し、利用者がコードと設定を管理する。実動作は未検証。

## 公式資料

- [Flink · Timely Stream Processing](https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/)
- [Flink · Generating Watermarks](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/event-time/generating_watermarks/)
- [Flink · Windows](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/)
- [Flink · Kafka connector](https://nightlies.apache.org/flink/flink-docs-stable/docs/connectors/datastream/kafka/)
- [Managed Service for Apache Flink · How it works](https://docs.aws.amazon.com/managed-flink/latest/java/how-it-works.html)
- [Managed Service for Apache Flink · Application scaling](https://docs.aws.amazon.com/managed-flink/latest/java/how-scaling.html)
