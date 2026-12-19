# TimescaleDB：chunk・列バッチと絞り込み

## 1. 対象

PostgreSQL の hypertable は時間次元を基準に chunk を管理する。SQL の時間条件により対象外 chunk の読み取りを避けられる場合がある。chunk 間隔はワークロードに応じて調整する。

## 2. データの流れ

Hypercore では設定したポリシーまたは手動操作で対象 chunk を columnstore に変換できる。2.18 では新しい columnstore API が旧 compression API を置き換え、旧 API は非推奨になった。列バッチは segmentby のキーでまとめ、orderby の列に従って並べる。時間条件による chunk 除外と、対応する実行計画での列バッチの絞り込みやベクトル化処理は別。すべてのクエリで展開を省けるわけではなく、圧縮比や物理サイズはデータとバージョンに依存する。

PostgreSQL WAL は変更の耐久性とクラッシュ後の復旧を支える。real-time aggregate は 2.13 以降、既定では無効。有効にしてもクエリ時に足すのは実体化済みの範囲より新しい生データで、以前の時間枠への遅延到着はその範囲を更新する必要がある。保持削除と更新範囲を整合させる。

## 3. 運用上の注意

単一 Linux ホストの PostgreSQL / TimescaleDB で WAL、hypertable、columnstore と集計を管理する。 構成と対応バージョンにより動作が異なるため、採用環境で検証する。

## 4. 実装例

Linux ホストで PostgreSQL と TimescaleDB を動かし、ローカルディスクのデータと WAL、バックアップ、列化・更新ポリシーを利用者が管理する。列化をストレージ層への移動と同一視しない。

| 役割 | 担い手 |
|---|---|
| クライアント | 利用者の SQL クライアント |
| 処理・保存 | Linux 上の PostgreSQL と TimescaleDB |
| 保持・バックアップ | 利用者が管理するディスクと設定 |

これは公開資料に基づく代表構成であり、本リポジトリでの実環境の動作検証は行っていない。

## 5. 参考資料

- [Hypertables](https://www.tigerdata.com/docs/learn/hypertables/understand-hypertables)
- [Hypercore](https://www.tigerdata.com/docs/learn/columnar-storage/understand-hypercore)
- [Columnstore policy](https://www.tigerdata.com/docs/reference/timescaledb/hypercore/add_columnstore_policy)
- [Continuous aggregates](https://www.tigerdata.com/docs/learn/continuous-aggregates)
- [PostgreSQL WAL](https://www.postgresql.org/docs/current/wal-intro.html)

- [Hypercore query planning](https://www.tigerdata.com/docs/reference/timescaledb/hypercore)
- [Manual columnstore conversion](https://www.tigerdata.com/docs/reference/timescaledb/hypercore/convert_to_columnstore)
- [Real-time aggregate query behavior](https://www.tigerdata.com/docs/learn/continuous-aggregates/real-time-aggregates)
