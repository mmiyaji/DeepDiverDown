import { ui } from './ui-language.js';

// Correspondences describe responsibilities in the published example diagrams.
// Node IDs are scoped to a model: "source" can be a database or an adapter.
const roles = {
  '読み取り範囲の選択': ["Read scope selection", { 'snowflake-optima-internals':'prune', 'databricks-liquid-clustering-internals':'dfp' }],
  '読み飛ばしに使う統計': ["Statistics for data skipping", { 'snowflake-optima-internals':'metadata', 'databricks-liquid-clustering-internals':'log' }],
  'ストレージへの短期認証情報': ["Short-lived storage credentials", { 'snowflake-iceberg-vended-credentials':'credentials', 'databricks-unity-vended-credentials':'credential' }],
  'クラウド上のテーブルデータ': ["Cloud table data", { 'snowflake-iceberg-vended-credentials':'files', 'databricks-unity-vended-credentials':'files' }],
  'クラスタリングの設定': ["Clustering configuration", { 'snowflake-optima-internals':'key', 'databricks-liquid-clustering-internals':'operator' }],
  'データ配置の再編成（Snowflake は Classic の例）': ["Data reorganization (Snowflake Classic example)", { 'snowflake-optima-internals':'classic', 'databricks-liquid-clustering-internals':'optimize' }],
  '表の状態と統計': ["Table state and statistics", { 'snowflake-optima-internals':'metadata', 'databricks-liquid-clustering-internals':'log' }],
  'SQL の受付と計画': ["SQL intake and planning", { 'snowflake-query-performance':'control', 'databricks-sql-performance':'planner' }],
  '条件による読み取り範囲の絞り込み': ["Predicate-based read pruning", { 'snowflake-query-performance':'metadata', 'databricks-sql-performance':'log' }],
  '列指向データの保存': ["Columnar data storage", { 'snowflake-query-performance':'micro', 'databricks-sql-performance':'files' }],
  '結合と集計の実行': ["Join and aggregation execution", { 'snowflake-query-performance':'clusters', 'databricks-sql-performance':'operators' }],
  '保存済みクエリ結果': ["Saved query results", { 'snowflake-query-performance':'result', 'databricks-sql-performance':'result' }],
  '実行資源のデータキャッシュ': ["Compute data cache", { 'snowflake-query-performance':'whcache', 'databricks-sql-performance':'diskcache' }],
  'クエリ実行の観測': ["Query execution observability", { 'snowflake-query-performance':'profile', 'databricks-sql-performance':'profile' }],
  '車載アプリ': ["Automotive applications", { 'autosar-classic':'app', 'autosar-adaptive':'app', 'automotive-grade-linux':'ui', 'android-automotive':'app', 'kuksa-vss':'app' }],
  'アプリが利用する基盤': ["Application runtime platform", { 'autosar-classic':'runtime', 'autosar-adaptive':'runtime', 'automotive-grade-linux':'framework', 'android-automotive':'service' }],
  '現場の処理': ["On-site processing", { 'edge-k3s':'workload', 'kubeedge':'workload', 'aws-iot-greengrass':'component' }],
  'エッジでの実行基盤': ["Edge runtime platform", { 'edge-k3s':'agent', 'kubeedge':'edgecore', 'aws-iot-greengrass':'nucleus' }],
  'センサー観測': ["Sensor observations", { 'autoware-autonomous-driving':'sense', 'carla-simulation':'sensor' }],
  'イベントの送信元': ["Event producers", { 'slack-real-time-messaging':'sender', kafka:'producer', 'trend-agentic-streaming':'source' }],
  'イベントの受信先': ["Event consumers", { 'slack-real-time-messaging':['receiver-a','receiver-b'], kafka:['consumer-1','consumer-2'], 'trend-agentic-streaming':'consumer' }],
  'Iceberg 表のスキーマ': ["Iceberg table schema", { 'iceberg-v3-variant':'schema', 'iceberg-v3-metadata':'schema', 'apache-iceberg':'metadata', 'iceberg-catalog-read':'metadata' }],
  'Iceberg ファイルと統計': ["Iceberg files and statistics", { 'iceberg-v3-variant':'manifest', 'iceberg-v3-metadata':'data-manifest', 'apache-iceberg':'manifest', 'iceberg-catalog-read':'manifest' }],
  'Variant の値の名前辞書': ["Field-name dictionary for Variant values", { 'iceberg-v3-variant':'meta', 'iceberg-v3-metadata':'dictionary' }],
  '知識・記憶の保存': ["Knowledge and memory storage", { graphiti:'graph', hindsight:'store', hydradb:'storage' }],
  '知識・記憶の検索': ["Knowledge and memory retrieval", { graphiti:'search', hindsight:'recall', hydradb:'query' }],
  'ベクトル検索': ["Vector search", { qdrant:'search', 'databricks-ai-search':'query' }],
  '監視対象アプリ': ["Monitored application", { langfuse:'app', 'monitoring-datadog':'app', 'monitoring-newrelic':'app' }],
  '観測データの保存': ["Observability data storage", { langfuse:'observations', 'monitoring-datadog':'store', 'monitoring-newrelic':'store' }],
  'ワークロードの実行': ["Workload execution", { 'cloud-spot-capacity':'work', 'spot-ocean':'pods' }],
  '容量の管理': ["Capacity management", { 'cloud-spot-capacity':'manager', 'spot-ocean':'autoscaler' }],
  '実行する計算容量': ["Compute capacity for workloads", { 'cloud-spot-capacity':['spot','standard'], 'spot-ocean':'nodes' }],
  '監視対象': ["Monitored target", { 'monitoring-datadog':'app', 'monitoring-newrelic':'app', 'monitoring-prometheus':'app' }],
  'テレメトリ収集': ["Telemetry collection", { 'monitoring-datadog':'collector', 'monitoring-newrelic':'collector', 'monitoring-prometheus':'collector' }],
  'データの保存と問い合わせ': ["Data storage and querying", { 'monitoring-datadog':'store', 'monitoring-newrelic':'store', 'monitoring-prometheus':'store' }],
  '監視画面': ["Monitoring dashboard", { 'monitoring-datadog':'dashboard', 'monitoring-newrelic':'dashboard', 'monitoring-prometheus':'dashboard' }],
  'アラートと通知': ["Alerting and notifications", { 'monitoring-datadog':'alert', 'monitoring-newrelic':'alert', 'monitoring-prometheus':'alert' }],
  '取り込みの再開位置': ["Ingestion restart position", { 'kafka-connect':'offsets', airbyte:'state', debezium:'offset', fivetran:'cursor', 'postgresql-logical-decoding':'offset' }],
  'アプリの実行ノード': ["Application compute nodes", { 'amazon-eks':'managed', 'azure-aks':'user', 'google-gke':'user', 'amazon-ecs':['fargate','ec2'], nomad:'client', 'docker-swarm':'worker' }],
  '状態の復旧': ["State recovery", { flink:'checkpoint', 'spark-streaming':'checkpoint', 'spark-structured-streaming':'checkpoint', 'kafka-streams':'changelog' }],
  '処理中の状態を保持': ["In-process state", { flink:'state', 'spark-structured-streaming':'state', 'kafka-streams':'state' }],
  'クエリの計画・調整': ["Query planning and coordination", { spark:'driver', trino:'control', duckdb:'optimizer', clickhouse:'planner', bigquery:'api', redshift:'leader', 'iceberg-distributed-scan':'planner', 'iceberg-catalog-read':'coordinator', 'sorting-pruning':'query' }],
  'データの読み取り・取り込み': ["Data ingestion and reads", { 'kafka-connect':'source', airbyte:'sourceConnector', debezium:'connector', fivetran:'connector', 'postgresql-logical-decoding':'connector', databricks:'ingest', snowflake:'load', 'microsoft-fabric':'pipeline', 'snowflake-ingestion-cdc':['pipe','streaming'], 'databricks-lakeflow':['connector','auto-loader'], 'azure-data-factory':'copy', 'apache-airflow':'ingest' }],
  '入力データ': ["Input data", { 'kafka-connect':'database', airbyte:'source', fivetran:'source', debezium:'database', 'spark-streaming':'source', 'spark-structured-streaming':'kafka', flink:'source', 'kafka-streams':'topic', 'google-cloud-dataflow':'pubsub', 'aws-glue':'source', 'azure-data-factory':'source', spark:'input', 'apache-paimon':'source', 'apache-hudi':'cdc', 'etl-elt':'source', 'databricks-lakeflow':'db', 'snowflake-ingestion-cdc':'files', dbt:'raw', snowflake:'source', databricks:'source', 'microsoft-fabric':'source', medallion:'events', 'dwh-star-schema':'source', 'dwh-design-patterns':'source', 'dwh-wide-table':['orders','items'], 'dwh-fact-table-types':'events', 'dwh-aggregate-tables':'late', 'dwh-data-vault':'orders', 'dwh-inmon-cif':['orders','customers','refunds'], 'dwh-slowly-changing-dimensions':'event' }],
  'イベントの保管・配信': ["Event storage and delivery", { kafka:['broker-1','broker-2','broker-3'], 'kafka-connect':'kafka', debezium:'topic', 'postgresql-logical-decoding':'kafka', 'kafka-streams':'output' }],
  '出力アダプター': ["Output adapter", { 'kafka-connect':'sink', airbyte:'destinationConnector' }],
  '処理結果の保存先': ["Output destination", { 'kafka-connect':'destination', airbyte:'warehouse', fivetran:'destination', flink:'sink', 'spark-streaming':'output', 'spark-structured-streaming':'sink', 'kafka-streams':'output', 'google-cloud-dataflow':'bigquery', 'aws-glue':'target', 'azure-data-factory':'lake', 'databricks-lakeflow':'clean', 'etl-elt':'mart', 'snowflake-ingestion-cdc':'orders' }],
  '処理の実行担当': ["Processing workers", { 'kafka-connect':'worker', debezium:'worker', 'google-cloud-dataflow':'workers', 'azure-data-factory':'ir', 'aws-glue':'job', 'apache-airflow':'worker', temporal:['workflow-a','workflow-b'], spark:['executor-a','executor-b'], 'spark-streaming':'executors', 'spark-structured-streaming':'executor', flink:'operator', 'kafka-streams':'task', trino:['scan','reduce'], 'shuffle-skew':['join','hot'], 'partitioning-sharding':'query-worker', 'iceberg-distributed-scan':'worker', 'iceberg-catalog-read':'worker' }],
  '入力の変換・整形': ["Input transformation", { 'azure-data-factory':'flow', 'google-cloud-dataflow':'transform', 'aws-glue':'job', 'apache-airflow':'transform', 'databricks-lakeflow':'sdp', 'etl-elt':['etl-job','dbt'], dbt:'compute', 'snowflake-ingestion-cdc':'task', databricks:'transform', 'microsoft-fabric':'spark', medallion:'prepare' }],
  'クラスタの制御': ["Cluster control", { kubernetes:'apiserver', openshift:'api', k3s:'server', rke2:'server', 'amazon-eks':'api', 'azure-aks':'api', 'google-gke':'api', 'docker-swarm':'manager', 'amazon-ecs':'scheduler', nomad:'scheduler' }],
  '注文 API の実行単位': ["Order API workload unit", { kubernetes:'order-api', openshift:'order-api', k3s:'order-api', rke2:'pod', 'amazon-eks':'workload', 'azure-aks':'workload', 'google-gke':'workload', 'docker-swarm':'task', nomad:'allocation' }],
  'アプリへの入口': ["Application entry point", { kubernetes:'service', openshift:'service', k3s:'service', 'amazon-eks':'lb', 'azure-aks':'lb', 'google-gke':'lb', 'amazon-ecs':'alb', 'aws-web':'alb', 'ec-shop':'alb', hybrid:'gateway', 'online-boutique':'frontend-external' }],
  '状態を保持するクラスタ': ["Stateful cluster", { 'etcd-raft':['member-a','member-b','member-c'], 'docker-swarm':'manager', kubernetes:'etcd', rke2:'etcd', k3s:'datastore' }],
  '実行先の決定': ["Workload placement", { nomad:'scheduler', 'docker-swarm':'scheduler', 'amazon-ecs':'placement', kubernetes:'scheduler', openshift:'controller' }],
  '参照時点と履歴の管理': ["Snapshot and history management", { 'iceberg-v3-metadata':'snapshot', 'apache-iceberg':'snapshot', 'delta-lake':'snapshot', 'apache-paimon':'snapshots', 'apache-hudi':'timeline', 'data-lakehouse':'snapshot', compaction:'snapshot', 'snowflake-time-travel':'history' }],
  'ファイルの保存': ["File storage", { 'iceberg-v3-variant':'file', 'iceberg-v3-metadata':'data', 'apache-iceberg':'data', 'delta-lake':'data', 'apache-hudi':['cow','mor'], 'apache-paimon':'runs', 'lsm-compaction':['l0','l1','l2'], 'data-lakehouse':'data', 'iceberg-catalog-read':'data', 'iceberg-rest-catalog':'data', 'apache-polaris':'bucket', 'project-nessie':'files' }],
  'SQL の実行': ["SQL execution", { bigquery:'engine', redshift:'compute', snowflake:'biwh', databricks:'query', 'microsoft-fabric':'sql', 'apache-hudi':'query', 'apache-iceberg':'engine', 'delta-lake':'reader', 'apache-paimon':'reader', compaction:'reader', 'snowflake-query-performance':'clusters', 'databricks-sql-performance':'warehouse' }],
  '分析データの保管': ["Analytical data storage", { snowflake:'storage', databricks:'storage', redshift:'rms', bigquery:'storage', 'microsoft-fabric':'delta', medallion:'silver', 'data-lakehouse':'data' }],
  '管理対象のテーブル': ["Managed tables", { snowflake:'storage', 'snowflake-time-travel':'current' }],
  '統合・再編成するファイル': ["Files to consolidate or reorganize", { compaction:'orders', 'lsm-compaction':['l0','l1','l2'], 'apache-paimon':'runs', 'apache-hudi':['cow','mor'] }],
  '資産の管理担当者': ["Asset steward", { datahub:'user', openmetadata:'steward', 'snowflake-horizon-catalog':'owner', 'microsoft-purview':'steward', 'google-cloud-knowledge-catalog':'owner' }],
  '読み取り範囲の絞り込み': ["Read pruning", { clickhouse:'granules', duckdb:'footer', 'sorting-pruning':'partitions', 'partitioning-sharding':'time-partition', 'iceberg-distributed-scan':'manifest' }],
  'ファイルからの読み取り': ["File reads", { clickhouse:'scan', duckdb:'scan', trino:'scan', 'parquet-internals':'reader', 'orc-internals':'reader', 'avro-internals':['task-a','task-b'], 'file-formats':'engine' }],
  'ファイル内のデータ単位': ["Data units within a file", { 'parquet-internals':'rowgroup', 'orc-internals':'stripes', 'avro-internals':'blocks' }],
  '書き込みスキーマの特定': ["Writer schema identification", { 'avro-internals':'header', 'apicurio-registry':'versions' }],
  'カタログのアクセス窓口': ["Catalog access endpoint", { 'iceberg-v3-metadata':'catalog', 'apache-polaris':'api', 'project-nessie':'api', 'iceberg-rest-catalog':'api', 'iceberg-catalog-read':'rest' }],
  'メタデータの収集': ["Metadata collection", { 'data-catalog-architecture':'collect', datahub:'ingest', openmetadata:'ingest', 'microsoft-purview':'scan', openlineage:'events' }],
  '資産の検索・発見': ["Asset discovery", { 'data-catalog-architecture':'catalog', datahub:'portal', openmetadata:'portal', 'amazon-datazone':'published', 'microsoft-purview':'unified', 'fabric-onelake-catalog':'explore', 'google-cloud-knowledge-catalog':'entries', 'databricks-unity-catalog':'catalog' }],
  'データへのアクセス制御': ["Data access control", { 'data-catalog-architecture':'policy', 'amazon-datazone':'subscription', 'microsoft-purview':'workflow', 'fabric-onelake-catalog':'secure', 'google-cloud-knowledge-catalog':'group', 'snowflake-horizon-catalog':'policy', 'databricks-unity-catalog':'location', 'data-clean-room':'policy', 'snowflake-secure-sharing':'view', 'databricks-open-sharing':'share' }],
  'データの公開設定': ["Data publishing configuration", { 'snowflake-secure-sharing':'share', 'databricks-open-sharing':'share', databricks:'sharing', snowflake:'sharing' }],
  '利用側の集計・参照': ["Consumer queries and aggregation", { 'dwh-design-patterns':'bi', 'dwh-star-schema':'bi', 'dwh-snowflake-schema':['star-report','norm-report'], 'dwh-kimball-bus':'bi', 'dwh-aggregate-tables':'bi', 'dwh-slowly-changing-dimensions':'analytics', 'dwh-wide-table':'report', 'dwh-inmon-cif':['sales','finance'], 'dwh-data-vault':'mart' }],
  '分析の土台になるファクト': ["Facts for analytics", { 'dwh-star-schema':'fact', 'dwh-snowflake-schema':['star-fact','norm-fact'], 'dwh-kimball-bus':['orders','returns'], 'dwh-slowly-changing-dimensions':'fact', 'dwh-fact-table-types':['transactions','periodic','accumulating','factless'], 'dwh-aggregate-tables':'fact' }],
  '変更を管理するリポジトリ': ["Change-tracking repository", { cicd:'gh', 'argo-cd':'git' }],
  'ポリシーの定義': ["Policy definition", { 'opa-conftest':'policy', 'cilium-hubble':'policy' }],
  '観測データの収集': ["Observability data collection", { opentelemetry:'receiver', 'cilium-hubble':'relay' }],
  'モデルの登録・配備': ["Model registration and deployment", { databricks:'ml', 'databricks-mlflow-serving':['registry','deploy'] }],
  '決済処理': ["Payment processing", { 'ec-shop':'pay', 'online-boutique':'paymentservice' }],
  '名前解決': ["Name resolution", { 'aws-web':'r53', hybrid:'dns' }],
};

