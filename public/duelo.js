/* ============================================================
   DRAGONMOOR - DUELO: como um NPC luta de perto, igual a um jogador. Usado por mercenários (merc.js), escolta e bandidos (carv.js), moradores e guardas (vivo.js).
   Só posição e gesto, neste navegador. Dano, vida e hora do golpe continuam com o servidor.
   • Corpo tem espaço: ninguém entra dentro de ninguém. Quem luta escolhe um lado do monstro, encosta até a distância de um golpe, planta os pés e troca golpes parado.
   • Quem chega perto para na distância certa e só volta a andar se o outro se afastar de verdade: por isso o monstro não empurra o NPC, nem o NPC foge do monstro a cada passo.
   • Espadachim às vezes recua um passo depois de bater e volta para o golpe seguinte. Arqueiro e curandeiro abrem distância quando o monstro encosta, um tanto de cada vez, e param para atirar.
   API: anda(u, e, opções) → 1 se está em posição · mira(o, x, y, r) → para onde o monstro vai · gesto(u, agora) → 0 a 15 do golpe · RITMO
   ============================================================ */
(function () {
    'use strict';
    const Y = 0.62, hyp = Math.hypot, D2R = Math.PI / 180;   // Y: o chão é visto de cima, então a distância para baixo vale mais
    const GOLPE = 430, IMPACTO = 215;                          // ms: o golpe inteiro e a hora em que ele pega
    const corpo = (e) => Math.max(12, (e.w || 30) * 0.36), toque = (e) => corpo(e) + 24;   // de pé a pé, na distância de um golpe
    const vao = (cx, by, x, y) => hyp(x - cx, (y - by) / Y);
    const LADOS = [0, 180, 34, 146, -24, 204, 62, 118];        // primeiro os dois lados, depois as diagonais da frente
    /* ---------- quem está plantado onde ---------- */
    const pes = new Map(); const marca = (id, x, y, T) => pes.set(id, { x, y, T });
    const ocupado = (id, x, y, T) => { for (const [k, p] of pes) { if (T - p.T > 500) { pes.delete(k); continue; } if (k !== id && Math.abs(p.x - x) < 26 && Math.abs(p.y - y) < 17) return true; } return typeof player !== 'undefined' && player && Math.abs(player.x - x) < 24 && Math.abs(player.y + 8 - y) < 17; };

    /* u: { id, x, y } (pés) · e: o monstro · o: { longe: distância de quem atira, v: passo, recua: 1 = espadachim, solta(x, y): chão livre, vai(x, y, v): dá um passo } */
    function anda(u, e, o) {
        const T = performance.now(), cx = e.x + (e.w || 30) / 2, by = e.y + (e.h || 30), R = toque(e), solta = o.solta || (() => true), livre = (x, y) => solta(x, y) && solta(u.x + (x - u.x) * 0.35, u.y + (y - u.y) * 0.35) && solta(u.x + (x - u.x) * 0.7, u.y + (y - u.y) * 0.7); let d = u.du; if (!d || d.e !== e.id) d = u.du = { e: e.id, st: 0, a: null, x: u.x, y: u.y, mal: 0, kt: 0 };
        const g = vao(cx, by, u.x, u.y);
        if (o.longe) {   // de longe: fica parado atirando; se o monstro encosta, corre um tanto e para de novo
            const L = o.longe + corpo(e); let c = u.duc; if (!c || T - c.T > 4000) c = u.duc = { x: u.x, y: u.y, T }; c.T = T;   // c: onde a luta começou; recua em volta dali, não foge do mapa
            if (d.st === 1) { if ((g < R + 30 && T > d.kt) || g > L + 70) d.st = 0; else { marca(u.id, u.x, u.y, T); return 1; } }
            if (d.st === 0) {
                const a0 = Math.atan2((u.y - by) / Y, u.x - cx); let p = null; if (g > R + 60 && g < L + 40 && !ocupado(u.id, u.x, u.y, T)) p = [u.x, u.y]; for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { if (p) break; const x = cx + Math.cos(a0 + t) * L, y = by + Math.sin(a0 + t) * L * Y; if (hyp(x - c.x, y - c.y) < 150 + corpo(e) && livre(x, y) && !ocupado(u.id, x, y, T)) p = [x, y]; } p = p || [u.x, u.y]; d.x = p[0]; d.y = p[1]; d.st = 2; d.ini = T;
            }
            if (hyp(d.x - u.x, d.y - u.y) < 7 || T - d.ini > 2600) { d.st = 1; d.kt = T + 3600; return 1; } o.vai(d.x, d.y, o.v || 165); return 0;
        }
        const ponto = (a) => [cx + Math.cos(a * D2R) * R, by + 2 + Math.sin(a * D2R) * R * Y];
        if (d.st === 1) {   // plantado: só sai do lugar se o monstro foi embora ou se ficou por cima dele
            const ruim = g > R + 32 || g < R * 0.5; d.mal = ruim ? d.mal || T : 0; if (!ruim || T - d.mal < 240) {
                marca(u.id, d.x, d.y, T); let x = d.x, y = d.y; if (o.recua && u.sh && (d.n || 0) !== u.sh) { d.n = u.sh; d.re = Math.random() < 0.4 ? T + GOLPE : 0; }   // bateu: às vezes sai um passo e volta antes do próximo golpe
                if (d.re && T > d.re && T < d.re + 620) { const k = hyp(x - cx, y - by) || 1, qx = x + (x - cx) / k * 20, qy = y + (y - by) / k * 12; if (livre(qx, qy)) { x = qx; y = qy; } }
                if (hyp(x - u.x, y - u.y) > 2) o.vai(x, y, 80); return 1;
            }
            d.st = 0; d.a = null; d.re = 0;
        }
        if (d.a === null) { let c = 1e9; for (const a of LADOS) { const p = ponto(a); if (!livre(p[0], p[1])) continue; const v = hyp(p[0] - u.x, p[1] - u.y) + (ocupado(u.id, p[0], p[1], T) ? 260 : 0) + (a > 200 || a < 0 || (a > 40 && a < 140) ? 30 : 0); if (v < c) { c = v; d.a = a; } } if (d.a === null) d.a = u.x < cx ? 180 : 0; d.ini = T; }
        const p = ponto(d.a); marca(u.id, p[0], p[1], T); if (hyp(p[0] - u.x, p[1] - u.y) < 6 || (T - d.ini > 3500 && g < R + 24)) { d.st = 1; d.x = u.x; d.y = u.y; d.mal = 0; return 1; } if (T - d.ini > 5000) d.a = null;   // não chega por ali: tenta outro lado
        o.vai(p[0], p[1], o.v || 165); return g < R + 14 ? 1 : 0;
    }

    /* o monstro que luta com um NPC (pés em x, y; r = meio corpo de quem apanha). x, y: para onde olha · sx, sy: onde quer ficar · go: 1 anda, 0 fica */
    const roda = new Map(), chao = new Map();   // roda: o lado de cada atacante em cada alvo · chao: onde cada bicho está plantado ou vai plantar, para não ficarem empilhados
    const vazio = (o, id, x, y, T, f) => {
        for (const [k, q] of chao) { if (T - q.T > 700) { chao.delete(k); continue; } if (k !== o.id && (!q.go || k < o.id) && hyp(x - q.x, (y - q.y) / Y) < (corpo(o) + q.c + 5) * f) return false; }
        for (const [k, q] of pes) if (k !== id && T - q.T < 500 && hyp(x - q.x, (y - q.y) / Y) < (corpo(o) + 11) * f) return false; return true;
    };
    function mira(o, x, y, id, r) {
        const T = performance.now(), cx = o.x + (o.w || 30) / 2, by = o.y + (o.h || 30), R = toque(o) + (r || 0), g = vao(x, y, cx, by); let L = roda.get(id); if (!L) { if (roda.size > 60) roda.clear(); roda.set(id, L = new Map()); }
        const a0 = Math.atan2((by - y) / Y, cx - x), em = (a) => [x + Math.cos(a) * R, y + Math.sin(a) * R * Y]; let m = L.get(o.id); if (!m || T - m.T > 700) { m = { a: a0, T, go: g > R + 6 || !vazio(o, id, cx, by, T, 0.7) ? 1 : 0, v: 0 }; L.set(o.id, m); } m.T = T; o._dm = T;
        if (!m.go && (g > R + 34 || (T > m.v && ((m.v = T + 600), !vazio(o, id, cx, by, T, 0.55))))) { m.go = 1; m.a = a0; m.v = 0; m.ini = T; }
        if (m.go && T > m.v) { m.v = T + 350; let q = em(m.a); if (!vazio(o, id, q[0], q[1], T, 1)) for (const t of [0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.3, -2.3, 2.8]) { q = em(a0 + t); if (vazio(o, id, q[0], q[1], T, 1)) { m.a = a0 + t; break; } } }
        const s = em(m.a); if (m.go && (hyp(s[0] - cx, s[1] - by) < 5 || (g <= R + 2 && vazio(o, id, cx, by, T, 1)))) m.go = 0; chao.set(o.id, { x: m.go ? s[0] : cx, y: m.go ? s[1] : by, T, go: m.go, c: corpo(o) });
        return { x, y: y - 14, npc: 1, go: m.go, sx: s[0], sy: s[1] - (o.h || 30) / 2, perto: g < R + 12 };
    }
    /* quem está de pé dentro do corpo de um bicho grande escorrega para a beirada, pela frente ou pelo lado, um pouco por quadro */
    function empurra(o, x, y, livre) {
        if (!(o.hp > 0) || o.active === false) return null; const cx = o.x + (o.w || 30) / 2, by = o.y + (o.h || 30), R = corpo(o) + 6; if (vao(cx, by, x, y) >= R) return null;
        let dx = x - cx, dy = y - by; if (dy < 0) { dy *= 0.25; if (Math.abs(dx) < 12) dx = dx < 0 ? -12 : 12; } else if (Math.abs(dx) < 1 && dy < 1) dy = 1; const d = hyp(dx, dy) || 1, p = [x + dx / d * 1.7, y + dy / d * 1.7]; return !livre || livre(p[0], p[1]) ? p : null;
    }
    const gesto = (sh, T) => { const a = T - (sh || -1e9); return a < GOLPE ? Math.max(1, Math.round(15 - a / GOLPE * 14.6)) : 0; };
    const pose = (sh, T) => { const a = T - (sh || -1e9); return a < IMPACTO ? 0.1 + a / IMPACTO * 0.25 : a < IMPACTO + 190 ? 1 : 0.08; };   // para quem segura ferramenta (moradores): recolhe, acerta, volta
    window.Duelo = { anda, mira, empurra, gesto, pose, toque, vao, GOLPE, IMPACTO, _: { pes, roda } };
})();
