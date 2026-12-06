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
// 公式リポジトリのコミットを固定して取得する。Iceberg は文字入りの横長ロゴ（Iceberg-logo.svg）だと
// アイコン枠で判読できないため、同じ場所にある図柄だけの公式画像を使う
const projectLogos = {
  valkey: 'https://raw.githubusercontent.com/valkey-io/assets/e42e526f8b24312b43e19bc42c55a08d20e06ffb/slides/icons/valkey-mark-color.svg',
  apacheiceberg: 'https://raw.githubusercontent.com/apache/iceberg/9bd5deccddf63537fb1e34788e7c16c3f1fda6da/site/docs/assets/images/iceberg-logo-icon.png',
};
const sources = { ...Object.fromEntries(names.map(name => [name, base + name + '.svg'])), ...projectLogos };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const dir = path.join(ROOT, 'icons', 'oss');
fs.mkdirSync(dir, { recursive: true });
for (const [name, url] of Object.entries(sources)) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const ext = path.extname(new URL(url).pathname).toLowerCase();
  const data = Buffer.from(await response.arrayBuffer());
  if (ext === '.png' ? !data.subarray(0, 8).equals(PNG) : !data.toString('utf8').includes('<svg')) {
    throw new Error(`${ext === '.png' ? 'PNG' : 'SVG'} を確認できません: ` + name);
  }
  // 対応表は SVG を優先するため、形式を替えたロゴの古いファイルを残さない
  for (const other of ['.svg', '.png']) if (other !== ext) fs.rmSync(path.join(dir, name + other), { force: true });
  fs.writeFileSync(path.join(dir, name + ext), data);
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
