/* MiniScape 2D — outros jogadores, recebidos aos poucos (par de crowdsrv.js no servidor).
   O servidor manda só o que mudou em cada um; aqui a lista completa é remontada em data.players, que o resto do jogo continua lendo como sempre. */
(function () {
    'use strict';
    const MARGIN = 300;   // folga em volta da tela: quem vem chegando já aparece andando
    let last = 0, all = Object.create(null), view = null;
    window.Crowd = {
        see(v) { view = v; },   // parte do mapa na tela (draw)
        ask(payload) {
            payload.pa = last;
            if (view && view.w > 0 && view.h > 0) payload.vr = [view.x - MARGIN, view.y - MARGIN, view.x + view.w + MARGIN, view.y + view.h + MARGIN].map(Math.round);
        },
        read(data) {
            if (!data || !data.pn) return;   // servidor antigo: data.players já veio completo
            if (data.pf) all = Object.create(null);
            last = data.pn; const pl = data.pl || {};
            for (const u of data.pg || []) delete all[u];
            for (const u in all) all[u].fx = [];   // magias são eventos: valem só na resposta em que chegaram
            for (const u of Object.keys(pl)) {
                const n = pl[u], o = all[u] || (all[u] = { x: 0, y: 0, facing: { x: 0, y: 1 }, actionAnim: 0, fx: [], age: 0 });
                if (n.s) { delete o.tr; delete o.st; delete o.pr; Object.assign(o, n.s); }
                if (n.p) { o.x = n.p[0]; o.y = n.p[1]; o.facing = { x: n.p[2], y: n.p[3] }; o.actionAnim = n.p[4]; o.age = n.p[5]; }
                if (n.f) o.fx = n.f;
            }
            for (const u in all) all[u].lastSeen = data.t - all[u].age;
            data.players = all;
        }
    };
})();
