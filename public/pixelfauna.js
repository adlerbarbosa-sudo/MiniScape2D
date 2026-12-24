/* ============================================================
   MiniScape 2D - PIXEL ART: fauna e monstros com corpo próprio
   Bichos que antes pegavam emprestado o desenho de outro (harpia com corpo de morcego, bode com corpo de javali...).
   Mesmo contrato de pixelmob.js: SP.nome = { cw, ch, fx, fy, w, cyc, draw(B, P, st) }, perfil olhando para a DIREITA.
     st.v = variação dentro da espécie (ex.: bird: vulture, eagle, crow, gull, falcon)
     st.u = 0..11, batida das asas (D.flap = batidas por segundo)
   Quem usa o quê fica em mobkinds.js.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Beast || !PX.Wings) return;
    const M = PX.M, SP = PX.Mob.SP, { padded, strike, gait, depth, NW } = PX.Mob, { Mask, paint, animal, hash2 } = PX.Beast, Wg = PX.Wings;
    const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, max = Math.max, min = Math.min;
    const mask = () => new Mask(160, 160, 40, 40), biting = (a) => a >= 4 && a <= 7;
    const RED = '#5a1018', BONE = '#efe6cf';
    const tone = (c1) => { const R = PX.ramp(c1); return { C: PX.mix(R[2], R[3], 0.3), c: PX.mix(R[1], R[2], 0.35) }; };   // cabeça no mesmo tom do corpo (nos mapas, C é a cor mais clara da rampa)

    /* asas (wings.js) carimbadas no quadro. a = pose do ataque: recolhe com a asa no alto, desce no bote */
    function wings(B, st, sx, sy, o) {
        const a = st.act | 0, u = a ? (a < 4 ? 0.02 : a < 6 ? 0.3 : a < 8 ? 0.45 : 0.8) : st.u / 12, side = st.view === 'side', R = o.R, S = Math.ceil(R * 1.35) + 4, g = o.gap || 0;
        [-1, 1].forEach((s) => {
            if (o.only && o.only !== s) return;
            const L = Wg.layer({ kind: o.kind, view: st.view, side: s, far: side && s < 0, u, mode: o.mode || 'fly', R, c1: o.c1, c2: o.c2, pitch: o.pitch || 0, amp: o.amp, w: S * 2, h: S * 2, sx: S, sy: S });
            Wg.stamp(B, L, rnd(sx + (side ? (s < 0 ? 1 : 0) : s * g)) - S, rnd(sy) - S);
        });
    }

    /* =====================================================================
       AVES — corpo em gota, cauda em leque, bico e asas de pena
       vulture: careca com colar branco · eagle: cabeça branca · crow · gull · falcon
       ===================================================================== */
    const BIRD = {
        vulture: { R: 17, hd: 2.4, hc: '#d89a8a', beak: ['#d8c49a', '#8a7450'], hook: 1, ruff: '#efe8da', neck: 1, leg: '#a89a8a' },
        eagle: { R: 17, hd: 2.9, hc: 'c2', beak: ['#f2b83a', '#b8781a'], hook: 1, leg: '#e8a82a', tail: 'c2' },
        crow: { R: 14, hd: 2.8, beak: ['#5a5a66', '#34343e'], leg: '#3a3a44', eye: '#e8402a' },
        gull: { R: 15, hd: 2.8, beak: ['#f2b33a', '#d8522a'], leg: '#f0a040', wing: '#a8b4c0', tip: '#2a2e36' },
        falcon: { R: 15, hd: 2.8, beak: ['#4a5058', '#2e3238'], hook: 1, leg: '#f1c40f', cap: '#4a5a78', bars: 1, tip: '#4a5a78' }
    };
    SP.bird = padded({
        cw: 34, ch: 26, fx: 17, fy: 25, w: 42, fly: 13, flap: 1.6, nowalk: true, cyc: { walk: 24, run: 32 }, draw(B, P, st) {
            const V = BIRD[st.v] || BIRD.eagle, R = PX.ramp(st.c1), R2 = PX.ramp(st.c2), a = st.act | 0, side = st.view === 'side', back = st.view === 'back';
            const s = strike(a, [-3, -4], [6, 4], [8, 7]), [ox, oy] = depth(st, s[0]), bob = a ? 0 : -cos(st.u / 12 * TAU) * 1.2, cx = 17 + ox, cy = 14 + s[1] + oy + bob;
            const HC = PX.ramp(V.hc === 'c2' ? st.c2 : V.hc || st.c1), W = { kind: 'feather', R: V.R, c1: V.wing || st.c1, c2: V.tip || PX.ramp(st.c1)[1], amp: 0.85 }, open = biting(a), eye = V.eye || P.e, TC = PX.ramp(V.tail === 'c2' ? st.c2 : st.c1);
            const claw = (x, y, d) => { B.line(x, y, x + d * 0.6, y + 3, V.leg); [-1, 0, 1].forEach((i) => B.set(rnd(x + d * 0.6 + i), rnd(y + 4), i ? P.e : V.leg)); };
            if (side) {
                wings(B, st, cx + 1, cy - 1.5, Object.assign({ only: -1 }, W));
                const t = mask(); t.tri(cx - 5, cy - 1, cx - 13, cy + 1, cx - 12, cy + 5).tri(cx - 5, cy - 1, cx - 12, cy + 5, cx - 5, cy + 3); paint(B, t, TC, { fn: (x, y, c) => (x < cx - 11 ? TC[0] : (x + y * 2) % 4 === 0 ? TC[1] : c) });
                if (open) { claw(cx + 2, cy + 3, 5); claw(cx, cy + 3, 4); } else { B.line(cx - 3, cy + 4, cx - 6, cy + 4, V.leg); B.set(rnd(cx - 7), rnd(cy + 4), P.e); }
                const m = mask().ell(cx - 1, cy + 0.5, 7, 3.7).ell(cx + 3, cy + 0.6, 4, 3.6); if (!V.neck) m.cap(cx + 4, cy - 0.5, 3, cx + 7.5, cy - 3, 2.4);
                paint(B, m, R, { fn: (x, y, c, up, dn) => V.bars && y > cy ? (y & 1 && x & 1 ? R[0] : R[3]) : st.v === 'gull' ? c : dn === 1 ? R[1] : (x * 3 + y * 5) % 11 === 0 ? R[1] : c });
                const hx = cx + (V.neck ? 11 : 8.5), hy = cy - (V.neck ? 3 : 3.6) + (open ? 1.5 : 0);
                if (V.neck) { paint(B, mask().cap(cx + 6, cy - 1, 1.8, hx - 0.5, hy, 1.4), HC); paint(B, mask().ell(cx + 5.5, cy - 0.5, 2.4, 3.2), PX.ramp(V.ruff)); }
                paint(B, mask().ell(hx, hy, V.hd, V.hd - 0.2), HC); if (V.cap) { B.rect(rnd(hx - 2), rnd(hy - 3), 4, 2, V.cap); B.set(rnd(hx), rnd(hy + 1), V.cap); }
                const X = rnd(hx + V.hd - 0.5), Y = rnd(hy); B.rect(X, Y - 1, 3, 1, V.beak[0]); B.rect(X, Y, V.hook ? 4 : 5, 1, V.beak[0]); if (V.hook) { B.set(X + 3, Y + 1, V.beak[1]); B.set(X + 3, Y + 2, open ? null : V.beak[1]); } B.rect(X, Y + (open ? 3 : 1), 3, 1, V.beak[1]); if (open) B.rect(X, Y + 1, 2, 2, RED);
                B.set(X - 2, Y - 1, eye); B.set(X - 3, Y - 2, HC[1]);
                wings(B, st, cx + 1, cy - 1, Object.assign({ only: 1 }, W));
            } else {
                if (!back) wings(B, st, cx, cy - 1, Object.assign({ gap: 3 }, W));
                const t = mask().tri(cx - 2, cy + 2, cx + 2, cy + 2, cx - 4, cy + (back ? 9 : 7)).tri(cx + 2, cy + 2, cx - 4, cy + (back ? 9 : 7), cx + 4, cy + (back ? 9 : 7)); if (!back) paint(B, t, PX.ramp(TC[1]));
                const head = (hy) => {
                    if (V.ruff) paint(B, mask().ell(cx, hy + 3, 3.8, 1.8), PX.ramp(V.ruff)); paint(B, mask().ell(cx, hy, V.hd + 0.2, V.hd), HC); const X = rnd(cx), Y = rnd(hy); if (V.cap) B.rect(X - 2, Y - 3, 4, back ? 4 : 2, V.cap);
                    if (!back) { B.set(X - 2, Y - 1, eye); B.set(X + 1, Y - 1, eye); B.rect(X - 1, Y, 2, 2, V.beak[0]); if (open) B.rect(X - 1, Y + 2, 2, 1, RED); B.rect(X - 1, Y + (open ? 3 : 2), V.hook ? 1 : 2, 1, V.beak[1]); }
                };
                if (back) head(cy - 5); const m = mask().ell(cx, cy, 4.6, 4.6); paint(B, m, R, { fn: (x, y, c) => (V.bars && !back ? (y & 1 && x & 1 ? R[0] : R[3]) : (x * 3 + y * 5) % 9 === 0 ? R[1] : c) });
                if (back) { paint(B, t, TC, { fn: (x, y, c) => (y > cy + 7 ? TC[0] : (x & 1) ? TC[1] : c) }); wings(B, st, cx, cy - 1.5, Object.assign({ gap: 2 }, W)); } else head(cy - 4.6);
                if (!back) { claw(cx - 2, cy + 4 + (open ? 1 : 0), 0); claw(cx + 2, cy + 4 + (open ? 1 : 0), 0); }
            }
        }
    }, [14, 16, 20, 12]);

    /* =====================================================================
       HARPIA — mulher-pássaro: rosto e tronco de gente, cabelo solto, asas no lugar
       dos braços, quadril de penas e pernas de ave com garras
       ===================================================================== */
    const HARPY_F = M(`
|....hhHhh....|
|..hHHHhhhhh..|
|.hHHhhhhhhhg.|
|.hhSSSSSShhg.|
|.hhSSSSSskhg.|
|.hSeeSSeeshg.|
|.hhSYSSYskhg.|
|.hhSSSSsskhg.|
|.hg.sSrsk.hg.|
|hhg..sSk..hgg|
|hg.CSSSSsc.hg|
|.g.CCSSscc.g.|
|...CCCcccc...|
|...aCCcCca...|
|....SSSsk....|
|....SSSsk....|
|...CCCCCcc...|
|..CCcCCcCcc..|
|..CcCCcCCca..|
|..acCaaCcca..|
|...aca.aca...|`);
    const HARPY_B = M(`
|....hhHhh....|
|..hHHHhhhhh..|
|.hHHhhhhhhhg.|
|.hHhhhhhhhhg.|
|.hhhhHhhhhhg.|
|.hhhHhhhhhhg.|
|.hhhhhhhhghg.|
|.hhhhhhhhghg.|
|hhghhhhhghhg.|
|hhghhhghhghgg|
|hg.hhhghhg.hg|
|.g.ghhghhg.g.|
|...aghhgca...|
|...accgcca...|
|....SSSsk....|
|....SSSsk....|
|...CCCCCcc...|
|..CCcCCcCcc..|
|..CcCCcCCca..|
|..accCccCca..|
|...acccca....|`);
    const HARPY_S = M(`
|....hhHhh....|
|..hhHHHhhh...|
|.hhHHhhhhhh..|
|hhhhhhSSSSS..|
|hhhhhSSSSSS..|
|hhhhhSSSeSS..|
|hhghhSSSYSSs.|
|.hhghsSSSSS..|
|hhghh.sSSr...|
|hghhg..Ss....|
|gh.hCCSSS....|
|.g.CCCCSSc...|
|...CCCCCCCc..|
|...aCCCCCc...|
|....SSSSk....|
|....SSSk.....|
|...CCCCCc....|
|..CCcCCccc...|
|..CcCCcCca...|
|..accCcca....|
|...acca......|`);
    SP.harpy = padded({
        cw: 30, ch: 34, fx: 15, fy: 33, w: 44, fly: 9, flap: 1.25, nowalk: true, cyc: { walk: 24, run: 32 }, draw(B, P0, st) {
            const ice = st.v === 'ice', a = st.act | 0, side = st.view === 'side', back = st.view === 'back', s = strike(a, [-3, -3, 0], [5, 0, 1], [7, 3, 1]), [ox, oy] = depth(st, s[0]), bob = a ? 0 : -cos(st.u / 12 * TAU) * 1.3;
            const P = PX.pal({ skin: ice ? '#cfdcf0' : '#e2ae86', hair: ice ? '#5a7ab0' : PX.mix(st.c1, '#1a1018', 0.62), c1: st.c1, c2: st.c2, extra: { Y: ice ? '#3ad0ff' : '#ffc83a' } }), R = PX.ramp(st.c1), x = rnd(8.5 + ox), y = rnd(3 + s[1] + oy + bob), leg = ice ? '#7a9ac8' : '#e0a030', legD = PX.ramp(leg)[1], grab = biting(a);
            const W = { kind: 'feather', R: 19, c1: st.c1, c2: st.c2, pitch: 1, mode: 'fly', amp: 1.1 };
            const talon = (x0, y0, x1, y1, c) => { B.line(x0, y0, x1, y1, c); B.line(x0 + 1, y0, x1 + 1, y1, c); const X = rnd(x1), Y = rnd(y1); [[-2, 1], [0, 2], [2, 1]].forEach((q) => { B.line(X, Y, X + q[0], Y + q[1], c); B.set(X + q[0] + (q[0] > 0 ? 1 : q[0] < 0 ? -1 : 0), Y + q[1] + 1, BONE); }); };
            const tail = () => paint(B, side ? mask().tri(x + 3, y + 17, x - 5, y + 24, x - 1, y + 27).tri(x + 3, y + 17, x - 1, y + 27, x + 6, y + 20) : mask().tri(x + 6, y + 17, x + 2, y + 27, x + 11, y + 27), PX.ramp(R[back ? 2 : 1]), { fn: (X, Y, c) => (Y > y + 25 ? P.p : (X & 1) ? c : null) });
            if (side) {
                wings(B, st, x + 5, y + 12, Object.assign({ only: -1 }, W)); tail();
                if (grab) { talon(x + 6, y + 19, x + 14, y + 20, legD); talon(x + 5, y + 20, x + 12, y + 24, leg); } else { talon(x + 6, y + 20, x + 5, y + 26, legD); talon(x + 4, y + 20, x + 2, y + 27, leg); }
                B.map(HARPY_S, x, y, P); if (grab) { B.rect(x + 8, y + 8, 2, 2, RED); }
                wings(B, st, x + 4, y + 12, Object.assign({ only: 1 }, W));
            } else {
                if (!back) { wings(B, st, x + 6.5, y + 12, Object.assign({ gap: 3 }, W)); tail(); }
                const d = grab ? 2 : 0; talon(x + 4, y + 20, x + 3 - d, y + 26 + d, leg); talon(x + 8, y + 20, x + 8 + d, y + 26 + d, legD);
                B.map(back ? HARPY_B : HARPY_F, x, y, P); if (grab && !back) B.rect(x + 6, y + 8, 2, 2, RED);
                if (back) { tail(); wings(B, st, x + 6.5, y + 12, Object.assign({ gap: 2 }, W)); }
            }
        }
    }, [16, 16, 22, 10]);

    /* =====================================================================
       GÁRGULA — demônio de pedra agachado: chifres, focinho curto, asas de morcego,
       garras no chão, cauda com ponta, rachaduras e musgo
       ===================================================================== */
    const GARG_S = M(`
|.w..........|
|.ww.........|
|..wwu.......|
|...uCCCC....|
|a..CCCCCCa..|
|aCCCCCaaCCa.|
|.aCCCCRYCCCa|
|..cCCCCCCCCC|
|..ccCCcCCCaa|
|...ccwqqwqw.|
|....ccccc...|`);
    const GARG_F = M(`
|w..........w|
|ww........ww|
|.wu.CCCC.uw.|
|..uCCCCCCu..|
|a.CCCCCCcc.a|
|aCCaaCCaacca|
|.aCRYCCYRca.|
|..CCCaaCcc..|
|..CCaCCacc..|
|..cwqqqqwc..|
|...cccccc...|`);
    const GARG_B = M(`
|w..........w|
|ww........ww|
|.wu.CCCC.uw.|
|..uCCCCCCu..|
|a.CCCCCCcc.a|
|aCCCCCCcccca|
|.aCCCCCccca.|
|..CCCCCccc..|
|..cCCCcccc..|
|...cccccc...|`);
    SP.gargoyle = padded({
        cw: 38, ch: 34, fx: 19, fy: 33, w: 50, flap: 0.35, cyc: { walk: 8 / 0.62, run: 12 / 0.52 }, draw(B, P0, st) {
            const R = PX.ramp(st.c1), F = PX.ramp(R[1]), a = st.act | 0, side = st.view === 'side', back = st.view === 'back', walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 12 : 8, duty = st.run ? 0.52 : 0.62;
            const s = strike(a, [-3, 1.5, 0, -6], [5, -3, 6, -2], [7, 0.5, 8, 4]), bob = (walk ? cos(4 * PI * t) * 0.7 : 0) + s[1], P = PX.pal({ c1: st.c1, c2: R[0], extra: { w: '#c8c2b4', u: '#8a8478', R: PX.ramp(st.c2)[2], Y: PX.ramp(st.c2)[3] } });
            const g1 = walk ? gait(t, S, 3, duty) : [2, 0], g2 = walk ? gait(t + 0.5, S, 3, duty) : [-2, 0], W = { kind: 'dragon', R: 21, c1: R[1], c2: st.c1, pitch: 1, mode: a ? 'fly' : 'idle' };
            const stone = (x, y, c, up) => (up > 0 && hash2(x, y) > 0.93 ? '#5f7a4a' : hash2(x * 3, y + 7) > 0.9 ? R[1] : c);   // musgo e lascas
            const foot = (x, y, C) => { x = rnd(x); y = rnd(y); B.rect(x - 2, y - 1, 5, 2, C[2]); B.rect(x - 2, y - 1, 5, 1, C[3]); [-2, 0, 2].forEach((i) => B.set(x + i + 1, y + 1, '#d8d2c4')); };
            if (side) {
                const cx = 15 + s[0], y0 = 0 + bob, leg = (g, dx, C) => { const fx = 15 + dx + g[0] + (a ? s[0] * 0.3 : 0), fy = 31 - g[1], hx = cx - 1 + dx * 0.5, hy = 22 + y0; const m = mask().cap(hx, hy, 4, hx + 5, hy + 2.5, 2.6); m.seg(hx + 5, hy + 2, 4, fx - 1, fy - 3, 3); m.seg(fx - 1, fy - 3, 3, fx, fy - 1, 3); paint(B, m, C, { fn: stone }); foot(fx + 1, fy, C); };
                const arm = (dx, C, sw) => { const sx = cx + 8 + dx, sy = 14 + y0, hx = sx + 3 + sw + s[2], hy = a ? 24 + s[3] + y0 : 28 - abs(sw) * 0.3, m = mask().seg(sx, sy, 5, (sx + hx) / 2 + (a > 3 ? 0 : -2), (sy + hy) / 2, 4).seg((sx + hx) / 2 + (a > 3 ? 0 : -2), (sy + hy) / 2, 4, hx, hy, 3); paint(B, m, C, { fn: stone }); foot(hx + 1, hy + 1, C); };
                wings(B, st, cx + 5, 12 + y0, Object.assign({ only: -1 }, W));
                const tl = mask().chain([[cx - 3, 24 + y0, 2.4], [cx - 9, 28, 1.7], [cx - 13, 26, 1.2], [cx - 14, 22 + (walk ? sin(t * TAU) : 0), 0.9]]); paint(B, tl, F); paint(B, mask().tri(cx - 17, 22, cx - 11, 22, cx - 14, 17), R);
                arm(1, F, walk ? -cos(TAU * t) * 3 : 1.5); leg(g2, 2, F);
                paint(B, mask().ell(cx, 21 + y0, 6, 5.5).cap(cx + 1, 19 + y0, 5.5, cx + 8, 14 + y0, 5), R, { fn: stone }); B.line(cx + 2, 17 + y0, cx + 5, 21 + y0, R[0]); B.line(cx + 5, 21 + y0, cx + 4, 23 + y0, R[0]);
                leg(g1, 0, R); wings(B, st, cx + 3, 12 + y0, Object.assign({ only: 1 }, W)); arm(0, R, walk ? cos(TAU * t) * 3 : 0);
                const hx = rnd(cx + 9 + s[2] * 0.3), hy = rnd(4 + y0 + (biting(a) ? 1 : 0)); B.map(GARG_S, hx, hy, P); if (biting(a)) { B.rect(hx + 6, hy + 9, 5, 2, RED); B.set(hx + 6, hy + 9, BONE); B.set(hx + 9, hy + 9, BONE); B.rect(hx + 5, hy + 11, 5, 1, R[1]); }
            } else {
                const sg = back ? -1 : 1, sw = walk ? sin(TAU * t) * 1 : 0, dy = s[0] * 0.45 * sg, cx = 19 + sw, y0 = bob + dy;
                const leg = (g, m0) => { const fy = 31 - g[1] + g[0] * 0.3 * sg + dy * 0.5, m = mask().cap(cx + m0 * 5, 22 + y0, 3.8, cx + m0 * 8, 25 + y0, 2.8).seg(cx + m0 * 8, 25 + y0, 4, cx + m0 * 7, fy - 1, 3); paint(B, m, R, { fn: stone }); foot(cx + m0 * 7, fy, R); };
                const arm = (m0, g) => { const up = a ? s[3] : -g * 0.3 * sg, hy = 27 + up + dy, m = mask().seg(cx + m0 * 7, 14 + y0, 5, cx + m0 * 10, 20 + y0 + up * 0.5, 4).seg(cx + m0 * 10, 20 + y0 + up * 0.5, 4, cx + m0 * (a ? 7 : 9), hy, 3); paint(B, m, m0 > 0 ? F : R, { fn: stone }); foot(cx + m0 * (a ? 7 : 9), hy + 1, m0 > 0 ? F : R); };
                const head = () => { const hy = rnd((back ? 3 : 4) + y0 + (back ? 0 : max(0, s[2]) * 0.3)); B.map(back ? GARG_B : GARG_F, rnd(cx - 6), hy, P); if (!back && biting(a)) { B.rect(rnd(cx - 3), hy + 9, 6, 3, RED); B.set(rnd(cx - 3), hy + 9, BONE); B.set(rnd(cx + 2), hy + 9, BONE); } };
                if (!back) wings(B, st, cx, 13 + y0, Object.assign({ gap: 4 }, W)); if (back) { head(); arm(-1, g1[0]); arm(1, g2[0]); }
                leg(g1, -1); leg(g2, 1); paint(B, mask().ell(cx, 20 + y0, 7, 6.5).ell(cx, 15 + y0, 8, 5), R, { fn: stone }); B.line(cx - 2, 15 + y0, cx + 1, 19 + y0, R[0]); B.line(cx + 1, 19 + y0, cx, 22 + y0, R[0]);
                if (back) { wings(B, st, cx, 13 + y0, Object.assign({ gap: 3 }, W)); paint(B, mask().chain([[cx, 23 + y0, 2.2], [cx + 3 + sw, 28, 1.6], [cx + 7 + sw * 2, 30, 1]]), F); } else { arm(-1, g1[0]); arm(1, g2[0]); head(); }
            }
        }
    }, [18, 18, 22, 8]);

    /* =====================================================================
       BODE — pelo comprido, barba, chifres grossos com anéis varrendo para trás, rabinho em pé
       ===================================================================== */
    const GOAT_H = M(`
|..77667.....|
|.76...677...|
|76.....667..|
|6.......66..|
|.....aa.66a.|
|....aCCaCCCa|
|.....aaCeCCC|
|......CCCCCz|
|......cCCqqq|
|.......cBBa.|
|.......BB...|
|.......B....|`);
    const GOAT_HA = M(`
|............|
|............|
|.....aa.....|
|..aaCCCCa...|
|.aCCCCCC766.|
|..aaCeCCC767|
|...CCCCCC.66|
|..cCCCCCa.67|
|.BBzqqca..6.|
|.B..qq...6..|`);
    const GOAT_HF = M(`
|76.........67|
|67.........76|
|.67.......76.|
|.767.....767.|
|..66aCCCa66..|
|aaaaCCCCCaaaa|
|.aCCCCCCCCCa.|
|...CeCCCeC...|
|...cCCCCCc...|
|....CCCCc....|
|....qzzqq....|
|.....BBB.....|
|.....BB......|
|......B......|`);
    const GOAT_HB = M(`
|76.........67|
|67.........76|
|.67.......76.|
|.767.....767.|
|..66aCCCa66..|
|aaaaCCCCCaaaa|
|.aCCCCCCCCCa.|
|...cCCCCcc...|`);
    const goatCol = (x, y, col, up, dn, lu, b, c) => { const R = c.R1; if (dn === 0) return (x & 1) ? R[1] : R[0]; if (dn < 3 && (x + y) % 3 === 0) return R[1]; return up > 1 && (x * 2 + y * 3) % 9 === 0 ? R[1] : null; };
    const HOOF = ['#2a2024', 2, 2];
    SP.goat = animal({
        cw: 40, ch: 34, w: 44, pad: [6, 6, 14, 5], rise: 0, S: 8, Sr: 13, lift: 3.4, bob: 0.7, k: 0.95, atk: 'butt', gz: { p: [30, 12], m: [37, 13], dx: 3, t: 0.6, cr: [4.5, 1.5], r: [4, 2.8], f: 9, b: [1, 3] }, extra: (c) => ({ '6': '#a89a80', '7': '#6e6250', z: '#2a1a18', B: PX.mix(c.c1, '#ffffff', 0.35) }),
        side: {
            F: [25.5, 19], Hd: [12, 18.5], hx: 32, neck: [26, 16, 4.4, 31, 11.5, 3],
            LF: { l: [4.4, 5.2, 3.8], w: [3, 2, 2, 2], bend: 1, top: [2.8, 1.7], hoof: HOOF }, LH: { l: [4.8, 5, 4.4], w: [3, 2, 2, 2], bend: -1, top: [3.6, 1.9], hoof: HOOF },
            body(m) { m.ell(12, 17.5, 5.2, 4.8); m.ell(18.5, 18, 7, 5); m.ell(25, 17.5, 5, 5.4); m.ell(19, 21, 8, 2.8); },
            col: goatCol, tail(B, c, dx, b) { B.line(6 + dx, 15 + b, 4 + dx, 12 + b, c.R1[2]); B.line(7 + dx, 15 + b, 5 + dx, 12 + b, c.R1[3]); B.set(4 + dx, 11 + b, c.R1[3]); },
            head(B, c, dx, dy) { const bt = c.q.j === 2; B.map(bt ? GOAT_HA : GOAT_H, 26 + dx, (bt ? 5 : 3) + dy, c.P); }
        },
        front: { F: [2.8, 21], Hd: [4.6, 20], LF: { w: [3, 2, 2, 2], hoof: HOOF }, LH: { w: [2, 2, 2, 2], hoof: HOOF }, body(m, cx, b, low) { m.ell(cx, 18 + b, 6, 6); if (!low) m.cap(cx, 17 + b, 4, cx, 11 + b, 3); }, col: goatCol, head(B, c, cx, b) { B.map(GOAT_HF, cx - 6, 1 + b, c.P); } },
        back: { F: [4.6, 20], Hd: [3, 21], LF: { w: [2, 2, 2, 2], hoof: HOOF }, LH: { w: [3, 2, 2, 2], hoof: HOOF }, body(m, cx, b) { m.ell(cx, 18 + b, 6.4, 6); }, col: goatCol, tail(B, c, cx, b) { const s = rnd(c.q.sway); B.rect(cx - 1 + s, 11 + b, 2, 4, c.R1[3]); B.set(cx - 1 + s, 14 + b, c.R1[1]); }, head(B, c, cx, b) { B.map(GOAT_HB, cx - 6, 2 + b, c.P); } }
    });

    /* =====================================================================
       FELINOS — corpo comprido e baixo, focinho curto, orelha redonda, cauda longa em curva
       jaguar: rosetas · lion: juba e tufo na cauda
       ===================================================================== */
    const CAT_H = M(`
|.aa........|
|aCCaCCC....|
|aCaCCCCCC..|
|.CCCCCCCCC.|
|cCCCCYeCCCC|
|cCCCCCeWWCz|
|cCCCCWWWWWW|
|.cCCCWWWzW.|
|..ccCCWWW..|`);
    const CAT_HA = M(`
|.aa........|
|aCCaCCC....|
|aCaCCCCCC..|
|.CCCCeeCCC.|
|cCCCCYCCCCz|
|cCCCCCWWWWW|
|cCCCCrwrrw.|
|cCCCCrrr...|
|.cCCCrrw.w.|
|..cCCWWWWW.|
|...ccWWWW..|`);
    const CAT_HF = M(`
|.aa.....aa.|
|aCqa...aqCa|
|aqCCCCCCCqa|
|.CCCCCCCCC.|
|cCYeCCCeYCc|
|cCCeCCCeCCc|
|cCCWWzWWCCc|
|.cWWWzWWWc.|
|..cWzWzWc..|
|...cWWWc...|`);
    const CAT_HFA = M(`
|.aa.....aa.|
|aCqa...aqCa|
|aqCCCCCCCqa|
|.CeCCCCCeC.|
|cCYeCCCeYCc|
|cCCWWzWWCCc|
|cCWWWWWWWCc|
|.cWwrrrwWc.|
|..crrrrrc..|
|..cWwrwWc..|
|...cWWWc...|`);
    const CAT_HB = M(`
|.aa.....aa.|
|aCCa...aCCa|
|aCCCCCCCCca|
|.CCCCCCCCc.|
|cCCCCCCCCcc|
|cCCCCCCCccc|
|.cCCCCCccc.|
|..cccccc...|`);
    // rosetas: anéis escuros com miolo dourado mais fechado
    const ROS = ['.##...', '#oo#..', '#o..#.', '.##..#', '....#.'];
    const spots = (x, y, col, up, dn, c, ox, oy) => { if (up < 1 || dn < 1) return null; const yy = y - oy + 50, xx = x - ox + 60 + (Math.floor(yy / 5) & 1) * 3, k = ROS[yy % 5][xx % 6]; return k === '#' ? '#3a2214' : k === 'o' ? c.R1[1] : null; };
    const catFn = (x, y, col, up, dn, lu, b, c, u2) => { if (c.st.v !== 'lion') { const k = spots(x, y, col, up, dn, c, lu, b); if (k) return k; } return dn < 1 ? PX.mix(c.R1[3], '#ffffff', 0.45) : null; };
    const mane = (B, c, pts) => { const R = PX.ramp(c.st.c2), m = c.mask(); pts.forEach((p) => m.ell(p[0], p[1], p[2], p[3] || p[2])); paint(B, m, R, { fn: (x, y, k, up, dn) => (dn < 1 ? ((x & 1) ? R[1] : R[0]) : (x * 2 + y) % 5 === 0 ? R[1] : (x + y * 2) % 7 === 0 ? R[3] : R[2]) }); };
    SP.feline = animal({
        cw: 46, ch: 27, w: 50, pad: [12, 10, 18, 8], rise: 1, S: 10, Sr: 15, lift: 3, k: 1, atk: 'bite', extra: (c) => Object.assign(tone(c.c1), { Y: '#c8f05a', z: '#2a1418', W: '#f6ead0', w: '#ffffff', r: '#8a2a34', q: PX.ramp(c.c1)[1] }),
        side: {
            F: [31, 13.5], Hd: [13, 12.5], hx: 37, neck: [30, 11, 4.4, 35, 8.5, 3.8],
            LF: { l: [4.2, 5, 2.4], w: [4, 3, 3, 3], bend: 1, top: [3.2, 2] }, LH: { l: [5, 5.2, 3.8], w: [4, 3, 3, 3], bend: -1, top: [4.4, 2.2] },
            body(m) { m.ell(13, 12.2, 5.6, 4.8); m.ell(20, 12.2, 7, 4); m.ell(26, 12.4, 6, 4.4); m.ell(30, 12, 4.8, 5); }, col: catFn,
            tail(B, c, dx, dy) { const T = c.q.T, s = c.q.sway, x = 8.5 + dx, y = 10.5 + dy, p = [[x, y, 1.6], [x - 4, y + 5 - T * 5, 1.5], [x - 8, y + 6 - T * 9 + s, 1.4], [x - 11, y + 2 - T * 8 + s, 1.3]]; paint(B, c.mask().chain(p), c.R1, { fn: (px, py) => (c.st.v !== 'lion' ? ((px - dx + 40) % 3 === 0 || px < x - 9.5 ? '#3a2214' : null) : null) }); if (c.st.v === 'lion') mane(B, c, [[x - 11.5, y + 1 - T * 8 + s, 2.2]]); },
            deco(B, c, lu, b, at) { if (c.st.v === 'lion') { const h = at(36), n = at(31); mane(B, c, [[31 + n[0], 11 + n[1], 5, 6.4], [34 + h[0], 8 + h[1], 5.5, 6.6], [32.5 + n[0], 15.5 + n[1], 3.6]]); } },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? CAT_HA : CAT_H, 32 + dx, 3 + dy, c.P); if (c.st.v !== 'lion') [[3, 3], [5, 2], [2, 6], [7, 3]].forEach((p) => B.set(32 + dx + p[0], 3 + dy + p[1], '#3a2214')); else mane(B, c, [[33.5 + dx, 6 + dy, 2, 3]]); }
        },
        front: {
            F: [3, 14], Hd: [4.8, 13], LF: { w: [4, 3, 3, 3] }, LH: { w: [3, 3, 3, 3] }, body(m, cx, b) { m.ell(cx, 13 + b, 6, 5.4); m.ell(cx, 16 + b, 4.5, 2.6); }, col: (x, y, col, up, dn, cx, b, c) => (abs(x + 0.5 - cx) < 2.5 && up > 1 ? '#f6ead0' : catFn(x, y, col, up, dn, cx, b, c)),
            head(B, c, cx, b) { if (c.st.v === 'lion') mane(B, c, [[cx + 0.5, 7.5 + b, 8.4, 8], [cx + 0.5, 13 + b, 5.5, 4]]); B.map(c.q.j === 1 ? CAT_HFA : CAT_HF, cx - 5, 2 + b, c.P); if (c.st.v !== 'lion') [[3, 3], [7, 3], [5, 2], [1, 6], [9, 6]].forEach((p) => B.set(cx - 5 + p[0], 2 + b + p[1], '#3a2214')); }
        },
        back: {
            F: [3, 14], Hd: [3.6, 14], LF: { w: [3, 3, 3, 3] }, LH: { w: [4, 3, 3, 3] }, body(m, cx, b) { m.ell(cx, 12 + b, 6.4, 5.4); m.ell(cx - 3, 14.5 + b, 3.4, 3.2); m.ell(cx + 3, 14.5 + b, 3.4, 3.2); }, col: catFn,
            tail(B, c, cx, b) { const s = c.q.sway * 2; paint(B, c.mask().chain([[cx, 10 + b, 1.6], [cx + s * 0.5, 15 + b, 1.4], [cx + 3 + s, 18 + b, 1.3], [cx + 5 + s, 15 + b, 1.2]]), c.R1, { fn: (x, y) => (c.st.v !== 'lion' && y % 3 === 0 ? '#3a2214' : null) }); if (c.st.v === 'lion') mane(B, c, [[cx + 5.5 + s, 14 + b, 2]]); },
            head(B, c, cx, b) { if (c.st.v === 'lion') { mane(B, c, [[cx + 0.5, 7 + b, 8, 7.6]]); B.map(CAT_HB.slice(0, 2), cx - 5, b, c.P); } else B.map(CAT_HB, cx - 5, 1 + b, c.P); }
        }
    });

    /* =====================================================================
       HIENA (ombro alto, garupa caída, pintas, crina), CHACAL (orelhão, dorso preto, patas finas)
       e RAPOSA (ruiva, meias pretas, cauda enorme de ponta branca)
       ===================================================================== */
    const HYE_H = M(`
|.aaa.......|
|aCqqa......|
|aCqCaCC....|
|.aCCCCCCc..|
|..CCCYeCzz.|
|.cCCCCCzzzz|
|.cCCCCzzzzz|
|..cCCCzwzz.|
|...cczzzz..|`);
    const HYE_HA = M(`
|.aaa.......|
|aCqqa......|
|aCqCaCC....|
|.aCCCCCCzz.|
|..CCCReCzzz|
|.cCCCzzzzz.|
|.cCCCrwrw..|
|..cCCrrr...|
|...czzwzwz.|
|....zzzzz..|`);
    const HYE_HF = M(`
|.aaa...aaa.|
|aCqqa.aqqCa|
|aCqCCCCCqCa|
|.aCCCCCCCa.|
|..CYeCeYC..|
|..CCzzzCC..|
|..czzzzzc..|
|...zzzzz...|
|....zzz....|`);
    const HYE_HB = M(`
|.aaa...aaa.|
|aCCca.aCCca|
|aCCCCCCCcca|
|.aCCCCCCca.|
|..cCCCccc..|
|...ccccc...|`);
    const FOX_H = M(`
|..z.........|
|.zCz........|
|.CCCz.......|
|aCqCCC......|
|aCCCCCCC....|
|cCCCYeCCCc..|
|cWWCCCCCCCCz|
|.WWWWWWWcc..|
|..WWWWW.....|`);
    const FOX_HA = M(`
|..z.........|
|.zCz........|
|.CCCz.......|
|aCqCCC......|
|aCCCCCCC....|
|cCCCYeCCCCCz|
|cWWCCwrwrc..|
|.WWWrrr.....|
|..WWWWwWw...|`);
    const FOX_HF = M(`
|z.........z|
|Cz.......zC|
|CqC.....CqC|
|CqCCCCCCCqC|
|.CCCCCCCCC.|
|.CCYeCeYCC.|
|.WWCCCCCWW.|
|..WWCCCWW..|
|...WWzWW...|
|....WWW....|`);
    const FOX_HB = M(`
|z.........z|
|zz.......zz|
|zCz.....zCz|
|CCCCCCCCCcc|
|.CCCCCCCcc.|
|..CCCCccc..|`);
    const JACK_H = M(`
|.a..a.......|
|aCaaCa......|
|aCqaCa......|
|aCqCCa......|
|.aCCCCC.....|
|..CCCCCCc...|
|..CCYeCCCCc.|
|.cCCCCCCCCCz|
|..cCCqqqqq..|
|...cqqq.....|`);
    const JACK_HA = M(`
|.a..a.......|
|aCaaCa......|
|aCqaCa......|
|aCqCCa......|
|.aCCCCC.....|
|..CCCCCCc...|
|..CCReCCCCCz|
|.cCCCrwrwrc.|
|..cCqrrr....|
|...cqqqwqw..|`);
    const JACK_HF = M(`
|a.........a|
|aCa.....aCa|
|aqC.....Cqa|
|aqCa...aCqa|
|.CCCCCCCCC.|
|..CCCCCCC..|
|..CYeCeYC..|
|..CCCCCCC..|
|...qqqqq...|
|....qzq....|`);
    const JACK_HB = M(`
|a.........a|
|aCa.....aCa|
|aCC.....CCa|
|aCCa...aCCa|
|.CCCCCCCCc.|
|..CCCCCcc..|`);
    const DOG = {
        hyena: { H: HYE_H, HA: HYE_HA, HF: HYE_HF, HB: HYE_HB, ho: 3, z: '#3a2820', sock: '#4a3428', col: (x, y, up, dn, b, c) => (up > 0 && dn > 0 && hash2(x >> 1, (y - b) >> 1) > 0.74 ? c.R2[2] : null) },
        jackal: { H: JACK_H, HA: JACK_HA, HF: JACK_HF, HB: JACK_HB, ho: 0, z: '#1a1418', col: (x, y, up, dn, b, c) => (up < 3 && dn > 1 && x > 9 && x < 31 ? ((x + y) & 1 && up > 1 ? '#8a7a6a' : '#2e2826') : dn < 1 ? PX.mix(c.R1[3], '#ffffff', 0.4) : null) },
        fox: { H: FOX_H, HA: FOX_HA, HF: FOX_HF, HB: FOX_HB, ho: 1, z: '#1a1418', sock: '#2a1c1a', col: (x, y, up, dn, b, c) => (dn < 1 || (x > 27 && dn < 3) ? '#f6ecdc' : null) }
    };
    const dogOf = (c) => DOG[c.st.v] || DOG.hyena;
    SP.hound = animal({
        cw: 42, ch: 27, w: 44, pad: [12, 10, 18, 8], rise: 1.5, S: 9, Sr: 13, lift: 3, k: 0.95, atk: 'bite', extra: (c) => { const d = DOG[c.v] || DOG.hyena; return Object.assign(tone(c.c1), { Y: '#ffcf3a', R: '#ff5a3a', z: d.z, w: '#f4f0e6', W: '#f6ecdc', r: '#8a2a34' }); },
        side: {
            F: [28, 13], Hd: [13, 13.5], hx: 34, neck: [27.5, 10.5, 4, 32, 7.5, 3],
            LF: { l: [4.4, 5.6, 2.6], w: [3, 2, 2, 2], bend: 1, top: [2.6, 1.6] }, LH: { l: [4.8, 5.4, 3.8], w: [3, 2, 2, 2], bend: -1, top: [3.4, 1.8] },
            body(m) { m.ell(13, 13.4, 4.6, 4); m.ell(19, 12.6, 6, 3.6); m.ell(24, 12, 5, 4.4); m.ell(27, 11.4, 4.6, 5); },
            col(x, y, col, up, dn, lu, b, c) { return dogOf(c).col(x, y, up, dn, b, c); },
            legR: (c) => (dogOf(c).sock && c.st.v === 'fox' ? PX.ramp(PX.mix(c.st.c1, dogOf(c).sock, 0.75)) : c.R1),
            deco(B, c, lu, b, at) { if (c.st.v === 'hyena' || !c.st.v) for (let x = 15; x <= 31; x += 2) { const d = at(x), y = x < 22 ? 9 - (x - 15) * 0.25 : 7 - (x - 22) * 0.12; B.set(rnd(x + d[0]), rnd(y + d[1]), c.R2[2]); B.set(rnd(x + d[0]), rnd(y - 1 + d[1]), c.R2[1]); } },
            tail(B, c, dx, dy) {
                const T = c.q.T, s = c.q.sway, x = 9 + dx, y = 12 + dy;
                if (c.st.v === 'fox') paint(B, c.mask().chain([[x, y, 1.6], [x - 4, y + 2 - T * 2, 2.6], [x - 8, y + 4 - T * 5 + s, 3], [x - 12, y + 4 - T * 6 + s, 1.6]]), c.R1, { fn: (px) => (px < x - 9.5 ? '#f6ecdc' : null) });
                else { const L = c.st.v === 'jackal' ? 1.2 : 0.8; paint(B, c.mask().chain([[x, y, 1.5], [x - 3, y + 4 * L - T * 4, 1.8], [x - 4 - T * 3 + s, y + 8 * L - T * 8, 1.4]]), c.R1, { fn: (px, py) => (py > y + 5 * L ? '#2e2420' : null) }); }
            },
            head(B, c, dx, dy) { const d = dogOf(c); B.map(c.q.j === 1 ? d.HA : d.H, 29 + dx, d.ho - (c.st.v === 'hyena' ? 0 : 1) + dy, c.P); }
        },
        front: { F: [2.6, 14], Hd: [4, 13], LF: { w: [3, 2, 2, 2] }, LH: { w: [2, 2, 2, 2] }, legR: (c) => (c.st.v === 'fox' ? PX.ramp(PX.mix(c.st.c1, '#2a1c1a', 0.75)) : c.R1), body(m, cx, b) { m.ell(cx, 12 + b, 5.2, 5); m.ell(cx, 15 + b, 4, 2.6); }, col: (x, y, col, up, dn, cx, b, c) => (c.st.v !== 'hyena' ? (abs(x + 0.5 - cx) < 2.5 && up > 1 ? '#f6ecdc' : null) : dogOf(c).col(x, y, up, dn, b, c)), head(B, c, cx, b) { const d = dogOf(c); B.map(d.HF, cx - 5, d.ho + b, c.P); if (c.q.j === 1) { const y = d.ho + b + d.HF.length - 1; B.rect(cx - 1, y, 3, 2, '#8a2a34'); B.set(cx - 1, y, '#f4f0e6'); B.set(cx + 1, y, '#f4f0e6'); } } },
        back: {
            F: [2.6, 14], Hd: [3, 14], LF: { w: [2, 2, 2, 2] }, LH: { w: [3, 2, 2, 2] }, legR: (c) => (c.st.v === 'fox' ? PX.ramp(PX.mix(c.st.c1, '#2a1c1a', 0.75)) : c.R1), body(m, cx, b) { m.ell(cx, 12.5 + b, 5.6, 4.6); m.ell(cx, 9.5 + b, 4, 3.4); }, col: (x, y, col, up, dn, cx, b, c) => (c.st.v === 'jackal' ? (y < 12 + b ? '#2e2826' : null) : c.st.v === 'fox' ? null : dogOf(c).col(x, y, up, dn, b, c)),
            tail(B, c, cx, b) { const s = c.q.sway * 1.6, fx = c.st.v === 'fox', r = fx ? 2.8 : 1.6; paint(B, c.mask().chain([[cx, 11 + b, 1.6], [cx + s * 0.6, 14 + b, r], [cx + s, 18 + b, fx ? 2 : 1.2]]), c.R1, { fn: (x, y) => (y > 16.5 + b ? (fx ? '#f6ecdc' : '#2e2420') : null) }); },
            head(B, c, cx, b) { const d = dogOf(c); B.map(d.HB, cx - 5, d.ho + b, c.P); }
        }
    });

    /* =====================================================================
       URSO — massa enorme, corcova no ombro, cabeça baixa de focinho claro, patas grossas com garras
       ===================================================================== */
    const BEAR_H = M(`
|.aa..........|
|aCCaCCC......|
|aCaCCCCCC....|
|.CCCCCCCCCc..|
|cCCCCCCeCqq..|
|cCCCCCCCqqqqz|
|cCCCCCCqqqqqq|
|cCCCCCcqqqqq.|
|.cCCCCccqqz..|
|..ccccc......|`);
    const BEAR_HA = M(`
|.aa..........|
|aCCaCCC......|
|aCaCCCCCC....|
|.CCCCCCCCqqq.|
|cCCCCCReqqqqz|
|cCCCCCCqqqqqq|
|cCCCCCrwrrrw.|
|cCCCCCrrrr...|
|.cCCCCrwrw...|
|..cccqqqqqq..|
|....cqqqq....|`);
    const BEAR_HF = M(`
|.aa.......aa.|
|aCCaCCCCCaCCa|
|aqCCCCCCCCCqa|
|.CCCCCCCCCCC.|
|.CCCCCCCCCCC.|
|cCCCeCCCeCCCc|
|cCCCqqzqqCCCc|
|cCCqqqzqqqCCc|
|.cCqqzqzqqCc.|
|..ccqqqqqcc..|`);
    const BEAR_HB = M(`
|.aa.......aa.|
|aCCaCCCCCaCca|
|aCCCCCCCCCCca|
|.CCCCCCCCCcc.|
|.CCCCCCCCccc.|
|..ccCCCcccc..|`);
    const fur = (x, y, col, up, dn, lu, b, c) => (up > 1 && dn > 1 && (x * 5 + (y - b) * 3) % 13 === 0 ? c.R1[1] : up === 1 && (x & 3) === 0 ? c.R1[3] : null);
    SP.bear = animal({
        cw: 50, ch: 33, w: 54, pad: [6, 8, 18, 8], rise: 1, S: 9, Sr: 14, lift: 2.8, bob: 0.8, k: 1.1, atk: 'bite', extra: (c) => Object.assign(tone(c.c1), { q: PX.ramp(c.c2)[2], z: '#1a1014', R: '#ff5a3a', w: '#f4f0e6', r: '#8a2a34' }),
        side: {
            F: [33, 18], Hd: [13, 18], hx: 40, neck: [33, 13.5, 6, 38, 13, 4.6],
            LF: { l: [4.6, 5, 2.8], w: [6, 5, 5, 5], bend: 1, top: [4.4, 3], paw: '#3e2616' }, LH: { l: [5, 4.8, 3], w: [6, 5, 5, 5], bend: -1, top: [5.4, 3.2], paw: '#3e2616' },
            body(m) { m.ell(13, 16, 7.5, 7); m.ell(22, 16.5, 10, 7); m.ell(31, 13.5, 7.5, 7.8); }, col: fur,
            tail(B, c, dx, b) { paint(B, c.mask().ell(5.5 + dx, 13 + b, 2, 1.8), c.R1); }, head(B, c, dx, dy) { B.map(c.q.j === 1 ? BEAR_HA : BEAR_H, 35 + dx, 8 + dy, c.P); }
        },
        front: { F: [4.6, 20], Hd: [7, 19], LF: { w: [6, 5, 5, 5], paw: '#3e2616' }, LH: { w: [5, 5, 5, 5], paw: '#3e2616' }, body(m, cx, b) { m.ell(cx, 15 + b, 10, 9); }, col: fur, head(B, c, cx, b) { B.map(BEAR_HF, cx - 6, 7 + b, c.P); if (c.q.j === 1) { B.rect(cx - 2, 16 + b, 5, 3, '#8a2a34'); B.set(cx - 2, 16 + b, '#f4f0e6'); B.set(cx + 2, 16 + b, '#f4f0e6'); } } },
        back: { F: [7, 19], Hd: [4.6, 20], LF: { w: [5, 5, 5, 5], paw: '#3e2616' }, LH: { w: [6, 5, 5, 5], paw: '#3e2616' }, body(m, cx, b) { m.ell(cx, 15.5 + b, 10, 9); }, col: fur, tail(B, c, cx, b) { paint(B, c.mask().ell(cx, 15 + b, 2, 1.8), c.R1); }, head(B, c, cx, b) { B.map(BEAR_HB, cx - 6, 2 + b, c.P); } }
    });

    /* =====================================================================
       LAGARTOS — corpo rente ao chão, patas abertas, cauda comprida
       stone: placas de pedra · fire: salamandra com chamas no dorso · croc: crocodilo de focinho comprido
       ===================================================================== */
    const LIZ_H = M(`
|...CCCC.....|
|.CCCCCCCC...|
|CCCCYeCCCCc.|
|CCCCCCCCCCCC|
|cCCqqqqqqqqq|
|.ccccccccc..|`);
    const LIZ_HA = M(`
|...CCCCCC...|
|.CCCCCCCCCC.|
|CCCCYeCCCCCC|
|CCCCrrwrwrw.|
|cCCrrrrr....|
|.cCqwqwqwq..|
|..cqqqqqq...|`);
    const CROC_H = M(`
|...CC............|
|..CYeC............|
|CCCCCCCCc......CC.|
|CCCCCCCCCCCCCCCCCz|
|cCCCwCwCwCwCwCwCw.|
|.cqqqwqqwqqwqqqq..|`);
    const CROC_HA = M(`
|...CC........CCC..|
|..CYeC..CCCCCCCCz.|
|CCCCCCCCCCCCCCCw..|
|CCCCCCrwrwrwrw....|
|cCCCrrrrrr........|
|cCCrrwrwrwrwrw....|
|.cqqqqqqqqqqqqqq..|
|..ccqqqqqqqqqqq...|`);
    const LIZ_HF = M(`
|...CCCCC...|
|.YeCCCCCeY.|
|.CCCCCCCCC.|
|.CCCCCCCCC.|
|..cCCCCCc..|
|..qqqqqqq..|
|...qqqqq...|`);
    const LIZ_HB = M(`
|...CCCCC...|
|.CCCCCCCcc.|
|.CCCCCCCcc.|
|..CCCCCcc..|`);
    const lizLeg = (w) => ({ w: [3, 3, 2, 3], paw: '#d8ccb0' });
    const scale = (x, y, col, up, dn, lu, b, c) => {
        const R = c.R1, v = c.st.v; if (dn < 2 && up > 2) return c.R2[dn < 1 ? 1 : 2];
        if (v === 'stone') return up < 1 ? ((x >> 1) & 1 ? R[3] : '#8a8478') : up < 4 && dn > 1 && hash2(x >> 1, (y - b) >> 1) > 0.6 ? '#8a8478' : null;
        if (v === 'fire') return up > 0 && hash2(x >> 1, (y - b) >> 1) > 0.72 ? c.R2[2] : null;
        return up > 0 && dn > 1 && (x + ((y - b) & 1) * 2) % 4 === 0 ? R[1] : null;
    };
    const flame = (B, x, y, h, u, i) => { const k = [0, 1, 2, 1][(u + i) & 3], H = h + (k === 2 ? 1 : k === 0 ? -1 : 0), X = rnd(x), Y = rnd(y); for (let j = 0; j < H; j++) { const f = j / H; B.set(X + (f > 0.6 ? (k & 1) : 0), Y - j, f < 0.35 ? '#fff0a0' : f < 0.7 ? '#ffb03a' : '#f0601a'); if (f < 0.5) { B.set(X - 1, Y - j, '#ffb03a'); B.set(X + 1, Y - j, '#f0601a'); } } };
    SP.lizard = animal({
        cw: 54, ch: 17, w: 58, pad: [6, 12, 16, 10], rise: 0, S: 7, Sr: 11, lift: 2, bob: 0.4, k: 0.85, atk: 'bite', extra: (c) => Object.assign(tone(c.c1), { Y: '#ffd23a', z: '#1a1418', w: '#f4f0e6', r: '#8a2a34' }),
        side: {
            F: [34, 11], Hd: [21, 11], hx: 41, neck: [35, 9.5, 3.2, 41, 9, 2.8], stand: [1.5, -1.5],
            LF: { l: [2.4, 2.6, 1.4], w: [3, 3, 2, 3], bend: 1, paw: '#d8ccb0' }, LH: { l: [2.6, 2.6, 1.6], w: [4, 3, 2, 3], bend: -1, top: [2.4, 1.6], paw: '#d8ccb0' },
            body(m) { m.ell(21, 10.5, 5, 3.8); m.ell(28, 10.5, 8, 4.2); m.ell(34, 10, 4.5, 3.6); }, col: scale,
            tail(B, c, dx, dy) { const s = c.q.sway * 1.4, x = 18 + dx, y = 10.5 + dy, p = [[x, y, 3.4], [x - 6, y + 1.6, 2.6], [x - 11, y + 2.4 - abs(s) * 0.5, 1.8], [x - 16, y + 1.6 + s, 0.9]]; paint(B, c.mask().chain(p), c.R1, { fn: (px, py, col, up, dn) => scale(px, py, col, up, dn, 0, dy, c) }); if (c.st.v === 'croc') for (let i = 0; i < 7; i++) B.set(rnd(x - 1 - i * 2), rnd(y - 4 + i * 0.65), c.R1[0]); },
            deco(B, c, lu, b, at) { const v = c.st.v; for (let i = 0; i < (v === 'fire' ? 4 : 8); i++) { const x = (v === 'fire' ? 19 + i * 5 : 18 + i * 2.5), d = at(x), X = rnd(x + d[0]), Y = rnd(6.4 + abs(x - 27) * 0.06 + d[1]); if (v === 'fire') flame(B, X, Y, 4 + (i === 1 || i === 2 ? 1 : 0), c.st.u >> 1, i * 3); else if (v === 'croc') { B.set(X, Y - 1, c.R1[0]); B.set(X, Y, c.R1[1]); } else { B.rect(X, Y - 1, 2, 2, '#8a8478'); B.set(X, Y - 2, '#aaa498'); } } },
            head(B, c, dx, dy) { const cr = c.st.v === 'croc', o = c.q.j === 1; B.map(cr ? (o ? CROC_HA : CROC_H) : o ? LIZ_HA : LIZ_H, 38 + dx, (o ? 5 : 6) + dy, c.P); }
        },
        front: { F: [6, 12], Hd: [7, 11], LF: lizLeg(), LH: lizLeg(), body(m, cx, b) { m.ell(cx, 10 + b, 6.5, 4.5); }, col: scale, head(B, c, cx, b) { B.map(LIZ_HF, cx - 5, 6 + b, c.P); if (c.st.v === 'croc') { B.rect(cx - 2, 10 + b, 5, 4, c.R1[2]); B.rect(cx - 2, 13 + b, 5, 1, c.R1[1]); B.set(cx - 1, 11 + b, '#1a1418'); B.set(cx + 1, 11 + b, '#1a1418'); [-2, 0, 2].forEach((i) => B.set(cx + i, 14 + b, '#f4f0e6')); } if (c.q.j === 1) { B.rect(cx - 2, 12 + b, 5, 3, '#8a2a34'); B.set(cx - 2, 12 + b, '#f4f0e6'); B.set(cx + 2, 12 + b, '#f4f0e6'); } if (c.st.v === 'fire') [-3, 0, 3].forEach((i) => flame(B, cx + i, 5 + b, 4, c.st.u >> 1, i + 3)); } },
        back: { F: [7, 11], Hd: [6, 12], LF: lizLeg(), LH: lizLeg(), body(m, cx, b) { m.ell(cx, 10 + b, 6.5, 4.5); }, col: scale, tail(B, c, cx, b) { const s = c.q.sway * 2; paint(B, c.mask().chain([[cx, 11 + b, 3], [cx + s, 14 + b, 2], [cx + 3 + s, 16 + b, 1.2]]), c.R1); if (c.st.v === 'fire') [-3, 0, 3].forEach((i) => flame(B, cx + i, 6 + b, 4, c.st.u >> 1, i + 3)); else for (let i = 0; i < 4; i++) B.set(cx, rnd(6 + i * 2 + b), c.R1[0]); }, head(B, c, cx, b) { B.map(LIZ_HB, cx - 5, 2 + b, c.P); } }
    });
    SP.lizard.flap = 0.9;

    /* ---------------- peças comuns ---------------- */
    const pose = (st, wind, reach, hit) => strike(st.act | 0, wind, reach, hit);
    const line2 = (B, x0, y0, x1, y1, a, b) => { B.line(x0, y0 + 1, x1, y1 + 1, b); B.line(x0, y0, x1, y1, a); };

    /* =====================================================================
       ESCORPIÃO — corpo em gomos, pinças grandes, cauda em arco com ferrão
       king: coroa de espinhos e ferrão em brasa
       ===================================================================== */
    SP.scorpion = padded({
        cw: 40, ch: 26, fx: 20, fy: 25, w: 52, cyc: { walk: 5 / 0.58, run: 8 / 0.52 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), D = PX.ramp(R[1]), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, walk = st.w >= 0, S = st.run ? 8 : 5, duty = st.run ? 0.52 : 0.58, t = walk ? st.w / NW : 0, king = st.v === 'king';
            const s = pose(st, [-2, 0, -4, -1], [4, 1, 12, 8], [5, 1, 15, 12]), bob = walk ? sin(t * 4 * PI) * 0.4 : 0;   // [avanço, corpo y, ferrão x, ferrão y]
            const ft = (i, far) => (walk ? gait(t + ((i + (far ? 1 : 0)) % 2) * 0.5 + i * 0.03, S, 2.6, duty) : [0, 0]);
            const tailSeg = (pts) => { for (let i = 0; i < pts.length; i++) { const q = pts[i], r = 2.6 - i * 0.12; B.disc(q[0], q[1] + 0.6, r + 0.2, r + 0.2, D[1]); B.disc(q[0], q[1], r, r, i & 1 ? R[1] : R[2]); B.set(rnd(q[0] - 1), rnd(q[1] - 1), R[3]); if (king && i > 0) B.set(rnd(q[0]), rnd(q[1] - r - 0.6), E[2]); } };
            const sting = (x, y, dx, dy) => { B.disc(x, y, 2.4, 2.2, R[2]); B.set(rnd(x - 1), rnd(y - 1), R[3]); for (let i = 0; i < 4; i++) B.set(rnd(x + dx * (1.5 + i)), rnd(y + dy * (1.5 + i) + (i > 1 ? 1 : 0)), i > 2 ? '#fff6d0' : E[2]); };
            const claw = (x, y, d, open, up, C) => { paint(B, mask().ell(x, y, 3.6, 2.7), C); const o = open ? 1.6 : 0; paint(B, up ? mask().tri(x - 2.6, y + 2, x - 0.4, y + 2, x - 2.4 - o, y + 7).tri(x + 0.4, y + 2, x + 2.8, y + 2, x + 2 + o, y + 7) : mask().tri(x + d * 2, y - 2.4, x + d * 3, y - 0.2, x + d * 8, y - 2.6 - o).tri(x + d * 2, y + 0.4, x + d * 3, y + 2.4, x + d * 7.4, y + 1.6 + o), C); };
            if (side) {
                const f = s[0], leg = (i, far) => { const g = ft(i, far), hx = 15 + i * 2.6 + f, x1 = 8 + i * 6 + (far ? 2 : 0) + g[0] + f * 0.5, y1 = 24 - g[1], kx = (hx + x1) / 2 + (i < 2 ? -1.5 : 1.5), ky = 14.5 - g[1] * 0.5 + bob; const C = far ? D[1] : R[1]; B.line(hx, 18 + bob, kx, ky, C); B.line(kx, ky, x1, y1, C); };
                for (let i = 0; i < 4; i++) leg(i, true);
                B.line(27 + f, 17 + bob, 32 + f, 15 + bob, D[1]); claw(33 + f * 1.3, 14.5 + bob, 1, a > 2 && a < 6 || !a, false, D);
                const P0 = [11 + f, 17 + bob], T0 = [17 + s[2] + f, 4.5 + s[3] + bob + (walk ? sin(t * TAU) * 0.6 : 0)], pts = []; const C1 = [0 + f, 13 + bob], C2 = [3 + f + max(0, s[2]) * 0.4, 1 + bob - (a > 3 ? 1 : 0)];
                for (let i = 0; i <= 8; i++) { const u = i / 9, k = 1 - u; pts.push([k * k * k * P0[0] + 3 * k * k * u * C1[0] + 3 * k * u * u * C2[0] + u * u * u * T0[0], k * k * k * P0[1] + 3 * k * k * u * C1[1] + 3 * k * u * u * C2[1] + u * u * u * T0[1]]); }
                tailSeg(pts); sting(T0[0], T0[1], 0.75, 0.66);
                const m = mask().ell(15 + f, 18 + bob, 6.5, 3.6).ell(23 + f, 18 + bob, 6, 3.4); paint(B, m, R, { fn: (x, y, c, up, dn) => (rnd(x - f) % 3 === 0 && x < 21 + f && up > 0 ? R[1] : c) }); if (king) for (let i = 0; i < 4; i++) B.line(12 + i * 4 + f, 14 + bob, 11 + i * 4 + f, 12 + bob, E[2]);
                for (let i = 0; i < 4; i++) leg(i, false);
                const X = rnd(27 + f), Y = rnd(17 + bob); B.set(X - 1, Y - 1, E[3]); B.set(X + 1, Y, E[2]); B.set(X + 2, Y + 2, BONE); B.line(25 + f, 19 + bob, 31 + f, 20 + bob, R[1]); B.line(25 + f, 18 + bob, 31 + f, 19 + bob, R[2]); claw(33 + f * 1.3, 19.5 + bob, 1, a > 2 && a < 6 || !a, false, R);
            } else {
                const sg = back ? -1 : 1, dy = s[0] * 0.45 * sg + bob, cx = 20, sw = walk ? sin(t * TAU) * 0.6 : 0;
                for (let i = 0; i < 4; i++) for (const m of [-1, 1]) { const g = ft(i, m > 0), y0 = 15 + (back ? i : 3 - i) * 1.3 + dy, x1 = cx + m * (12 + [0, 2, 2, 0][i]), y1 = (back ? 17 + i * 2.2 : 24 - i * 2.2) + g[0] * 0.35 * sg - g[1] + dy * 0.4; B.line(cx + m * 4, y0, cx + m * (8 + i * 0.5), y0 - 3.5 - g[1] * 0.4, R[1]); B.line(cx + m * (8 + i * 0.5), y0 - 3.5 - g[1] * 0.4, x1, y1, R[1]); }
                const tl = () => { const h = a > 3 ? max(0, s[3]) : 0, pts = []; for (let i = 0; i <= 6; i++) pts.push(back ? [cx + sin(i * 0.5) * 0.8 + sw, 18 - i * 2.2 + dy] : [cx + sw, 13 - i * 1.9 + dy + (i > 4 ? h * 0.4 : 0)]); tailSeg(pts); if (back) sting(cx + sw, 2.5 + dy, 0, -0.4); else sting(cx + sw, 2.6 + dy + h * 0.9, 0, 1); };
                const cl = () => [-1, 1].forEach((m) => { const C = R, x = cx + m * (back ? 9.5 : 11 - (a > 4 ? 5 : 0)), y = (back ? 9 : 14 + (a > 4 ? 4 : 0)) + dy; line2(B, cx + m * 4, (back ? 12 : 19) + dy, cx + m * 10, (back ? 12 : 19) + dy, C[2], C[1]); line2(B, cx + m * 10, (back ? 12 : 19) + dy, x, y, C[2], C[1]); if (back) paint(B, mask().ell(x, y - 1, 3, 2.6).tri(x - 2.6, y - 2, x - 0.4, y - 2, x - 2.6, y - 7).tri(x + 0.4, y - 2, x + 2.6, y - 2, x + 2.2, y - 6), C); else { paint(B, mask().ell(x, y, 3.8, 3).tri(x - 3.4, y - 1, x - 0.4, y - 2, x - 3.4, y - 7).tri(x + 0.4, y - 2, x + 3.4, y - 1, x + 3, y - 6), C); B.set(rnd(x - 1), rnd(y - 1), E[3]); } });
                if (back) cl(); else tl();
                paint(B, mask().ell(cx, 17 + dy, 6, 5), R, { fn: (x, y, c, up) => (rnd(y - dy) % 3 === 0 && up > 0 ? R[1] : c) });
                if (back) tl(); else { const X = cx, Y = rnd(18 + dy); [[-3, 0], [2, 0], [-1, -1], [0, -1]].forEach((q) => B.set(X + q[0], Y + q[1], q[1] ? E[2] : E[3])); B.set(X - 1, Y + 3, BONE); B.set(X, Y + 3, BONE); if (king) [-4, 0, 3].forEach((i) => { B.set(X + i, Y - 5, E[2]); B.set(X + i, Y - 6, E[3]); }); cl(); }
            }
        }
    }, [8, 8, 20, 8]);

    /* =====================================================================
       BESOURO — carapaça brilhante partida ao meio, chifre, seis patas
       ===================================================================== */
    SP.beetle = padded({
        cw: 32, ch: 20, fx: 16, fy: 19, w: 42, cyc: { walk: 5 / 0.58, run: 8 / 0.52 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), E = PX.ramp(st.c2), K = PX.ramp('#3a2a20'), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 8 : 5, duty = st.run ? 0.52 : 0.58, s = pose(st, [-2, 1], [4, -1], [6, -2.5]), bob = walk ? sin(t * 4 * PI) * 0.4 : 0;
            const ft = (i, far) => (walk ? gait(t + ((i + (far ? 1 : 0)) % 2) * 0.5, S, 2.4, duty) : [0, 0]);
            const shell = (x, y, c, up, dn) => (dn < 1 ? R[0] : up === 1 ? R[3] : c);
            if (side) {
                const f = s[0], leg = (i, far) => { const g = ft(i, far), hx = 11 + i * 5 + f, x1 = 7 + i * 8 + (far ? 2 : 0) + g[0] + f * 0.5, y1 = 18 - g[1], C = far ? K[0] : K[2]; B.line(hx, 14 + bob, (hx + x1) / 2 + (i ? 1 : -1), 11.5 + bob - g[1] * 0.4, C); B.line((hx + x1) / 2 + (i ? 1 : -1), 11.5 + bob - g[1] * 0.4, x1, y1, C); };
                for (let i = 0; i < 3; i++) leg(i, true);
                paint(B, mask().ell(24 + f, 12 + bob, 4.5, 3.8), K); B.line(26 + f, 9 + bob, 29 + f, 5 + bob + s[1], K[2]); B.line(27 + f, 9 + bob, 30 + f, 5 + bob + s[1], K[3]); B.set(rnd(30 + f), rnd(4 + bob + s[1]), K[3]); B.set(rnd(26 + f), rnd(11 + bob), E[3]); B.line(27 + f, 14 + bob, 30 + f, 15 + bob, K[3]);
                paint(B, mask().ell(12 + f, 9 + bob, 9.5, 7), R, { fn: (x, y, c, up, dn) => (y > 14 + bob ? K[1] : shell(x, y, c, up, dn)) }); paint(B, mask().ell(20 + f, 10 + bob, 3.6, 5.4), PX.ramp(R[1])); B.line(5 + f, 9 + bob, 18 + f, 7 + bob, R[1]); B.line(8 + f, 4 + bob, 12 + f, 3 + bob, PX.mix(E[3], '#ffffff', 0.4)); B.set(rnd(7 + f), rnd(5 + bob), E[3]);
                for (let i = 0; i < 3; i++) leg(i, false);
            } else {
                const sg = back ? -1 : 1, dy = s[0] * 0.45 * sg + bob, cx = 16;
                for (let i = 0; i < 3; i++) for (const m of [-1, 1]) { const g = ft(i, m > 0), y0 = 10 + i * 2 + dy, x1 = cx + m * (11 + (i === 1 ? 2 : 0)), y1 = 11 + i * 3.4 + g[0] * 0.35 * sg - g[1]; B.line(cx + m * 6, y0, cx + m * 9.5, y0 - 2.5, K[2]); B.line(cx + m * 9.5, y0 - 2.5, x1, y1, K[2]); }
                const head = () => { const y = (back ? 3 : 15) + dy; paint(B, mask().ell(cx, y, 4, 2.8), K); B.line(cx, y - 1, cx, y + (back ? -4 : -5), K[3]); B.line(cx - 1, y - 1, cx - 1, y + (back ? -4 : -5), K[2]); if (!back) { B.set(cx - 3, rnd(y), E[3]); B.set(cx + 2, rnd(y), E[3]); } };
                if (back) head(); paint(B, mask().ell(cx, 9 + dy, 8, 7.6), R, { fn: shell }); B.line(cx, 3 + dy, cx, 15 + dy, R[0]); B.line(cx - 6, (back ? 5 : 13) + dy, cx + 6, (back ? 5 : 13) + dy, R[1]); B.line(cx - 5, 5 + dy, cx - 4, 4 + dy, PX.mix(E[3], '#ffffff', 0.4)); if (!back) head();
            }
        }
    }, [6, 6, 14, 6]);

    /* =====================================================================
       CARANGUEJO — anda de lado: carapaça larga, olhos em antena, duas pinças (uma maior)
       ===================================================================== */
    SP.crab = padded({
        cw: 38, ch: 22, fx: 19, fy: 21, w: 50, cyc: { walk: 5 / 0.58, run: 8 / 0.52 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), D = PX.ramp(R[1]), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 8 : 5, duty = st.run ? 0.52 : 0.58;
            const s = pose(st, [-2, 0, -4], [4, 0, -2], [6, 1, 4]), [ox, oy] = depth(st, s[0]), cx = 19 + ox, y0 = (walk ? sin(t * 4 * PI) * 0.6 : 0) + s[1] + oy, dx = side ? 1 : 0;
            for (let i = 0; i < 3; i++) for (const m of [-1, 1]) { const g = walk ? gait(t + ((i + (m > 0 ? 1 : 0)) % 2) * 0.5, S, 2.6, duty) : [0, 0], y = 14 + i + y0, kx = cx + m * (12 + i), x1 = 19 + ox * 0.5 + m * (15 - i * 2) + (side ? g[0] : 0), y1 = 20 - g[1] + (side ? 0 : g[0] * 0.25); line2(B, cx + m * 7, y, kx, y - 3 - g[1] * 0.3, D[2], D[1]); B.line(kx, y - 3 - g[1] * 0.3, x1, y1, D[2]); }
            const claw = (m, big) => { const r = big ? 4.2 : 3.2, open = !a || (a > 2 && a < 6) ? 1.4 : 0, x = cx + m * 12 + (side ? 2 : 0) + (a > 4 ? -m * 4 : 0), y = 8 + y0 + s[2] * (m * dx >= 0 ? 1 : 0.6); line2(B, cx + m * 7, 13 + y0, cx + m * 12, 13 + y0, R[2], R[1]); line2(B, cx + m * 12, 13 + y0, x, y, R[2], R[1]); paint(B, mask().ell(x, y, r, r - 0.6).tri(x - r + 0.4, y - 1, x - 0.6, y - 2, x - r * 0.7 - open, y - r - 4).tri(x + 0.6, y - 2, x + r - 0.4, y - 1, x + r * 0.6 + open, y - r - 3), R); B.set(rnd(x - 1), rnd(y - 1), '#ffffff'); };
            if (back) { claw(-1, true); claw(1, false); }
            paint(B, mask().ell(cx, 13 + y0, 10, 5.6), R, { fn: (x, y, c, up, dn) => (dn < 2 ? E[dn < 1 ? 1 : 2] : up > 0 && hash2(x - rnd(cx), rnd(y - y0)) > 0.9 ? R[3] : c) }); B.line(cx - 6, 10 + y0, cx - 2, 9 + y0, PX.mix(R[3], '#ffffff', 0.4)); [-5, 0, 5].forEach((i) => B.set(rnd(cx + i), rnd(12 + y0), R[1]));
            [-1, 1].forEach((m) => { const x = rnd(cx + m * 3 + dx * 2), y = rnd(7 + y0); B.line(x, y + 2, x, y - 1, R[1]); if (back) B.set(x, y - 2, R[2]); else { B.rect(x - 1, y - 3, 2, 2, '#ffffff'); B.set(x - (side ? 0 : m > 0 ? 1 : 0), y - 2, P.e); } });
            if (!back) { B.rect(rnd(cx - 2 + dx * 2), rnd(15 + y0), 4, a >= 4 && a <= 7 ? 2 : 1, RED); claw(-1, true); claw(1, false); }
        }
    }, [8, 12, 14, 6]);

    /* =====================================================================
       MOSQUITO e VESPA — asas transparentes que zunem, patas penduradas, tromba ou ferrão
       ===================================================================== */
    SP.insect = padded({
        cw: 28, ch: 24, fx: 14, fy: 23, w: 34, fly: 12, flap: 3, nowalk: true, cyc: { walk: 24, run: 32 }, draw(B, P, st) {
            const wasp = st.v === 'wasp', R = PX.ramp(st.c1), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', s = pose(st, [-3, -3], [5, 2], [7, 4]), [ox, oy] = depth(st, s[0]), cx = 14 + ox, y0 = s[1] + oy + (st.act ? 0 : sin(st.u / 12 * TAU) * 0.6), up = st.u & 1, W1 = '#dfeef5', W2 = '#a9c4d2', band = (k) => (wasp ? (k & 1 ? '#2a1c14' : E[2]) : k & 1 ? R[1] : R[3]);
            const wing = (x, y, dx, dy, far) => { const m = mask().cap(x, y, 0.8, x + dx, y + dy, 2.4); m.each((X, Y) => B.set(X, Y, (X + Y) % 4 === 0 ? W2 : far ? W2 : W1)); };
            if (side) {
                wing(cx + 1, 8 + y0, up ? -3 : -8, up ? -8 : -4, true);
                const ab = [[cx - 1, 11], [cx - 4, 12.5], [cx - 6.5, 14.5], [cx - 8, 17]]; ab.forEach((q, i) => { const r = (wasp ? [2.4, 3.2, 2.8, 1.6] : [2, 2.2, 1.9, 1.2])[i]; B.disc(q[0], q[1] + y0, r, r, band(i)); B.set(rnd(q[0] - 1), rnd(q[1] + y0 - r + 1), band(i) === '#2a1c14' ? '#5a4030' : E[3]); }); if (wasp) { B.line(cx - 9, 19 + y0, cx - 9 + (st.act > 3 ? 4 : 0), 22 + y0, P.e); }
                paint(B, mask().ell(cx + 2, 9.5 + y0, 3.6, 3), R); paint(B, mask().ell(cx + 6.5, 9.5 + y0, 2.5, 2.4), wasp ? E : R); B.rect(rnd(cx + 7), rnd(8 + y0), 2, 2, wasp ? P.e : '#d8322a'); B.line(cx + 7, 7 + y0, cx + 10, 4 + y0, R[1]);
                if (!wasp) B.line(cx + 8, 11 + y0, cx + 12, 15 + y0, P.e); else B.set(rnd(cx + 9), rnd(12 + y0), P.e);
                [[0, -4], [2, 0], [4, 3]].forEach((q) => { B.line(cx + q[0], 12 + y0, cx + q[0] + q[1] * 0.6 - 1, 16 + y0, R[1]); B.line(cx + q[0] + q[1] * 0.6 - 1, 16 + y0, cx + q[0] + q[1], 20 + y0, R[1]); });
                wing(cx + 1, 8 + y0, up ? -5 : -10, up ? -7 : -2, false);
            } else {
                const ws = () => [-1, 1].forEach((m) => { wing(cx + m * 2, 9 + y0, m * (up ? 7 : 9), up ? -6 : -1); wing(cx + m * 2, 10 + y0, m * (up ? 5 : 7), up ? -1 : 3, true); }), ab = () => [0, 1, 2].forEach((i) => B.disc(cx, (back ? 13 : 13) + i * 2.4 + y0, 3 - i * 0.7, 2.2, band(i)));
                [-1, 1].forEach((m) => [0, 1, 2].forEach((i) => { B.line(cx + m * 2, 11 + i + y0, cx + m * (5 + i), 13 + i + y0, R[1]); B.line(cx + m * (5 + i), 13 + i + y0, cx + m * (4 + i * 1.5), 19 + i * 0.7 + y0, R[1]); }));
                if (!back) { ws(); ab(); } paint(B, mask().ell(cx, 10 + y0, 3.4, 3.2), R); if (back) { ab(); ws(); } else {
                    paint(B, mask().ell(cx, 7 + y0, 2.8, 2.4), wasp ? E : R); const ec = wasp ? P.e : '#d8322a'; B.rect(rnd(cx - 3), rnd(6 + y0), 2, 2, ec); B.rect(rnd(cx + 1), rnd(6 + y0), 2, 2, ec); if (!wasp) B.line(cx, 9 + y0, cx, 14 + y0, P.e); else { B.set(rnd(cx - 1), rnd(9 + y0), P.e); B.set(rnd(cx), rnd(9 + y0), P.e); } B.line(cx - 1, 5 + y0, cx - 4, 2 + y0, R[1]); B.line(cx + 1, 5 + y0, cx + 4, 2 + y0, R[1]); }
            }
        }
    }, [8, 8, 14, 8]);

    /* =====================================================================
       FADA — asas de pétala, vestidinho de folha, varinha e poeira brilhante
       ===================================================================== */
    const FAY_F = M(`
|...hhhh...|
|..hHHhhh..|
|.hHhhhhhg.|
|.hSSSSSsg.|
|.heSSSesg.|
|.h1SSSs1g.|
|..sSrSss..|
|...cSSc...|
|..SCCCCs..|
|..SaCCas..|
|..sCCCcs..|
|..CCcCCcc.|
|.CcCCcCcca|
|...Ss.Ss..|
|...Ss.Ss..|
|...s...s..|`), FAY_S = M(`
|...hhhh...|
|..hHHhhh..|
|.hHhhhhh..|
|.hhhSSSS..|
|.hhSSSeS..|
|.ghSS1SSs.|
|..gsSSSs..|
|...cSS....|
|...CCSs...|
|...CCSSs..|
|...cCCc...|
|..CCcCCc..|
|.aCcCCcc..|
|...SsSs...|
|..Ss.Ss...|
|..s..s....|`), FAY_B = M(`
|...hhhh...|
|..hHHhhh..|
|.hHhhhhhg.|
|.hhhhhhhg.|
|.hhhhhhhg.|
|.hhhhhhhg.|
|..hhhhgg..|
|...hhgc...|
|..SChhcs..|
|..SaCCas..|
|..sCCCcs..|
|..CCcCCcc.|
|.CcCCcCcca|
|...Ss.Ss..|
|...Ss.Ss..|
|...s...s..|`);
    SP.fairy = padded({
        cw: 20, ch: 24, fx: 10, fy: 23, w: 22, fly: 8, flap: 2, nowalk: true, cyc: { walk: 20, run: 28 }, draw(B, P0, st) {
            const side = st.view === 'side', back = st.view === 'back', a = st.act | 0, s = pose(st, [-2, -1], [3, 0], [4, 1]), [ox, oy] = depth(st, s[0]), x = rnd(5 + ox), y = rnd(4 + s[1] + oy - cos(st.u / 12 * TAU)), P = PX.pal({ skin: '#f6cfa8', hair: '#f0c84a', c1: st.c1, extra: { '1': '#f09aa0' } }), W = { kind: 'fairy', R: 13, c1: '#d8f4ff', c2: st.c1, mode: 'fly' };
            const wand = (hx, hy, dx, dy) => { B.line(hx, hy, hx + dx, hy + dy, '#a8743a'); const X = rnd(hx + dx), Y = rnd(hy + dy), c = a >= 4 && a <= 7 ? '#ffffff' : '#ffe75a'; B.set(X, Y, c); B.set(X + 1, Y, '#ffe75a'); B.set(X - 1, Y, '#ffe75a'); B.set(X, Y - 1, '#ffe75a'); B.set(X, Y + 1, '#ffe75a'); };
            if (side) { wings(B, st, x + 3, y + 9, Object.assign({ only: -1 }, W)); B.map(FAY_S, x, y, P); wings(B, st, x + 3, y + 9, Object.assign({ only: 1 }, W)); wand(x + 7, y + 9, a >= 4 && a <= 7 ? 5 : 3, a >= 4 && a <= 7 ? 0 : a ? -5 : -4); }
            else { if (!back) wings(B, st, x + 5, y + 9, Object.assign({ gap: 1 }, W)); B.map(back ? FAY_B : FAY_F, x, y, P); if (back) wings(B, st, x + 5, y + 9, Object.assign({ gap: 1 }, W)); wand(back ? x + 8 : x + 1, y + 10, back ? 2 : -2, a >= 4 && a <= 7 ? 3 : -4); }
            for (let i = 0; i < 4; i++) { const k = (st.u + i * 3) % 12; if (k < 8) B.set(x + 2 + ((i * 5) % 9) - (side ? 3 : 0), y + 15 + (k >> 1), i & 1 ? '#fff6b0' : PX.ramp(st.c1)[3]); }
        }
    }, [16, 14, 18, 8]);

    /* =====================================================================
       FOGO-FÁTUO — chama viva que flutua, miolo claro, olhinhos e fagulhas (sem corpo de fantasma)
       ===================================================================== */
    SP.wisp = padded({
        cw: 22, ch: 26, fx: 11, fy: 25, w: 30, fly: 6, alpha: 0.95, flap: 0.9, nowalk: true, cyc: { walk: 20, run: 28 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), hot = PX.mix(st.c1, '#ffffff', 0.75), side = st.view === 'side', a = st.act | 0, s = pose(st, [-3, -1, -0.6], [6, 0, 1], [8, 1, 1.6]), [ox, oy] = depth(st, s[0]), ph = st.u / 12 * TAU, cx = 11 + ox, cy = 16 + s[1] + oy + sin(ph) * 0.8, r = 5.6 + s[2], lag = side ? (st.w >= 0 ? 3 : 0) + max(0, s[0]) * 0.5 : 0;
            const lick = (dx, h, q, C) => { const m = mask(); for (let i = 0; i <= 10; i++) { const u = i / 10, w = r * (1 - u) * 0.62 + 0.4; m.ell(cx + dx * (1 - u * 0.4) - lag * u * u * 1.6 + sin(ph + u * 4 + q) * u * 1.8, cy - u * h, w, w); } m.each((x, y) => B.set(x, y, C)); };
            lick(-3, 11 + sin(ph + 1) * 1.5, 1, R[1]); lick(3, 10 + sin(ph + 3) * 1.5, 3, R[1]); lick(0, 15 + sin(ph) * 1.5, 0, R[2]); B.disc(cx, cy, r, r, R[2]); B.disc(cx, cy + 0.6, r * 0.78, r * 0.78, R[3]); lick(0, 7, 2, R[3]); B.disc(cx, cy + 1, r * 0.5, r * 0.5, hot);
            if (st.view !== 'back') { const e = side ? 2 : 0, X = rnd(cx) + e, Y = rnd(cy); [-2, 1].forEach((q) => { B.rect(X + q, Y - 1, 1, 2, '#1a3028'); }); if (a >= 4 && a <= 7) B.rect(X - 1, Y + 2, 2, 2, '#1a3028'); }
            for (let i = 0; i < 5; i++) { const k = (st.u + i * 5) % 12; if (k < 9) B.set(rnd(cx + sin(i * 2.4) * 8 - lag), rnd(cy + 4 - k * 1.6 - i), k < 5 ? hot : R[3]); }
        }
    }, [10, 8, 14, 6]);

    /* =====================================================================
       ELEMENTAIS — ice: lascas de gelo girando em volta de um núcleo · fire: corpo de labareda com braços
       ===================================================================== */
    const shard = (B, x, y, w, h, R, tilt) => { x = +x; const t = tilt || 0, m = mask().tri(x - w / 2, y, x + w / 2, y, x + t, y - h).tri(x - w / 2, y, x + w / 2, y, x - t * 0.4, y + h * 0.35), mid = x + t * 0.4; m.each((X, Y) => { const l = X < mid; B.set(X, Y, l ? (m.has(X - 1, Y) ? R[2] : R[3]) : (m.has(X + 1, Y) ? R[1] : R[0])); }); };
    SP.elemental = padded({
        cw: 34, ch: 38, fx: 17, fy: 37, w: 42, fly: 3, flap: 0.6, nowalk: true, cyc: { walk: 20, run: 28 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, s = pose(st, [-3, -2, -8], [5, 0, -2], [7, 1, 6]), [ox, oy] = depth(st, s[0]), ph = st.u / 12 * TAU, cx = 17 + ox, y0 = s[1] + oy + sin(ph) * 0.8, ex = side ? 2 : 0;
            if (st.v !== 'fire') {
                const D = PX.ramp(R[1]), orb = (front) => { for (let i = 0; i < 5; i++) { const q = ph / 2 * 0 + i / 5 * TAU + ph / 5, z = sin(q); if (z > 0 !== front) continue; shard(B, cx + cos(q) * 12, 30 + z * 2.4 + y0, 3, 5, front ? R : D, 0); } };
                orb(false); shard(B, cx, 26 + y0, 7, -9, D, 0);
                const arm = (m) => { const C = m > 0 && !side ? D : R, x = cx + m * (side ? 5 : 9) + (a ? (side ? s[0] * 0.6 : -m * max(0, s[0]) * 0.5) : 0), y = 20 + y0 + (a ? s[2] : sin(ph + m) * 1); shard(B, x, y - 2, 4, 6, C, m * 1.5); shard(B, x + (side ? 2 : m), y + 1, 5, -8, C, 0); };
                if (side) arm(1); shard(B, cx - 3, 21 + y0, 8, 12, D, -2); shard(B, cx + 3.5, 21 + y0, 7, 11, D, 2); shard(B, cx, 23 + y0, 11, 12, R, 0); B.disc(cx + ex * 0.5, 20 + y0, 1.8, 2.4, '#ffffff');
                shard(B, cx - 3 + ex, 8 + y0, 3, 6, R, -1.5); shard(B, cx + 3 + ex, 8 + y0, 3, 6, D, 1.5); shard(B, cx + ex, 7 + y0, 4, 7, R, 0); paint(B, mask().ell(cx + ex, 9.5 + y0, 4, 3.8), R);
                if (!back) { const Y = rnd(9 + y0), X = rnd(cx + ex * 1.5), e = '#1c4a9a'; B.rect(X - 3, Y, 2, 1, e); B.rect(X + 1, Y, 2, 1, e); B.set(X - 2, Y + 1, e); B.set(X + 1, Y + 1, e); if (a >= 4 && a <= 7) B.rect(X - 1, Y + 3, 2, 1, e); }
                if (side) arm(-0.6); else { arm(-1); arm(1); } orb(true);
            } else {
                const hot = ['#fff2b0', E[2], PX.mix(st.c1, st.c2, 0.45), st.c1, R[1]], tongue = (x, y, w, h, q, k) => { for (let i = 0; i <= h; i++) { const u = i / h, ww = w * (1 - u) * (0.8 + 0.2 * sin(ph + i * 0.7 + q)), xx = x + sin(ph + u * 5 + q) * u * 2.2; for (let j = -ww; j <= ww; j++) { const d = abs(j) / (ww + 0.01) * 0.6 + u * 0.7; B.set(rnd(xx + j), rnd(y - i), hot[min(4, k + Math.floor(d * 3))]); } } };
                [[-8, 3], [8, 3.4], [-4, 4], [4, 4], [0, 5]].forEach((q, i) => tongue(cx + q[0], 36, q[1], 9 + (i & 1) * 2, i * 1.7, 1));
                const arm = (m) => { const x = cx + m * (side ? 6 : 11) + (a && side ? s[0] * 0.5 : 0), y = 23 + y0 + (a ? s[2] : sin(ph + m)); paint(B, mask().cap(cx + m * 6, 18 + y0, 3, x, y, 2.6), [hot[4], hot[3], hot[2], hot[1]]); tongue(x, y + 2, 3.2, 8, m * 2, 0); };
                if (side) arm(1); tongue(cx, 34 + y0, 9, 20, 0, 1); paint(B, mask().ell(cx, 19 + y0, 8.5, 7), [hot[4], hot[3], hot[2], hot[1]], { fn: (x, y, c) => (hash2(x - rnd(cx), rnd(y - y0) + (st.u >> 2)) > 0.85 ? '#5a2018' : c) }); B.disc(cx, 20 + y0, 3, 3, hot[0]);
                tongue(cx - 3 + ex, 11 + y0, 2.6, 8, 1, 1); tongue(cx + 3 + ex, 11 + y0, 2.6, 7, 4, 1); tongue(cx + ex, 11 + y0, 4, 11, 2, 1); B.disc(cx + ex, 11 + y0, 4.4, 4, hot[1]); if (!back) { const X = rnd(cx + ex * 1.5), Y = rnd(11 + y0); B.rect(X - 3, Y - 1, 2, 2, '#4a1410'); B.rect(X + 1, Y - 1, 2, 2, '#4a1410'); B.rect(X - 2, Y + 2, 4, a >= 4 && a <= 7 ? 2 : 1, '#4a1410'); }
                if (side) arm(-0.6); else { arm(-1); arm(1); }
            }
        }
    }, [10, 14, 16, 6]);

    /* =====================================================================
       ÁRVORE VIVA — tronco com casca e rosto fundo, raízes como pés, galhos como braços
       leafy: copa cheia · dead: galhos secos · rot: musgo pendurado e cogumelos
       ===================================================================== */
    SP.treant = padded({
        cw: 46, ch: 46, fx: 23, fy: 45, w: 62, cyc: { walk: 9 / 0.66, run: 12 / 0.58 }, draw(B, P, st) {
            const v = st.v || 'leafy', wood = v === 'leafy' ? PX.mix('#6a4a2c', st.c1, 0.15) : PX.mix('#5a4a3a', st.c1, 0.55), R = PX.ramp(wood), F = PX.ramp(R[1]), L = PX.ramp(st.c1), G = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 12 : 9, duty = st.run ? 0.58 : 0.66;
            const s = pose(st, [-2, -1, -12], [3, 1, 2], [4, 2.5, 9]), [ox, oy] = depth(st, s[0]), sway = walk ? sin(TAU * t) * 1.2 : 0, cx = 23 + ox + (side ? 0 : sway), y0 = (walk ? cos(4 * PI * t) * 0.8 : 0) + s[1] + oy, ex = side ? 3 : 0;
            const bark = (x, y, c, up, dn) => { const X = x - rnd(cx), Y = y - rnd(y0); return up > 0 && dn > 0 && (X + (Y >> 2)) % 3 === 0 && hash2(X, Y >> 2) > 0.35 ? R[1] : v === 'rot' && hash2(X >> 1, Y >> 1) > 0.93 ? PX.mix(G[1], R[1], 0.45) : c; };
            const root1 = (g, dx, C) => { const x = 23 + dx + (side ? g[0] : 0), y = 44 - g[1] + (side ? 0 : g[0] * 0.25), m = mask().cap(cx + dx * 0.55, 33 + y0, 4, x, y - 2, 2.8).cap(x, y - 1, 1.8, x - 4, y, 1).cap(x, y - 1, 1.8, x + 5, y, 1).cap(x, y - 1, 1.6, x + 1, y, 1.2); paint(B, m, C, { fn: bark }); };
            const arm = (m, C) => { const k = a ? s[2] : (walk ? cos(TAU * t) * 2 * m : 0), x0 = cx + m * (side ? 2 : 8), y1 = 20 + y0, x2 = cx + m * (side ? 9 : 15) + (side ? (m > 0 ? 3 : -1) + max(0, s[0]) : 0), y2 = 28 + y0 + k, xe = (x0 + x2) / 2 + m * 2, ye = (y1 + y2) / 2 - 2; const q = mask().cap(x0, y1, 2.8, xe, ye, 2.2).cap(xe, ye, 2.2, x2, y2, 1.8); paint(B, q, C, { fn: bark }); [[-3, 4], [0, 5], [3, 3]].forEach((d) => { B.line(x2, y2, x2 + d[0], y2 + (k < -4 ? -d[1] : d[1]), C[2]); B.line(x2 + 1, y2, x2 + d[0] + 1, y2 + (k < -4 ? -d[1] : d[1]) - 1, C[1]); }); if (v === 'leafy') { leaf(xe, ye - 1.5, 2.8); leaf(x2 - m, y2 - 2, 1.8); } else if (v === 'rot') for (let i = 0; i < 3; i++) B.line(xe - 2 + i * 2, ye + 1, xe - 2 + i * 2, ye + 4 + (i & 1) * 2, G[1]); };
            const leaf = (x, y, r) => paint(B, mask().ell(x, y, r, r * 0.85), L, { fn: (X, Y, c, up, dn) => (up > 0 && hash2(X - rnd(cx), Y - rnd(y0)) > 0.8 ? L[3] : up > 0 && hash2(X - rnd(cx) + 9, Y - rnd(y0)) > 0.78 ? L[1] : c) });
            const twig = (pts, C) => { for (let i = 1; i < pts.length; i++) line2(B, cx + pts[i - 1][0], pts[i - 1][1] + y0, cx + pts[i][0], pts[i][1] + y0, C[2], C[1]); };
            const g1 = walk ? gait(t, S, 3, duty) : [side ? 3 : 0, 0], g2 = walk ? gait(t + 0.5, S, 3, duty) : [side ? -4 : 0, 0];
            if (side) { arm(0.8, F); root1(g2, 0, F); } else { root1(g1, -8, R); root1(g2, 8, F); if (back) { arm(-1, R); arm(1, F); } }
            if (v !== 'leafy') { twig([[-3, 14], [-8, 7], [-7, 1]], F); twig([[-8, 7], [-13, 5]], F); twig([[3, 14], [7, 6], [12, 2]], R); twig([[7, 6], [6, 0]], R); twig([[0, 12], [-1, 3]], R); twig([[12, 2], [15, 3]], R); }
            paint(B, mask().cap(cx, 14 + y0, side ? 6 : 7.5, cx, 30 + y0, side ? 6.5 : 8.5).cap(cx, 28 + y0, side ? 6.5 : 8.5, cx, 35 + y0, side ? 7 : 9), R, { fn: bark });
            if (side) root1(g1, 1, R);
            if (!back) {
                const X = rnd(cx + ex), Y = rnd(19 + y0), eye = (x) => { B.rect(x, Y - 1, 4, 4, R[0]); B.rect(x + 1, Y, 2, 2, G[3]); B.set(x + 1, Y, '#ffffff'); }; if (!side) eye(X - 6); eye(X + (side ? 0 : 2)); B.line(X - 6, Y - 3, X - 2, Y - 2, R[0]); B.line(X + 5, Y - 3, X + 1, Y - 2, R[0]); B.rect(X - 1, Y + 3, 2, 3, R[3]); B.set(X, Y + 5, R[1]);
                const o = a >= 4 && a <= 7 ? 4 : 2; B.rect(X - (side ? 1 : 4), Y + 7, side ? 6 : 8, o, R[0]); for (let i = side ? 0 : -3; i < 4; i += 2) B.set(X + i, Y + 7, R[2]); if (v === 'leafy') for (let i = -4; i <= 4; i++) B.line(X + i, Y + 11 + (o > 2 ? 1 : 0), X + i, Y + 15 - abs(i) + (i & 1), i & 1 ? G[1] : L[1]);
            } else B.line(cx - 2, 18 + y0, cx + 1, 30 + y0, R[0]);
            if (v === 'rot') [[-6, 27], [5, 31], [-3, 35]].forEach((q) => { B.rect(rnd(cx + q[0]), rnd(q[1] + y0), 4, 1, G[3]); B.rect(rnd(cx + q[0]), rnd(q[1] + 1 + y0), 4, 1, G[1]); });
            if (v === 'leafy') [[-12, 10, 5], [12, 10, 5], [-7, 6, 6], [7, 6, 6], [0, 4.5, 6.5], [-4, 11, 4.5], [5, 11, 4.5], [0, 10, 5]].forEach((q) => leaf(cx + q[0] * (side ? 0.85 : 1), q[1] + y0, q[2])); if (v === 'leafy') [[-9, 7], [3, 3], [9, 9], [-2, 9]].forEach((q) => B.set(rnd(cx + q[0]), rnd(q[1] + y0), G[3]));
            if (side) arm(0.5, R); else if (!back) { arm(-1, R); arm(1, F); }
        }
    }, [10, 10, 16, 8]);

    /* =====================================================================
       GOLEM DE CRISTAL — pilares lapidados, luz por dentro, lascas nos ombros
       AUTÔMATO — chapas rebitadas, fornalha no peito, chaminé e olho de vidro
       ===================================================================== */
    const giant = (part) => padded({
        cw: 42, ch: 42, fx: 21, fy: 41, w: 60, cyc: { walk: 9 / 0.66, run: 12 / 0.58 }, draw(B, P, st) {
            const side = st.view === 'side', a = st.act | 0, walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 12 : 9, duty = st.run ? 0.58 : 0.66, s = pose(st, [-2, -1, -14], [3, 1, -2], [4, 3, 6]), [ox, oy] = depth(st, s[0]), sw = walk ? sin(TAU * t) * 1.2 : 0;
            const q = { side, back: st.view === 'back', a, cx: 21 + ox + (side ? 0 : sw), y0: (walk ? cos(4 * PI * t) * 0.8 : 0) + s[1] + oy, R: PX.ramp(st.c1), E: PX.ramp(st.c2), hand: s[2], lean: side ? max(0, s[0]) * 0.6 : 0, st };
            const g1 = walk ? gait(t, S, 3, duty) : [side ? 3 : 0, 0], g2 = walk ? gait(t + 0.5, S, 3, duty) : [side ? -4 : 0, 0], c = walk ? cos(TAU * t) * 2 : 0, D = PX.ramp(q.R[1]);
            const foot = (g, m, C) => part.leg(B, q, q.cx + (side ? g[0] : m * 6), 40 - g[1] + (side ? 0 : g[0] * 0.25), C, side ? 0 : m), arm = (m, C) => part.arm(B, q, q.cx + (side ? (m > 0 ? 3 : -1) + q.lean + (a ? max(0, s[0]) : c * m) : m * 13), 28 + q.y0 + (a ? q.hand : side ? 0 : c * m * 0.6), C, m);
            if (side) { arm(1, D); foot(g2, 1, D); part.body(B, q); foot(g1, -1, q.R); part.head(B, q); arm(-1, q.R); } else { if (q.back) { part.head(B, q); arm(-1, q.R); arm(1, D); } foot(g1, -1, q.R); foot(g2, 1, D); part.body(B, q); if (!q.back) { arm(-1, q.R); arm(1, D); part.head(B, q); } }
        }
    }, [10, 14, 14, 8]);
    SP.crystal = giant({
        leg(B, q, x, y, C, m) { shard(B, x, y - 4, 8, 11, C, -m); shard(B, x + 1, y, 9, 6, C, 1); },
        arm(B, q, x, y, C, m) { const o = q.side ? 0 : m; shard(B, x - o * 1.5, y - 5, 7, 12, C, o * 2); if (q.hand < -6 && q.a) shard(B, x + o, y + 2, 8, 12, C, 0); else shard(B, x + o, y - 2, 8, -10, C, 0); },
        body(B, q) { const { cx, y0, R, E } = q, D = PX.ramp(R[1]); shard(B, cx - 9 + q.lean, 14 + y0, 5, 11, D, -4); shard(B, cx + 9 + q.lean, 14 + y0, 5, 10, D, 4); shard(B, cx - 5 + q.lean, 26 + y0, q.side ? 8 : 12, 16, R, -2); shard(B, cx + 5 + q.lean, 26 + y0, q.side ? 8 : 12, 15, D, 2); shard(B, cx + q.lean * 0.5, 30 + y0, q.side ? 13 : 15, 17, R, 0); if (!q.back) { B.disc(cx + q.lean, 23 + y0, 2.2, 3.2, E[3]); B.disc(cx + q.lean, 23 + y0, 1.2, 2, '#ffffff'); } B.line(cx - 4, 28 + y0, cx - 1, 19 + y0, '#ffffff'); },
        head(B, q) { const { cx, y0, R } = q, x = cx + (q.side ? 3 : 0) + q.lean * 1.5; shard(B, x - 3, 9 + y0, 4, 8, R, -2); shard(B, x + 3, 9 + y0, 4, 7, PX.ramp(R[1]), 2); shard(B, x, 8 + y0, 5, 10, R, 0); paint(B, mask().ell(x, 11 + y0, 4.8, 4), R); if (!q.back) { const X = rnd(x), Y = rnd(11 + y0), e = R[0]; if (!q.side) B.rect(X - 4, Y, 3, 2, e); B.rect(X + 1, Y, 3, 2, e); if (!q.side) B.set(X - 3, Y, '#ffffff'); B.set(X + 2, Y, '#ffffff'); } }
    });
    const plate = (B, x, y, w, h, R) => { x = rnd(x); y = rnd(y); w = rnd(w); h = rnd(h); B.rect(x, y, w, h, R[2]); B.rect(x, y, w, 1, R[3]); B.rect(x, y, 1, h, R[3]); B.rect(x + w - 1, y + 1, 1, h - 1, R[1]); B.rect(x, y + h - 1, w, 1, R[0]); if (w > 4 && h > 4) [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].forEach((k) => B.set(x + k[0], y + k[1], k[1] === 1 ? '#fff0c8' : R[1])); };
    SP.automaton = giant({
        leg(B, q, x, y, C) { B.rect(rnd(x - 1), rnd(27 + q.y0), 3, max(1, rnd(y - 34 - q.y0)), '#4a4048'); plate(B, x - 3, y - 8, 6, 6, C); plate(B, x - 4, y - 3, 9, 4, C); },
        arm(B, q, x, y, C, m) { const o = q.side ? 0 : m, sy = 15 + q.y0; B.line(x - o * 2, sy + 3, x, y - 5, '#4a4048'); B.line(x - o * 2 + 1, sy + 3, x + 1, y - 5, '#6a606a'); paint(B, mask().ell(x - o * 2, sy + 1, 4, 3.8), C); plate(B, x - 3, y - 6, 7, 8, C); [-3, 0, 3].forEach((i) => B.rect(rnd(x + i), rnd(y + 2), 2, 3, '#4a4048')); },
        body(B, q) { const { cx, y0, R, E } = q, w = q.side ? 14 : 19, x = cx - w / 2 + q.lean * 0.6; if (true) { const px = rnd(x + (q.side ? 0 : 2)); plate(B, px, 5 + y0, 4, 8, PX.ramp('#5a4a4a')); const k = q.st.w >= 0 ? q.st.w : 3; [0, 1, 2].forEach((i) => B.disc(px + 1 - i * 1.6 - (k % 4) * 0.4, 2 + y0 - i * 2.4 - (k % 4) * 0.5, 1.2 + i * 0.5, 1 + i * 0.4, i ? '#a8a0a0' : '#c8c0bc')); } plate(B, x, 12 + y0, w, 13, R); plate(B, x + 2, 24 + y0, w - 4, 5, PX.ramp(R[1])); if (!q.back) { const X = rnd(cx - (q.side ? 0 : 4) + q.lean * 0.6), W2 = q.side ? 6 : 8; B.rect(X, rnd(16 + y0), W2, 6, '#3a1a14'); B.rect(X + 1, rnd(17 + y0), W2 - 2, 4, '#ff8a2a'); B.rect(X + 1, rnd(19 + y0), W2 - 2, 2, '#ffd23a'); for (let i = 1; i < W2; i += 2) B.rect(X + i, rnd(16 + y0), 1, 6, '#3a1a14'); } else for (let i = 0; i < 3; i++) B.rect(rnd(x + 4), rnd(16 + i * 2 + y0), w - 8, 1, R[0]); },
        head(B, q) { const { cx, y0, R, E } = q, x = cx - 5 + (q.side ? 2 : 0) + q.lean; plate(B, x, 4 + y0, 10, 8, R); B.rect(rnd(x + 4), rnd(2 + y0), 2, 2, R[1]); B.set(rnd(x + 4), rnd(1 + y0), E[3]); if (!q.back) { const X = rnd(x), Y = rnd(6 + y0); B.rect(X + 1, Y, 8, 3, '#2a1c1c'); if (q.side) B.rect(X + 6, Y, 3, 2, '#7fe8ff'); else { B.rect(X + 2, Y, 2, 2, '#7fe8ff'); B.rect(X + 6, Y, 2, 2, '#7fe8ff'); } B.set(X + (q.side ? 7 : 2), Y, '#ffffff'); if (!q.side) B.set(X + 6, Y, '#ffffff'); for (let i = 2; i < 8; i += 2) B.set(X + i, Y + 4, R[0]); } }
    });

    /* =====================================================================
       COGUMELO ANDANTE — chapéu vermelho com pintas, cara no caule, pezinhos · SAPO — agacha e salta
       ===================================================================== */
    const hopper = PX.Mob.hop;
    SP.mushroom = padded({
        cw: 26, ch: 28, fx: 13, fy: 27, w: 34, cyc: { walk: 8, run: 12 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', walk = st.w >= 0, t = walk ? st.w / NW : 0, S = st.run ? 6 : 4.6, s = pose(st, [-2, 2, 0], [3, -3, 2], [5, 0, 4]), [ox, oy] = depth(st, s[0]), cx = 13 + ox, y0 = (walk ? -abs(sin(TAU * t)) * 1.4 : 0) + s[1] + oy, ln = (side ? s[2] * 0.7 : 0) + (walk && !side ? sin(TAU * t) * 1 : 0);
            [[0.5, 3], [0, -3]].forEach((q) => { const g = walk ? gait(t + q[0], S, 2.2, 0.58) : [0, 0], x = cx + (side ? g[0] + q[1] * 0.4 : q[1]), y = 26 - g[1]; B.rect(rnd(x - 2), rnd(y - 1), 5, 2, E[1]); B.rect(rnd(x - 2), rnd(y - 1), 4, 1, E[2]); B.rect(rnd(cx + q[1] * (side ? 0.3 : 0.8)), rnd(22 + y0), 2, max(1, rnd(3 - y0)), E[1]); });
            paint(B, mask().cap(cx + ln * 0.3, 21 + y0, 4.8, cx + ln * 0.6, 14 + y0, 3.8), E); [-1, 1].forEach((m) => { if (side && m < 0) return; const u = st.act >= 4 && st.act <= 7 ? -3 : 2; line2(B, cx + m * (side ? 1 : 4), 18 + y0, cx + m * (side ? 5 : 7), 18 + u + y0, E[2], E[1]); });
            if (!back) { const X = rnd(cx + ln * 0.5 + (side ? 2 : 0)), Y = rnd(18 + y0); [-3, 1].forEach((q) => { if (side && q < 0) q = -1; B.rect(X + q, Y - 1, 2, 2, P.e); B.set(X + q, Y - 1, '#ffffff'); }); B.line(X - 3, Y - 3, X - 1, Y - 2, E[0]); B.line(X + 2, Y - 3, X, Y - 2, E[0]); B.rect(X - 1, Y + 2, 3, st.act >= 4 && st.act <= 7 ? 2 : 1, RED); }
            const hx = cx + ln, m = mask().ell(hx, 11 + y0, 11, 9); m.each((x, y) => { if (y > 13 + y0) return; const e = y > 12 + y0, nx = (x - hx) / 11, sh = nx * 0.55 + (y - 5 - y0) / 9 * 0.7; B.set(x, y, e ? E[1] : sh > 0.62 ? R[1] : sh < -0.25 ? R[3] : R[2]); }); [[-6, 8, 1.7], [0, 5, 2], [6, 8, 1.6], [-2, 10, 1.2], [3.5, 11, 1]].forEach((q) => B.disc(hx + q[0], q[1] + y0, q[2], q[2] * 0.8, E[3]));
        }
    }, [8, 8, 12, 5]);
    SP.frog = padded({
        cw: 30, ch: 20, fx: 15, fy: 19, w: 34, hops: true, cyc: { walk: 15, run: 22 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), D = PX.ramp(R[1]), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, h = hopper(st, st.run ? 22 : 15, st.run ? 0.4 : 0.55), air = h.on && h.u >= 0; let fw = h.x, up = h.up * (st.run ? 8 : 6), tongue = 0; if (a) { fw = pose(st, [-1.5], [1], [1.5])[0]; tongue = a === 4 ? 6 : a === 5 ? 13 : a === 6 ? 14 : a === 7 ? 8 : 0; }
            const [ox, oy] = depth(st, fw), cx = 15 + ox, y0 = oy - up, wart = (x, y, c, u, d) => (d < 1 ? E[1] : d < 3 && u > 2 ? E[2] : u > 0 && hash2(x - rnd(cx), y - rnd(y0)) > 0.87 ? R[1] : c), eye = (x, y) => { paint(B, mask().ell(x, y, 2.3, 2.2), R); B.rect(rnd(x - 1), rnd(y - 1), 2, 2, '#ffe27a'); B.rect(rnd(x - 1), rnd(y), 2, 1, P.e); };
            if (side) {
                const st1 = air ? cos(PI * h.u) : 0;
                const hind = (dx, C) => { if (air) { const m = mask().cap(cx - 6 + dx, 13 + y0, 3, cx - 11 + dx, 15 + y0 + st1 * 2, 2).cap(cx - 11 + dx, 15 + y0 + st1 * 2, 1.6, cx - 15 + dx, 16 + y0 + st1 * 4, 1.2); paint(B, m, C); } else { paint(B, mask().ell(cx - 6 + dx, 13 + y0, 4.6, 3.8), C); B.rect(rnd(cx - 8 + dx), 17, 9, 2, C[1]); B.rect(rnd(cx - 8 + dx), 17, 8, 1, C[2]); } };
                hind(2, D); paint(B, mask().ell(cx - 2, 12 + y0, 8.5, 5.6).ell(cx + 5, 9.5 + y0, 6, 4.8), R, { fn: wart }); hind(-1, R); const fx = cx + 5 + (air ? 3 : 0); line2(B, cx + 4, 13 + y0, fx, 17 + (air ? y0 : 0), R[2], R[1]); B.rect(rnd(fx - 1), rnd(17 + (air ? y0 : 0)), 4, 1, R[2]);
                eye(cx + 5, 5 + y0); B.line(cx + 4, 11 + y0, cx + 10, 10 + y0, R[0]); if (tongue) { B.rect(rnd(cx + 8), rnd(9 + y0), 3, 3, RED); B.rect(rnd(cx + 10), rnd(10 + y0), tongue, 1, '#e8607a'); B.disc(cx + 10 + tongue, 10.5 + y0, 1.4, 1.4, '#f08a9a'); } else B.set(rnd(cx + 10), rnd(8 + y0), R[0]);
            } else {
                const ly = air ? 3 : 0; [-1, 1].forEach((m) => { paint(B, mask().ell(cx + m * 8, 13 + y0, 3.8, 3.8), m > 0 ? D : R); B.rect(rnd(cx + m * 9 - 3), rnd(17 + (air ? y0 + ly : 0)), 6, 2, m > 0 ? D[2] : R[2]); });
                if (back) { eye(cx - 5, 5 + y0); eye(cx + 5, 5 + y0); } paint(B, mask().ell(cx, 11 + y0, 8.5, 6.4), R, { fn: back ? (x, y, c, u, d) => (u > 0 && hash2(x - rnd(cx), y - rnd(y0)) > 0.85 ? R[1] : c) : (x, y, c, u, d) => (abs(x - cx) < 6 && y > 12 + y0 ? E[y > 15 + y0 ? 1 : 2] : wart(x, y, c, u, 5)) });
                if (!back) { eye(cx - 5, 5 + y0); eye(cx + 5, 5 + y0); B.line(cx - 6, 10 + y0, cx + 6, 10 + y0, R[0]); B.set(rnd(cx - 7), rnd(9 + y0), R[0]); B.set(rnd(cx + 6), rnd(9 + y0), R[0]); [-1, 1].forEach((m) => { line2(B, cx + m * 4, 14 + y0, cx + m * 5, 17 + (air ? y0 + 2 : 0), R[2], R[1]); }); if (tongue) { B.rect(rnd(cx - 2), rnd(10 + y0), 5, 3, RED); B.rect(rnd(cx), rnd(12 + y0), 2, rnd(tongue * 0.5), '#e8607a'); } }
            }
        }
    }, [10, 14, 18, 6]);

    /* =====================================================================
       SANGUESSUGA — corpo de anéis que encolhe e estica, boca redonda de dentes
       ===================================================================== */
    SP.leech = padded({
        cw: 36, ch: 16, fx: 18, fy: 15, w: 42, cyc: { walk: 9, run: 12 }, draw(B, P, st) {
            const R = PX.ramp(st.c1), E = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, t = st.w >= 0 ? st.w / NW : 0, k = st.w >= 0 ? sin(PI * t) : 0, s = pose(st, [-3, -4], [6, -4], [9, 0]), open = a >= 3 && a <= 7, wet = PX.mix(R[3], '#ffffff', 0.45);
            const mouth = (x, y, r) => { B.disc(x, y, r, r, E[1]); B.disc(x, y, r - 1, r - 1, '#2a0a10'); for (let i = 0; i < 6; i++) B.set(rnd(x + cos(i / 6 * TAU) * (r - 1.2)), rnd(y + sin(i / 6 * TAU) * (r - 1.2)), BONE); };
            if (side) { const x0 = 5 + k * 4, x1 = 28 + max(0, s[0]) - k * 2 + min(0, s[0]); let hy = 11; for (let i = 0; i <= 12; i++) { const u = i / 12, x = x0 + (x1 - x0) * u, y = 11.5 - k * 5 * sin(PI * u) + (u > 0.65 ? (u - 0.65) * (s[1] - 3) * 2 : 0), r = 1.8 + 2.4 * sin(PI * min(1, u * 0.8 + 0.12)); hy = y; B.disc(x, y, r, r, i & 1 ? R[1] : R[2]); B.rect(rnd(x - 1), rnd(y - r), 2, 1, i & 1 ? R[2] : wet); B.set(rnd(x), rnd(y + r - 1), E[2]); } mouth(x1 + 2, hy, open ? 3.4 : 2.4); }
            else { const sg = back ? -1 : 1, dy = s[0] * 0.4 * sg; for (let i = 0; i <= 6; i++) { const j = back ? 6 - i : i, y = 5 + j * 1.3 + (back ? 0 : dy * j / 6) - k * 2 * sin(PI * j / 6), r = 3 + sin(PI * (j + 1) / 8) * 1.6; B.disc(18 + sin(j + t * TAU) * 0.6, y, r + 0.6, r - 0.6, j & 1 ? R[1] : R[2]); B.set(17, rnd(y - r + 1.6), wet); } if (!back) mouth(18, 12 + dy, open ? 4 : 3); }
        }
    }, [8, 8, 16, 11]);

    /* =====================================================================
       SERPENTES ESPECIAIS — naja (capelo aberto), rainha (capelo e coroa), marinha (crista e nadadeira), hidra (três cabeças)
       ===================================================================== */
    SP.serpent = padded({
        cw: 44, ch: 34, fx: 22, fy: 33, w: 54, flap: 0.5, cyc: { walk: 11, run: 14 }, draw(B, P, st) {
            const v = st.v || 'cobra', R = PX.ramp(st.c1), E = PX.ramp(st.c2), D = PX.ramp(R[1]), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, ph = st.w >= 0 ? st.w / NW * TAU : 0, br = a ? 0 : sin(st.u / 12 * TAU) * 0.6, s = pose(st, [-5, -1], [9, 6], [11, 9]), hood = v === 'cobra' || v === 'queen', sea = v === 'sea', open = a >= 4 && a <= 7;
            const belly = (x, y, c, up, dn) => (dn < 1 ? E[1] : dn < 2 && up > 1 ? E[2] : up > 0 && (x + y) % 4 === 0 ? R[1] : c);
            const head = (x, y, C) => {   // de lado
                paint(B, mask().ell(x, y, 3.6, 2.6).cap(x + 1, y + 0.4, 2.2, x + 5, y + 0.9, 1.5), C); B.set(rnd(x + 1), rnd(y - 1), '#ffd23a'); B.set(rnd(x + 2), rnd(y - 1), P.e);
                if (open) { B.rect(rnd(x + 2), rnd(y + 1), 5, 3, RED); B.set(rnd(x + 5), rnd(y + 1), '#ffffff'); B.set(rnd(x + 5), rnd(y + 2), '#ffffff'); B.line(x + 1, y + 4, x + 6, y + 5, C[1]); } else { B.line(x + 6, y + 2, x + 9, y + 2, '#d8342b'); B.set(rnd(x + 9), rnd(y + 3), '#d8342b'); }
                if (sea || v === 'hydra') { B.line(x - 1, y - 2, x - 5, y - 5, E[2]); B.line(x - 2, y - 1, x - 6, y - 2, E[1]); } if (v === 'queen') { [[-2, -4], [0, -5], [2, -4]].forEach((q) => { B.line(x + q[0], y - 2, x + q[0], y + q[1], '#fbe38a'); }); B.rect(rnd(x - 2), rnd(y - 3), 5, 1, '#d8a634'); B.set(rnd(x), rnd(y - 3), '#e0503a'); }
            };
            const headF = (x, y, C) => { paint(B, mask().ell(x, y, 3.6, 3), C); if (!back) { B.set(rnd(x - 3), rnd(y), '#ffd23a'); B.set(rnd(x + 2), rnd(y), '#ffd23a'); if (open) { B.rect(rnd(x - 2), rnd(y + 1), 4, 3, RED); B.set(rnd(x - 2), rnd(y + 1), '#ffffff'); B.set(rnd(x + 1), rnd(y + 1), '#ffffff'); } else { B.line(x, y + 3, x, y + 5, '#d8342b'); } } if (sea || v === 'hydra') [-1, 1].forEach((m) => B.line(x + m * 3, y - 1, x + m * 6, y - 4, E[2])); if (v === 'queen') { [-3, 0, 2].forEach((q) => B.line(x + q, y - 3, x + q, y - 5 - (q ? 0 : 1), '#fbe38a')); B.rect(rnd(x - 3), rnd(y - 3), 6, 1, '#d8a634'); } };
            if (side) {
                const m = mask(); for (let i = 0; i <= 26; i++) { const u = i / 26, x = 2 + i * 1.05, y = 30 + sin(i * 0.62 + ph) * 1.6 * (1 - u * 0.4), r = v === 'hydra' ? 0.8 + min(1, u * 1.6) * 4.6 : 0.8 + min(1, u * 1.8) * 2; m.ell(x, y - r * 0.6, r, r); } paint(B, m, R, { fn: belly });
                if (sea) for (let i = 0; i < 9; i++) { const x = 7 + i * 2.5; B.line(x, 27 + sin(i * 1.5 + ph) * 1.3, x - 2, 23 + sin(i * 1.5 + ph) * 1.3 + (i & 1), i & 1 ? E[1] : E[2]); }
                const neck = (bx, hx, hy, C, r) => { const n = mask(), sx = bx - 4 - (a && a < 4 ? 3 : 0); for (let i = 0; i <= 12; i++) { const u = i / 12, k = 1 - u; n.ell(k * k * bx + 2 * k * u * sx + u * u * (hx - 1), k * k * 27 + 2 * k * u * (hy + 8) + u * u * hy, r, r); } paint(B, n, C, { fn: (x, y, c, up, dn) => (!n.has(x + 1, y) ? E[2] : (y % 3 === 0 && n.has(x - 1, y)) ? C[1] : c) }); };
                if (v === 'hydra') { [[24, 24, 7, 1, D], [26, 33, 14, 0.5, D], [23, 30, 4, 0.8, R]].forEach((q, i) => { const hx = q[1] + s[0] * q[3], hy = q[2] + s[1] * q[3] + sin(st.u / 12 * TAU + i * 2) * 1; neck(q[0], hx, hy, q[4], 2.4); head(hx, hy, q[4]); }); paint(B, mask().ell(23, 27, 6, 4.4), R, { fn: belly }); }
                else { const hx = 30 + s[0], hy = (sea ? 11 : 10) + s[1] + br; if (hood) { const n = mask(); n.ell(hx - 3, hy + 5, 3.6, 5.4); paint(B, n, PX.ramp(R[1])); } neck(25, hx, hy, R, 2.3); if (hood) { paint(B, mask().ell(hx - 1.4, hy + 5, 2.4, 5), E, { fn: (x, y, c) => ((y - rnd(hy)) % 2 ? E[1] : c) }); } head(hx, hy, R); }
            } else {
                const dy = s[0] * 0.45 * (back ? -1 : 1), wv = sin(ph) * 1; const coil = () => { const r = v === 'hydra' ? 1.3 : 1; paint(B, mask().ell(22 - wv, 29, 11 * r, 4), D, { fn: belly }); paint(B, mask().ell(22 + wv, 25.5, 8 * r, 3.6), R, { fn: belly }); };
                coil(); const nk = (x, y, C, r) => { paint(B, mask().cap(22 + (x - 22) * 0.3, 25, r + 0.4, x, y, r), C, { fn: (X, Y, c) => (!back && abs(X + 0.5 - (22 + (x - 22) * (0.3 + 0.7 * (25 - Y) / (25 - y)))) < 1.6 ? E[(Y & 1) + 1] : c) }); };
                if (v === 'hydra') [[12, 12, D], [32, 12, D], [22, 7, R]].forEach((q, i) => { const y = q[1] + dy + s[1] * 0.5 + sin(st.u / 12 * TAU + i * 2); nk(q[0], y, q[2], 2.6); headF(q[0], y, q[2]); });
                else { const y = 10 + dy + br + s[1] * 0.4; if (hood) { paint(B, mask().ell(22, y + 5, 7, 6.6), R, { fn: (X, Y, c, up, dn) => (!back && abs(X + 0.5 - 22) < 4.5 && dn > 1 && up > 1 ? E[(Y % 3 === 0) ? 1 : 2] : c) }); if (back) { B.disc(20, y + 5, 1.5, 1.5, E[2]); B.disc(25, y + 5, 1.5, 1.5, E[2]); } } nk(22, y, R, 2.3); if (sea && back) for (let i = 0; i < 6; i++) B.line(22, y + 2 + i * 3, 22, y + i * 3, E[2]); headF(22, y, R); }
            }
        }
    }, [8, 8, 20, 6]);

    /* =====================================================================
       PLANTA CARNÍVORA — boca de dentes num caule que chicoteia, folhas no chão
       ===================================================================== */
    SP.flytrap = padded({
        cw: 36, ch: 36, fx: 18, fy: 35, w: 48, flap: 0.5, cyc: { walk: 6, run: 9 }, draw(B, P, st) {
            const L = PX.ramp(st.c1), F = PX.ramp(L[1]), H = PX.ramp(st.c2), side = st.view === 'side', back = st.view === 'back', a = st.act | 0, ph = st.w >= 0 ? st.w / NW * TAU : 0, s = pose(st, [-5, -1], [9, 5], [11, 9]), [ox, oy] = depth(st, s[0]), br = a ? 0 : sin(st.u / 12 * TAU), hx = 18 + (side ? 4 : 0) + ox + (a ? 0 : br * 0.8), hy = 11 + s[1] + oy + br * 0.4, open = a >= 3 && a <= 5 ? 3 : a >= 6 && a <= 7 ? 0 : 1.6;
            const lf = (x, y, w, C) => { const m = mask().tri(18, 32, x, y, 18 + (x - 18) * 0.5, 34).tri(18, 31, x, y, 18 + (x - 18) * 0.55, y - w); paint(B, m, C); B.line(18, 32, x - (x - 18) * 0.15, y, C[1]); };
            const w = sin(ph) * 1.2; lf(4 - w, 30, 4, F); lf(32 + w, 30, 4, F); lf(8 + w, 34, 3, L); lf(28 - w, 34, 3, L);
            const n = mask(), k0 = side ? 11 : 18 + br; for (let i = 0; i <= 14; i++) { const u = i / 14, k = 1 - u; n.ell(k * k * 18 + 2 * k * u * k0 + u * u * hx, k * k * 32 + 2 * k * u * 22 + u * u * (hy + 3), 2 - u * 0.4, 2 - u * 0.4); } paint(B, n, L); [[0.35, -1], [0.6, 1]].forEach((q) => { const y = 32 - q[0] * 18; B.line(17 + (side ? -3 : 0), y, 17 + q[1] * 3 + (side ? -3 : 0), y - 1, L[3]); });
            if (side) {
                const up = mask().ell(hx + 1, hy - open * 0.6, 7.5, 5), lo = mask().ell(hx + 1, hy + 2 + open, 6.5, 4); lo.each((x, y) => { if (y >= hy + 2 + open * 0.8) B.set(x, y, y > hy + 4 + open ? H[1] : H[2]); }); B.rect(rnd(hx - 3), rnd(hy), 10, max(1, rnd(2 + open)), RED); up.each((x, y) => { if (y <= hy + 0.5 - open * 0.4) B.set(x, y, y < hy - 3 - open * 0.5 ? H[3] : (hash2(x - rnd(hx), y - rnd(hy)) > 0.8 ? '#f6e8c8' : H[2])); }); for (let i = -2; i <= 7; i += 2) { B.set(rnd(hx + i), rnd(hy + 1 - open * 0.4), BONE); B.set(rnd(hx + i + 1), rnd(hy + 1 + open), BONE); } B.line(hx - 6, hy, hx - 3, hy + 3, L[2]);
            } else {
                [[-7, 0], [7, 0], [-5, -5], [5, -5], [0, -7]].forEach((q) => paint(B, mask().ell(hx + q[0], hy + q[1], 2.6, 2.4), F)); paint(B, mask().ell(hx, hy, 7.6, 6.6), H, { fn: (x, y, c, up) => (up > 0 && hash2(x - rnd(hx), y - rnd(hy)) > 0.86 ? '#f6e8c8' : c) }); if (!back) { B.disc(hx, hy + 1, 5, 2 + open * 0.8, RED); for (let i = -4; i <= 3; i += 2) { B.set(rnd(hx + i), rnd(hy - 0.6 - open * 0.6), BONE); B.set(rnd(hx + i + 1), rnd(hy + 2 + open * 0.6), BONE); } }
            }
        }
    }, [8, 8, 20, 6]);
})(typeof window !== 'undefined' ? window : globalThis);
