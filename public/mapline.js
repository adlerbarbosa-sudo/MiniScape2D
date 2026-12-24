/* ============================================================
   MiniScape 2D - CERCAS E MUROS EM LINHA (Dev > Colocar)
   Primeiro clique começa, a linha estica até o cursor, o segundo clique fecha. As duas pontas grudam sozinhas nas cercas e nos muros que já
   estão no mapa: na ponta (continua ou faz a quina) ou no meio (faz um T). A linha é sempre deitada ou em pé, o que o cursor pedir,
   e a peça certa (horizontal ou vertical) é escolhida sozinha.
   Aqui só tem conta, nada de tela nem de estado: quem guarda o começo, mostra a prévia e grava no mapa é o mapedit.js.
   Medidas: "linha" de uma peça horizontal = a base dela (y + h); de uma vertical = o meio dela (x + w / 2).
   A vertical começa e termina IN px acima da base da horizontal que encontra: é onde a quina fecha nas duas câmeras (tiltwalls.js).
   API: is(val) · snap(p, peças, alto) · plan(val, começo, p, o) -> { parts, a, b, guide }
   ============================================================ */
(function (root) {
    'use strict';
    const FAM = { fence_h: ['fence_h', 'fence_v'], fence_v: ['fence_h', 'fence_v'], wall_h: ['wall_h', 'wall_v'], wall_v: ['wall_h', 'wall_v'] };
    const SNAP = 28, IN = 6, STUB = 14, GUIDE = 14, GUIDE_FAR = 1500;
    const kindOf = (val) => (typeof val === 'string' && val.startsWith('d_') ? val.slice(2) : '');
    const is = (val) => !!FAM[kindOf(val)];
    const list = (ents) => (ents || []).filter((o) => o && o.type === 'decor' && FAM[o.kind] && o.active !== false && o.w > 0 && o.h > 0);
    const isH = (o) => o.kind.endsWith('_h');
    const base = (o) => o.y + o.h, mid = (o) => o.x + o.w / 2, right = (o) => o.x + o.w, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* pontos de encaixe perto de p, do mais perto para o mais longe. k: hL/hR = pontas da horizontal, vT/vB = pontas da vertical, hM/vM = meio.
       lift: quanto a peça sobe na tela acima do chão (câmera inclinada): apontar para o alto dela também vale */
    function near(p, L, lift) {
        const out = [], add = (k, o, x, y, d) => { if (d <= SNAP) out.push({ k, o, x, y, d }); };
        for (const o of L) {
            if (isH(o)) {
                const b = base(o), up = Math.max(o.h, lift || 0), dy = p.y > b ? p.y - b : 0.35 * Math.min(b - p.y, up) + Math.max(0, b - p.y - up);
                add('hL', o, o.x, b, Math.hypot(p.x - o.x, dy)); add('hR', o, right(o), b, Math.hypot(p.x - right(o), dy));
                if (p.x > o.x && p.x < right(o)) add('hM', o, p.x, b, dy + 12);
            } else {
                const dx = Math.max(0, Math.abs(p.x - mid(o)) - o.w / 2), t = o.y + IN, b = base(o) + IN, up = lift || 0;
                const far = (y) => (p.y > y ? p.y - y : 0.35 * Math.min(y - p.y, up) + Math.max(0, y - p.y - up));
                add('vT', o, mid(o), t, Math.hypot(dx, far(t))); add('vB', o, mid(o), b, Math.hypot(dx, far(b)));
                if (p.y > t && p.y < b) add('vM', o, mid(o), p.y, dx + 12);
            }
        }
        out.sort((a, b) => a.d - b.d); return out.filter((c) => c.d <= out[0].d + 16);   // numa quina valem as duas peças: quem escolhe é a direção da linha
    }
    function snap(p, ents, lift) { const c = near(p, list(ents), lift), f = c[0]; return f ? { x: f.x, y: f.y, c } : { x: p.x, y: p.y, c }; }

    /* de que encaixe a linha sai, indo no eixo h ou v e no sentido s (1 = direita/baixo) */
    const ORDER = { 'h1': ['hR', 'vT', 'vB', 'vM', 'hM', 'hL'], 'h-1': ['hL', 'vT', 'vB', 'vM', 'hM', 'hR'], 'v1': ['vB', 'hL', 'hR', 'hM', 'vM', 'vT'], 'v-1': ['vT', 'hL', 'hR', 'hM', 'vM', 'vB'] };
    function pick(n, ax, s) { for (const k of ORDER[ax + s]) { const c = n.c.find((q) => q.k === k); if (c) return c; } return null; }
    /* c -> [posição ao longo da linha, posição da linha]; W = grossura da peça vertical (a quina fica rente por fora) */
    function at(c, n, ax, s, W) {
        if (!c) return ax === 'h' ? [n.x, n.y] : [n.y, n.x]; const o = c.o;
        if (ax === 'h') return [c.k === 'hL' ? o.x : c.k === 'hR' ? right(o) : c.k === 'hM' ? c.x : c.k === 'vM' ? (s > 0 ? right(o) : o.x) : (s > 0 ? o.x : right(o)), c.y];
        return [c.y, c.k === 'hL' ? Math.min(o.x + W / 2, mid(o)) : c.k === 'hR' ? Math.max(right(o) - W / 2, mid(o)) : c.x];
    }
    /* a linha (eixo ax, posição q, sentido s) chegando perto de e: encosta no que estiver no caminho */
    function hit(L, ax, q, s, e, W) {
        let best = null; const add = (v, o) => { const d = Math.abs(v - e); if (d <= SNAP && (!best || d < best.d)) best = { v, d, o }; };
        for (const o of L) {
            if (ax === 'h') {
                if (isH(o)) { if (Math.abs(base(o) - q) <= IN) add(s > 0 ? o.x : right(o), o); continue; }
                const t = o.y + IN, b = base(o) + IN; if (q < t - 8 || q > b + 18) continue;
                add((q <= t + STUB || q >= b - STUB) === (s > 0) ? right(o) : o.x, o);   // na ponta da vertical: quina, rente por fora; no meio: T, encosta no lado
            } else if (isH(o)) { if (q > o.x - W / 2 && q < right(o) + W / 2) add(base(o), o); }
            else if (Math.abs(mid(o) - q) <= IN) add(s > 0 ? o.y + IN : base(o) + IN, o);
        }
        return best;
    }
    /* ponta solta: alinha com a ponta de outra cerca ou muro, para o cercado fechar certinho */
    function guide(L, ax, q, s, e) {
        let best = null; const add = (v, x, y) => { const d = Math.abs(v - e), f = Math.abs((ax === 'h' ? y : x) - q); if (d <= GUIDE && f > IN && f < GUIDE_FAR && (!best || d < best.d - 0.5 || (d < best.d + 0.5 && f < best.f))) best = { v, d, f, x, y }; };
        for (const o of L) {
            if (ax === 'h') { const v = s > 0 ? right(o) : o.x; if (isH(o) && L.some((n) => n !== o && isH(n) && Math.abs(base(n) - base(o)) <= IN && (s > 0 ? n.x <= v + 3 && right(n) > v + 3 : n.x < v - 3 && right(n) >= v - 3))) continue; add(v, v, isH(o) ? base(o) : clamp(q, o.y, base(o))); }
            else if (isH(o)) add(base(o), clamp(q, o.x, right(o)), base(o));
            else [o.y, base(o)].forEach((y) => { if (!L.some((n) => n !== o && !isH(n) && Math.abs(mid(n) - mid(o)) <= IN && n.y < y - 3 === (y === o.y) && Math.abs((y === o.y ? base(n) : n.y) - y) <= 3)) add(y + IN, mid(o), y + IN); });
        }
        return best;
    }

    /* val = peça escolhida; A = começo (snap); p = cursor (null = só o começo); o = { ents, lift, W, H, size: (kind) => ({ w, h }) } */
    function plan(val, A, p, o) {
        const kind = kindOf(val), L = list(o.ents), fam = FAM[kind], sh = o.size(fam[0]), sv = o.size(fam[1]), W = sv.w, dx = p ? p.x - A.x : 0, dy = p ? p.y - A.y : 0;
        const stub = Math.max(Math.abs(dx), Math.abs(dy)) < STUB, ax = stub ? (kind === fam[0] ? 'h' : 'v') : Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v'; let s = (ax === 'h' ? dx : dy) < 0 ? -1 : 1;
        if (stub && A.c.length) { const has = (k) => A.c.some((c) => c.k === k); s = ax === 'h' ? (has('hL') && !has('hR') ? -1 : 1) : (has('vT') && !has('vB') ? -1 : 1); }   // uma peça só: sai para o lado livre
        const c = pick(A, ax, s); let a = at(c, A, ax, s, W), q = a[1], b, on = null, g = null; const len = ax === 'h' ? sh.w : sv.h;
        if (stub) b = a[0] + s * len;
        else {
            const e = ax === 'h' ? p.x : p.y;
            if (!c) {   // começo solto: a linha toda se ajusta à cerca em que termina
                const B = pick({ c: near(p, L, o.lift) }, ax, -s); if (B && B.k !== (ax === 'h' ? 'vM' : 'hM')) { const v = at(B, null, ax, -s, W)[1]; if (Math.abs(v - q) <= SNAP * 1.5) q = v; }
            }
            on = hit(L.filter((k) => !A.c.some((r) => r.o === k)), ax, q, s, e, W); if (!on) g = guide(L, ax, q, s, e); b = on ? on.v : g ? g.v : e;
            if ((b - a[0]) * s < STUB) { b = a[0] + s * Math.max(STUB, Math.abs(e - a[0])); on = g = null; }
        }
        const max = ax === 'h' ? o.W : o.H; q = ax === 'h' ? Math.round(clamp(q, 1, o.H)) : clamp(q, 0, o.W); const a0 = Math.round(clamp(a[0], ax === 'h' ? 0 : IN, max)), b0 = Math.round(clamp(b, ax === 'h' ? 0 : IN, max));
        /* divide em peças do tamanho natural: cada uma continua sendo uma peça comum do mapa (apagar, mover, quebrar com magia) */
        const lo = Math.min(a0, b0), full = Math.abs(b0 - a0), n = Math.max(1, Math.round(full / len)), parts = [];
        const same = L.filter((k) => (ax === 'h' ? isH(k) && Math.abs(base(k) - q) <= IN : !isH(k) && Math.abs(mid(k) - q) <= IN));
        for (let i = 0; i < n && full >= 4; i++) {
            const u = lo + Math.round(full * i / n), v = lo + Math.round(full * (i + 1) / n), r = ax === 'h' ? { kind: fam[0], x: u, y: q - sh.h, w: v - u, h: sh.h } : { kind: fam[1], x: Math.round(q - W / 2), y: u - IN, w: W, h: v - u };
            const p0 = ax === 'h' ? r.x : r.y, p1 = p0 + v - u, over = same.reduce((t, k) => t + Math.max(0, Math.min(p1, ax === 'h' ? right(k) : base(k)) - Math.max(p0, ax === 'h' ? k.x : k.y)), 0); if (over < (v - u) * 0.7) parts.push(r);   // onde já tem cerca não empilha outra
        }
        const pt = (v) => (ax === 'h' ? { x: v, y: q } : { x: q, y: v });
        return { parts, ax, stub, a: Object.assign(pt(a0), { on: !!c }), b: Object.assign(pt(b0), { on: !!on }), guide: g && { x: g.x, y: g.y } };
    }
    root.MapLine = { is, snap, plan, SNAP };
})(typeof window !== 'undefined' ? window : globalThis);
