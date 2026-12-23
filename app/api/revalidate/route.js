/* 記事はビルド時に確定するため、即時再生成は不要になった。
   n8n「SNS配信」がまだ呼ぶので、エラーにならないよう応答だけ返す（n8n側を外したら削除してよい）。 */
const ok = () => Response.json({ revalidated: false, reason: 'static build' });
export const GET = ok;
export const POST = ok;
