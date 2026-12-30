'use strict';
/* Jogo dentro do itch.io (itchpack.js): o pacote roda numa moldura de outro site, falando com o servidor; pacote velho abre a página do servidor ali mesmo; servidor fora do ar avisa;
   navegador que proíbe guardar dados não trava; e site que não é o itch.io continua barrado.
   Uso: node tests/itch.js [servidor|jogo]   (Playwright, como no smoke) */
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), net = require('net');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', only = process.argv[2] || '';
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const P = 4300 + Math.floor(Math.random() * 300) * 3, GAME = 'http://127.0.0.1:' + P, CDN = 'http://localhost:' + (P + 1), PAGE = 'http://localhost:' + (P + 2);   // servidor, onde o itch.io guarda os arquivos, página do jogo no itch.io
const TYPES = { html: 'text/html; charset=utf-8', js: 'application/javascript', css: 'text/css', json: 'application/json', png: 'image/png', mp3: 'audio/mpeg' };
function boot(dir, env, root) { const p = spawn(process.execPath, ['server.js'], { cwd: root || ROOT, env: Object.assign({}, process.env, { PORT: String(P), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0', ITCH_TEST_ORIGIN: CDN + ' ' + PAGE }, env || {}), stdio: 'ignore' }); return p; }
async function up() { for (let i = 0; i < 80; i++) { try { if ((await fetch(GAME + '/healthz')).ok) return; } catch (e) { } await sleep(250); } throw new Error('servidor não subiu'); }
const stop = (p) => new Promise((r) => { if (p.exitCode !== null) return r(); p.once('exit', r); p.kill('SIGTERM'); setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { } }, 8000); });
function wsTry(origin) { return new Promise((res) => { const s = net.connect(P, '127.0.0.1', () => s.write('GET /ws HTTP/1.1\r\nHost: 127.0.0.1:' + P + '\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nOrigin: ' + origin + '\r\n\r\n')); s.once('data', (d) => { res(+String(d).split(' ')[1]); s.destroy(); }); s.once('error', () => res(0)); }); }

async function servidor() {
    console.log('\n== servidor'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-itch-')); let s = boot(dir); const post = (o) => fetch(GAME + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json', Origin: o }, body: '{"username":"x","password":"y"}' });
    try {
        await up(); const I = 'https://html-classic.itch.zone';
        let r = await post(I); ok(r.status !== 403 && r.headers.get('access-control-allow-origin') === I && !r.headers.get('access-control-allow-credentials'), 'API responde ao itch.io, sem cookies');
        r = await fetch(GAME + '/api/login', { method: 'OPTIONS', headers: { Origin: I } }); ok(r.status === 204 && /authorization/i.test(r.headers.get('access-control-allow-headers')), 'pergunta prévia do navegador');
        r = await fetch(GAME + '/healthz', { headers: { Origin: I } }); const h = await r.json(); ok(r.headers.get('access-control-allow-origin') === I && h.pk === require('../itchpack').hash(path.join(ROOT, 'public')), 'impressão digital dos arquivos em /healthz');
        for (const o of ['https://exemplo.com', 'https://itch.zone.exemplo.com', 'https://falsoitch.zone', 'http://html-classic.itch.zone']) { r = await post(o); ok(r.status === 403 && !r.headers.get('access-control-allow-origin'), 'API recusa ' + o); }
        ok(await wsTry(I) === 101, 'canal rápido aceita o itch.io'); ok(await wsTry('https://exemplo.com') === 403, 'canal rápido recusa outro site');
        r = await fetch(GAME + '/'); ok(/frame-ancestors https:\/\/itch\.io https:\/\/\*\.itch\.io https:\/\/\*\.itch\.zone/.test(r.headers.get('content-security-policy')), 'só o itch.io pode abrir em moldura');
        await stop(s); s = boot(dir, { ITCH: '0' }); await up(); r = await fetch(GAME + '/'); ok(r.headers.get('x-frame-options') === 'DENY' && /frame-ancestors 'none'/.test(r.headers.get('content-security-policy')) && (await post(I)).status === 403 && await wsTry(I) === 403, 'ITCH=0 volta ao fechado de antes');
    } finally { await stop(s); fs.rmSync(dir, { recursive: true, force: true }); }
}

async function jogo() {
    console.log('\n== jogo na moldura'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-itch-')), srv = { p: boot(dir) }; let pack = new Map(require('../itchpack').build(path.join(ROOT, 'public'), GAME));
    const cdn = http.createServer((q, r) => { const f = decodeURIComponent(q.url.split('?')[0]).replace(/^\/html\/1\//, ''), b = pack.get(f); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }).listen(P + 1);
    const site = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); const src = q.url === '/direto' ? GAME + '/' : CDN + '/html/1/index.html'; r.end('<meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden}iframe{border:0;width:100%;height:100%}</style><iframe id="game_drop" allow="autoplay; fullscreen *; gamepad; clipboard-write" allowfullscreen src="' + src + '"></iframe>'); }).listen(P + 2);
    const { chromium } = require('playwright'), br = await chromium.launch(), reg = (u) => fetch(GAME + '/api/register', { method: 'POST', headers: { 'content-type': 'application/json', Origin: GAME }, body: JSON.stringify({ username: u, password: 'Abacate!9x' }) });
    const frame = async (p, re) => { for (let i = 0; i < 120; i++) { const f = p.frames().find((x) => re.test(x.url())); if (f) return f; await sleep(250); } throw new Error('moldura não abriu: ' + p.frames().map((x) => x.url()).join(' ')); };
    const login = async (f, u, pw) => { await f.waitForSelector('#auth-user', { timeout: 30000 }); await f.waitForFunction(() => typeof login === 'function', null, { timeout: 30000 }); await f.fill('#auth-user', u); await f.fill('#auth-pass', pw); await f.evaluate(() => document.querySelector('.login-box button[type=submit]').click()); await f.waitForFunction(() => { try { return !!currentUser && gameLoopStarted; } catch (e) { return false; } }, null, { timeout: 60000 }); await sleep(1500); };
    try {
        await up(); const a = await (await br.newContext()).newPage(); await a.goto(GAME); await login(a.mainFrame(), 'Admin', PW); await sleep(9000); await a.evaluate(async () => { worldDirty = true; await saveDataNow(); }); await a.close();
        await reg('Direto'); const d = await (await br.newContext()).newPage(); await d.goto(GAME); await login(d.mainFrame(), 'Direto', 'Abacate!9x'); await sleep(5500);   // a contagem de online é refeita a cada 5 s
        const errs = [], bad = [], see = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); }); };
        const c = await br.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); see(p); await p.goto(PAGE); let f = await frame(p, /jogo\.html/);
        ok(true, 'abre pelo pacote'); await f.waitForFunction(() => typeof register === 'function', null, { timeout: 30000 });
        ok(await f.waitForFunction(() => { const e = document.getElementById('login-online'); return !e.hidden && /^1 jogador online$/.test(e.textContent); }, null, { timeout: 20000 }).then(() => true, () => false), 'tela de entrada mostra quantos estão online');
        await reg('Moldura'); await login(f, 'Moldura', 'Abacate!9x'); ok(true, 'entra com nome e senha');
        ok(await f.evaluate(() => document.scripts[5].src.startsWith(location.origin) && MS_HOME !== location.origin), 'arquivos vêm do itch.io e o jogo fala com o servidor');
        await sleep(3000); ok(await f.evaluate(() => Net.ping() !== null), 'canal com o servidor'); 
        const seen = (x, n) => x.waitForFunction((n) => { try { return !!otherPlayers[n]; } catch (e) { return false; } }, n, { timeout: 15000 }).then(() => true, () => false);
        ok(await seen(f, 'Direto') && await seen(d.mainFrame(), 'Moldura'), 'joga no mesmo mundo de quem entra pelo endereço normal');
        const w0 = await f.evaluate(() => player.x); await p.mouse.click(640, 360); await p.keyboard.down('d'); await sleep(900); await p.keyboard.up('d'); const w1 = await f.evaluate(() => player.x); ok(Math.abs(w1 - w0) > 20, 'teclado mexe o personagem (' + Math.round(w1 - w0) + ' px)');
        const money = await f.evaluate(async () => { player.stats.hp = Math.max(1, player.stats.hp - 1); return (await saveDataNow(false, { wait: true })) === true; }); ok(money, 'progresso salvo no servidor');
        const w2 = await f.evaluate(() => Math.round(player.x)); await p.reload(); f = await frame(p, /jogo\.html/); await sleep(4000); let back = await f.waitForFunction(() => { try { return currentUser === 'Moldura' && gameLoopStarted; } catch (e) { return false; } }, null, { timeout: 25000 }).then(() => true, () => false); if (!back) await login(f, 'Moldura', 'Abacate!9x'); ok(Math.abs(await f.evaluate(() => player.x) - w2) < 60, 'recarregar volta ao mesmo lugar' + (back ? ', sem pedir a senha' : ''));
        ok(!errs.length, 'sem erro na página ' + errs.slice(0, 3).join(' | ')); ok(!bad.length, 'nenhum arquivo faltando ' + bad.slice(0, 4).join(' | '));

        // navegador que proíbe guardar dados na moldura
        const c2 = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await c2.addInitScript(() => { if (window !== top) for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('negado', 'SecurityError'); } }); });
        const m = await c2.newPage(); see(m); await m.goto(PAGE); const mf = await frame(m, /jogo\.html/); await reg('Celular'); await login(mf, 'Celular', 'Abacate!9x'); ok(await mf.evaluate(() => Mobile.on() && currentUser === 'Celular') && !errs.length, 'celular, com o navegador proibindo guardar dados ' + errs.slice(0, 3).join(' | ')); await c2.close();

        // pacote velho
        const k = 'index.html', real = pack.get(k); pack.set(k, Buffer.from(String(real).replace(/PK = "[^"]+"/, 'PK = "velho"'))); const o = await (await br.newContext()).newPage(); await o.goto(PAGE); const of = await frame(o, new RegExp('^' + GAME.replace(/\./g, '\\.') + '/$')); await login(of, 'Moldura', 'Abacate!9x'); ok(true, 'pacote velho abre a versão nova, dentro da moldura'); pack.set(k, real); await o.close();
        ok(await f.waitForFunction(() => !!document.getElementById('session-dead-overlay'), null, { timeout: 15000 }).then(() => true, () => false), 'sessão única vale também na moldura'); await c.close();

        // servidor fora do ar
        await d.close(); await stop(srv.p); const x = await (await br.newContext({ locale: 'en-US' })).newPage(); await x.goto(PAGE); const xf = await frame(x, /index\.html/); await xf.waitForSelector('#b:not([hidden])', { timeout: 60000 }); ok(/did not answer/.test(await xf.textContent('#t')), 'servidor fora do ar: avisa e oferece tentar de novo');
        srv.p = boot(dir); await up(); await xf.click('#b'); ok(!!await frame(x, /jogo\.html/), 'tentar de novo abre o jogo');
        // site qualquer
        await stop(srv.p); srv.p = boot(dir, { ITCH_TEST_ORIGIN: '' }); await up(); const z = await (await br.newContext()).newPage(); await z.goto(PAGE + '/direto'); await sleep(2500); ok(!await z.frames()[1].evaluate(() => !!document.getElementById('auth-user')).catch(() => false), 'site que não é o itch.io não abre o jogo em moldura');
    } finally { await br.close(); cdn.close(); site.close(); await stop(srv.p); fs.rmSync(dir, { recursive: true, force: true }); }
}
(async () => { try { if (!only || only === 'servidor') await servidor(); if (!only || only === 'jogo') await jogo(); } catch (e) { console.error(e); failed++; } console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0); })();
