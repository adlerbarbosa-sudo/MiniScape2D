/* jogo + um olheiro na página: roda em qualquer navegador comum, sem automação dentro dele. node proxy.js <porta> <antes|depois> */
const http = require('http'), { spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const ROOT = process.env.GAME, PW = 'Smoke-Teste-Forte-123';
const SPY = `<script>(()=>{let n=0;const post=(p,b)=>fetch(p,{method:'POST',body:JSON.stringify(b)}).catch(()=>{});const id=Math.random().toString(36).slice(2,7);window.__keys=[];['keydown','keyup'].forEach(t=>window.addEventListener(t,e=>{__keys.push((t==='keyup'?'-':'')+e.key);if(__keys.length>60)__keys.shift()},true));setInterval(async()=>{try{const r=await fetch('/__poll?id='+id+'&n='+(++n));const c=await r.json();if(c.js){let v;try{v=await(0,eval)(c.js)}catch(e){v='ERRO '+e.message}post('/__res',{i:c.i,v:v===undefined?null:v})}}catch(e){}},80)})()</script>`;
module.exports = async (port, mode) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-real-')), up = port + 1000;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(up), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${up}/healthz`)).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 150)); }
    let last = 0, id = '', q = [], wait = {}, k = 0;
    const s = http.createServer((req, res) => {
        if (req.url.startsWith('/__poll')) { last = Date.now(); id = /id=(\w+)/.exec(req.url)[1]; res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(q.shift() || {})); }
        if (req.url === '/__res') { let b = ''; req.on('data', (d) => b += d); return req.on('end', () => { const m = JSON.parse(b); if (wait[m.i]) { wait[m.i](m.v); delete wait[m.i]; } res.end('ok'); }); }
        const h = Object.assign({}, req.headers, { 'accept-encoding': 'identity', host: '127.0.0.1:' + up }); if (h.origin) h.origin = 'http://127.0.0.1:' + up;
        const p = http.request({ port: up, host: '127.0.0.1', path: req.url, method: req.method, headers: h }, (r) => {
            const hd = Object.assign({}, r.headers); if (!/text\/html/.test(hd['content-type'] || '') || req.url.startsWith('/api')) { res.writeHead(r.statusCode, hd); return r.pipe(res); }
            let b = []; r.on('data', (d) => b.push(d)); r.on('end', () => { let t = Buffer.concat(b).toString('utf8'); if (mode === 'antes') t = t.replace(/<script src="atalhos\.js[^>]*><\/script>/, ''); t = t.replace('</head>', SPY + '</head>'); delete hd['content-length']; delete hd['content-security-policy']; delete hd.etag; hd['cache-control'] = 'no-store'; res.writeHead(r.statusCode, hd); res.end(t); });
        }); p.on('error', () => { res.statusCode = 502; res.end(); }); req.pipe(p);
    }).listen(port, '127.0.0.1');
    return { PW, url: `http://127.0.0.1:${port}/`, alive: () => Date.now() - last < 1300, id: () => id, ev: (js, ms) => new Promise((ok) => { const i = ++k; wait[i] = ok; q.push({ i, js }); setTimeout(() => { if (wait[i]) { delete wait[i]; q = q.filter((x) => x.i !== i); ok('SEM RESPOSTA'); } }, ms || 4000); }), end: () => { srv.kill(); s.close(); } };
};
