# ネットワークとポリシーの違い

Kubernetes の Pod 間通信を制御する CNI とネットワークポリシーを比べる

| 観点 | Cilium | Calico |
| --- | --- | --- |
| 特徴 | **eBPF で NetworkPolicy を実施し、Hubble でフローを観測する**。Kubernetes の NetworkPolicy を Cilium が適用する | **Kubernetes 向けの CNI とネットワークポリシー**。Felix が規則を反映し、BGP を採用した構成では経路を BGP で配る |
| データモデル・実行モデル | Pod ラベルと Ingress ルールで判定する。各ノードの Cilium Agent（DaemonSet）が eBPF データパスを設定し、データパスがパケットを転送・判定する | ポリシーと IP プールを Calico リソースとして保存し、各ノードの Felix が反映する |
| 一貫性・耐久性の仕組み | NetworkPolicy は Kubernetes API に登録する。Hubble のフローは各ノードの有限バッファが元であり、Relay は長期保存先ではない | Calico リソースは Kubernetes API または etcd に保存する。Typha を使用する構成では変更を Felix などへ配る |
| 拡張のしかた | NetworkPolicy を足す。Hubble Relay で複数ノードのフローをまとめる | kubectl・calicoctl で selector と order を指定し、Allow・Deny・Log を書く |
| 運用の形態 | 利用者が Cilium・Relay・ポリシーを管理する。例は Amazon EKS | 自前クラスタで calico-node、Typha、kube-controllers を運用する |
| 得意な用途 | Pod 間の通信の許可・拒否の確認 | Pod 間の通信制御、ノード間の BGP 経路配布 |
| 注意点 | Kubernetes NetworkPolicy の許可は加算される。転送イベントは HTTP の成功を証明せず、観測にないフローからも許可や拒否を断定しない | データプレーンの機能差は **採用する版と構成** で確認する。Calico ポリシーの **Pass** は現在の tier の残りを飛ばして評価を続ける |
| ライセンス | ユーザー空間は Apache-2.0。BPF コードテンプレートは GPL-2.0-only または BSD-2-Clause（公式リポジトリの区分） | Apache-2.0（GitHub の表示） |

2026 年 11 月の比較を基に、ポリシー、観測範囲、ライセンスを公式資料で再確認した。具体的な互換性は採用版で確認する。

## 選び方

- NetworkPolicy の判定結果を Hubble でフロー単位に確かめる → **Cilium**
- 複数ノードのフローを Relay でまとめて見る → **Cilium**
- ポリシーを selector と order で書き、Allow・Deny・Log を使い分ける → **Calico**
- BGP を採用した構成でノード間の経路を配る → **Calico**

## 公式資料

- [Kubernetes Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [Introduction to Cilium & Hubble](https://docs.cilium.io/en/stable/overview/intro/)
- [Network Observability with Hubble](https://docs.cilium.io/en/stable/observability/hubble/)
- [About Calico](https://docs.tigera.io/calico/latest/about/)
- [projectcalico/calico](https://github.com/projectcalico/calico)
