# DuckDB：MotherDuck の Dual Execution

## 1. 題材と範囲

利用者の PC にある `customers.csv` と、MotherDuck にある表 `my_db.sales` を結合する。ファイル名と表名は説明用で、実環境から計測した値は含まない。資料の取得日は 2026年12月6日。MotherDuck の資料は版が頻繁に変わるため、記述は 2026 年 12 月時点の公開資料に基づく。

```sql
ATTACH 'md:';
SELECT c.region, sum(s.amount)
FROM 'customers.csv' c
JOIN my_db.sales s ON s.customer_id = c.id
GROUP BY c.region;
```

## 2. md: への接続と Duckling

`ATTACH 'md:';` または `duckdb.connect("md:my_db")` で接続する。環境変数 `motherduck_token` があれば自動で使われる。接続の資料によると、最初の接続では MotherDuck 拡張を読み込み、署名を検証し、カタログのメタデータを取得するので時間がかかる。

MotherDuck は利用者・サービスアカウント・エージェントごとに専用の Duckling（分離された DuckDB インスタンス）を割り当てる。Duckling は待機状態にあり、約 100 ms で起動すると MotherDuck は説明している（提供元の説明で、実測は含まない）。カタログはデータベース、スキーマ、表、ビューを持つ。MotherDuck に読み込んだデータは MotherDuck のストレージに保存される。

## 3. Dual Execution の分割

資料はクエリの段階（ステージ）を、データのある場所で実行すると説明している。

| データの場所 | 実行場所 |
| --- | --- |
| 利用者の PC | ローカルの DuckDB（L） |
| MotherDuck、またはクラウドのストレージ | クラウド（R）。クラウド側が提供元へ直接接続する |
| ローカルと MotherDuck をまたぐ結合 | MotherDuck が効率のよい結合を計画する |

`VALUES` などのインラインのデータはローカルで評価され、MotherDuck の表はリモートで読まれる。プランナーが (L)・(R) を決める規則（コストの基準、結合をどちらで行うか）は、確認した資料に書かれておらず未確認。

## 4. 実行計画と転送

`EXPLAIN (FORMAT JSON)` を付けると、MotherDuck の画面は演算子ごとに L または R の印を付けた木で計画を表示する。資料によると、ローカルとリモートの間のデータは、`bridge_id` で対応づけた sink と source の組で転送される。UPLOAD_SOURCE などの演算子名、CLI の `EXPLAIN` 表示の書式は、取得した資料に記載がなく未確認。

## 5. 対応しない機能

資料が挙げる制約は次のとおり。

- DuckDB の SQL のすべてには対応しない。個別の機能は MotherDuck のサポートに確認する。
- 利用者定義のカスタム Python UDF とネイティブ UDF は使えない。
- PostgreSQL や SQLite などをサーバー側で ATTACH することは使えない。
- カスタム拡張とコミュニティ拡張は使えない。
- 対応する DuckDB の版は Cloud regions の頁を参照する旨の記載のみで、2.0 系への対応は未確認。接続の資料には、v1.5.2 より前のクライアントは `session_name` の代わりに `session_hint` を使うとの記載がある。

「DuckDB を fork せず拡張で実装している」という説明は、アーキテクチャの資料からは確認できなかった。接続の資料は MotherDuck 拡張の読み込みに触れており、アーキテクチャの資料は「DuckDB のエンジンを継承する」と書く。両者の関係は未確認として扱う。

## 6. 公式資料

- [MotherDuck Architecture and capabilities](https://motherduck.com/docs/concepts/architecture-and-capabilities/)
- [MotherDuck Running hybrid queries](https://motherduck.com/docs/key-tasks/running-hybrid-queries/)
- [MotherDuck Authenticating and connecting to MotherDuck](https://motherduck.com/docs/key-tasks/authenticating-and-connecting-to-motherduck/)
- [MotherDuck Connecting to MotherDuck](https://motherduck.com/docs/key-tasks/authenticating-and-connecting-to-motherduck/connecting-to-motherduck/)

## 7. 実装例：利用者の PC の DuckDB と MotherDuck

利用者の PC で動く DuckDB が md: に接続し、MotherDuck の Duckling とストレージ、利用者の S3 バケットを使う例。公式資料の記述を組み合わせた代表的な構成で、導入事例や動作検証済みの構成ではない。MotherDuck は SaaS で、Duckling の下の基盤は資料に書かれておらず未確認。

| 機能 | 実装での担い手 | 配置・設定 |
| --- | --- | --- |
| 検索 SQL、MotherDuck 拡張、Dual Execution の計画、ローカル実行 (L) | PC 上の DuckDB（MotherDuck 拡張付き） | 利用者の PC で動く。duckdb.connect("md:my_db") などで接続する。 |
| ローカルのデータ | PC 上の CSV・Parquet | 利用者が管理する。 |
| 認証・カタログ | MotherDuck クラウドサービス | MotherDuck の枠。内部構成は未確認。 |
| Duckling (R) | Duckling | MotherDuck の枠。利用者専用の DuckDB インスタンス。 |
| MotherDuck ストレージ | MotherDuck ストレージ | MotherDuck の枠。 |
| クラウド上の外部データ | 利用者の S3 バケット | 利用者の AWS アカウント。認証情報の渡し方は未確認。 |

実装で加わる部品を以下に示す。

- motherduck_token（環境変数）。接続時に自動で使われる認証情報。

公式資料

- [MotherDuck Architecture and capabilities](https://motherduck.com/docs/concepts/architecture-and-capabilities/)
- [MotherDuck Running hybrid queries](https://motherduck.com/docs/key-tasks/running-hybrid-queries/)
- [MotherDuck Connecting to MotherDuck](https://motherduck.com/docs/key-tasks/authenticating-and-connecting-to-motherduck/connecting-to-motherduck/)
