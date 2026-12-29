'use strict';
/* Conversa enxuta com o servidor (crowdsrv.js trim/encode + public/crowd.js, ritmo.js, wsserver.js): o que o navegador remonta tem de ser igual à resposta completa.
   Uso: node tests/leve.js   (rápido, sem navegador) */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), net = require('net'), http = require('http');
const ROOT = path.join(__dirname, '..'), { createCrowd, encode } = require('../crowdsrv'), { createRitmo } = require('../ritmo'), WS = require('../wsserver');
let failed = 0; const ok = (c, m, x) => { console.log((c ? '  ok   ' : '  FALHOU ') + m + (c || x === undefined ? '' : ' -> ' + JSON.stringify(x).slice(0, 600))); if (!c) failed++; };
let sd = 20261229; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)], int = (n) => Math.floor(rnd() * n);
const browser = () => { const w = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/crowd.js'), 'utf8'), { window: w }); return w.Crowd; };
const plain = (o) => JSON.parse(JSON.stringify(o));

function talk(steps, losses) {   // jogadores ao acaso, respostas perdidas, troca de mapa: compara com a resposta inteira a cada passo
    const activePlayers = Object.create(null), crowd = createCrowd({ activePlayers }), page = browser(), names = ['Lia', 'Zé do "Arco"', 'Ção', ...Array.from({ length: 30 }, (_, i) => 'P' + i)], mobs = { a: {}, b: {} }; let now = 1.7e12, bytes = 0, full = 0, bad = null;
    const st = { ver: 'v1', drops: [], hr: undefined, mapVersion: 5, rv: 'x', isHost: false, lock: undefined, dep: [] }; let me = { map: 'a', x: 500, y: 500 };
    for (let k = 0; k < steps && !bad; k++) {
        now += 40 + int(120);
        for (let j = 0; j < 12; j++) {
            const u = pick(names); if (rnd() < 0.02) { delete activePlayers[u]; continue; } const o = activePlayers[u];
            const fx = ((o && o.fx) || []).filter((f) => now - f.t < 2500); if (rnd() < 0.2) fx.push({ k: 'slash', x: int(900), y: int(900), t: now + fx.length });
            activePlayers[u] = { x: o ? o.x + int(9) - 4 : int(1000), y: o ? o.y + int(9) - 4 : int(1000), map: o && rnd() < 0.98 ? o.map : pick(['a', 'b']), facing: { x: 1, y: 0 }, actionAnim: int(3), equipment: { weapon: rnd() < 0.05 ? { name: pick(['Espada', 'Arco "élfico"']) } : (o && o.equipment.weapon) || null }, look: { hair: 1 }, title: '', emote: null, fx, lastSeen: now, st: rnd() < 0.05 ? 1 : undefined }; crowd.note(u);
        }
        const M = mobs[me.map], id = String(int(12)); if (rnd() < 0.5) M[id] = { hp: int(50), maxHp: 60, aggro: pick([null, 'Lia']), isDead: rnd() < 0.2, deadTime: now }; if (rnd() < 0.05) delete M[id];
        if (rnd() < 0.1) st.drops = rnd() < 0.5 ? [] : [{ s: 'abc123', item: 'Espada', x: int(9), ttl: int(300) }]; if (rnd() < 0.03) st.hr = st.hr ? undefined : { d: int(9) }; if (rnd() < 0.03) st.lock = st.lock ? undefined : now; if (rnd() < 0.02) st.mapVersion++; if (rnd() < 0.03) st.isHost = !st.isHost;
        if (rnd() < 0.02) { me.map = me.map === 'a' ? 'b' : 'a'; } me.x += int(9) - 4;
        activePlayers.Eu = { x: me.x, y: me.y, map: me.map, facing: { x: 0, y: 1 }, actionAnim: 0, equipment: null, look: null, lastSeen: now, fx: [] }; crowd.note('Eu');
        const req = {}; page.see({ x: me.x - 300, y: me.y - 300, w: 600, h: 600 }); page.ask(req);
        const out = Object.assign({ t: now, serverMobs: mobs[me.map], players: undefined, boss: { on: false } }, st), want = plain(out);
        crowd.view('Eu', me.map, req, st.isHost, now, out, true); crowd.trim('Eu', out); const txt = encode(out); bytes += txt.length; full += JSON.stringify(want).length;
        if (rnd() < losses) continue;   // a resposta não chegou
        const data = JSON.parse(txt); page.read(data);
        for (const f of Object.keys(want)) { if (f === 't' || f === 'boss') continue; const a = f === 'serverMobs' ? Object.fromEntries(Object.entries(want[f]).map(([q, v]) => [q, { hp: v.hp, maxHp: v.maxHp, isDead: v.isDead, aggro: v.aggro }])) : want[f]; try { assert.deepStrictEqual(plain(data[f] === undefined ? null : data[f]), plain(a)); } catch (e) { bad = [k, f, data[f], a]; } }
        for (const f of ['hr', 'lock']) if (st[f] === undefined && data[f] !== undefined) bad = [k, f, 'sobrou'];
        for (const u of names) { const a = activePlayers[u], o = data.players[u]; if (!!(a && a.map === me.map) !== !!o) { bad = [k, u, 'lista', !!a, !!o]; break; } if (!o) continue; const near = Math.abs(a.x - me.x) < 500 && Math.abs(a.y - me.y) < 500; if ((near || st.isHost) && ((o.equipment.weapon || {}).name !== (a.equipment.weapon || {}).name || !!o.st !== !!a.st)) bad = [k, u, 'roupa']; if ((near || st.isHost) && Math.hypot(o.x - a.x, o.y - a.y) > 40) bad = [k, u, 'posição', o.x, a.x]; const age = data.t - o.lastSeen; if (!(age >= 0 && age <= 1400)) bad = [k, u, 'idade', age]; }
    }
    return { bad, bytes, full };
}

(async () => {
    console.log('\n== o navegador remonta a resposta inteira');
    let r = talk(4000, 0); ok(!r.bad, '4000 respostas seguidas, tudo igual', r.bad); r = talk(4000, 0.1); ok(!r.bad, 'com 1 em 10 respostas perdida, tudo igual', r.bad);
    { const page = browser(), d = { t: 5, players: { A: { x: 1 } }, serverMobs: { 1: { hp: 2 } }, ver: 'x' }; page.read(d); ok(d.players.A.x === 1 && d.serverMobs[1].hp === 2, 'servidor antigo: a resposta completa passa sem mudar'); }
    { const ap = { Eu: { x: 1, y: 1, map: 'a', facing: { x: 0, y: 1 }, actionAnim: 0, lastSeen: 1e12, fx: [] }, B: { x: 2, y: 2, map: 'a', facing: { x: 0, y: 1 }, actionAnim: 0, lastSeen: 1e12, fx: [] } }, c = createCrowd({ activePlayers: ap }); c.note('Eu'); c.note('B'); const out = { t: 1e12, serverMobs: {}, ver: 'x' }; c.view('Eu', 'a', { pa: 0 }, false, 1e12, out, true); const j = JSON.parse(encode(out)); ok(j.pl.B.p.length === 6 && j.ver === 'x' && j.serverMobs, 'página antiga: recebe como antes'); }

    console.log('\n== ritmo');
    { let n = 10, t = 1; const R = createRitmo({ online: () => n, alvo: 600, now: () => t }), run = (late, times) => { for (let i = 0; i < times; i++) { t += 100 + late; R.beat(); } }; run(1, 41);
      ok(R.every() === 100, 'pouca gente: 10 por segundo, como sempre', R.every()); n = 60; ok(R.every() === 100, '60 jogadores: igual', R.every()); n = 100; ok(R.every() === 200, '100 jogadores: 5 por segundo', R.every()); n = 1000; ok(R.every() === 250, 'teto por quantidade', R.every());
      n = 10; run(60, 40); ok(R.every() === 200, 'servidor atrasado: espaça', R.every()); run(80, 400); ok(R.every() === 300, 'nunca passa de 300 ms', R.every()); run(1, 21 * 5 * 5); ok(R.every() === 100, 'folga: volta sozinho', R.every()); }

    console.log('\n== canal');
    const srv = http.createServer(); let got = null; WS.attach(srv, { onConnect: (c) => { got = c; }, maxPayload: 1e6 }); await new Promise((q) => srv.listen(0, '127.0.0.1', q));
    const w = new WebSocket('ws://127.0.0.1:' + srv.address().port + '/ws'); await new Promise((q, j) => { w.onopen = q; w.onerror = j; }); let bad = null;
    for (const s of ['', 'a', 'x'.repeat(125), 'x'.repeat(126), 'ç'.repeat(63), 'ação "é" 🐉', 'y'.repeat(65535), 'y'.repeat(65536), 'ã🐉'.repeat(20000)]) { const p = new Promise((q) => { w.onmessage = (e) => q(e.data); }); got.send(s); if ((await p) !== s) bad = s.length; }
    ok(!bad, 'mensagens de todo tamanho chegam inteiras, com acento e emoji', bad); w.close(); srv.close();
    console.log(failed ? '\n' + failed + ' FALHA(S)' : '\nTudo certo'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
