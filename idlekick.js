'use strict';
/* MiniScape 2D — jogadores parados (só servidor; o aviso fica em public/idle.js).
   Quem fica no mundo sem tocar no jogo recebe um aviso e, se continuar sem fazer nada, é desconectado. Dentro de uma casa (própria ou de quem convidou) o tempo não conta.
   Vale o que a PESSOA faz (tecla, clique ou toque, que o cliente informa em sync.ac), não o personagem: bater ou coletar sozinho não segura ninguém no mundo.
   O relógio é daqui: aba em segundo plano, que fala pouco com o servidor, segue contando e sempre recebe o aviso inteiro antes de cair. */
const MIN = 60000, GONE_MS = 3600000;
const mins = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) && n >= 0 ? n * MIN : d; };

module.exports = function createIdle(env) {
    const KICK = mins(env.IDLE_KICK_MIN, 20 * MIN), WARN = Math.min(KICK, mins(env.IDLE_WARN_MIN, 2 * MIN));   // WARN: quanto tempo antes de cair o aviso aparece
    const st = new Map();   // conta -> { t: última ação, w: quando o aviso começou, seen, out }
    /* chamado a cada sync, com o mapa já conferido pelo servidor. null = tudo certo; { s } = segundos que faltam; { k: 1 } = desconectar (first: só na primeira vez) */
    function check(user, map, free, ac, now) {
        if (!KICK) return null;
        let e = st.get(user); if (!e) st.set(user, e = { t: now, w: 0, seen: now, out: 0 }); e.seen = now;
        if (ac === undefined || ac === 1 || free || /^(?:casa|guilda)_/.test(map)) { e.t = now; e.w = 0; e.out = 0; return null; }   // sem o campo: página aberta antes desta versão, ela recarrega sozinha
        if (e.out) return { k: 1 };
        const left = KICK - (now - e.t); if (left > WARN) return null;
        if (!e.w) e.w = now;
        const s = Math.max(left, WARN - (now - e.w)); if (s > 0) return { s: Math.ceil(s / 1000) };
        e.out = 1; return { k: 1, first: true };
    }
    /* o relógio de cada um atravessa o reinício do servidor (live.json): uma atualização não zera nem adianta o tempo parado */
    const dump = (now) => { const o = {}; for (const [u, e] of st) if (now - e.seen < 60000 && !e.out) o[u] = now - e.t; return o; };
    const load = (d, now) => { if (d && typeof d === 'object') for (const u of Object.keys(d)) if (Number.isFinite(d[u]) && d[u] >= 0 && u !== '__proto__') st.set(u, { t: now - Math.min(d[u], KICK || 0), w: 0, seen: now, out: 0 }); };
    const forget = (user) => { st.delete(user); };
    function sweep(now) { for (const [u, e] of st) if (now - e.seen > GONE_MS) st.delete(u); }
    return { check, forget, sweep, dump, load };
};
