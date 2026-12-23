// Supabaseの articles CSV書き出し → content/articles/*.json（移行用・1回だけ使う）
// 使い方: node scripts/import-supabase-csv.mjs <articles.csv> [サムネPNGのフォルダ]
import fs from 'node:fs';
import path from 'node:path';

const [csvPath, thumbDir] = process.argv.slice(2);
if (!csvPath) { console.error('CSVのパスを指定してください'); process.exit(1); }

function parseCsv(s) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (q) throw new Error('CSVが途中で切れています');
  if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.length > 1);
}
function parseTags(v) {
  if (!v) return [];
  if (v.startsWith('[')) return JSON.parse(v);
  if (v.startsWith('{')) return (v.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || []).map((t) => t.replace(/^"|"$/g, '').replace(/\\(.)/g, '$1'));
  throw new Error(`tagsの形式が不明: ${v.slice(0, 40)}`);
}

const [head, ...data] = parseCsv(fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, ''));
const out = path.join('content', 'articles'), pub = path.join('public', 'thumbs');
fs.mkdirSync(out, { recursive: true });
const seen = new Set(); const st = { 記事: 0, 公開: 0, サムネ手元あり: 0, 自動サムネに切替: 0 };
for (const cells of data) {
  if (cells.length !== head.length) throw new Error(`列数不一致: ${cells[1]}`);
  const r = Object.fromEntries(head.map((h, i) => [h, cells[i]]));
  if (!/^[A-Za-z0-9_-]+$/.test(r.slug)) throw new Error(`使えないslug: ${r.slug}`);
  if (seen.has(r.slug.toLowerCase())) throw new Error(`slug重複: ${r.slug}`);
  seen.add(r.slug.toLowerCase());
  let thumb = r.thumb_url || '';
  if (thumb.includes('.supabase.co/')) {
    const f = path.basename(new URL(thumb).pathname);
    if (thumbDir && fs.existsSync(path.join(thumbDir, f))) {
      fs.mkdirSync(pub, { recursive: true });
      fs.copyFileSync(path.join(thumbDir, f), path.join(pub, f));
      thumb = `/thumbs/${f}`; st.サムネ手元あり++;
    } else { thumb = ''; st.自動サムネに切替++; }
  }
  const a = {
    slug: r.slug, category: r.category, title: r.title, description: r.description, body: r.body,
    tags: parseTags(r.tags), thumb_url: thumb, author: r.author, status: r.status,
    published_at: r.published_at, created_at: r.created_at,
  };
  fs.writeFileSync(path.join(out, `${r.slug}.json`), JSON.stringify(a, null, 2) + '\n');
  st.記事++; if (r.status === 'published') st.公開++;
}
console.log(st);
