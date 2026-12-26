'use strict';
/* Teste de pets, montarias e asas (public/wings.js, pixeldrake.js, petart.js, pets.js). Uso: node tests/wings.js   (precisa do playwright, como o smoke.js)
   Confere: nenhum quadro sem asa ou com pixel transparente, andar diferente de correr, voo por cima de árvore e pedra (montado e pet seguidor), casa continua barrando,
   pouso em chão livre, profundidade de quem voa e o outro jogador vendo a corrida. SHOTS=pasta grava fotos. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PW2 = 'Abacate!9xz', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-wings-')), port = 3800 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const enter = async (user, pw) => {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 }), page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(user + ': ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(user + ': ' + m.text().slice(0, 300)); });
        await page.goto(url + '/'); await page.fill('#auth-user', user); await page.fill('#auth-pass', pw); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await page.waitForFunction(() => { try { return !!currentUser && !!player && Object.keys(gameMaps).length > 10; } catch (e) { return false; } }, null, { timeout: 20000 }); return page;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const p = await enter('Admin', PW), shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        /* ---- desenho: todas as asas, em todos os quadros ---- */
        const w = await p.evaluate(() => {
            const bad = [], N = PX.Wings.N; let n = 0;
            for (const kind of ['dragon', 'feather', 'fairy']) for (const pitch of [0, 1]) for (const mode of ['idle', 'walk', 'fly']) for (const view of ['front', 'back', 'side']) for (const side of [-1, 1]) for (const R of [12, 17, 24, 34]) {
                let lo = 1e9; for (let f = 0; f < N; f++) { const S = Math.ceil(R * 1.35) + 4, B = PX.Wings.layer({ kind, view, side, u: f / N, mode, R, c1: '#a8322a', c2: '#e0a050', pitch, w: S * 2, h: S * 2, sx: S, sy: S }); let c = 0, edge = 0; for (let i = 0; i < B.p.length; i++) if (B.p[i]) { c++; const x = i % B.w, y = (i / B.w) | 0; if (!x || !y || x === B.w - 1 || y === B.h - 1) edge++; } n++; lo = Math.min(lo, c); if (edge) bad.push([kind, view, mode, R, f, 'cortada'].join()); }
                if (lo < R * 1.5) bad.push([kind, view, mode, side, R, pitch, 'pequena ' + lo].join());
            }
            return { n, bad: bad.slice(0, 6), k: bad.length };
        }); ok(!w.k, w.n + ' quadros de asa: todas presentes e inteiras ' + JSON.stringify(w.bad));
        const a = await p.evaluate(() => {
            const semi = [], same = [], jump = []; const pic = (fn) => { const c = document.createElement('canvas'); c.width = c.height = 260; const g = c.getContext('2d'); g.fillStyle = '#fff'; fn(g); return g.getImageData(0, 0, 260, 260).data; };
            const diff = (a, b) => { let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] !== b[i] || a[i - 1] !== b[i - 1]) n++; return n; }, solid = (d) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 250) n++; return n; }, part = (d) => { let n = 0; for (let y = 0; y < 150; y++) for (let x = 0; x < 260; x++) { const v = d[(y * 260 + x) * 4 + 3]; if (v > 0 && v < 250) n++; } return n; };
            const one = (id, mount) => { for (const view of ['front', 'back', 'side']) { let mn = 1e9, d = 0, mean = 0; for (let k = 0; k < 12; k++) { const o = (run) => ({ view, flip: 1, t: 1, ph: k / 12 * 6.283, wp: k / 12, mv: 1, run, stage: 0 }), f = (run) => pic((g) => (mount ? PetArt.mount : PetArt.pet)(g, id, 130, 170, o(run), () => { })), A = f(false), B = f(true); mn = Math.min(mn, solid(A), solid(B)); mean += solid(A) / 12; d += diff(A, B); if (part(A) || part(B)) semi.push(id + view + k + ':' + part(A)); } if (d < 40) same.push(id + ' ' + view); if (mn < mean * 0.45) jump.push(id + ' ' + view + ' ' + mn + '/' + Math.round(mean)); } };
            Pets.PET_IDS.forEach((i) => one(i, false)); Pets.MOUNT_IDS.forEach((i) => one(i, true)); return { semi: semi.slice(0, 5), same, jump };
        }); ok(!a.semi.length, 'pets e montarias sem pixel transparente ' + a.semi); ok(!a.same.length, 'andar e correr são diferentes em todos ' + a.same); ok(!a.jump.length, 'nenhum quadro some ' + a.jump);
        const rd = await p.evaluate(() => {   // o tronco e a cabeça do cavaleiro (de lado e de costas) ficam livres: a asa não passa por cima dele, e a raiz dela não fica atrás dele; o pescoço do dragão sobe na frente, por isso a faixa de trás é a que conta
            const bad = []; let n = 0; const hit = (L, s, x0, x1, y0, y1) => { if (!L) return 0; const d = L.cv.getContext('2d').getImageData(0, 0, L.cv.width, L.cv.height).data; let c = 0; for (let y = 0; y < L.cv.height; y++) for (let x = 0; x < L.cv.width; x++) { const wx = x + L.x - s.x / 2, wy = y + L.y - s.y / 2; if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1 && d[(y * L.cv.width + x) * 4 + 3]) c++; } return c; };
            for (const v of ['side', 'back']) for (const m of ['idle', 'walk', 'run']) for (let st = 0; st < 4; st++) for (let f = 0; f < PX.Wings.N; f++) { const r = PX.Drake.frame(v, f, m, st), a = hit(r.front, r.seat, -4, 4, -20, -4), b = v === 'side' ? hit(r.back, r.seat, -4, 0, -20, -8) : 0; n++; if (!r.front || a > 2 || b > 14) bad.push([v, m, st, f, a, b].join()); }
            return { n, k: bad.length, bad: bad.slice(0, 6) };
        }); ok(!rd.k, 'asa do dragão não atravessa o cavaleiro em ' + rd.n + ' quadros ' + JSON.stringify(rd));
        /* ---- voo ---- */
        await p.evaluate(() => { for (const m of Pets.MOUNT_IDS) player.mounts[m] = { lvl: 5, xp: 0 }; for (const i of Pets.PET_IDS) player.pets[i] = { lvl: 10, xp: 0 }; player.mount = 'dragao'; const m = gameMaps.floresta; m.entities = m.entities.filter((o) => o.type !== 'enemy' && o.type !== 'npc'); switchMap('floresta', 700, 700); });
        // lugar vazio de verdade: monta um corredor de teste com árvore, pedra e casa
        const setup = () => p.evaluate(() => { const m = gameMaps.floresta; m.entities = m.entities.filter((o) => o.type === 'paint'); const mk = (o) => Object.assign({ active: true }, o); m.entities.push(mk({ id: 't_a', type: 'tree', x: 760, y: 610, w: 76, h: 96, hp: 5, maxHp: 5 }), mk({ id: 't_b', type: 'decor', kind: 'boulder', x: 900, y: 672, w: 48, h: 38 }), mk({ id: 't_c', type: 'house', style: 'cottage', x: 1050, y: 460, w: 200, h: 250 })); Pets._P.solidsT = 0; player.x = player.destX = 700; player.y = player.destY = 698; });
        const walk = async (ms) => { await p.evaluate(() => { keys.d = true; }); const seen = []; for (let t = 0; t < ms; t += 150) { await p.waitForTimeout(150); seen.push(await p.evaluate(() => [Math.round(player.x), Pets._P.mst.me ? Math.round(Pets._P.mst.me.lift || 0) : 0])); } await p.evaluate(() => { keys.d = false; }); return seen; };
        await setup(); await p.waitForTimeout(300); const foot = await walk(1500); ok(foot[foot.length - 1][0] < 800, 'a pé a árvore barra (x=' + foot[foot.length - 1][0] + ')');
        await setup(); await p.evaluate(() => { player.mount = 'cav_branco'; Pets.mount(); }); const horse = await walk(1200); ok(horse[horse.length - 1][0] < 800, 'cavalo também para na árvore'); await p.evaluate(() => Pets.dismount());
        await setup(); await p.evaluate(() => { player.mount = 'dragao'; Pets.mount(); }); await p.evaluate(() => { keys.d = true; }); await p.waitForFunction(() => player.x > 785, null, { timeout: 5000 }); await p.evaluate(() => { keys.d = false; }); await p.waitForTimeout(700); const up = await p.evaluate(() => Math.round(Pets._P.mst.me.lift)); await shot('dragao_arvore');
        const fl = await walk(4500), xs = fl.map((q) => q[0]); ok(up >= 20, 'o dragão ganha altura por cima da árvore (' + up + ')'); ok(xs[xs.length - 1] > 950 && xs[xs.length - 1] < 1100, 'passa pela pedra e a casa barra (x=' + xs[xs.length - 1] + ')');
        const z = await p.evaluate(() => [Pets.topOf(798, 640, 648, 30) > 706, Pets.topOf(700, 300, 308, 30)]); ok(z[0] && z[1] === 308, 'quem voa aparece por cima da árvore ' + z);
        // desmontar em cima da árvore
        const land = await p.evaluate(() => { player.x = player.destX = 798; player.y = player.destY = 700; Pets.dismount(); const o = gameMaps.floresta.entities.find((q) => q.id === 't_a'), h = getHitbox(o), hit = player.x - 10 < h.x + h.w && player.x + 10 > h.x && player.y - 10 < h.y + h.h && player.y + 10 > h.y; return [hit, Math.round(Math.hypot(player.x - 798, player.y - 700))]; }); ok(!land[0] && land[1] > 0 && land[1] < 80, 'desmontar em cima da árvore pousa ao lado ' + land);
        // pets seguidores
        const fol = async (id) => { await setup(); await p.evaluate((id) => { Pets.equip(id); player.x = player.destX = 560; Pets._P.fol = Object.create(null); }, id); await p.waitForTimeout(400); return p.evaluate(async () => { let low = 0; const o = gameMaps.floresta.entities.find((q) => q.id === 't_b'), h = getHitbox(o); for (let i = 0; i < 150; i++) { const F = Pets._P.fol.me; if (i === 0 && F) { F.x = 890; F.y = 700; player.x = player.destX = 1000; player.y = player.destY = 698; } await new Promise((r) => requestAnimationFrame(r)); const G = Pets._P.fol.me; if (G && G.x > h.x && G.x < h.x + h.w && G.y > h.y && G.y < h.y + h.h) low++; } return low; }); };
        const over = {}; for (const id of ['coruja', 'fada', 'fenix', 'dragao_fogo', 'dragao_gelo', 'gato', 'lobinho']) over[id] = await fol(id);
        ok(['coruja', 'fada', 'fenix', 'dragao_fogo', 'dragao_gelo'].every((i) => over[i] > 0), 'pets que voam passam por cima da pedra ' + JSON.stringify(over)); ok(!over.gato && !over.lobinho, 'pets de chão contornam');
        /* ---- outro jogador ---- */
        const reg = await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'Teste2', password: PW2 }) }).then((r) => r.json()); ok(reg.success, 'segunda conta');
        const q = await enter('Teste2', PW2); await q.evaluate(() => { try { Chargen.close(); } catch (e) { } switchMap('floresta', 640, 760); });
        await setup(); await p.evaluate(() => { player.mount = 'dragao'; Pets.mount(); Stats.setRun ? Stats.setRun(true) : 0; });
        const rn = await p.evaluate(() => { const b = {}; Pets.fill(b); return b; }); ok(rn.mount === 'dragao' && rn.rn !== undefined, 'manda a montaria e a corrida ' + JSON.stringify(rn));
        await p.evaluate(() => { const f = Pets.fill; Pets.fill = (b) => { f(b); b.rn = 1; }; }); await q.waitForFunction(() => { const o = Pets._P.others.Admin; return o && o.mount === 'dragao' && o.rn === 1; }, null, { timeout: 9000 }).then(() => ok(true, 'o outro jogador vê o dragão correndo'), () => ok(false, 'o outro jogador vê o dragão correndo'));
        /* ---- dragões míticos: andam no chão, correm, pulam uma vez só, voam até ficar parados e pousam ---- */
        const sk = () => p.evaluate(() => { const s = Pets._P.mst.me && Pets._P.mst.me.sky; return { ph: s ? s.ph : null, up: Pets.flying(), x: Math.round(player.x), fl: Pets.skyNet() }; }), untilPh = (ph, ms) => p.waitForFunction((ph) => { const s = Pets._P.mst.me && Pets._P.mst.me.sky; return s && s.ph === ph; }, ph, { timeout: ms || 6000, polling: 'raf' }).then(() => true, () => false);
        await setup(); await p.evaluate(() => { Pets.dismount(); player.mount = 'serpe'; Pets.mount(); Stats.setRun(false); window._ph = []; const go = () => { const s = Pets._P.mst.me && Pets._P.mst.me.sky; if (s && _ph[_ph.length - 1] !== s.ph) _ph.push(s.ph); requestAnimationFrame(go); }; go(); });
        await walk(1500); const g1 = await sk(); ok(g1.ph === 'ground' && !g1.up && g1.x < 800, 'andando, o dragão fica no chão e a árvore barra ' + JSON.stringify(g1));
        await p.evaluate(() => { player.x = player.destX = 100; player.y = player.destY = 698; Stats.setRun(true); keys.d = true; }); const jp = await untilPh('jump'), ar = await untilPh('air'); const g2 = await sk(); ok(jp && ar && g2.up && g2.fl === 1, 'correndo ele pula e levanta voo ' + JSON.stringify(g2));
        await q.waitForFunction(() => { const s = Pets._P.mst.Admin && Pets._P.mst.Admin.sky; return s && s.ph === 'air' && Pets.flyingOther('Admin'); }, null, { timeout: 9000 }).then(() => ok(true, 'o outro jogador vê o dragão no ar'), () => ok(false, 'o outro jogador vê o dragão no ar'));
        await p.evaluate(() => { keys.d = false; Stats.setRun(false); player.x = player.destX = 600; }); await p.waitForTimeout(400); const g3 = await walk(2600); const g4 = await sk(); ok(g4.ph === 'air' && g3[g3.length - 1][0] > 830, 'voando devagar continua no ar e passa por cima da árvore ' + JSON.stringify(g4));
        await p.evaluate(() => { player.x = player.destX = 798; player.y = player.destY = 700; Pets._P.solidsT = 0; PX.DragonAir.AIR.LAND_AFTER = 500; }); await p.waitForTimeout(3500); const g5 = await sk(); ok(g5.ph === 'air', 'não pousa em cima da árvore ' + g5.ph);
        await p.evaluate(() => { player.x = player.destX = 560; }); const ld = await untilPh('land', 8000), gr = await untilPh('ground'); const g6 = await sk(), seq = await p.evaluate(() => _ph.join()); ok(ld && gr && !g6.up && g6.fl === 0, 'parado um tempo, pousa'); ok(seq === 'ground,jump,air,land,ground', 'um pulo só, na ordem certa: ' + seq);
        await p.evaluate(() => { PX.DragonAir.AIR.LAND_AFTER = 30000; Pets.dismount(); });
        const ms = await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 30; i++) draw(); return (performance.now() - t) / 30; }); ok(ms < 25, 'desenha em ' + ms.toFixed(1) + ' ms por quadro');
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
    } catch (e) { ok(false, 'exceção: ' + e.stack.slice(0, 600)); if (errs.length) console.log(errs.slice(0, 5)); } finally { await browser.close(); srv.kill(); await new Promise((r) => { if (srv.exitCode !== null || srv.signalCode) r(); else srv.once('exit', r); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
    process.exit(failed ? 1 : 0);
})();