// Explicit method names from the examples distinguish techniques even when
// the models have no service catalog IDs.
const methods = {
  'snowflake-optima-internals': { prune: ["式向けの追加メタデータや索引も使って micro-partition を除外", "Prune micro-partitions using additional expression-specific metadata and indexes"], metadata: ["micro-partition の通常統計と、対象となる式向けの追加メタデータ", "Standard micro-partition statistics plus additional metadata for eligible expressions"], classic: ["Classic のクラスタリングによる micro-partition の再編成", "Reorganize micro-partitions using Classic clustering"], key: ["クラスタリングキーの設定", "Configure the clustering key"] },
  'databricks-liquid-clustering-internals': { dfp: ["JOIN の実行時キーとファイル統計から Delta ファイルを除外", "Prune Delta files using runtime JOIN keys and file statistics"], log: ["Delta ログのファイル単位の列統計", "Per-file column statistics in the Delta log"], operator: ["CLUSTER BY によるクラスタリング列の設定", "Configure clustering columns with CLUSTER BY"], optimize: ["OPTIMIZE による Delta ファイルの再編成", "Reorganize Delta files with OPTIMIZE"] },
  'snowflake-query-performance': { metadata: ["micro-partition ごとの列統計で候補を絞る", "Prune candidates using column statistics for each micro-partition"], micro: ["Snowflake 管理テーブルの micro-partition", "Micro-partitions in Snowflake-managed tables"], clusters: ["Virtual Warehouse のクエリ演算", "Query execution in a Virtual Warehouse"], result: ["永続化されたクエリ結果", "Persisted query results"], whcache: ["稼働中ウェアハウスのデータキャッシュ", "Data cached by a running warehouse"] },
  'databricks-sql-performance': { log: ["Delta ログのファイル統計で候補を絞る", "Prune candidates using file statistics from the Delta log"], files: ["Delta テーブルの Parquet ファイル", "Parquet files in a Delta table"], operators: ["Photon と対応しない演算の実行経路", "Photon execution and the fallback path for unsupported operators"], result: ["ローカルとサーバーレスのリモート結果キャッシュ", "Local and serverless remote result caches"], diskcache: ["計算ノード上のディスクキャッシュ", "Disk cache on compute nodes"] },
  'snowflake-iceberg-vended-credentials': { credentials: ["外部カタログが発行し、Snowflake が取得・更新して読み取る", "The external catalog issues the credentials; Snowflake obtains and refreshes them for reads"], files: ["Snowflake が一時認証情報で外部 Iceberg データにアクセス", "Snowflake accesses external Iceberg data using short-lived credentials"] },
  'databricks-unity-vended-credentials': { credential: ["Unity Catalog が発行し、外部エンジンが取得・更新する", "Unity Catalog issues the credentials; external engines obtain and refresh them"], files: ["外部エンジンが一時認証情報で Unity Catalog 管理データにアクセス", "External engines access Unity Catalog-managed data with short-lived credentials"] },
  'kafka-streams': { changelog: ["内部トピックの変更ログを再読し、ローカルの状態ストアを復元する。", "Replay the internal changelog topic to restore the local state store."] },
  flink: { checkpoint: ["成功したチェックポイントから演算子の状態と入力位置を復元する。", "Restore operator state and input positions from a completed checkpoint."] },
  'kafka-connect': { offsets: ["コネクターのオフセットと購読グループのコミット位置", "Connector offsets and committed consumer-group positions"] },
  airbyte: { state: ["Destination が確認した State", "State acknowledged by the destination"] },
  fivetran: { cursor: ["増分同期の cursor", "Cursor for incremental synchronization"] },
  debezium: { offset: ["CDC のソースオフセット", "CDC source offset"] },
  'postgresql-logical-decoding': { offset: ["CDC のソースオフセット", "CDC source offset"] },
  'apache-iceberg': { snapshot: ["Iceberg Snapshot", "Iceberg snapshot"] },
  'delta-lake': { snapshot: ["トランザクションログから構成する Snapshot", "Snapshot reconstructed from the transaction log"] },
  'apache-hudi': { timeline: ["Hudi Timeline", "Hudi timeline"] },
  'apache-paimon': { snapshots: ["Paimon Snapshot", "Paimon snapshot"] },
  'parquet-internals': { rowgroup: ["Row Group", "Row group"] },
  'orc-internals': { stripes: ["Stripe", "Stripe"] },
  'avro-internals': { blocks: ["Data Block", "Data block"] },
};

