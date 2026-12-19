# Amazon ECS のサービススケジューリング

## 1. クラスターと実行方式

Amazon ECS はクラスター状態を使ってコンテナの配置を決める。長時間稼働する API にはサービススケジューラーを使い、タスクは Fargate、またはクラスターに登録した EC2 コンテナインスタンスで実行できる。Fargate は基盤となるサーバーを利用者が管理せず、EC2 はインスタンスの容量・属性を自分で管理する実行方式である。

出典 [Schedule your containers on Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/scheduling_tasks.html)

## 2. タスク配置とサービススケジューラー

REPLICA スケジューリングは指定した desired count を維持する。EC2 の配置では CPU・メモリなどの条件を満たす候補に、対応する配置戦略・制約を適用する。Fargate は EC2 向けの配置戦略・制約に対応せず、選んだネットワークの Availability Zone 間で均衡を試みる。配置先の選択と、サービスの desired state を維持する処理は別である。

出典 [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 3. 注文 API のデプロイ

注文 API を ECS Service として登録し、タスク定義、ネットワーク、desired count、ロードバランサー連携を指定する。Fargate と EC2 では、サービスごとに対応する capacity provider strategy を使う。base は一つの provider で満たす最低タスク数、weight は base を満たした後の相対的な配置比率を定める。

出典 [Schedule your containers on Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/scheduling_tasks.html)・[Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 4. 障害時の置き換え

サービススケジューラーは desired count を保つため、停止・失敗したタスクを置き換える。配置先は起動方式と対応する条件で再評価する。EC2 のサービスでは、独自の配置戦略がなければ Availability Zone への分散が既定の配置戦略。Fargate も AZ 間で均衡を試みるが、均等配置を保証しない。稼働中の偏りを自動で整える Availability Zone rebalancing は、対応するサービス設定と条件に従う別の動作である。

出典 [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 5. デプロイ更新と確認点

サービス更新では deployment configuration により新旧タスクの置き換え方を制御できる。運用時は desired count、実行方式（Fargate/EC2）、capacity provider、配置制約、Availability Zone の分散を確認する。Fargate は DAEMON スケジューリングをサポートせず、EC2 の DAEMON は各条件適合コンテナインスタンスに 1 タスクを置くため、注文 API の REPLICA と役割が異なる。

出典 [Amazon ECS service deployment controllers and strategies](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs_service-options.html)

## 6. 実装例：ECS の Fargate サービスと EC2 サービス
同じ ECS クラスタの中で注文 API のタスク定義を共有し、Fargate と EC2 を別のサービスとして比較する例。

| 機能配置 | この例での担い手 |
|---|---|
| 長時間稼働サービスの定義 | ECS Service の設定 × 2 |
| 実行数の維持と再配置 | ECS サービス制御と容量戦略 |
| 実行先の選択と配置 | ECS サービス制御と容量戦略 |
| 利用者がホストを管理しない実行先 | Fargate capacity provider のタスク |
| 利用者がホストを管理する実行先 | EC2 Auto Scaling group のコンテナインスタンス |
| ロードバランサー | Application Load Balancer と別ターゲットグループ |

- **Amazon ECR の共通イメージ**。両方のサービスが同じバージョンの注文 API イメージを参照する。

Fargate と Auto Scaling group の capacity provider は、同一の capacity provider strategy に混在させない。例では経路を切り替えて両方式を比較する。

共通タスク定義は Fargate と EC2 の両方に対応する `awsvpc` を使う。共有には、CPU・メモリや実行プラットフォームなど Fargate 側の要件と EC2 側の要件をともに満たす必要がある。タスクごとに ENI が割り当てられ、ALB はそれぞれのサービスに対応する IP 型ターゲットグループを通じてタスクに転送する。EC2 側はコンテナインスタンスと、その上で実行される注文 API タスクを区別する。利用者はインスタンスの容量・OS 更新、タスク定義、アプリ、ネットワークと権限を管理する。Fargate のサーバー基盤は AWS が運用し、利用者はタスク定義やアプリを制御する。ECS のスケジューラーは AWS が運用し、利用者はサービスの desired count や容量戦略を設定する。ALB と ECR は独立したサービスであり、利用者がルール、イメージと権限を設定する。複数の公式資料を組み合わせた例であり、実在の導入例や動作検証済み構成ではない。

Fargate の基盤ホストには利用者は接続できない。タスクの設定やアプリは利用者が管理する。

公式資料
- [ECS shared responsibility](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/security-shared-model.html)
- [Fargate host access](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-security-considerations.html)
- [Amazon ECS launch types and capacity providers](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/capacity-launch-type-comparison.html)
- [Amazon ECS capacity providers for EC2 workloads](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/asg-capacity-providers.html)
- [Use an Application Load Balancer for Amazon ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/alb.html)
- [ECS タスクの awsvpc ネットワーク](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-networking-awsvpc.html)

- [Amazon ECS task placement](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-placement.html)
- [Amazon ECS Availability Zone rebalancing](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-rebalancing.html)
- [Amazon ECS task definition parameters](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html)
