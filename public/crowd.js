/* MiniScape 2D — outros jogadores, recebidos aos poucos (par de crowdsrv.js no servidor).
   O servidor manda só o que mudou em cada um; aqui a lista completa é remontada em data.players, que o resto do jogo continua lendo como sempre. */
(function () {
    'use strict';
    const MARGIN = 300;   // folga em volta da tela: quem vem chegando já aparece andando
    let last = 0, all = Object.create(null), view = null, keep = Object.create(null), mobs = Object.create(null);
    const OWN = { t: 1, pn: 1, pf: 1, pl: 1, pg: 1, cr: 1, sm: 1, sx: 1, dx: 1, df: 1, kills: 1, idle: 1, chat: 1, mobPos: 1, mobPosD: 1, mpa: 1, wf: 1, iv: 1, gm: 1, toggles: 1, social: 1, mpFull: 1, boss: 1, vv: 1, mv: 1, mk: 1, ck: 1, rk: 1 };   // boss: traz tempo restante, que conta a partir da chegada (life.js); eventos do momento: nunca são repetidos (a mesma lista de crowdsrv.js)
    /* o servidor manda só o que mudou no resto da resposta: aqui ela volta a ficar completa antes de o jogo ler */
    function fill(data) {
        if (data.pf) { keep = Object.create(null); mobs = Object.create(null); }
        for (const f of data.dx || []) delete keep[f];
        for (const f in data) if (!OWN[f]) keep[f] = data[f];
        for (const f in keep) data[f] = keep[f];
        for (const id of data.sx || []) delete mobs[id];
        for (const id in data.sm) { const v = data.sm[id]; mobs[id] = { hp: v[0], maxHp: v[1], isDead: !!v[2], aggro: v[3] || null }; }
        data.serverMobs = mobs;
    }
    const since = (t, at) => { const a = (t % 1e6 - at + 1e6) % 1e6; return a > 1000 ? 100 : a; };   // há quantos ms a posição chegou ao servidor; mais de 1 s = estava parado ali
    window.Crowd = {
        full: false,   // praça cheia: a posição dos outros chega em respostas alternadas (Pace.delay)
        see(v) { view = v; },   // parte do mapa na tela (draw)
        ask(payload) {
            payload.pa = last; payload.df = 1;
            if (view && view.w > 0 && view.h > 0) payload.vr = [view.x - MARGIN, view.y - MARGIN, view.x + view.w + MARGIN, view.y + view.h + MARGIN].map(Math.round);
        },
        read(data) {
            if (!data || !data.pn) return;   // servidor antigo: data.players já veio completo
            if (data.df) fill(data);
            window.Crowd.full = !!data.cr;
            if (data.pf) all = Object.create(null);
            last = data.pn; const pl = data.pl || {};
            for (const u of data.pg || []) delete all[u];
            for (const u in all) { all[u].fx = []; all[u].miss++; }   // magias são eventos: valem só na resposta em que chegaram
            for (const u of Object.keys(pl)) {
                const n = pl[u], o = all[u] || (all[u] = { x: 0, y: 0, facing: { x: 0, y: 1 }, actionAnim: 0, fx: [], age: 0, miss: 0 });
                if (n.s) { delete o.tr; delete o.st; delete o.pr; Object.assign(o, n.s); }
                if (n.p) { o.miss = 0; o.x = n.p[0]; o.y = n.p[1]; o.facing = { x: n.p[2], y: n.p[3] }; o.actionAnim = n.p[4]; o.age = data.df ? since(data.t, n.p[5]) : n.p[5]; }
                if (n.f) o.fx = n.f;
            }
            /* sem posição nova = continua parado onde estava. Mas uma resposta sem ela pode ser só desencontro (ou a vez de outros, na praça cheia): espera a seguinte
               antes de dar a pessoa por parada, senão quem está andando anda aos trancos */
            for (const u in all) if (all[u].miss !== 1) all[u].lastSeen = data.t - all[u].age;
            data.players = all;
        }
    };
})();
