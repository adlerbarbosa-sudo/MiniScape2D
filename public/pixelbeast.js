/* ============================================================
   MiniScape 2D - PIXEL ART: quadrúpedes e dragões (3ª versão)
   Corpo = massas anatômicas (peito, barriga, quadril, coxa, pescoço) pintadas
   com luz em faixas; pernas com 2 ossos e joelho resolvido por IK, pés seguindo
   um ciclo de passo de verdade (apoio 60% / balanço 40%, ordem: tras-esq,
   diant-esq, tras-dir, diant-dir), 8 quadros. Cabeças desenhadas à mão.
   Perfil olhando para a DIREITA (o motor espelha).
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M, SP = PX.Mob.SP;
    const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, hyp = Math.hypot;

    /* ---------------- máscara (silhueta) ---------------- */
    function Mask(w, h) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); }
    Mask.prototype.px = function (x, y) { x = rnd(x); y = rnd(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = 1; };
    Mask.prototype.has = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x] === 1; };
    Mask.prototype.ell = function (cx, cy, rx, ry) {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.px(x, y);
        }
        return this;
    };
    // osso afilado: faixas horizontais (se mais vertical) ou verticais (se mais deitado)
    Mask.prototype.seg = function (x0, y0, w0, x1, y1, w1) {
        const dx = x1 - x0, dy = y1 - y0;
        if (abs(dy) >= abs(dx)) {
            const ya = rnd(Math.min(y0, y1)), yb = rnd(Math.max(y0, y1));
            for (let y = ya; y <= yb; y++) { const t = dy ? Math.max(0, Math.min(1, (y - y0) / dy)) : 0, cx = x0 + dx * t, w = w0 + (w1 - w0) * t, xs = rnd(cx - w / 2); for (let i = 0; i < Math.max(1, rnd(w)); i++) this.px(xs + i, y); }
        } else {
            const xa = rnd(Math.min(x0, x1)), xb = rnd(Math.max(x0, x1));
            for (let x = xa; x <= xb; x++) { const t = dx ? Math.max(0, Math.min(1, (x - x0) / dx)) : 0, cy = y0 + dy * t, w = w0 + (w1 - w0) * t, ys = rnd(cy - w / 2); for (let i = 0; i < Math.max(1, rnd(w)); i++) this.px(x, ys + i); }
        }
        return this;
    };
    Mask.prototype.cap = function (x0, y0, r0, x1, y1, r1) {   // cápsula (pescoço, cauda)
        const n = Math.max(2, Math.ceil(hyp(x1 - x0, y1 - y0) * 2));
        for (let i = 0; i <= n; i++) { const t = i / n; this.ell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t, r0 + (r1 - r0) * t); }
        return this;
    };
    Mask.prototype.chain = function (pts) {   // [[x,y,r],...]
        for (let i = 1; i < pts.length; i++) this.cap(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2], pts[i][0], pts[i][1], pts[i][2]);
        return this;
    };

    /* luz em faixas: topo claro, base escura, borda de trás sombreada (luz vem de cima / da frente) */
    function paint(B, mk, R, o) {
        o = o || {};
        const top = o.top == null ? 1 : o.top, bot = o.bot == null ? 2 : o.bot;
        for (let y = 0; y < mk.h; y++) for (let x = 0; x < mk.w; x++) {
            if (!mk.has(x, y)) continue;
            let up = 0; while (up < 3 && mk.has(x, y - up - 1)) up++;
            let dn = 0; while (dn < 3 && mk.has(x, y + dn + 1)) dn++;
            let c = R[2];
            if (up < top) c = R[3];
            else if (dn === 0) c = R[0];
            else if (dn < bot) c = R[1];
            else if (!mk.has(x - 1, y) && o.backDark !== false) c = R[1];
            if (o.fn) c = o.fn(x, y, c, up, dn) || c;
            B.set(x, y, c);
        }
    }
    function paintLeg(B, mk, R) {
        for (let y = 0; y < mk.h; y++) for (let x = 0; x < mk.w; x++) {
            if (!mk.has(x, y)) continue;
            const l = mk.has(x - 1, y), r = mk.has(x + 1, y);
            B.set(x, y, !l && r ? R[1] : !r && l ? R[2] : !l && !r ? R[1] : R[2]);
            if (!mk.has(x, y - 1) && !l) B.set(x, y, R[2]);
        }
    }

    /* ---------------- pernas ---------------- */
    // pé no ciclo: fase 0..1 -> [dx, ergue]; apoio 60% (pé desliza para trás), balanço 40% (sobe e vai à frente)
    function foot(ph, S, lift) {
        ph = ((ph % 1) + 1) % 1;
        if (ph < 0.6) return [S / 2 - S * (ph / 0.6), 0];
        const u = (ph - 0.6) / 0.4, e = u * u * (3 - 2 * u);
        return [-S / 2 + S * e, lift * sin(PI * u)];
    }
    // IK de 2 ossos. bend +1 = joelho para trás (jarrete), -1 = para frente (joelho da pata dianteira)
    function ik(hx, hy, fx, fy, l1, l2, bend) {
        let dx = fx - hx, dy = fy - hy, d = hyp(dx, dy);
        const mx = l1 + l2 - 0.05; if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
        if (d < 0.01) return [hx, hy + l1];
        const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        const ux = dx / d, uy = dy / d;
        return [hx + ux * a + (-uy) * h * bend, hy + uy * a + ux * h * bend];
    }
    // perna completa: osso de cima + canela + casco/pata. L: { l1, l2, w0, w1, w2, bend, hoof:[cor, larg, alt], paw }
    function leg(B, W, H, hx, hy, fx, gy, lift, L, R) {
        const fy = gy - (L.hoof ? L.hoof[2] : 1) - lift;
        const [kx, ky] = ik(hx, hy, fx, fy + 0.5, L.l1, L.l2, L.bend);
        const mk = new Mask(W, H);
        mk.seg(hx, hy, L.w0, kx, ky, L.w1); mk.seg(kx, ky, L.w1, fx, fy, L.w2);
        if (L.top) mk.ell(hx, hy - L.top[1] * 0.4, L.top[0], L.top[1]);
        paintLeg(B, mk, R);
        if (L.hoof) { const [hc, hw, hh] = L.hoof, x0 = rnd(fx - hw / 2 + 0.3); B.rect(x0, fy + 1, hw, hh, hc); if (hh > 1) B.rect(x0, fy + 1, hw, 1, PX.mix(hc, '#ffffff', 0.18)); }
        else { const x0 = rnd(fx - L.w2 / 2); B.rect(x0, fy + 1, L.w2 + 1, 1, L.paw || R[1]); }
    }
    const PH = { nh: 0, nf: 0.25, fh: 0.5, ff: 0.75 };   // ordem das patas (perto/longe x traseira/dianteira)

    /* pose do passo -> posições dos 4 pés e balanço do corpo */
    function stride(st, S, lift) {
        const walk = st.f8 >= 0, t = walk ? st.f8 / 8 : 0;
        const r = {};
        for (const k in PH) r[k] = walk ? foot(t + PH[k], S, lift) : [0, 0];
        r.bob = walk ? (((st.f8 + 1) >> 1) & 1 ? -1 : 0) : 0;
        r.sway = walk ? sin(t * PI * 4) : 0;
        return r;
    }

    /* ---------------- moldura genérica de bicho ---------------- */
    // K: { cw, ch, w, side(B, ctx), front(B, ctx), back(B, ctx), extra }
    function beast(K) {
        return {
            cw: K.cw, ch: K.ch, fx: K.cw >> 1, fy: K.ch - 1, w: K.w, sideOnly: K.sideOnly, fly: K.fly, alpha: K.alpha,
            draw(B, P0, st) {
                const R1 = PX.ramp(st.c1), R2 = PX.ramp(st.c2);
                const P = PX.pal({ c1: st.c1, c2: st.c2, extra: typeof K.extra === 'function' ? K.extra(st) : (K.extra || {}) });
                const ctx = {
                    st, P, R1, R2, F1: PX.ramp(R1[1]), F2: PX.ramp(R2[1]), gy: K.ch - 2, W: K.cw, H: K.ch, a: st.atk || 0,
                    mask: () => new Mask(K.cw, K.ch)
                };
                ctx.g = stride(st, K.S || 4, K.lift || 2);
                const v = st.view === 'side' || K.sideOnly ? 'side' : st.view;
                K[v](B, ctx);
            }
        };
    }

    /* =====================================================================
       LOBO  — magro, peito fundo, barriga recolhida, cauda espessa caída,
       focinho comprido, orelhas em ponta (ref.: lobos de RPG 16-bit, perfil)
       ===================================================================== */
    const WOLF_H = M(`
|..aa.........|
|.aCCa........|
|.aCcca.......|
|aCCCcca......|
|aCCCCCcaaa...|
|aCCYeCCCCCaa.|
|aCCCCCCCCCCCz|
|.acCCqqqqqqaz|
|..aqqqqqaaa..|
|...aqqqa.....|`);
    const WOLF_HA = M(`
|..aa.........|
|.aCCa........|
|.aCcca.......|
|aCCCcca......|
|aCCCCCcaaa...|
|aCCReCCCCCaa.|
|aCCCCCCCCCCCz|
|.acCCqwaw.waz|
|..aqqr.......|
|..aqqrw.w....|
|...aqqqqqqa..|`);
    const WOLF_HF = M(`
|.aa.......aa.|
|aCCa.....acca|
|aCcCa...acCca|
|aCCCCaaacCcca|
|.aCCCCCCCCca.|
|.aCYeCCCeYca.|
|..aCCqqqcca..|
|..aCqqqqqca..|
|...aqqzqqa...|
|....aqqqa....|`);
    const WOLF_HFA = M(`
|.aa.......aa.|
|aCCa.....acca|
|aCcCa...acCca|
|aCCCCaaacCcca|
|.aCCCCCCCCca.|
|.aCReCCCeRca.|
|..aCCqqqcca..|
|..aCqzzzqca..|
|...wrrrrrw...|
|....wqqqw....|`);
    const WOLF_HB = M(`
|.aa.......aa.|
|aCCa.....acca|
|aCcCa...acCca|
|aCCCCaaacCcca|
|.aCCCCCCCCca.|
|.aCCCCCCccca.|
|..aCCCCccca..|
|...aaccaaa...|`);
    SP.wolf = beast({
        cw: 44, ch: 27, w: 46, S: 6, lift: 2,
        extra: { Y: '#ffcf3a', R: '#ff5a3a', z: '#1a1418', w: '#f4f0e6', r: '#8a2a34' },
        side(B, c) {
            const { g, R1, F1, gy, a } = c, lu = rnd(a * 4), dip = a > 0.3 ? 2 : 0, b = g.bob;
            const LF = { l1: 4.5, l2: 3.5, w0: 3, w1: 2, w2: 2, bend: -1 }, LH = { l1: 4.5, l2: 4, w0: 3, w1: 2, w2: 2, bend: 1 };
            const fxF = 29 + lu, fxH = 15;
            // patas de longe
            leg(B, c.W, c.H, fxH + 1, 17 + b, fxH + 1 + g.fh[0], gy, g.fh[1], LH, F1);
            leg(B, c.W, c.H, fxF + 1, 18 + b, fxF - 1 + g.ff[0] + lu * 0.3, gy, g.ff[1], LF, F1);
            // cauda (espessa, balança)
            const tw = rnd(g.sway);
            const tm = c.mask().chain([[11, 10 + b, 1.6], [8, 12 + b, 2.2], [6 + tw, 16 + b, 2.3], [6 + tw, 18 + b, 1.2]]);
            paint(B, tm, R1, { fn: (x, y, col, up, dn) => dn === 0 && y > 17 + b ? c.R2[2] : null });
            // corpo
            const m = c.mask();
            m.ell(15, 12 + b, 5, 4.5);            // quadril
            m.ell(14.5, 15 + b, 3.8, 3.5);        // coxa
            m.ell(21, 12 + b, 6, 3.4);            // barriga recolhida
            m.ell(28 + lu, 12 + b, 5.5, 5);       // peito fundo
            m.ell(29 + lu, 15.5 + b, 3, 2.8);     // ombro / braço
            m.cap(30 + lu, 10 + b, 4, 33 + lu, 7 + b + dip, 3.3);   // pescoço
            paint(B, m, R1, { fn: (x, y, col, up, dn) => (dn <= 2 && x > 27 + lu && y > 9 + b) ? c.R2[dn === 0 ? 1 : 2] : null });
            // pelagem: juba do pescoço e risco do dorso
            for (let i = 0; i < 4; i++) B.set(16 + i * 3, 9 + b + (i & 1), R1[1]);
            B.set(30 + lu, 9 + b, R1[1]); B.set(32 + lu, 10 + b, R1[1]);
            // patas de perto
            leg(B, c.W, c.H, fxH, 17 + b, fxH + g.nh[0], gy, g.nh[1], LH, R1);
            leg(B, c.W, c.H, fxF, 18 + b, fxF - 1 + g.nf[0] + lu * 0.3, gy, g.nf[1], LF, R1);
            // cabeça
            B.map(a > 0.3 ? WOLF_HA : WOLF_H, 30 + lu, 0 + b + dip, c.P);
        },
        front(B, c) {
            const { g, R1, F1, gy, a } = c, b = g.bob, cx = 22, dip = a > 0.3 ? 1 : 0;
            const L = { l1: 3.5, l2: 3.5, w0: 3, w1: 2, w2: 2, bend: -1 }, LB = { l1: 3, l2: 3, w0: 2, w1: 2, w2: 2, bend: -1 };
            leg(B, c.W, c.H, cx - 5, 15 + b, cx - 5, gy - 1, g.fh[1] ? 1 : 0, LB, F1); leg(B, c.W, c.H, cx + 5, 15 + b, cx + 5, gy - 1, g.nh[1] ? 1 : 0, LB, F1);
            const m = c.mask(); m.ell(cx, 12 + b, 6, 5); m.ell(cx, 15.5 + b, 4.5, 2.5);
            paint(B, m, R1, { fn: (x, y, col, up, dn) => abs(x + 0.5 - cx) < 3 && up > 1 ? c.R2[dn < 1 ? 1 : 2] : null });
            leg(B, c.W, c.H, cx - 2.5, 16 + b, cx - 2.5, gy, g.nf[1] ? 2 : 0, L, R1); leg(B, c.W, c.H, cx + 2.5, 16 + b, cx + 2.5, gy, g.ff[1] ? 2 : 0, L, R1);
            B.map(a > 0.3 ? WOLF_HFA : WOLF_HF, cx - 5, 0 + b + dip, c.P);
        },
        back(B, c) {
            const { g, R1, F1, gy } = c, b = g.bob, cx = 22;
            const L = { l1: 3.5, l2: 3.5, w0: 3, w1: 2, w2: 2, bend: 1 }, LB = { l1: 3, l2: 3, w0: 2, w1: 2, w2: 2, bend: 1 };
            B.map(WOLF_HB, cx - 5, 1 + b, c.P);
            leg(B, c.W, c.H, cx - 3, 15 + b, cx - 3, gy - 1, g.ff[1] ? 1 : 0, LB, F1); leg(B, c.W, c.H, cx + 3, 15 + b, cx + 3, gy - 1, g.nf[1] ? 1 : 0, LB, F1);
            const m = c.mask(); m.ell(cx, 12 + b, 6.5, 5); m.ell(cx - 3, 15 + b, 3, 3); m.ell(cx + 3, 15 + b, 3, 3);
            paint(B, m, R1);
            leg(B, c.W, c.H, cx - 3.5, 17 + b, cx - 3.5, gy, g.nh[1] ? 2 : 0, L, R1); leg(B, c.W, c.H, cx + 3.5, 17 + b, cx + 3.5, gy, g.fh[1] ? 2 : 0, L, R1);
            const tw = rnd(g.sway); const tm = c.mask().chain([[cx, 10 + b, 1.8], [cx + tw, 14 + b, 2.4], [cx + tw, 18 + b, 1.4]]);
            paint(B, tm, R1, { fn: (x, y, col, up, dn) => dn === 0 ? c.R2[2] : null });
        }
    });


    /* ---------------- quadrúpede genérico ----------------
       K.side: { body(m, lu, b), col(x, y, c, up, dn, lu, b, ctx), F:[x, y], Hd:[x, y], LF, LH, head(B, c, lu, b, dip), tail(B, c, b), deco(B, c, lu, b) }
       K.front / K.back: { body(m, cx, b), col, F:[dx, y], Hd:[dx, y], LF, LH, head(B, c, cx, b, dip), tail(B, c, cx, b) } */
    function animal(K) {
        const D = K.side, FR = K.front, BK = K.back;
        K.side = function (B, c) {
            const { g, R1, F1, gy, a } = c, lu = rnd(a * (K.lunge || 2)), dip = a > 0.3 ? (K.dip == null ? 1 : K.dip) : 0, b = g.bob;
            const LR = D.legR ? D.legR(c) : R1, LRf = PX.ramp(LR[1]);
            leg(B, c.W, c.H, D.Hd[0] + 1, D.Hd[1] + b, D.Hd[0] + 1 + g.fh[0], gy, g.fh[1], D.LH, LRf);
            leg(B, c.W, c.H, D.F[0] + 1 + lu, D.F[1] + b, D.F[0] + g.ff[0] + lu * 0.3, gy, g.ff[1], D.LF, LRf);
            if (D.tail) D.tail(B, c, b);
            const m = c.mask(); D.body(m, lu, b);
            paint(B, m, D.R ? D.R(c) : R1, { top: D.top, fn: D.col ? (x, y, col, up, dn) => D.col(x, y, col, up, dn, lu, b, c) : null });
            if (D.deco) D.deco(B, c, lu, b);
            leg(B, c.W, c.H, D.Hd[0], D.Hd[1] + b, D.Hd[0] + g.nh[0], gy, g.nh[1], D.LH, LR);
            leg(B, c.W, c.H, D.F[0] + lu, D.F[1] + b, D.F[0] - 1 + g.nf[0] + lu * 0.3, gy, g.nf[1], D.LF, LR);
            D.head(B, c, lu, b, dip);
        };
        const fb = (V, back) => function (B, c) {
            const { g, R1, gy, a } = c, b = g.bob, cx = c.W >> 1, dip = !back && a > 0.3 ? 1 : 0;
            const LR = V.legR ? V.legR(c) : R1, LRf = PX.ramp(LR[1]);
            const far = back ? V.F : V.Hd, near = back ? V.Hd : V.F, Lfar = back ? V.LF : V.LH, Lnear = back ? V.LH : V.LF;
            if (back && V.head) V.head(B, c, cx, b, 0);
            leg(B, c.W, c.H, cx - far[0], far[1] + b, cx - far[0], gy - 1, g.fh[1] ? 1 : 0, Lfar, LRf);
            leg(B, c.W, c.H, cx + far[0], far[1] + b, cx + far[0], gy - 1, g.nh[1] ? 1 : 0, Lfar, LRf);
            const m = c.mask(); V.body(m, cx, b);
            paint(B, m, V.R ? V.R(c) : R1, { top: V.top, fn: V.col ? (x, y, col, up, dn) => V.col(x, y, col, up, dn, cx, b, c) : null });
            leg(B, c.W, c.H, cx - near[0], near[1] + b, cx - near[0], gy, g.nf[1] ? 2 : 0, Lnear, LR);
            leg(B, c.W, c.H, cx + near[0], near[1] + b, cx + near[0], gy, g.ff[1] ? 2 : 0, Lnear, LR);
            if (V.tail) V.tail(B, c, cx, b);
            if (!back) V.head(B, c, cx, b, dip);
        };
        K.front = fb(FR, false); K.back = fb(BK, true);
        return beast(K);
    }
    // ruído estável para manchas (vaca, cervo)
    const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    /* =====================================================================
       PORCO — baixinho, barril redondo, patas curtas, focinho em disco,
       orelha caída para a frente, rabo enrolado (ref.: porcos de fazenda 16-bit)
       ===================================================================== */
    const PIG_H = M(`
|...aa.......|
|..aCCa......|
|.aCCCCa.....|
|aCCaCCCa....|
|aCCCCCCCaa..|
|aCCeCCCCCCa1|
|aCCCCCCCCca1|
|.acCCCCCcca2|
|..acccccaa1.|
|...aaaa.....|`);
    const PIG_HA = M(`
|...aa.......|
|..aCCa......|
|.aCCCCa.....|
|aCCaCCCa....|
|aCCCCCCCaa..|
|aCCrCCCCCCa1|
|aCCCCCCCCca1|
|.acCCCCCcca2|
|..accccc.r1.|
|...aaaawww..|`);
    const PIG_HF = M(`
|.aa......aa.|
|aCCa....aCca|
|aCCCaaaacCca|
|.aCCCCCCCca.|
|.aCeCCCCeca.|
|.aCC1111cca.|
|..a121121a..|
|..a111111a..|
|...aaaaaa...|`);
    const PIG_HB = M(`
|.aa......aa.|
|aCCa....aCca|
|aCCCaaaacCca|
|.aCCCCCCCca.|
|.aCCCCCCcca.|
|..acccccca..|`);
    const pigX = { '1': '#f7c4c4', '2': '#8a3a4a', z: '#5a2a34', w: '#f4ecd8', r: '#8a2a34' };
    SP.pig = animal({
        cw: 36, ch: 22, w: 42, S: 4, lift: 1, lunge: 3, extra: c => Object.assign({}, pigX, { '1': PX.mix(c.c1, '#ffffff', 0.35) }),
        side: {
            F: [23, 15], Hd: [10, 15],
            LF: { l1: 2.2, l2: 2, w0: 3, w1: 3, w2: 2, bend: -1, hoof: ['#7a4048', 3, 1] },
            LH: { l1: 2.2, l2: 2.2, w0: 3, w1: 3, w2: 2, bend: 1, hoof: ['#7a4048', 3, 1] },
            body(m, lu, b) { m.ell(16 + lu * 0.5, 11 + b, 10.5, 5.6); m.ell(10, 11.5 + b, 5.5, 5.3); m.ell(23 + lu, 11 + b, 4.5, 5); },
            col(x, y, col, up, dn, lu, b, c) { if (dn <= 1 && x > 12 && x < 24) return c.R2[2]; },
            tail(B, c, b) { const P = c.P; B.set(5, 9 + b, P.a); B.set(4, 8 + b, P.c); B.set(3, 9 + b, P.c); B.set(4, 10 + b, P.c); B.set(5, 10 + b, P.a); },
            head(B, c, lu, b, dip) { B.map(c.a > 0.3 ? PIG_HA : PIG_H, 24 + lu, 4 + b + dip, c.P); }
        },
        front: {
            F: [3, 15], Hd: [6, 14],
            LF: { l1: 2, l2: 2, w0: 3, w1: 3, w2: 3, bend: -1, hoof: ['#7a4048', 3, 1] },
            LH: { l1: 2, l2: 2, w0: 3, w1: 3, w2: 3, bend: -1, hoof: ['#7a4048', 3, 1] },
            body(m, cx, b) { m.ell(cx, 12 + b, 8, 5.5); },
            col(x, y, col, up, dn, cx, b, c) { if (dn <= 1 && abs(x - cx) < 4) return c.R2[2]; },
            head(B, c, cx, b, dip) { B.map(PIG_HF, cx - 6, 3 + b + dip, c.P); }
        },
        back: {
            F: [6, 14], Hd: [3, 15],
            LF: { l1: 2, l2: 2, w0: 3, w1: 3, w2: 3, bend: 1, hoof: ['#7a4048', 3, 1] },
            LH: { l1: 2, l2: 2, w0: 3, w1: 3, w2: 3, bend: 1, hoof: ['#7a4048', 3, 1] },
            body(m, cx, b) { m.ell(cx, 12 + b, 8, 5.5); },
            tail(B, c, cx, b) { const P = c.P; B.set(cx, 9 + b, P.a); B.set(cx + 1, 8 + b, P.c); B.set(cx, 7 + b, P.c); B.set(cx - 1, 8 + b, P.c); },
            head(B, c, cx, b) { B.map(PIG_HB, cx - 6, 2 + b, c.P); }
        }
    });

    /* =====================================================================
       VACA — corpo comprido e fundo, ancas marcadas, úbere, patas médias com
       casco escuro, cabeça comprida com focinho rosa e chifrinhos (ref.: vaca holandesa 16-bit)
       ===================================================================== */
    const COW_H = M(`
|w..........|
|.ww.aa.....|
|aaaaCCa....|
|aCCaCCCa...|
|.aaCCCCCa..|
|..aCeCCCca.|
|..aCCCCCCa.|
|...aCC1111.|
|...aC11z11.|
|....a11111.|
|.....aaaa..|`);
    const COW_HA = M(`
|...........|
|...........|
|w..........|
|.ww.aa.....|
|aaaaCCa....|
|aCCaCCCaa..|
|.aaCCeCCCa.|
|..aCCCCCCa.|
|...aCC1111.|
|...aC11z11.|
|....a11111.|
|.....aaaa..|`);
    const COW_HF = M(`
|ww........ww|
|.ww.aaaa.ww.|
|aaaaCCCCaaaa|
|aCCaCCCCacca|
|.aaCeCCeCaa.|
|...aCCCCca..|
|...aCCCCca..|
|..a111111a..|
|..1z1111z1..|
|...111111...|
|....aaaa....|`);
    const COW_HB = M(`
|ww........ww|
|.ww.aaaa.ww.|
|aaaaCCCCaaaa|
|aCCaCCCCacca|
|.aaCCCCCCaa.|
|...aaccaa...|`);
    const inE = (x, y, E) => E.some(e => { const dx = (x + 0.5 - e[0]) / e[2], dy = (y + 0.5 - e[1]) / e[3]; return dx * dx + dy * dy <= 1; });
    const COW_SS = [[11, 10, 4.2, 3.4], [14, 15, 2.2, 2], [24, 9.5, 3.8, 3], [21, 16, 3, 2], [31, 12, 2.4, 3.2]], COW_SF = [[3, 14, 2.6, 3], [-4, 11, 2, 2]], COW_SB = [[-3, 12, 3.5, 3], [4, 17, 2.4, 2]];
    const cowX = { '1': '#f0a8b0', z: '#7a3a44', w: '#e9dfc4', e: '#1a1424' };
    SP.cow = animal({
        cw: 46, ch: 31, w: 50, S: 5, lift: 2, lunge: 3, dip: 2, extra: cowX,
        side: {
            F: [31, 19], Hd: [13, 19],
            LF: { l1: 4, l2: 3.5, w0: 4, w1: 3, w2: 3, bend: -1, hoof: ['#2a2024', 3, 2] },
            LH: { l1: 4, l2: 4, w0: 4, w1: 3, w2: 3, bend: 1, hoof: ['#2a2024', 3, 2] },
            legR: c => c.R1,
            body(m, lu, b) { m.ell(14, 12.5 + b, 7, 6.5); m.ell(13, 16 + b, 5, 4.5); m.ell(22 + lu * 0.4, 13.5 + b, 9, 6.5); m.ell(30 + lu, 13 + b, 5.5, 6.5); m.cap(32 + lu, 11 + b, 4, 35 + lu, 9 + b, 3.6); },
            col(x, y, col, up, dn, lu, b, c) { if (up > 0 && dn > 1 && inE(x - (x > 27 ? lu : 0), y - b, COW_SS)) return c.R2[up < 2 ? 3 : 2]; },
            tail(B, c, b) { const P = c.P; B.line(8, 9 + b, 7, 18 + b, P.a); B.line(7, 9 + b, 6, 18 + b, P.c); B.rect(5, 18 + b, 3, 3, c.R2[2]); B.set(6, 21 + b, c.R2[1]); },
            deco(B, c, lu, b) { const u = '#f0a8b0', d = '#c87882'; B.rect(17, 19 + b, 4, 2, u); B.set(17, 21 + b, d); B.set(20, 21 + b, d); B.rect(17, 19 + b, 4, 1, d); },
            head(B, c, lu, b, dip) { B.map(c.a > 0.3 ? COW_HA : COW_H, 33 + lu, 3 + b + dip, c.P); }
        },
        front: {
            F: [3.5, 19], Hd: [6, 18],
            LF: { l1: 3.5, l2: 3.5, w0: 4, w1: 3, w2: 3, bend: -1, hoof: ['#2a2024', 3, 2] },
            LH: { l1: 3, l2: 3.5, w0: 3, w1: 3, w2: 3, bend: -1, hoof: ['#2a2024', 3, 2] },
            body(m, cx, b) { m.ell(cx, 14 + b, 8, 6.5); },
            col(x, y, col, up, dn, cx, b, c) { if (up > 0 && dn > 1 && inE(x - cx, y - b, COW_SF)) return c.R2[2]; },
            head(B, c, cx, b, dip) { B.map(COW_HF, cx - 6, 2 + b + dip * 2, c.P); }
        },
        back: {
            F: [6, 18], Hd: [4, 19],
            LF: { l1: 3, l2: 3.5, w0: 3, w1: 3, w2: 3, bend: 1, hoof: ['#2a2024', 3, 2] },
            LH: { l1: 3.5, l2: 3.5, w0: 4, w1: 3, w2: 3, bend: 1, hoof: ['#2a2024', 3, 2] },
            body(m, cx, b) { m.ell(cx, 14 + b, 8.5, 6.5); m.ell(cx - 4, 17 + b, 3.5, 3.5); m.ell(cx + 4, 17 + b, 3.5, 3.5); },
            col(x, y, col, up, dn, cx, b, c) { if (up > 0 && dn > 1 && inE(x - cx, y - b, COW_SB)) return c.R2[2]; },
            tail(B, c, cx, b) { const P = c.P, w = rnd(c.g.sway); B.line(cx, 9 + b, cx + w, 18 + b, P.a); B.rect(cx - 1 + w, 18 + b, 3, 3, c.R2[2]); B.rect(cx - 1, 20 + b, 3, 1, '#f0a8b0'); },
            head(B, c, cx, b) { B.map(COW_HB, cx - 6, 2 + b, c.P); }
        }
    });

    /* =====================================================================
       JAVALI — peso na frente (cernelha alta com crina), traseiro pequeno,
       patas curtas e finas, focinho comprido com presas curvas
       ===================================================================== */
    const BOAR_H = M(`
|.aa.........|
|aCCa........|
|aCCCa.......|
|aCCCCaaa....|
|aCReCCCCaa..|
|aCCCCCCCCCa1|
|aCCCCCCCCCa1|
|.acCCwccca2.|
|..accwaaa...|
|...aaw......|`);
    const BOAR_HA = M(`
|............|
|.aa.........|
|aCCa........|
|aCCCa.......|
|aCCCCaaa....|
|aCReCCCCaa..|
|aCCCCCCCCCa1|
|.acCCCCCCCa1|
|..accwwcca2.|
|...aa.ww....|`);
    const BOAR_HF = M(`
|.aa......aa.|
|aCCa....aCca|
|aCCCaaaacCca|
|.aCRCCCCRca.|
|.aCCCCCCCca.|
|..aCC11Cca..|
|.wa112211aw.|
|.wa111111aw.|
|..w.aaaa.w..|`);
    const BOAR_HB = M(`
|.aa......aa.|
|aCCa....aCca|
|aCCCaaaacCca|
|.aCCCCCCCca.|
|..acccccca..|`);
    const boarX = { '1': '#c88a7a', '2': '#4a2026', w: '#f4ecd8', R: '#e8402a', z: '#1a1010' };
    SP.boar = animal({
        cw: 40, ch: 26, w: 44, S: 5, lift: 2, lunge: 4, dip: 1, extra: boarX,
        side: {
            F: [27, 17], Hd: [12, 16],
            LF: { l1: 3, l2: 3, w0: 3, w1: 2, w2: 2, bend: -1, hoof: ['#1e1612', 2, 1] },
            LH: { l1: 3, l2: 3, w0: 3, w1: 2, w2: 2, bend: 1, hoof: ['#1e1612', 2, 1] },
            body(m, lu, b) { m.ell(12, 13 + b, 5, 4.5); m.ell(19, 12.5 + b, 8, 5); m.ell(26 + lu, 11 + b, 6, 6.5); m.ell(28 + lu, 15 + b, 3.5, 3); },
            col(x, y, col, up, dn, lu, b, c) { if (up === 0) return c.R1[0]; if (up === 1 && (x & 1)) return c.R1[1]; },
            deco(B, c, lu, b) { for (let x = 14; x <= 30; x += 2) { const y = rnd(5 + (x > 22 ? -1 : 0) + abs(x - 26) * 0.22) + b; B.set(x + (x > 22 ? lu : 0), y, c.R1[0]); } },
            tail(B, c, b) { B.line(7, 11 + b, 5, 14 + b, c.R1[0]); B.set(5, 15 + b, c.R1[1]); },
            head(B, c, lu, b, dip) { B.map(c.a > 0.3 ? BOAR_HA : BOAR_H, 29 + lu, 6 + b + dip, c.P); }
        },
        front: {
            F: [3, 18], Hd: [5, 17],
            LF: { l1: 3, l2: 3, w0: 3, w1: 2, w2: 2, bend: -1, hoof: ['#1e1612', 2, 1] },
            LH: { l1: 3, l2: 2.5, w0: 2, w1: 2, w2: 2, bend: -1, hoof: ['#1e1612', 2, 1] },
            body(m, cx, b) { m.ell(cx, 12 + b, 7.5, 7); },
            col(x, y, col, up, dn, cx, b, c) { if (up === 0) return c.R1[0]; },
            head(B, c, cx, b, dip) { B.map(BOAR_HF, cx - 6, 7 + b + dip, c.P); }
        },
        back: {
            F: [5, 17], Hd: [3, 18],
            LF: { l1: 3, l2: 2.5, w0: 2, w1: 2, w2: 2, bend: 1, hoof: ['#1e1612', 2, 1] },
            LH: { l1: 3, l2: 3, w0: 3, w1: 2, w2: 2, bend: 1, hoof: ['#1e1612', 2, 1] },
            body(m, cx, b) { m.ell(cx, 12 + b, 7.5, 7); },
            col(x, y, col, up, dn, cx, b, c) { if (up === 0 || (abs(x - cx) < 1 && up < 6)) return c.R1[0]; },
            tail(B, c, cx, b) { B.line(cx, 12 + b, cx + rnd(c.g.sway), 16 + b, c.R1[0]); },
            head(B, c, cx, b) { B.map(BOAR_HB, cx - 6, 2 + b, c.P); }
        }
    });

    /* =====================================================================
       OVELHA — nuvem de lã com borda ondulada, cara e patas escuras finas
       ===================================================================== */
    const SHEEP_H = M(`
|..www.....|
|.wWWWw....|
|aaWWwwq...|
|aqqQQqqq..|
|.aqeqqqqq.|
|..aqqqqqqq|
|...aqqqq1q|
|....aaaaa.|`);
    const SHEEP_HA = M(`
|..........|
|..www.....|
|.wWWWw....|
|aaWWwwq...|
|aqqQQqqq..|
|.aqeqqqqq.|
|..aqqqqqqq|
|...aqqqq1q|
|....aaaaa.|`);
    const SHEEP_HF = M(`
|...wwwww...|
|..wWWWWww..|
|qqaWWwwwaqq|
|.qqQQQQqqq.|
|..qeqqqeq..|
|..aqqqqqa..|
|...qq1qq...|
|....qqq....|`);
    const SHEEP_HB = M(`
|...wwwww...|
|..wWWWWww..|
|qqaWWwwwaqq|
|.qqwwwwwqq.|`);
    const woolCol = (x, y, col, up, dn, ox, b, c) => { const W = c.R1; if (up === 0) return W[3]; if (dn === 0) return W[1]; return ((x + y * 2) % 5 === 0 || (x * 3 + y) % 7 === 0) ? W[1] : (up < 2 ? W[3] : W[2]); };
    const woolBody = (m, pts) => pts.forEach(p => m.ell(p[0], p[1], p[2], p[2] * (p[3] || 1)));
    SP.sheep = animal({
        cw: 38, ch: 25, w: 42, S: 4, lift: 2, lunge: 3, dip: 1, extra: c => ({ w: PX.ramp(c.c1)[2], W: PX.ramp(c.c1)[3], '1': '#d8a0a8' }),
        side: {
            F: [25, 16], Hd: [12, 16],
            LF: { l1: 3, l2: 3, w0: 2, w1: 2, w2: 2, bend: -1, hoof: ['#1e1a20', 2, 1] },
            LH: { l1: 3, l2: 3, w0: 2, w1: 2, w2: 2, bend: 1, hoof: ['#1e1a20', 2, 1] },
            legR: c => c.R2,
            body(m, lu, b) { woolBody(m, [[18 + lu * 0.4, 11 + b, 9.5, 0.62], [10, 10 + b, 3.6], [14, 7.5 + b, 3.6], [19, 7 + b, 3.6], [24 + lu * 0.6, 8 + b, 3.6], [26 + lu, 11.5 + b, 3.6], [9, 13.5 + b, 3.4], [14, 15 + b, 3.2], [20, 15 + b, 3.2], [25 + lu, 14.5 + b, 3.2]]); },
            col: woolCol,
            tail(B, c, b) { const m = c.mask().ell(6, 10 + b, 2, 2); paint(B, m, c.R1); },
            head(B, c, lu, b, dip) { B.map(c.a > 0.3 ? SHEEP_HA : SHEEP_H, 27 + lu, 4 + b + dip, c.P); }
        },
        front: {
            F: [3, 16], Hd: [5, 16],
            LF: { l1: 3, l2: 3, w0: 2, w1: 2, w2: 2, bend: -1, hoof: ['#1e1a20', 2, 1] },
            LH: { l1: 3, l2: 2.5, w0: 2, w1: 2, w2: 2, bend: -1, hoof: ['#1e1a20', 2, 1] },
            legR: c => c.R2,
            body(m, cx, b) { woolBody(m, [[cx, 12 + b, 7.5, 0.85], [cx - 5, 9 + b, 3.4], [cx, 7.5 + b, 3.6], [cx + 5, 9 + b, 3.4], [cx - 5.5, 14 + b, 3.2], [cx + 5.5, 14 + b, 3.2], [cx, 16 + b, 3]]); },
            col: woolCol,
            head(B, c, cx, b, dip) { B.map(SHEEP_HF, cx - 5, 5 + b + dip, c.P); }
        },
        back: {
            F: [5, 16], Hd: [3, 16],
            LF: { l1: 3, l2: 2.5, w0: 2, w1: 2, w2: 2, bend: 1, hoof: ['#1e1a20', 2, 1] },
            LH: { l1: 3, l2: 3, w0: 2, w1: 2, w2: 2, bend: 1, hoof: ['#1e1a20', 2, 1] },
            legR: c => c.R2,
            body(m, cx, b) { woolBody(m, [[cx, 12 + b, 7.5, 0.85], [cx - 5, 9 + b, 3.4], [cx, 7.5 + b, 3.6], [cx + 5, 9 + b, 3.4], [cx - 5.5, 14 + b, 3.2], [cx + 5.5, 14 + b, 3.2], [cx, 16 + b, 3]]); },
            col: woolCol,
            head(B, c, cx, b) { B.map(SHEEP_HB, cx - 5, 3 + b, c.P); }
        }
    });

    /* =====================================================================
       CERVO — esguio, patas longas e finas, pescoço erguido, orelhas grandes,
       galhada ramificada, rabo branco, pintas claras
       ===================================================================== */
    const DEER_H = M(`
|...6.6.....|
|..6..6.6...|
|...6.66....|
|.....6.....|
|..aa.6.....|
|.aCCaaa....|
|..aaCCCa...|
|...aCeCCaa.|
|...aCCCCCCz|
|....acCqqa.|
|.....aqa...|`);
    const DEER_HA = M(`
|...........|
|...........|
|...........|
|...........|
|...6.6.....|
|..6..6.6...|
|...6.66....|
|..aa.6.....|
|.aCCaaa....|
|..aaCCCaa..|
|...aCeCCCCz|
|....acCqqa.|`);
    const DEER_HF = M(`
|6..6...6..6|
|.6.6...6.6.|
|..66...66..|
|aa.6aaa6.aa|
|aCCaCCCaCCa|
|.aaCCCCCaa.|
|...CeCeC...|
|...aCCCa...|
|....qzq....|`);
    const DEER_HB = M(`
|6..6...6..6|
|.6.6...6.6.|
|..66...66..|
|aa.6aaa6.aa|
|aCCaCCCaCCa|
|.aaCCCCCaa.|
|...aCCCa...|`);
    const deerX = { '6': '#d8c49a', z: '#1a1010' };
    SP.deer = animal({
        cw: 40, ch: 40, w: 46, S: 6, lift: 3, lunge: 2, dip: 3, extra: deerX,
        side: {
            F: [26, 25], Hd: [13, 24],
            LF: { l1: 6, l2: 6, w0: 3, w1: 2, w2: 2, bend: -1, hoof: ['#2a1c14', 2, 1] },
            LH: { l1: 6, l2: 6.5, w0: 3, w1: 2, w2: 2, bend: 1, hoof: ['#2a1c14', 2, 1] },
            body(m, lu, b) { m.ell(13, 20 + b, 5, 4.6); m.ell(13, 23 + b, 3.5, 3); m.ell(19.5, 20 + b, 7, 4); m.ell(25 + lu, 20 + b, 4.5, 4.8); m.cap(26 + lu, 18 + b, 3.2, 29 + lu, 11 + b, 2.4); },
            col(x, y, col, up, dn, lu, b, c) { if (dn <= 1 && up > 1) return c.R2[2]; if (up > 1 && x > 11 && x < 24 && y < 20 + b && hash2(x, y - b) > 0.86) return '#fbf3e0'; },
            tail(B, c, b) { B.rect(7, 17 + b, 2, 2, '#fbf3e0'); B.set(8, 16 + b, c.R1[2]); },
            head(B, c, lu, b, dip) { B.map(c.a > 0.3 ? DEER_HA : DEER_H, 25 + lu, 1 + b + (c.a > 0.3 ? 2 : 0), c.P); }
        },
        front: {
            F: [2.5, 25], Hd: [4.5, 24],
            LF: { l1: 6, l2: 6, w0: 3, w1: 2, w2: 2, bend: -1, hoof: ['#2a1c14', 2, 1] },
            LH: { l1: 6, l2: 6, w0: 2, w1: 2, w2: 2, bend: -1, hoof: ['#2a1c14', 2, 1] },
            body(m, cx, b) { m.ell(cx, 21 + b, 5.5, 5); m.cap(cx, 18 + b, 3, cx, 12 + b, 2.5); },
            col(x, y, col, up, dn, cx, b, c) { if (abs(x + 0.5 - cx) < 2 && y > 13 + b) return c.R2[2]; },
            head(B, c, cx, b, dip) { B.map(DEER_HF, cx - 5, 3 + b + dip * 2, c.P); }
        },
        back: {
            F: [4.5, 24], Hd: [2.5, 25],
            LF: { l1: 6, l2: 6, w0: 2, w1: 2, w2: 2, bend: 1, hoof: ['#2a1c14', 2, 1] },
            LH: { l1: 6, l2: 6, w0: 3, w1: 2, w2: 2, bend: 1, hoof: ['#2a1c14', 2, 1] },
            body(m, cx, b) { m.ell(cx, 21 + b, 5.5, 5); m.cap(cx, 18 + b, 3, cx, 12 + b, 2.5); },
            tail(B, c, cx, b) { B.rect(cx - 1, 18 + b, 2, 3, '#fbf3e0'); },
            head(B, c, cx, b) { B.map(DEER_HB, cx - 5, 3 + b, c.P); }
        }
    });

    /* =====================================================================
       RATO — corpo em gota, focinho fino com bigode, orelhas redondas, rabo pelado comprido
       ===================================================================== */
    const RAT_H = M(`
|.11....|
|1221...|
|a11Caa.|
|aCeCCCa|
|.aCCCC1|
|..aaa..|`);
    const RAT_HA = M(`
|.11....|
|1221...|
|a11Caa.|
|aCrCCCa|
|.aCCw.1|
|..aaw..|`);
    const RAT_HF = M(`
|11...11|
|121.121|
|.aCCCa.|
|aCeCeCa|
|.aC1Ca.|
|..aaa..|`);
    const RAT_HB = M(`
|11...11|
|121.121|
|.aCCCa.|
|.aCCCa.|`);
    const ratX = { '1': '#e8a0a8', '2': '#b86878', r: '#c02a2a' };
    SP.rat = animal({
        cw: 26, ch: 15, w: 30, S: 3, lift: 1, lunge: 2, extra: ratX,
        side: {
            F: [16, 10], Hd: [9, 10],
            LF: { l1: 1.6, l2: 1.6, w0: 2, w1: 1, w2: 1, bend: -1, paw: '#e8a0a8' },
            LH: { l1: 1.8, l2: 1.6, w0: 2, w1: 1, w2: 1, bend: 1, paw: '#e8a0a8' },
            body(m, lu, b) { m.ell(10, 8.5 + b, 4.5, 3.6); m.ell(15 + lu * 0.5, 8.5 + b, 3.6, 3); },
            col(x, y, col, up, dn, lu, b, c) { if (dn === 0 && up > 1) return c.R2[1]; },
            tail(B, c, b) { const s = rnd(c.g.sway); B.line(6, 10 + b, 3, 11, '#d890a0'); B.line(3, 11, 0, 10 + s, '#d890a0'); },
            head(B, c, lu, b, dip) { B.map(c.a > 0.3 ? RAT_HA : RAT_H, 17 + lu, 4 + b + dip, c.P); }
        },
        front: {
            F: [2, 10], Hd: [3.5, 10],
            LF: { l1: 1.6, l2: 1.6, w0: 2, w1: 1, w2: 1, bend: -1, paw: '#e8a0a8' },
            LH: { l1: 1.6, l2: 1.6, w0: 1, w1: 1, w2: 1, bend: -1, paw: '#e8a0a8' },
            body(m, cx, b) { m.ell(cx, 9 + b, 4.5, 3.5); },
            head(B, c, cx, b, dip) { B.map(RAT_HF, cx - 4, 3 + b + dip, c.P); }
        },
        back: {
            F: [3.5, 10], Hd: [2, 10],
            LF: { l1: 1.6, l2: 1.6, w0: 1, w1: 1, w2: 1, bend: 1, paw: '#e8a0a8' },
            LH: { l1: 1.6, l2: 1.6, w0: 2, w1: 1, w2: 1, bend: 1, paw: '#e8a0a8' },
            body(m, cx, b) { m.ell(cx, 9 + b, 4.5, 3.5); },
            tail(B, c, cx, b) { B.line(cx, 11 + b, cx + 1, 14, '#d890a0'); },
            head(B, c, cx, b) { B.map(RAT_HB, cx - 4, 4 + b, c.P); }
        }
    });


    /* =====================================================================
       DRAGÃO (adulto e filhote) — ref.: dragões ocidentais de RPG 16-bit:
       pescoço em S, chifres varrendo para trás, asas de morcego com dedos e
       membrana recortada entre eles, cauda afinando com ponta de lança,
       barriga em placas, espinhos no dorso, patas traseiras fortes com garras.
       Sem "dentes quadrados": só duas presas finas quando abre a boca.
       ===================================================================== */
    Mask.prototype.tri = function (ax, ay, bx, by, cx, cy) {
        const x0 = Math.floor(Math.min(ax, bx, cx)), x1 = Math.ceil(Math.max(ax, bx, cx)), y0 = Math.floor(Math.min(ay, by, cy)), y1 = Math.ceil(Math.max(ay, by, cy));
        const s = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const px = x + 0.5, py = y + 0.5, d1 = s(px, py, ax, ay, bx, by), d2 = s(px, py, bx, by, cx, cy), d3 = s(px, py, cx, cy, ax, ay);
            if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) this.px(x, y);
        }
        return this;
    };
    Mask.prototype.clr = function (cx, cy, r) { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r && x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = 0; } return this; };

    const DRG_H = M(`
|666.................|
|.6677...............|
|..66677....aaa......|
|....a777aaCCCCa.....|
|...aCCCCCCCCCCCaa...|
|..aCCCCCYYeaCCCCCaa.|
|.accccccccccccccccca|
|aacccccccccccccccczC|
|.accccccccccccccccca|
|.aacqqqqqqqqqqqqqqa.|
|...aqqqqqqqqqqaaa...|
|....aaaaaaaaaa......|`);
    const DRG_HA = M(`
|666.................|
|.6677...............|
|..66677....aaa......|
|....a777aaCCCCa.....|
|...aCCCCCCCCCCCaa...|
|..aCCCCCRReaCCCCCaaz|
|.acccccccccccccccccC|
|aaccccccccccccccccwa|
|.aCcccrrrrrrrrrr....|
|.aacqrrrrrrrrrr.....|
|...aqqrrrrrrrrrw....|
|....aqqqqqqqqqqqqa..|
|.....aaaaaaaaaaaa...|`);
    const WHL_H = M(`
|6.........|
|.67..aa...|
|..67aCCa..|
|.aCCCCCCa.|
|aCCYeCCCCa|
|aCCCCCCCCz|
|.acqqqqqqa|
|..aaaaaa..|`);
    const WHL_HA = M(`
|6.........|
|.67..aa...|
|..67aCCa..|
|.aCCCCCCa.|
|aCCReCCCCz|
|aCCCCCCCwa|
|.acrrrrr..|
|..aqqqqw..|
|...aaaaa..|`);

    function drakeDraw(B, c, k, big) {
        const { st, R1, R2, F1, gy, a } = c;
        const K = v => v * k, oy = big ? 15 : 9;
        const t = st.t || 0, fi = Math.floor(t * (big ? 5 : 7)) % 6, flap = cos(fi / 6 * PI * 2);   // 6 quadros de batida: 1 (alto) .. -1 (baixo)
        const g = c.g, b = g.bob, lu = rnd(a * K(3));
        const MEM = PX.ramp(PX.mix(st.c1, st.c2, 0.45)), MEMf = PX.ramp(MEM[1]);
        const Y = (v) => K(v) + oy + b;
        // ---- asa (S = ombro) ----
        function wing(dx, dy, Rb, Rm) {
            const kk = flap, X = v => K(v) + dx + lu * 0.4, YY = v => Y(v) + dy;
            const S = [X(42), YY(26)], E = [X(39), YY(17 - 2 * kk)], Wr = [X(32), YY(8 - 6 * kk)];
            const tips = [[X(17), YY(1 - 8 * kk)], [X(12), YY(10 - 5 * kk)], [X(14), YY(19 - 2 * kk)], [X(20), YY(25)]], H = [X(30), YY(28)];
            const m = c.mask();
            const pts = [...tips, H];
            for (let i = 0; i < pts.length - 1; i++) m.tri(Wr[0], Wr[1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
            m.tri(Wr[0], Wr[1], H[0], H[1], S[0], S[1]); m.tri(Wr[0], Wr[1], S[0], S[1], E[0], E[1]);
            for (let i = 0; i < pts.length - 1; i++) {   // recorte entre os dedos
                const p = pts[i], q = pts[i + 1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, L = hyp(q[0] - p[0], q[1] - p[1]);
                const vx = mx - Wr[0], vy = my - Wr[1], vl = hyp(vx, vy) || 1;
                m.clr(mx + vx / vl * L * 0.18, my + vy / vl * L * 0.18, L * 0.36);
            }
            for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.has(x, y)) B.set(x, y, !m.has(x, y - 1) || !m.has(x - 1, y) ? Rm[1] : !m.has(x, y + 1) ? Rm[3] : Rm[2]);
            // ossos: braço grosso, dedos finos
            const bm = c.mask(); bm.seg(S[0], S[1], K(3), E[0], E[1], K(2.4)); bm.seg(E[0], E[1], K(2.4), Wr[0], Wr[1], K(2));
            paintLeg(B, bm, Rb);
            tips.forEach(tp => B.line(Wr[0], Wr[1], tp[0], tp[1], Rb[1]));
            B.set(rnd(Wr[0]), rnd(Wr[1]) - 1, '#efe6cf'); B.set(rnd(Wr[0]) - 1, rnd(Wr[1]) - 1, '#efe6cf');
        }
        const LF = { l1: K(4.5), l2: K(4), w0: K(4.5), w1: K(3), w2: K(2.6), bend: -1, paw: '#efe6cf' };
        const LH = { l1: K(5), l2: K(4.5), w0: K(5), w1: K(3), w2: K(3), bend: 1, paw: '#efe6cf' };
        const hipX = K(28), hipY = Y(36), shX = K(46) + lu, shY = Y(35);
        // asa de longe + patas de longe
        wing(K(4), -K(2), F1, MEMf);
        leg(B, c.W, c.H, hipX + 2, hipY, hipX + 2 + g.fh[0] * k, gy, g.fh[1], LH, F1);
        leg(B, c.W, c.H, shX + 2, shY, shX + 1 + g.ff[0] * k, gy, g.ff[1], LF, F1);
        // cauda
        const sw = g.sway * K(1.2) + sin(fi / 6 * PI * 2) * K(0.8);
        const tail = [[K(22), Y(31), K(5)], [K(14), Y(34), K(3.6)], [K(8), Y(35) + sw * 0.4, K(2.6)], [K(3.5), Y(33) + sw, K(1.7)]];
        const tm = c.mask().chain(tail);
        paint(B, tm, R1, { fn: (x, y, col, up, dn) => dn === 0 ? R2[1] : null });
        // ponta de lança
        const tx = K(3.5), ty = Y(33) + sw; const sp = c.mask().tri(tx, ty - K(2.6), tx, ty + K(2.6), tx - K(3.2), ty).tri(tx, ty - K(2.2), tx, ty + K(2.2), tx + K(2), ty); paint(B, sp, R2);
        // corpo
        const m = c.mask();
        m.ell(K(28), Y(32), K(8), K(7)); m.ell(K(28), Y(36), K(6.5), K(6)); m.ell(K(37) + lu * 0.5, Y(32), K(10), K(7.5)); m.ell(K(46) + lu, Y(31), K(7), K(7.5)); m.ell(K(47) + lu, Y(35), K(4), K(3.5));
        const neck = big ? [[K(48) + lu, Y(28), K(5.5)], [K(53) + lu, Y(23), K(4.2)], [K(54) + lu, Y(18), K(3.6)], [K(57) + lu, Y(14) + (a > 0.3 ? 2 : 0), K(3.2)]]
                         : [[K(48) + lu, Y(28), K(5.5)], [K(52) + lu, Y(23), K(4.6)], [K(55) + lu, Y(20) + (a > 0.3 ? 1 : 0), K(4.2)]];
        m.chain(neck);
        paint(B, m, R1, { fn: (x, y, col, up, dn) => {
            if (dn <= 1 && up > 2 && x > K(30) && x < K(56) + lu) return dn === 0 ? R2[1] : ((x + (y & 1) * 2) % 4 === 0 ? R2[1] : R2[2]);   // placas da barriga
            if (up === 1) return R1[3];
            if (up > 1 && dn > 2 && ((y - b) % 3 === 0) && ((x + ((y - b) % 6 === 0 ? 2 : 0)) % 4 === 0)) return PX.mix(R1[2], R1[1], 0.55);   // escamas
        } });
        // espinhos do dorso (da nuca ao rabo)
        const spine = c.mask();
        for (let x = K(18); x < K(52); x += Math.max(2, K(3))) {
            let y = 0; const xx = rnd(x + (x > K(33) ? lu : 0)); while (y < c.H && !m.has(xx, y) && !tm.has(xx, y)) y++;
            if (y >= c.H - 1) continue; const h = K(2.2); spine.tri(xx - K(1.2), y + 1, xx + K(1.2), y + 1, xx - K(0.6), y - h);
        }
        paint(B, spine, R2, { top: 0 });
        // patas de perto (garras claras)
        leg(B, c.W, c.H, hipX, hipY, hipX + g.nh[0] * k, gy, g.nh[1], LH, R1);
        leg(B, c.W, c.H, shX, shY, shX - 1 + g.nf[0] * k, gy, g.nf[1], LF, R1);
        // cabeça
        const hd = neck[neck.length - 1], HM = big ? (a > 0.3 ? DRG_HA : DRG_H) : (a > 0.3 ? WHL_HA : WHL_H);
        const hx = rnd(hd[0] - (big ? 7 : 3)), hy = rnd(hd[1] - (big ? 7 : 4));
        B.map(HM, hx, hy, c.P);
        // fogo
        if (a > 0.3) {
            const fr = ['#fff6c0', '#ffd23a', '#ff8a2a', '#ff4a1a', '#b8281a'], mx = hx + HM[0].length, my = hy + (big ? 8 : 6), n = big ? 16 : 9;
            for (let i = 0; i < n; i++) { const sp2 = 1 + i * 0.35; for (let j = -sp2; j <= sp2; j++) { const d = abs(j) / sp2, fl2 = hash2(i + fi, rnd(j)); if (fl2 > 0.88 && i > 3) continue; const ci = Math.min(4, Math.floor(d * 3 + i / n * 2 + fl2 * 0.6)); B.set(mx + i, rnd(my + j + i * 0.15), fr[ci]); } }
        }
        // asa de perto
        wing(0, 0, R1, MEM);
    }
    const drgX = { Y: '#ffd23a', R: '#ff6a2a', z: '#1a1014', w: '#f4ecd8', r: '#5a1018', '6': '#efe6cf', '7': '#b8ab88' };
    SP.dragon = beast({ cw: 80, ch: 62, w: 150, S: 7, lift: 3, sideOnly: true, extra: drgX, side(B, c) { drakeDraw(B, c, 1, true); } });
    SP.whelp = beast({ cw: 50, ch: 40, w: 72, S: 4, lift: 2, sideOnly: true, extra: drgX, side(B, c) { drakeDraw(B, c, 0.62, false); } });

    PX.Beast = { Mask, paint, paintLeg, leg, ik, foot, stride, beast };
})(typeof window !== 'undefined' ? window : globalThis);
