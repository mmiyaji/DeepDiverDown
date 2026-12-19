# Amazon MemoryDB の基本アーキテクチャ

## 1. 概要

Amazon MemoryDB は、Valkey と Redis OSS に互換のある、耐久性を持つインメモリデータベースである。データはすべてメモリに置き、読み取りはマイクロ秒、書き込みは 1 桁ミリ秒のレイテンシーとされる。書き込みは複数 AZ のトランザクションログにも保存するため、キャッシュを別に用意せず主データベースとして使える。2026 年 11 月時点で確認できた公式資料に基づく。

[What is MemoryDB](https://docs.aws.amazon.com/memorydb/latest/devguide/what-is-memorydb.html)

## 2. クラスター・シャード・ノード

データセットはシャードに分割する。各シャードはプライマリ 1 台と、任意で最大 5 台のレプリカを持つ。プライマリは読み書きを受け、レプリカは読み取りだけを受ける。プライマリが落ちるとレプリカの 1 台が昇格する。ノードは EC2 インスタンス上で動き、クラスター内のノードタイプは共通である。AWS の構成例の上限はプライマリとレプリカを合わせて 500 ノード。500 シャードにできるのはレプリカなしの場合で、各シャードにレプリカを 1 台付けるなら同じ上限では最大 250 シャードになる。100 TB 超は AWS の構成例の値で、容量はノードタイプやクォータに依存する。クラスターは VPC 内で動き、サブネットグループでノードの置き先サブネットを指定する。

[MemoryDB core components](https://docs.aws.amazon.com/memorydb/latest/devguide/components.html)

## 3. マルチ AZ のトランザクションログ

プライマリは書き込みを分散したマルチ AZ のトランザクションログへ永続化してから、クライアントに成功を返す。これにより、ノード再起動やリージョン内フェイルオーバーで、ログに永続化した成功済みの書き込みを復旧できる。あらゆる障害やリージョン間の無損失を保証するものではない。ログ基盤の内部構成（ノード数、ストレージ種別など）は公式資料に記載がなく未確認。

[MemoryDB features](https://docs.aws.amazon.com/memorydb/latest/devguide/servicename-feature-overview.html)

## 4. 一貫性とレプリカ

リージョン内のシャードのプライマリは強い一貫性を持ち、読み取りは同じシャードの成功済み書き込みを反映する。この性質はそのプライマリのフェイルオーバー後も保たれる。Multi-Region のリージョン間複製は非同期で、同じ強い一貫性を全リージョンに適用しない。レプリカは結果整合で、`READONLY` コマンドで読むと直近の書き込みが見えないことがある。遅延は CloudWatch のメトリクスで見る。1 台のレプリカからの読み取りは逐次一貫で、書き込みはプライマリと同じ順序で適用される。

[Consistency](https://docs.aws.amazon.com/memorydb/latest/devguide/consistency.html)

## 5. ElastiCache との違い

| 観点 | MemoryDB | ElastiCache |
| --- | --- | --- |
| 位置づけ | 耐久性のある主データベース | キャッシュ。条件を満たす Valkey 構成では耐久性を選べる |
| 書き込み遅延の例（AWS の公表値） | 1 桁ミリ秒 | 同期耐久性は 1 桁ミリ秒、非同期耐久性はマイクロ秒 |
| 耐久性の根拠 | マルチ AZ のトランザクションログ | 対応構成では任意のマルチ AZ トランザクションログ |

[ElastiCache の耐久性](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/durability.html) は、Valkey 9.0 以降の適格なノードベース構成で選べる。クラスターモード有効、Multi-AZ、および各シャードに少なくとも 1 台のレプリカが必要である。同期方式はマルチ AZ のログへ永続化してから応答し、非同期方式は先に応答するため障害時に未永続化の書き込みを失う可能性がある。公表値は性能保証ではなく、他の ElastiCache 構成や MemoryDB との機能互換を意味しない。

[Related services](https://docs.aws.amazon.com/memorydb/latest/devguide/related-services-choose-between-memorydb-and-redis.html)

## 6. 認証・スナップショット・提供状況

認証は ACL とユーザーで行い、ACL は Valkey の ACL ルールに従う。通信は TLS、保存データは AWS KMS のキーで暗号化できる。自動スナップショットは S3 に保存し、保持は最長 35 日である。

エンジンは Valkey と Redis OSS で、公式資料に挙がる例は Redis OSS 6.2・7.0、MemoryDB 7.1（Redis OSS 7.0 互換でベクトル検索を追加）、Valkey 7.2.6、MemoryDB 7.3（Multi-Region 対応）である。サービスの版番号は上流エンジンの版番号と同じとは限らない。Redis OSS から Valkey へのアップグレードは可能で、ダウングレードはできない。

通常クラスターの提供リージョンと [Multi-Region](https://docs.aws.amazon.com/memorydb/latest/devguide/multi-region.html) の対象リージョンは別に確認する。Multi-Region は MemoryDB 7.3 で追加され、リージョン間は非同期に複製する。既存の一覧にないリージョンや構成での利用可否は、本図では保証しない。

[Engine versions](https://docs.aws.amazon.com/memorydb/latest/devguide/engine-versions.html)
[Regions and AZs](https://docs.aws.amazon.com/memorydb/latest/devguide/regionsandazs.html)

## 7. 実装例：AWS 上の MemoryDB クラスター

| 機能 | 具体的な担い手 |
| --- | --- |
| クライアント | VPC 内のアプリ（Valkey / Redis OSS クライアント） |
| 認証 | MemoryDB の ACL とユーザー |
| シャード（書き込み） | 各シャードのプライマリノード |
| レプリカ（読み取り） | 同じシャードのレプリカノード（別 AZ） |
| 耐久性 | マルチ AZ のトランザクションログ（AWS が運用） |
| バックアップ | S3 に保存する自動スナップショット |

運用分担は、ノードの OS・エンジンのパッチと障害検知・復旧を AWS が担い、ノードタイプ、シャード数、レプリカ数、ACL、パラメーターを利用者が決める。ログ基盤は利用者が直接操作できない。代表的な構成であり、導入事例ではない。ノードの AZ 配置の細かい規則と、ログの内部は未確認。
