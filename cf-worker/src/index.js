// ============================================
// Webhook Page Refresh - KV 版本
// 需要绑定 KV 命名空间: REFRESH_KV
// ============================================

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const path = url.pathname;

        // CORS
        if (request.method === 'OPTIONS') {
            return new Response(null, { headers: corsHeaders() });
        }

        // 健康检查
        if (path === '/health') {
            return json({ status: 'ok', time: Date.now() });
        }

        // Webhook - 接收刷新指令，存入 KV
        if (path === '/webhook' && request.method === 'POST') {
            try {
                const body = await request.json();
                if (!body.url) {
                    return json({ error: 'url is required' }, 400);
                }

                const data = {
                    type: 'refresh',
                    url: body.url,
                    match: body.match || 'exact',
                    id: Date.now().toString(),
                    time: Date.now()
                };

                // 存入 KV，60秒过期
                await env.REFRESH_KV.put('latest', JSON.stringify(data), { expirationTtl: 60 });

                return json({ success: true, ...data });
            } catch (e) {
                return json({ error: e.message }, 500);
            }
        }

        // 轮询 - 从 KV 读取最新指令
        if (path === '/poll') {
            const since = url.searchParams.get('since') || '0';

            try {
                const data = await env.REFRESH_KV.get('latest');
                if (data) {
                    const parsed = JSON.parse(data);
                    if (parsed.id > since) {
                        return json(parsed);
                    }
                }
            } catch (e) {
                // ignore
            }

            return json({ type: 'none' });
        }

        // 首页
        if (path === '/') {
            return new Response(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Webhook Refresh</title>
<style>
*{box-sizing:border-box}
body{font-family:system-ui;background:linear-gradient(135deg,#1a1a2e,#16213e);color:#eee;padding:40px;min-height:100vh;margin:0}
.container{max-width:600px;margin:0 auto}
h1{color:#a78bfa;margin-bottom:8px}
.subtitle{color:#888;margin-bottom:32px}
.card{background:rgba(255,255,255,0.05);border-radius:12px;padding:20px;margin-bottom:20px;border:1px solid rgba(255,255,255,0.1)}
.card h3{margin:0 0 12px;color:#6c63ff}
code{background:#2d2d44;padding:2px 8px;border-radius:4px;font-size:14px}
pre{background:#2d2d44;padding:16px;border-radius:8px;overflow-x:auto;margin:12px 0;font-size:13px}
.success{background:rgba(74,222,128,0.1);border-left:4px solid #4ade80;padding:12px 16px;border-radius:0 8px 8px 0}
</style></head><body>
<div class="container">
<h1>🔄 Webhook Page Refresh</h1>
<p class="subtitle">KV Storage Version</p>

<div class="success">✅ Using Cloudflare KV for reliable message delivery</div>

<div class="card">
<h3>📡 Send Refresh Command</h3>
<pre>curl -X POST https://${url.host}/webhook \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://example.com", "match": "prefix"}'</pre>
</div>

<div class="card">
<h3>⚙️ Extension Config</h3>
<p>Server URL:</p>
<code>https://${url.host}</code>
</div>
</div>
</body></html>`, {
                headers: { 'Content-Type': 'text/html;charset=UTF-8' }
            });
        }

        return json({ error: 'Not Found' }, 404);
    }
};

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders() }
    });
}

function corsHeaders() {
    return {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    };
}