function realizations(model, ids) {
  return (model.implementations || []).flatMap(impl => Object.values(impl.nodes || {})
    .filter(node => [].concat(node.realizes || []).some(key => ids.includes(key))));
}

function comparisonDifference(pair, sides, locale) {
  const strategies = pair.map((item, side) => sides[side].map(id => methods[item.id]?.[id]?.[0]).filter(Boolean));
  if (strategies.every(s => s.length) && strategies[0].join() !== strategies[1].join()) return ui("実現方法の違い", "Implementation differs", locale);
  if (sides[0].length !== sides[1].length) return ui("図での部品の分け方が異なる", "Different component boundaries in the diagrams", locale);
  const services = pair.map(({model}, i) => new Set([...sides[i].map(id => model.nodes[id]), ...realizations(model, sides[i])]
    .map(n => n.svc).filter(Boolean)));
  if (services.every(s => s.size) && ![...services[0]].some(s => services[1].has(s))) return ui("実装例のサービスが異なる", "The examples use different services", locale);
  return '';
}

// Explanations are scoped to the configurations depicted in the repository.
const notes = {
  'kafka-connect': {offsets: ["入力元の読み取り位置と、出力側の購読グループが次に読む位置を記録する。", "Records the source read position and where the sink consumer group should resume."]},
  airbyte: {state: ["Source が送った State までの書き込みを Destination が確認し、次回の同期に渡す。", "The destination acknowledges writes through the state emitted by the source and carries it into the next sync."]},
  fivetran: {cursor: ["初回同期の後は cursor に進捗を記録し、増分同期の境界にする。", "After the initial sync, a cursor records progress and defines the boundary for incremental syncs."]},
  'amazon-eks': {managed: ["図では EC2 の Managed Node Group に注文 API の Pod を配置する。", "The diagram places the order API pods on EC2 in a managed node group."]},
  'azure-aks': {user: ["システム用とアプリ用にプールを分け、注文 API の Pod を User プールに置く。", "Pools are split between system and application workloads; the order API pods run in the user pool."]},
  'google-gke': {user: ["図では Standard のノードプールを分け、注文 API をアプリ用プールに置く。", "The example separates Standard node pools and places the order API in the application pool."]},
};

