'use strict';
/* Tela de entrada (public/login/): abas, conta nova pela aba de criar, nome lembrado, volta sozinha, teclado do celular, menos movimento e cena que para quando o jogo abre.
   Uso: node tests/login.js (precisa do playwright e do Chromium, como o smoke.js). Sai com código 1 se algo falhar. */
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Login-Teste-Forte-123', PASS = 'Abacate!9x', port = 3700 + Math.floor(Math.random() * 90), H = 'http://127.0.0.1:' + port; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-login-')), srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    for (let i = 0; i < 60; i++) { try { if ((await fetch(H + '/healthz')).ok) break; } catch (e) { } await sleep(250); }
    const br = await require('playwright').chromium.launch(), errs = [], open = async (o, u) => { const c = await br.newContext(o), p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(H + (u || '/')); return p; };
    const live = (p) => p.waitForFunction(() => window._loginScene && _loginScene.S.ready, null, { timeout: 20000 }), inGame = (p) => p.waitForFunction(() => { try { return !!currentUser && gameLoopStarted && document.getElementById('login-overlay').style.display === 'none'; } catch (e) { return false; } }, null, { timeout: 30000 });
    try {
        {
            const p = await open({ viewport: { width: 1280, height: 720 } }, '/'); await live(p);
            const d = await p.evaluate(async () => { const c = document.getElementById('login-scene'), g = c.getContext('2d'), snap = () => g.getImageData(0, 0, c.width, c.height).data, a = snap(); await new Promise((r) => setTimeout(r, 700)); const b = snap(); let k = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1]) k++; _loginScene.at(0.25, 5); const day = snap(); _loginScene.at(0.78, 5); const night = snap(), lum = (q) => { let s = 0; for (let i = 0; i < q.length; i += 4) s += q[i] + q[i + 1] + q[i + 2]; return s / q.length; }; return { k, day: lum(day), night: lum(night) }; });
            ok(d.k > 200, 'a cena se mexe (' + d.k + ' pontos em 0,7 s)'); ok(d.day > d.night * 1.6, 'a cena tem dia e noite'); await p.context().close();
        }
        const p = await open({ viewport: { width: 1280, height: 720 } }); await live(p);
        ok(await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).type === 'submit'), 'o primeiro botão "entrar" da página é o de enviar');
        await p.click('#tab-criar'); await p.fill('#auth-user', 'Joana'); await p.fill('#auth-pass', '123'); await p.press('#auth-pass', 'Enter'); ok(/6 a 100/.test(await p.innerText('#login-msg')), 'criar conta: a regra da senha é a mesma');
        await p.fill('#auth-pass', PASS); await p.click('.login-btn'); await p.waitForFunction(() => Chargen.isOpen()); ok(await p.inputValue('#cg-name') === 'Joana', 'o nome vai para a tela de aparência'); await p.click('.cg-ok'); await inGame(p); ok(await p.evaluate(() => currentUser) === 'Joana', 'conta criada pela aba nova entra no jogo');
        const t = await p.evaluate(() => _loginScene.S.t); await sleep(500); ok(await p.evaluate(() => _loginScene.S.t) === t, 'com o jogo aberto a cena fica parada');
        await p.reload(); await inGame(p); ok(true, 'recarregou: volta sozinha, sem senha');
        await p.evaluate(() => { Resume.forget(); }); await p.goto(H + '/'); ok(await p.inputValue('#auth-user') === 'Joana' && await p.evaluate(() => LoginTela.tab()) === 'entrar', 'lembra o nome e abre em "Já tenho conta"');
        await p.fill('#auth-pass', 'errada-1'); await p.click('.login-btn'); await p.waitForFunction(() => /incorret|senha/i.test(document.getElementById('login-msg').innerText) && !/Digite|Autentic/.test(document.getElementById('login-msg').innerText)); ok(true, 'senha errada avisa: ' + await p.innerText('#login-msg')); await p.fill('#auth-pass', PASS); await sleep(700); await p.press('#auth-pass', 'Enter'); await inGame(p); ok(true, 'entra com a senha');
        for (const [w, h, kb] of [[390, 844, 480], [360, 640, 330], [844, 390, 190]]) {
            const q = await open({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' }); await live(q);
            const fit = () => q.evaluate(() => { const r = document.querySelector('.login-box').getBoundingClientRect(), b = document.querySelector('.login-btn').getBoundingClientRect(), t = document.querySelector('.login-tabs').getBoundingClientRect(); return t.top >= -1 && b.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; });
            ok(await fit(), 'celular ' + w + 'x' + h + ': caixa inteira na tela'); await q.click('#tab-criar'); await q.focus('#auth-pass'); await q.setViewportSize({ width: w, height: kb }); await q.waitForFunction(() => document.documentElement.classList.contains('teclado'), null, { timeout: 5000 }).catch(() => { }); await sleep(300); ok(await fit(), 'celular ' + w + 'x' + h + ' com teclado (' + kb + '): abas, campos e botão à vista'); await q.context().close();
        }
        const f = await open({ viewport: { width: 1000, height: 700 } }); await f.evaluate(() => { localStorage.setItem('miniscape_users', JSON.stringify({ Velho: 'segredo-1' })); localStorage.setItem('miniscape_save_v58_Velho', '{}'); }); await f.reload(); ok(await f.evaluate(() => !JSON.stringify({ ...localStorage }).includes('segredo-1') && localStorage.getItem('miniscape_save_v58_Velho') === '{}'), 'senha antiga some do aparelho e o progresso fica');
        await f.route('**/api/register', (q) => q.abort()); await f.click('#tab-criar'); await f.fill('#auth-user', 'Semrede'); await f.fill('#auth-pass', PASS); await f.press('#auth-pass', 'Enter'); await f.click('.cg-ok'); await f.waitForFunction(() => /Sem conexão/.test(document.getElementById('cg-overlay').innerText)); ok(await f.evaluate((w) => !JSON.stringify({ ...localStorage }).includes(w), PASS), 'criar conta sem internet: avisa na aba nova e não guarda a senha');
        const r = await open({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' }); await live(r); const t1 = await r.evaluate(() => _loginScene.S.t); await sleep(500); ok(await r.evaluate(() => _loginScene.S.still && _loginScene.S.t) === t1 || t1 === 0, 'menos movimento: imagem parada');
        ok(!errs.length, 'sem erros na página ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'exceção: ' + e.stack); } finally { await br.close(); srv.kill('SIGTERM'); await sleep(600); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
