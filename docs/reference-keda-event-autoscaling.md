# KEDA：イベント駆動の自動スケーリング

## 1. 位置付け

KEDA 2.21 はキュー長や Kafka の consumer lag などを元に Kubernetes ワークロードを伸縮する。イベント自体を配信・処理する製品ではない。ScaledObject は Deployment など既存のワークロードを伸縮する。ScaledJob はイベント量に応じて指定された Job テンプレートから新しい Kubernetes Job を作成し、既存の Job を伸縮する仕組みではない。イベントの配送、再試行、重複対策はイベントソースとアプリケーションの責任である。

## 2. 設定と認証

利用者は ScaledObject に scaleTargetRef、trigger、閾値、最小・最大レプリカを定義する。KEDA Operator がリソースを監視し HPA を生成・管理する。TriggerAuthentication などで scaler のイベントソースへの認証を設定し、処理 Pod の認証は別途設計する。Admission Webhook は KEDA リソースを検証する。

## 3. 0 から 1 への起動

ScaledObject の最小レプリカ数が 0 で、稼働中のレプリカがない場合、KEDA 2.21 の Operator は scaler で活動を調べ、対応するトリガーが有効になれば 1 レプリカへ起動する。指標型トリガーでは通常、指標が activation 閾値を超えると有効になる。標準のポーリング方式では pollingInterval の既定は 30 秒で、即時起動は保証されない。CPU や Memory trigger だけではゼロへの縮退・ゼロからの起動はできない。ゼロまで縮退する構成では最小レプリカ数を 0 に設定し、CPU・Memory 以外の対応 scaler を併用する。

## 4. 1 から N と縮退

HPA は Kubernetes API Server を介して KEDA Metrics Server の外部メトリクスを取得し、対象の希望レプリカ数を調整する。構成に応じて Metrics Server は Operator の scaler が取得した値を使い、キャッシュが有効ならキャッシュを先に参照する。Deployment / ReplicaSet が Pod を増減する。KEDA のポーリングと HPA の同期間隔（既定 15 秒）は別の設定である。KEDA 2.21 の ScaledObject の cooldownPeriod はトリガーが停止した後にゼロへ縮退するときだけ適用し、1 以上のレプリカ間の縮退は HPA が扱う。

## 5. Kafka と SQS の注意点

Kafka scaler は consumer group の lag を利用する。通常は partition 数と maxReplicaCount で上限が制約され、`allowIdleConsumers` は partition 数による上限を緩和するが、maxReplicaCount は残る。topic を省略し、consumer group に参照可能なオフセットのコミット履歴がなく、minReplicaCount が 0 の構成では、ゼロへ縮退すると topic を発見できず再起動できない場合がある。topic の明示または minReplicaCount を 1 以上にすることで、この自動発見の問題を避けられる。SQS scaler は可視メッセージ数に加えて既定では処理中数も対象にする。SQS の値は概算で、メッセージの取得・削除はアプリが行う。処理時間に合う visibility timeout、再配信時の冪等性、失敗時の DLQ を設計する。

## 6. ScaledJob と周辺技術

ScaledJob では Operator がイベント量と実行中の Job などに基づき Job を作成する。1 イベントにつき必ず 1 Job が作られるわけではなく、スケーリング戦略や処理方式に依存する。Knative Eventing の Broker / Trigger はイベントをルーティングし、指標を取得する KEDA の ScaledObject の trigger とは異なる。Knative Serving のリクエスト駆動の自動スケーリングとは別に、Knative Kafka のディスパッチャーを KEDA で伸縮する Alpha の統合があり、KEDA の導入と機能の有効化が必要。

## 7. 実装例：EKS・KEDA・SQS

AWS アカウント内に SQS キューと EKS クラスターを分け、EKS 内で KEDA Operator、Metrics Server、HPA、Deployment を動かす。この例では AWS IAM Roles for Service Accounts（IRSA）を設定し、KEDA Operator の ServiceAccount に関連付けたロールでキュー属性を読む。consumer Pod は別の ServiceAccount とロールでメッセージを受信・削除する。IRSA はこの例の選択で、EKS Pod Identity とは別の認証方式。KEDA 自体はメッセージを処理しない。ScaledObject は SQS の queueURL、queueLength、activationQueueLength と対象 Deployment を指定する。ネットワーク、IAM、API の可用性とキュー設定は環境で構成する。

対応：キュー＝Amazon SQS、指標取得と起動＝EKS 内 KEDA Operator / SQS scaler、指標提供＝KEDA Metrics Server、レプリカ計算＝Kubernetes HPA、処理＝EKS 上の consumer Deployment、認証＝IRSA と IAM ロール。AWS と KEDA の公式資料を組み合わせた代表例であり、実機検証済み構成や導入事例ではない。

出典：[KEDA アーキテクチャ](https://keda.sh/docs/2.21/concepts/)、[ScaledObject](https://keda.sh/docs/2.21/reference/scaledobject-spec/)、[Kafka scaler](https://keda.sh/docs/2.21/scalers/apache-kafka/)、[SQS scaler](https://keda.sh/docs/2.21/scalers/aws-sqs/)、[AWS 認証](https://keda.sh/docs/2.21/authentication-providers/aws/)、[ScaledJob](https://keda.sh/docs/2.21/concepts/scaling-jobs/)、[Knative Broker](https://knative.dev/docs/eventing/brokers/)。

- [Knative Kafka KEDA autoscaling](https://knative.dev/docs/eventing/configuration/keda-configuration/)
