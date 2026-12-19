import { ui } from './ui-language.js';

// Display only. Values in registry/index, URLs, grouping and filters stay canonical.
const labels = {
  "domain": {
    "データ処理": "Data Processing",
    "コンテナ基盤": "Container Platforms",
    "分析基盤・DWH": "Analytics and Warehousing",
    "データ保存": "Data Storage",
    "メタデータ・ガバナンス": "Metadata and Governance",
    "運用基盤": "Operations Platforms",
    "AI・新技術": "AI and Emerging Technology",
    "アプリケーション基盤": "Application Platforms",
    "車載・エッジ": "Automotive and Edge",
    "その他": "Other"
  },
  "category": {
    "バッチ・SQL エンジン": "Batch and SQL Engines",
    "ストリーム処理": "Stream Processing",
    "取り込み": "Ingestion",
    "コンテナの自動スケーリング": "Container Autoscaling",
    "分散実行と保守": "Distributed Execution and Maintenance",
    "構成パターン": "Architecture Patterns",
    "ユースケース": "Use Cases",
    "テーブル形式とカタログ": "Table Formats and Catalogs",
    "変換とオーケストレーション": "Transformation and Orchestration",
    "クラウド分析基盤": "Cloud Analytics Platforms",
    "運用とガバナンス": "Operations and Governance",
    "データ配置と読み取り": "Data Layout and Reads",
    "ファイル形式": "File Formats",
    "Kubernetes 系": "Kubernetes Ecosystem",
    "マネージド Kubernetes": "Managed Kubernetes",
    "その他のオーケストレーター": "Other Orchestrators",
    "オブザーバビリティ": "Observability",
    "分散合意": "Distributed Consensus",
    "GitOps と継続的デリバリー": "GitOps and Continuous Delivery",
    "ネットワークとポリシー": "Networking and Policies",
    "ポリシーとガバナンス": "Policy and Governance",
    "ワークフロー実行": "Workflow Execution",
    "データカタログ": "Data Catalogs",
    "AI・機械学習基盤": "AI and Machine Learning Platforms",
    "DWH 設計パターン": "Data Warehouse Design Patterns",
    "AI エージェントと分析": "AI Agents and Analytics",
    "データ保護とプライバシー": "Data Protection and Privacy",
    "セマンティックとオントロジー": "Semantics and Ontologies",
    "データ・分析のトレンド": "Data and Analytics Trends",
    "クラウドの容量とコスト": "Cloud Capacity and Cost",
    "OSS の新しいデータ・AI 技術": "Emerging Open-Source Data and AI Technology",
    "オブジェクトストレージ": "Object Storage",
    "ベクトルデータベース": "Vector Databases",
    "リアルタイム通信と分散配信": "Real-Time Communication and Distributed Delivery",
    "自動運転・車載ソフトウェア": "Autonomous Driving and Automotive Software",
    "エッジコンピューティング": "Edge Computing",
    "地理空間データ": "Geospatial Data",
    "時系列データ": "Time-Series Data",
    "分散データベース": "Distributed Databases",
    "インメモリデータベース": "In-Memory Databases",
    "IaC・構成管理": "Infrastructure as Code and Configuration Management",
    "グラフデータベース": "Graph Databases",
    "その他": "Other"
  },
  "kind": {
    "製品・技術のアーキテクチャ": "Product and Technology Architecture",
    "仕組みの深掘り": "Deep Dives",
    "設計パターン・ユースケース": "Design Patterns and Use Cases",
    "その他": "Other"
  },
  "compare": {
    "ログ型のイベント基盤": "Log-Based Event Platforms",
    "ストリーム処理エンジン": "Stream Processing Engines",
    "テーブルカタログの API": "Table Catalog APIs",
    "SQL の変換": "SQL Transformation",
    "取り込み元のデータベース": "Source Databases",
    "スキーマレジストリ": "Schema Registries",
    "Iceberg カタログ": "Iceberg Catalogs",
    "データカタログ製品": "Data Catalog Products",
    "フィーチャーストア": "Feature Stores",
    "ストリーミングデータベース": "Streaming Databases",
    "LLM アプリの可観測性": "LLM Application Observability",
    "OTA 更新サーバー": "OTA Update Servers",
    "メモリ上のデータ交換": "In-Memory Data Exchange",
    "車載ソフトウェアの標準": "Automotive Software Standards",
    "車載アプリの基盤": "Automotive Application Platforms",
    "エッジの実行基盤": "Edge Runtime Platforms",
    "アプリとインフラの監視": "Application and Infrastructure Monitoring",
    "Kubernetes のディストリビューション": "Kubernetes Distributions",
    "コンテナのオーケストレーター": "Container Orchestrators",
    "GitOps によるデプロイ": "Deployment with GitOps",
    "インフラのコード化": "Infrastructure as Code",
    "外部データの取り込みと再開": "External Data Ingestion and Resumption",
    "ストリーム処理の状態管理": "State Management in Stream Processing",
    "クエリ性能の診断": "Query Performance Diagnostics",
    "クラスタリングと読み飛ばし": "Clustering and Data Skipping",
    "カタログが発行する一時認証情報": "Temporary Credentials Issued by Catalogs",
    "組織間のデータ共有": "Cross-Organization Data Sharing"
  },
  "tags": {
    "パターン": "Patterns",
    "仕様": "Specifications",
    "商用サービスあり": "Commercial Service Available",
    "クラウドマネージド": "Cloud Managed",
    "商用サービス": "Commercial Service",
    "Spark・Delta ベース": "Spark- and Delta-Based",
    "Apache Beam ベース": "Apache Beam-Based",
    "概念": "Concepts",
    "商用製品": "Commercial Product",
    "Kubernetes ベース": "Kubernetes-Based",
    "ソース公開（BSL）": "Source Available (BSL)",
    "セキュリティ": "Security",
    "プライバシー": "Privacy",
    "知識グラフ": "Knowledge Graphs",
    "標準": "Standards",
    "トレンド": "Trends",
    "データ基盤": "Data Platforms",
    "監視": "Monitoring",
    "クラウド": "Cloud",
    "スポット容量": "Spot Capacity",
    "圧縮": "Compression",
    "ファイル形式": "File Formats",
    "調査候補": "Research Candidates",
    "リアルタイム": "Real Time",
    "公開事例": "Public Case Studies",
    "車載・エッジ": "Automotive and Edge",
    "車載": "Automotive",
    "標準仕様": "Standards Specifications",
    "エッジ": "Edge",
    "時系列": "Time Series",
    "データ管理": "Data Management",
    "運用自動化": "Operations Automation",
    "Redis 互換": "Redis-Compatible",
    "Memcached 互換": "Memcached-Compatible",
    "ソース公開（商用ライセンス）": "Source Available (Commercial License)",
    "ソース公開（BUSL 1.1）": "Source Available (BUSL 1.1)",
    "ソース公開": "Source Available"
  },
  "product": {
    "AWS Glue Data Catalog と Lake Formation": "AWS Glue Data Catalog and Lake Formation"
  }
};

export function taxonomyLabel(field, value, locale) {
  const dictionary = Object.hasOwn(labels, field) ? labels[field] : null;
  if (dictionary && Object.hasOwn(dictionary, value)) return ui(value, dictionary[value], locale);
  // Comparison groups can use the category itself when there is no explicit topic.
  if (field === 'compare' && Object.hasOwn(labels.category, value)) {
    return ui(value, labels.category[value], locale);
  }
  return value;
}

export function taxonomyLabels(field, values, locale) {
  return values.map(value => taxonomyLabel(field, value, locale));
}
