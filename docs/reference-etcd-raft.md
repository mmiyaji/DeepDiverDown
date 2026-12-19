# etcd と Raft のクォーラム

## 1. モデルの範囲

注文 API の受付上限を etcd の設定キーに保存する架空の例を扱う。etcd の投票メンバーは A・B・C の3台とし、メンバー追加やスナップショットの詳細は省略する。

出典 [etcd Failure modes](https://etcd.io/docs/v3.6/op-guide/failures/)、[etcd FAQ](https://etcd.io/docs/v3.6/faq/)

## 2. クライアントとコミット

クライアントはキーに対する Put を送る。処理は合意を経てコミットされ、ストレージに適用される。図の「コミット済みの設定」はメンバーの状態機械で反映されるキーをまとめた表示である。タイムアウトや応答経路の途絶だけでは、コミット済みかどうかを判断できない。

出典 [etcd API guarantees](https://etcd.io/docs/v3.6/learning/api_guarantees/)

## 3. 通常時のログ複製

初めのリーダーは A。A は新しいログエントリをフォロワー B・C に複製する。今の任期のエントリは、自身を含む過半数に複製してコミットできる。3台の場合、必要なメンバー数は 2 台である。

出典 [In Search of an Understandable Consensus Algorithm (Raft)](https://raft.github.io/raft.pdf)、[etcd FAQ](https://etcd.io/docs/v3.6/faq/)

## 4. ネットワーク分断と過半数

A と B・C の間が分断されると、A は過半数を失い書き込みをコミットできない。etcd では少数側のリーダーは選挙タイムアウトを経て退き、B・C 側は選挙を行える。この例では B が当選し、その後 B・C の 2 台で書き込みをコミットする。両方の側が同時に過半数を得ることはない。

出典 [etcd Failure modes](https://etcd.io/docs/v3.6/op-guide/failures/)、[In Search of an Understandable Consensus Algorithm (Raft)](https://raft.github.io/raft.pdf)

## 5. 分断が解消した後

通信が戻った A は新しい任期のリーダーに従い、コミット済みの状態に追随する。旧リーダーにしかなかった未コミットのログは新リーダーのログとの照合で置き換わり得る。クライアントは応答が途絶えただけでは処理の成否を判定できない。

出典 [etcd Failure modes](https://etcd.io/docs/v3.6/op-guide/failures/)、[etcd API guarantees](https://etcd.io/docs/v3.6/learning/api_guarantees/)

## 6. 実装例：AWS（3 AZ の EC2 で運用する etcd）
受付上限のキーを 3 台の etcd メンバーに保持し、書き込み後の状態を etcdctl で確認する例。

| 機能配置 | この例での担い手 |
|---|---|
| 運用者 | 設定変更を行う運用者 |
| 状態更新のクライアント | etcdctl put |
| メンバー A | AZ A の EC2 上の etcd と専用 EBS ボリューム |
| メンバー B | AZ B の EC2 上の etcd と専用 EBS ボリューム |
| メンバー C | AZ C の EC2 上の etcd と専用 EBS ボリューム |
| 確定した設定値 | etcd MVCC の受付上限キー |

- **etcdctl endpoint status**。リーダーの識別と各エンドポイントの状態確認に使う。

クライアント通信とメンバー間通信にはそれぞれ TLS を構成する。B が選ばれるのはシナリオの一例。メンバーを単一の障害ドメインに集めると VM 台数だけでは耐障害性を確保できない。

1 リージョン・1 VPC の別々の可用性ゾーンに EC2 を1台ずつ置き、同じ AZ の EBS SSD ボリュームを各メンバーの `--data-dir` に使う。Raft の WAL とバックエンドはメンバーごとのディレクトリに保存する。メンバー間の往復遅延と EBS の書き込み同期遅延を測定し、過半数を維持する構成を確認する。

公式資料
- [etcd Clustering Guide](https://etcd.io/docs/v3.6/op-guide/clustering/)
- [etcd Cluster Status](https://etcd.io/docs/v3.6/tasks/operator/how-to-check-cluster-status/)
- [etcd API guarantees](https://etcd.io/docs/v3.6/learning/api_guarantees/)
- [etcd のハードウェア要件](https://etcd.io/docs/v3.6/op-guide/hardware/)
- [Amazon EBS ボリュームのアタッチ](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-attaching-volume.html)

AWS は EC2・EBS の基盤を運用し、利用者は各ホストの OS、etcd プロセス、TLS、メンバー、ディスクとバックアップ・復旧を管理する。これは公式資料を組み合わせた代表例で、各 AZ のサブネットやセキュリティグループ、ディスク性能と実際の耐障害性は未検証である。
- [etcd v3.6 failure modes](https://etcd.io/docs/v3.6/op-guide/failures/)
