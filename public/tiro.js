/* ============================================================
   DRAGONMOOR - CAVALO DE TIRO em pixel: o que puxa as caravanas (carv.js) e as carroças dos caravaneiros (vivo.js)
   Não é a montaria do jogador (essa é do pixelpet.js e não muda): corpo comprido, pescoço forte, cabeça pequena, casco com pelo e arreio de carroça.
   1 pixel = 2 unidades do mundo · (0,0) = chão, no meio do cavalo · perfil olhando para a DIREITA (espelha para a esquerda).
   Passo de verdade: quatro tempos (trás-perto, frente-perto, trás-longe, frente-longe), pata parada no chão enquanto o corpo passa. CICLO = quanto ele anda em um ciclo de passo, em unidades do mundo: quem chama soma o caminho andado.
     PX.Tiro.draw(ctx, x, y, { view: 'side' | 'front' | 'back', flip, d: caminho andado, mv, t, c: pelagem, pasta: 1 = comendo parado })
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Beast) return;
    const { Mask, paint, limb, step } = PX.Beast, U = 2, N = 16, DUTY = 0.62, PASSO = 18, CICLO = PASSO / DUTY * U, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.round, max = Math.max;
    const W = 84, H = 56, OX = 42, OY = 48, ramp = (c) => PX.ramp(c);
    /* pelagens: corpo, crina, focinho, pelo do casco, mancha da testa */
    const PELO = [['#8a4f2a', '#2a1a16', '#4a2c22', '#efe6d4', '#f4ecdc'], ['#6e6a72', '#34323c', '#3c3a44', '#d8d4d0', ''], ['#b8854a', '#f0e2c0', '#7a5434', '#f4ecdc', '#f8f0e0'], ['#4a3630', '#1a1216', '#2a1e1e', '#d8c8b0', '#efe6d4']];
    const COURO = ramp('#5a3420'), LATAO = '#e8bc4a', CORDA = '#3a2418';
    function tela() { const B = new PX.Buf(W, H), P = PX.Buf.prototype; B.set = (x, y, c) => P.set.call(B, Math.floor(x) + OX, Math.floor(y) + OY, c); B.get = (x, y) => P.get.call(B, Math.floor(x) + OX, Math.floor(y) + OY); return B; }
    const mask = () => new Mask(W, H, OX, OY), C0 = { gy: 0, mask };
    const linha = (B, x0, y0, x1, y1, c, so) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) || 1; for (let i = 0; i <= n; i++) { const x = rnd(x0 + (x1 - x0) * i / n), y = rnd(y0 + (y1 - y0) * i / n); if (!so || so.has(x, y)) B.set(x, y, c); } };
    /* tufo do casco */
    const barba = (B, x, y, R) => { B.rect(rnd(x) - 2, rnd(y) - 2, 4, 2, R[2]); B.set(rnd(x) - 2, rnd(y), R[1]); B.set(rnd(x) - 1, rnd(y) - 3, R[3]); };

    function lado(B, u, q, p) {   // q: 'anda' | 'para' | 'pasta'
        const R = ramp(p[0]), F = ramp(R[1]), J = ramp(p[1]), FO = ramp(p[2]), M = ramp(p[3]), anda = q === 'anda', pasta = q === 'pasta', a = TAU * u, b = (t) => (anda ? -0.8 * cos(2 * TAU * (u - t)) : 0), re = anda ? 0 : sin(a) * 0.4;
        const hx = -11, hy = -19.5 + b(0.31), cx = 8.5, cy = -19.5 + b(0.06) + re * 0.5;   // bacia e peito sobem e descem em tempos diferentes
        const s = (t, dob) => step(u - t, PASSO, 3.4, DUTY, dob), P = anda ? { nh: s(0, 34), nf: s(0.25, 58), fh: s(0.5, 34), ff: s(0.75, 58) } : { nh: { x: -1, up: 0, a: 10 }, fh: { x: 2.4, up: q === 'para' ? 0.6 : 0, a: 16 }, nf: { x: 0, up: 0, a: 4 }, ff: { x: pasta ? 4 : -1.6, up: 0, a: 4 } };
        const perna = (k, x, y, tras, RR) => { const f = Object.assign({}, P[k]); f.x += x + (tras ? -1.4 : 0.6); f.up = max(0, f.up); const l = tras ? { l: [7.4, 7, 5.6], w: [6, 3.6, 2.6, 2.4], bend: -1, top: [4.6, 2.2] } : { l: [7.6, 7, 4.2], w: [5, 3.4, 2.4, 2.4], bend: 1, top: [3.6, 2] }; limb(B, C0, x, y, f, Object.assign(l, { hoof: ['#2c2220', 4, 2] }), RR); barba(B, f.x, -2 - f.up, RR === R ? M : ramp(M[1])); };
        /* lado de longe */
        perna('fh', hx + 1.6, hy + 3, 1, F); perna('ff', cx + 0.4, cy + 3.4, 0, F);
        /* cauda: pende e balança com o passo */
        const w = anda ? sin(a) * 1.6 : sin(a) * 1.1; paint(B, mask().chain([[hx - 5.4, hy - 3.6, 1.5], [hx - 8, hy + 0.5, 2], [hx - 8.6 - w * 0.5, hy + 7, 2.2], [hx - 7.8 - w, hy + 12.5, 1]]), J, { fn: (x, y) => ((x + rnd(y * 0.4)) % 3 === 0 ? J[1] : null) });
        /* corpo num traço só: garupa redonda, lombo, barriga, peito fundo e pescoço */
        const nod = anda ? 1.1 * cos(2 * TAU * (u - 0.2)) : re, NX = pasta ? 21.5 : 18.6 + nod * 0.3, NY = pasta ? -13 + sin(a * 2) * 0.5 : -33.5 + nod, m = mask();
        m.ell(hx, hy, 7, 6.6).chain([[hx, hy, 6.2], [-2, -18.6 + (hy + cy + 39) / 2, 5.9], [cx, cy, 6.3]]).ell(cx + 0.6, cy + 0.3, 6.6, 6.7); if (pasta) m.chain([[cx + 2.6, cy - 1.6, 4.8], [cx + 8, cy + 0.4, 3.8], [NX, NY, 2.7]]); else m.chain([[cx + 2, cy - 2.4, 5], [cx + 6.6, cy - 8.4, 3.9], [NX - 0.8, NY + 0.8, 2.8]]);
        paint(B, m, R, { top: 2, fn: (x, y, c, up, dn) => (dn === 0 ? R[0] : y > -15 && x > hx + 5 && x < cx + 3 ? R[1] : null) }); for (const [x, y, k] of [[hx - 3, hy - 3, 5], [cx - 1, cy - 3, 4]]) for (let i = 0; i < k; i++) if (m.has(rnd(x + i), rnd(y))) B.set(x + i, y, R[3]);   // brilho da garupa e da paleta
        perna('nh', hx - 0.4, hy + 3, 1, R); perna('nf', cx + 1, cy + 3.6, 0, R);
        /* cabeça: cunha comprida, queixada redonda, focinho reto */
        const ang = pasta ? 1.25 : 0.86 + (anda ? nod * 0.03 : 0), hd = (d, e) => [NX + cos(ang) * d - sin(ang) * e, NY + sin(ang) * d + cos(ang) * e], o1 = hd(0.6, 0), o2 = hd(3.6, 0.6), o3 = hd(9.4, 0.5), qx = hd(2.4, 1.6);
        const orelha = (x, y, RR) => { B.set(x, y, RR[2]); B.set(x + 1, y, RR[1]); B.set(x, y - 1, RR[2]); B.set(x + 1, y - 1, RR[2]); B.set(x, y - 2, RR[2]); B.set(x, y - 3, RR[1]); }, op = hd(-1.4, -1.8); orelha(op[0] + 1.6, op[1], F);
        const h = mask().cap(o1[0], o1[1], 2.7, o2[0], o2[1], 2.5).ell(qx[0], qx[1], 2.6, 2.5).cap(o2[0], o2[1], 2.3, o3[0], o3[1], 1.7); const foc = hd(8.6, 0);
        paint(B, h, R, { top: 1, bot: 1, fn: (x, y) => ((x - foc[0]) * cos(ang) + (y - foc[1]) * sin(ang) > -0.6 ? FO[2] : null) });
        if (p[4]) for (let d = 1.6; d < 7.6; d += 0.6) { const z = hd(d, d < 3 ? -1.9 : -1.6); if (h.has(rnd(z[0]), rnd(z[1]))) B.set(z[0], z[1], p[4]); } const nz = hd(10, 0); B.set(nz[0], nz[1], '#1a1012'); const bc = hd(8.8, 1.8); B.set(bc[0], bc[1], FO[0]); orelha(op[0], op[1], R);
        const ol = hd(2.7, -0.5); B.set(ol[0], ol[1], '#140c10'); B.set(ol[0] + 1, ol[1], '#140c10'); B.set(ol[0], ol[1] - 1, F[0]);
        /* crina: cai para o lado de cá, em mechas */
        const n0 = [NX - 2.2, NY - 1.6], n1 = [cx + 0.6, cy - 7.4], v = anda ? sin(a * 2) * 0.6 : sin(a) * 0.3; if (pasta) { for (let i = 0; i < 6; i++) { const t = i / 5, x = NX - 1.4 + (cx + 1 - NX + 1.4) * t, y = NY - 2.6 + (cy - 6 - NY + 2.6) * t; paint(B, mask().tri(x - 1.6, y, x + 1.8, y, x + 0.4 + v, y + 4.4), J, { bot: 1 }); } } else for (let i = 6; i >= 0; i--) { const t = i / 6, x = n0[0] + (n1[0] - n0[0]) * t + sin(t * 3.1) * 0.6, y = n0[1] + (n1[1] - n0[1]) * t; paint(B, mask().tri(x + 1.6, y - 0.6, x - 1, y + 2, x - 0.6 - v, y + 5.2).ell(x + 0.2, y + 0.4, 1.4, 1.5), J, { bot: 1 }); }
        const tp = hd(1.4, -2.4); paint(B, mask().tri(op[0], op[1] - 0.4, tp[0] + 0.6, tp[1] - 0.6, tp[0] + 1.2, tp[1] + 2), J, { bot: 1 });
        /* arreio: coalheira de couro, cilha, retranca e os tirantes que vão até a carroça */
        const co = (y) => cx + 3.6 - (y - cy + 3) * (y < cy - 3 ? 0.5 : 0.12); for (let y = rnd(cy - 9); y <= rnd(cy + 4.6); y++) for (let i = -1; i <= 1; i++) { const x = rnd(co(y)) + i; if (m.has(x, y)) B.set(x, y, COURO[i === 1 ? 3 : i ? 1 : 2]); } if (!pasta) B.rect(rnd(co(cy - 8)) - 1, rnd(cy - 10.5), 2, 2, LATAO); B.set(rnd(co(cy)) + 1, rnd(cy), LATAO); B.set(rnd(co(cy)), rnd(cy), LATAO);
        for (let y = -34; y < -8; y++) if (m.has(-1, y)) { B.set(-1, y, COURO[1]); B.set(0, y, COURO[2]); } let ys = -30; while (!m.has(-1, ys)) ys++; B.rect(-3, ys - 1, 6, 2, COURO[2]); B.rect(-3, ys - 1, 6, 1, COURO[3]); B.set(-1, ys - 2, LATAO);
        linha(B, rnd(co(cy)), cy, hx - 7.4, hy + 2.6, CORDA); linha(B, -1, ys + 1, hx - 5, hy - 4, COURO[1], m); linha(B, hx - 5.6, hy - 2, hx - 6.6, hy + 2.4, COURO[1]);
        /* cabeçada, antolho e rédea */
        const c1 = hd(1.2, -2.4), c2 = hd(1.8, 3.4), d1 = hd(6.4, -1.8), d2 = hd(6.6, 2.2); linha(B, c1[0], c1[1], c2[0], c2[1], COURO[1], h); linha(B, d1[0], d1[1], d2[0], d2[1], COURO[1], h); const c3 = hd(1.8, 1.2), d3 = hd(6.6, 0.8); linha(B, c3[0], c3[1], d3[0], d3[1], COURO[1], h); B.set(d3[0], d3[1], LATAO); const an = hd(1.7, -0.6); B.set(an[0], an[1], COURO[0]); B.set(an[0], an[1] + 1, COURO[0]);
        if (!pasta) linha(B, d3[0] - 1, d3[1] + 1, 0, ys - 2, CORDA);
    }

    /* de frente e de costas: as patas do mesmo lado do corpo se alternam; quem vem para a frente desce na tela */
    function reto(B, u, q, p, costas) {
        const R = ramp(p[0]), F = ramp(R[1]), J = ramp(p[1]), FO = ramp(p[2]), M = ramp(p[3]), anda = q === 'anda', pasta = q === 'pasta', a = TAU * u, sw = anda ? sin(a) * 0.7 : 0, sb = anda ? -0.7 * cos(2 * a) : sin(a) * 0.3;
        const pe = (t) => { if (!anda) return [0, 0]; const s = step(u - t, 6, 3.6, DUTY, 30); return [max(0, s.up), (costas ? -1 : 1) * s.x * 0.42]; };   // ergue e avança (perto de quem olha = mais embaixo)
        const perna = (x, y0, t, base, RR, larg) => { const [up, av] = pe(t), y = base + av - up; paint(B, mask().seg(x, y0, larg + 1.6, x, (y0 + y) / 2, larg).seg(x, (y0 + y) / 2, larg, x, y - 3, larg - 0.6), RR, { top: 0, bot: 0 }); const MM = RR === R ? M : ramp(M[1]), fx = rnd(x) - 2; B.rect(fx, rnd(y) - 5, 5, 3, MM[2]); B.rect(fx + 3, rnd(y) - 5, 2, 3, MM[1]); B.rect(fx, rnd(y) - 2, 5, 2, '#2c2220'); B.rect(fx, rnd(y) - 2, 5, 1, '#4a3a34'); };
        if (costas) {
            const cy = -21 + sb, NY = pasta ? 0 : -39 + sb + (anda ? cos(2 * a - 0.6) * 0.8 : 0);
            perna(-3.6 + sw * 0.3, cy, 0.75, -5, F, 3); perna(3.6 + sw * 0.3, cy, 0.25, -5, F, 3);   // dianteiras, atrás
            if (!pasta) { const h = mask().ell(-sw, NY, 3, 3.2); for (const s of [-1, 1]) { B.rect(rnd(-sw + s * 2.4) - (s < 0 ? 1 : 0), rnd(NY - 5.6), 2, 4, s < 0 ? R[2] : R[1]); } paint(B, h, R); const n = mask().chain([[0, cy - 6, 5], [-sw * 0.5, cy - 12, 3.6], [-sw, NY + 1.5, 2.8]]); paint(B, n, R, { backDark: false }); paint(B, mask().chain([[-sw, NY - 1.6, 1.5], [-sw * 0.5, cy - 12, 1.9], [0, cy - 6.5, 1.7]]), J, { fn: (x, y) => ((y + x) % 3 === 0 ? J[1] : null) }); }
            for (let i = -6; i <= 6; i++) { const y = cy - 8.6 + Math.abs(i) * 0.35; B.rect(rnd(i), rnd(y), 1, 3, COURO[Math.abs(i) > 4 ? 1 : 2]); } B.rect(-1, rnd(cy - 10), 2, 2, LATAO);
            const m = mask().ell(0, cy - 2, 7.2, 6.4).ell(sw * 0.6, cy + 2.4, 8, 7.4); perna(-4.4 + sw * 0.4, cy + 3, 0, -1, R, 3.6); perna(4.4 + sw * 0.4, cy + 3, 0.5, -1, R, 3.6);
            paint(B, m, R, { top: 2, backDark: false, fn: (x, y, c, up, dn) => (x === 0 && y > cy + 2 ? R[1] : x > 5 ? R[1] : null) }); for (let i = -4; i < 3; i++) B.set(i, cy - 4, R[3]);
            for (let y = rnd(cy - 8); y < cy + 1; y++) B.set(0, y, COURO[1]); for (let i = -8; i <= 8; i++) { const y = rnd(cy + 3.4 - Math.abs(i) * 0.12); if (m.has(i, y)) { B.set(i, y, COURO[2]); B.set(i, y + 1, COURO[1]); } }
            const w = (anda ? sin(a) * 1.8 : sin(a) * 1.2) + sw * 0.6; paint(B, mask().chain([[sw * 0.6, cy - 1.6, 1.5], [sw * 0.6 + w * 0.3, cy + 4, 2.2], [sw * 0.6 + w * 0.8, cy + 10, 2.4], [sw * 0.6 + w, cy + 15, 1.1]]), J, { fn: (x, y) => ((x * 2 + rnd(y * 0.5)) % 5 === 0 ? J[1] : null) });
        } else {
            const cy = -20 + sb, NY = pasta ? -10 : -34 + sb + (anda ? cos(2 * a - 0.6) * 0.9 : 0); perna(-4 + sw * 0.3, cy, 0.5, -5, F, 3); perna(4 + sw * 0.3, cy, 0, -5, F, 3);
            const m = mask().ell(0, cy - 2.6, 7.2, 6.2).ell(sw * 0.4, cy + 1.6, 7.6, 7.4); paint(B, m, R, { top: 2, backDark: false, fn: (x, y, c, up, dn) => (x === 0 && y > cy + 1 ? R[1] : x > 5 ? R[1] : null) }); perna(-4.2 + sw * 0.4, cy + 4, 0.25, -1, R, 3.6); perna(4.2 + sw * 0.4, cy + 4, 0.75, -1, R, 3.6);
            const n = mask().chain([[sw * 0.4, cy - 3, 5], [sw * 0.6, cy - 8, 4], [sw, NY + 1, 3]]); if (!pasta) paint(B, n, R, { backDark: false });
            for (let i = -6; i <= 6; i++) { const y = cy - 6 + (36 - i * i) * 0.26; B.rect(rnd(i + sw * 0.4), rnd(y), 1, 3, COURO[Math.abs(i) > 4 ? 1 : 2]); B.set(rnd(i + sw * 0.4), rnd(y), COURO[3]); } B.rect(rnd(sw * 0.4) - 1, rnd(cy + 4), 2, 2, LATAO);
            const X = sw; for (const s of [-1, 1]) { const x = rnd(X + s * 2.6) - (s < 0 ? 1 : 0); B.rect(x, rnd(NY - 5), 2, 4, R[s < 0 ? 2 : 1]); B.set(s < 0 ? x + 1 : x, rnd(NY - 3), '#c88a80'); }
            const h = mask().ell(X, NY, 3.3, 3.2).cap(X, NY + 1, 3, X, NY + 6, 2).ell(X, NY + 8, 2.3, 2); paint(B, h, R, { backDark: false, bot: 1, fn: (x, y) => (y > NY + 6.6 ? FO[2] : x > X + 1.6 ? R[1] : null) }); if (p[4]) for (let i = 0; i < 6; i++) B.rect(rnd(X) - (i < 2 ? 1 : i & 1), rnd(NY + i), i < 2 ? 2 : 1, 1, p[4]);
            for (const s of [-1, 1]) { const x = rnd(X + s * 2.6) - (s < 0 ? 1 : 0); B.rect(x, rnd(NY + 0.6), 2, 2, COURO[0]); B.set(s < 0 ? x + 1 : x, rnd(NY + 1.4), '#140c10'); B.set(rnd(X + s * 1.4) - (s < 0 ? 1 : 0), rnd(NY + 8), '#1a1012'); }
            linha(B, X - 2.6, NY + 5, X + 2, NY + 5, COURO[2]); B.set(X - 3, NY + 5, LATAO); B.set(X + 2, NY + 5, LATAO); paint(B, mask().tri(X - 2, NY - 3.4, X + 2, NY - 3.4, X + 0.4, NY + 1), J, { bot: 1 }); for (let i = 0; i < 5; i++) paint(B, mask().tri(X + 2, NY - 2 + i * 2.4, X + 3.4, NY - 1 + i * 2.4, X + 4.4, NY + 3 + i * 2.4), J, { bot: 1 });
        }
    }
    Mask.prototype.tri = Mask.prototype.tri || function (x0, y0, x1, y1, x2, y2) { const a = Math.min(x0, x1, x2), b = max(x0, x1, x2), c = Math.min(y0, y1, y2), d = max(y0, y1, y2), s = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax); for (let y = Math.floor(c); y <= d; y++) for (let x = Math.floor(a); x <= b; x++) { const p = s(x0, y0, x1, y1, x + 0.5, y + 0.5), q = s(x1, y1, x2, y2, x + 0.5, y + 0.5), r = s(x2, y2, x0, y0, x + 0.5, y + 0.5); if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) this.px(x, y); } return this; };

    function build(view, q, f, c) { const B = tela(), u = (f + 0.5) / N, p = PELO[c % PELO.length]; if (view === 'side') lado(B, u, q, p); else reto(B, u, q, p, view === 'back'); B.outline(); return B; }
    const frame = (view, q, f, c) => PX.cached('tiro|' + [view, q, f, c].join('|'), () => build(view, q, f, c).canvas()), mod = (a, n) => ((a % n) + n) % n;
    function draw(g, x, y, o) {
        const v = o.view === 'front' || o.view === 'back' ? o.view : 'side', q = o.mv ? 'anda' : o.pasta ? 'pasta' : 'para', f = o.mv ? mod(Math.floor((o.d || 0) / CICLO * N), N) : mod(Math.floor((o.t || 0) * (o.pasta ? 0.5 : 0.35) * N), N), cv = frame(v, q, f, o.c | 0), X = rnd(x), Y = rnd(y); g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(X, Y, v === 'side' ? 38 : 18, v === 'side' ? 7 : 9, 0, 0, TAU); g.fill();
        const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.save(); g.translate(X, Y); if (v === 'side' && o.flip < 0) g.scale(-1, 1); g.drawImage(cv, -OX * U, -OY * U, W * U, H * U); g.restore(); g.imageSmoothingEnabled = s;
    }
    PX.Tiro = { draw, build, frame, CICLO, N, PELO: PELO.length };
})(typeof window !== 'undefined' ? window : globalThis);
