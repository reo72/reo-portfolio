const json = (body, status = 200) => Response.json(body, {status, headers: {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const endpointValid = value => /^https:\/\/formspree\.io\/f\/[a-zA-Z0-9]+$/.test(value || '');
const ready = env => !!(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY && endpointValid(env.FORMSPREE_ENDPOINT) && env.CONTACT_LIMITER);

async function limitedJson(request) {
  if (!request.body) throw new Error('empty');
  const reader = request.body.getReader();
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 24000) { await reader.cancel(); throw new Error('large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function handleRequest(request, env, fetcher = fetch) {
  const url = new URL(request.url);
  if (url.pathname === '/api/config' && request.method === 'GET') {
    return json({contactEnabled: ready(env), siteKey: ready(env) ? env.TURNSTILE_SITE_KEY : '', analyticsToken: /^[a-f0-9]{32}$/i.test(env.WEB_ANALYTICS_TOKEN || '') ? env.WEB_ANALYTICS_TOKEN : ''});
  }
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (url.pathname !== '/api/contact') return json({error:'見つかりません。'},404);
  if (request.method !== 'POST') return json({error:'POSTのみ利用できます。'},405);
  if (request.headers.get('Origin') !== env.SITE_ORIGIN) return json({error:'このサイトから送信してください。'},403);
  if (!ready(env)) return json({error:'フォームは現在利用できません。メールでお問い合わせください。'},503);
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return json({error:'送信形式が正しくありません。'},415);
  let data;
  try { data = await limitedJson(request); } catch { return json({error:'入力内容またはサイズを確認してください。'},400); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json({error:'入力内容を確認してください。'},400);
  const {name,email,message,token,consent,website} = data;
  if (typeof name !== 'string' || !name.trim() || name.length > 80 || /[\r\n]/.test(name) ||
      typeof email !== 'string' || email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
      typeof message !== 'string' || message.trim().length < 10 || message.length > 3000 ||
      typeof token !== 'string' || !token || token.length > 2048 || consent !== true || website) {
    return json({error:'お名前・メール・相談内容・同意と認証を確認してください。'},400);
  }
  try {
    const limit = await env.CONTACT_LIMITER.limit({key:request.headers.get('CF-Connecting-IP') || 'unknown'});
    if (!limit.success) return json({error:'送信回数が多いため、1分ほど待ってからお試しください。'},429);
    const result = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(10000),
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token,remoteip:request.headers.get('CF-Connecting-IP') || undefined})
    });
    if (!result.ok) return json({error:'認証を確認できませんでした。時間を置いてお試しください。'},502);
    const check = await result.json();
    if (!check.success || check.hostname !== new URL(env.SITE_ORIGIN).hostname || check.action !== 'contact') return json({error:'認証の期限が切れたか、認証に失敗しました。もう一度お試しください。'},400);
    const sent = await fetcher(env.FORMSPREE_ENDPOINT, {
      method:'POST', headers:{'Content-Type':'application/json','Accept':'application/json'}, signal:AbortSignal.timeout(15000),
      body:JSON.stringify({name:name.trim(),email:email.trim(),message:message.trim(),_subject:'REOポートフォリオへのお問い合わせ'})
    });
    if (sent.status === 429) return json({error:'現在フォームの受付が混み合っています。メールでお問い合わせください。'},429);
    const body = await sent.json().catch(()=>null);
    if (!sent.ok || body?.ok !== true) return json({error:'受付を確認できませんでした。入力内容を控え、メールでお問い合わせください。'},502);
    return json({ok:true});
  } catch {
    return json({error:'通信が完了せず受付を確認できませんでした。重複送信を避けるため、少し待つかメールでお問い合わせください。'},502);
  }
}
export default {fetch(request, env) { return handleRequest(request, env); }};
