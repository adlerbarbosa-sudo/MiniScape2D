/* ============================================================
   MiniScape 2D - DRAGÃO MONTARIA em pixel (usa as asas de wings.js)
   O dragão está sempre no ar, e tudo sai da mesma fase da batida (u): o corpo sobe
   quando a asa empurra para baixo, a cauda e o pescoço acompanham com atraso.
     parado   paira, batida lenta
     andando  voo tranquilo, pescoço erguido
     correndo corpo esticado, pescoço à frente, batida larga e rápida
   Cresce por estágio (0 filhote .. 3 adulto). Só o desenho muda; a colisão é do jogo.
     PX.Drake.mount(ctx, x, y, { view, flip, wp: batidas (contínuo), mv, run, stage, t }, cavaleiro) -> assento
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Beast || !PX.Wings) return;
    const { Mask, paint } = PX.Beast, W = PX.Wings, M = PX.M, U = 2, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.round;
    const PAL = [
        { c: '#5cb86a', bel: '#f2e4a8', wm: '#a8c85a', horn: '#f3e8c4', sp: '#e8c86a', eye: '#ffe27a' },
        { c: '#3f9f58', bel: '#ecd890', wm: '#c0b048', horn: '#eadcaa', sp: '#e0b050', eye: '#ffd24a' },
        { c: '#2a8650', bel: '#e2c878', wm: '#cf9a3a', horn: '#e6d089', sp: '#e8b040', eye: '#ffc23a' },
        { c: '#1c6a4a', bel: '#dcb85c', wm: '#d2822c', horn: '#f2dc98', sp: '#f0c040', eye: '#ff9a2a' }
    ];
    const SZ = [0.8, 0.9, 1.02, 1.16], HORN = [3, 5, 7, 9.5], WR = [20, 24, 29, 35], SPK = [1.6, 2, 2.5, 3];
    // cabeça de lado: testa alta, arcada sobre o olho, focinho que desce até a narina, boca comprida com presas e queixo fino
    const HS = M(`
|...LLLL..........|
|.LLCCCCLL........|
|LCCCCCCCaaL......|
|CCCCCCaaYeCLL....|
|cCCCCCCYYeCCCLLL.|
|cCCCCCCCCCCCCCaCL|
|.cCCCcCCCCCCCCCCC|
|.ccCCcaaaaaaaaaac|
|..ccCCcwqqwqqqw..|
|...ccCCqqqqqqq...|
|....ccqqqqq......|`);
    const HF = M(`
|...aaaaaaa...|
|..aCCCCCCCa..|
|.aCCCCCCCCCa.|
|.aaaCCCCCaaa.|
|.aCYeaCaeYCa.|
|.acCCCCCCCca.|
|..aCCCCCCCa..|
|..aczCCCzca..|
|..aqqqqqqqa..|
|...wqqqqqw...|
|....aaaaa....|`);
    const HB = M(`
|...aaaaaaa...|
|..aCCC6CCCa..|
|.aCCCC6CCCCa.|
|.aCCCC6CCCCa.|
|.acCCC6CCCca.|
|..acCC6CCca..|
|...aaaaaaa...|`);
    // filhote (dragõezinhos, pixelpet.js): cabeça pequena e redonda, olho grande
    const HS2 = M(`
|..LLLL....|
|.LCCCCL...|
|LCCCCCCL..|
|CCCCCweCLL|
|cCCCCYeCCC|
|.ccCCCCCac|
|..cqqqqqq.|`), HF2 = M(`
|..LLLLLL..|
|.LCCCCCCL.|
|.CweCCewC.|
|.CYeCCeYC.|
|.cCCCCCCc.|
|..caCCac..|
|...qqqq...|`), HB2 = M(`
|..LL66LL..|
|.LCC66CCL.|
|.CCC66CCC.|
|.cCC66CCc.|
|..cc66cc..|`);
    // variantes: cores próprias e tamanho por nível (1..10); no 10 é a forma bruta
    const VAR = {
        fogo: [{ c: '#e0542c', bel: '#ffdc9a', wm: '#f08a3a', horn: '#f6e6bc', sp: '#ffb03a', eye: '#ffe27a' }, { c: '#b8301e', bel: '#ffb84a', wm: '#ee6a1c', horn: '#3a2226', sp: '#ffa02a', eye: '#ffe04a' }],
        gelo: [{ c: '#74c2ee', bel: '#f0faff', wm: '#a8e0fa', horn: '#eef8ff', sp: '#d8f4ff', eye: '#2a6ac8' }, { c: '#3a86cc', bel: '#dff6ff', wm: '#7ad4f6', horn: '#f0fbff', sp: '#c8f4ff', eye: '#b8f8ff' }]
    };
    const size = (l) => l >= 10 ? 1 : 0.44 + 0.3 * [0, 0, 0.125, 0.25, 0.55, 0.62, 0.7, 1, 1.08, 1.16][Math.max(1, l | 0)];   // salto em cada evolução, como em pixelpet.js
    const SD = { m: '#8e2a2e', m2: '#5e181e', g: '#e8bc4a', l: '#7a4520', L: '#b87838', st: '#4a2a16' };   // cores da sela
    const BW = 200, BH = 170, OX = 100, OY = 122;   // tela do sprite e o ponto do chão

    function build(view, u, mode, st, vr, sad) {
        const lv = st, T = vr ? { k: size(lv), P: VAR[vr][lv >= 10 ? 1 : 0], h: lv >= 10 ? 8 : 1.5 + lv * 0.3, w: lv >= 10 ? 29 : 11 + lv, s: lv >= 10 ? 2.8 : 1.3 } : { k: SZ[st], P: PAL[st], h: HORN[st], w: WR[st], s: SPK[st] }, tiny = vr && lv < 10; if (vr) st = lv >= 10 ? 2 : 0;
        const k = T.k, P = T.P, R1 = PX.ramp(P.c), R2 = PX.ramp(P.bel), RS = PX.ramp(P.sp), RH = PX.ramp(P.horn), F1 = PX.ramp(R1[1]);
        const pal = PX.pal({ c1: P.c, c2: P.bel, extra: { Y: P.eye, z: '#140c10', w: '#fbf6e6', '6': P.sp } });
        pal.L = R1[3]; pal.C = R1[2]; pal.c = R1[1]; pal.a = R1[0]; const run = mode === 'run', idle = mode === 'idle', p = TAU * u, amp = run ? 3 : idle ? 1.6 : 2.4;
        const lift = -cos(p - 0.5) * amp, cy = OY - rnd((15 + (run ? 3 : idle ? 0 : 1.5)) * k + lift), cx = OX;   // mais alto logo depois da batida para baixo
        const lag = (a) => sin(p - 0.5 - a);
        const back = new PX.Buf(BW, BH), front = new PX.Buf(BW, BH); let B = back;
        const mk = () => new Mask(BW, BH), K = (v) => v * k, X = (v) => cx + v * k, Y = (v) => cy + v * k;
        const put = (fn) => { const L = new PX.Buf(BW, BH); fn(L); W.stamp(B, L.outline(), 0, 0); };   // cada peça tem o próprio contorno: nada se mistura nem some
        const wing = (side, sx, sy, far) => W.stamp(B, W.layer({ kind: 'dragon', view, side, far, u, mode: run ? 'fly' : 'walk', amp: idle ? 0.8 : 1, R: T.w * (view === 'side' ? 1.18 : 1), c1: P.wm, c2: P.c, w: BW, h: BH, sx, sy }), 0, 0);
        const horn = (L, x, y, dx, dy, bend) => { const n = T.h, a = [x, y], c = [x + dx * n * 0.55, y + dy * n * 0.55 + bend], b = [x + dx * n, y + dy * n + bend * 0.2]; W.bone(L, a, c, st > 1 ? 1.5 : 1.1, 1, RH[2]); W.bone(L, c, b, 0.9, 0.5, RH[3]); L.set(rnd(x), rnd(y), RH[1]); };
        const claws = (L, x, y, d) => { for (let i = 0; i < 3; i++) L.set(rnd(x + (d ? (i - 1) * 1.6 : i * 1.5)), rnd(y), '#f0e6c8'); };
        const scale = (x, y, col, up, dn) => (up > 1 && dn > 1 && (y - cy) % 3 === 0 && ((x + ((y - cy) % 6 === 0 ? 2 : 0)) % 4 + 4) % 4 === 0 ? PX.mix(R1[2], R1[1], 0.6) : null);
        const spikes = (L, m, x0, x1, stp) => { const s = mk(); for (let x = x0; x <= x1; x += stp) { const xx = rnd(x); let y = 0; while (y < BH && !m.has(xx, y)) y++; if (y < BH) s.tri(xx - 1.3, y + 1, xx + 1.3, y + 1, xx - 1.4, y - T.s); } paint(L, s, RS, { top: 0 }); };

        if (view === 'side') {
            const sx = rnd(X(5.5)), sy = rnd(Y(-6.2)), wx = Math.min(X(-3), sx - 8);   // o cavaleiro senta na base do pescoço e as asas nascem atrás da sela: nunca passam por dentro dele
            wing(-1, wx + 2, Y(-4), true);
            const leg = (hx, hy, kx, ky, fx, fy, w, R) => put((L) => { const m = mk(); m.cap(X(hx), Y(hy), K(w), X(kx), Y(ky), K(w * 0.62)).cap(X(kx), Y(ky), K(w * 0.6), X(fx), Y(fy), Math.max(1, K(w * 0.42))); paint(L, m, R); claws(L, X(fx) - 1, Y(fy) + K(w * 0.42) + 0.6); });
            const sw = lag(0.6) * 0.9, hl = run ? [-14, 6.4, -20, 7.6] : [-5.5, 9, -10.5, 11.5];
            leg(-6, 3, hl[0] + 2, hl[1] - 1 + sw, hl[2] + 3, hl[3] - 1 + sw, 3.4, F1); leg(9, 3, run ? 6 : 12, 7, run ? 1 : 9.5, (run ? 8 : 10.5) - sw, 2.6, F1);
            put((L) => {   // cauda, corpo e pescoço numa peça só
                const t = (i) => lag(0.5 + i * 0.75) * (1 + i * 0.9), dn = run ? 0.4 : 1, tl = [[-9, 0, 5], [-16, 2.4 * dn + t(0) * 0.6, 3.7], [-23, 4 * dn + t(1) * 0.8, 2.7], [-30, 3.4 * dn + t(2), 1.9], [-36, 1 * dn + t(3), 1.1]];
                const m = mk(); m.chain(tl.map((q) => [X(q[0]), Y(q[1]), Math.max(0.9, K(q[2]))]));
                m.ell(X(-6), Y(0.6), K(7), K(5.8)); m.ell(X(1), Y(0.2), K(8), K(5.9)); m.ell(X(7.5), Y(-0.8), K(6.4), K(6.2));
                const nb = lag(1.1) * 0.8, nk = run ? [[10, -1.5, 5], [17, -4, 4], [23, -6 + nb * 0.5, 3.4], [28, -7.5 + nb, 3]] : [[10, -1.5, 5], [17, -4.5, 4], [21, -9.5 + nb * 0.5, 3.4], [23, -15 + nb, 3]];
                m.chain(nk.map((q) => [X(q[0]), Y(q[1]), K(q[2])]));
                paint(L, m, R1, { fn: (x, y, col, up, dn2) => {
                    const px = (x - cx) / k, low = dn2 <= (px > 0 ? 2 : 1); if (low && px > -9) return dn2 === 0 ? R2[1] : ((x + (y & 1)) % 3 === 0 ? R2[1] : R2[2]);
                    return up === 0 ? R1[3] : scale(x, y, col, up, dn2); } });
                spikes(L, m, X(-27), sx - 8, Math.max(3, K(3.6))); spikes(L, m, sx + 8, X(run ? 25 : 20), Math.max(3, K(3.6)));
                { const e = tl[4], q = tl[3], tx = X(e[0]), ty = Y(e[1]), a = Math.atan2(e[1] - q[1], e[0] - q[0]), s = mk(), r = K(4.6); s.tri(tx + cos(a) * r, ty + sin(a) * r, tx + cos(a + 2.1) * r * 0.75, ty + sin(a + 2.1) * r * 0.75, tx + cos(a - 2.1) * r * 0.75, ty + sin(a - 2.1) * r * 0.75); paint(L, s, RS); }
                const h = nk[3], hx = rnd(X(h[0])) - (tiny ? 3 : 5), hy = rnd(Y(h[1])) - (tiny ? 5 : 6);
                horn(L, hx + 3, hy + 2, -1, run ? -0.18 : -0.5, run ? -0.5 : 0.8); L.map(tiny ? HS2 : HS, hx, hy, pal); if (st >= 2) horn(L, hx + 2, hy + 6, -0.55, -0.05, 0.3);
            });
            leg(-6, 3.4, hl[0], hl[1] + sw, hl[2], hl[3] + sw, 4, R1); leg(8, 3.6, run ? 5 : 11, 7.6, run ? -1 : 8, (run ? 9 : 11.4) - sw, 2.9, R1);
            if (sad !== false) put((L) => {   // sela: cilha por baixo da barriga, manta com franja dourada, assento de couro com encosto e pomo
                const by = rnd(Y(6)); L.rect(sx - 1, sy + 4, 2, Math.max(1, by - sy - 4), SD.st); L.rect(sx - 1, by - 2, 2, 1, SD.g);
                L.rect(sx - 6, sy + 1, 13, 4, SD.m); L.rect(sx - 5, sy + 5, 11, 1, SD.m2); L.rect(sx - 6, sy + 4, 13, 1, SD.g); for (let i = -5; i < 6; i += 2) L.set(sx + i, sy + 5, SD.g);
                L.rect(sx - 5, sy, 11, 2, SD.l); L.rect(sx - 4, sy, 9, 1, SD.L); L.rect(sx - 7, sy - 3, 2, 5, SD.l); L.set(sx - 7, sy - 3, SD.g); L.set(sx - 6, sy - 3, SD.g); L.rect(sx + 6, sy - 2, 2, 4, SD.l); L.set(sx + 6, sy - 3, SD.g); L.set(sx + 7, sy - 3, SD.g);
            });
            B = front; wing(1, wx, Y(-3), false);   // asa de perto: na frente de tudo, com a raiz atrás do encosto
            return { back, front, seat: { x: (sx - OX) * U, y: (sy - OY) * U } };
        }
        const rw = Math.max(7, K(6.5)), bk = view === 'back', tw = lag(1) * 2.2, fl = lag(0.6) * 0.7;
        const leg = (s, x0, y0, x1, y1, w, R) => put((L) => { const m = mk().cap(X(s * x0), Y(y0), K(w), X(s * x1), Y(y1), Math.max(1.2, K(w * 0.6))); paint(L, m, R); claws(L, X(s * x1), Y(y1) + K(w * 0.6) + 0.4, 1); });
        if (bk) {   // de costas: cabeça lá na frente (atrás de tudo), a cauda vem na direção da tela
            put((L) => { const m = mk().chain([[X(0), Y(-3), K(4.4)], [X(0), Y(run ? -9 : -11), K(3.4)]]); paint(L, m, R1); const hy = rnd(Y(run ? -13 : -17)); [-1, 1].forEach((s) => horn(L, cx + s * 4 + (s < 0 ? 0 : -1), hy, s * 0.5, -0.8, -0.4)); tiny ? L.map(HB2, cx - 5, hy, pal) : L.map(HB, cx - 6, hy - 1, pal); });
            [-1, 1].forEach((s) => leg(s, 6, 3, 8, 9 + fl * s, 3.2, R1));
            put((L) => {
                const m = mk(); m.ell(cx, Y(-1), K(7), K(5.6)); m.ell(cx, Y(2.4), K(7.6), K(5.4)); paint(L, m, R1, { fn: (x, y, c, up, dn) => scale(x, y, c, up, dn) });
                const t = mk().chain([[cx, Y(4), K(4.2)], [X(tw * 0.5), Y(9), K(3.2)], [X(tw), Y(14), K(2.3)], [X(tw * 1.5), Y(18.5), Math.max(0.9, K(1.3))]]); paint(L, t, R1);
                for (let i = 0; i < 7; i++) { const q = i / 6, y = Y(-5 + q * 19), x = X(q < 0.4 ? 0 : tw * (q - 0.4) * 1.7), s = mk().tri(x - 1.5, y + 1, x + 1.5, y + 1, x, y - T.s * (1.2 - q * 0.5)); paint(L, s, RS, { top: 0 }); }
                const s = mk(), sx = X(tw * 1.5), sy = Y(19.5), r = K(4); s.tri(sx, sy + r, sx - r * 0.8, sy - r * 0.2, sx + r * 0.8, sy - r * 0.2); paint(L, s, RS);
            });
            const sy = rnd(Y(-6.4)); if (sad !== false) put((L) => { L.rect(cx - 8, sy + 1, 16, 5, SD.m); L.rect(cx - 8, sy + 5, 16, 1, SD.g); });   // manta
            B = front; wing(-1, cx - rw, Y(-3), false); wing(1, cx + rw, Y(-3), false);   // de costas, as asas estão mais perto da tela que o cavaleiro, e nascem dos lados dele
            if (sad !== false) put((L) => { L.rect(cx - 5, sy - 1, 10, 4, SD.l); L.rect(cx - 4, sy - 1, 8, 1, SD.L); L.rect(cx - 5, sy + 2, 10, 1, SD.g); });   // encosto da sela
        } else {   // de frente: a cabeça vem para a tela, abaixo do cavaleiro
            put((L) => { const t = mk().chain([[cx, Y(2), K(3)], [X(-tw), Y(8), K(2.2)], [X(-tw * 1.6), Y(12.5), Math.max(0.9, K(1.2))]]); paint(L, t, F1); const s = mk(), sx = X(-tw * 1.6), sy = Y(13), r = K(3); s.tri(sx, sy + r, sx - r * 0.8, sy, sx + r * 0.8, sy); paint(L, s, RS); });
            wing(-1, cx - rw, Y(-3), false); wing(1, cx + rw, Y(-3), false);
            [-1, 1].forEach((s) => leg(s, 5.5, 3, 8.5, 8.5 - fl * s, 3, F1));
            put((L) => { const m = mk(); m.ell(cx, Y(0.4), K(8), K(6.4)); m.ell(cx, Y(-2.6), K(6.6), K(4.6)); paint(L, m, R1); });
            { const sy = rnd(Y(-6.4)); if (sad !== false) put((L) => { L.rect(cx - 8, sy + 1, 16, 6, SD.m); L.rect(cx - 8, sy + 6, 16, 1, SD.g); L.rect(cx - 6, sy, 12, 2, SD.l); L.rect(cx - 5, sy, 10, 1, SD.L); }); }   // manta e assento
            B = front;
            put((L) => { const m = mk(); m.ell(cx, Y(0.6), K(6.8), K(6.6)); m.chain([[cx, Y(-1), K(5.4)], [cx, Y(run ? 2 : -3), K(4.4)]]); paint(L, m, R1, { fn: (x, y, c, up, dn) => (Math.abs(x + 0.5 - cx) < K(4) && up > 1 ? ((y - cy) % 3 === 0 ? R2[1] : R2[2]) : null) }); });
            [-1, 1].forEach((s) => leg(s, 5, 4, 5.4, 9.5 + fl * s, 2.5, R1));
            put((L) => { const hy = rnd(Y(run ? 1.5 : -3.5) + lag(1.1) * 0.8) - 5; [-1, 1].forEach((s) => { horn(L, cx + s * 4 + (s < 0 ? 0 : -1), hy + 1, s * 0.75, -0.6, -0.5); if (st >= 2) horn(L, cx + s * 5 + (s < 0 ? 0 : -1), hy + 6, s * 0.5, 0.05, 0.2); }); tiny ? L.map(HF2, cx - 5, hy + 2, pal) : L.map(HF, cx - 6, hy, pal); if (st >= 1) { const s = mk().tri(cx - 1.4, hy + 1, cx + 1.4, hy + 1, cx, hy - T.s); paint(L, s, RS, { top: 0 }); } });
        }
        return { back, front, seat: { x: 0, y: (rnd(Y(-6.4)) - OY) * U } };
    }

    function crop(B) {   // guarda só a área usada
        let x0 = BW, y0 = BH, x1 = -1, y1 = -1; for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (B.p[y * BW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return null; const C = new PX.Buf(x1 - x0 + 1, y1 - y0 + 1); for (let y = 0; y < C.h; y++) for (let x = 0; x < C.w; x++) C.p[y * C.w + x] = B.p[(y + y0) * BW + x + x0];
        return { cv: C.canvas(), x: x0 - OX, y: y0 - OY };
    }
    function frame(view, f, mode, st, vr, sad) { return PX.cached('drk|' + view + '|' + f + '|' + mode + '|' + st + (vr ? '|' + vr + (sad ? 1 : 0) : ''), () => { const r = build(view, f / W.N, mode, st, vr, vr ? !!sad : undefined); return { back: crop(r.back), front: r.front && crop(r.front), seat: r.seat }; }); }

    function mount(ctx, x, y, o, rider) {
        const v = o.view === 'front' || o.view === 'back' ? o.view : 'side', st = Math.max(0, Math.min(3, o.stage | 0)), mode = o.mv > 0.3 ? (o.run ? 'run' : 'walk') : 'idle', sc = o.scale || 1, fl = v === 'side' && o.flip < 0 ? -1 : 1;
        const r = frame(v, W.frameOf(o.wp == null ? (o.t || 0) * 0.9 : o.wp), mode, st), X = rnd(x), Y = rnd(y), hi = -r.seat.y;
        ctx.fillStyle = 'rgba(0,0,0,' + (0.32 - hi * 0.0025).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(X, Y + 1, 22 * SZ[st] * sc * (1.1 - hi * 0.004), 6 * SZ[st] * sc, 0, 0, TAU); ctx.fill();
        const dy = -(o.lift || 0), blit = (q) => { if (!q) return; const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(X, Y + dy); if (fl < 0) ctx.scale(-1, 1); ctx.drawImage(q.cv, q.x * U * sc, q.y * U * sc, q.cv.width * U * sc, q.cv.height * U * sc); ctx.restore(); ctx.imageSmoothingEnabled = pre; };
        blit(r.back); const seat = { x: X + r.seat.x * fl * sc, y: Y + dy + r.seat.y * sc }; if (rider) rider(seat); blit(r.front);
        if (st >= 3) for (let i = 0; i < 6; i++) { const q = ((o.t || 0) * 0.5 + i / 6) % 1, a = i * 2.4; ctx.fillStyle = i & 1 ? '#ffd24a' : '#ff9a2a'; if (q < 0.8) ctx.fillRect(rnd((X + sin(a + q * 3) * (20 + q * 14)) / U) * U, rnd((Y + dy - 14 - q * 60) / U) * U, U, U); }   // fagulhas do adulto (opacas)
        return seat;
    }
    /* retrato (ícone da sela, painel): o dragão inteiro, em pixel, do maior tamanho inteiro que cabe */
    function portrait(S, stage) {
        return PX.cached('drp|' + S + '|' + (stage | 0), () => {
            const r = frame('side', 1, 'idle', Math.max(0, Math.min(3, stage | 0))), ps = [r.back, r.front], x0 = Math.min(...ps.map((v) => v.x)), y0 = Math.min(...ps.map((v) => v.y)), q = { cv: document.createElement('canvas') };   // corpo e asa de perto juntos
            q.cv.width = Math.max(...ps.map((v) => v.x + v.cv.width)) - x0; q.cv.height = Math.max(...ps.map((v) => v.y + v.cv.height)) - y0; ps.forEach((v) => q.cv.getContext('2d').drawImage(v.cv, v.x - x0, v.y - y0));
            const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
            const k = S / Math.max(q.cv.width, q.cv.height), z = k >= 2 ? Math.floor(k) : k; g.imageSmoothingEnabled = z < 1; g.drawImage(q.cv, Math.round((S - q.cv.width * z) / 2), Math.round((S - q.cv.height * z) / 2), q.cv.width * z, q.cv.height * z); return c;
        });
    }
    PX.Drake = { mount, portrait, frame, size, PAL };
})(typeof window !== 'undefined' ? window : globalThis);
