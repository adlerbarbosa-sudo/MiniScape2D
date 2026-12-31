/* MiniScape 2D — ÍCONES DE ITEM EM PIXEL ART (modo Pixel): cada item é desenhado direto numa grade de 32x32, sem reduzir nem esticar desenho liso.
   Regras: silhueta grande (ocupa quase a grade toda), 5 tons por material, luz vinda de cima à esquerda e contorno escuro de 1 pixel.
   PX.itemArt(it, pick) devolve um canvas 32x32 (ou null: quem chama usa o desenho antigo). `pick` é a escolha de icons.js: [desenho, cor/parâmetros...]. */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const N = 32, OUTC = '#140a16', mix = PX.mix;
    const WOOD = '#9a6230', GOLD = '#e6b43a', IRON = '#9ea7b1', LEATHER = '#8a5630', BONE = '#ece4c8';
    let B;   // buffer do ícone que está sendo desenhado

    /* ---------- cor ---------- */
    const _r = Object.create(null);
    function R(c) { return _r[c] || (_r[c] = PX.ramp(c).concat(mix(PX.ramp(c)[3], '#ffffff', 0.55))); }   // [profunda, sombra, base, luz, brilho]
    // faixas de tom entre um ponto claro (a) e um escuro (b)
    function lit(c, ax, ay, bx, by, top) { const r = R(c), dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = top == null ? 3 : top; return (x, y) => { const k = ((x - ax) * dx + (y - ay) * dy) / L; return r[Math.max(0, Math.min(t, Math.round(t - k * t)))]; }; }
    function ball(c, cx, cy, rx, ry) { const r = R(c); return (x, y) => { const k = Math.hypot((x - cx) / rx + 0.38, (y - cy) / (ry || rx) + 0.42); return k < 0.24 ? r[4] : k < 0.62 ? r[3] : k < 1.02 ? r[2] : k < 1.32 ? r[1] : r[0]; }; }

    /* ---------- formas (sem meio-tom: o pixel entra se o centro está dentro) ---------- */
    const col = (c, x, y) => (typeof c === 'function' ? c(x, y) : c);
    const dot = (x, y, c) => B.set(Math.floor(x), Math.floor(y), c);
    const dots = (l, c) => l.forEach((p) => dot(p[0], p[1], c));
    function poly(p, c) {
        let y0 = 99, y1 = -99, x0 = 99, x1 = -99; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
        for (let y = Math.max(0, Math.floor(y0)); y < Math.min(N, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(N, x1); x++) {
            const X = x + 0.5, Y = y + 0.5; let inn = false;
            for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > Y) !== (p[j + 1] > Y) && X < (p[j] - p[i]) * (Y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) inn = !inn;
            if (inn) B.set(x, y, col(c, X, Y));
        }
    }
    function ell(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const X = x + 0.5, Y = y + 0.5, a = (X - cx) / rx, b = (Y - cy) / ry; if (a * a + b * b <= 1) B.set(x, y, col(c, X, Y)); } }
    function ring(cx, cy, rx, ry, w, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const X = x + 0.5, Y = y + 0.5, a = (X - cx), b = (Y - cy); if ((a / rx) ** 2 + (b / ry) ** 2 <= 1 && (a / (rx - w)) ** 2 + (b / (ry - w)) ** 2 > 1) B.set(x, y, col(c, X, Y)); } }
    const box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) B.set(x + i, y + j, col(c, x + i + 0.5, y + j + 0.5)); };
    function seg(x0, y0, x1, y1, w, c) {   // traço grosso de pontas redondas
        const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, h = w / 2;
        for (let y = Math.floor(Math.min(y0, y1) - h); y <= Math.max(y0, y1) + h; y++) for (let x = Math.floor(Math.min(x0, x1) - h); x <= Math.max(x0, x1) + h; x++) { const X = x + 0.5, Y = y + 0.5, t = Math.max(0, Math.min(1, ((X - x0) * dx + (Y - y0) * dy) / L)); if (Math.hypot(X - x0 - t * dx, Y - y0 - t * dy) <= h) B.set(x, y, col(c, X, Y)); }
    }
    const path = (pts, w, c) => { for (let i = 0; i + 3 < pts.length; i += 2) seg(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], w, c); };
    const line = (x0, y0, x1, y1, c) => B.line(x0, y0, x1, y1, c);
    // eixo diagonal (cabo embaixo à esquerda, ponta em cima à direita): u ao longo, v de través (v > 0 = lado da sombra)
    const S2 = Math.SQRT1_2 * 0.93, I2 = 0.5 / S2, ux = (u, v) => 16 + (u + v) * S2, uy = (u, v) => 16 + (v - u) * S2;
    const dg = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(ux(p[i], p[i + 1]), uy(p[i], p[i + 1])); return o; };
    const dpoly = (p, c) => poly(dg(p), c);
    const vOf = (x, y) => ((x - 16) + (y - 16)) * I2, uOf = (x, y) => ((x - 16) - (y - 16)) * I2;
    const byV = (c, cut) => { const r = R(c), k = cut || 0; return (x, y) => { const v = vOf(x, y); return v < k - 0.9 ? r[3] : v < k + 0.6 ? r[2] : r[1]; }; };
    const handle = (u0, u1, c) => dpoly([u0, -1.5, u1, -1.5, u1, 1.5, u0, 1.5], byV(c || WOOD));
    const star = (x, y, c) => { dot(x, y, '#ffffff'); dots([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]], c || '#fff3b8'); };
    function rock(c) { const r = R(c); poly([3, 23, 5, 14, 11, 7, 20, 6, 27, 12, 29, 22, 25, 27, 7, 27], r[2]); poly([5, 14, 11, 7, 20, 6, 16, 13, 9, 16], r[3]); poly([20, 6, 27, 12, 29, 22, 22, 18, 16, 13], r[1]); poly([22, 18, 29, 22, 25, 27, 16, 27], r[0]); poly([3, 23, 5, 14, 9, 16, 9, 27, 7, 27], r[1]); line(11, 8, 18, 7, r[4]); }
    function gemCut(cx, cy, w, h, c) {   // pedra lapidada vista de frente
        const r = R(c), t = cy - h * 0.38, b = cy + h * 0.62, m = cy - h * 0.08;
        poly([cx - w * 0.6, t, cx + w * 0.6, t, cx + w, m, cx, b, cx - w, m], r[2]);
        poly([cx - w * 0.6, t, cx - w * 0.2, t, cx - w * 0.4, m, cx - w, m], r[3]); poly([cx - w * 0.2, t, cx + w * 0.3, t, cx + w * 0.4, m, cx - w * 0.4, m], r[4]); poly([cx + w * 0.3, t, cx + w * 0.6, t, cx + w, m, cx + w * 0.4, m], r[2]);
        poly([cx - w, m, cx - w * 0.4, m, cx, b], r[2]); poly([cx - w * 0.4, m, cx + w * 0.4, m, cx, b], r[3]); poly([cx + w * 0.4, m, cx + w, m, cx, b], r[1]);
    }

    /* ---------- desenhos ---------- */
    const D = {};
    const low = (it) => String((it && it.name) || '').toLowerCase();
    D.sword = (c, it) => {
        const L = low(it), r = R(c), big = /dragon|bone|mithril/.test(L), w = big ? 3.4 : 2.8, u0 = -6;
        dpoly([u0, -w, 16, -w, 20.5, 0, 16, w, u0, w], (x, y) => { const v = vOf(x, y); return v < -w + 1.1 ? r[4] : v < -0.4 ? r[3] : v < 0.5 ? r[1] : r[2]; });
        if (/dragon/.test(L)) [-1, 5, 11].forEach((u) => { dpoly([u, w - 0.4, u + 4, w - 0.4, u + 1, w + 2.8], r[1]); dpoly([u, -w + 0.4, u + 4, -w + 0.4, u + 1, -w - 2.8], r[3]); });
        if (/bone/.test(L)) { [0, 5, 10].forEach((u) => dpoly([u, w + 0.2, u + 2.4, w + 0.2, u + 1.2, w - 2], null)); [2, 8].forEach((u) => dot(ux(u, 0), uy(u, 0), r[0])); }
        const G = /bone/.test(L) ? '#7a4a9a' : /gold/.test(L) ? '#c0453a' : /bronze/.test(L) ? '#7c5a3a' : GOLD;
        dpoly([-8.6, -7.6, -5.4, -7.6, -5.4, 7.6, -8.6, 7.6], byV(G)); handle(-16, -8.4, LEATHER); [-10, -12.8].forEach((u) => dpoly([u, -1.5, u + 1, -1.5, u + 1, 1.5, u, 1.5], R(LEATHER)[0]));
        ell(ux(-17.4, 0), uy(-17.4, 0), 2.7, 2.7, ball(G, ux(-17.4, 0), uy(-17.4, 0), 2.7)); if (/mithril|dragon/.test(L)) ell(ux(-7, 0), uy(-7, 0), 1.6, 1.6, /dragon/.test(L) ? '#ffcf4a' : '#eaf6ff');
    };
    D.axe = (c) => {
        const r = R(c); handle(-19, 17); dpoly([3, 1, 4, 5, 11, 5, 12, 1], r[1]);
        dpoly([4, -1, -2, -8, 0, -11.4, 6, -13.4, 12.4, -11.4, 14.6, -8, 11, -1], (x, y) => { const v = vOf(x, y); return v < -10.4 ? r[4] : v < -8 ? r[3] : v < -4 ? r[2] : r[1]; }); dpoly([3.8, -2, 11.4, -2, 11.4, 2, 3.8, 2], byV('#6a7078'));
    };
    D.pickaxe = (c) => {
        const r = R(c), out = [], inn = []; handle(-19, 14);
        for (let i = -8; i <= 8; i++) { const v = i / 8 * 15, k = Math.abs(i / 8); out.push([15.5 - k * k * 10, v]); inn.push([10.4 - k * k * 6, v]); }
        const p = []; out.forEach((q) => p.push(q[0], q[1])); inn.reverse().forEach((q) => p.push(q[0], q[1]));
        dpoly(p, (x, y) => { const v = vOf(x, y), u = uOf(x, y), o = 15.5 - (v / 15) ** 2 * 10; return u > o - 1.6 ? r[v < 2 ? 4 : 3] : v > 6 ? r[1] : r[2]; }); dpoly([9.2, -2.4, 16.4, -2.4, 16.4, 2.4, 9.2, 2.4], byV('#6a7078'));
    };
    D.bow = (c, it) => {
        const L = low(it), w = c || '#a8703a', r = R(w), rec = /composite|elven|dragon|arco/.test(L), out = [], inn = [];
        for (let i = -10; i <= 10; i++) { const k = i / 10, u = k * 19, bend = -10.5 + 12 * k * k, tip = rec && Math.abs(k) > 0.75 ? -(Math.abs(k) - 0.75) * 14 : 0, t = 2.1 - Math.abs(k) * 1; out.push(u, bend + tip - t); inn.unshift(u, bend + tip + t); }
        const tv = rec ? -1.8 : 1.2; line(ux(-18.4, tv), uy(-18.4, tv), ux(18.4, tv), uy(18.4, tv), '#f2ead6');
        dpoly(out.concat(inn), (x, y) => { const k = uOf(x, y) / 19, m = vOf(x, y) - (-10.5 + 12 * k * k); return m < -0.6 ? r[4] : m < 0.7 ? r[3] : r[1]; });
        dpoly([-3.4, -13, 3.4, -13, 3.4, -7.6, -3.4, -7.6], byV(/dragon/.test(L) ? GOLD : /elven/.test(L) ? '#4fae5a' : LEATHER, -10));
        if (rec) [-11, 11].forEach((u) => dpoly([u - 1.2, -9.6, u + 1.2, -9.6, u + 1.2, -4, u - 1.2, -4], /elven/.test(L) ? '#4fae5a' : R(GOLD)[2]));
        if (/dragon/.test(L)) [-7.5, 7.5].forEach((u) => dpoly([u - 1.6, -10.4, u + 1.6, -10.4, u, -14.5], r[3]));
    };
    D.staff = (c, it) => {
        const L = low(it), rich = /mystic|archmage|m[ií]mic/.test(L), gem = c || '#8fb6c8'; handle(-20, 9, rich ? '#5a3f86' : WOOD); [-13, -3].forEach((u) => dpoly([u, -1.6, u + 1.8, -1.6, u + 1.8, 1.6, u, 1.6], R(GOLD)[rich ? 3 : 1]));
        const cx = ux(11.4, 0), cy = uy(11.4, 0), m = rich ? GOLD : WOOD;
        dpoly([4, -1.6, 8, -7, 14.6, -7.6, 17.4, -5, 13, -4.6, 9.5, -4, 6.6, 0], byV(m, -4)); dpoly([4, 1.6, 8, 7, 14.6, 7.6, 17.4, 5, 13, 4.6, 9.5, 4, 6.6, 0], byV(m, 4));
        const q = /archmage/.test(L) ? 5.4 : 4.8; ell(cx, cy, q, q, ball(gem, cx, cy, q)); if (rich) star(cx + 7 > 30 ? 29 : cx + 6, cy + 7, R(gem)[3]);
        if (/archmage/.test(L)) star(5, 7, R(gem)[3]);
    };
    D.arrows = (c, it) => {
        const L = low(it), H = /steel/.test(L) ? '#c9d1dc' : /mithril/.test(L) ? '#5aa8ff' : /dragon/.test(L) ? '#e0483a' : /iron/.test(L) ? '#8f98a4' : /feather/.test(L) ? '#b9bfc6' : '#cf8240', F = /steel/.test(L) ? '#d04a3a' : /mithril/.test(L) ? '#eaf4ff' : /dragon/.test(L) ? '#ffb83a' : /iron/.test(L) ? '#e6e1d2' : /feather/.test(L) ? '#f4f7fa' : '#7fb04a', r = R(H), f = R(F), fat = /feather/.test(L) ? 1.7 : 0;
        [[-1, 5.6], [2, -4.6]].forEach(([o, v]) => {
            dpoly([-15 + o, v - 0.9, 10 + o, v - 0.9, 10 + o, v + 0.9, -15 + o, v + 0.9], (x, y) => (vOf(x, y) < v ? '#d8b070' : '#8a5f30'));
            dpoly([-18 + o, v - 3.6 - fat, -11 + o, v - 3.6 - fat, -7 + o, v, -15.4 + o, v], f[3]); dpoly([-18 + o, v + 3.6 + fat, -11 + o, v + 3.6 + fat, -7 + o, v, -15.4 + o, v], f[1]);
            dpoly([9 + o, v - 4, 18 + o, v, 9 + o, v], r[4]); dpoly([9 + o, v + 4, 18 + o, v, 9 + o, v], r[1]); dpoly([9 + o, v - 1.4, 14 + o, v, 9 + o, v + 1], r[2]);
        });
    };
    const heater = (k) => [16, 2.5 + k, 28 - k, 5.5 + k * 0.6, 27.4 - k, 17, 23 - k * 0.7, 24.5 - k * 0.6, 16, 30 - k * 1.3, 9 + k * 0.7, 24.5 - k * 0.6, 4.6 + k, 17, 4 + k, 5.5 + k * 0.6];
    D.shield = (c, it) => {
        const L = low(it), r = R(c);
        if (/wood/.test(L)) { ell(16, 16, 13.5, 13.5, ball('#8d959c', 16, 16, 13.5)); ell(16, 16, 11.2, 11.2, (x) => { const k = Math.floor((x - 4) / 5), w = R(WOOD); return (x - 4) % 5 < 1 ? w[0] : w[k % 2 ? 2 : 3]; }); ell(16, 16, 4.2, 4.2, ball('#aab2bc', 16, 16, 4.2)); return; }
        poly(heater(0), (x, y) => (x + y < 22 ? r[4] : x < 16 ? r[3] : y > 22 ? r[0] : r[1]));
        const I = /bronze/.test(L) ? '#8a3a2e' : /iron/.test(L) ? '#4a5a78' : /steel/.test(L) ? '#a8322e' : /gold/.test(L) ? '#8e2f6a' : /mithril/.test(L) ? '#24457e' : /dragon/.test(L) ? '#7e2420' : mix(c, '#1a1030', 0.4), i = R(I);
        poly(heater(2.6), (x, y) => (x < 16 ? (y < 12 ? i[3] : i[2]) : i[1]));
        if (/dragon/.test(L)) { for (let y = 0; y < 4; y++) for (let x = 0; x < 4 - (y > 2 ? 1 : 0); x++) { const X = 8.5 + x * 5 + (y % 2) * 2.5, Y = 9 + y * 4.6; if (X < 25) { ell(X, Y, 2.5, 2.7, i[3]); ell(X, Y - 1, 2.1, 1.7, R('#d8503a')[X < 16 ? 3 : 2]); } } return; }
        const e = R(/gold/.test(L) ? '#ffe9a0' : /iron|steel/.test(L) ? '#d6dde6' : /mithril/.test(L) ? '#bfe2ff' : GOLD);
        if (/iron|bronze/.test(L)) { box(14, 7, 4, 18, (x) => e[x < 16 ? 3 : 2]); box(8, 12, 16, 4, (x, y) => e[y < 14 ? 3 : 1]); }
        else if (/steel/.test(L)) { poly([7, 17, 16, 9, 25, 17, 25, 21.5, 16, 14, 7, 21.5], (x) => e[x < 16 ? 4 : 2]); }
        else { poly([16, 6, 18.4, 13, 24.5, 15, 18.4, 17, 16, 25.5, 13.6, 17, 7.5, 15, 13.6, 13], (x) => e[x < 16 ? 4 : 2]); }
    };
    D.body = (c, it) => {
        const L = low(it), r = R(c), lea = (it && it.req && it.req.skill === 'ranged') || /leather|hide|studded|ranger|wolf|gib|colete|couro/.test(L);
        const torso = lea ? [9, 5, 13, 4, 16, 8, 19, 4, 23, 5, 25, 12, 24, 20, 26, 29, 6, 29, 8, 20, 7, 12] : [8, 5, 12, 4, 16, 8, 20, 4, 24, 5, 26, 14, 23, 21, 25, 28, 7, 28, 9, 21, 6, 14];
        if (lea) { poly([9, 5, 3, 9, 3, 15, 8, 16], r[3]); poly([23, 5, 29, 9, 29, 15, 24, 16], r[1]); }
        poly(torso, (x, y) => (x < 11 ? r[3] : x < 19 ? r[2] : r[1]));
        if (lea) {
            poly([12, 4, 16, 8, 20, 4, 17.4, 14, 14.6, 14], R(mix(c, '#20120c', 0.55))[1]);
            const s = /wolf/.test(L) ? '#e8ebee' : /studded/.test(L) ? '#d8dfe8' : '#f0dcae';
            if (/studded/.test(L)) [[9, 11], [9, 16], [12, 19], [20, 19], [23, 11], [23, 16], [12, 13], [20, 13]].forEach((p) => { dot(p[0], p[1], '#f4f7fa'); dot(p[0] + 1, p[1] + 1, r[0]); });
            else if (/dragon/.test(L)) for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { const X = 9 + x * 4 + (y % 2) * 2; if (X < 14 || X > 17 || y) ell(X + 0.5, 14 + y * 3, 1.9, 1.6, r[x < 2 ? 4 : 3]); }
            else [[13, 10], [18, 10], [14, 13], [17, 13], [15, 16], [16, 16], [14, 19], [17, 19]].forEach((p) => dot(p[0], p[1], s));
            if (/wolf/.test(L)) { path([6, 7, 11, 5, 16, 9.5, 21, 5, 26, 7], 4, (x, y) => (((x | 0) + (y | 0)) % 3 ? '#f2f4f6' : '#b9c0c8')); }
            box(7, 21, 18, 3, (x, y) => R('#5a3a1c')[y < 22 ? 3 : 1]); box(14, 20, 5, 5, R(GOLD)[2]); box(15, 21, 3, 3, R('#5a3a1c')[0]);
        } else {
            poly([16, 9, 23, 7, 24, 14, 16, 17.5], r[1]); poly([16, 9, 9, 7, 8, 14, 16, 17.5], r[3]); line(10, 9, 9, 13, r[4]); line(11, 9, 10, 13, r[4]);
            [20, 23, 26].forEach((y) => { line(9, y, 23, y, r[0]); line(9, y + 1, 15, y + 1, r[3]); }); line(16, 9, 16, 18, r[0]);
            ell(6, 10, 4.6, 5.2, ball(c, 6, 10, 4.8)); ell(26, 10, 4.6, 5.2, ball(mix(c, '#1a1030', 0.18), 26, 10, 4.8)); poly([12, 4, 16, 8, 20, 4, 19, 3, 13, 3], '#2a1c24');
            if (/dragon/.test(L)) { poly([3, 6, 1, 1, 7, 5], R(GOLD)[3]); poly([29, 6, 31, 1, 25, 5], R(GOLD)[1]); ell(16, 13, 2.4, 2.4, ball('#ffb83a', 16, 13, 2.4)); }
            else if (/mithril|gold/.test(L)) ell(16, 13, 2.2, 2.2, ball(/gold/.test(L) ? '#e0384a' : '#eaf6ff', 16, 13, 2.2));
        }
    };
    D.robe = (c, it) => {
        const r = R(c), L = low(it), t = R(/arcane/.test(L) ? '#7fd0ff' : /apprentice/.test(L) ? '#e8e2cc' : GOLD);
        poly([11, 5, 4, 12, 1.5, 21, 7, 23, 11, 15], (x) => (x < 6 ? r[3] : r[2])); poly([21, 5, 28, 12, 30.5, 21, 25, 23, 21, 15], r[1]);
        poly([10, 4, 22, 4, 21.5, 14, 26, 30, 6, 30, 10.5, 14], (x) => (x < 12 ? r[3] : x < 19 ? r[2] : r[1])); poly([13, 4, 19, 4, 16, 10], '#2a1c30');
        line(13, 4, 16, 10, t[3]); line(19, 4, 16, 10, t[2]); box(15, 10, 2, 20, (x) => t[x < 16 ? 3 : 1]); box(10, 15, 12, 2, (x, y) => t[y < 16 ? 3 : 1]);
        line(6, 29, 14, 29, t[2]); line(17, 29, 25, 29, t[1]); line(2, 20, 7, 22, t[3]); line(25, 22, 30, 20, t[1]); line(10, 20, 8, 27, r[1]); line(21, 20, 23, 27, r[0]);
        if (/mystic|arcane|adept/.test(L)) { star(10, 24, t[3]); star(21, 25, t[3]); }
    };
    D.helmet = (c, it) => {
        const r = R(c), L = low(it), P = /bronze/.test(L) ? null : /iron/.test(L) ? null : /steel/.test(L) ? '#c8382e' : /gold/.test(L) ? '#8e3fa0' : /mithril/.test(L) ? '#e8f2ff' : null;
        if (P) { const p = R(P); poly([14, 7, 10, 2, 17, 0.5, 26, 3, 30, 10, 28.5, 16, 24, 8], (x, y) => (y < 4 ? p[3] : x > 25 ? p[1] : p[2])); }
        poly([6, 27, 5, 15, 8, 8, 16, 4.5, 24, 8, 27, 15, 26, 27, 20, 29.5, 12, 29.5], (x, y) => (x < 9 ? r[2] : x < 14 ? (y < 14 ? r[4] : r[3]) : x < 21 ? r[2] : r[1]));
        poly([6, 14, 14.6, 15.6, 14.6, 19, 7, 18], '#1a1018'); poly([26, 14, 17.4, 15.6, 17.4, 19, 25, 18], '#1a1018'); poly([14.6, 5, 17.4, 5, 17.8, 29.5, 14.2, 29.5], (x) => r[x < 16 ? 4 : 1]);
        [[9, 23], [11, 24], [9, 26], [11, 27], [21, 24], [23, 23], [21, 27], [23, 26]].forEach((p) => dot(p[0], p[1], r[0])); line(6, 13, 14, 14.6, r[4]); line(18, 14.6, 26, 13, r[2]);
        if (/dragon/.test(L)) { const h = R('#f0dfb0'); poly([7, 11, 1, 9, 2, 1.5, 5, 6, 10, 8], h[3]); poly([25, 11, 31, 9, 30, 1.5, 27, 6, 22, 8], h[1]); dots([[10, 16], [11, 16], [21, 16], [22, 16]], '#ffcf4a'); }
    };
    D.hood = (c, it) => {
        const r = R(c), L = low(it); poly([16, 2, 24, 6, 28, 15, 27, 24, 30, 29.5, 2, 29.5, 5, 24, 4, 15, 8, 6], (x, y) => (x < 9 ? r[3] : x + y < 22 ? r[4] : x < 22 ? r[2] : r[1]));
        ell(16, 17.5, 8, 9.6, R(mix(c, '#1a1018', 0.5))[1]); ell(16, 18.4, 6.8, 8.6, '#1a1018'); path([4, 27.5, 16, 29, 28, 27.5], 2.6, (x) => r[x < 16 ? 3 : 1]);
        ell(16, 27.4, 2.2, 2.2, ball(GOLD, 16, 27.4, 2.2));
        if (/wolf/.test(L)) { poly([5, 10, 4, 1, 12, 5], r[3]); poly([27, 10, 28, 1, 20, 5], r[1]); poly([6.6, 7, 6, 3.6, 9.6, 5.4], '#d8a8a0'); dots([[12, 16], [13, 16], [19, 16], [20, 16]], '#ffd24a'); }
        if (/studded/.test(L)) [[7, 12], [6, 17], [24, 12], [25, 17], [11, 6], [20, 6]].forEach((p) => { dot(p[0], p[1], '#f4f7fa'); dot(p[0] + 1, p[1] + 1, r[0]); });
        if (/dragon/.test(L)) [[7, 11], [6, 16], [10, 7], [22, 7], [25, 11], [26, 16], [16, 5]].forEach((p) => { ell(p[0], p[1], 1.9, 1.6, r[4]); });
        if (/ranger/.test(L)) { poly([22, 9, 30, 1, 31, 5, 26, 11], '#e0483a'); line(23, 9, 30, 2, '#ffb0a0'); }
    };
    D.wizhat = (c, it) => {
        const r = R(c), L = low(it), t = R(/arcane/.test(L) ? '#7fd0ff' : /apprentice/.test(L) ? '#e8e2cc' : GOLD);
        ell(16, 25, 14.6, 4.6, (x, y) => (y < 24 ? r[3] : x < 18 ? r[2] : r[1])); poly([7, 24, 11, 13, 14, 4, 21, 1.5, 28, 6, 22, 7, 22, 14, 25, 24], (x, y) => (x + y * 0.3 < 16 ? r[3] : x + y * 0.2 < 21 ? r[2] : r[1])); poly([22, 7, 28, 6, 24, 9.5], r[0]);
        poly([7.6, 20, 24, 20, 25.2, 24.5, 16, 26.5, 6.8, 24.5], (x) => t[x < 13 ? 3 : x < 20 ? 2 : 1]); box(14, 20, 5, 5, t[4]); box(15, 21, 3, 3, r[0]); star(14, 13, '#fff3b8'); if (/mystic|arcane|m[ií]mic/.test(L)) star(20, 10, '#fff3b8');
    };
    D.crown = (c) => {
        const r = R(c || GOLD); poly([4, 27, 1.5, 8, 9, 15, 16, 3, 23, 15, 30.5, 8, 28, 27], (x) => (x < 10 ? r[3] : x < 21 ? r[2] : r[1])); poly([16, 3, 12, 14, 16, 20, 20, 14], r[4]); box(4, 22, 24, 5, (x, y) => r[y < 23.5 ? 4 : y > 26 ? 0 : 2]);
        [[9, 24.5, '#ff5a7a'], [16, 24.5, '#b07aff'], [23, 24.5, '#5ab0ff']].forEach((g) => ell(g[0], g[1], 1.8, 1.6, ball(g[2], g[0], g[1], 1.8))); ell(16, 13, 2.4, 3, ball('#b07aff', 16, 13, 2.4, 3)); [[2.5, 7], [16, 3], [29.5, 7]].forEach((p) => ell(p[0], p[1], 1.6, 1.6, r[4]));
    };
    D.ring = (c, it) => {
        const L = low(it), g = /focus/.test(L) ? '#5ab8ff' : c, band = it && it.mimic ? '#b48ae0' : GOLD, r = R(band); ring(16, 19.5, 10.6, 10.4, 3.6, (x, y) => { const k = (x - 16) + (y - 19.5); return k < -9 ? r[4] : k < 0 ? r[3] : k < 9 ? r[2] : r[1]; });
        line(10, 24, 14, 27, r[1]); if (it && it.mimic) return gemCut(16, 7, 6, 11, c || '#a05af0');
        if (g) { box(11, 9, 10, 3, r[1]); gemCut(16, 6.6, 6.4, 10.5, g); } else { ell(16, 9, 4.6, 3.4, ball(band, 16, 9, 4.6, 3.4)); star(22, 6); }
    };
    D.amulet = (c, it) => {
        const L = low(it), time = /time/.test(L), r = R(GOLD), g = c || (it && it.mimic ? '#a05af0' : null);
        for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI, x = 16 + Math.cos(a) * 12, y = 2 + Math.sin(a) * 11.5; if (i % 2) ell(x, y, 1.3, 1.3, r[x < 16 ? 3 : 2]); else dot(x, y, r[1]); }
        ell(16, 21.5, 8.4, 8.4, ball(GOLD, 16, 21.5, 8.4)); box(14, 11, 4, 4, r[3]);
        if (time) { ell(16, 21.5, 6, 6, '#f6f1e0'); line(16, 21, 16, 17, '#2a1c24'); line(16, 21, 19, 22, '#2a1c24'); dots([[16, 26], [11, 21], [21, 21]], '#b0463a'); return; }
        if (/pendant/.test(L)) { poly([16, 13, 23.5, 20, 16, 31, 8.5, 20], (x) => r[x < 16 ? 3 : 1]); poly([16, 15.6, 21, 20, 16, 28, 11, 20], (x, y) => R(g)[x < 16 ? (y < 20 ? 4 : 3) : 1]); return; }
        if (/blood/.test(L)) { poly([16, 14.6, 21, 21.5, 19.5, 26, 16, 27.6, 12.5, 26, 11, 21.5], ball(g, 16, 21.5, 5.4, 6.4)); return; }
        if (/ward/.test(L)) { poly([11, 17, 21, 17, 21, 22, 16, 27.6, 11, 22], (x) => R(g)[x < 14 ? 4 : x < 18 ? 3 : 1]); return; }
        if (/haste/.test(L)) { ell(16, 21.5, 6, 6, '#24507e'); poly([17.5, 15.6, 12, 22.4, 15.4, 22.4, 14, 27.4, 20.4, 20, 16.8, 20, 19, 15.6], '#e8f8ff'); return; }
        if (g) ell(16, 21.5, 5.2, 5.2, ball(g, 16, 21.5, 5.2)); else { ell(16, 21.5, 6, 6, r[1]); poly([16, 16, 17.6, 20, 21.6, 21.5, 17.6, 23, 16, 27, 14.4, 23, 10.4, 21.5, 14.4, 20], r[4]); }
    };
    D.coins = () => {
        const r = R('#f2b92e'), flat = (x, y) => { ell(x, y + 2, 7.4, 3.6, r[0]); ell(x, y + 1, 7.4, 3.6, r[1]); ell(x, y, 7.4, 3.6, r[3]); ell(x, y, 5, 2, r[2]); };
        flat(9.5, 25); flat(9.5, 21); flat(10.5, 17); flat(9.5, 13); flat(10, 9); line(5, 8, 8, 7, r[4]);
        ell(21.6, 21.4, 9.2, 9.2, r[0]); ell(21, 20.8, 9, 9, (x, y) => ((x - 21) + (y - 20.8) < -6 ? r[4] : r[3])); ell(21, 20.8, 6.8, 6.8, r[2]); poly([21, 15, 23, 19, 27, 20.8, 23, 22.6, 21, 26.6, 19, 22.6, 15, 20.8, 19, 19], r[4]); poly([21, 15, 23, 19, 27, 20.8, 23, 22.6, 21, 26.6], r[1]); star(27, 12);
    };
    D.rune = (c, it) => {
        const L = low(it), k = /air/.test(L) ? 'air' : /mind/.test(L) ? 'mind' : /water/.test(L) ? 'water' : /fire/.test(L) ? 'fire' : /earth/.test(L) ? 'earth' : '', C = { air: '#dff4ff', mind: '#ff7ab0', water: '#4ab0ff', fire: '#ff7a2a', earth: '#7fcf5a' }[k] || '#b088ff', s = R({ air: '#7f97a8', mind: '#8a6a86', water: '#5f7896', fire: '#8a6660', earth: '#8a7a60' }[k] || '#7f86a0'), e = R(C);
        poly([10, 2, 22, 2, 28.5, 9, 30, 20, 24, 29.5, 9, 30, 2, 22, 3, 9], (x, y) => { const q = x + y; return q < 16 ? s[4] : q < 26 ? s[3] : q < 42 ? s[1] : s[0]; }); poly([11, 4.5, 21, 4.5, 26, 10, 27, 20, 22.5, 27, 10, 27.5, 4.8, 21, 5.6, 10], s[1]); poly([5.6, 10, 11, 4.5, 21, 4.5, 20, 6, 12, 6.4, 7, 11, 6.4, 20, 4.8, 21], s[0]);
        if (k === 'air') { path([7, 13, 17, 13, 20, 11, 18.4, 8.6, 16, 9.6], 2.2, C); path([8, 17.4, 22, 17.4, 25, 15, 23, 12.6], 2.2, C); path([9, 21.6, 17, 21.6, 19, 23.4, 17, 25.4], 2.2, e[2]); }
        else if (k === 'mind') { poly([5.6, 16, 11, 10.6, 16, 9.4, 21, 10.6, 26.4, 16, 21, 21.4, 16, 22.6, 11, 21.4], '#ffe6f0'); ell(16, 16, 5, 5, e[2]); ell(16, 16, 2.4, 2.4, '#2a1020'); dot(14, 13, '#ffffff'); line(16, 5, 16, 7, e[3]); line(9, 7, 10, 9, e[3]); line(23, 7, 22, 9, e[3]); }
        else if (k === 'water') { poly([16, 4.5, 21, 13, 23.4, 18.6, 21.4, 24, 16, 26.4, 10.6, 24, 8.6, 18.6, 11, 13], ball(C, 16, 18, 7.4, 9)); line(12, 18, 13, 22, '#ffffff'); }
        else if (k === 'fire') { poly([17, 3.5, 18.4, 10, 23, 13, 24, 20, 21, 25.4, 16, 27, 11, 25.4, 8, 20, 9.4, 14, 12, 15.4, 13, 9], (x) => e[x < 14 ? 3 : x < 20 ? 2 : 1]); poly([16, 14, 20, 19.6, 18.6, 24.4, 16, 26, 13.4, 24.4, 12, 20.4], '#ffdf5a'); poly([16, 20, 17.6, 23, 16, 25.4, 14.4, 23], '#fffbe0'); }
        else if (k === 'earth') { poly([4.8, 24.5, 13, 8, 17, 14.6, 20, 11, 27, 24.5], e[2]); poly([13, 8, 17, 14.6, 15, 24.5, 12.4, 24.5], e[1]); poly([20, 11, 27, 24.5, 21, 24.5], e[0]); poly([13, 8, 15.4, 12.2, 13.4, 13.6, 10.6, 12.6], '#f4fbe8'); }
        else { ell(16, 16, 6, 6, ball(C, 16, 16, 6)); }
    };
    D.ore = (c, it) => {
        const L = low(it), coal = /coal/.test(L), base = coal ? '#464654' : mix('#8a8f98', c, 0.12); rock(base); const e = R(coal ? '#6e6e84' : c);
        [[8, 18, 3.6], [15, 21.6, 4.2], [18, 12, 4], [24, 21, 3], [11.6, 10.8, 2.6]].forEach(([x, y, q], i) => { if (coal) { poly([x - q, y, x, y - q, x + q, y - 1, x, y + q * 0.6], i % 2 ? e[2] : e[3]); poly([x, y + q * 0.6, x + q, y - 1, x + q - 1, y + 2], e[0]); return; }
            poly([x - q, y, x - q * 0.4, y - q, x + q * 0.6, y - q, x + q, y, x + q * 0.4, y + q * 0.9, x - q * 0.5, y + q * 0.9], e[0]); poly([x - q + 0.8, y, x - q * 0.4, y - q + 0.8, x + q * 0.6, y - q + 0.8, x + q - 1, y - 0.4, x, y + q * 0.6], e[2]); poly([x - q + 0.8, y, x - q * 0.4, y - q + 0.8, x + q * 0.3, y - q + 0.8, x - 0.6, y], e[4]); });
        if (/mithril|gold/.test(L)) star(25, 7);
    };
    D.bar = (c, it) => {
        const r = R(c), one = (x, y) => { poly([x + 4, y, x + 18, y, x + 21, y + 5, x + 1, y + 5], (X, Y) => (Y < y + 1.2 ? r[4] : X < x + 11 ? r[3] : r[2])); poly([x + 1, y + 5, x + 21, y + 5, x + 22, y + 11, x, y + 11], (X, Y) => (Y > y + 9.6 ? r[0] : X < x + 5 ? r[2] : r[1])); line(x + 6, y + 2, x + 11, y + 2, '#ffffff'); };
        one(8, 5); one(1, 17);
    };
    D.logs = (c, it) => {
        const L = low(it), w = /oak/.test(L) ? '#7a5230' : /willow/.test(L) ? '#7f8a58' : /maple/.test(L) ? '#a8502e' : /yew/.test(L) ? '#6a3440' : /magic/.test(L) ? '#3a6a9a' : '#8f5f34', end = /willow/.test(L) ? '#dfe0a8' : /maple/.test(L) ? '#f0b080' : /yew/.test(L) ? '#e8a070' : /magic/.test(L) ? '#8ff0ff' : '#ecc488', r = R(w), e = R(end);
        const log = (x, y) => { poly([x, y - 5, x + 19, y - 5, x + 19, y + 5, x, y + 5], (X, Y) => (Y < y - 3 ? r[4] : Y < y - 0.4 ? r[3] : Y < y + 2.4 ? r[2] : r[0])); [[6, -2, 5], [11, 1, 6], [4, 2, 3]].forEach((q) => line(x + q[0], y + q[1], x + q[0] + q[2], y + q[1], r[1])); ell(x + 18.5, y, 4, 5, r[0]); ell(x + 18.5, y, 3.2, 4.2, e[3]); ell(x + 18.5, y, 1.7, 2.4, e[1]); ell(x + 18.5, y, 0.8, 1, e[2]); };
        log(6, 7); log(3, 16); log(6, 25); if (/magic/.test(L)) { star(8, 5, '#aef4ff'); star(27, 4, '#aef4ff'); star(14, 20, '#aef4ff'); }
    };
    function bone(a, len, w, c) { const r = R(c), dx = Math.cos(a), dy = Math.sin(a), f = (x, y) => { const v = -(x - 16) * dy + (y - 16) * dx; const s = dx > 0 ? v : -v; return s < -w * 0.18 ? r[4] : s < w * 0.22 ? r[3] : r[1]; }; seg(16 - dx * len, 16 - dy * len, 16 + dx * len, 16 + dy * len, w, f);[-1, 1].forEach((k) => [-1, 1].forEach((q) => { const x = 16 + dx * (len + 1) * k - dy * w * 0.62 * q, y = 16 + dy * (len + 1) * k + dx * w * 0.62 * q; ell(x, y, w * 0.68, w * 0.68, ball(c, x, y, w * 0.72)); })); }
    D.bones = (c, it) => { if (/dragon/.test(low(it))) { bone(Math.PI / 4, 10.4, 5, '#d8b48a'); bone(-Math.PI / 4, 10.4, 5.4, '#f6e6b8'); poly([14, 20, 18, 20, 16, 25], '#e0483a'); } else bone(-Math.PI / 4, 10, 5.4, c || BONE); };
    const VENISON = '#6e3418';
    D.bacon = () => { const strip = (x, y) => { for (let i = 0; i < 25; i++) { const Y = y + Math.sin(i / 25 * Math.PI * 4) * 2.2, X = x + i; [['#a83a24', 0, 2], ['#f4c48a', 2, 2], ['#c4502c', 4, 2], ['#f0b478', 6, 1], ['#8a2c1a', 7, 2]].forEach((q) => box(Math.floor(X), Math.floor(Y) + q[1], 1, q[2], q[0])); } }; strip(5, 4); strip(2, 12); strip(5, 20); };
    D.chop = () => {   // costeleta de cordeiro assada
        const b = R(BONE); seg(4, 28, 15, 17, 3.6, (x, y) => (vOf(x, y) < 0 ? b[4] : b[1])); ell(20, 12.6, 10.4, 10, ball('#e0a860', 20, 12.6, 10.4, 10)); ell(20.4, 12.4, 7.8, 7.4, ball('#9c4a26', 20.4, 12.4, 7.8, 7.4)); [[16, 9, 20, 14], [20, 7, 25, 13], [17, 15, 20, 18]].forEach((l) => { line(l[0], l[1], l[2], l[3], '#4a2010'); line(l[0] + 1, l[1], l[2] + 1, l[3], '#4a2010'); }); ell(3.6, 28, 2.2, 2.2, b[3]);
    };
    D.steak = (raw, tone) => {
        const m = R(tone || '#d24a4a'), f = R(raw ? '#f6e2cc' : '#e0a860'); poly([8, 5, 17, 3, 25, 6, 29.5, 14, 28, 23, 20, 29, 11, 27.5, 7, 21, 2.5, 17, 3, 9], (x, y) => (x + y < 14 ? f[4] : x + y > 44 ? f[1] : f[2]));
        poly([9, 7.4, 17, 5.4, 23.6, 8.2, 27, 14.4, 25.8, 21.6, 19.4, 26.4, 12.6, 25, 9.4, 19.6, 5, 16, 5.2, 10], (x, y) => (x + y < 20 ? m[3] : x + y < 36 ? m[2] : m[1]));
        if (!raw) { [[12, 9, 17, 15], [17, 8, 24, 16], [12, 17, 18, 24], [18, 17, 23, 22]].forEach((l) => { line(l[0], l[1], l[2], l[3], m[0]); line(l[0] + 1, l[1], l[2] + 1, l[3], m[0]); }); if (tone === VENISON) { poly([19, 27, 22, 20, 30, 17, 28, 25], R('#4fae4a')[2]); line(20, 26, 28, 18, R('#4fae4a')[4]); } }
        else path([12, 11, 16, 13, 21, 12], 1.4, f[3]); if (raw) { path([15, 21, 19, 19, 23, 20], 1.4, f[3]); path([20, 15.4, 23, 16], 1.2, f[3]); } ell(10.4, 13.6, 3, 2.8, f[1]); ell(10.4, 13.6, 2, 1.8, f[4]); dots([[10, 13]], m[1]);
    };
    D.ham = () => {   // carne assada no osso
        const m = R('#a85a28'), b = R(BONE); [[3.6, 25], [7, 28.4]].forEach((p) => ell(p[0], p[1], 2.8, 2.8, ball(BONE, p[0], p[1], 2.8))); seg(6, 26, 13, 19, 4, (x, y) => (vOf(x, y) < 0 ? b[3] : b[1]));
        ell(18.6, 13.4, 11.6, 10.8, ball('#b8662e', 18.6, 13.4, 11.6, 10.8)); poly([9, 15, 15, 24, 11, 23.6, 8, 20.4], m[1]); [[13, 8, 18, 13], [18, 6, 24, 12], [14, 14, 19, 19]].forEach((l) => { line(l[0], l[1], l[2], l[3], m[0]); line(l[0] + 1, l[1], l[2] + 1, l[3], m[0]); }); line(12, 11, 13, 9, '#ffe2b0'); star(26, 5);
    };
    D.leg = (raw, tone) => {
        const c = raw ? tone || '#f0b8a0' : '#b8682c', r = R(c), b = R(BONE);[[4, 24.6], [7.6, 28.2]].forEach((p) => ell(p[0], p[1], 2.8, 2.8, ball(BONE, p[0], p[1], 2.8))); seg(6, 26, 13, 19, 4, (x, y) => (vOf(x, y) < 0 ? b[3] : b[1]));
        poly([9.5, 20.4, 9, 12, 13, 5, 20, 2, 27, 4, 30, 11, 28, 18.4, 21, 23, 12, 23], ball(c, 19.4, 12.6, 10.6, 10.6)); if (raw) { dots([[15, 10], [18, 15], [23, 9], [21, 18], [14, 16], [25, 14]], r[1]); } else { [[14, 8, 18, 12], [19, 6, 24, 11], [14, 15, 18, 19]].forEach((l) => { line(l[0], l[1], l[2], l[3], r[0]); line(l[0] + 1, l[1], l[2] + 1, l[3], r[0]); }); line(13, 12, 14, 9, '#ffe2b0'); }
    };
    D.fish = (raw, t) => D.fishx(raw, t || ['#7fa8c0', '#e3eef3', '']);
    D.fishx = (raw, t) => {
        const sh = t[2] || '', burnt = sh === 'burnt', body = raw || burnt ? t[0] : mix(t[0], '#b8702a', 0.62), bel = raw || burnt ? t[1] : mix(t[1], '#f0c070', 0.65), r = R(body), b = R(bel), oy = raw ? 16 : 13;
        if (!raw) { const p = R('#dfe4ea'); ell(16, 24.6, 15, 5.4, R('#8f9bb0')[1]); ell(16, 23.4, 15, 5.4, R('#8f9bb0')[3]); ell(16, 23.2, 13.6, 4.4, p[3]); ell(16, 23.4, 11, 3, p[1]); }
        if (sh === 'eel') { path([3, oy + 6, 7, oy - 4, 12, oy - 5, 15, oy + 3, 19, oy + 7, 23, oy + 1, 24, oy - 6], 6, (x, y) => r[y < oy - 3 ? 3 : y < oy + 4 ? 2 : 1]); path([4, oy + 7, 8, oy - 2, 12, oy - 3, 15, oy + 5, 19, oy + 8.4], 1.6, b[2]); ell(25, oy - 7, 5, 4, ball(body, 25, oy - 7, 5, 4)); dot(26, oy - 8, '#ffffff'); dot(27, oy - 8, '#1a1018'); poly([8, oy - 11, 13, oy - 11, 11, oy - 8.4, 14, oy - 8.4, 8, oy - 3.6, 9.6, oy - 7, 7, oy - 7], raw ? '#ffe94a' : R('#7a4418')[1]); return; }
        const h = { slim: 5.2, round: 9.6, gold: 9, sword: 5.6, lobe: 7.6 }[sh] || 7.2, x0 = sh === 'sword' ? 9 : 2.5, cx = (x0 + 23.5) / 2, rx = (23.5 - x0) / 2, fin = sh === 'dragon' ? '#ffa03a' : sh === 'gold' ? '#ff8a3a' : body, F = R(fin);
        poly([21, oy, 30.5, oy - 8.6, 28.4, oy, 30.5, oy + 8.6], (x, y) => (y < oy ? F[3] : F[1]));   // cauda
        if (sh === 'spike' || sh === 'dragon') [0, 1, 2, 3].forEach((i) => poly([x0 + 5 + i * 3.6, oy - h + 2.4, x0 + 9 + i * 3.6, oy - h - 5, x0 + 9.6 + i * 3.6, oy - h + 2.6], F[3])); else poly([cx - 5, oy - h + 2, cx + 1, oy - h - 4, cx + 7, oy - h + 3], F[sh === 'gold' ? 3 : 1]);
        poly([cx - 1, oy + h - 2, cx + 5, oy + h + 3.4, cx + 6, oy + h - 3], F[1]);
        ell(cx, oy, rx, h, (x, y) => { const k = (y - oy) / h, q = Math.abs(k); return k > 0.35 ? (k > 0.72 ? b[1] : b[2]) : k > -0.05 ? r[2] : q > 0.55 ? r[1] : r[3]; }); line(cx - 6, oy - h * 0.42, cx + 3, oy - h * 0.42, raw ? r[4] : '#ffe2a8');
        line(x0 + 7, oy - h * 0.6, x0 + 8, oy + h * 0.5, r[0]); if (raw) dots([[cx + 3, oy - 1], [cx + 6, oy - 2], [cx + 5, oy + 1], [cx + 8, oy]], r[1]); ell(cx + 1, oy + 1.4, 2.6, 1.8, F[1]);
        ell(x0 + 4.6, oy - 1.4, 2, 2, '#ffffff'); box(x0 + 4 | 0, oy - 2, 2, 2, '#1a1018'); line(x0 + 1, oy + 2, x0 + 4, oy + 2, r[0]);
        if (sh === 'sword') poly([x0 + 2, oy - 1.8, 0.4, oy - 0.2, x0 + 2, oy + 1.4], R('#c3ccd8')[3]);
        if (sh === 'lobe') { ell(cx - 2, oy + h, 3.4, 2, F[1]); ell(cx + 6, oy - h + 1, 3, 2, F[3]); dots([[cx - 3, oy - 3], [cx + 1, oy - 4], [cx + 5, oy + 1], [cx, oy + 1]], '#dff0ff'); }
        if (sh === 'whisk') { line(x0 + 1, oy + 3, x0 - 1, oy + 9, r[3]); line(x0 + 3, oy + 4, x0 + 3, oy + 10, r[3]); line(x0 + 1, oy, x0 - 2, oy - 5, r[3]); }
        if (sh === 'teeth') { poly([x0, oy + 1, x0 + 7, oy + 1, x0 + 6, oy + 5, x0 + 1, oy + 4], '#3a1018'); dots([[x0 + 1, oy + 1], [x0 + 3, oy + 1], [x0 + 5, oy + 1], [x0 + 2, oy + 3], [x0 + 4, oy + 3]], '#ffffff'); }
        if (sh === 'glow') { path([x0 + 6, oy - h + 1, x0 + 4, oy - h - 5, x0 + 1.5, oy - h - 5], 1.3, r[3]); ell(x0 + 1.8, oy - h - 3.6, 2.6, 2.6, raw ? ball('#7ff0ff', x0 + 1.8, oy - h - 3.6, 2.4) : r[1]); }
        if (sh === 'dragon' && raw) poly([x0 + 5, oy - 4, x0 + 2, oy - 10, x0 + 9, oy - 5], '#ffd8a0'); if (sh === 'gold') star(27, 4);
        if (!raw) { [0, 1, 2].forEach((i) => { const X = cx - 1 + i * 4; line(X, oy - h * 0.6, X + 2, oy + h * 0.45, R('#5a2c10')[1]); }); ell(26, 26, 3.4, 2.8, '#ffe24a'); ell(26, 26, 2, 1.6, '#fff8c0'); }   // marcas da grelha e limão no prato
    };
    D.boot = () => { const r = R('#7a6238'); poly([9, 3, 19, 3, 19.6, 15, 27, 18, 29.5, 24, 29.5, 28, 6, 28, 8, 15], (x) => (x < 12 ? r[3] : x < 19 ? r[2] : r[1])); box(6, 26, 24, 3, R('#3f2c1c')[1]); box(8, 3, 12, 4, (x, y) => R('#a08850')[y < 5 ? 3 : 1]); [10, 13, 16].forEach((y) => line(13, y, 18, y, '#e8dcb8')); path([10, 22, 13, 24, 11, 27], 2, '#4f8a3a'); poly([21, 20, 25, 20, 23.4, 23.6], '#1a1018'); };
    D.rod = () => { handle(-20, -9, '#5a3a1c'); dpoly([-9, -1.2, 19, -0.6, 19, 0.7, -9, 1.2], byV('#c08a48')); ell(ux(-7, 3.6), uy(-7, 3.6), 3.8, 3.8, ball('#8a94a0', ux(-7, 3.6), uy(-7, 3.6), 3.8)); dot(ux(-7, 3.6), uy(-7, 3.6), '#2a2430'); line(29, 3, 29, 17, '#f4f4f4'); ell(29, 18.5, 2.4, 2.4, (x, y) => (y < 18.6 ? '#f04a3a' : '#ffffff')); line(29, 21, 29, 25, '#cfd6de'); path([29, 25, 27.6, 27.6, 25.4, 26], 1.4, '#cfd6de'); };
    D.net = () => { handle(-20, 1); const cx = ux(8.6, 0), cy = uy(8.6, 0); ell(cx, cy, 9, 9, '#3d5a66'); for (let i = -8; i <= 8; i += 4) for (let j = -8.6; j <= 8.6; j += 0.5) { if (i * i + j * j < 70) { dot(cx + i, cy + j, '#eef3f0'); dot(cx + j, cy + i, '#c4d4d4'); } } ring(cx, cy, 9.6, 9.6, 2.6, byV('#c08a48', 6)); };
    D.tinderbox = () => { const r = R('#a8703a'); poly([3, 17, 25, 17, 25, 29, 3, 29], (x, y) => (y < 19 ? r[3] : x < 14 ? r[2] : r[1])); poly([3, 12, 25, 12, 25, 17, 3, 17], (x, y) => (y < 13.5 ? r[4] : r[2])); line(3, 17, 24, 17, r[0]); box(11, 15, 6, 6, R(GOLD)[2]); box(13, 17, 2, 2, '#2a1c14'); poly([25, 1.5, 27, 7, 30.6, 11, 29, 16.4, 25, 18, 21, 16.4, 19.6, 11, 23, 8], (x) => R('#ff7a2a')[x < 23 ? 3 : 2]); poly([25, 9, 27.6, 13, 25, 17, 22.4, 13], '#ffe45a'); };
    D.bait = (kind) => {
        if (kind === 'worm') { const r = R('#e08a94'); path([4, 24, 6, 14, 11, 13, 14, 20, 18, 24, 22, 20, 22, 11, 26, 7], 5.4, (x, y) => (Math.floor((x + y) / 3) % 3 ? r[2] : r[3])); ell(26, 7, 3.2, 3.2, ball('#f0a0a8', 26, 7, 3.2)); dot(27, 6, '#1a1018'); return; }
        if (kind === 'shrimp') { const r = R('#f08048'); path([24, 25, 17, 27, 10, 24, 7, 17, 10, 10, 17, 7, 23, 9], 7, (x, y) => { const a = Math.atan2(y - 17, x - 18), d = Math.hypot(x - 18, y - 17); return Math.floor(a * 3.4 + 20) % 2 && d > 6 ? r[3] : r[2]; }); poly([22, 22, 30, 20, 30, 29, 23, 28], r[1]); [[14, 17], [17, 20], [15, 14]].forEach((p) => line(p[0], p[1], p[0] + 4, p[1] + 1, r[3])); dot(23, 8, '#1a1018'); dot(23, 9, '#1a1018'); line(25, 8, 30, 3, r[3]); line(25, 9, 30, 8, r[3]); return; }
        const c = kind === 'shiny' ? '#4ab8f8' : '#f2b92e', r = R(c); poly([20, 14, 27, 7, 26, 14, 27, 21], r[1]); ell(13, 14, 10, 7.4, ball(c, 13, 14, 10, 7.4)); ell(7.6, 12.6, 2, 2, '#ffffff'); dot(7, 12, '#1a1018'); [[13, 14], [16, 12], [16, 16]].forEach((p) => line(p[0], p[1], p[0] + 1, p[1] + 1, r[0])); path([14, 21, 14, 26, 17, 29, 20.4, 27, 20, 24], 1.6, '#d8dfe8'); star(25, 4); if (kind === 'gold') star(4, 24);
    };
    D.egg = () => { poly([16, 2.5, 22, 7, 25.6, 15, 25.4, 22, 21.6, 28, 16, 29.8, 10.4, 28, 6.6, 22, 6.4, 15, 10, 7], ball('#f4e4c0', 16, 17.4, 9.8, 13)); [[19, 12], [13, 22], [21, 21], [16, 17]].forEach((p) => dot(p[0], p[1], '#c8a878')); };
    D.hide = (c, it) => { const r = R(c), L = low(it); poly([5, 3, 11, 6, 16, 4, 21, 6, 27, 3, 30, 9, 25.4, 13, 25, 20, 30, 24, 27, 30, 20, 26.6, 16, 29.8, 12, 26.6, 5, 30, 2, 24, 7, 20, 6.6, 13, 2, 9], (x, y) => (x < 10 ? r[3] : x < 21 ? r[2] : r[1])); poly([11, 9, 16, 7.4, 21, 9, 21, 22, 16, 25, 11, 22], (x) => (x < 16 ? r[3] : r[2])); if (/cow/.test(L)) [[13, 12, 3, 2.4], [20, 17, 3, 3], [12, 21, 2.4, 2], [21, 8, 2, 1.6]].forEach((q) => ell(q[0], q[1], q[2], q[3], '#f2ead8')); else if (/deer/.test(L)) [[12, 11], [18, 10], [14, 16], [20, 16], [12, 21], [18, 22]].forEach((p) => box(p[0], p[1], 2, 2, '#fbf0d8')); else { [[10, 9], [14, 12], [19, 10], [12, 17], [18, 18], [15, 23]].forEach((p) => { line(p[0], p[1], p[0] + 2, p[1] + 3, r[0]); line(p[0] + 1, p[1], p[0] + 3, p[1] + 3, r[4]); }); } };
    D.wool = () => { [[8, 19, 6], [24, 19, 6], [11, 12, 6], [21, 12, 6], [16, 9, 6], [16, 23, 7], [16, 16, 8]].forEach((q) => ell(q[0], q[1], q[2], q[2], ball('#efe8d8', q[0], q[1], q[2]))); };
    D.feather = (c) => { const r = R(c || '#dfe8f0'); dpoly([-12, 0, -8, -5.6, 2, -7.4, 12, -5, 19, 0, 12, 5.4, 2, 7, -8, 5], (x, y) => { const v = vOf(x, y), u = uOf(x, y); return (u + Math.abs(v)) % 5 < 1 ? r[1] : v < 0 ? r[4] : r[2]; }); line(ux(-20, 0), uy(-20, 0), ux(15, 0), uy(15, 0), '#8a7a60'); };
    D.tooth = (c, it) => { const r = R(c || '#f0ead6'); if (/tusk/.test(low(it))) { poly([4, 27, 9, 29.6, 19, 26, 26.4, 17, 28.6, 3, 22, 13, 13, 19, 5, 20.6], (x, y) => (x + y < 31 ? r[4] : x + y < 38 ? r[2] : r[1])); poly([4, 27, 9, 29.6, 11, 28.8, 7.4, 20.2, 5, 20.6], R('#8a4a3a')[2]); return; } poly([6, 5, 12, 3, 16, 5, 20, 3, 26, 5, 27, 13, 23.4, 22, 21.6, 29.8, 18, 20.6, 14, 20.6, 10.4, 29.8, 8.6, 22, 5, 13], (x, y) => (x < 11 ? r[4] : x < 20 ? r[3] : r[1])); line(16, 5, 16, 9, r[1]); path([19, 13, 22, 16], 1.4, '#a89868'); };
    D.paw = () => { const c = '#c79a6a'; poly([10, 30, 10, 20, 7, 14, 9, 8, 23, 8, 25, 14, 22, 20, 22, 30], (x) => R(c)[x < 13 ? 3 : x < 19 ? 2 : 1]); [[10, 7], [16, 5], [22, 7]].forEach((p) => ell(p[0], p[1], 3.4, 4, ball(c, p[0], p[1], 3.6))); ell(16, 14, 4.4, 3.4, '#e8929a'); [[10, 7], [16, 5.6], [22, 7]].forEach((p) => ell(p[0], p[1], 1.6, 1.8, '#e8929a')); box(9, 25, 14, 4, R(GOLD)[2]); line(9, 25, 22, 25, R(GOLD)[4]); };
    D.wing = () => { const r = R('#7a549a'); poly([3, 6, 9, 3, 20, 5, 30, 14, 29, 20, 24.6, 17.6, 23, 24, 18, 19.6, 15, 28, 10.6, 20, 5, 24, 6, 14], (x, y) => (x + y < 22 ? r[3] : r[2])); [[7, 6, 29, 17], [7, 6, 22, 21], [7, 6, 15, 25], [7, 6, 6, 21]].forEach((l) => seg(l[0], l[1], l[2], l[3], 1.5, r[0])); path([4, 13, 7, 5.6, 19, 6, 29, 14], 2.2, R('#4a2f66')[2]); poly([5, 5, 5, 0.6, 9, 3.6], '#efe4c8'); };
    D.web = () => { const w = '#f4f7fb', d = '#b4c2d4', T = []; for (let i = 0; i < 8; i++) T.push(i / 8 * Math.PI * 2 + 0.2); T.forEach((a) => seg(16, 16, 16 + Math.cos(a) * 14.4, 16 + Math.sin(a) * 14.4, 1.3, w)); [5.4, 9.6, 13.6].forEach((q) => T.forEach((a, i) => { const b = T[(i + 1) % 8]; seg(16 + Math.cos(a) * q, 16 + Math.sin(a) * q, 16 + Math.cos(b) * q, 16 + Math.sin(b) * q, 1.2, q > 9 && i > 1 && i < 5 ? d : w); })); };
    D.slime = (k) => { const c = k || '#4fd068', r = R(c); poly([2.6, 27, 3, 19, 7.4, 11, 15, 5.4, 22, 7.6, 27, 14, 29.6, 21, 29.4, 27, 24, 29, 8, 29], (x, y) => { const k = Math.hypot((x - 11) / 15, (y - 11) / 15); return k < 0.5 ? r[3] : k < 1 ? r[2] : k < 1.3 ? r[1] : r[0]; }); ell(10, 13, 2.8, 2.2, r[4]); dot(10, 12, '#ffffff'); dot(14, 10, r[4]); [[20, 21, 2], [13, 24, 1.6], [24, 16, 1.4]].forEach((q) => ell(q[0], q[1], q[2], q[2], r[4])); };
    D.ecto = () => { const r = R('#9fe0f0'); poly([16, 2.4, 23, 5, 27, 12, 27, 28.6, 23.4, 25.6, 20, 29.6, 16, 25.6, 12, 29.6, 8.6, 25.6, 5, 28.6, 5, 12, 9, 5], (x, y) => (x < 10 ? r[4] : x < 20 ? r[3] : r[2])); ell(12, 13, 2.2, 3, '#1c3048'); ell(20, 13, 2.2, 3, '#1c3048'); ell(16, 19.4, 2, 2.4, '#1c3048'); dots([[12, 11], [20, 11]], '#ffffff'); };
    D.gem = (c, it) => {
        const L = low(it); if (/core/.test(L)) { const big = /colossus/.test(L); rock(big ? '#7a6a62' : '#8b929c'); const e = R(c); ell(16, 17, 7.6, 7.2, '#22181e'); ell(16, 17, 6, 5.6, ball(c, 16, 17, 6, 5.6)); [[16, 10, 14, 6], [22, 19, 27, 22], [10, 20, 6, 24], [21, 12, 25, 10]].forEach((l) => { line(l[0], l[1], l[2], l[3], e[3]); }); if (big) { star(27, 5, '#ffd8a0'); star(5, 8, '#ffd8a0'); } return; }
        gemCut(16, 14.6, 13, 24.6, c); star(25, 6); if (/soul/.test(L)) { ell(13, 16, 1.4, 2, '#2a1048'); ell(19, 16, 1.4, 2, '#2a1048'); }
    };
    D.shard = (a) => { const c = typeof a === 'string' ? a : '#a05af0', cr = (x, y, w, h, k) => { const r = R(k); poly([x, y - h, x + w, y - h * 0.4, x + w * 0.8, y + h * 0.7, x, y + h, x - w * 0.8, y + h * 0.7, x - w, y - h * 0.4], r[1]); poly([x, y - h, x - w, y - h * 0.4, x - w * 0.8, y + h * 0.7, x, y + h], r[3]); poly([x, y - h, x - w * 0.5, y - h * 0.3, x - w * 0.3, y + h * 0.6, x + w * 0.2, y + h * 0.6, x + w * 0.2, y - h * 0.3], r[4]); }; cr(8, 20, 4.4, 9, typeof a === 'string' ? mix(a, '#101030', 0.2) : '#5f7af0'); cr(24.4, 21, 4.2, 8, typeof a === 'string' ? mix(a, '#ffffff', 0.12) : '#d05ae0'); cr(16, 15, 6, 13, c); star(26, 6, '#e8c8ff'); star(5, 6, '#e8c8ff'); };
    D.ember = () => { const r = R('#ff6a1e'); poly([17, 1.5, 19, 8, 25, 12, 28, 19, 25, 27, 17, 30, 8, 28, 4, 21, 6, 14, 10, 15, 11, 8], (x) => r[x < 12 ? 3 : x < 21 ? 2 : 1]); poly([16, 11, 21, 17, 22.4, 23, 16, 28, 9.6, 23, 11, 18], '#ffc83a'); poly([16, 18, 19, 23, 16, 27, 13, 23], '#fffbe0'); };
    D.bolt = (c) => { const r = R(c || '#6ab8ff'); poly([19, 1.5, 5, 18, 13.4, 18, 9, 30.5, 26.6, 12.6, 18, 12.6, 25, 1.5], (x, y) => (x + y * 0.5 < 18 ? r[4] : x + y * 0.5 < 25 ? r[3] : r[1])); star(27, 23, '#dff2ff'); star(5, 8, '#dff2ff'); };
    D.hammer = (c) => { const r = R(c); handle(-19, 6); dpoly([3, -11, 15, -11, 15, 11, 3, 11], (x, y) => { const v = vOf(x, y), u = uOf(x, y); return Math.abs(v) > 8.4 ? R(GOLD)[v < 0 ? 3 : 1] : u > 12.6 ? r[4] : v < 1 ? r[3] : r[1]; }); };
    D.badge = () => { const r = R('#d8a23a'); ell(16, 16, 13.4, 13.4, (x, y) => (x + y < 30 ? r[4] : r[0])); ell(16, 16, 11.4, 11.4, (x, y) => (x + y < 32 ? r[2] : r[1])); seg(9, 9, 23, 23, 2.6, '#f4f0e0'); seg(23, 9, 9, 23, 2.6, '#f4f0e0'); seg(8, 19, 13, 24, 2, r[0]); seg(24, 19, 19, 24, 2, r[0]); };
    D.mushroom = () => { const c = '#4ad8c0', r = R(c); poly([12, 16, 20, 16, 21.4, 29, 10.6, 29], (x) => R('#e8e4d0')[x < 15 ? 4 : x < 18 ? 2 : 1]); poly([2, 18, 4, 10, 10, 4, 18, 3, 26, 8, 30, 18, 23, 20, 9, 20], ball(c, 16, 12, 14, 10)); [[10, 10, 2.2], [18, 7, 1.8], [23, 13, 2.4], [15, 15, 1.6]].forEach((q) => ell(q[0], q[1], q[2], q[2], '#f0fff8')); line(5, 19, 26, 19, r[0]); star(5, 26, '#b8fff0'); star(27, 25, '#b8fff0'); };
    D.sun = () => { const r = R('#ffb52a'); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); poly([16 + x * 14.6, 16 + y * 14.6, 16 + x * 7 - y * 4, 16 + y * 7 + x * 4, 16 + x * 7 + y * 4, 16 + y * 7 - x * 4], r[i % 2 ? 2 : 3]); } ell(16, 16, 7.6, 7.6, ball('#ffd24a', 16, 16, 7.6)); };
    D.paint = (c, it) => { const C = /eclipse/.test(low(it)) ? ['#5a3f9a', '#ff9a3a', '#2a2450'] : ['#4ae0b0', '#ff7ac0', '#7ab8ff'], w = R('#c89058'); poly([14, 6, 24, 7, 30, 14, 28, 23, 20, 28.6, 9, 27, 2.6, 20, 4, 12], (x, y) => (x + y < 20 ? w[4] : x + y < 40 ? w[3] : w[1])); ell(21.6, 22.4, 2.6, 2.4, '#2a1c14'); [[9, 14, C[0]], [15.6, 11, C[1]], [22.6, 13, C[2]], [10, 21.4, '#ffe05a']].forEach((q) => ell(q[0], q[1], 3, 2.6, ball(q[2], q[0], q[1], 3, 2.6))); seg(18, 18, 28, 4, 2, '#e8e0d0'); seg(16, 21, 18.6, 17.4, 3.2, C[0]); };
    D.tome = (c) => { const r = R(c || '#8a2f52'), g = R(GOLD); poly([5, 3, 24, 3, 24, 27, 5, 27], (x, y) => (x + y < 16 ? r[4] : x < 17 ? r[2] : r[1])); box(5, 27, 22, 3, '#f0e6cc'); box(24, 5, 3, 25, '#d8caa4'); [28].forEach((y) => line(7, y, 25, y, '#b8a67c')); box(5, 3, 3, 24, r[0]);[[8, 3], [21, 3], [8, 24], [21, 24]].forEach((p) => box(p[0], p[1], 3, 3, g[3])); ell(15.6, 15, 5.6, 5.6, g[2]); ell(15.6, 15, 4.2, 4.2, '#2a1020'); ell(15.6, 15, 3.8, 2, '#ff5a4a'); box(15, 13, 1, 4, '#ffe08a'); };
    D.scale = (c) => { const r = R(c || '#d8432e'); poly([16, 1.6, 24, 7, 28.4, 16, 25, 25, 16, 30.4, 7, 25, 3.6, 16, 8, 7], (x, y) => (x < 16 ? (x + y < 21 ? r[4] : r[3]) : x + y < 38 ? r[2] : r[1])); poly([16, 6, 21, 10, 24, 16.6, 21.4, 23, 16, 26.6, 10.6, 23, 8, 16.6, 11, 10], (x) => (x < 16 ? r[2] : r[1])); line(16, 6, 16, 26, r[4]); [11, 16, 21].forEach((y) => { line(16, y, 11, y + 3, r[0]); line(16, y, 21, y + 3, r[0]); }); };
    function flask(liq, lvl) {
        const gl = R('#a8d0e0'); box(12, 2, 8, 4, (x, y) => R('#a8703a')[y < 3 ? 4 : x < 16 ? 3 : 1]); box(11, 6, 10, 2, gl[4]); box(12, 8, 8, 5, (x) => (x < 14 ? gl[4] : gl[1]));
        ell(16, 20.4, 10.4, 9.6, (x, y) => (x + y < 28 ? gl[4] : x + y > 44 ? gl[0] : gl[2])); ell(16, 20.4, 9, 8.2, liq ? mix(liq, '#101828', 0.55) : '#cfe6ee'); if (!liq) { line(9, 18, 11, 14, '#ffffff'); line(10, 18, 12, 14, '#ffffff'); ell(20, 24, 2.4, 1.6, '#eaf8ff'); return; }
        const r = R(liq); for (let y = lvl; y < 29; y++) for (let x = 6; x < 26; x++) { const X = x + 0.5, Y = y + 0.5; if (((X - 16) / 9) ** 2 + ((Y - 20.4) / 8.2) ** 2 <= 1) B.set(x, y, y === lvl ? r[4] : X < 12 ? r[3] : X < 20 ? r[2] : r[1]); }
        line(9, 17, 9, 21, '#ffffff'); line(10, 15, 10, 17, '#ffffff');
    }
    D.potion = (c, it) => {
        const L = low(it), k = /essência/.test(L) ? 'soul' : /mana/.test(L) ? 'mana' : /strength/.test(L) ? 'str' : /guard/.test(L) ? 'def' : 'hp', C = { mana: '#3f86ff', str: '#f5862a', def: '#3cc06a', soul: '#8a4ae0', hp: '#e63a48' }[k], big = /greater/.test(L); flask(C, big ? 13 : 16); const w = '#fff6e8';
        if (k === 'soul') { star(14, 22, '#e8d0ff'); star(20, 19, '#e8d0ff'); } else if (k === 'hp') { box(14, 17, 4, 9, w); box(11, 20, 10, 3, w); } else if (k === 'mana') poly([16, 15.6, 20, 21.6, 18.6, 25.6, 13.4, 25.6, 12, 21.6], w); else if (k === 'str') poly([18, 15, 11.6, 21.6, 15.4, 21.6, 13.6, 27, 20.6, 20, 16.8, 20], w); else poly([11.6, 17, 20.4, 17, 20.4, 21.6, 16, 26.6, 11.6, 21.6], w);
        if (big) { box(11, 6, 10, 2, R(GOLD)[3]); box(12, 11, 8, 1, R(GOLD)[2]); star(26, 8); star(5, 10); }
    };
    D.vial = () => flask(null);
    D.dust = () => { const r = R('#a070e8'); poly([2, 28, 7, 20, 12, 16, 16, 12, 20.6, 17, 26, 21, 30, 28], (x, y) => ((x * 7 + y * 13 | 0) % 5 === 0 ? r[4] : x < 14 ? r[3] : x < 21 ? r[2] : r[1])); star(10, 8, '#e0c0ff'); star(22, 7, '#e0c0ff'); star(27, 14, '#e0c0ff'); dots([[16, 5], [5, 14], [15, 9]], '#e0c0ff'); };
    const CROP = { wheat: '#f0c040', carrot: '#ff8a2a', potato: '#c08a50', herb: '#3cc06a', mana: '#a070ff' };
    D.seed = (o) => { const L = (o && o.n) || '', k = Object.keys(CROP).find((q) => L.includes(q)) || 'herb', c = CROP[k], r = R('#cda86a'); poly([8, 9, 24, 9, 28, 20, 26.4, 28, 21, 30, 11, 30, 5.6, 28, 4, 20], (x, y) => (x < 9 ? r[4] : x < 20 ? r[3] : r[1])); poly([7, 2.6, 25, 2.6, 22, 9, 10, 9], (x) => (x < 15 ? r[3] : r[2])); box(8, 8, 16, 3, '#b0463a'); line(8, 8, 23, 8, '#e87a68'); ell(16, 20, 6.8, 6.8, '#fbf3da');
        if (k === 'wheat') D._wheat(16, 20); else if (k === 'carrot') { poly([13, 17, 19, 17, 16, 26], R(c)[2]); line(14, 18, 15, 22, R(c)[3]); dots([[14, 15], [16, 14], [18, 15], [16, 16]], '#3f9a3a'); } else if (k === 'potato') ell(16, 20, 4.4, 3.4, ball(c, 16, 20, 4.4, 3.4)); else { poly([16, 25, 11, 20, 13, 15.6, 16, 19, 19, 15.6, 21, 20], (x) => R(c)[x < 16 ? 3 : 1]); } };
    D._wheat = (x, y) => { const r = R('#e0a828'); line(x, y - 2, x, y + 6, r[1]); [-4, -1, 2].forEach((d) => { dots([[x - 2, y + d], [x + 2, y + d], [x - 1, y + d + 1], [x + 1, y + d + 1]], r[2]); }); dots([[x, y - 5], [x, y - 4]], r[2]); };
    D.wheat = () => { const r = R('#eeb636'); [[8, 4, 14, 30], [24, 4, 18, 30], [16, 2, 16, 30]].forEach(([x, y, a, b]) => { seg(a, b, x, y + 6, 1.6, '#b8862a'); const dx = (x - a) / (b - y), n = 4; for (let i = 0; i < n; i++) { const Y = y + 1 + i * 3.4, X = x - dx * (i * 3.4); ell(X - 2, Y + 1, 2, 2.2, r[3]); ell(X + 2, Y + 1, 2, 2.2, r[1]); ell(X, Y, 1.4, 2, r[4]); } }); box(12, 21, 8, 3, '#b0463a'); };
    D.bread = () => { const c = '#cf8838', r = R(c); poly([2.6, 23, 3.4, 14, 9, 9, 23, 9, 28.6, 14, 29.4, 23, 26, 27, 6, 27], (x, y) => (y < 12 ? r[4] : y < 17 ? r[3] : y < 23 ? r[2] : r[1])); [9, 15, 21].forEach((x) => { poly([x, 11, x + 3, 11, x + 5, 18, x + 2.4, 18], '#fbe2a8'); line(x + 4, 12, x + 5, 17, r[0]); }); };
    D.carrot = () => { const r = R('#f58222'); poly([18, 9, 23, 14, 20, 20, 12, 26, 2.6, 30, 6, 20, 12, 12], (x, y) => { const v = vOf(x, y); return v < -1.6 ? r[4] : v < 1 ? r[3] : v < 3.4 ? r[2] : r[1]; }); [[15, 13, 17, 15], [11, 17, 14, 20], [8, 22, 10, 24]].forEach((l) => line(l[0], l[1], l[2], l[3], r[0])); const g = R('#45a83c'); poly([19, 12, 16, 2, 20.6, 4, 21, 10], g[3]); poly([20, 12, 23, 1.6, 26, 5, 22, 11.4], g[2]); poly([20, 13, 30.4, 7, 30, 11, 23, 14], g[1]); };
    D.potato = (baked) => { const c = baked ? '#b8783a' : '#c89a5a', r = R(c); poly([4, 14, 10, 7, 20, 6, 28, 11, 29.4, 19, 25, 26, 14, 27.6, 5, 23], ball(c, 16.4, 17, 12.6, 10.6)); if (!baked) { [[11, 13], [20, 11], [15, 20], [23, 18], [9, 19]].forEach((p) => { box(p[0], p[1], 2, 1, r[0]); dot(p[0], p[1] + 1, r[4]); }); return; } poly([8, 13, 16, 10, 25, 13, 22, 19, 11, 19], '#fff2b8'); box(14, 9, 6, 5, '#ffd84a'); line(14, 9, 19, 9, '#fff6b0'); path([11, 6, 10, 4, 12, 2], 1.2, '#e8eef4'); path([20, 5, 19, 3, 21, 1], 1.2, '#e8eef4'); };
    D.herb = (c, it) => {
        const mana = /blossom/.test(low(it)), g = R('#3fae4a'), leaf = (x, y, a, l, k) => { const dx = Math.cos(a), dy = Math.sin(a); poly([x, y, x + dx * l * 0.5 - dy * l * 0.28, y + dy * l * 0.5 + dx * l * 0.28, x + dx * l, y + dy * l, x + dx * l * 0.5 + dy * l * 0.28, y + dy * l * 0.5 - dx * l * 0.28], g[k]); line(x, y, x + dx * l * 0.7, y + dy * l * 0.7, g[k > 1 ? k - 2 : 0]); };
        seg(16, 30, 16, 12, 2, g[1]); leaf(16, 27, -2.6, 13, 3); leaf(16, 27, -0.5, 13, 2);
        if (!mana) { leaf(16, 19, -2.55, 13, 4); leaf(16, 19, -0.6, 13, 3); leaf(16, 14, -Math.PI / 2, 12, 3); return; }
        const p = '#8a6aff'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 - Math.PI / 2, x = 16 + Math.cos(a) * 6.2, y = 10.6 + Math.sin(a) * 5.8; ell(x, y, 3.8, 3.6, ball(i % 2 ? p : '#a88aff', x, y, 3.8)); } ell(16, 10.6, 3, 2.8, ball('#ffe04a', 16, 10.6, 3)); star(27, 20, '#c8b8ff');
    };

    /* pets e selas: medalhão chapado na cor da raridade com o retrato em pixel por cima (a grade do retrato casa com a do ícone) */
    function petIcon(it) {
        const PA = root.PetArt, P = root.Pets; if (!PA || !PA.portrait || !P) return null;
        const mount = !!it.mountId, id = it.mountId || it.petId, d = (mount ? P.MOUNTS : P.PETS)[id]; if (!d) return null;
        const c = ['#8d97a4', '#3f9a58', '#3a78c8', '#8a50c8', '#e09a2a', '#c83a5a'][d[1]] || '#8d97a4', r = R(c);
        B = new PX.Buf(N, N); ell(16, 16, 15, 15, (x, y) => (x + y < 32 ? r[4] : r[1])); ell(16, 16, 13.4, 13.4, r[0]); ell(16, 16, 12.6, 12.6, (x, y) => (y > 23 ? r[1] : r[2])); B.outline();
        const out = B.canvas(); B = null; const g = out.getContext('2d'); g.imageSmoothingEnabled = false; const q = id === 'dragao' || id === 'fenix' ? 24 : mount ? 28 : 30; g.drawImage(PA.portrait(id, mount ? 'mount' : 'pet', q * 2), (N - q) / 2, id === 'dragao' ? 7 : (N - q) / 2, q, q);
        if (mount) { B = new PX.Buf(N, N); poly([21, 24, 24, 25.4, 28, 25.4, 30, 23, 30.4, 27, 28, 29.6, 23, 29.6, 21, 27], (x, y) => R('#a8602c')[y < 27 ? 3 : 1]); box(25, 28, 2, 2, R(GOLD)[3]); B.outline(); g.drawImage(B.canvas(), 0, 0); B = null; }
        return out;
    }
    /* carinha de baú vivo no canto dos itens Mímicos (cores da aparência atual) */
    const SEAL = ['..ooooooo..', '.obbbbbbbo.', 'obeebbbeebo', 'obekbbbekbo', 'obbbbbbbbbo', 'ogggggggggo', 'owkwkwkwkwo', '.okkkkkkko.', '..ooooooo..'];
    PX.mimicSeal = function (body, eye, gold) { const b = new PX.Buf(N, N); b.map(SEAL, 20, 22, { o: OUTC, b: body, e: eye, g: gold, k: '#1a1018', w: '#ffffff' }); return b.canvas(); };

    /* itens que icons.js manda para o saco genérico, mas têm desenho próprio aqui */
    /* ---------- relíquias do tesouro real (royalitems.js): um desenho próprio para cada ---------- */
    const REL = {};
    REL.presa_kharzul = () => {   // espada: presa curva de dragão com guarda de asas
        const r = R('#efe2bc'), out = [], inn = []; for (let i = 0; i <= 12; i++) { const k = i / 12, u = -6 + k * 26, bow = Math.sin(k * 2.2) * 4.2 - k * k * 6; out.push(u, bow - 3.9 * (1 - k * 0.94)); inn.unshift(u, bow + 3.7 * (1 - k * 0.94)); }
        const mid = (u) => { const k = (u + 6) / 26; return Math.sin(k * 2.2) * 4.2 - k * k * 6; };
        dpoly(out.concat(inn), (x, y) => { const v = vOf(x, y) - mid(uOf(x, y)); return v < -2 ? r[4] : v < -0.2 ? r[3] : v < 1.6 ? r[2] : r[1]; }); [-2, 3, 8].forEach((u) => dpoly([u, mid(u) + 0.4, u + 1, mid(u) + 0.4, u + 2.4, mid(u) + 3, u + 1.2, mid(u) + 3], '#8a5a4a'));
        const k = R('#5a2438'); dpoly([-6, 0, -4, -6, -2, -11, -8, -9, -10, -4, -9, 0], byV('#7a2c48', -6)); dpoly([-6, 0, -4, 6, -2, 11, -8, 9, -10, 4, -9, 0], byV('#7a2c48', 6)); handle(-17, -8.6, '#3a2030'); [-10.6, -13.4].forEach((u) => dpoly([u, -1.5, u + 1, -1.5, u + 1, 1.5, u, 1.5], R(GOLD)[2]));
        ell(ux(-7, 0), uy(-7, 0), 2.5, 2.5, ball('#ff4a2a', ux(-7, 0), uy(-7, 0), 2.5)); ell(ux(-18, 0), uy(-18, 0), 2.4, 2.4, ball(GOLD, ux(-18, 0), uy(-18, 0), 2.4)); dot(3, 27, k[3]);
    };
    REL.asa_kharzul = () => {   // manto: gola de garras e duas asas dobradas
        const r = R('#7a2c48'), m = R('#4a1a30'); poly([11, 6, 21, 6, 24, 30, 8, 30], (x) => m[x < 13 ? 3 : x < 19 ? 2 : 1]); poly([14, 8, 18, 8, 18.6, 30, 13.4, 30], (x) => R('#2a1220')[x < 16 ? 3 : 2]);
        poly([11, 5, 3, 7, 0.6, 15, 2, 29, 5.6, 25, 8, 30, 10.4, 24, 12, 13], (x, y) => (x + y < 16 ? r[4] : x < 7 ? r[3] : r[2])); poly([21, 5, 29, 7, 31.4, 15, 30, 29, 26.4, 25, 24, 30, 21.6, 24, 20, 13], (x) => (x > 27 ? r[0] : r[1]));
        [[10, 6, 2.4, 27], [10, 6, 5.6, 25], [10, 6, 8.2, 28]].forEach((l) => seg(l[0], l[1], l[2], l[3], 1.2, m[1])); [[22, 6, 29.6, 27], [22, 6, 26.4, 25], [22, 6, 23.8, 28]].forEach((l) => seg(l[0], l[1], l[2], l[3], 1.2, m[0]));
        poly([3, 8, 1, 2, 7, 6], '#efe2bc'); poly([29, 8, 31, 2, 25, 6], '#c8b890'); poly([9, 5, 16, 10, 23, 5, 20, 2.6, 12, 2.6], (x) => R('#3a2030')[x < 16 ? 3 : 1]); ell(16, 9.6, 2.7, 2.7, ball('#ff6a2a', 16, 9.6, 2.7)); box(12, 20, 8, 2, R(GOLD)[3]);
    };
    REL.coroa_aldric = () => {   // coroa partida ao meio, com luz roxa na rachadura
        const r = R('#d8a634'), half = (dx, dy, p, a, b) => poly(p.map((v, i) => v + (i % 2 ? dy : dx)), (x) => r[x < 9 ? a : x < 20 ? 2 : b]);
        half(-0.6, 1, [4, 27, 2, 9, 8, 16, 14.6, 5, 16, 12, 13.4, 17, 16.4, 21, 14, 27], 4, 1); half(1, -0.6, [17, 27, 19, 21, 16.4, 17, 18.6, 12, 17.4, 4, 23, 15, 30, 8, 28, 27], 3, 1);
        path([16, 6, 17.4, 12, 15.2, 17, 17.8, 21.4, 15.6, 27], 1.7, '#c08aff'); dots([[16, 9], [16, 15], [17, 20], [16, 25]], '#f4e8ff'); box(4, 23, 9, 3, (x, y) => r[y < 24.5 ? 4 : 1]); box(20, 21, 8, 3, (x, y) => r[y < 22.5 ? 3 : 1]);
        ell(8, 21, 2, 2, ball('#e0384a', 8, 21, 2)); ell(24.4, 18.6, 2, 2, ball('#3aa8e0', 24.4, 18.6, 2)); [[2, 9.6], [30, 7], [14, 5]].forEach((p) => ell(p[0], p[1], 1.6, 1.6, r[4])); dots([[12, 30], [19, 30], [21, 29]], r[3]);
    };
    REL.machado_hrimgar = () => {   // machado duplo de gelo
        const c = '#8fd4f0', r = R(c); handle(-20, 17, '#5a4636'); [-16, -10, -4].forEach((u) => dpoly([u, -1.6, u + 1.6, -1.6, u + 1.6, 1.6, u, 1.6], '#cfe8f4'));
        const bl = (s) => { dpoly([3, s, -4, s * 8, -2.4, s * 12.6, 3, s * 10.6, 7, s * 15, 11, s * 10.6, 16.6, s * 12, 17, s * 7, 12, s], (x, y) => { const v = Math.abs(vOf(x, y)); return v > 10.4 ? r[4] : v > 7.4 ? r[s < 0 ? 4 : 2] : v > 4 ? r[s < 0 ? 3 : 1] : r[s < 0 ? 2 : 0]; }); dpoly([5, s * 3, 9, s * 3, 7.4, s * 9], s < 0 ? '#ffffff' : r[3]); };
        bl(-1); bl(1); dpoly([2.6, -2.2, 13, -2.2, 13, 2.2, 2.6, 2.2], byV('#5a7a90')); dpoly([13, -1.6, 21, 0, 13, 1.6], r[4]); ell(ux(8, 0), uy(8, 0), 1.9, 1.9, ball('#eaffff', ux(8, 0), uy(8, 0), 1.9)); star(27, 22, r[4]); star(5, 7, r[4]);
    };
    REL.cetro_sahrkal = () => {   // cetro com sol alado e faixas azuis
        handle(-20, 7, GOLD); [-17, -12.4, -7.8, -3.2].forEach((u) => dpoly([u, -1.6, u + 2.2, -1.6, u + 2.2, 1.6, u, 1.6], (x, y) => R('#2a62b8')[vOf(x, y) < 0 ? 3 : 1])); const cx = ux(11.6, 0), cy = uy(11.6, 0), g = R(GOLD);
        dpoly([4, -1, 6, -6, 5, -14, 10, -12.6, 12, -7, 9, -3], byV('#2a8ab8', -8)); dpoly([4, 1, 6, 6, 5, 14, 10, 12.6, 12, 7, 9, 3], byV('#2a8ab8', 8)); dpoly([5.4, -13, 7, -12.8, 9, -5, 7.4, -4.6], g[4]); dpoly([5.4, 13, 7, 12.8, 9, 5, 7.4, 4.6], g[2]);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; seg(cx, cy, cx + Math.cos(a) * 7.4, cy + Math.sin(a) * 7.4, 1.6, g[3]); } ell(cx, cy, 5.4, 5.4, ball('#ffb52a', cx, cy, 5.4)); ell(cx - 0.4, cy - 0.4, 2.4, 2.4, '#fff3b8'); ell(ux(-20.6, 0), uy(-20.6, 0), 2, 2, g[4]);
    };
    REL.arco_silvaluz = () => {   // arco de madeira viva: folhas, flores e corda de luar
        const r = R('#6fae5a'), w = R('#b08a5a'), out = [], inn = []; for (let i = -12; i <= 12; i++) { const k = i / 12, u = k * 20, b = -11 + 13 * k * k + (Math.abs(k) > 0.7 ? -(Math.abs(k) - 0.7) * 22 : 0), t = 2.2 - Math.abs(k); out.push(u, b - t); inn.unshift(u, b + t); }
        line(ux(-19, -4), uy(-19, -4), ux(19, -4), uy(19, -4), '#d8f4ff'); dpoly(out.concat(inn), (x, y) => { const k = uOf(x, y) / 20, m = vOf(x, y) - (-11 + 13 * k * k); return m < -0.7 ? w[4] : m < 0.6 ? w[3] : w[1]; }); dpoly([-3, -13.4, 3, -13.4, 3, -8.4, -3, -8.4], byV('#4a8a4a', -11));
        [[-13, -9, 1], [-8, -13, 0], [8, -13, 1], [13, -9, 0], [-17, -3.4, 0], [17, -3.4, 1]].forEach((q) => { const x = ux(q[0], q[1]), y = uy(q[0], q[1]); ell(x, y, 2.3, 1.5, r[q[2] ? 4 : 3]); dot(x, y, r[1]); }); [[-10, -10.4], [10.6, -10.4]].forEach((q) => { const x = Math.round(ux(q[0], q[1])), y = Math.round(uy(q[0], q[1])); dots([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]], '#ffd0ec'); dot(x, y, '#ffe27a'); }); star(24, 24, '#d8f4ff');
    };
    REL.escudo_baldur = () => {   // escudo vermelho com leão dourado e marcas de golpe
        const e = R('#c0c8d2'), i = R('#b02a3c'), g = R(GOLD); poly(heater(0), (x, y) => (x + y < 22 ? e[4] : x < 16 ? e[3] : y > 22 ? e[0] : e[1])); poly(heater(2.4), (x, y) => (x < 16 ? (y < 12 ? i[3] : i[2]) : i[1]));
        ell(16, 15, 7.4, 7.8, (x) => g[x < 13 ? 3 : x < 19 ? 2 : 1]); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; ell(16 + Math.cos(a) * 7, 15 + Math.sin(a) * 7.4, 1.9, 1.9, g[k > 4 && k < 9 ? 4 : 1]); } ell(16, 15.6, 5, 5.4, g[4]); dots([[14, 14], [18, 14]], '#3a1a10'); box(14, 13, 1, 1, '#3a1a10'); poly([14.4, 16, 17.8, 16, 16, 18.4], '#5a2a18'); line(14, 19, 18, 19, '#8a4a20'); [[8, 10], [24, 10]].forEach((p) => ell(p[0], p[1], 1.2, 1.2, g[3]));
        [[6, 20, 10, 25], [23, 6, 26, 11], [20, 24, 24, 20]].forEach((l) => { line(l[0], l[1], l[2], l[3], i[0]); line(l[0] + 1, l[1], l[2] + 1, l[3], e[3]); });
    };
    function relBook(c, page, seal) {   // livro grosso visto em três quartos, com cantoneiras e fecho
        const r = R(c), g = R(GOLD); poly([4, 5, 22, 2, 28, 5, 28, 26, 10, 30, 4, 27], r[1]); poly([10, 28.6, 27, 24.8, 27, 27.4, 10, 30.6], page); poly([4, 5, 22, 2, 22.6, 23.6, 5, 27], (x, y) => (x + y < 15 ? r[4] : x < 7 ? r[0] : x + y < 34 ? r[2] : r[1])); poly([22, 2, 27.6, 5, 27.6, 25.6, 22.6, 23.6], (x) => (x < 24 ? r[0] : ((x | 0) % 2 ? page : mix(page, '#5a3a20', 0.35))));
        [[7.4, 4.6], [19, 2.8], [7.6, 23], [19.2, 21]].forEach((p) => box(p[0], p[1], 3, 3, g[3])); seal(r, g);
    }
    REL.grimorio_zarthul = () => relBook('#7a34b0', '#efe0c0', (r, g) => {   // boca com dentes e olho
        ell(14.4, 10.4, 4.6, 3.6, '#f6f0da'); ell(14.8, 10.4, 2, 2.6, '#e0384a'); box(14, 9, 1, 3, '#1a0a1c'); poly([8.4, 16, 20.4, 14, 19.6, 20, 14, 22.4, 9, 21], '#2a0a24'); [[9, 16], [12, 15.6], [15, 15], [18, 14.6]].forEach((p) => poly([p[0], p[1], p[0] + 2.6, p[1] - 0.4, p[0] + 1.4, p[1] + 3], '#fffbe8')); [[10.4, 21.4], [13.6, 22.2], [16.8, 21]].forEach((p) => poly([p[0], p[1], p[0] + 2.4, p[1] - 0.4, p[0] + 1.2, p[1] - 2.8], '#e6dcc0')); });
    REL.tomo_eclipse = () => relBook('#3a2a44', '#6a4a5a', () => { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; seg(14, 13.4, 14 + Math.cos(a) * 7.6, 13.4 + Math.sin(a) * 7.6, 1.3, i % 2 ? '#ff7a2a' : '#ffc04a'); } ell(14, 13.4, 5.4, 5.4, '#ff9a3a'); ell(14, 13.4, 4.4, 4.4, '#120812'); dots([[12, 11], [11, 12]], '#ffe0a0'); });
    REL.codice_estrelas = () => relBook('#2a5ab8', '#eaf2ff', (r) => { ell(14, 13, 6.8, 7.2, '#142a66'); path([9.6, 16, 12, 10.6, 15.6, 13.6, 18.4, 9], 0.9, '#8ab8ff'); [[9.6, 16], [12, 10.6], [15.6, 13.6], [18.4, 9]].forEach((p, i) => { ell(p[0], p[1], 1.3, 1.3, i % 2 ? '#ffe27a' : '#ffffff'); }); dots([[11, 18], [16, 17], [14, 8], [18, 14]], '#9ac8ff'); star(25, 6, r[4]); });
    REL.olho_serpente = () => {   // amuleto: serpente enrolada num olho verde
        const g = R(GOLD), s = R('#3aa86a'); for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI, x = 16 + Math.cos(a) * 12.4, y = 1.6 + Math.sin(a) * 9.4; if (i % 2) ell(x, y, 1.3, 1.3, g[x < 16 ? 3 : 2]); else dot(x, y, g[1]); }
        ring(16, 20.6, 10.4, 9.8, 2.9, (x, y) => (((x | 0) + (y | 0)) % 3 === 0 ? s[1] : x + y < 34 ? s[4] : s[2])); ell(16, 20.6, 7.4, 6.8, '#f4ecc0'); ell(16, 20.6, 5.2, 6, ball('#4ae08a', 16, 20.6, 5.2, 6)); poly([16, 14.8, 17.7, 20.6, 16, 26.6, 14.3, 20.6], '#0c1a10'); dot(13, 18, '#ffffff'); dot(14, 17, '#ffffff'); poly([13, 9.6, 19, 9.6, 20, 13, 16, 15, 12, 13], s[3]); dots([[14, 11], [18, 11]], '#ffdf3a'); line(16, 14, 16, 16, '#e0384a');
    };
    REL.anel_fundador = () => {   // anel de sinete com torre
        const r = R(GOLD); ring(16, 20.6, 10.8, 10.2, 3.8, (x, y) => { const k = (x - 16) + (y - 20.6); return k < -9 ? r[4] : k < 0 ? r[3] : k < 9 ? r[2] : r[1]; }); poly([7, 3.6, 25, 3.6, 27, 9, 23, 15.4, 9, 15.4, 5, 9], (x, y) => (x + y < 18 ? r[4] : x < 18 ? r[3] : r[1])); poly([9, 5.2, 23, 5.2, 24.6, 9, 21.6, 13.6, 10.4, 13.6, 7.4, 9], '#9a1a30');
        box(13, 7, 6, 6, r[4]); [13, 15.4, 18].forEach((x) => box(x, 5.8, 1.4, 1.4, r[4])); box(15, 10, 2, 3, '#5a0e1c'); dots([[10, 7], [11, 6]], '#ff8a9a'); [[8, 24], [24, 24]].forEach((p) => ell(p[0], p[1], 1.3, 1.3, '#e0384a')); star(26, 3, r[4]);
    };

    /* ---------- peças da horda (horda.js): ferro escuro, pano ferrugem, presas e brasa. Também o estilhaço, o baú e o estandarte, que não são itens de mochila ---------- */
    const HOR = {}, H_IRON = '#77718a', H_RUST = '#b23c22', H_EMB = '#ff8a2a', H_WOOD = '#6e4630';
    const tusk = (p, dark) => { const r = R(BONE); poly(p, (x, y) => (dark ? r[y < p[1] - 3 ? 2 : 1] : r[y < p[1] - 3 ? 4 : 3])); };
    const ember = (cx, cy, r) => { ell(cx, cy, r + 0.9, r + 0.9, '#7a2410'); ell(cx, cy, r, r, ball(H_EMB, cx, cy, r)); };
    HOR.capa = () => {   // capa ferrugem rasgada na barra, gola de pelo, cota de couro e duas presas no fecho
        const c = R(H_RUST), l = R('#7a5a48'), f = R('#8f8070'); poly([10, 7, 22, 7, 22, 28, 10, 28], (x) => l[x < 13 ? 3 : x < 19 ? 2 : 1]); for (let y = 13; y < 28; y += 3) box(11, y, 10, 1, l[0]); for (let y = 14; y < 27; y += 3) { dot(13, y, l[4]); dot(16, y, l[3]); } poly([10, 22, 22, 18, 22, 21, 10, 25], R(H_WOOD)[0]); box(15, 20, 3, 3, R(H_IRON)[4]); dot(16, 21, R(H_WOOD)[0]);
        poly([12, 5, 5, 8, 1, 19, 1.4, 28, 3.4, 26, 4.6, 31, 7, 27, 9, 30.4, 11, 25, 12.4, 14], (x, y) => (x < 3 ? c[3] : x + y < 20 ? c[4] : (x | 0) % 4 === 2 ? c[1] : x < 9 ? c[3] : c[2])); poly([20, 5, 27, 8, 31, 19, 30.6, 28, 28.6, 26, 27.4, 31, 25, 27, 23, 30.4, 21, 25, 19.6, 14], (x) => ((x | 0) % 4 === 1 ? c[0] : x > 27 ? c[1] : c[2]));
        [[5, 9], [9, 6.4], [13, 5], [16, 4.6], [19, 5], [23, 6.4], [27, 9]].forEach((p, i) => { ell(p[0], p[1], 3.2, 2.7, f[i < 2 ? 4 : i < 4 ? 3 : i < 6 ? 2 : 1]); dot(p[0], p[1] + 1, f[1]); }); tusk([12, 9, 10, 15, 14.4, 11]); tusk([20, 9, 22, 15, 17.6, 11], 1); ember(16, 10, 2.1);
    };
    HOR.elmo = () => {   // elmo fechado: fenda acesa e duas presas grandes
        const r = R(H_IRON); tusk([7, 20, 1.4, 14, 1, 4, 5, 9, 10, 14]); tusk([25, 20, 30.6, 14, 31, 4, 27, 9, 22, 14], 1);
        poly([6, 17, 7.4, 9, 12, 4.4, 20, 4.4, 24.6, 9, 26, 17, 25, 26, 20.4, 30, 11.6, 30, 7, 26], (x, y) => (x + y < 17 ? r[4] : x < 12 ? r[3] : x < 20 ? r[2] : r[1])); poly([15, 3, 17, 3, 18, 30, 14, 30], (x) => r[x < 16 ? 4 : 1]);
        poly([7.4, 15, 14.4, 17, 14.4, 20, 8.4, 19], '#1a0c10'); poly([24.6, 15, 17.6, 17, 17.6, 20, 23.6, 19], '#1a0c10'); box(10, 17, 4, 1, H_EMB); box(11, 18, 2, 1, '#ffd98a'); box(18, 17, 4, 1, H_EMB); box(19, 18, 2, 1, '#ffd98a');
        [[11, 23], [11, 26], [21, 23], [21, 26]].forEach((p) => box(p[0] - 1, p[1], 3, 1, r[0])); [[8, 12], [24, 12], [9, 24], [23, 24]].forEach((p) => dot(p[0], p[1], r[4])); poly([12, 4.6, 16, 1, 20, 4.6, 19, 7, 13, 7], R(H_RUST)[2]); dot(14, 4, R(H_RUST)[4]);
    };
    HOR.machado = () => {   // lâmina dupla lascada, brasa no olho do ferro e pano amarrado no cabo
        const r = R(H_IRON); handle(-20, 15, '#6e4a34'); [-17, -14, -11].forEach((u) => dpoly([u, -1.6, u + 1.4, -1.6, u + 1.4, 1.6, u, 1.6], byV('#3e2a24')));
        const bl = (s) => { dpoly([2, s, 0, s * 5, -4.6, s * 9, -3, s * 13.4, 2.6, s * 11.4, 4.6, s * 13.4, 7.4, s * 11, 11.6, s * 12.2, 14.6, s * 8, 12.4, s * 4.4, 11, s], (x, y) => { const v = Math.abs(vOf(x, y)); return v > 10.2 ? r[s < 0 ? 4 : 3] : v > 7 ? r[s < 0 ? 3 : 2] : v > 3.6 ? r[s < 0 ? 2 : 1] : r[0]; }); dpoly([4, s * 3.4, 6, s * 3.4, 7.2, s * 8.6, 5.4, s * 7], H_EMB); dpoly([4.8, s * 3.8, 5.8, s * 3.8, 6.4, s * 6.6], '#ffd98a'); };
        bl(-1); bl(1); dpoly([1.4, -2.4, 12, -2.4, 12, 2.4, 1.4, 2.4], byV('#4a4456')); dpoly([12, -1.6, 19, 0, 12, 1.6], byV(BONE)); ember(ux(6.4, 0), uy(6.4, 0), 2); const c = R(H_RUST); dpoly([-6, -1.8, -3, -1.8, -3, 1.8, -6, 1.8], c[3]); dpoly([-5.6, 1.6, -3.6, 1.6, -5, 8.4, -7.4, 7], c[2]); dpoly([-6, 1.6, -5, 1.6, -8.4, 5.4, -9.6, 4], c[1]);
    };
    HOR.anel = () => {   // aro de ferro martelado com um dente e brasas
        const r = R(H_IRON); ring(16, 21, 10.6, 9.8, 3.7, (x, y) => { const k = (x - 16) + (y - 21); return ((x * 3 + y * 5) | 0) % 11 === 0 ? r[1] : k < -9 ? r[4] : k < 0 ? r[3] : k < 9 ? r[2] : r[1]; }); poly([8, 14, 24, 14, 22, 18, 10, 18], (x) => r[x < 14 ? 4 : x < 19 ? 2 : 1]);
        poly([10, 14.6, 11, 8, 17, 1, 22, 2.4, 20.6, 8, 21.4, 14.6], (x, y) => R(BONE)[x + y < 18 ? 4 : x < 17 ? 3 : x < 20 ? 2 : 1]); line(14, 6, 13, 12, '#fffbe8'); box(10, 13, 12, 2, R(H_RUST)[2]); box(10, 13, 6, 1, R(H_RUST)[4]); [[8.4, 24], [23.6, 24], [16, 29.2]].forEach((p) => ember(p[0], p[1], 1.2));
    };
    HOR.estandarte = () => {   // pano rasgado com a cara da horda
        const w = R(H_WOOD), c = R(H_RUST); seg(16, 3, 16, 31, 2.4, (x) => w[x < 16 ? 3 : 1]); seg(5, 6, 27, 6, 2.4, (x, y) => w[y < 6 ? 4 : 1]); tusk([6, 7, 1.6, 5, 2, 1, 5, 3.6]); tusk([26, 7, 30.4, 5, 30, 1, 27, 3.6], 1);
        poly([6.6, 7, 25.4, 7, 25, 25, 22.6, 23, 20.4, 28.4, 18, 24.4, 15.6, 29.4, 13, 24.6, 10.6, 28, 8.6, 23.6, 7, 25.4], (x, y) => (x < 8 ? c[3] : x > 24 ? c[0] : y < 9 ? c[3] : (x | 0) % 6 === 0 ? c[1] : c[2])); hface(16, 15.4, 1);
    };
    const hface = (x, y, k) => { const b = R(BONE); ell(x, y - 1.4 * k, 5.4 * k, 4.6 * k, b[3]); box(Math.round(x - 3 * k), Math.round(y + 1.4 * k), Math.round(6 * k), Math.round(3 * k), b[3]); poly([x - 4.6 * k, y - 2 * k, x - 1 * k, y - 0.8 * k, x - 1.4 * k, y + 1 * k, x - 4 * k, y + 0.6 * k], '#3a1010'); poly([x + 4.6 * k, y - 2 * k, x + 1 * k, y - 0.8 * k, x + 1.4 * k, y + 1 * k, x + 4 * k, y + 0.6 * k], '#3a1010'); dot(x - 2.6 * k, y - 0.4, H_EMB); dot(x + 2.2 * k, y - 0.4, H_EMB); poly([x - 5.8 * k, y + 0.6 * k, x - 6.4 * k, y - 4.6 * k, x - 3.4 * k, y + 3.8 * k], b[4]); poly([x + 5.8 * k, y + 0.6 * k, x + 6.4 * k, y - 4.6 * k, x + 3.4 * k, y + 3.8 * k], b[2]); for (let i = -2; i < 3; i += 2) dot(x + i * k, y + 3.6 * k, '#6a4a3a'); };
    HOR.shard = () => {   // lasca de ferro da horda com a brasa ainda acesa
        const r = R(H_IRON); poly([7, 27, 4, 17, 11, 5, 18, 2, 21, 9, 28, 13, 25, 24, 16, 30], r[2]); poly([4, 17, 11, 5, 18, 2, 15, 13, 9, 19], (x, y) => (x + y < 17 ? r[4] : r[3])); poly([21, 9, 28, 13, 25, 24, 19, 19, 15, 13], r[1]); poly([25, 24, 16, 30, 7, 27, 9, 19, 19, 19], r[0]);
        path([17, 4, 15, 12, 18, 17, 13, 22, 15, 28], 2.6, '#a8300e'); path([17, 5, 15, 12, 18, 17, 13, 22, 15, 27], 1.5, H_EMB); path([18, 17, 24, 18], 1.3, H_EMB); path([15, 12, 9, 15], 1.2, '#e8641a'); dots([[15, 11], [16, 15], [17, 16], [14, 21]], '#ffe6a0'); star(25, 6, '#ffb45a');
    };
    const chestArt = (open) => {   // baú da horda: madeira escura, ferro, presas nos cantos e fecho em brasa
        const w = R(H_WOOD), r = R(H_IRON), plank = (x, y) => (y | 0) % 5 === 0 ? w[0] : x < 6 ? w[3] : x > 25 ? w[1] : w[2];
        if (open) { poly([3, 13, 5, 3, 27, 3, 29, 13], (x, y) => (y < 5 ? r[3] : w[y < 8 ? 1 : 0])); box(3, 11, 26, 3, r[2]); poly([4, 14, 28, 14, 27, 19, 5, 19], '#2a0f0a'); for (let i = 0; i < 9; i++) { const x = 6 + i * 2.6, y = 16.4 - Math.sin(i * 1.9) * 1.6 - (i > 2 && i < 6 ? 1.6 : 0); ell(x, y, 2.1, 1.7, i % 2 ? '#ffd24a' : '#f0a82a'); dot(x - 0.6, y - 1, '#fff3b8'); } }
        else { poly([2.4, 16, 3, 9, 7, 5, 25, 5, 29, 9, 29.6, 16], (x, y) => (y < 7 ? w[4] : plank(x, y))); }
        box(3, 17, 26, 13, plank); box(3, open ? 18 : 15, 26, 3, (x, y) => r[y < (open ? 19 : 16) ? 4 : x < 16 ? 2 : 1]); box(3, 28, 26, 2, r[1]); [6, 23].forEach((x) => box(x, open ? 18 : 6, 3, open ? 12 : 24, (X) => r[X < x + 1 ? 4 : X < x + 2 ? 2 : 1]));
        if (!open) { [[6, 9], [23, 9], [6, 22], [23, 22]].forEach((p) => dot(p[0] + 1, p[1], '#fff')); poly([12, 13, 20, 13, 20, 21, 16, 24, 12, 21], (x) => r[x < 15 ? 4 : x < 18 ? 2 : 1]); ember(16, 17.4, 2.3); } else { poly([13, 20, 19, 20, 18, 25, 14, 25], (x) => r[x < 16 ? 3 : 1]); box(15, 22, 2, 2, '#1a0c10'); }
        tusk([4, 17, 0.6, 13, 0.6, 7, 3.4, 11]); tusk([28, 17, 31.4, 13, 31.4, 7, 28.6, 11], 1);
    };
    HOR.chest = () => chestArt(false); HOR.chest_open = () => chestArt(true);
    PX.hordaArt = function (k) { if (!Object.prototype.hasOwnProperty.call(HOR, k)) return null; return PX.cached('horda|' + k, () => { B = new PX.Buf(N, N); HOR[k](); B.outline(); const o = B.canvas(); B = null; return o; }); };

    /* ---------- troféus de chefe (receitas.js): um desenho para cada um, escolhido pelo nome do item ---------- */
    const CHF = {
        'Dente de Ferro': () => {   // molar de ferro com raiz e um risco de ferrugem
            const r = R('#a9b4c2'), b = R('#a8542c'); poly([5, 8, 10, 3.5, 15, 5.4, 20, 3.5, 26, 7, 27.4, 14, 24, 20, 23, 28.5, 19.6, 30, 17.6, 21, 14, 21, 12, 30, 8.6, 28.5, 8, 20, 4.4, 14], (x, y) => (x + y < 17 ? r[4] : x < 12 ? r[3] : x < 20 ? r[2] : r[1]));
            poly([10, 7, 15, 9, 20, 7, 21, 9.4, 15, 12, 9, 9.4], r[1]); line(10, 6, 14, 7, r[4]); poly([20, 12, 26, 12, 24, 17, 20, 16], b[2]); dots([[21, 13], [23, 18], [22, 21], [9, 24]], b[1]); dots([[10, 27], [21, 27]], r[0]); star(7, 6, '#eaf2ff');
        },
        'Coração de Esporos': () => {   // miolo roxo em gomos, com pintas claras e esporos soltos
            const r = R('#9a4ab8'), s = R('#ffd98a'); ell(11, 12.6, 7.6, 7.4, ball('#9a4ab8', 11, 12.6, 7.6, 7.4)); ell(21, 12.6, 7.6, 7.4, ball('#8a3fa8', 21, 12.6, 7.6, 7.4)); poly([4, 15, 28, 15, 24, 23, 16, 30, 8, 23], (x, y) => (x < 13 ? r[3] : x < 20 ? r[2] : r[1]));
            path([16, 9, 15, 15, 17, 20, 16, 27], 1.5, r[0]); path([15, 15, 10, 18], 1.2, r[0]); path([17, 20, 22, 19], 1.2, r[0]); [[9, 10, 2], [13, 17, 1.6], [22, 11, 2], [20, 23, 1.5], [12, 23, 1.2], [25, 16, 1.2]].forEach((p) => { ell(p[0], p[1], p[2], p[2], s[2]); dot(p[0] - 0.6, p[1] - 0.8, s[4]); }); dots([[4, 5], [27, 4], [29, 24], [3, 25], [16, 3]], s[3]);
        },
        'Barbatana do Leviatã': () => {   // leque de raios com a pele entre eles
            const r = R('#2fa3b8'), e = R('#bff4ff'), t = [[3, 14], [6, 6.4], [13, 2], [21, 2.4], [28, 7], [30, 15]], p = [12, 29.5, 6, 25]; t.forEach((q, i) => { p.push(q[0], q[1]); if (t[i + 1]) p.push((q[0] + t[i + 1][0]) / 2 + 1, (q[1] + t[i + 1][1]) / 2 + 3); }); p.push(25, 24, 20, 29.5);
            poly(p, (x, y) => { const a = Math.atan2(y - 30, x - 15), k = Math.floor((a + 3.2) * 6); return y > 23 ? r[1] : k % 2 ? r[2] : r[3]; }); t.forEach((q, i) => seg(15, 28, q[0], q[1], 1.3, e[i < 3 ? 3 : 1])); poly([8, 25, 24, 25, 21, 30.6, 11, 30.6], (x) => R('#1f6a86')[x < 14 ? 3 : x < 19 ? 2 : 1]); line(10, 26, 16, 26, e[3]);
        },
        'Núcleo Solar': () => {   // esfera de sol presa num aro de ouro gasto
            const g = R(GOLD); ring(16, 16, 14.6, 14.6, 3.4, (x, y) => { const k = x + y - 32; return k < -11 ? g[4] : k < 0 ? g[3] : k < 11 ? g[2] : g[1]; }); [[16, 2.6], [16, 29.4], [2.6, 16], [29.4, 16]].forEach((p) => { ell(p[0], p[1], 2.2, 2.2, g[3]); dot(p[0], p[1], '#8a3a1a'); });
            ell(16, 16, 9.6, 9.6, '#ff8a2a'); ell(16, 16, 8.4, 8.4, '#ffb52e'); ell(15.4, 15.2, 6.2, 6.2, '#ffe06a'); ell(14.6, 14.2, 3.4, 3.4, '#fffbe0'); [[8, 20, 11, 22], [21, 22, 24, 18], [20, 9, 23, 12]].forEach((l) => line(l[0], l[1], l[2], l[3], '#ff6a1a'));
        },
        'Presa de Grumak': () => {   // presa grande e curva, com argola de cobre e um raio azul
            const r = R('#efe6c6'), c = R('#b8702e'); poly([5, 24, 7, 15, 12, 8, 20, 3.4, 28.6, 2, 24, 8, 21, 15, 19.4, 22, 15, 29, 8, 30], (x, y) => { const k = x * 0.7 - y * 0.2; return k < 4 ? r[4] : k < 8.4 ? r[3] : k < 11.6 ? r[2] : r[1]; });
            poly([4.6, 22.6, 18.8, 20, 17.4, 26.4, 5.4, 28.4], (x) => c[x < 9 ? 3 : x < 14 ? 2 : 1]); line(6, 23, 17, 21, c[4]); [[8, 25.6], [12.6, 24.8], [16, 24]].forEach((p) => dot(p[0], p[1], '#ffe6b0')); poly([24, 12, 28.6, 12, 26, 17, 30, 17, 23.4, 26, 24.8, 19.6, 21.8, 19.6], '#6ab8ff'); line(25, 13, 24, 18, '#e8f8ff'); line(26, 18, 25, 22, '#e8f8ff');
        },
        'Estilhaço Ancestral': () => {   // cristal partido com o miolo aceso
            const r = R('#3fb6e8'); poly([15, 1, 21, 8, 22, 20, 17, 31, 11, 24, 9.4, 11], r[2]); poly([15, 1, 9.4, 11, 11, 24, 15.6, 14], r[4]); poly([15, 1, 21, 8, 15.6, 14], r[3]); poly([21, 8, 22, 20, 15.6, 14], r[1]); poly([22, 20, 17, 31, 15.6, 14], r[0]);
            poly([5, 14, 8.4, 19, 8, 28, 4, 25, 2, 19], (x) => r[x < 5 ? 3 : 1]); poly([26, 11, 30, 17, 28.6, 27, 24, 24, 23.6, 16], (x) => r[x < 26 ? 4 : 2]); ell(15.6, 16, 3.2, 4.6, '#ff9ad8'); ell(15.2, 15.2, 1.7, 2.8, '#ffe6f6'); star(26, 5, '#d8f8ff'); star(5, 8, '#d8f8ff');
        },
        'Medalhão de Vorgan': () => {   // medalhão com âncora, corrente partida e água por dentro
            const g = R('#c98a3a'), w = R('#2f7f9a'); [[4, 3], [7, 6], [10, 8.4], [28, 3], [25, 6], [22, 8.4]].forEach((p, i) => { ell(p[0], p[1], 1.9, 1.9, g[i < 3 ? 3 : 1]); dot(p[0], p[1], g[0]); }); ell(16, 19, 11.6, 11.6, ball('#c98a3a', 16, 19, 11.6)); ell(16, 19, 8.8, 8.8, (x, y) => (y < 15 + Math.sin(x) * 0.8 ? w[0] : x + y < 32 ? w[3] : w[2])); box(14, 6, 4, 3, g[3]);
            const a = g[4]; ring(16, 14.4, 2.4, 2.2, 1, a); box(15, 16, 2, 9, a); box(12, 18, 8, 1, a); path([10.6, 21, 12, 24.4, 16, 26, 20, 24.4, 21.4, 21], 1.7, a); dots([[10, 20], [22, 20]], a);
        },
        'Mão de Ossian': () => {   // mão de esqueleto aberta, com luz verde na palma
            const r = R('#e6dfc4'), f = (p, w) => { path(p, w, (x) => r[x < 13 ? 4 : x < 20 ? 3 : 1]); for (let i = 2; i + 1 < p.length; i += 2) dot(p[i], p[i + 1], r[0]); }; seg(16, 24, 16, 31, 5, (x) => r[x < 16 ? 3 : 1]); box(13, 27, 7, 1, r[0]);
            ell(16, 20, 6.6, 5.4, ball('#d8d0b0', 16, 20, 6.6, 5.4)); f([11, 19, 7, 15, 3.6, 13], 2.4); f([12, 16, 9.6, 10, 8.4, 4], 2.5); f([15, 15, 15, 8, 15.4, 2], 2.6); f([19, 15.4, 21, 9, 22, 4], 2.5); f([21, 18, 25, 13, 27.6, 9], 2.4); ell(16, 20, 3.4, 3, '#1f8a5a'); ell(16, 20, 2.2, 2, '#5dffb0'); dot(15, 19, '#eafff4'); dots([[28, 20], [4, 22], [25, 25]], '#5dffb0');
        },
        'Olho da Tempestade': () => {   // redemoinho azul com raios em volta
            const r = R('#3a62b8'); ell(16, 16, 14, 14, (x, y) => { const a = Math.atan2(y - 16, x - 16), d = Math.hypot(x - 16, y - 16), k = Math.floor((a / (Math.PI * 2) * 3 + d / 5.2 + 4) * 2) % 2; return k ? (d > 10 ? r[1] : r[2]) : d > 10 ? r[3] : r[4]; }); ell(16, 16, 4.6, 4.6, '#101a3a'); ell(16, 16, 2.8, 2.8, '#7fe3ff'); dot(15, 15, '#ffffff');
            [[[25, 3, 21, 8, 24, 9, 20, 13]], [[7, 29, 11, 24, 8, 23, 12, 19]], [[3, 10, 7, 11, 6, 13, 10, 14]]].forEach((q) => { path(q[0], 1.8, '#ffe27a'); path(q[0], 0.9, '#fffbe0'); });
        },
        'Veneno da Hidra': () => {   // frasco grosso amarrado com couro, líquido verde e uma cabeça de cobra no lacre
            const g = R('#6fae3a'), v = R('#a8c8c0'); poly([12, 10, 20, 10, 20, 14, 26.4, 20, 27, 27, 23, 30.4, 9, 30.4, 5, 27, 5.6, 20, 12, 14], (x) => (x < 9 ? v[4] : x < 22 ? v[2] : v[1])); poly([7.4, 20.6, 24.6, 20.6, 25, 26.6, 22, 28.8, 10, 28.8, 7, 26.6], (x, y) => (y < 22 ? '#d8ff8a' : x < 13 ? g[3] : x < 20 ? g[2] : g[1])); [[12, 24, 1.4], [18, 26, 1], [20, 23.4, 1.2]].forEach((b) => ell(b[0], b[1], b[2], b[2], '#e6ffb0')); line(9, 18, 12, 15, '#ffffff');
            box(11, 9, 10, 3, (x, y) => R(LEATHER)[y < 10.5 ? 3 : 1]); poly([10, 8, 11, 3, 16, 1, 21, 3, 22, 8, 16, 10], (x, y) => R('#3f7a46')[x + y < 17 ? 4 : x < 17 ? 3 : 1]); dots([[13, 4], [19, 4]], '#ffd24a'); line(14, 8, 14, 10, '#f4efd8'); line(18, 8, 18, 10, '#f4efd8');
        },
        'Raiz da Mortalha': () => {   // toco de raiz com pernas que afinam e brotos roxos
            const w = R('#7a5468'), leg = (p, a) => { const n = p.length / 2 - 1; for (let i = 0; i < n; i++) seg(p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], a * (1 - i / n * 0.7), (x, y) => (x < 11 ? w[3] : x < 18 ? w[2] : w[1])); };
            leg([13, 14, 7, 17, 5, 22, 2, 25], 4.6); leg([19, 14, 25, 17, 26, 22, 30, 25], 4.6); leg([13, 17, 11, 23, 8, 27, 8, 31], 4.4); leg([19, 17, 20, 23, 24, 27, 24, 31], 4.4); leg([16, 17, 16, 24, 15, 28, 16, 31], 4.4);
            poly([9, 3, 23, 3, 21.6, 9, 24, 16, 20, 21, 12, 21, 8, 16, 10.4, 9], (x) => (x < 12 ? w[4] : x < 16 ? w[3] : x < 20 ? w[2] : w[1])); ell(16, 4, 7, 2.6, w[4]); ell(16, 4, 4.6, 1.6, w[1]); ell(16, 4, 2, 0.9, w[3]); path([13, 8, 12, 13, 14, 19], 1, w[0]); path([18, 8, 19, 13, 17, 19], 1, w[0]);
            [[8, 11, 2.6], [24.6, 9.4, 2.8], [5, 19, 2], [27, 20, 2.2], [16, 13, 2.4]].forEach((p) => { ell(p[0], p[1], p[2], p[2] * 0.9, '#8a5ad0'); ell(p[0] - 0.5, p[1] - 0.6, p[2] * 0.55, p[2] * 0.5, '#c79bff'); });
        },
        'Véu de Isolde': () => {   // véu claro solto no ar, preso num broche
            const r = R('#a9b8e0'); poly([7, 6, 16, 2.6, 25, 6, 27, 14, 25.6, 21, 29, 29, 23.6, 26.6, 20, 31, 16.6, 26.6, 12, 31, 9.4, 26, 3, 28.4, 6, 20, 5, 13], (x, y) => { const k = Math.floor(x + Math.sin(y * 0.35) * 2.4) % 5; return y < 7 ? r[4] : k === 0 ? r[1] : k < 3 ? r[3] : r[2]; });
            path([8, 9, 16, 11.4, 24, 9], 1.4, '#ffffff'); [[10, 15], [16, 18], [22, 15], [13, 22], [19, 23]].forEach((p) => { dot(p[0], p[1], '#ffffff'); dot(p[0] + 1, p[1] + 1, r[1]); }); ell(16, 6.4, 3.6, 3.2, R(GOLD)[3]); ell(16, 6.4, 2, 1.8, '#5ad0c8'); dot(15, 5, '#eaffff');
        },
        'Selo do Implacável': () => {   // disco de obsidiana com um elmo gravado em brasa
            const r = R('#5a5670'); poly([10, 1.6, 22, 1.6, 30.4, 10, 30.4, 22, 22, 30.4, 10, 30.4, 1.6, 22, 1.6, 10], (x, y) => { const k = x + y; return k < 18 ? r[4] : k < 30 ? r[3] : k < 44 ? r[1] : r[0]; }); poly([11.4, 5, 20.6, 5, 27, 11.4, 27, 20.6, 20.6, 27, 11.4, 27, 5, 20.6, 5, 11.4], '#241f33');
            const e = R('#ff6a2a'); poly([10, 22, 9.6, 13, 12, 9, 16, 7.4, 20, 9, 22.4, 13, 22, 22, 18.4, 24.6, 13.6, 24.6], (x) => e[x < 15 ? 3 : 2]); poly([10.8, 14, 15, 15.4, 15, 17.8, 11.6, 17], '#241f33'); poly([21.2, 14, 17, 15.4, 17, 17.8, 20.4, 17], '#241f33'); box(15, 18, 2, 7, '#241f33'); poly([9.6, 12, 6.6, 9, 7, 6.6, 11.4, 9.6], e[3]); poly([22.4, 12, 25.4, 9, 25, 6.6, 20.6, 9.6], e[1]);
        },
        'Coração de Ignaros': () => {   // coração de cinza endurecida, com lava nas rachaduras
            const r = R('#54464c'); poly([16, 9, 20, 5, 26, 5.4, 30, 11, 29, 18, 23, 25, 16, 30.6, 9, 25, 3, 18, 2, 11, 6, 5.4, 12, 5], (x, y) => (x + y < 18 ? r[4] : x < 13 ? r[3] : x < 21 ? r[2] : r[1])); poly([10, 7, 9, 1.6, 13.6, 1, 15, 8], r[2]); poly([18, 7, 19.4, 1, 23, 2, 22, 7], r[1]);
            const L = [[16, 9, 14, 14, 18, 18, 15, 23, 16, 29], [14, 14, 8, 15, 5, 12], [18, 18, 24, 17, 27, 13], [15, 23, 10, 21], [18, 18, 21, 22]]; L.forEach((p) => path(p, 2.5, '#d83a12')); L.forEach((p) => path(p, 1.4, '#ff9a2a')); dots([[14, 14], [18, 18], [15, 23], [16, 11]], '#fff0a0'); ell(11.4, 1.6, 1.6, 1.2, '#ff9a2a'); ell(21, 1.8, 1.5, 1.1, '#ff9a2a');
        },
        'Caveira de Vaelor': () => {   // caveira com chama roxa por trás e olhos acesos
            const r = R('#e4dcc8'); poly([4, 20, 2, 11, 6, 13, 6, 4, 11, 8, 15, 0.6, 19, 7, 25, 3, 25, 12, 30, 10, 28, 20, 24, 27, 8, 27], (x, y) => (y < 8 ? '#c08aff' : x < 16 ? '#8a4ae0' : '#6a34b8')); ell(16, 16.6, 9.8, 9.4, ball('#e4dcc8', 16, 16.6, 9.8, 9.4)); poly([10, 22, 22, 22, 21, 30, 11, 30], (x) => r[x < 14 ? 3 : x < 19 ? 2 : 1]);
            ell(12, 17, 3, 3.2, '#1a1024'); ell(20, 17, 3, 3.2, '#1a1024'); ell(12, 17.2, 1.5, 1.6, '#c08aff'); ell(20, 17.2, 1.5, 1.6, '#c08aff'); dots([[12, 16], [20, 16]], '#f6eaff'); poly([16, 19.6, 17.8, 23, 14.2, 23], '#1a1024'); [13, 15.6, 18.2].forEach((x) => box(Math.floor(x), 26, 1, 4, r[0])); line(11, 25, 20, 25, r[0]); path([20, 9, 22, 11, 21, 13], 1, r[1]);
        }
    };

    const WORDS = [   // itens em português (pacotes de mundo e os que o admin criar no Dev): palavra do nome -> desenho
        [/^capuz/, (c) => ['hood', c || LEATHER]], [/^cajado/, (c, g) => ['staff', g || c]], [/^(anel|amuleto) (do trovão|da tempestade|de cristal)/, (c, g, L) => [L[1] === 'n' ? 'ring' : 'amulet', '#5ac8ff']], [/^(anel|amuleto) (de cinzas|solar)/, (c, g, L) => [L[1] === 'n' ? 'ring' : 'amulet', '#ff7a2a']], [/^(anel|amuleto) abissal/, (c, g, L) => [L[1] === 'n' ? 'ring' : 'amulet', '#a05af0']],
        [/^osso/, () => ['bones', '#6a5a7a']], [/^lodo/, () => ['slime', '#5a5038']], [/^essência/, () => ['potion']], [/^presa/, () => ['tooth', '#8fa8b8']], [/^brasa/, () => ['ember']], [/^alma/, () => ['ecto']],
        [/^lasca de tempestade|^raio/, () => ['bolt', '#6ab8ff']], [/^lasca/, () => ['shard', '#4a4660']], [/^cristal/, () => ['shard', '#4ab8f0']], [/^fragmento solar/, () => ['sun']], [/^insígnia|^medalha/, () => ['badge']], [/^esporo|^cogumelo/, () => ['mushroom']],
        [/^escama/, () => ['scale', '#5ad0f0']], [/^pena/, () => ['feather', '#8ac4ff']], [/^martelo/, (c) => ['hammer', c || IRON]], [/^machado/, (c) => ['axe', c || IRON]], [/^(lâmina|espada|adaga)/, (c) => ['sword', c || IRON]], [/^coroa/, (c) => ['crown', c || GOLD]]
    ];
    const lum = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); };
    function byName(it) { const L = low(it); if (!it.mimic) { const c = /^#[0-9a-f]{6}$/i.test(it.col || '') ? it.col : null; for (const w of WORDS) if (w[0].test(L)) return w[1](c, it.gem, L); } if (/^fragmento de fenda/.test(L)) return ['shard']; if (it.mimicSkin || /^aparência mímica/.test(L)) return ['paint']; if (L === 'cooked beef') return ['steak', false, '#96481f']; if (L === 'cooked venison') return ['steak', false, VENISON]; if (L === 'cooked mutton') return ['chop']; if (L === 'cooked pork') return ['bacon']; if (L === 'cooked meat') return ['ham']; if (/^peixe queimado/.test(L)) return ['fishx', false, ['#3c3036', '#5c4c4c', 'burnt']]; return null; }

    PX.itemArt = function (it, pick) {
        if (it.petId || it.mountId) return petIcon(it);
        if (it.relic && Object.prototype.hasOwnProperty.call(REL, it.relic)) { B = new PX.Buf(N, N); REL[it.relic](); B.outline(); const o = B.canvas(); B = null; return o; }
        if (it.horda && Object.prototype.hasOwnProperty.call(HOR, it.horda)) return PX.hordaArt(it.horda);
        if (Object.prototype.hasOwnProperty.call(CHF, it.name)) { B = new PX.Buf(N, N); CHF[it.name](); B.outline(); const o = B.canvas(); B = null; return o; }
        let p = byName(it) || pick; if (p && typeof p[1] === 'string' && /^#[0-9a-f]{6}$/i.test(p[1]) && lum(p[1]) < 64) p = [p[0], mix(p[1], '#a8a0d0', 0.34)].concat(p.slice(2));   // material quase preto (obsidiana, arcano): clareia para não sumir na mochila
        const fn = p && D[p[0]]; if (!fn || p[0] === 'sack') return null;
        B = new PX.Buf(N, N); const a = p[0];
        if (a === 'steak' || a === 'leg' || a === 'fish' || a === 'fishx') fn(p[1], p[2]); else fn(p[1], it);
        B.outline(); const out = B.canvas(); B = null; return out;
    };
})(typeof window !== 'undefined' ? window : globalThis);
