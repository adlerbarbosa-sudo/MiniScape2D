'use strict';
/* Teste dos monstros (public/pixelfauna.js, pixelfolk.js, pixelgolem.js, pixelcrypt.js, mobkinds.js, newmobs.js). Uso: node tests/mobs.js   (precisa do playwright, como o smoke.js)
   Confere: cada monstro desenha em todas as vistas, passos e golpes sem erro, sem corte e com os pés no chão; o andar não treme (pé e cabeça firmes entre
   quadros seguidos); a troca de desenho vale na Fenda e respeita a espécie escolhida pelo admin; os bichos novos entram uma vez só em cada mapa. */
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), PW = 'Smoke-Teste-Forte-123'; let failed = 0;
const ok = (c, m) => { console.log((c ? '  ok   ' : '  FALHOU ') + m); if (!c) failed++; };

function sprites() {   // roda no navegador
    const out = { n: 0, frames: 0, err: [], cut: [], foot: [], jump: [], missing: [] }, NW = PX.Mob.NW;
    const box = (cv) => { const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1, w, h }; };
    Object.keys(PX.Kinds.T).forEach((k) => { if (!PX.Mob.has(PX.Kinds.T[k].sp)) out.missing.push(k + ' > ' + PX.Kinds.T[k].sp); });
    Object.keys(npcDB).forEach((key) => {
        const def = npcDB[key]; if (!def || def.group === 'npc' || def.behavior === 'npc' || /^rf_/.test(key)) return; const t = PX.Kinds.of(key, def), sp = t ? t.sp : def.species, D = PX.Mob.SP[sp]; if (!D) { out.missing.push(key + ' (' + sp + ')'); return; }
        if (!t) return; out.n++;   // os corpos antigos já têm o próprio teste no smoke
        const F = (st) => { out.frames++; const r = PX.Mob.frame(sp, Object.assign({ c1: def.c1, c2: def.c2, v: t.v, t: 0, w: -1, act: 0 }, st)); return Object.assign(box(r.cv), { fy: r.fy, own: D.own ? 1 : 0, cut: r.cut }); };
        try {
            for (const view of ['side', 'front', 'back']) {
                const id = key + '/' + view, chk = (b, s) => { if (b.x1 < 0) out.err.push(id + ' vazio ' + s); else if (b.own) { if (b.cut) out.cut.push(id + ' ' + s); } else if (b.x0 < 1 || b.y0 < 1 || b.x1 > b.w - 2 || b.y1 > b.h - 2) out.cut.push(id + ' ' + s + ' [' + [b.x0, b.y0, b.w - 1 - b.x1, b.h - 1 - b.y1] + ']'); return b; };
                const st = chk(F({ view }), 'parado'); if (!D.fly && Math.abs(st.y1 - st.fy) > 2) out.foot.push(id + ' ' + (st.y1 - st.fy));
                for (const run of [false, true]) { const B = []; for (let w = 0; w < NW; w++) B.push(chk(F({ view, w, run }), (run ? 'corrida ' : 'passo ') + w)); if (D.nowalk || D.hops) continue;
                    for (let w = 0; w < NW; w++) { const a = B[w], b = B[(w + 1) % NW], dt = Math.abs(a.y0 - b.y0), db = Math.abs(a.y1 - b.y1); if (dt > (run ? 4 : 2) || (!run && !D.fly && db > 2)) out.jump.push(id + (run ? ' corrida ' : ' passo ') + w + ' topo ' + dt + ' pé ' + db); } }
                for (let act = 1; act <= 10; act++) chk(F({ view, act }), 'golpe ' + act);
                if (D.flap) for (let u = 0; u < 12; u++) chk(F({ view, t: (u + 0.5) / 12 / D.flap }), 'batida ' + u);
            }
        } catch (e) { out.err.push(key + ': ' + e.message); }
    });
    return out;
}
function rules() {
    const out = [], K = PX.Kinds, is = (k, d, sp) => { const t = K.of(k, d); if ((t ? t.sp : null) !== sp) out.push(k + ' deu ' + (t && t.sp)); };
    is('gargula', npcDB.gargula, 'gargoyle'); is('rf_gargula_7_elite', npcDB.gargula, 'gargoyle'); is('rf_harpia_ventos_12_comum_veloz', npcDB.harpia_ventos, 'harpy'); is('gargula', { species: 'dragon' }, null); is('wolf_base', npcDB.wolf_base, null);
    if (K.of('onca_pintada', npcDB.onca_pintada).v !== 'jaguar') out.push('onça sem pintas');
    return out;
}
function placed() {
    const out = [], solid = (m, o) => m.entities.some((q) => { if (!q || q === o || !q.active || ['paint', 'portal', 'enemy', 'npc', 'house_door', 'fishing_spot', 'farm_plot', 'ground_item', 'fire', 'rift_gate'].includes(q.type)) return false; const h = getHitbox(q); return h && o.x + o.w - 4 > h.x && o.x + 4 < h.x + h.w && o.y + o.h > h.y && o.y + o.h - 12 < h.y + h.h; });
    let n = 0;
    Object.keys(NewMobs.WHERE).forEach((id) => { const m = gameMaps[id]; Object.keys(NewMobs.WHERE[id]).forEach((k) => { const L = m.entities.filter((o) => o && o.type === 'enemy' && o.dbKey === k); n += L.length; if (L.length !== NewMobs.WHERE[id][k]) out.push(id + ': ' + k + ' ' + L.length + ' de ' + NewMobs.WHERE[id][k]); L.forEach((o) => { if (solid(m, Object.assign({}, o, o.homeX === undefined ? {} : { x: o.homeX, y: o.homeY }))) out.push(id + ': ' + k + ' em cima de algo'); }); }); });
    const w = JSON.parse(JSON.stringify(gameMaps)), s = JSON.stringify(w); if (NewMobs.apply(w).length || JSON.stringify(w) !== s) out.push('rodar de novo mexeu nos mapas');
    const e = { ruinas: JSON.parse(JSON.stringify(gameMaps.ruinas)) }; e.ruinas.entities = e.ruinas.entities.filter((o) => !(o && o.dbKey === 'minotauro')); if (NewMobs.apply(e).length) out.push('bicho apagado voltou');
    delete e.ruinas.nm1; e.ruinas.ed = 1; const k = e.ruinas.entities.length; NewMobs.apply(e); if (e.ruinas.entities.length !== k) out.push('mexeu em mapa editado');
    const names = new Set(Object.keys(itemDB)); Object.values(NewMobs.CREATURES).forEach((c) => c.lootStr.split('|').forEach((l) => { if (!names.has(l.split(',')[0])) out.push('item que não existe: ' + l); }));
    return { n, out };
}
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-mobs-')), port = 4200 + Math.floor(Math.random() * 90), url = 'http://127.0.0.1:' + port;
    const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(port), DATA_DIR: dir, ADMIN_PASSWORD: PW, REG_PER_IP_HOUR: '0' }), stdio: 'ignore' });
    const { chromium } = require('playwright'), browser = await chromium.launch(), errs = [];
    try {
        for (let i = 0; i < 60; i++) { try { if ((await fetch(url + '/healthz')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 250)); }
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (/Draw Error|\[bichos\]/.test(m.text())) errs.push(m.text().slice(0, 200)); });
        const enter = async () => { await page.evaluate(() => { try { Resume.forget(); } catch (e) { } }); await page.goto(url + '/'); await page.fill('#auth-user', 'Admin'); await page.fill('#auth-pass', PW); await page.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /entrar/i.test(x.textContent)).click(); }); await page.waitForFunction(() => { try { return !!currentUser && !window._worldHold && !!gameMaps.mina_abandonada.nm1; } catch (e) { return false; } }, null, { timeout: 60000 }); };
        await enter();
        const s = await page.evaluate(sprites), L = (a) => (a.length ? ': ' + a.length + ' | ' + a.slice(0, 60).join(' | ') : '');
        ok(!s.missing.length, 'todo monstro tem desenho em pixel' + L(s.missing)); ok(s.n > 60 && !s.err.length, s.n + ' monstros redesenhados, ' + s.frames + ' quadros sem erro' + L(s.err));
        ok(!s.cut.length, 'nenhum quadro cortado na borda' + L(s.cut)); ok(!s.foot.length, 'pés no chão' + L(s.foot)); ok(!s.jump.length, 'andar sem pulo entre quadros' + L(s.jump));
        const r = await page.evaluate(rules); ok(!r.length, 'troca de desenho: Fenda, espécie do admin e variações' + L(r));
        const p = await page.evaluate(placed); ok(p.n > 40 && !p.out.length, p.n + ' bichos novos nos mapas, uma vez só e em chão livre' + L(p.out));
        await enter(); const p2 = await page.evaluate(placed); ok(p2.n === p.n && !p2.out.length, 'entrar de novo não repete os bichos' + L(p2.out));
        ok(!errs.length, 'sem erro no jogo ' + errs.slice(0, 3).join(' | '));
    } finally { await browser.close(); const end = new Promise((f) => srv.once('exit', f)); srv.kill(); await end; fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); }
    console.log(failed ? failed + ' falha(s)' : 'tudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
