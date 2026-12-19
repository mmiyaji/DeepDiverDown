# Redpanda の Kafka 互換ログ基盤

Redpanda 公式ドキュメント（2026年11月28日取得、docs 版 26.3、取得時点の最新タグ v26.3.1）を基準に、Kafka API のクライアントから書き込まれたイベントが、ブローカーのログと複製、階層型ストレージに置かれるまでの主要な部品を示す。

## 1. 対象と読み方

- Redpanda は Kafka API で接続するイベントのログ基盤。イベントは Topic に入り、Topic はパーティションに分かれる。
- 図は部品の関係を示す。台数・配置は説明用の例。
- 取得した資料に記載が無い点は「未確認」とした。

## 2. Kafka API とスレッドモデル

- Producer と Consumer は Kafka API で接続する。両者は分離され、Consumer は非同期に読む。
- ブローカーは Seastar ライブラリでアプリケーションのスレッドを CPU コアに固定する。スレッド間はメッセージ渡しで通信し、コンテキストスイッチとほとんどのロックを避ける。
- ディスク I/O に DMA、XFS のスパースファイルなどを使い、起動時のチューナーがハードウェアに合わせて設定を調整する。

## 3. パーティションごとの Raft

- 各パーティションが 1 つの Raft グループで、リーダー 1 つとレプリケーション係数に応じたフォロワーを持つ。2f+1 台で f 台の障害に耐える。
- リーダーは 150 ms ごとにハートビートを送る。`election_timeout_ms` の既定は 1500 ms。
- `acks=all`（-1）では、リーダーは Raft レプリカの過半数を待つ。書き込みキャッシュの設定によって、ディスクへのフラッシュを待つかが変わる（第 5 節）。
- パーティションは Producer が選び、同じキーの振り分けは使用するパーティショナーとパーティション数に依存する。キーなしの振り分けもクライアントと設定次第で、ラウンドロビンとは限らない。ログの順序はパーティション単位。

## 4. コントローラー

- Topic やユーザーの作成などのメタデータ変更は、コントローラーパーティションを通る。これは全ブローカーを含む Raft グループ。
- スナップショットは既定で有効で、各ブローカーがコントローラーのログディレクトリに保存する。
- 取得した資料のこの箇所に ZooKeeper と KRaft の記載は無い。

## 5. ローカルログ

- イベントはディスク上のログファイルに追記され、フォロワーへ複製される。
- acks=all で書き込みキャッシュが無効なら、リーダーは過半数がディスクへの fsync を終えてから応答する。有効なユーザー Topic では、過半数に複製された時点でフラッシュを待たずに応答できる。書き込みキャッシュはトランザクションデータや Consumer の offset コミットには適用されない。

## 6. 階層型ストレージ

- ログセグメントを Amazon S3、Google Cloud Storage、Azure Blob Storage などに退避する。エンタープライズライセンスが要る。
- パーティションのリーダーが、Consumer が読める範囲（last stable offset 未満）のセグメントを順次アップロードする。アップロード済みになるまでローカルのセグメントは削除されない。
- ローカルに無いオフセット位置のレコードも、同じ Kafka API で読める。必要なログデータはオブジェクトストレージから取得し、ローカルにキャッシュする。
- `retention.ms` と `retention.bytes` がオブジェクトストレージ側の保持を決め、ローカル用の保持設定は別にある。
- 有効化と無効化を繰り返すとデータに欠落が出うる。バケットのライフサイクルルールで Redpanda が書いたオブジェクトを消さない。

## 7. Console とライセンス

- Redpanda Console は管理用の UI。認証、認可（RBAC）、デバッグバンドル生成、パーティション再割り当ては、エンタープライズのライセンスキーが要る。
- 公式のライセンス概要では、Community Edition は Redpanda Community Edition License の下で、組織内の全クラスター・全環境を合算して 50 コアまで、本番を含めて無償。サポートは含まない。Enterprise Edition は有効なライセンスキーが必要。26.3 の製品チェックは組織全体の合計ではなく、個々のクラスターが 50 コアを超えているかを確認する。すでに 26.3 で稼働するクラスターが有効なキーなしで上限を超えても、既存の稼働を絞らず警告し、次の機能リリースへのアップグレードを止める。一方、上限を超えた 26.2 から有効なキーなしで 26.3 に更新すると、最初に更新した Broker が起動を拒否する。
- エンタープライズ機能（クラスター）には、階層型ストレージ、監査ログ、RBAC、Continuous Data Balancing、Leader Pinning、Remote Read Replicas、Shadowing、Iceberg Topics、FIPS、Kerberos、OIDC などが挙がっている。
- ソースの Business Source License 1.1 は、ライセンサーが Redpanda Data, Inc.。追加の使用許諾では、従業員・個人の請負業者を除く第三者が、直接または間接に Topic を作成する操作を通してアクセスできる商用サービスを「Streaming or Queuing Service」と定義し、その用途を除く。、Change Date はリリースから 4 年後、Change License は Apache License 2.0。この License と Community Edition License の関係は未確認。
- Apache 2.0 のオープンソースではなく、ソース公開（source-available）のライセンスとして扱う。

## 8. 実装例：自前の Linux 上の 3 ブローカー構成

利用者が管理するデータセンター（オンプレミス）で、ブローカーがコントローラーとパーティションのリーダー・フォロワーを兼ねる構成。図は 2 台に省略している。

| 機能 | 担い手 |
| --- | --- |
| クライアント | Kafka API を使うアプリケーション |
| ブローカー、コントローラー、リーダー | Linux ホスト上の Redpanda ブローカー 1 |
| フォロワー | ブローカー 2 |
| ログ | ブローカーのローカルディスク |
| 階層型ストレージ | オブジェクトストレージ（稼働環境の外） |

ホスト、ディスク、更新、バケットは利用者が運用する。公式資料を組み合わせた代表例で、動作検証済みの導入事例ではない。

## 未確認

- Schema Registry と HTTP Proxy の構成と配置。
- キャッシュ・プロファイルやクライアント設定ごとの実環境での書き込み確認の検証。
- Community Edition License と Business Source License 1.1 の関係。
- マネージド版（Redpanda Cloud）の構成。
- 個別のクライアント・ツールごとの Kafka 互換の範囲。

## 公式資料

- [Redpanda architecture](https://docs.redpanda.com/current/get-started/architecture/)
- [Tiered Storage](https://docs.redpanda.com/current/manage/tiered-storage/)
- [Redpanda Licenses and Enterprise Features](https://docs.redpanda.com/current/get-started/licensing/overview/)
- [Licensing](https://docs.redpanda.com/current/get-started/licensing/)
- [Business Source License](https://github.com/redpanda-data/redpanda/blob/dev/licenses/bsl.md)
