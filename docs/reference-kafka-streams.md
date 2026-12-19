# Kafka：Kafka Streams の Task と状態ストア

Apache Kafka 4.4 の公式ドキュメントを基準に、Kafka Streams のアプリで入力パーティションが Task に割り当てられ、状態を持つ処理の状態を changelog で復旧する仕組みを追う。前提は「Apache Kafka の基本アーキテクチャ」。Kafka Streams は Kafka と別のライブラリで、アプリの JVM プロセスの中で動く。

## 1. 対象と前提

- 受注イベントの Topic を集計し、結果を出力 Topic に書く例。集計の状態は Task ごとのローカルストアに持つ。
- 図の「Topic から集計・状態復元」シナリオで、Task、トポロジー、状態ストア、changelog、復旧を順に追える。

## 2. Topic パーティションと Task

- 入力 Topic のパーティションに基づいて Task が作られ、各 Task が入力パーティションの集合を受け持つ。リバランスで Task が別の実行個体に移っても、その Task が担当する入力パーティションは変わらない。
- 並列度の上限は Task の数。パーティションが 5 つなら、動けるインスタンスは最大 5 つで、余りは待機する。
- 1 つのインスタンスは複数のスレッドを持てる。スレッドは状態を共有せず、それぞれ 1 つ以上の Task を実行する。

## 3. Processor Topology

- アプリは Source、変換、集計などのプロセッサをつないだトポロジーとして書く。各 Task は自分のトポロジーを持ち、同一入力パーティション内ではレコードをオフセット順に処理する。パーティションをまたぐ全体の順序は保証されない。
- 結果は出力 Topic に書く。

## 4. ローカル状態ストア

- join、aggregate、window など状態を持つ処理では、DSL が Task ごとにローカルの状態ストアを作る。ストアは永続のキーバリュー、メモリ上のハッシュマップなどにできる。
- Interactive Queries は、その実行個体のローカル状態を読み取り専用で照会する仕組みを提供する。アプリの外から複数の実行個体に分かれた状態を照会するには、アプリ側で RPC 層を用意し、`application.server` で各実行個体の接続先を公開して発見できるようにする。

## 5. changelog と復元

- changelog を有効にした状態ストアでは、更新を内部 changelog Topic に記録する。復旧には、担当する Task に対応する changelog パーティションを使う。複製数は `replication.factor`、またはブローカーの既定設定に依存する。ログ圧縮で古い値を整理し、ウィンドウ付きストアでは保持期間も適用する。
- Task が別のインスタンスへ移ると、changelog を再生して状態を復元してから処理を再開する。

## 6. スタンバイと障害時の動き

- `num.standby.replicas` を設定すると、ローカル状態のコピーを持つスタンバイ Task が置かれ、移動後の復元時間が短くなる。追い付いたコピーを持つインスタンスが優先して割り当てられる。
- インスタンスが落ちると、その Task は残りのインスタンスで再起動する。実行中にスレッドを増減した場合も、Task はスレッド間で再配置される。

## 7. 時刻と遅れて届くレコード

- 時刻には、イベントの発生時刻、処理時刻、Broker の追記時刻がある。どれを使うかは Kafka 側の設定（Topic の時刻の種類）とタイムスタンプの取り出し方で決まる。既定の TimestampExtractor はレコードに埋め込まれた時刻をそのまま使う。
- stream time は、Task が処理したレコードで観測した最大タイムスタンプであり、実際の時計とは別に進む。新しいレコードを処理しなければ進まない。
- ウィンドウ処理では、stream time がウィンドウの終了時刻と grace period の合計を過ぎると、そのウィンドウに属する遅延レコードを捨てる。

## 8. 処理保証

- `processing.guarantee` の既定は `at_least_once`。`exactly_once_v2` は Kafka のトランザクションとべき等な Producer により、入力オフセットのコミット、状態ストアの更新、Kafka 出力 Topic への書き込みを原子的にコミットする。外部 DB への書き込みなど、Kafka の外部で発生する副作用はこの保証の対象外。
- `exactly_once_v2` には 2.5 以降のブローカーが要る。

