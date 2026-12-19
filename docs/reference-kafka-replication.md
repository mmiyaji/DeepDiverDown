# Kafka：レプリケーションと ISR・障害復旧

Apache Kafka 4.4 の公式ドキュメントを基準に、パーティションの複製が ISR で管理され、リーダー障害後に再び書き込めるようになるまでを追う。前提は「Apache Kafka の基本アーキテクチャ」。

## 1. 対象と前提

- 対象は複製係数 3 のパーティション P0。Broker 1 がリーダー、Broker 2・3 がフォロワーの例。
- ログの中身は前の図、グループの担当は次の図で扱う。

## 2. リーダーとフォロワー

- パーティションごとに 1 つのリーダーが読み書きを受け、フォロワーはリーダーのログを取り込んで自分のコピーに追記する。
- リーダーは Broker に分散させる。Producer は、メタデータから調べたリーダーへ送る。

## 3. ISR とコミット

- ISR（In-Sync Replicas）は、リーダーに追随しているレプリカの集合。Controller とのセッションが切れる、または遅れが `replica.lag.time.max.ms` を超えると外れる。
- コミット済みとして読み手に公開される範囲はハイウォーターマークで決まり、通常は ISR 全員への複製で進む。ELR の前提となる strict min ISR 規則では、ISR の数が `min.insync.replicas` を下回る間は進まない。ISR の変更はクラスターのメタデータに保存される。
- 図では Broker 3 が遅れて ISR から外れた状態から始める。

## 4. acks と min.insync.replicas

- Producer の `acks` は 0、1、all を指定できる。`acks=1` ではリーダーのローカルログへの追記で成功応答が返るが、コミット済みとして読み手に見えることまでは保証しない。`acks=all` は ISR 全員が受け、必要な最小 ISR 数を満たすまで成功応答を返さない。
- ISR の数が `min.insync.replicas` を下回ると、`acks=all` の書き込みは失敗する。この最小数を増やすと、より多くの同期済みコピーを要求する分、書き込みの耐久性は上がるが可用性は下がる。

## 5. リーダー選出

- Broker が止まった図の例では、残っている ISR の Broker 2 を Controller が新しいリーダーに選ぶ。Apache Kafka では ELR（Eligible Leader Replicas）が 4.0 で導入され、4.1 以降の新規クラスターでは既定で有効となる。ELR 有効時は、ISR が空でなければまず ISR から選ぶ。空ならフェンスされていない ELR を選び、それもなければフェンスされていない直近のリーダーが候補になる。
- ELR に基づく選出は、通常の候補がいない場合に ISR 外のレプリカを選び得る unclean leader election とは別である。Apache Kafka の `unclean.leader.election.enable` は既定で無効。有効にすると復旧できる場合があるが、データを失う可能性がある。

## 6. 障害後の復旧

- Producer と Consumer は、メタデータを取り直して新しいリーダーへ接続する。Producer は必要に応じて書き込みを再試行するが、`acks=all` で成功するには ISR の数が引き続き `min.insync.replicas` を満たす必要がある。
- 外れていたフォロワーは、新しいリーダーから取り込んで追い付くと ISR に戻る。
- 止まった Broker が復帰すると、フォロワーとして取り込み、追い付いたら ISR に戻る。

## 7. 実装例：AWS（Amazon MSK と ECS on Fargate）

3 つの AZ に Standard ブローカーを置いた MSK Provisioned のクラスターに、同じ VPC の Fargate 上の Producer が書き込む。利用者はブローカーへの接続をセキュリティグループで許可し、タスクから IAM 認証で接続する。複製、ISR、リーダー選出は MSK 内の Kafka が行う。

| 機能 | 担い手 |
| --- | --- |
| Producer | ECS の Fargate タスク |
| リーダー・フォロワー（Broker 1〜3） | MSK の Standard ブローカー |
| Controller | MSK が管理する KRaft Controller |

AWS が MSK と Fargate の基盤を運用し、利用者は Topic、複製係数、`min.insync.replicas`、権限、アプリを設定する。MSK の枠はブローカーと KRaft Controller の論理的な所属を示す。VPC の枠は Fargate タスクとブローカーの接続範囲を示す。Controller の台数と実際のネットワーク配置は未確認で、図中の位置は論理配置とする。Kafka 4.1 以降で新規作成した MSK クラスターでは Controller の DNS エンドポイントは提供されず、管理操作はブローカー経由で行う。公式資料を組み合わせた例で、実環境では未検証。

- [MSK Provisioned クラスターの作成](https://docs.aws.amazon.com/msk/latest/developerguide/create-cluster-console.html)
- [Amazon MSK と KRaft](https://docs.aws.amazon.com/msk/latest/developerguide/metadata-management.html)
- [MSK の IAM アクセス制御](https://docs.aws.amazon.com/msk/latest/developerguide/iam-access-control.html)
- [Amazon ECS のサービス定義](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service_definition_parameters.html)
- [Fargate タスクのネットワーク](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html)
- [MSK Provisioned への接続](https://docs.aws.amazon.com/msk/latest/developerguide/client-access.html)

## 未確認

- `replica.lag.time.max.ms` と `min.insync.replicas` の既定値は、確認した Design のページに記載がなく、本文に書いていない。
- MSK のレプリカの AZ 間配置、既定の複製係数・`min.insync.replicas`、ELR の有効状態は未確認。Apache Kafka の新規クラスターでの既定値を MSK に当てはめていない。
- 障害時の切り替えにかかる時間は未確認。

## 公式資料

- [Apache Kafka Design](https://kafka.apache.org/44/design/design/)
- [Producer Configs](https://kafka.apache.org/44/configuration/producer-configs/)
- [Broker Configs](https://kafka.apache.org/44/configuration/broker-configs/)
- [KRaft](https://kafka.apache.org/44/operations/kraft/)
- [Eligible Leader Replicas (ELR)](https://kafka.apache.org/44/operations/eligible-leader-replicas/)
