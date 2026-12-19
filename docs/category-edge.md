# エッジコンピューティングの違い

ここでは端末の更新配布を比べる

| 観点 | Eclipse hawkBit | Mender |
| --- | --- | --- |
| 特徴 | **端末向けソフトウェア更新の配布管理**。運用者が成果物とロールアウトを管理し、端末は DDI API をポーリングして取得する | 認証付き OTA 更新。対応する **A/B rootfs 更新** では自動ロールバックを構成できる |
| データモデル・実行モデル | 成果物・ロールアウト・配備状態を扱う。DDI の例は pull 型。PostgreSQL と成果物用ボリュームはこの自前構成の選択で、製品全体の必須構成ではない | 成果物（Mender Artifact）をデプロイ単位でデバイスへ割り当て、デバイスが定期的に問い合わせる pull 型 |
| 一貫性・耐久性の仕組み | SWUpdate/Suricatta などの端末側 updater と組み合わせる | 対応する A/B rootfs 構成で非アクティブ側へ書き込む。新しい側の起動後に確定し、切り替えや確定に失敗した際は対応するブートローダーとクライアントが以前の側へ戻す |
| 拡張のしかた | 管理 UI と Management API、DMF（AMQP）を使う | Update Module でアプリやコンテナなどを更新する。複数コンポーネントの調整は **Enterprise の Mender Orchestrator** の対象で、提供条件と対応版は採用時に確認する |
| 運用の形態 | 自前運用。例は Docker Compose で hawkBit、PostgreSQL、RabbitMQ、UI を動かす構成 | 自前サーバーまたは Hosted Mender |
| 得意な用途 | 組み込み Linux などへの更新配布とロールアウト管理 | Linux 系の組み込み・車載の OS 全体更新 |
| 注意点 | 端末側で署名検証・適用・ロールバックを担う updater を選び、設定と検証を行う。配布管理だけで車載 OTA の安全認証を満たすわけではない | 公式の自前運用例はサーバーデータに MongoDB、成果物にオブジェクトストレージを使う。**rootfs 更新**では再起動が必要。Update Module の再起動やロールバックは実装による |
| ライセンス | EPL-2.0（Eclipse hawkBit 公式リポジトリ） | 公開クライアントとサーバーのリポジトリは原則 Apache-2.0（個別表記を除く）。**Hosted / Enterprise** の契約・機能は別条件 |

2026 年 11 月の比較を基に、配布方式、端末側の適用と復旧、ライセンスを公式資料で再確認した。採用版と構成の組み合わせは未検証。

## 選び方

- ロールアウト管理を自前で運用し、端末側の updater は自分で選ぶ → **Eclipse hawkBit**
- 管理 UI・Management API・AMQP で既存の運用基盤とつなぐ → **Eclipse hawkBit**
- A/B パーティションと自動ロールバックまでまとめて使う → **Mender**
- 組み込み・車載 Linux の OS 全体を更新する → **Mender**
- アプリやコンテナだけを Update Module で更新する → **Mender**

## 公式資料

- [Eclipse hawkBit](https://hawkbit.eclipse.dev/)
- [Device integration API](https://hawkbit.eclipse.dev/concepts/device-integration/)
- [Mender overview](https://docs.mender.io/overview/introduction)
- [mendersoftware/mender](https://github.com/mendersoftware/mender)