## 9. 実装例：Kafka Streams JVM と RocksDB

Kafka Streams を組み込んだ JVM アプリケーションを複数起動する例。分割・タスク・状態はアプリケーション ID の範囲で管理する。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| 入力ログ | Kafka 入力トピック | 注文イベントをパーティションに分ける。 |
| 分割ごとの実行単位、ストリームの処理グラフ | Java アプリの Stream Task と Topology | 各 JVM 内のタスクが処理グラフを実行する。 |
| ローカル状態ストア | ローカルの RocksDB ストア | 永続ストアを使用し、担当タスクの集計状態を保持する。 |
| 出力ログ、状態の変更ログ | Kafka 出力トピックと内部 changelog トピック | 結果と復旧用の状態変更を異なるトピックで保持する。 |

実装で加わる部品を以下に示す。

- application.id と state.dir。同じアプリケーションの実行個体で ID を揃え、ローカル状態の保存先を設定する。

公式資料

- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)
- [Configuring a Streams Application](https://kafka.apache.org/44/streams/developer-guide/config-streams/)

## 10. 実装例：Amazon ECS on Fargate と Amazon MSK

Kafka Streams を組み込んだ Java コンテナを Amazon ECS のサービスとして Fargate で実行する例。Amazon MSK が入力、出力、状態変更ログを保持する。

| 機能 | 担い手 |
| --- | --- |
| 入力・出力・状態変更ログ | 同じ MSK クラスター上の入力、出力、内部 changelog の各 Kafka トピック。 |
| 実行単位と処理グラフ | Fargate で動く JVM 内の Kafka Streams Task と Topology。 |
| ローカル状態ストア | Fargate の一時ストレージ上の RocksDB。 |

ECS サービスで実行個体数を管理し、個体間で同じ `application.id` を指定する。Kafka Streams がパーティション単位で処理を割り当てる。置き換えで新しい ECS タスクになった場合は、changelog を再生してローカル状態を復元する。タスクと MSK の到達性、Kafka クライアントの認証、入力と出力に加えて内部トピックへ必要なアクセスを設定する。

公式資料

- [ECS on Fargate のタスク定義](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html)
- [Fargate タスクの一時ストレージ](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-storage.html)
- [Fargate サービスタスクの置き換え](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-maintenance.html)
- [MSK クライアントのアクセス](https://docs.aws.amazon.com/msk/latest/developerguide/client-access.html)
- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)

自前例は利用者管理の Linux ホスト群で JVM アプリを起動し、別の自前 Kafka ブローカーホスト群を用いる。具体的なホスト数とネットワークは未指定である。AWS 例は公式資料を組み合わせた代表構成であり、動作検証済み事例ではない。AWS は Fargate・ECS・MSK の基盤を運用し、利用者はタスク定義、コンテナ、必要な一時ストレージ容量、Kafka 認証・権限とトピックを管理する。Fargate の基盤ホストには直接アクセスしない。Linux Fargate プラットフォーム 1.4.0 以降を想定し、イメージも一時ストレージを使用する。Kafka Streams と MSK のバージョン互換性は未検証。

## 未確認

- Kafka Streams の内部のリバランス手順（Task の再割り当てが停止を伴うか）は、確認した資料の範囲では扱っていない。
- changelog の復元にかかる時間とスタンバイの必要数は、状態の大きさに依存し、資料に目安がない。
- Fargate の一時ストレージ上の状態と changelog のみで運用するときの復元時間は未検証。

## 公式資料

- [Kafka Streams Architecture](https://kafka.apache.org/44/streams/architecture/)
- [Kafka Streams Core Concepts](https://kafka.apache.org/44/streams/core-concepts/)
- [Configuring a Streams Application](https://kafka.apache.org/44/streams/developer-guide/config-streams/)

- [Kafka Streams Interactive Queries](https://kafka.apache.org/44/streams/developer-guide/interactive-queries/)
- [Kafka Streams DSL](https://kafka.apache.org/44/streams/developer-guide/dsl-api/)
