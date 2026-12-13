/* ============================================================
   MiniScape 2D - PIXEL ART: quadrúpedes e dragões desenhados à mão
   (substitui as versões de bolhas do pixelmob.js)
   Rampas: c1 = pelo/corpo (A a c C), c2 = barriga/detalhe (Q q p P)
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M, SP = PX.Mob.SP;
    const sin = Math.sin, PI = Math.PI;

    /* perna com joelho: coxa grossa, canela fina, casco/pata */
    function leg(B, hx, hy, fx, gy, w, C, D, foot, lift, knee) {
        const ky = Math.round(hy + (gy - hy) * 0.5) - lift, kx = Math.round((hx + fx) / 2) + (knee || 0);
        for (let i = 0; i < w; i++) B.line(hx + i - (w >> 1), hy, kx + i - (w >> 1), ky, i === 0 ? C : D);
        const lw = Math.max(1, w - 1);
        for (let i = 0; i < lw; i++) B.line(kx + i - (lw >> 1), ky, fx + i - (lw >> 1), gy - 1 - lift, i === 0 ? C : D);
        B.rect(fx - (lw >> 1), gy - lift, lw + 1, 1, foot);
    }
    // marcha em diagonal (trote): pares (traseira-esq + dianteira-dir) alternam
    const GAIT = [0, 2, 0, -2];
    function gait(f, pair) { const d = GAIT[f & 3] * (pair ? -1 : 1); const lift = (f & 1) && d > 0 ? 1 : 0; return [d, lift]; }

    function beast(K) {
        return {
            cw: K.cw, ch: K.ch, fx: K.cw >> 1, fy: K.ch - 1, w: K.w, draw(B, P0, st) {
                const P = PX.pal({ c1: st.c1, c2: st.c2, extra: K.extra || {} });
                const f = st.frame | 0, a = st.atk || 0, gy = K.ch - 2;
                const bob = (f === 1 || f === 3) ? -1 : 0;
                const lunge = Math.round(a * (K.lunge || 2)), dip = a > 0.3 ? 1 : 0;
                const far = PX.pal({ c1: PX.ramp(st.c1)[1], c2: PX.ramp(st.c2)[1] });
                if (st.view === 'side') {
                    const [dA, lA] = gait(f, 0), [dB, lB] = gait(f, 1);
                    const L = K.legs;   // [backX, frontX], hipY
                    // pernas de longe (mais escuras)
                    leg(B, L.b + 1, L.hy + bob, L.b + 1 + dB, gy, L.w, far.a, far.A, P.A, lB, L.kb);
                    leg(B, L.f + 1 + lunge, L.hy + bob, L.f + 1 + dA + lunge, gy, L.w, far.a, far.A, P.A, lA, L.kf);
                    if (K.tail) K.tail(B, P, f, bob, st);
                    B.map(K.side, K.sx + Math.round(lunge * 0.5), K.sy + bob, P);
                    if (K.head) K.head(B, P, f, bob + dip, lunge, a, st);
                    // pernas de perto
                    leg(B, L.b, L.hy + bob, L.b + dA, gy, L.w, P.c, P.a, P.A, lA, L.kb);
                    leg(B, L.f + lunge, L.hy + bob, L.f + dB + lunge, gy, L.w, P.c, P.a, P.A, lB, L.kf);
                    if (K.over) K.over(B, P, f, bob, lunge, a);
                } else {
                    const back = st.view === 'back', cx = K.cw >> 1;
                    const up1 = f === 1 ? 1 : 0, up3 = f === 3 ? 1 : 0;
                    const F = K.fb;
                    const lw = F.lw, hy = gy - F.leg, by = hy + 2 - F.body_f.length, hdy = by - F.head_f.length + (F.ov || 3);
                    const col = (x, top, up, C, D) => { B.rect(x, top, lw, gy - top - up, D); B.rect(x, top, 1, gy - top - up, C); B.rect(x, gy - up, lw, 1, P.A); };
                    col(cx - F.out - lw, hy + bob, up3, far.c, far.a); col(cx + F.out, hy + bob, up1, far.c, far.a);
                    B.map(back ? F.body_b : F.body_f, cx - (F.body_f[0].length >> 1), by + bob, P);
                    col(cx - F.inn - lw, hy + bob + 1, up1, P.c, P.a); col(cx + F.inn, hy + bob + 1, up3, P.c, P.a);
                    if (back) { if (F.tail_b) { const tm = F.tail_b[(f >> 1) & 1] || F.tail_b[0]; B.map(tm, cx - (tm[0].length >> 1), by + 1 + bob, P); } if (F.head_b) B.map(F.head_b, cx - (F.head_b[0].length >> 1), hdy + bob, P); }
                    else { const hm = a > 0.3 && F.head_atk ? F.head_atk : F.head_f; B.map(hm, cx - (hm[0].length >> 1), hdy + bob + dip, P); }
                }
            }
        };
    }

    /* ================= LOBO ================= */
    const WOLF_SIDE = M(`
|..................aa....|
|.....aaaaaaaaaaaaaCCa...|
|...aCCCCCCCCCCCCCCCCCa..|
|..aCCCCCCCCCcccccccCCca.|
|.acCCCcccccccccccccccca.|
|.accccccccccccccccccca..|
|.acccccccccccccccqqqa...|
|..accaaaaaaaacccqqqa....|
|...aa.......aaaaaa......|`);
    const WOLF_HEAD = M(`
|..a.a.......|
|.aCaCa......|
|.aCCCCaa....|
|aCCCCYeCaa..|
|aCCCCCCCCCaz|
|.aCCCCcccccz|
|..aqqqqaaaa.|
|...aqqqq....|`);
    const WOLF_HEAD_ATK = M(`
|..a.a.......|
|.aCaCa......|
|.aCCCCaa....|
|aCCCCYeCaa..|
|aCCCCCCCCCaz|
|.aCCCCcww.ww|
|..aqqqqz....|
|...aqqqw.ww.|
|....aqqqqqa.|`);
    const WOLF_TAIL = [M(`
|.aCa.....|
|aCCCa....|
|.aCcCa...|
|..acCca..|
|....aCCa.|`), M(`
|.........|
|aaCa.....|
|aCCCCa...|
|.aacCCa..|
|....aCCa.|`)];
    SP.wolf = beast({
        cw: 38, ch: 24, w: 44, sx: 4, sy: 8, lunge: 3,
        legs: { b: 9, f: 22, hy: 14, w: 3, kb: -1, kf: 1 },
        side: WOLF_SIDE,
        head(B, P, f, bob, lunge, a) { B.map(a > 0.3 ? WOLF_HEAD_ATK : WOLF_HEAD, 24 + lunge, 3 + bob, P); },
        tail(B, P, f, bob) { B.map(WOLF_TAIL[f & 1], 0, 6 + bob, P); },
        fb: {
            lw: 2, out: 4, inn: 1, leg: 6, ov: 3,
            body_f: M(`
|..aCCCCCCca..|
|.aCCqqqqqcca.|
|aCCqqPPqqqcca|
|aCcqqqqqqqcca|
|.aCcqqqqqcca.|
|..accccccaa..|`),
            body_b: M(`
|..aCCCCCCca..|
|.aCCCCCCccca.|
|aCCCCcccccca.|
|aCCcccccccca.|
|.aCcccccccaa.|
|..aaccccaaa..|`),
            head_f: M(`
|.a.......a.|
|aCa.....aca|
|aCCaaaaacca|
|aCCCCCCccca|
|.aYeCCCeYa.|
|.aCCqqqcca.|
|..aqqzzqa..|
|...aqqqa...|
|....aaa....|`),
            head_atk: M(`
|.a.......a.|
|aCa.....aca|
|aCCaaaaacca|
|aCCCCCCccca|
|.aYeCCCeYa.|
|.aCCqqqcca.|
|..awqzzwa..|
|..azzzzza..|
|...wqqqw...|
|....aaa....|`),
            head_b: M(`
|.a.......a.|
|aCa.....aca|
|aCCaaaaacca|
|aCCCCCCccca|
|.aCCCCCcca.|
|..aaaaaaa..|`),
            tail_b: [M(`
|..aCa..|
|.aCCCa.|
|.aCcCa.|
|..aca..|`), M(`
|...aCa.|
|..aCCCa|
|..aCcCa|
|...aca.|`)]
        },
        extra: { Y: '#ffcf3a', z: '#1a1418', w: '#f4f0e6' }
    });

    /* ================= VACA ================= */
    SP.cow = beast({
        cw: 40, ch: 28, w: 48, sx: 3, sy: 7, lunge: 2,
        legs: { b: 9, f: 25, hy: 16, w: 4, kb: -1, kf: 0 },
        side: M(`
|....aaaaaaaaaaaaaaaaaaa.....|
|...aCCCCCCCCCCCCCCCCCCCa....|
|..aCCCqqqqCCCCCCCCCCCCCca...|
|..aCCqqqqqqCCCCCCqqqCCcca...|
|.aCCCqqqqqCCCCCCqqqqqccca...|
|.aCCCCqqqCCCCCCCCqqqcccca...|
|.aCCCCCCCCCCcccccccccccca...|
|..aCcccccccccccccccccccaa...|
|..accccccccccc11ccccccaa....|
|...aaaaaaaaaa1111aaaaaa.....|`),
        tail(B, P, f) { const w = f & 1; B.line(4, 9, 2 - w, 17, P.a); B.line(3, 9, 1 - w, 16, P.c); B.rect(1 - w, 17, 2, 2, P.Q); },
        head(B, P, f, bob, lunge, a) {
            B.map(M(`
|.ww.......|
|..ww.aa...|
|.aaaaCCa..|
|aCCaCCCCa.|
|.aaCCeCCCa|
|...aCCCC11|
|...aC11111|
|....a1z11z|
|.....1111.|`), 26 + lunge, 4 + bob + (a > 0.3 ? 2 : 0), P);
        },
        fb: {
            lw: 3, out: 5, inn: 1, leg: 6, ov: 4,
            body_f: M(`
|..aCCCCCCCCa..|
|.aCCCqqqCCcca.|
|aCCCqqqqqCcccA|
|aCCCCqqqCCcccA|
|aCCCCCCCCccccA|
|.aCcccccccccA.|
|..aaaaaaaaaa..|`),
            body_b: M(`
|..aCCCCCCCCa..|
|.aCCqqqCCCcca.|
|aCCqqqqqCcqqcA|
|aCCCqqqCCqqqcA|
|aCCCCCCCcccccA|
|.aCcccc11cccA.|
|..aaaa1111aa..|`),
            head_f: M(`
|w..........w|
|ww.aaaaaa.ww|
|.waCCCCCCaw.|
|aaCCCCCCccaa|
|aCaeCCCCeaca|
|..aCCCCcca..|
|..a111111a..|
|..1z1111z1..|
|...111111...|`),
            head_b: M(`
|w..........w|
|ww.aaaaaa.ww|
|.waCCCCCCaw.|
|aaCCCCCCccaa|
|aCaCCCCCcaca|
|..aaaaaaaa..|`),
            tail_b: [M(`
|.c.|
|.c.|
|.c.|
|QQQ|`), M(`
|..c|
|.c.|
|.c.|
|QQ.|`)]
        },
        extra: { '1': '#f0a8b0', z: '#7a3a44', w: '#f2ead4', e: '#1a1424' }
    });

    /* ================= PORCO ================= */
    SP.pig = beast({
        cw: 32, ch: 22, w: 40, sx: 4, sy: 7, lunge: 2,
        legs: { b: 9, f: 19, hy: 15, w: 3, kb: 0, kf: 0 },
        side: M(`
|...aaaaaaaaaaaaa...|
|..aCCCCCCCCCCCCCa..|
|.aCCCCCCCCCCCCCCca.|
|aCCCCCCCCCCCCcccca.|
|aCcccccccccccccccca|
|.acccccccccccccccA.|
|..aaccccccccccccA..|
|....aaaaaaaaaaaa...|`),
        tail(B, P, f) { B.set(3, 9, P.a); B.set(2, 8, P.a); B.set(3, 7, P.a); B.set(2, 6 + (f & 1), P.a); },
        head(B, P, f, bob, lunge) {
            B.map(M(`
|.aa.....|
|aCCa....|
|.aCCaa..|
|aCCCCCa.|
|aCCeCCCpa|
|aCCCCCpzp|
|.aCCCCpzp|
|..aaaaaa.|`), 20 + lunge, 5 + bob, P);
        },
        fb: {
            lw: 2, out: 4, inn: 1, leg: 4, ov: 4,
            body_f: M(`
|..aCCCCCCa..|
|.aCCCCCCcca.|
|aCCCCCCcccca|
|aCCcccccccca|
|.aCcccccccA.|
|..aaaaaaaA..|`),
            body_b: M(`
|..aCCCCCCa..|
|.aCCCCCCcca.|
|aCCCCCCcccca|
|aCCcccccccca|
|.aCcccccccA.|
|..aaaaaaaA..|`),
            head_f: M(`
|aa......aa|
|aCa....aca|
|.aCCCCCCa.|
|aCCCCCCcca|
|aCeCCCCeca|
|aCCppppcca|
|.aCpzzpca.|
|..appppa..|
|...aaaa...|`),
            head_b: M(`
|aa......aa|
|aCa....aca|
|.aCCCCCCa.|
|..aaaaaa..|`),
            tail_b: [M(`|.a.|\n|a.a|\n|.a.|`), M(`|a..|\n|.a.|\n|a..|`)]
        },
        extra: { z: '#7a3a44', e: '#1a1424' }
    });

    /* ================= JAVALI ================= */
    SP.boar = beast({
        cw: 34, ch: 24, w: 42, sx: 3, sy: 6, lunge: 3,
        legs: { b: 9, f: 21, hy: 16, w: 3, kb: 0, kf: 0 },
        side: M(`
|......A.A.A.A.A.A.....|
|....aAaAaAaAaAaAaAa...|
|...aCCCCCCCCCCCCCCCa..|
|..aCCCCCCCCCCCCCCCCCa.|
|.aCCCCcccccccccccCCCa.|
|.aCccccccccccccccccca.|
|.acccccccccccccccccca.|
|..acccccccccccccccaa..|
|...aaaaaaaaaaaaaaa....|`),
        tail(B, P, f) { B.line(3, 9, 1, 12 + (f & 1), P.A); },
        head(B, P, f, bob, lunge, a) {
            B.map(M(`
|.aa.......|
|aCCa......|
|aCCCaa....|
|aCCCCCaaa.|
|aCCrCCCCCa|
|aCCCCCCC11|
|.aCCCCCa1z|
|..aaawwa11|
|....w..w..|`), 21 + lunge, 7 + bob + (a > 0.3 ? 1 : 0), P);
        },
        fb: {
            lw: 2, out: 4, inn: 1, leg: 5, ov: 4,
            body_f: M(`
|.A.A.A.A.A.A.|
|.aCCCCCCCCca.|
|aCCCCCCCCccca|
|aCCcccccccccA|
|aCcccccccccaA|
|.aaaaaaaaaaA.|`),
            body_b: M(`
|.A.A.A.A.A.A.|
|.aCCCCCCCCca.|
|aCCCCCCCCccca|
|aCCcccccccccA|
|aCcccccccccaA|
|.aaaaaaaaaaA.|`),
            head_f: M(`
|aa......aa|
|aCa....aCa|
|.aCCCCCCa.|
|aCCCCCCcca|
|arCCCCCCra|
|aCC1111cca|
|w.a1zz1a.w|
|ww.1111.ww|
|...aaaa...|`),
            head_b: M(`
|aa......aa|
|aCa....aCa|
|.aCCCCCCa.|
|..aaaaaa..|`),
            tail_b: [M(`|A|\n|A|\n|A|`), M(`|.A|\n|A.|\n|A.|`)]
        },
        extra: { '1': '#c88a7a', z: '#4a2020', w: '#f4ecd8', r: '#e83a2a' }
    });

    /* ================= OVELHA ================= */
    SP.sheep = beast({
        cw: 32, ch: 22, w: 40, sx: 3, sy: 4, lunge: 2,
        legs: { b: 9, f: 19, hy: 14, w: 2, kb: 0, kf: 0 },
        side: M(`
|.....aCCa.aCCa.....|
|...aCCCCCaCCCCCa...|
|..aCCCCCCCCCCCCCa..|
|.aCCCCCCCCCCCCCCCa.|
|aCCCCCCCCCCCCCCCCCa|
|aCCCCCCCCCCCCCCCCca|
|.aCCCCCCCCCCCCCCca.|
|aCCCCcCCCCCCCcCcca.|
|.aCcca.aCcca.acaa..|
|..aa....aaa...a....|`),
        head(B, P, f, bob, lunge) {
            B.map(M(`
|.aCCa...|
|aCCCCa..|
|qaqqqqq.|
|.qqwqqq.|
|.qqzqqqq|
|..qqqqqz|
|...qqqq.|`), 19 + lunge, 3 + bob, P);
        },
        fb: {
            lw: 2, out: 3, inn: 1, leg: 4, ov: 3,
            body_f: M(`
|..aCCa.aCCa..|
|.aCCCCaCCCCa.|
|aCCCCCCCCCCca|
|aCCCCCCCCCCca|
|aCCCCCCCCCCca|
|.aCCCCCCCCca.|
|..acCCCCCca..|
|...aaaaaaa...|`),
            body_b: M(`
|..aCCa.aCCa..|
|.aCCCCaCCCCa.|
|aCCCCCCCCCCca|
|aCCCCCCCCCCca|
|aCCCCCCCCCCca|
|.aCCCCCCCCca.|
|..acCCCCCca..|
|...aaaaaaa...|`),
            head_f: M(`
|...aCCa...|
|..aCCCCa..|
|qq.qqqq.qq|
|.qqwqqwqq.|
|...qqqq...|
|...qzzq...|
|....qq....|`),
            head_b: M(`
|...aCCa...|
|..aCCCCa..|
|qq.aCCa.qq|`)
        },
        extra: { z: '#1a1418', w: '#f4f0e6' }
    });

    /* ================= CERVO ================= */
    SP.deer = beast({
        cw: 34, ch: 34, w: 46, sx: 6, sy: 14, lunge: 2,
        legs: { b: 10, f: 21, hy: 20, w: 2, kb: -1, kf: 1 },
        side: M(`
|...aaaaaaaaaaaaaaa..|
|.aaCCCCwCCCwCCCCCa..|
|aqCCCwCCCCCCCwCCCCa.|
|aqCCCCCCCwCCCCCCCca.|
|.aCcccccccccccccccca|
|..accccccccccccccca.|
|...aqqqqqqqqqqqqqa..|
|....aaaaaaaaaaaaa...|`),
        head(B, P, f, bob, lunge, a) {
            const y0 = 1 + bob + (a > 0.3 ? 3 : 0);
            B.map(M(`
|y.y.y....|
|.yyy.y.y.|
|..y.yyy..|
|....y....|
|...aa....|
|..aCCaa..|
|.aCCCCCa.|
|.aCCeCCqq|
|..aCCCqqz|
|..aCCaqq.|
|..aCCa...|
|.aCCa....|
|.aCCa....|
|aCCa.....|`), 20 + lunge, y0, P);
        },
        fb: {
            lw: 2, out: 3, inn: 1, leg: 10, ov: 4,
            body_f: M(`
|..aCCCCCCa..|
|.aCCCCCCcca.|
|aCCqqqqqccca|
|aCCqqqqqccca|
|.aCcccccccA.|
|..aaaaaaaA..|`),
            body_b: M(`
|..aCCCCCCa..|
|.aCCwCCwcca.|
|aCCCCwCCccca|
|aCCCqqqcccca|
|.aCcqqqcccA.|
|..aaaaaaaA..|`),
            head_f: M(`
|y.y.....y.y|
|.yy.y.y.yy.|
|..y.y.y.y..|
|...yy.yy...|
|aa.aaaaa.aa|
|aCaaCCCCaca|
|.aaCCCCCaa.|
|..aeCCCea..|
|..aCCCCca..|
|...aqqqa...|
|...aqzqa...|
|...aCCCa...|
|...aCCCa...|
|...aCCca...|`),
            head_b: M(`
|y.y.....y.y|
|.yy.y.y.yy.|
|..y.y.y.y..|
|...yy.yy...|
|aa.aaaaa.aa|
|aCaaCCCCaca|
|.aaCCCCCaa.|
|..aCCCCca..|
|..aCCCCca..|
|...aCCCa...|
|...aCCCa...|
|...aCCCa...|
|...aCCca...|`),
            tail_b: [M(`|.ww.|\n|wwww|\n|.ww.|`)]
        },
        extra: { y: '#d8c49a', z: '#1a1418', w: '#fbf3e0', e: '#1a1424' }
    });

    /* ================= DRAGÕES (perfil sempre; o motor espelha) ================= */
    // dragão adulto: 64x46. Rampas: c1 escamas, c2 barriga/chamas
    const DRAGON = M(`
|..........................................wA...............|
|.........................................wwaA...............|
|..........................aaa...........wa.aA..............|
|........................aaCCCaa........w..aCCa.............|
|.......................aCCCCCCCa......w...aCCCCa............|
|......................aCCCCCCCCCa....w...aCCCCCCa...........|
|.....................aCCcaaaacCCCa..w...aCCCCYeCaaaa........|
|....................aCCca.....acCCaw...aCCCCCCCCCCCCaz......|
|...................aCCa........acCCa..aCCCCCCCCCcccccz......|
|..................aCCa..........acCCaaCCCCCcaaaaqqqqa.......|
|.................aCCa............aCCCCCCCca...wqwqw........|
|................aCCa.............aCCCCCca..................|
|...............aCca.............aCCCCCca...................|
|..............aCca..............aCCCCca....................|
|.............aCca..............aCCCCCa.....................|
|............aCca..............aCCCCCa......................|
|...........aCca.....aaaaaaaaaaCCCCCca.......................|
|..........aCca...aaCCCCCCCCCCCCCCCCa........................|
|.........aCca..aaCCCCCCCCCCCCCCCCCCca.......................|
|........aCa..aaCCCCCCCCCCCCCCCcccccqa.......................|
|.......aCa..aCCCCCCCCCCCCCCcccccccqqa.......................|
|......aa...aCCCCCCCCCCCcccccccccqqqqa.......................|
|...........aCCCCCCCCcccccccccqqqqqqa........................|
|..........aCCCCCcccccccccccqqqqqqqa.........................|
|.........aCCcccccccccccqqqqqqqqqqa..........................|
|.......aaCcccccaaaaaaaaqqqqqqqqaa...........................|
|.....aaCcccaa........aaaaaaaaa..............................|
|...aaCcccaa.................................................|
|..aCccaa....................................................|
|.aCcaa......................................................|
|aCca........................................................|
|aaA.........................................................|`);
    // asa: 3 quadros (cima, meio, baixo); presa no ombro
    const DWING = [M(`
|........................a|
|......................aaC|
|...................aaaCCa|
|................aaaCCCCa.|
|.............aaaCCcCCCa..|
|..........aaaCCccccCCa...|
|.......aaaCCcccc1cCCa....|
|....aaaCCccc11cc1cCa.....|
|..aaCCcc11ccc1ccc1a......|
|.aCc1cc1cccc1cc1ca.......|
|aa.a.a1a.a.a1a.aa........|`), M(`
|.........................|
|.........................|
|........................a|
|..................aaaaaaC|
|............aaaaaCCCCCCa.|
|.......aaaaaCCCCccccCCa..|
|....aaaCCcccc1cccc1cCa...|
|..aaCCcc1ccc1ccc1ccca....|
|.aCcc1cc1ccc1ccc1caa.....|
|aCa.a.a1a.a.a1a.aa.......|
|aa.......................|`), M(`
|.........................|
|.........................|
|.........................|
|.........................|
|.....................aaaa|
|..............aaaaaaCCCCa|
|.......aaaaaaaCCCCccccCa.|
|....aaaCCcccccc1ccccca...|
|..aaCcc1cccc1cccc1caa....|
|.aCc1ccc1ccc1caaaaa......|
|aa.aa.a1a.aaa............|`)];
    function dragonDraw(B, st, big) {
        const P = PX.pal({ c1: st.c1, c2: st.c2, extra: { Y: '#ffd23a', z: '#1a1014', w: '#f4ecd8', A: '#efe6cf', '1': PX.ramp(st.c1)[0] } });
        const PF = PX.pal({ c1: PX.ramp(st.c1)[1], c2: st.c2, extra: { '1': PX.ramp(st.c1)[0] } });
        const f = st.frame | 0, a = st.atk || 0, fl = Math.floor((st.t || 0) * 5) % 4, wf = [0, 1, 2, 1][fl];
        const gy = 45, bob = (f === 1 || f === 3) ? -1 : 0, rise = [0, -1, -2, -1][fl];
        const ox = 0, oy = 8 + bob + rise;
        // asa de longe
        B.map(DWING[wf], 10, oy - 2, PF);
        // pernas de longe
        const [dA, lA] = gait(f, 0), [dB, lB] = gait(f, 1);
        leg(B, 21, oy + 24, 21 + dB, gy, 4, PF.c, PF.a, P.A, lB, -1);
        leg(B, 32, oy + 22, 32 + dA, gy, 4, PF.c, PF.a, P.A, lA, 1);
        B.map(DRAGON, ox, oy, P);
        // boca/fogo
        if (a > 0.3) {
            const fr = ['#ff4a1a', '#ff8a2a', '#ffd23a', '#fff6c0'];
            for (let i = 0; i < 12; i++) for (let j = -2; j <= 2; j++) { if (Math.abs(j) > 1 + (i >> 2)) continue; const c = fr[Math.max(0, 3 - Math.abs(j) - (i > 8 ? 1 : 0))]; B.set(54 + i, oy + 9 + j + (i >> 2), c); }
        }
        // pernas de perto + garras
        leg(B, 24, oy + 25, 24 + dA, gy, 5, P.C, P.c, P.A, lA, -1);
        leg(B, 35, oy + 23, 35 + dB, gy, 4, P.C, P.c, P.A, lB, 1);
        // asa de perto
        B.map(DWING[wf], 4, oy - 4, P);
    }
    SP.dragon = { cw: 66, ch: 47, fx: 33, fy: 46, w: 150, sideOnly: true, draw(B, P, st) { dragonDraw(B, st, true); } };
    SP.dragon.w = 150 * 128 / 150;   // 66 px * 2 = 132 unidades: escala ~1.1 no tamanho padrão
    SP.whelp = { cw: 66, ch: 47, fx: 33, fy: 46, w: 64 * 2.1, sideOnly: true, draw(B, P, st) { dragonDraw(B, st, false); } };
})(typeof window !== 'undefined' ? window : globalThis);
