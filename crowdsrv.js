'use strict';
/* Jogadores no mapa, enviados aos poucos (par de public/crowd.js).
   Cada navegador recebe de cada jogador só o que mudou: posição de quem está na tela a cada sync, de quem está longe 1 vez por segundo,
   e roupa/aparência/pet só na primeira vez e quando mudam. O anfitrião do mapa recebe todas as posições a cada sync, porque move os monstros.
   O navegador devolve em "pa" o número da última resposta que leu; se não bater (resposta perdida, página recarregada, servidor reiniciado), vai tudo de novo. */
const FAR_MS = 1000, NEAR = 1400;
const r1 = (v) => Math.round(v * 10) / 10;

function createCrowd({ activePlayers }) {
    const info = Object.create(null);    // jogador -> { p, pk, pr, s, sk, sr }: posição e aparência já prontas, com a versão de cada uma
    const views = Object.create(null);   // jogador -> { n, map, seen: jogador -> o que ele já tem }
    const byMap = new Map();             // mapa -> jogadores (quem saiu é retirado ao passar pela lista)
    let clock = Date.now();              // cresce sempre: número repetido entre reinícios do servidor não engana o navegador

    function note(user) {   // chamado uma vez por sync de cada jogador, depois de atualizar activePlayers
        const a = activePlayers[user], i = info[user] || (info[user] = { map: null, pk: '', pr: 0, sk: '', sr: 0 });
        const p = [r1(a.x), r1(a.y), a.facing.x, a.facing.y, a.actionAnim], pk = p.join();
        if (pk !== i.pk) { i.p = p; i.pk = pk; i.pr = ++clock; }
        const s = { map: a.map, equipment: a.equipment, look: a.look, title: a.title, emote: a.emote, pet: a.pet, mount: a.mount, ms: a.ms, rn: a.rn, fl: a.fl, au: a.au, tr: a.tr, st: a.st, pr: a.pr, gc: a.gc }, sk = JSON.stringify(s);
        if (sk !== i.sk) { i.s = s; i.sk = sk; i.sr = ++clock; }
        if (i.map !== a.map) { const old = byMap.get(i.map); if (old) old.delete(user); i.map = a.map; }
        let set = byMap.get(a.map); if (!set) byMap.set(a.map, set = new Set()); set.add(user);
    }
    function rect(b, me) {   // parte do mapa que está na tela do jogador, com folga (vem do navegador)
        const v = b.vr; if (Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)) return v;
        return [me.x - NEAR, me.y - NEAR, me.x + NEAR, me.y + NEAR];
    }
    function view(user, map, b, isHost, now, out) {
        let V = views[user];
        if (!V || V.map !== map || V.n !== b.pa) { V = views[user] = { n: 0, map, seen: new Map() }; out.pf = 1; }
        const n = V.n = ++clock, [x0, y0, x1, y1] = rect(b, activePlayers[user]), pl = {}, set = byMap.get(map); let any = false;
        if (set) for (const u of set) {
            const a = activePlayers[u]; if (!a || a.map !== map) { set.delete(u); continue; } if (u === user) continue;
            const i = info[u], near = a.x >= x0 && a.x <= x1 && a.y >= y0 && a.y <= y1; let e = V.seen.get(u);
            if (!e) V.seen.set(u, e = { n, pr: 0, sr: 0, fx: 0, t: 0 });
            e.n = n; if (!near) e.fx = now;   // magia de quem está fora da tela não é enviada, nem depois
            if (!near && !isHost && now - e.t < FAR_MS) continue;
            e.t = now; let o = null;
            if (e.pr !== i.pr) { e.pr = i.pr; o = { p: i.p.concat(now - a.lastSeen) }; }
            if (e.sr !== i.sr) { e.sr = i.sr; (o || (o = {})).s = i.s; }
            if (near && a.fx && a.fx.length && a.fx[a.fx.length - 1].t > e.fx) { (o || (o = {})).f = a.fx.filter((f) => f.t > e.fx); e.fx = a.fx[a.fx.length - 1].t; }
            if (o) { pl[u] = o; any = true; }
        }
        let gone = null; for (const [u, e] of V.seen) if (e.n !== n) { V.seen.delete(u); (gone || (gone = [])).push(u); }
        out.pn = n; if (any) out.pl = pl; if (gone) out.pg = gone;
    }
    function sweep() {
        for (const u of Object.keys(info)) if (!activePlayers[u]) { const s = byMap.get(info[u].map); if (s) s.delete(u); delete info[u]; }
        for (const u of Object.keys(views)) if (!activePlayers[u]) delete views[u];
        for (const [m, s] of byMap) if (!s.size) byMap.delete(m);
    }
    return { note, view, sweep };
}
module.exports = { createCrowd };
