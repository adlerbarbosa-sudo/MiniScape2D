'use strict';
/* Jogadores no mapa, enviados aos poucos (par de public/crowd.js).
   Cada navegador recebe de cada jogador só o que mudou: posição de quem está na tela a cada sync, de quem está longe 1 vez por segundo,
   e roupa/aparência/pet só na primeira vez e quando mudam. O anfitrião do mapa recebe todas as posições a cada sync, porque move os monstros.
   O navegador devolve em "pa" o número da última resposta que leu; se não bater (resposta perdida, página recarregada, servidor reiniciado), vai tudo de novo.
   Praça cheia (mais de CROWD pessoas na tela): a posição de cada um vai em respostas alternadas (só no ritmo rápido, ver ritmo.js; "cr" avisa o navegador, que desenha os outros com um pouco mais de atraso para continuarem andando liso).
   trim: o resto da resposta (versões, itens do chão, vida dos monstros...) também só vai quando muda; public/crowd.js completa com o que já tinha. */
const FAR_MS = 1000, NEAR = 1400, CROWD = 24;
const ALWAYS = new Set(['t', 'pn', 'pf', 'pl', 'pg', 'cr', 'kills', 'idle', 'chat', 'mobPos', 'mobPosD', 'mpa', 'wf', 'iv', 'gm', 'serverMobs', 'toggles', 'social', 'mpFull', 'players', 'vv', 'mv', 'mk', 'ck', 'rk']);   // eventos do momento, ou que já têm controle próprio de mudança
const r1 = (v) => Math.round(v * 10) / 10, CLOCK = 1e6;
const RAW = Symbol('pl');   // "pl" já em texto: numa praça cheia a mesma posição vai para todo mundo, então ela vira texto uma vez só (encode)
function encode(out) { const s = JSON.stringify(out), raw = out && out[RAW]; return raw ? s.slice(0, -1) + ',"pl":{' + raw + '}}' : s; }

