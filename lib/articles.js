// 記事取得：content/articles/<slug>.json をビルド時に読む（外部DBなし）。
// n8n が記事JSONを commit → Vercel が自動ビルドして反映する。
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(process.cwd(), 'content', 'articles');

function mapRow(r) {
  return {
    id: r.slug, slug: r.slug, cat: r.category, title: r.title,
    desc: r.description || '', body: r.body, tags: r.tags || [],
    author: r.author || '運命の八門 編集部',
    date: (r.published_at || r.created_at || '').slice(0, 10),
    thumb: r.thumb_url || '',
  };
}

let cache; // ビルド中は全ページで使い回す
function load() {
  if (cache && process.env.NODE_ENV === 'production') return cache;
  // 壊れたJSONや必須項目の欠けはここで例外＝ビルド失敗にする。
  // Vercelは失敗したビルドを公開しないので、直前の正常なサイトが残る。
  const rows = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => {
    const r = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
    for (const k of ['slug', 'category', 'title', 'body', 'created_at']) {
      if (!r[k]) throw new Error(`記事 ${f} に ${k} がありません`);
    }
    if (`${r.slug}.json` !== f) throw new Error(`記事 ${f} のslugがファイル名と違います: ${r.slug}`);
    if (Number.isNaN(Date.parse(r.created_at))) throw new Error(`記事 ${f} のcreated_atが不正です`);
    return r;
  }).filter((r) => r.status === 'published');
  if (!rows.length) throw new Error('公開記事が0件です（content/articles を確認）');
  rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  cache = rows.map(mapRow);
  return cache;
}

export async function getArticles() {
  return load();
}

export async function getArticle(slug) {
  return load().find((a) => a.slug === slug) || null;
}

// サムネURL：保存済みthumbがあればそれ、無ければ動的OG(/api/og)
export function thumbFor(a) {
  if (a.thumb) return a.thumb;
  return `/api/og?title=${encodeURIComponent(a.title)}&cat=${encodeURIComponent(a.cat)}`;
}
