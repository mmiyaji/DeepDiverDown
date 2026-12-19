# Apache Paimon：スナップショットとマニフェスト

## 1. 題材と範囲

Paimon 2.1 のテーブルで、スナップショットから manifest list、manifest、データファイルまでをたどる経路と、コミットがその経路を作る順序を扱う。図の run や順序は説明用で、実環境での実行や計測は行っていない。

## 2. メタデータの階層

| 階層 | 場所 | 中身 |
| --- | --- | --- |
| スナップショット | `snapshot/snapshot-<id>` | スキーマ ID、コミットの種類、manifest list への参照。changelog と index のメタデータは任意。 |
| manifest list | `manifest/` | manifest の名前とパーティション統計。 |
| manifest | `manifest/` | データファイルの追加（add）と削除（delete）のエントリ、パーティション、バケット、統計。 |
| データファイル | パーティション・バケットのディレクトリ | レコード。主キーテーブルでは行の種類とシーケンス番号を持つ。 |
| スキーマ | `schema/schema-<n>` | フィールド、主キー、オプション。 |

スナップショットは base manifest list と delta manifest list を指す。base は既存のファイル集合、delta はそのコミットでの追加と削除を表す。manifest の削除エントリはファイルを論理テーブルから外すが、ストレージからは直ちに消さない。

## 3. 読み取りでのたどり方

読み取り側は、選んだスナップショットの base と delta の manifest から有効なデータファイルを決める。このファイル選択にディレクトリ一覧は不要。主キーテーブルでは設定した merge engine と削除の扱いに従って、キーごとの論理行を返す。

## 4. コミット

書き込み側はデータファイルと manifest の変更を準備し、最新のコミット済みスナップショットに照らして検証する。別の書き込み側が先に公開した場合は、再試行の上限内で最新状態に対して再検証する。同じ入力ファイルを置換するなど、変更が競合する場合は拒否する。原子的な公開は対応するカタログ、またはファイルシステムの原子的書き込みを使う。選択した構成で既存スナップショットを上書きしない原子的な公開ができない場合は共有ロックが必要。オブジェクトストレージのリネームを HDFS と同等とは見なさない。書き込みとコンパクションは別のスナップショットになることがあり、空のコミットは省略されることがある。

## 5. 期限切れと削除

保持は保持時間と最小・最大の保持数に従う。タグは対応するメタデータと参照ファイルを保持できる。未期限切れのコンシューマーは設定に応じて読み取り位置を保護するが、変更ログだけを保護する設定もある。別ブランチやタグに必要なファイルは、その参照が有効な間は残す。ブランチの削除はメタデータの削除であり、データファイルの即時削除ではない。失敗した書き込みの残りファイルは別の孤立ファイル掃除で扱う。具体的な実行タイミングは未検証。

## 6. シナリオの見方

「コミットして読む」では、データファイルと manifest の書き込み、スナップショットの公開、スナップショットの選択、manifest list と manifest のたどり、有効ファイルの読み取りを順に選択して追う。

## 7. 実装例：Flink SQL・Paimon ファイルカタログ

[基本アーキテクチャ](reference-apache-paimon-architecture.md#§8) と同じローカル構成。Flink の TaskManager 上の Paimon Sink がコミットし、Paimon Source が読む。スナップショット、manifest list、manifest、データファイル、スキーマは warehouse 配下のファイルで、ローカルファイルシステムに置く。期限切れ処理は Paimon の処理で、実行する場所は未確認。構成は組み合わせた例で動作未検証。

- [Paimon 2.1 Understand Files](https://paimon.apache.org/docs/2.1/learn-paimon/understand-files/)
- [Paimon 2.1 Basic Concepts](https://paimon.apache.org/docs/2.1/concepts/basic-concepts/)
- [Paimon 2.1 Flink Quick Start](https://paimon.apache.org/docs/2.1/flink/quick-start/)

## 8. 実装例：AWS の EMR on EC2・Flink・S3

[基本アーキテクチャ](reference-apache-paimon-architecture.md#§9) と同じ AWS 構成。TaskManager の Paimon Sink が S3 の warehouse にデータファイルと manifest を書き、スナップショットを公開する。Paimon Source が S3 のスナップショットからたどって読む。Flink のジョブチェックポイントは別の S3 プレフィックスに保存する。構成は組み合わせた例で動作未検証。AWS は EMR、EC2、S3 の基盤を運用し、利用者はクラスタ、ジョブ、データ、権限を管理する。

- [Amazon EMR Release Guide — Apache Flink](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-flink.html)
- [Paimon 2.1 — Filesystems](https://paimon.apache.org/docs/2.1/maintenance/filesystems/)
- [AWS — Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)

- [Paimon 2.1 concurrency control](https://paimon.apache.org/docs/2.1/concepts/concurrency-control/)
- [Paimon 2.1 snapshot storage specification](https://paimon.apache.org/docs/2.1/concepts/spec/snapshot/)
- [Paimon 2.1 branch management](https://paimon.apache.org/docs/2.1/maintenance/manage-branches/)
- [Paimon 2.1 configuration](https://paimon.apache.org/docs/2.1/maintenance/configurations/)
