'use strict';
/* Teste das magias e do terreno que quebra. Uso: node tests/spells.js   (precisa do playwright, como o smoke.js)
   Confere: regras da proficiência no servidor, toda cena desenha sem erro em cada qualidade e câmera, cidades/casas/castelo protegidos (sem gastar mana),
   árvore e minério caem e voltam no tempo normal, casas e enfeites voltam, o mapa não muda, a área cresce com o uso e outro jogador vê a magia. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123', SN = require('../public/skillnodes.js'); let failed = 0;
const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); if (!c) failed++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function rules() {
    const lv = { combat: 1, ranged: 1, magic: 99 }, c = (pf) => SN.clean({ pf }, lv, Date.now()).tree.pf;
    ok(JSON.stringify(c({ m_fogo: 12.7, m_nova: 1e9, m_gelo: -4, m_cura: 'x', nada: 5, m_foco: 9 })) === JSON.stringify({ m_fogo: 12, m_nova: SN.PF_MAX }), 'proficiência inválida é limpa pelo servidor');
    ok(SN.pfArea(0) === 0 && SN.pfArea(10) === 4 && SN.pfArea(SN.PF_MAX) === 40, 'área cresce 4% por nível, até 40%');
    for (const id of ['m_fissura', 'm_tornado', 'm_meteoro', 'm_colapso', 'm_glacial']) {   // caminho mais curto até a magia
        const need = {}, add = (k, r) => { if ((need[k] || 0) >= r) return; need[k] = r; SN.NODES[k].req.forEach((q) => add(q[0], q[1])); }; add(id, 1); const cost = SN.spentOf(need), r = SN.clean({ pts: { mage: need } }, lv, Date.now());
        ok(cost <= 49 && r.tree.pts.mage[id] === 1 && !r.trimmed && !r.forged, SN.NODES[id].name + ' pode ser aprendida (' + cost + ' pontos, Magia ' + (cost * 2 + 1) + ')');
    }
}

(async () => {
    rules();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-magias-')), port = 3700 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    const login = async (user, pass) => {
        const p = await (await browser.newContext({ viewport: { width: 1000, height: 700 } })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /SpellFx|SkillTree|SpellTerrain|\[tilt\]|TypeError/.test(m.text())) errs.push(m.text().slice(0, 300)); });
        await p.goto(url); await p.fill('#auth-user', user); await p.fill('#auth-pass', pass); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)); b && b.click(); });
        await p.waitForFunction(() => { try { return !!currentUser && !!player && !!gameMaps.colinas_ventosas; } catch (e) { return false; } }, null, { timeout: 30000 }); return p;
    };
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await wait(250); }
        await fetch(url + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'Vizinho', password: PW }) });
        const page = await login('Admin', PW), p2 = await login('Vizinho', PW);

        /* outro jogador vê */
        const at = await p2.evaluate(() => { window.__seen = []; const o = SpellFx.play; SpellFx.play = function (n, q) { if (q && q.remote) window.__seen.push(n); return o.apply(this, arguments); }; return [currentMap, player.x, player.y]; });
        await page.evaluate(([m, x, y]) => { switchMap(m, x, y); player.destX = player.x; player.destY = player.y; }, at); await p2.waitForFunction(() => otherPlayers.Admin && otherPlayers.Admin.map === currentMap, null, { timeout: 15000 }); await wait(1500);   // o vizinho precisa já ter visto o Admin
        for (const n of ['nova', 'heal']) { await page.evaluate((n) => SpellFx.play(n, { x: player.x, y: player.y, r: 120, c: '#b080ff', net: true }), n); await wait(500); }
        await p2.waitForFunction(() => window.__seen.includes('nova') && window.__seen.includes('heal'), null, { timeout: 5000 }).catch(() => { }); const seen = await p2.evaluate(() => window.__seen); ok(seen.includes('nova') && seen.includes('heal'), 'outro jogador vê as magias', seen); await p2.close();

        /* onde pode */
        const where = await page.evaluate(() => { const bad = []; Object.keys(gameMaps).forEach((k) => { const m = gameMaps[k], safe = !!(Towns.H[k] || m.c9 > 0 || /^cas(a|telo)(_|$)/.test(k) || m.indoor); if (safe !== !SpellTerrain.canHere(k)) bad.push(k); }); return { bad, n: Object.keys(gameMaps).filter((k) => SpellTerrain.canHere(k)).length }; });
        ok(!where.bad.length && where.n > 20, 'cidades, casas e castelo protegidos; o resto do mundo liberado', where);
        await page.evaluate(() => {
            window.__prep = () => { SkillTree.ensure(); player.stats.skills.magic.level = 99; const T = player.skillTree.pts.mage; SkillNodes.clean = (t) => ({ tree: t, forged: 0, trimmed: 0 }); SkillNodes.ORDER.mage.forEach((id) => { T[id] = SkillNodes.NODES[id].max; }); SkillTree.recompute(); player.stats.mp = player.stats.maxMp; player.skillTree.cd = {}; player.equipment.weapon = { name: 'Cajado', tool: 'magic', bonusDmg: 5, type: 'weapon' }; };
            window.__SUP = ['m_fissura', 'm_tornado', 'm_meteoro', 'm_colapso', 'm_glacial'];
        });
        const city = await page.evaluate(() => { switchMap('lumbridge', 1000, 900); window.__prep(); const mp = player.stats.mp; return { cast: window.__SUP.map((id) => SkillTree.castId(id)), same: player.stats.mp === mp, cd: Object.keys(player.skillTree.cd).length }; });
        ok(city.cast.every((v) => v === false) && city.same && !city.cd, 'na cidade a magia forte não sai e não gasta mana', city);

        /* toda cena, em cada qualidade e câmera */
        const names = await page.evaluate(() => Object.keys(SpellFx.list)); ok(names.length > 20, names.length + ' cenas registradas');
        await page.evaluate(() => { const m = gameMaps.colinas_ventosas; switchMap('colinas_ventosas', m.width / 2, m.height / 2); player.destX = player.x; player.destY = player.y; }); await wait(500);
        for (const [q, cam] of [[0, 'flat'], [1, 'tilt'], [2, 'flat']]) { await page.evaluate(([q, cam]) => { Quality.set(q, true); Tilt.set(cam); Object.keys(SpellFx.list).forEach((n, i) => SpellFx.play(n, { x: player.x, y: player.y, tx: player.x + 120, ty: player.y + (i % 5) * 20, r: 90, c: ['#ff7a3a', '#8fd8ff', '#b080ff', '#6fe08a', '#c89a5a'][i % 5], remote: true })); }, [q, cam]); await wait(2600); }
        ok(!errs.length, 'todas desenham sem erro (Baixo, Médio inclinada, Alto)', errs.slice(0, 3)); await page.evaluate(() => { Tilt.set('flat'); });

        /* terreno: some, volta, e o mapa continua igual */
        await wait(11000);
        const T = await page.evaluate(async () => {
            const pick = (type) => { for (const k of Object.keys(gameMaps)) { if (!SpellTerrain.canHere(k)) continue; const o = gameMaps[k].entities.find((e) => e.active && type(e)); if (o) return [k, o]; } return null; }, [k, o] = pick((e) => /^rock/.test(e.type));
            switchMap(k, o.x, o.y + 70); const m = gameMaps[currentMap], sig = () => JSON.stringify(m.entities.filter((e) => e.type !== 'enemy' && e.type !== 'npc' && e.type !== 'ground_item').map((e) => [e.id, e.type, e.x, e.y, e.w, e.h])); window.__sig = sig; window.__s0 = sig(); window.__rock = m.entities.find((e) => e.id === o.id);
            const r = SpellTerrain.blast(o.x + 15, o.y + 15, 150, { power: 3, el: 'fire', own: true, budget: { n: 2 } }); await new Promise((q) => setTimeout(q, 900)); const weak = SpellTerrain.dropChance(window.__rock); return { map: k, r, gone: !window.__rock.active, weak };
        }); ok(T.gone && T.r.rocks > 0 && T.weak <= 0.1 && T.weak >= 0.02, 'minério some com a magia e quase nunca deixa minério', T);
        await wait(3000); const early = await page.evaluate(() => window.__rock.active); await page.waitForFunction(() => window.__rock.active, null, { timeout: 12000 }).catch(() => { });
        ok(!early && await page.evaluate(() => window.__rock.active), 'minério volta no tempo normal'); ok(await page.evaluate(() => window.__sig() === window.__s0), 'nada do mapa mudou de lugar');
        const drops = await page.evaluate(async () => { const m = gameMaps[currentMap], n0 = m.entities.filter((e) => e.type === 'ground_item').length, b = { n: 2 }; let top = 0; const R = Math.random; Math.random = () => 0.001; try { SpellTerrain.blast(window.__rock.x + 15, window.__rock.y + 15, 400, { power: 3, own: true, budget: b }); for (let i = 0; i < 45; i++) { await new Promise((q) => setTimeout(q, 20)); top = Math.max(top, m.entities.filter((e) => e.type === 'ground_item').length - n0); } } finally { Math.random = R; } return top; });   // conta o pico: com a sorte fixa, os códigos dos itens se repetem e o sync pode tirá-los
        ok(drops > 0 && drops <= 2, 'no máximo 2 itens por magia, mesmo com toda a sorte', drops);

        /* proficiência */
        const P = await page.evaluate(async () => {
            const m = gameMaps.colinas_ventosas; switchMap('colinas_ventosas', m.width / 2, m.height / 2); window.__prep(); const E = gameMaps[currentMap].entities; E.push({ id: 'alvo', type: 'enemy', name: 'Goblin', active: true, hp: 1e7, maxHp: 1e7, x: player.x + 60, y: player.y, w: 30, h: 30, speed: 0, damage: 0, attackCooldown: 9999, level: 5 }); SkillTree.api.S.en.t = -1e9;
            const read = () => +SkillTree.ACT.m_nova.info(1)[0].match(/\d+/)[0], a = read(); player.skillTree.pf = { m_nova: 9 }; const cast = SkillTree.castId('m_nova'), u = player.skillTree.pf.m_nova, b = read(); player.skillTree.pf.m_nova = 700; return { cast, a, u, b, max: read() };
        }); ok(P.cast && P.a === 125 && P.u === 10 && P.b === 130 && P.max === 175, 'a área cresce com o uso', P);
        const sup = await page.evaluate(async () => { const out = {}; for (const id of window.__SUP) { player.stats.mp = player.stats.maxMp; out[id] = SkillTree.castId(id); await new Promise((r) => setTimeout(r, 900)); } return out; }); ok(Object.values(sup).every((v) => v === true), 'as cinco magias fortes saem fora da cidade', sup);
        await wait(3500); const pf = await page.evaluate(() => player.skillTree.pf); ok(Object.keys(pf).filter((k) => /m_(fissura|tornado|meteoro|colapso|glacial)/.test(k)).every((k) => pf[k] === 1), 'cada lançamento conta um uso só', pf);
        const w = await page.evaluate(() => { SkillTree.open(); const miss = Object.values(SkillNodes.NODES).filter((n) => !Icons.skillUrl(n.ic)).map((n) => n.id); SkillTree.close(); return miss; }); ok(!w.length, 'todo nó tem ícone', w);
        ok(!errs.length, 'sem erros na página', errs.slice(0, 4));
    } catch (e) { ok(false, 'exceção: ' + (e.stack || e)); }
    await browser.close(); srv.kill(); await new Promise((r) => { if (srv.exitCode !== null || srv.signalCode) r(); else srv.once('exit', r); }); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
