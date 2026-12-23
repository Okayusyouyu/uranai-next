/* 直近の記事タイトル。n8nの記事生成が、話題の重複を避けるために読む（ビルド時に確定する静的JSON）。 */
import { getArticles } from '../../../lib/articles';

export const dynamic = 'force-static';

export async function GET() {
  const arts = await getArticles();
  return Response.json(arts.slice(0, 15).map((a) => ({ title: a.title })));
}
