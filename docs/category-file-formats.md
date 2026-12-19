# ファイル形式の違い

| 観点 | Apache Parquet | Apache ORC | Apache Avro | Apache Arrow | Vortex | Lance |
| --- | --- | --- | --- | --- | --- | --- |
| 特徴 | **Row Group・列チャンク・ページ** の階層を持つ、分析向けの列指向形式 | **Stripe** 単位で、索引と統計を形式に組み込む | オブジェクトコンテナファイルは **書き手スキーマと行データ** を持ち、行をブロックにまとめる | Arrow の **メモリ表現と互換** の受け渡し形式（IPC）。ストリームとファイルがある | **エンコーディングとレイアウトの組み合わせ**。処理によっては圧縮表現を活用する | **ランダムアクセス** と全体スキャンを両立 |
| 格納の向き | **列** | **列** | **行** | **列** | **列** | **列**（Lance ファイル形式 2.0 以降は行グループなし） |
| エンコーディング・圧縮 | 辞書・RLE・DELTA などをページ単位で選ぶ。圧縮は snappy・zstd など | 列ごとに RLE v2・辞書を選ぶ。圧縮は zlib・snappy・zstd など | ブロック単位の圧縮。スキーマはヘッダーに持つ | 辞書を使える。レコードバッチ本体のバッファは非圧縮または LZ4 Frame・Zstandard で圧縮できる | FastLanes・FSST・ALP などを入れ子にする | mini-block・full-zip などの構造と、bitpacking・FSST・辞書 |
| 読み飛ばしの仕組み | フッターの統計と、書き手・読み手が対応する場合のページ索引やブルームフィルターで候補を絞る | ファイル・Stripe・行グループの 3 段の統計 | 同期マーカーでブロックを分割する。統計は持たない | IPC ファイルのフッターで **バッチ単位にランダムアクセス**。IPC ストリームに同じ索引はなく、標準の述語プルーニング統計もない | 対応するレイアウトのゾーン統計と、利用可能なファイル統計で候補を絞る | 列ページの範囲を使って対象行を読む。データセット側の Zone Map などの索引とは区別する |
| 得意な用途 | レイクハウスの **データファイル** | Hive・Trino の分析 | **イベントや行データの交換**。Kafka などのメッセージ用の包み方はオブジェクトコンテナファイルと別 | 処理系間の受け渡し、一時データ | オブジェクトストレージ上のスキャンと点読み | 行番号指定の取得、埋め込みや大きなバイナリ |
| 注意点 | 小さいファイルが増えると遅くなる | Parquet より対応エンジンが少ない | 列を絞った集計は不向き | 長期保存・大規模スキャン向けの統計がない | **新しい形式** で、エンジンごとの対応差と性能は未検証 | Blob v2 はファイル形式 2.2 以降。**ファイル版と読み手の対応** を確認する。この資料では性能を計測していない |

CSV・JSON Lines は、スキーマと索引を持たないテキスト形式で、交換や小さなデータに使います。Nimble（Meta）は仕様書を確認できなかったため、図にしていません。

ファイル形式が決めるのは **1 つのファイルの中身** です。たとえば Avro の読み手・書き手スキーマの解決と、テーブルの複数ファイルにまたがるスキーマ進化やコミットは別です。スナップショット、マニフェスト、削除ファイル、Iceberg v3 の Puffin に格納される削除ベクトルなどは「テーブル形式とカタログ」で扱います。

## 選び方

- レイクハウスのデータファイルにする、迷ったら標準にする → **Apache Parquet**
- Hive・Trino の既存資産で、統計を細かく使う → **Apache ORC**
- イベントやメッセージを、スキーマ付きで行ごとに流す → **Apache Avro**
- 互換のあるメモリ表現で処理系間を受け渡す（非圧縮などコピーを避けられる条件を確認） → **Apache Arrow**
- 新しい形式を、軽量な圧縮と点読みのために評価する → **Vortex**
- 行番号指定の取得や、埋め込み・大きなバイナリを含むデータ → **Lance**

Vortex は対応するファイル形式エディションとエンコーディング、Lance はファイル版とテーブル機能の対応を各資料で確認します。いずれもエンジン対応や速度をこの資料で測定したわけではありません。

## 公式資料

- [Parquet File Format](https://parquet.apache.org/docs/file-format/)
- [ORC Specification v1](https://orc.apache.org/specification/ORCv1/)
- [Avro Specification](https://avro.apache.org/docs/current/specification/)
- [Arrow Columnar Format](https://arrow.apache.org/docs/format/Columnar.html)
- [Vortex（GitHub）](https://github.com/vortex-data/vortex)
- [Lance File Format](https://lancedb.github.io/lance/format/file)
- [Parquet page index](https://parquet.apache.org/docs/file-format/pageindex/)
- [Arrow IPC formats and codecs](https://arrow.apache.org/docs/python/ipc.html)
- [Vortex file specification](https://docs.vortex.dev/specs/file-format)
- [Lance file format versioning](https://lance.org/format/file/versioning/)
- [Iceberg table format specification](https://iceberg.apache.org/spec/)
