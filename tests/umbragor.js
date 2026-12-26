'use strict';
/* Teste do chefe Umbragor (public/umbragor.js, desenho em public/pixelumbragor.js). Uso: node tests/umbragor.js   (precisa do playwright, como o smoke.js).
   Confere: ele não existe em catálogo, mapa, evento nem mundo salvo; todos os quadros do desenho cabem inteiros; cada golpe acerta quem fica na área e
   poupa quem sai dela; com pouca vida ele perde o controle; ao cair, some sem erro.
   SHOTS=pasta grava fotos (e VIDEO=1 um vídeo) dele numa cena montada só na tela do teste. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', PW2 = 'Abacate!9xz', SHOTS = process.env.SHOTS; let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-umb-')), port = 4600 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        const enter = async (user, pw) => {
            const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, SHOTS && process.env.VIDEO && user === 'Admin' ? { recordVideo: { dir: SHOTS, size: { width: 1280, height: 800 } } } : {})), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(user + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && /umbragor|Silenced|SpellFx/i.test(m.text())) errs.push(m.text()); });
            await p.goto(url + '/'); await p.fill('#auth-user', user); await p.fill('#auth-pass', pw); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
            await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.vulcao; } catch (e) { return false; } }, null, { timeout: 30000 }); return p;
        };
        const p = await enter('Admin', PW); await wait(1500);

        /* fora do jogo */
        const out = await p.evaluate(() => { const hits = []; for (const k in gameMaps) for (const e of gameMaps[k].entities || []) if (e && (e.dbKey === 'umbragor' || /umbragor/i.test(e.name || ''))) hits.push(k); return [!!window.Umbragor, 'umbragor' in npcDB, 'umbragor' in CATALOG.CREATURES, 'umbragor' in Balance.MOBS, hits.length, JSON.stringify(window.EventToggles || {}).includes('umbragor'), Rift.BOSSES.some((b) => b.k === 'umbragor')]; });
        ok(out[0] && !out.slice(1).some(Boolean), 'não está no catálogo, na tabela de monstros, em mapa nenhum, em evento nem na Fenda', out);

        /* desenho */
        const cut = await p.evaluate(() => { const U = PX.Umbragor, bad = []; let n = 0, worst = 0; for (const m in U.N) for (const rage of [false, true]) for (let i = 0; i < U.N[m]; i++) { const t = performance.now(), r = U.frame(m, i / U.N[m], rage); worst = Math.max(worst, performance.now() - t); n++; if (r.cut || r.cv.height < 120) bad.push(m + i); } return [n, bad, Math.round(worst)]; });
        ok(cut[0] === 156 && !cut[1].length, 'nenhum quadro sai cortado (quadros, cortados, ms do mais lento)', cut);

        /* cena da luta: só na tela deste navegador */
        await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'Teste2', password: PW2 }) });
        const q = await enter('Teste2', PW2); await q.evaluate(() => { try { Chargen.close(); } catch (e) { } document.getElementById('login-overlay').style.display = 'none'; player.look = Art.defaultLook(); });
        await p.bringToFront();   // página escondida não desenha, e a luta roda junto com o desenho
        const at = await p.evaluate(() => { const m = gameMaps.vulcao, W = m.width, H = m.height; let best = null; for (let x = 420; x < W - 420; x += 40) for (let y = 460; y < H - 260; y += 40) { let n = 0; for (const o of m.entities) { if (o.active === false || o.type === 'enemy' || o.type === 'paint') continue; const cx = o.x + (o.w || 30) / 2, cy = o.y + (o.h || 30), dx = Math.abs(cx - x), dy = cy - y; if (dx < 420 && dy > -230 && dy < 260) n += /bones|bone/.test(o.kind || '') ? 1 : 10; } if (Art.isWater && Art.isWater(m, x, y)) n += 50; if (!best || n < best[0]) best = [n, x, y]; } return best; }); console.log('lugar', at);
        await q.evaluate(([, x, y]) => { switchMap('vulcao', x + 250, y + 95); }, at);
        await p.evaluate(([, x, y]) => {
            switchMap('vulcao', x + 215, y + 30); try { Env.setDebugFrac(0.5); Env.forceWeather('clear'); } catch (e) { } window._god = true; Umbragor.register(); window._o = Umbragor.make(x, y, 7777777); window._put = () => { const m = gameMaps.vulcao; m.entities = m.entities.filter((o) => o !== _o && (o.type !== 'enemy')); m.entities.push(_o); };
            setInterval(() => { if (_god) player.stats.hp = player.stats.maxHp; const m = gameMaps[currentMap]; if (m && currentMap === 'vulcao' && (!m.entities.includes(_o) || m.entities.some((o) => o.type === 'enemy' && o !== _o))) _put(); pendingCombatLogs.length = 0; if (_o.active && _o.hp > 0) { _o.aggroTarget = currentUser; if (_calm) _o.attackCooldown = 40; } }, 40);
            /* a cada quadro: ele fica no lugar durante o teste dos golpes (quem manda na posição dos monstros é o jogador anfitrião do mapa) e o dano é somado na hora, porque a vida volta sozinha.
               A vida dele é a do servidor, que não sabe desta luta e a devolve inteira: _hp segura a vida pedida pelo teste */
            window._dmg = 0; window._hp = null; const f0 = SpellFx.frame; SpellFx.frame = function () { if (_hp !== null) _o.hp = _hp; if (_calm) { _o.x = Math.round(x - _o.w / 2); _o.y = y - _o.h; } const h0 = player.stats.hp, r = f0.apply(this, arguments); if (player.stats.hp < h0) _dmg += h0 - player.stats.hp; return r; };
            window._calm = true; try { HudFull.set(true, true); } catch (e) { } const c = document.createElement('style'); c.textContent = '#quest-tracker,#hover-hint,#key-hints,#chat-container,#wb-hud{display:none!important}'; document.head.appendChild(c);
        }, at); await wait(6000);
        const shot = async (n) => { if (SHOTS) { await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 88 }); console.log('foto', n); } };
        const pos = (dx, dy) => p.evaluate(([dx, dy, x, y]) => { player.x = player.destX = x + dx; player.y = player.destY = y + dy; }, [dx, dy, at[1], at[2]]);   // a partir do lugar dele, e não de _o.x: entre um quadro e outro a rede pode ter puxado o boss
        const quiet = () => p.evaluate(([, x, y]) => { const s = Umbragor._state(_o); s.cast = null; s.haz.length = 0; s.slot = 1e12; _o.x = x - _o.w / 2; _o.y = y - _o.h; _o.active = true; }, at);
        await quiet(); ok(await p.evaluate(() => { const e = document.getElementById('umb-bar'); return !!e && e.style.display === 'block' && /Umbragor/.test(e.textContent); }), 'a barra de vida aparece perto dele'); await wait(5200); await quiet(); await pos(230, 40); await wait(400); await shot('cena'); if (SHOTS) console.log('outros', await p.evaluate(() => JSON.stringify(Object.keys(otherPlayers).map((k) => [k, otherPlayers[k].x, otherPlayers[k].y, player.x, player.y]))));

        /* cada golpe: acerta quem fica, poupa quem sai */
        const strike = async (k, dx, dy, ms, photos) => {
            await quiet(); await pos(dx, dy); await wait(150); await p.evaluate(([k, dx, dy]) => { _god = false; _dmg = 0; player.stats.hp = player.stats.maxHp = 1e6; const s = Umbragor._state(_o); s.slot = 1e12; Umbragor._cast(_o, k); _o.attackCooldown = 60; }, [k, dx, dy]);
            const t0 = Date.now(); for (const [n, at2] of photos || []) { const w = at2 - (Date.now() - t0); if (w > 0) await wait(w); await shot(n); } const w = ms - (Date.now() - t0); if (w > 0) await wait(w);
            return p.evaluate(() => { const d = _dmg; _god = true; _o.attackCooldown = 30; return d; });
        };
        const s1 = await strike('slam', 150, 20, 1900, [['quebra-1', 850], ['quebra-2', 1330]]), s2 = await strike('slam', -260, -40, 200); await pos(-275, 200); await p.evaluate(() => { player.stats.hp = 1e6; _dmg = 0; _god = false; }); await wait(1600); const s3 = await p.evaluate(() => { const d = _dmg; _god = true; return d; });
        ok(s1 > 100, 'Quebra-Chão acerta quem fica na frente', s1); ok(s3 === 0, 'e poupa quem sai da área', s3);
        await quiet(); await pos(170, 20); await p.evaluate(() => { _calm = false; Umbragor._state(_o).slot = 1e12; _o.attackCooldown = 6; }); await wait(60); await shot('garra-1'); await p.evaluate(() => { _o.attackCooldown = 90; }); await wait(110); await shot('garra-2'); ok(await p.evaluate(() => Umbragor._state(_o).hit > 0), 'a garra desce quando o golpe comum acerta'); await p.evaluate(() => { _calm = true; });
        const b1 = await strike('breath', 260, 30, 2700, [['sopro-1', 900], ['sopro-2', 1750]]); ok(b1 > 100, 'Sopro de Baixo queima quem fica no cone', b1);
        const f1 = await strike('flap', 210, 60, 2700, [['vendaval', 700], ['vendaval-2', 2480]]), moved = await p.evaluate(([, x, y]) => Math.round(Math.hypot(player.x - x, player.y - y)), at); ok(moved > 225, 'Vendaval empurra para longe', moved);
        const f2 = await strike('flap', 200, 60, 1600); await pos(60, 40); await p.evaluate(() => { player.stats.hp = 1e6; _dmg = 0; _god = false; }); await wait(1300); const f3 = await p.evaluate(() => { const d = _dmg; _god = true; return d; }); ok(f1 > 0, 'e a terceira batida fere quem ficou no anel', f1); ok(f3 === 0, 'colado nele, nada', f3);
        /* computador lento: um quadro só engole a hora do dano (79% do golpe) e a do empurrão (80,6%). Vale onde o jogador estava, não aonde a batida o joga */
        const skip = async (dx) => { await quiet(); await pos(dx, 0); await wait(150); return p.evaluate(async ([dx, x, y]) => { _god = false; _dmg = 0; player.stats.hp = player.stats.maxHp = 1e6; const s = Umbragor._state(_o); s.slot = 1e12; Umbragor._cast(_o, 'flap'); _o.attackCooldown = 60; const c = s.cast, left = (u) => c.t0 + c.ms * u - Date.now(); await new Promise((r) => setTimeout(r, left(0.55))); player.x = player.destX = x + dx; player.y = player.destY = y; const h = s.haz[0], had = !!h && !h.done; while (left(0.83) > 0); await new Promise((r) => setTimeout(r, 500)); const d = _dmg; _god = true; return [d, had]; }, [dx, at[1], at[2]]); };
        const k1 = await skip(310), k2 = await skip(140); ok(k1[1] && k1[0] > 0, 'com o jogo travando, o Vendaval ainda fere quem estava no anel', k1); ok(k2[1] && k2[0] === 0, 'e ainda poupa quem estava colado nele', k2);
        await quiet(); await p.evaluate(() => { _hp = _o.maxHp * 0.39; }); await wait(700); ok(await p.evaluate(() => Umbragor._state(_o).rage === 1), 'abaixo de 40% da vida ele perde o controle'); await wait(900); const r1 = await strike('rain', 230, 40, 3000, [['raiva', 1560]]); ok(r1 >= 0, 'Brasas do Sol cai sem erro', r1);

        /* luta solta, para ver a troca de golpes */
        await quiet(); await pos(200, 40); await p.evaluate(() => { _hp = null; _o.hp = _o.maxHp; const s = Umbragor._state(_o); s.slot = 0; _calm = false; }); const seen = new Set(); for (let i = 0; i < 60; i++) { const c = await p.evaluate(() => { const s = Umbragor._state(_o); return s.cast ? s.cast.k : ''; }); if (c) seen.add(c); if (i % 12 === 6) { await pos(200 - i * 5, 60 + (i % 24)); } await wait(400); } await p.evaluate(() => { _calm = true; }); ok(seen.size >= 2, 'solto, alterna os golpes sozinho', [...seen]);
        /* andando */
        await quiet(); await pos(470, 60); await p.evaluate(() => { _calm = false; _o.attackCooldown = 0; }); await wait(1300); await shot('andando');
        /* queda */
        await quiet(); await pos(210, 50); await wait(300); await p.evaluate(() => { _calm = true; _o.hp = 0; _o.active = false; }); await wait(120); await p.evaluate(() => { window._put = () => { }; const m = gameMaps.vulcao; m.entities = m.entities.filter((o) => o !== _o); }); await wait(900); await shot('queda'); await wait(2200); ok(await p.evaluate(() => document.getElementById('umb-bar').style.display === 'none'), 'ao cair, a barra some');
        await p.evaluate(() => { delete npcDB.umbragor; const m = gameMaps.vulcao; m.entities = m.entities.filter((o) => o !== _o); });
        const w = await p.evaluate(async () => { const r = await fetch('/api/world').catch(() => null); return r && r.ok ? (await r.text()).includes('umbragor') : false; }); ok(!w, 'nada dele no mundo do servidor');
        ok(!errs.length, 'sem erros no navegador', errs.slice(0, 5)); if (SHOTS && process.env.VIDEO) await p.context().close();
    } catch (e) { console.log('exceção', e.stack); failed++; } finally { await browser.close(); srv.kill(); console.log(failed ? failed + ' falha(s)' : 'tudo certo'); setTimeout(() => process.exit(failed ? 1 : 0), 400); }
})();
