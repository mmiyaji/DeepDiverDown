# dbt：増分モデルとスナップショット

## 1. 対象

増分モデル（`materialized='incremental'`）がモデル SQL の条件で選んだ行を既存表へ取り込む流れと、snapshot が変更を検出して履歴行を持つ流れを扱う。どちらも dbt が組み立てた SQL をウェアハウスが実行する。差分の判定、行の比較、書き込みは dbt のプロセスではなくウェアハウスの処理である。

## 2. 増分モデルの設定

モデルは SELECT 文に `{% if is_incremental() %}` で実行時の条件分岐を書ける。必要なら更新日時などで対象行を絞るが、前回時刻以降の行だけに限定されるわけではない。主な設定は次のとおり。

- `unique_key`：既存行と照合する列。merge や delete+insert など対応する戦略で使い、append など全ての戦略で照合するわけではない。指定だけでキーの一意性を保証するものではない。
- `incremental_strategy`：`append`、`merge`、`delete+insert`、`insert_overwrite` などの戦略。使える戦略と既定値はアダプターで異なる。

## 3. 増分モデルの実行

`is_incremental()` は、対象の表が既にあり、モデルが incremental で、`--full-refresh` による全件再作成が有効でないときに真になる。モデルなどの full_refresh 設定は、このフラグより優先される。初回や `--full-refresh` が適用されると、増分の分岐を無効にした SELECT から表を作る。以後は増分用の SELECT を入力として戦略ごとの SQL（例：`MERGE`、または `DELETE` と `INSERT`）を送る。ウェアハウスは上流を読み、照合を行う戦略では `unique_key` で既存行と照合してから書き込む。`unique_key` を使わない戦略（append など）は、行を重複排除しない。

## 4. snapshot の定義

snapshot は、変更される元の表の行を、時点ごとの版として別の表に残す。定義には `unique_key` と、変更検出の `strategy` を指定する。

| strategy | 変更の検出 |
| --- | --- |
| timestamp | `updated_at` の列が前回の版より新しい行を変更とみなす。 |
| check | `check_cols` に指定した列（`all` も指定できる）の値が前回の版と異なる行を変更とみなす。 |

## 5. snapshot の実行

`dbt snapshot` は、現在の元の表の行と snapshot の表の現在の版を比べる文を組み立てて送る。ウェアハウスが差分を判定し、変更のあった行の旧版の `dbt_valid_to` を埋めて閉じ、新しい版を追加する。snapshot の表には `dbt_valid_from`、`dbt_valid_to` などのメタデータ列が付く。現在の版の `dbt_valid_to` は既定で SQL NULL になる。対応版では dbt_valid_to_current で別の値を設定できる。元の表から削除された行は、対応するバージョンとアダプターの hard_deletes 設定に従う。選択肢は ignore（既定）、invalidate、new_record で、既存 snapshot で設定を変える場合は移行を確認する。

## 6. シナリオ

増分実行の条件を満たすとモデル内の増分分岐を使い、選択した戦略とアダプターに応じた SQL を送る。snapshot は、変更検出の SQL を送り、ウェアハウスが履歴を更新する。

## 7. 実装例：自前 CI の dbt Core と PostgreSQL

セルフホストの CI ランナーで dbt Core と dbt-postgres が増分モデルと snapshot の文を組み立て、別の自前サーバーの PostgreSQL へ送る。

| 機能 | 担い手 |
| --- | --- |
| 増分モデルの SQL、snapshot の定義 | Git から取得したプロジェクトのファイル |
| 増分用・snapshot 用 SQL の生成 | CI ランナー上の dbt Core と dbt-postgres |
| 差分の判定と書き込み | PostgreSQL サーバー |
| 上流の表、増分モデルの表、snapshot の表 | PostgreSQL のスキーマ |

CI の提供製品、ホストの設置先、バージョンと接続経路は固定していない。公式資料を組み合わせた例であり、動作は未検証。

## 8. 未確認

差分の行数、戦略ごとの実行時間、遅れて届く行の扱いは未確認である。PostgreSQL で使える戦略と既定値、削除行の扱いは、使う dbt とアダプターのバージョンの資料で確かめる必要がある。

## 公式資料

- [Incremental models](https://docs.getdbt.com/docs/build/incremental-models)
- [About incremental strategy](https://docs.getdbt.com/docs/build/incremental-strategy)
- [Snapshots](https://docs.getdbt.com/docs/build/snapshots)
- [Connect Postgres to dbt](https://docs.getdbt.com/docs/local/connect-data-platform/postgres-setup)

- [full_refresh resource config](https://docs.getdbt.com/reference/resource-configs/full_refresh)
- [dbt_valid_to_current](https://docs.getdbt.com/reference/resource-configs/dbt_valid_to_current)
- [hard_deletes](https://docs.getdbt.com/reference/resource-configs/hard-deletes)