function createCrowd({ activePlayers }) {
    const info = Object.create(null);    // jogador -> { p, pk, pr, s, sk, sr }: posição e aparência já prontas, com a versão de cada uma
    const views = Object.create(null);   // jogador -> { n, map, seen: jogador -> o que ele já tem }
    const byMap = new Map();             // mapa -> jogadores (quem saiu é retirado ao passar pela lista)
    let clock = Date.now();              // cresce sempre: número repetido entre reinícios do servidor não engana o navegador

    function note(user) {   // chamado uma vez por sync de cada jogador, depois de atualizar activePlayers
        const a = activePlayers[user], i = info[user] || (info[user] = { map: null, pk: '', pr: 0, sk: '', sr: 0, nm: JSON.stringify(user), ps: '', ft: 0, fj: [] });
        const p = [r1(a.x), r1(a.y), a.facing.x, a.facing.y, a.actionAnim], pk = p.join();
        if (pk !== i.pk) { i.p = p; i.pk = pk; i.pr = ++clock; i.ps = '[' + pk + ',' + a.lastSeen % CLOCK + ']'; }   // o último número é a hora em que a posição chegou ao servidor
        const s = { map: a.map, equipment: a.equipment, look: a.look, title: a.title, emote: a.emote, pet: a.pet, mount: a.mount, ms: a.ms, rn: a.rn, fl: a.fl, au: a.au, tr: a.tr, st: a.st, pr: a.pr, gc: a.gc }, sk = JSON.stringify(s);
        if (sk !== i.sk) { i.s = s; i.sk = sk; i.sr = ++clock; }
        const fl = a.fx && a.fx.length ? a.fx[a.fx.length - 1].t : 0; if (fl !== i.ft) { i.ft = fl; i.fj = fl ? a.fx.map((f) => [f.t, JSON.stringify(f)]) : i.fj; }
        if (i.map !== a.map) { const old = byMap.get(i.map); if (old) old.delete(user); i.map = a.map; }
        let set = byMap.get(a.map); if (!set) byMap.set(a.map, set = new Set()); set.add(user);
    }
    function rect(b, me) {   // parte do mapa que está na tela do jogador, com folga (vem do navegador)
        const v = b.vr; if (Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)) return v;
        return [me.x - NEAR, me.y - NEAR, me.x + NEAR, me.y + NEAR];
    }
    function view(user, map, b, isHost, now, out, fast) {
        let V = views[user];
        if (!V || V.map !== map || V.n !== b.pa) { V = views[user] = { n: 0, map, seen: new Map(), near: 0, last: Object.create(null), mobs: new Map() }; out.pf = 1; }
        const n = V.n = ++clock, [x0, y0, x1, y1] = rect(b, activePlayers[user]), pl = {}, set = byMap.get(map), full = fast && V.near > CROWD && !isHost; let any = false, nNear = 0;
        const raw = b.df === 1; let txt = '';
        if (set) for (const u of set) {
            const a = activePlayers[u]; if (!a || a.map !== map) { set.delete(u); continue; } if (u === user) continue;
            const i = info[u], near = a.x >= x0 && a.x <= x1 && a.y >= y0 && a.y <= y1; let e = V.seen.get(u);
            if (!e) V.seen.set(u, e = { n, pr: 0, sr: 0, fx: 0, t: 0, sk: V.seen.size & 1 });
            e.n = n; if (near) nNear++; else e.fx = now;   // magia de quem está fora da tela não é enviada, nem depois
            if (!near && !isHost && now - e.t < FAR_MS) continue;
            e.t = now;
            if (raw) {
                let q = '';
                if (e.pr !== i.pr && !(full && near && e.pr && (e.sk ^= 1))) { e.pr = i.pr; q = '"p":' + i.ps; }
                if (e.sr !== i.sr) { e.sr = i.sr; q += (q ? ',' : '') + '"s":' + i.sk; }
                if (near && i.ft > e.fx) { let f = ''; for (const x of i.fj) if (x[0] > e.fx) f += (f ? ',' : '') + x[1]; e.fx = i.ft; if (f) q += (q ? ',' : '') + '"f":[' + f + ']'; }
                if (q) txt += (txt ? ',' : '') + i.nm + ':{' + q + '}'; continue;
            }
            let o = null;
            if (e.pr !== i.pr) { e.pr = i.pr; o = { p: i.p.concat(now - a.lastSeen) }; }
            if (e.sr !== i.sr) { e.sr = i.sr; (o || (o = {})).s = i.s; }
            if (near && a.fx && a.fx.length && a.fx[a.fx.length - 1].t > e.fx) { (o || (o = {})).f = a.fx.filter((f) => f.t > e.fx); e.fx = a.fx[a.fx.length - 1].t; }
            if (o) { pl[u] = o; any = true; }
        }
        V.near = nNear; if (full) out.cr = 1;
        let gone = null; for (const [u, e] of V.seen) if (e.n !== n) { V.seen.delete(u); (gone || (gone = [])).push(u); }
        out.pn = n; if (any) out.pl = pl; if (txt) out[RAW] = txt; if (gone) out.pg = gone;
    }
    /* tira da resposta o que o navegador já tem. Campo que deixou de existir vai em "dx"; monstros em "sm" ([vida, máxima, morto, alvo]) e "sx" (saíram da lista) */
    function trim(user, out) {
        const V = views[user]; if (!V || V.n !== out.pn) return; const L = V.last, mobs = out.serverMobs || {}, M = V.mobs; let sm = null, sx = null, dx = null;
        for (const id in mobs) { const o = mobs[id], e = M.get(id), d = o.isDead ? 1 : 0, g = o.aggro || 0; if (e && e[0] === o.hp && e[1] === o.maxHp && e[2] === d && e[3] === g) continue; const a = [o.hp, o.maxHp, d, g]; M.set(id, a); (sm || (sm = {}))[id] = a; }
        for (const id of M.keys()) if (!mobs[id]) { M.delete(id); (sx || (sx = [])).push(id); }
        delete out.serverMobs;
        for (const f in L) if (out[f] === undefined) { delete L[f]; (dx || (dx = [])).push(f); }
        for (const f of Object.keys(out)) {
            if (ALWAYS.has(f)) continue; const v = out[f]; if (v === undefined) continue;
            const s = f === 'boss' && v ? v.h + '|' + v.open + '|' + v.m + '|' + v.x + '|' + v.y + '|' + v.on + '|' + (out.t / 2000 | 0) : v !== null && typeof v === 'object' ? (Array.isArray(v) && !v.length ? '[]' : JSON.stringify(v)) : v;
            if (L[f] === s) delete out[f]; else L[f] = s;
        }
        if (sm) out.sm = sm; if (sx) out.sx = sx; if (dx) out.dx = dx; out.df = 1;
    }
    function sweep() {
        for (const u of Object.keys(info)) if (!activePlayers[u]) { const s = byMap.get(info[u].map); if (s) s.delete(u); delete info[u]; }
        for (const u of Object.keys(views)) if (!activePlayers[u]) delete views[u];
        for (const [m, s] of byMap) if (!s.size) byMap.delete(m);
    }
    return { note, view, trim, sweep };
}
module.exports = { createCrowd, encode };
