# Microsoft Fabric：Direct Lake と Power BI

2026 年 11 月時点の公式資料に基づく。

## 1. Direct Lake とは

Direct Lake は Power BI セマンティックモデルのテーブル格納モードで、OneLake の Delta テーブルから必要な列をメモリに読み込む。Import はモデル用のデータコピーを作るが、Direct Lake の更新は参照ファイルのメタデータを更新するフレーミングであり、通常は数秒とされる。実測保証ではなく、更新が失敗する場合もある。

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 2. クエリの流れ

レポートの操作は DAX クエリになってセマンティックモデルへ届く。Direct Lake と Import のクエリは VertiPaq エンジンが処理する。DirectQuery は元のデータ源へクエリを渡す。

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 3. 列の読み込みとメモリ

クエリに必要な列だけをメモリに読み込む。そのためデータ量が容量のメモリ上限を超えるモデルでも動くが、ページングが増えると遅くなる。

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 4. フレーミングと二つのモード

フレーミングは最新の Delta ログを調べて参照ファイルを更新する。自動更新を有効にすると変更検知時にフレーミングする。Direct Lake on OneLake は複数の対応 Fabric データ源の Delta テーブルを使え、SQL 分析エンドポイントを使わず、DirectQuery にフォールバックしない。SQL エンドポイントだけに設定した RLS は適用されず、構成した OneLake 側のアクセス制御やセマンティックモデルのセキュリティを確認する。Direct Lake on SQL は対応する単一の Fabric データ源（この例では Lakehouse または Warehouse）の SQL 分析エンドポイントで表検出と権限確認を行う。非マテリアライズド SQL ビュー、SQL 側の RLS などで通常の Direct Lake 読み取り条件を満たさない場合は、フォールバックが許可されていれば同エンドポイントへ DirectQuery を実行し、許可されていなければ対象のクエリは失敗する。ショートカットの ID の扱いは [OneLake とショートカット](reference-fabric-onelake-shortcuts.md) を参照する。

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)

## 5. 容量のガードレール

Direct Lake は Fabric 容量ライセンスを必要とする。F2〜F32 の表ごとの上限は Parquet ファイル 1,000、行グループ 1,000、3 億行で、F64 以上は上限が上がる。ディスク上のモデルサイズにはモデル単位の上限がある。Max Memory はページイン可能なメモリの上限で、これらのガードレールとは別であり、ページング増加で性能が落ちることがある。ハードなガードレールを超えると on OneLake は更新が失敗して照会できなくなり、on SQL は許可されている場合に限り DirectQuery にフォールバックする。旧 Power BI Premium P SKU は退役が進み、新規導入は F SKU が推奨される。

[Direct Lake overview](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-overview)、[Fabric licenses and capacity](https://learn.microsoft.com/en-us/fabric/enterprise/licenses)

## 6. 実装例 Lakehouse の売上テーブルを Direct Lake で見る

| 機能 | 具体的な担い手 | 設定・成果物 |
|---|---|---|
| レポート | Power BI | セマンティックモデルへの接続 |
| モデル | Direct Lake セマンティックモデル | Delta テーブルを参照 |
| クエリ処理 | VertiPaq | メモリ上の列 |
| データ | OneLake の Lakehouse Tables | Delta Parquet |
| 更新 | フレーミング | 参照ファイルの更新 |
| 切り替え | DirectQuery フォールバック | on SQL のみ |
| 上限 | F SKU のガードレール | 容量の大きさで決まる |

公式資料を組み合わせた代表構成であり、動作検証済みの導入事例ではない。利用者はワークスペース、容量、モデル、権限、Delta テーブルの最適化を管理する。VertiPaq の内部ホストは操作できない。Direct Lake on OneLake 本体は 2026 年 3 月に一般提供となった。2026 年 12 月には User Context の計算列も一般提供となり、on OneLake はこの種類をクエリ時に評価する。Standard の計算列は on OneLake では非対応であり、計算テーブルまで一般提供になったという意味ではない。

- [How Direct Lake works](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-how-it-works)
- [Direct Lake security](https://learn.microsoft.com/en-us/fabric/fundamentals/direct-lake-manage)
- [Direct Lake on OneLake GA announcement](https://community.fabric.microsoft.com/blog/fbc_pbiupdatesblog/power-bi-march-2026-feature-summary/5173928)
- [December 2026 Power BI feature summary](https://community.fabric.microsoft.com/blog/fbc_pbiupdatesblog/power-bi-december-2026-feature-summary/5452242)
