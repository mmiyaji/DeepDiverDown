#!/usr/bin/env node
// OSS 製品のロゴを Simple Icons から icons/oss/ に取得する（icons/ は .gitignore 済み）。
// データは CC0。製品名・ロゴの商標は各プロジェクトに帰属する。タグを固定して取得する。
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './load.mjs';

const tag = '16.38.1';
const base = `https://raw.githubusercontent.com/simple-icons/simple-icons/${tag}/icons/`;
const names = ['apachespark', 'apachekafka', 'apacheflink', 'apacheairflow', 'trino', 'clickhouse', 'duckdb', 'qdrant', 'milvus',
  'prometheus', 'influxdb', 'timescale', 'victoriametrics', 'redis', 'neo4j', 'tidb', 'cockroachlabs', 'temporal', 'airbyte',
  'apacheparquet', 'apachearrow', 'apacheavro'];
// 公式リポジトリのコミットを固定して取得する（Iceberg は iceberg.apache.org の Iceberg-logo.svg と同じファイル）
const projectLogos = {
  valkey: 'https://raw.githubusercontent.com/valkey-io/assets/e42e526f8b24312b43e19bc42c55a08d20e06ffb/slides/icons/valkey-mark-color.svg',
  apacheiceberg: 'https://raw.githubusercontent.com/apache/iceberg/9bd5deccddf63537fb1e34788e7c16c3f1fda6da/site/docs/assets/images/Iceberg-logo.svg',
};
const sources = { ...Object.fromEntries(names.map(name => [name, base + name + '.svg'])), ...projectLogos };
const dir = path.join(ROOT, 'icons', 'oss');
fs.mkdirSync(dir, { recursive: true });
for (const [name, url] of Object.entries(sources)) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const svg = await response.text();
  if (!svg.includes('<svg')) throw new Error('SVG を確認できません: ' + name);
  fs.writeFileSync(path.join(dir, name + '.svg'), svg);
}
fs.writeFileSync(path.join(dir, 'SOURCE.txt'), [
  `Simple Icons ${tag}（CC0）: https://github.com/simple-icons/simple-icons`,
  base,
  ...Object.entries(projectLogos).map(([name, url]) => `${name}: ${url}`),
  'Valkey: https://lfprojects.org/policies/trademark-policy/',
  'Apache Iceberg: https://www.apache.org/foundation/marks/guide',
  '',
].join('\n'));
console.log(`OSS 製品のロゴ ${Object.keys(sources).length} 件を icons/oss/ に配置しました。`);
