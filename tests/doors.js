'use strict';
/* Entrar nas casas e usar as coisas do mapa. Uso: node tests/doors.js   (precisa do playwright, como o smoke.js)
   Com a tecla Espaço e o clique de verdade, nas duas câmeras: a porta de casa abre em todo estilo de casa, venha antes ou depois da parede na lista do
   mapa; quem clica na casa vai para a frente dela, nunca para trás; e o Espaço aciona cada passagem, morador, banco e bancada do mundo. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function setup() {   // uma casa de cada estilo ganha porta com dono; metade das portas vem antes da parede na lista
    const list = [], seen = new Set();
    for (const id of Object.keys(gameMaps)) { const m = gameMaps[id]; if (!m.entities || id === 'casa') continue; for (const h of m.entities.slice()) {
        if (!h || h.type !== 'house' || !h.active || h.sign || h.style === 'market' || h.style === 'smithy' || seen.has(h.style) || m.entities.some((o) => o && (o.type === 'portal' || o.type === 'house_door') && o.x + o.w > h.x && o.x < h.x + h.w && o.y + o.h > h.y && o.y < h.y + h.h + 20)) continue; seen.add(h.style);
        const d = { id: 'td' + list.length, type: 'house_door', name: 'Casa de Admin', owner: 'Admin', x: Math.round(h.x + h.w / 2 - 22), y: Math.round(h.y + h.h - 44), w: 44, h: 44, active: true };
        m.entities.splice(m.entities.indexOf(h) + (list.length % 2), 0, d); list.push({ map: id, id: d.id, style: h.style, h: [h.x, h.y, h.w, h.h] });
    } } return list;
}
/* Espaço: a peça que ele escolhe perto de cada coisa que se usa */
function space() {
    const out = [], keep = window.tryInteract; let n = 0, hit = null; window.tryInteract = (o) => { hit = o; };
    for (const id of Object.keys(gameMaps)) for (const o of (gameMaps[id].entities || []).slice()) {
        if (!o || !o.active || !['npc', 'bank', 'furnace', 'anvil', 'cauldron', 'enchant_table', 'portal', 'house_door', 'farm_plot', 'fishing_spot'].includes(o.type) || id === 'casa' || id === 'castelo_porao') continue; n++; let got = false; const saw = new Set();
        if (currentMap !== id) switchMap(id, 100, 100);
        for (const [dx, dy] of [[0, 0], [0, 14], [0, 24], [0, 34], [-1, 0], [1, 0], [0, -1]]) { if (got) break; player.x = o.x + (o.w || 30) / 2 + dx * ((o.w || 30) / 2 + 14); player.y = dy > 1 ? o.y + (o.h || 30) + dy : o.y + (o.h || 30) / 2 + dy * ((o.h || 30) / 2 + 14); ensurePlayerFree(); player.isPerformingAction = false; hit = null; tryPickupOrInteract(); if (hit === o) got = true; else saw.add(hit ? hit.type : 'nada'); }
        if (!got) out.push(id + ': ' + o.type + ' ' + o.name + ' em ' + o.x + ',' + o.y + ' (' + [...saw] + ')');
    }
    window.tryInteract = keep; return { n, out };
}

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-portas-')), port = 3700 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.on('pageerror', (e) => errs.push(e.message));
        await p.goto(url + '/'); await p.fill('#auth-user', 'Admin'); await p.fill('#auth-pass', PW); await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); });
        await p.waitForFunction(() => { try { return !!currentUser && !window._worldHold && gameMaps.porto_mares.c11; } catch (e) { return false; } }, null, { timeout: 60000 }); await p.waitForTimeout(1500);
        const list = await p.evaluate(setup); ok(list.length > 5, list.length + ' estilos de casa com porta');
        const put = (q, dy, dx) => p.evaluate(([q, dy, dx]) => { const d = gameMaps[q.map].entities.find((o) => o.id === q.id); gameMaps[q.map].entities.forEach((o) => { if (o && (o.type === 'npc' || o.type === 'enemy') && Math.hypot(o.x - d.x, o.y - d.y) < 160) { o.x = 60 + 90 * (window._away = (window._away || 0) + 1); o.y = 60; delete o.walk; } });   // quem passeia na frente da porta não entra na conta
            switchMap(q.map, d.x + 22 + (dx || 0), dy < 0 ? q.h[1] + dy : d.y + 44 + dy); player.stats.hp = player.stats.maxHp; return [player.x, player.y]; }, [q, dy, dx]);
        const at = (q, up) => p.evaluate(([q, up]) => {   // onde a porta (ou a parede, up px acima do chão) aparece na tela
            const r = canvas.getBoundingClientRect(), k = r.width / (canvas._lw || canvas.width), x = q.h[0] + q.h[2] / 2, y = q.h[1] + q.h[3]; let a;
            if (Tilt.on()) { const b = Tilt.proj(x, y); a = [b.x, b.y - up * b.f]; } else { const c = getCameraOffset(); a = [x + c.x, y - up + c.y]; } return [r.left + a[0] * k, r.top + a[1] * k];
        }, [q, up]);
        const walk = () => p.evaluate(() => { const a = currentMap; for (let i = 0; i < 600 && currentMap === a && player.pendingAutoAction; i++) { player.stats.hp = player.stats.maxHp; update(); } });   // anda na hora, sem esperar os quadros
        const inside = async (ms) => { try { await p.waitForFunction(() => currentMap === 'casa', null, { timeout: ms }); return true; } catch (e) { return false; } };
        const calls = []; await p.route('**/api/house', async (r) => { calls.push(1); const j = JSON.parse(r.request().postData() || '{}'); await r.fulfill({ json: { ok: true, owner: j.owner, items: [], guests: [] } }); });   // o limite de 60 entradas por minuto não é o assunto aqui
        for (const cam of ['flat', 'tilt']) {
            await p.evaluate((c) => Tilt.set(c), cam); const bad = { espaço: [], porta: [], parede: [], 'por trás': [] };
            for (const q of list) {
                await put(q, 16); await p.waitForTimeout(120); await p.keyboard.press('Space'); if (!await inside(1500)) bad['espaço'].push(q.style);
                for (const [name, up, dy, dx] of [['porta', 20, 70, 0], ['parede', Math.round(q.h[3] * 0.6), 60, 30], ['por trás', 20, -30, 0]]) {
                    await put(q, dy, dx); await p.waitForTimeout(250); const a = await at(q, up); if (a[1] < 4 || a[1] > 690) continue;
                    if (name === 'por trás' && await p.evaluate((q) => { const m = gameMaps[q.map], r = pfFind(m.entities, m.width, m.height, player.x, player.y, q.h[0] + q.h[2] / 2, q.h[1] + q.h[3] + 16); return !r || r.some((c) => c.x < 16 || c.y < 16 || c.x > m.width - 16 || c.y > m.height - 16); }, q)) continue;   // lugar fechado pela mata: ninguém chega ali a pé
                    if (await p.evaluate((a) => document.elementFromPoint(a[0], a[1]) !== canvas, a)) await p.evaluate((a) => onCanvasMouseDown({ button: 0, clientX: a[0], clientY: a[1], pageX: a[0], pageY: a[1], target: canvas, preventDefault() { } }), a); else await p.mouse.click(a[0], a[1]);
                    await walk(); if (!await inside(1500)) bad[name].push(q.style + ' ' + await p.evaluate((q) => currentMap + ' ' + Math.round(player.x - q.h[0]) + ',' + Math.round(player.y - q.h[1] - q.h[3]), q));
                }
            }
            for (const k of Object.keys(bad)) ok(!bad[k].length, (cam === 'tilt' ? 'câmera inclinada' : 'câmera plana') + ', ' + k + ': entra na casa' + (bad[k].length ? ': ' + bad[k].join(' | ') : ''));
        }
        // casa sem porta: o clique leva para a frente dela
        const front = await p.evaluate((list) => { const out = []; for (const q of list) { const m = gameMaps[q.map]; m.entities = m.entities.filter((o) => o.id !== q.id); const h = m.entities.find((o) => o && o.type === 'house' && o.x === q.h[0] && o.y === q.h[1]); headTo(h); if (player.destY < h.y + h.h) out.push(q.style); } return out; }, list); ok(!front.length, 'casa sem porta: anda até a frente' + front);
        const s = await p.evaluate(space); ok(!s.out.length, 'Espaço aciona ' + s.n + ' passagens, moradores e bancadas' + (s.out.length ? ' (' + s.out.length + '): ' + s.out.slice(0, 40).join(' | ') : ''));
        ok(!errs.length, 'sem erros na página' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    } catch (e) { ok(false, e.stack); }
    await browser.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? '\n' + failed + ' falha(s)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})();
