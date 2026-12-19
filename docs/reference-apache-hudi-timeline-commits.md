# Apache Hudi：タイムラインとコミット

## 1. 対象

Hudi の表で、書き込みのコミットが `.hoodie` 配下のタイムラインに instant として記録される流れと、読み取りがどの instant を基準にスナップショットを決めるかを扱う。コンパクションなど表の保守は次の図で扱う。出典は [Hudi Timeline](https://hudi.apache.org/docs/timeline/)。

## 2. instant の 3 つの状態

タイムラインは、コミットなどのアクションを instant として記録する。要求時刻（requested instant time）はアクションの識別に使い、完了時刻（completion time）はそのアクションが終わった時点を示す。図では、書き込みが requested（計画）、inflight（実行中）、completed（完了）へ進む様子を示す。完了時にタイムライン上のアクション種別が変わる場合があり、全状態のファイルが同時に残ることを示す図ではない。

## 3. 書き込みのコミット

書き込みジョブは要求時刻をアクションの識別に使い、requested の instant を作る。実行を始めると inflight に進み、データファイルを書く。図の書き込みでは、ファイル名に書き込みの instant 時刻を使う。書き終えた後、アクションが completed としてタイムラインに記録されたときにコミットが見える。完了時刻は要求時刻と区別する。

## 4. 読み取りのスナップショット

Snapshot query は、読み取り開始時点の完了済みコミットに基づくスナップショットを読む。inflight や requested の書き込みは含めない。Hudi 1.0 では、Incremental query と CDC query のコミット範囲の判定に、要求時刻ではなく完了時刻を使うようになった。これは増分範囲の規則であり、time travel の指定とは区別する。MVCC により、書き込み中でも読み取りは完了済みのスナップショットを使える。

## 5. 並行書き込み

図の複数ライター構成では、楽観的並行性制御（OCC）の例として、ロックプロバイダーでコミットの区間を調整し、その間に書き込みの競合を確認する。ロックプロバイダーには ZooKeeper、Hive メタストア、DynamoDB、ファイルシステムを使うものがある。図の単一ライターではこの複数ライター設定を使わない。コンパクションなどのテーブルサービスとの並行実行は、Hudi の版と設定に依存する。図の構成の実動作は未検証である。

## 6. 失敗した書き込み

書き込みジョブが止まると、inflight の instant が残る場合がある。単一ライターで即時の失敗書き込み回収を使う例では、次の書き込みが未完了の操作をロールバックする。複数ライターでは別のライターが書き込み中かもしれないので、遅延回収ではハートビートが期限切れになってから失敗と判定して回収する。ロールバックはタイムラインに記録される。未完了の書き込みは完了済みスナップショットには含まれない。

## 7. 未確認

タイムラインのファイル配置と名前は Hudi のバージョンで異なり、この資料は配置を扱わない。ロックプロバイダーの実環境での動作と、競合時の再試行は未検証である。実装例の構成全体は動作を確かめていない。

## 8. 実装例：自前の Spark・HDFS・ZooKeeper

運用者が自前 Linux 上に Spark の master と worker、HDFS、ZooKeeper を用意する。Spark の Executor で Hudi の書き込みジョブを動かし、HDFS 上の表パスに `.hoodie` の instant とデータファイルを書く。複数ライターが同じ表を書く場合は ZooKeeper のロックプロバイダーを設定する。クエリは同じ Spark クラスター上の Spark SQL で動かす。

| 機能 | 担い手 |
| --- | --- |
| Hudi 書き込みジョブ | Spark 上の Hudi 書き込みジョブ |
| 並行書き込みのロック | ZooKeeper のロック |
| requested・inflight・completed の instant | HDFS 上の `.hoodie` |
| データファイル | HDFS 上の表パス |
| クエリエンジン | Spark SQL |

組み合わせは [Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/) と公式のロック設定を参考にした例であり、動作は未検証である。ZooKeeper を使う構成は公式デモには含まれない。

## 9. 実装例：AWS の EMR on EC2・S3・DynamoDB

同一 AWS アカウントで、EMR が EC2 クラスタを管理する。YARN 上の Spark で Hudi 書き込みジョブを動かし、S3 のテーブルパスに `.hoodie` の instant とデータファイルを書く。複数ライターが同じ表を書く場合は DynamoDB を使うロックプロバイダーを設定する。クエリは同じ EMR クラスタ上の Spark SQL で動かす。

| 機能 | AWS での担い手 |
| --- | --- |
| Hudi 書き込みジョブ | EMR on EC2 の Spark ジョブ |
| 並行書き込みのロック | DynamoDB のロック表 |
| requested・inflight・completed の instant | S3 のテーブルパス内の `.hoodie` |
| データファイル | S3 のテーブルパス |
| クエリエンジン | EMR の Spark SQL |

AWS は EMR、EC2、S3、DynamoDB の基盤を運用し、利用者はクラスタ、ゲスト OS、ジョブ、データ、権限を管理する。EMR のリリースごとに同梱の Hudi・Spark の版とロックプロバイダー設定を確認する必要がある。S3 のデータ整合や並行書き込みの制約は未確認で、この組み合わせは動作を確かめていない。

## 公式資料

- [Apache Hudi Timeline](https://hudi.apache.org/docs/timeline/)
- [Apache Hudi SQL Queries](https://hudi.apache.org/docs/sql_queries/)
- [Apache Hudi Rollbacks](https://hudi.apache.org/docs/rollbacks/)
- [Apache Hudi Concurrency Control](https://hudi.apache.org/docs/concurrency_control/)
- [Apache Hudi Docker Demo](https://hudi.apache.org/docs/docker_demo/)
- [Amazon EMR Release Guide：How Hudi works](https://docs.aws.amazon.com/emr/latest/ReleaseGuide/emr-hudi-how-it-works.html)
- [Amazon EMR Management Guide](https://docs.aws.amazon.com/emr/latest/ManagementGuide/emr-overview.html)
- [AWS Shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html)