export function compareRoles(pair, locale) {
  const used = [new Set(), new Set()], groups = [];
  function collect(label, ids) {
    const sides = ids.map((list, side) => list.filter(id => pair[side].model.nodes[id] && !used[side].has(id)));
    if (sides.some(list => !list.length)) return;
    sides.forEach((list, side) => list.forEach(id => used[side].add(id)));
    groups.push({ label, sides, difference: comparisonDifference(pair, sides, locale) });
  }
  for (const [role, [englishRole, mapping]] of Object.entries(roles)) {
    collect(ui(role, englishRole, locale), pair.map(({id}) => [].concat(mapping[id] || [])));
  }
  // Identical, unambiguous labels of the same kind can also identify a role.
  // A shared shape or a local ID on its own is insufficient.
  const byName = pair.map(({ model }, side) => {
    const map = new Map();
    for (const [id, n] of Object.entries(model.nodes)) {
      if (used[side].has(id) || !n.label) continue;
      const key = JSON.stringify([n.kind, n.label]);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(id);
    }
    return map;
  });
  for (const key of [...byName[0].keys()].sort()) {
    const a = byName[0].get(key), b = byName[1].get(key);
    if (a.length === 1 && b?.length === 1) collect(JSON.parse(key)[1], [a,b]);
  }
  const other = pair.map(({model}, side) => Object.keys(model.nodes).filter(id => !used[side].has(id)));
  return { groups, other };
}

export function mechanism({ id, model }, ids, locale) {
  const labels = ids.map(key => model.nodes[key].label || key);
  const details = ids.map(key => notes[id]?.[key]).filter(Boolean).map(text => ui(...text, locale));
  if (details.length) return details.join(' ');
  const method = ids.map(key => methods[id]?.[key]).filter(Boolean).map(text => ui(...text, locale));
  if (method.length) return method.join(ui('、', ', ', locale));
  const examples = realizations(model, ids).map(n => n.label);
  if (examples.length) return ui('実装例：', 'Examples: ', locale) + [...new Set(examples)].join(ui('、', ', ', locale));
  return ids.map(key => model.nodes[key].description).filter(Boolean).join(' ') || labels.join(ui('、', ', ', locale));
}
