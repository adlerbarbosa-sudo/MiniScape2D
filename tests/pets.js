'use strict';
/* Teste dos pets e montarias em pixel e do jeito de montar (public/pixelpet.js, pixelhook.js, pets.js, stats.js). Uso: node tests/pets.js   (precisa do playwright, como o smoke.js)
   Confere: todos crescem com o nível e mudam de forma no 10; golem do tamanho de uma árvore; cada montaria com a sua pose; só raro para cima é montável (cliente e servidor);
   andar montado > andar a pé, correr montado > andar montado e > correr a pé; correr gasta o fôlego da montaria e não a energia. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PW2 = 'Abacate!9xz'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-pets-')), port = 4000 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const enter = async (user, pw) => {
        const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 } })).newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text().slice(0, 300)); });
        await page.goto(url + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pw); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const p = await enter('Admin', PW); await p.waitForTimeout(2000);   // os módulos que embrulham o update já entraram
        const art = await p.evaluate(() => {
            const size = (r) => { const q = [r.back, r.front].filter(Boolean), y0 = Math.min(...q.map((v) => v.y)), y1 = Math.max(...q.map((v) => v.y + v.cv.height)); let n = 0; q.forEach((v) => { const d = v.cv.getContext('2d').getImageData(0, 0, v.cv.width, v.cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; }); return { h: y1 - y0, n }; };
            const small = [], area = {}; for (const id of Pets.PET_IDS) { const s = [1, 5, 9, 10].map((l) => size(PX.Pet.frame('pet', id, 'side', 'idle', 3, l, 0))); area[id] = s.map((q) => q.n); if (!(s[0].n < s[1].n && s[1].n < s[2].n && s[2].n * 1.3 < s[3].n)) small.push(id + ':' + s.map((q) => q.n)); }
            const poses = {}, same = []; for (const id of Object.keys(PX.Pet.RIDE)) { const k = JSON.stringify(PX.Pet.RIDE[id]); if (poses[k]) same.push(id + '=' + poses[k]); poses[k] = id; }
            return { small, same, golem: size(PX.Pet.frame('pet', 'golem', 'front', 'idle', 3, 10, 0)).h * 2 };
        });
        ok(!art.small.length, 'todo pet cresce e a forma final é bem maior ' + art.small); ok(!art.same.length, 'cada montaria tem a sua pose ' + art.same); ok(art.golem >= 85 && art.golem <= 135, 'golem evoluído do tamanho de uma árvore (' + art.golem + ' px)');
        const flap = await p.evaluate(() => Object.entries(Pets.cfg.FLAP).filter(([, f]) => !(f[0] < f[1] && f[1] < f[2] && f[2] <= 3)).map(([k]) => k)); ok(!flap.length, 'quem voa bate as asas em ritmo calmo (até 3 por segundo) ' + flap);
        const rule = await p.evaluate(() => { player.pets = {}; player.mounts = {}; for (const i of Pets.PET_IDS) player.pets[i] = { lvl: 10, xp: 0 }; for (const i of Pets.MOUNT_IDS) player.mounts[i] = { lvl: 1, xp: 0 }; const y = [], n = []; for (const i of Pets.PET_IDS) { Pets.equip(i); (Pets.mountPet() ? y : n).push(i); if (Pets.bonus() && !Object.values(Pets.bonus()).some((v) => v > 0)) n.push('sem bônus: ' + i); Pets.dismountPet(); } Pets.unequip(); return { y, n }; });
        ok(rule.y.sort().join() === 'dragao_fogo,dragao_gelo,fada,fenix,golem,lobinho', 'só raro para cima é montável: ' + rule.y); ok(rule.n.sort().join() === 'cachorro,coelho,coruja,gato,raposa,slime', 'comuns e incomuns ficam com o dono e com o bônus: ' + rule.n);
        // velocidade pedida ao jogo (px por quadro), sem depender dos quadros por segundo da máquina
        const sp = await p.evaluate(async () => {
            const real = Stats.tick; let seen = 0; Stats.tick = function () { const r = real.apply(this, arguments); seen = player.speed; return r; }; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            const both = async () => { const o = []; for (const run of [false, true]) { Stats.setRun(run); await wait(220); o.push(+(seen * (1 + Stats.moveBonus() / 100)).toFixed(2)); } Stats.setRun(false); await wait(60); return o; };
            const out = { pe: await both() }; for (const m of Pets.MOUNT_IDS) { player.mount = m; Pets.mount(); out[m] = await both(); Pets.dismount(); } for (const i of ['lobinho', 'dragao_fogo', 'fenix']) { Pets.equip(i); Pets.mountPet(); out[i] = await both(); Pets.dismountPet(); } Pets.unequip(); Stats.tick = real; return out;
        });
        const bad = Object.keys(sp).filter((k) => k !== 'pe' && !(sp[k][0] > sp.pe[0] * 1.15 && sp[k][1] > sp[k][0] * 1.2 && sp[k][1] > sp.pe[1])); ok(!bad.length, 'andar montado > a pé e correr montado > andar montado ' + JSON.stringify(sp));
        const st = await p.evaluate(async () => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms)); player.mount = 'cav_marrom'; Pets.mount(); player.energy = 50; Stats.setRun(true); const a = Stats.state(); const iv = setInterval(() => Stats.spd(true), 5); await wait(1200); clearInterval(iv); const b = Stats.state();
            Pets.dismount(); player.mount = 'dragao'; Pets.mount(); await wait(60); const c = Stats.state(); Stats.setRun(false); await wait(900); const d = Stats.state(); Pets.dismount(); return { a: a.breath, b: b.breath, e: b.energy, c: c.breath, d: d.breath };
        });
        ok(st.b < st.a - 2 && st.e > 50, 'correr montado gasta o fôlego da montaria e o jogador descansa ' + JSON.stringify(st)); ok(st.c < st.a - 1, 'trocar de montaria não enche o fôlego'); ok(st.d > st.c, 'parada, a montaria recupera');
        /* ---- servidor e outro jogador ---- */
        await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'Teste2', password: PW2 }) });
        const q = await enter('Teste2', PW2); await q.evaluate(() => { try { Chargen.close(); } catch (e) { } switchMap('floresta', 640, 760); });
        await p.evaluate(() => { switchMap('floresta', 640, 700); Pets.equip('golem'); Pets.mountPet(); }); await q.waitForFunction(() => { const o = Pets._P.others.Admin; return o && o.pet && o.pet.m === 1; }, null, { timeout: 9000 }).then(() => ok(true, 'o outro jogador vê a montaria')).catch(() => ok(false, 'o outro jogador vê a montaria'));
        await p.evaluate(() => { const o = Pets.fill; Pets.dismountPet(); Pets.equip('gato'); const f = Net.sync; Net.sync = function (d) { Pets._P.pm = false; if (d) { Object.defineProperty(d, 'pet', { value: { id: 'gato', l: 10, m: 1 }, enumerable: true, writable: false }); } return f.apply(this, arguments); }; });
        await q.waitForFunction(() => { const o = Pets._P.others.Admin; return o && o.pet && o.pet.id === 'gato'; }, null, { timeout: 9000 }).catch(() => { }); const g = await q.evaluate(() => (Pets._P.others.Admin || {}).pet); ok(g && g.id === 'gato' && !g.m, 'quem tenta montar num gato aparece a pé para os outros ' + JSON.stringify(g));
        ok(!errs.length, 'sem erros no console ' + errs.slice(0, 3).join(' | '));
    } catch (e) { ok(false, 'exceção: ' + (e && e.stack || e)); } finally { await browser.close(); srv.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
    console.log(failed ? '\n' + failed + ' falha(s)' : '\ntudo certo'); process.exit(failed ? 1 : 0);
})();
