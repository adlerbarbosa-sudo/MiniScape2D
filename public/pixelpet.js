/* ============================================================
   MiniScape 2D - PETS E MONTARIAS em pixel (menos o Dragão Jovem, que é do pixeldrake.js)
   Tudo é pintado direto na grade (1 pixel = 2 unidades do mundo), em três vistas e três marchas:
     parado   respira, abana a cauda, pisca
     andando  sequência lateral, sempre com patas no chão
     correndo galope de verdade: as de trás empurram juntas, o corpo estica e recolhe
   Crescimento: 10 tamanhos de pet (aqui, lvl 1..10; o nível do jogo vai a 30 e PetData.petArt diz o tamanho): forma nova no 4 e no 7, e no 10 EVOLUI para a forma bruta; a montaria tem 4 fases (níveis 15/40/100) e na última vira a forma bruta.
     PX.Pet.pet(ctx, id, x, y, o)            seguidor (o.lvl 1..10; o.view, o.flip, o.t, o.ph, o.wp, o.mv, o.run, o.sleep)
     PX.Pet.mount(ctx, kind, id, x, y, o, cavaleiro)   kind 'mount' (o.stage 0..3) ou 'pet' (já evoluído). Chama cavaleiro(assento)
     PX.Pet.RIDE[id] = jeito de montar  { legs, lean: [andando, correndo], ... } (pets.js e pixelhook.js)
     PX.Pet.stride(kind, id, lvl, run) = quanto a passada (o.ph) anda por unidade do mundo
   Só o desenho muda; a colisão é do jogo.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX || !PX.Beast || !PX.Wings) return;
    const { Mask, paint, limb, step } = PX.Beast, Wg = PX.Wings, U = 2, N = 12, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.round, max = Math.max, min = Math.min, abs = Math.abs;
    const mix = PX.mix, _rw = {}, light = (c) => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16) > 660;
    // pelo branco: a sombra é cinza frio, sem puxar para o azul vivo
    const ramp = (c) => (light(c) ? _rw[c] || (_rw[c] = [mix(c, '#3a4060', 0.55), mix(c, '#5a6284', 0.28), c, '#ffffff']) : PX.ramp(c)), OUT = '#140c12', clamp = (v, a, b) => v < a ? a : v > b ? b : v;

    /* ---------------- tela do quadro: (0,0) = chão, no meio do bicho; y para cima é negativo ---------------- */
    function Stage(w, up, down) { this.W = w * 2; this.H = up + down; this.OX = w; this.OY = up; this.back = new PX.Buf(this.W, this.H); this.front = null; this.cur = this.back; this.seat = null; }
    Stage.prototype.buf = function () {
        const S = this, B = new PX.Buf(S.W, S.H), P = PX.Buf.prototype;
        B.set = function (x, y, c) { P.set.call(B, Math.floor(x) + S.OX, Math.floor(y) + S.OY, c); }; B.get = function (x, y) { return P.get.call(B, Math.floor(x) + S.OX, Math.floor(y) + S.OY); }; return B;
    };
    Stage.prototype.mask = function () { return new Mask(this.W, this.H, this.OX, this.OY); };
    Stage.prototype.put = function (fn) { const L = this.buf(); fn(L); Wg.stamp(this.cur, L.outline(), 0, 0); };   // cada camada com o próprio contorno
    Stage.prototype.toFront = function () { this.front = this.front || new PX.Buf(this.W, this.H); this.cur = this.front; };
    Stage.prototype.wing = function (o) { Wg.stamp(this.cur, Wg.layer(Object.assign({ w: this.W, h: this.H }, o, { sx: o.sx + this.OX, sy: o.sy + this.OY })), 0, 0); };
    const poly = (m, p) => { for (let i = 1; i + 1 < p.length; i++) m.tri(p[0][0], p[0][1], p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]); return m; };
    // tufos: pontas em volta de uma elipse, do ângulo a0 ao a1 (0 = direita, 90 = baixo). droop puxa as pontas para trás/baixo
    function tufts(m, cx, cy, rx, ry, a0, a1, n, len, dx, dy) {
        for (let i = 0; i < n; i++) {
            const a = (a0 + (a1 - a0) * (n > 1 ? i / (n - 1) : 0.5)) * PI / 180, w = (a1 - a0) / n * PI / 180 * 0.85, l = len * (i % 2 ? 0.72 : 1);
            m.tri(cx + cos(a - w) * rx, cy + sin(a - w) * ry, cx + cos(a + w) * rx, cy + sin(a + w) * ry, cx + cos(a) * (rx + l) + (dx || 0), cy + sin(a) * (ry + l) + (dy || 0));
        } return m;
    }
    // língua de fogo: três cores, do miolo para a ponta
    const FIRE = ['#c8321a', '#f0701c', '#ffb52e', '#fff0a0'], ICE = ['#2a62b0', '#4aa8e8', '#9ae4ff', '#f0fdff'], SOUL = ['#17607e', '#2fb4dc', '#8ff0ff', '#f2ffff'], DARK = ['#2c1250', '#5c2a9c', '#9a5ce0', '#dcb8ff'];
    function flame(L, S, x, y, s, u, seed, C, dx, dy) {
        dx = dx || 0; dy = dy == null ? -1 : dy; const w = sin(TAU * (u * 2 + seed * 0.37)) * 0.28, l = s * (1.75 + 0.35 * sin(TAU * (u * 3 + seed * 0.61)));
        [[1, 1, 0], [0.72, 0.74, 1], [0.44, 0.48, 2]].forEach((q) => { const r = s * 0.62 * q[0], m = S.mask(), tx = x + dx * l * q[1] - dy * w * s, ty = y + dy * l * q[1] + dx * w * s; m.ell(x, y, max(0.6, r), max(0.6, r)); m.tri(x + dy * r, y - dx * r, x - dy * r, y + dx * r, tx, ty); m.each((a, b) => L.set(a, b, C[q[2]])); });
    }

    /* ---------------- marcha dos quadrúpedes ---------------- */
    // devolve bacia (P), peito (C), cabeça (H) deslocados e as quatro patas { x, up, a } em pixels do tamanho k
    function gaitOf(mode, u, k, D) {
        const g = { P: [0, 0], C: [0, 0], H: [0, 0], f: {}, tail: 0, lift: 0 }, sl = (D.st || 9) * k, hop = !!D.hop;
        if (mode === 'idle' || mode === 'sleep') { const b = sin(TAU * u) * 0.45; g.C = [0, b * 0.8]; g.P = [0, b * 0.3]; g.H = [0, sin(TAU * u - 0.7) * 0.5]; g.tail = sin(TAU * u); g.f = { nh: { x: 0, up: 0, a: 8 }, fh: { x: 1.8 * k, up: 0, a: 8 }, nf: { x: 0.4 * k, up: 0, a: 4 }, ff: { x: -1.4 * k, up: 0, a: 4 } }; return g; }
        if (mode === 'walk' && !hop) {
            const d = 0.62, L = (D.lift || 2.2) * k, s = (t, fold) => step(u - t, sl, L, d, fold), b = (t) => -0.7 * k * cos(2 * TAU * (u - t));
            g.f = { nh: s(0, 30), nf: s(0.25, 55), fh: s(0.5, 30), ff: s(0.75, 55) }; g.P = [0, b(0.31)]; g.C = [0, b(0.06)]; g.H = [0.4 * b(0.18), b(0.12) * 0.8]; g.tail = sin(TAU * u); return g;
        }
        // galope (coelho: o mesmo desenho, mais baixo andando e bem alto correndo)
        const big = mode === 'run' ? 1 : 0.55, d = 0.32, S2 = sl * (hop ? 1.05 : 1.42) * (mode === 'run' ? 1 : 0.7), L = (D.lift || 2.2) * k * (hop ? 1 : 1.9), s = (t, fold) => step(u - t, S2, L, d, fold), ext = cos(TAU * (u - 0.36)), air = max(0, cos(TAU * (u - 0.88)));
        g.lift = -(hop ? 4.2 : 1.8) * k * big * air; const pit = sin(TAU * (u + 0.02)) * 1.5 * k * big;
        g.P = [-ext * 1.3 * k * big, g.lift + pit * 0.85]; g.C = [ext * 1.5 * k * big, g.lift - pit]; g.H = [ext * 0.8 * k * big, pit * 0.7]; g.tail = sin(TAU * u) * 0.6; g.ext = ext;
        g.f = { nh: s(0, 34), fh: s(0.09, 34), nf: s(0.42, 70), ff: s(0.52, 70) }; for (const n in g.f) if (g.f[n].up > 0) g.f[n].up -= g.lift * 0.8; return g;
    }

    /* ================= CABEÇAS ================= */
    const EYE = (L, x, y, D, F, s) => {   // filhote: olho redondo e brilhante; evoluído: olho em fenda, aceso, com a testa franzida
        x = rnd(x); y = rnd(y);
        if (F >= 3) { L.set(x - 1, y - 1, OUT); L.set(x, y - 1, OUT); L.set(x + 1, y, OUT); L.set(x - 1, y, D.eye); L.set(x, y, D.eye2 || '#fff6c8'); if (s > 1.35) { L.set(x - 2, y - 2, OUT); L.set(x - 2, y - 1, OUT); L.set(x - 2, y, D.eye); } return; }
        if (s < 0.75) { L.set(x, y, OUT); L.set(x, y - 1, OUT); return; }
        L.set(x, y - 1, '#ffffff'); L.set(x + 1, y - 1, OUT); L.set(x, y, D.eye); L.set(x + 1, y, OUT); if (D.lash) L.set(x - 1, y - 2, OUT);
    };
    const EYE_F = (L, y, w, D, F, s) => {
        y = rnd(y); w = max(1, rnd(w)); for (const q of [-1, 1]) {
            const x = q < 0 ? -w - 1 : w; if (F >= 3) { L.set(x, y, D.eye); L.set(x + q, y, D.eye); L.set(x, y - 1, OUT); L.set(x + q, y - 1, OUT); L.set(x + q * 2, y - 2, OUT); L.set(x - q, y, OUT); if (s > 1.35) L.set(x, y, D.eye2 || '#fff6c8'); }
            else if (s < 0.75) { L.set(x, y, OUT); L.set(x, y - 1, OUT); } else { L.set(x, y - 1, q < 0 ? '#ffffff' : OUT); L.set(x + q, y - 1, q < 0 ? OUT : '#ffffff'); L.set(x, y, OUT); L.set(x + q, y, D.eye); }
        }
    };
    // orelha: triângulo com o miolo claro
    function ear(L, S, x, y, w, h, tip, R, inner) { const m = S.mask().tri(x - w / 2, y, x + w / 2, y, x + tip, y - h); paint(L, m, R, { bot: 1 }); if (inner && w > 2.4) { const i = S.mask().tri(x - w * 0.12, y, x + w * 0.26, y, x + tip * 0.8, y - h * 0.62); i.each((a, b) => L.set(a, b, inner)); } }
    function headSide(L, S, D, x, y, s, F, C, blink) {
        const R1 = C.R1, R2 = C.R2, R3 = C.R3, t = D.head, E = () => (blink ? (L.set(rnd(x + 1.6 * s), rnd(y - 0.2 * s), OUT), L.set(rnd(x + 1.6 * s) + 1, rnd(y - 0.2 * s), OUT)) : EYE(L, x + 1.7 * s, y - 0.5 * s, D, F, s));
        if (t === 'horse') {
            const m = S.mask().cap(x - 0.6 * s, y, 3 * s, x + 2 * s, y + 1.8 * s, 2.7 * s).cap(x + 1.6 * s, y + 1.8 * s, 2.5 * s, x + 6.8 * s, y + 5.6 * s, 1.75 * s);
            ear(L, S, x + 0.4 * s, y - 1.8 * s, 2.2 * s, 4.2 * s, -0.4 * s, C.F1); paint(L, m, R1, { fn: (a, b, c) => (a > x + 5.4 * s && D.muz ? ramp(D.muz)[2] : null) });
            ear(L, S, x - 1 * s, y - 1.8 * s, 2.4 * s, 4.4 * s, -0.6 * s, R1, D.inner); L.set(x + 7.4 * s, y + 5 * s, OUT); for (let i = 0; i < 2 * s; i++) L.set(x + 5.4 * s + i, y + 7 * s, R1[0]);
            if (D.blaze) for (let i = 0; i < 5 * s; i++) L.set(x + 1.9 * s + i, y - 0.4 * s + i * 0.76, D.blaze);
            const ex = rnd(x + 1.3 * s), ey = rnd(y + 0.4 * s); if (D.glowEye || F >= 3) { L.set(ex, ey, D.eye); L.set(ex + 1, ey, D.eye2 || '#ffffff'); L.set(ex, ey - 1, OUT); L.set(ex + 1, ey - 1, OUT); L.set(ex - 1, ey - 1, D.glowEye ? D.eye : OUT); } else if (blink) { L.set(ex, ey, OUT); L.set(ex + 1, ey, OUT); } else { L.set(ex, ey - 1, OUT); L.set(ex + 1, ey - 1, OUT); L.set(ex, ey, OUT); L.set(ex + 1, ey, '#ffffff'); }
            return;
        }
        if (t === 'cat' || t === 'panther') {
            const big = t === 'panther' || F >= 3, sn = big ? 3.6 : 2.6, m = S.mask().ell(x, y, 3.9 * s, 3.5 * s).cap(x + 1.6 * s, y + 1 * s, 2.2 * s, x + sn * s, y + 1.4 * s, 1.7 * s), eh = (big ? 3.4 : 4.2) * s;
            ear(L, S, x + 1.4 * s, y - 2.4 * s, 3 * s, eh, 0.7 * s, C.F1);
            paint(L, m, R1, { fn: (a, b) => (b > y + 0.7 * s && a > x + 0.6 * s ? (b > y + 2.4 * s ? R2[1] : R2[2]) : null) });
            ear(L, S, x - 1.7 * s, y - 2.2 * s, 3.3 * s, eh, -0.5 * s, R1, D.inner);
            if (D.stripe) { L.set(x - 0.4 * s, y - 3 * s, D.stripe); L.set(x - 0.4 * s, y - 2 * s, D.stripe); L.set(x + 1.2 * s, y - 2.8 * s, D.stripe); L.set(x - 2.6 * s, y + 0.8 * s, D.stripe); L.set(x - 1.6 * s, y + 1.2 * s, D.stripe); }
            const nx = rnd(x + (sn + 1.2) * s), ny = rnd(y + 0.5 * s); L.set(nx, ny, D.nose || '#e88a94'); L.set(nx - 1, ny, D.nose || '#e88a94'); L.set(nx - 1, ny + 2, OUT); L.set(nx - 2, ny + 2, OUT);
            if (big) { L.set(nx - 1, ny + 3, '#fffbe8'); if (s > 1.15) { L.set(nx - 1, ny + 4, '#fffbe8'); L.set(nx - 4, ny + 3, '#fffbe8'); } }
            E(); return;
        }
        if (t === 'rabbit') {
            const er = (dx, a, R, inn) => { const m = S.mask(), l = 7.4 * s, ex = x + dx * s, ey = y - 2.2 * s; m.chain([[ex, ey, 1.1 * s], [ex + sin(a) * l * 0.6, ey - cos(a) * l * 0.6, 1.6 * s], [ex + sin(a) * l, ey - cos(a) * l, 0.8 * s]]); paint(L, m, R, { bot: 1 }); if (inn) for (let i = 0.25; i < 0.85; i += 0.5 / l) L.set(ex + sin(a) * l * i, ey - cos(a) * l * i, D.inner); }, w = C.ear || 0;
            er(0.6, -0.1 + w, C.F1); paint(L, S.mask().ell(x, y, 3.8 * s, 3.4 * s).ell(x + 2.2 * s, y + 0.8 * s, 2.2 * s, 1.9 * s), R1, { fn: (a, b) => (b > y + 1.4 * s && a > x ? R2[2] : null) }); er(-1.2, -0.42 + w, R1, 1);
            L.set(x + 4 * s, y + 0.3 * s, D.nose); L.set(x + 0.4 * s, y + 1.4 * s, D.cheek); if (F >= 3) { L.set(x + 3 * s, y + 2.4 * s, '#fffbe8'); L.set(x + 3 * s, y + 3 * s, '#fffbe8'); } E(); return;
        }
        // cães, raposa e lobos
        const sn = D.sn || 1, m = S.mask().ell(x, y, 4 * s, 3.5 * s).cap(x + 2 * s, y + 0.9 * s, 2.1 * s, x + (3.2 + 3 * sn) * s, y + 1.7 * s, 1.15 * s), low = y + (D.maskLow == null ? 1.1 : D.maskLow) * s;
        if (D.ears === 'up') ear(L, S, x + 1.1 * s, y - 2.3 * s, 2.8 * s, (D.eh || 4.4) * s, 0.4 * s, C.F1);
        paint(L, m, R1, { fn: (a, b, c, up, dn) => (b >= low - (a - x) * 0.12 && a > x - 1.6 * s ? (dn === 0 ? R2[1] : R2[2]) : D.mask3 && b < y - 1 * s && a > x ? R3[2] : null) });
        if (D.ears === 'up') { ear(L, S, x - 1.7 * s, y - 2 * s, 3.3 * s, (D.eh || 4.4) * s, -0.8 * s, R1, D.inner); if (D.earTip) { const h = (D.eh || 4.4) * s; for (let i = 0; i < 2; i++) { L.set(x - 1.7 * s - 0.8 * s, y - 2 * s - h + i + 0.5, D.earTip); L.set(x + 1.5 * s, y - 2.3 * s - h + i + 0.5, D.earTip); } } }
        else { const w = C.ear || 0, f = S.mask().chain([[x - 1.6 * s, y - 2.4 * s, 1.5 * s], [x - 2.6 * s - w, y + 0.6 * s, 1.75 * s], [x - 2.4 * s - w * 2, y + 2.6 * s, 1.2 * s]]); paint(L, f, R3); }
        const nx = rnd(x + (3.6 + 3 * sn) * s), ny = rnd(y + 0.6 * s); L.set(nx, ny, OUT); L.set(nx + 1, ny, OUT); L.set(nx, ny + 1, OUT); if (s > 1.2) { L.set(nx + 1, ny + 1, OUT); L.set(nx, ny, '#6a6070'); }
        const n = rnd(3.2 * sn * s); for (let i = 1; i <= n; i++) L.set(nx - i, rnd(y + 2.4 * s), i === n ? R2[0] : mix(R2[0], OUT, 0.5));
        if (F >= 3) { L.set(nx - 1, rnd(y + 2.4 * s) + 1, '#fffbe8'); if (s > 1.1) { L.set(nx - 1, rnd(y + 2.4 * s) + 2, '#fffbe8'); L.set(nx - 4, rnd(y + 2.4 * s) + 1, '#fffbe8'); } }
        else if (D.tongue && !blink) { L.set(nx - 2, rnd(y + 2.4 * s) + 1, '#e8607a'); L.set(nx - 2, rnd(y + 2.4 * s) + 2, '#e8607a'); }
        E();
    }
    function headFront(L, S, D, y, s, F, C, blink) {
        const R1 = C.R1, R2 = C.R2, R3 = C.R3, t = D.head, E = (yy, w) => { if (blink) { for (const q of [-1, 1]) { const x = q < 0 ? -rnd(w) - 1 : rnd(w); L.set(x, rnd(yy), OUT); L.set(x + q, rnd(yy), OUT); } } else EYE_F(L, yy, w, D, F, s); };
        const two = (fn) => { fn(-1); fn(1); }, er = (x, yy, w, h, tip) => two((q) => { const m = S.mask().tri(q * (x - w / 2) - 0.5, yy, q * (x + w / 2) - 0.5, yy, q * (x + tip) - 0.5, yy - h); paint(L, m, R1, { bot: 1 }); if (D.inner && w > 2.4) S.mask().tri(q * (x - w * 0.2) - 0.5, yy, q * (x + w * 0.24) - 0.5, yy, q * (x + tip * 0.8) - 0.5, yy - h * 0.6).each((a, b) => L.set(a, b, D.inner)); });
        if (t === 'horse') {
            er(2.1 * s, y - 2 * s, 2.3 * s, 4.2 * s, 0.5 * s); const m = S.mask().ell(0, y, 3.3 * s, 3.3 * s).cap(0, y + 1 * s, 3 * s, 0, y + 6.6 * s, 2.3 * s); paint(L, m, R1, { backDark: false, fn: (a, b) => (b > y + 6 * s && D.muz ? ramp(D.muz)[2] : null) });
            if (D.blaze) for (let i = -1; i < 6 * s; i++) { L.set(-1, y + i, D.blaze); L.set(0, y + i, D.blaze); }
            two((q) => { const x = q < 0 ? -rnd(2.6 * s) - 1 : rnd(2.6 * s), yy = rnd(y + 0.8 * s); if (D.glowEye || F >= 3) { L.set(x, yy, D.eye); L.set(x - q, yy, D.eye2 || D.eye); L.set(x, yy - 1, OUT); L.set(x - q, yy - 1, OUT); } else { L.set(x, yy, OUT); L.set(x, yy - 1, blink ? R1[1] : OUT); if (!blink) L.set(x - q, yy - 1, '#ffffff'); } L.set(q < 0 ? -rnd(1.2 * s) - 1 : rnd(1.2 * s), y + 7 * s, OUT); }); return;
        }
        if (t === 'cat' || t === 'panther') {
            const big = t === 'panther' || F >= 3; er(2.6 * s, y - 2 * s, 3.4 * s, (big ? 3.6 : 4.4) * s, 0.9 * s); paint(L, S.mask().ell(0, y, 4.5 * s, 3.6 * s).ell(0, y + 1.4 * s, 3 * s, 2.4 * s), R1, { backDark: false }); const z = S.mask().ell(-1.2 * s, y + 1.9 * s, 1.7 * s, 1.4 * s).ell(1.2 * s, y + 1.9 * s, 1.7 * s, 1.4 * s); z.each((a, b) => L.set(a, b, z.has(a, b + 1) ? R2[2] : R2[1]));
            if (D.stripe) { [-1, 0].forEach((a) => { L.set(a, y - 3.4 * s, D.stripe); L.set(a, y - 2.6 * s, D.stripe); }); two((q) => { const x = q < 0 ? -rnd(1.9 * s) - 1 : rnd(1.9 * s); L.set(x, y - 2.8 * s, D.stripe); L.set(q < 0 ? -rnd(3.8 * s) - 1 : rnd(3.8 * s), y + 1.2 * s, D.stripe); }); }
            L.set(-1, y + 0.9 * s, D.nose || '#e88a94'); L.set(0, y + 0.9 * s, D.nose || '#e88a94'); L.set(-1, y + 1.9 * s, OUT); L.set(0, y + 1.9 * s, OUT); if (big) two((q) => { const x = q < 0 ? -rnd(1.4 * s) - 1 : rnd(1.4 * s); L.set(x, y + 3 * s, '#fffbe8'); L.set(x, y + 3 * s + 1, '#fffbe8'); }); E(y - 0.3 * s, 1.5 * s); return;
        }
        if (t === 'rabbit') {
            const w = C.ear || 0; two((q) => { const a = q * (0.16 + w * 0.5), l = 7.6 * s, ex = q * 1.7 * s - 0.5, ey = y - 2 * s, m = S.mask().chain([[ex, ey, 1.1 * s], [ex + sin(a) * l * 0.6, ey - cos(a) * l * 0.6, 1.6 * s], [ex + sin(a) * l, ey - cos(a) * l, 0.8 * s]]); paint(L, m, R1, { bot: 1 }); for (let i = 0.2; i < 0.85; i += 0.5 / l) L.set(rnd(ex + sin(a) * l * i), ey - cos(a) * l * i, D.inner); });
            paint(L, S.mask().ell(0, y, 4.1 * s, 3.5 * s), R1, { backDark: false }); S.mask().ell(0, y + 1.8 * s, 2.2 * s, 1.4 * s).each((a, b) => L.set(a, b, R2[2])); L.set(-1, y + 0.8 * s, D.nose); L.set(0, y + 0.8 * s, D.nose); two((q) => L.set(q < 0 ? -rnd(3 * s) - 1 : rnd(3 * s), y + 1.4 * s, D.cheek)); if (F >= 3) { L.set(-1, y + 2.6 * s, '#fffbe8'); L.set(0, y + 2.6 * s, '#fffbe8'); L.set(-1, y + 3.2 * s, '#fffbe8'); L.set(0, y + 3.2 * s, '#fffbe8'); } E(y - 0.3 * s, 1.7 * s); return;
        }
        if (D.ears === 'up') { er(2.6 * s, y - 1.9 * s, 3.4 * s, (D.eh || 4.4) * s, 0.9 * s); if (D.earTip) two((q) => { const h = (D.eh || 4.4) * s; L.set(q * 3.5 * s - 0.5, y - 1.9 * s - h + 0.6, D.earTip); L.set(q * 3.5 * s - 0.5, y - 1.9 * s - h + 1.6, D.earTip); }); }
        const m = S.mask().ell(0, y, 4.4 * s, 3.6 * s); if (D.ears === 'up') { tufts(m, 0, y + 0.6 * s, 3.8 * s, 2.8 * s, 14, 50, 2, 2 * s, 0, 0); tufts(m, 0, y + 0.6 * s, 3.8 * s, 2.8 * s, 130, 166, 2, 2 * s, -1, 0); }
        paint(L, m, R1, { backDark: false, fn: (a, b, c, up, dn) => (b > y + 0.6 * s - abs(a + 0.5) * 0.25 && abs(a + 0.5) > 1.2 * s ? (dn ? R2[2] : R2[1]) : D.mask3 && b < y - 1 * s && abs(a + 0.5) > 0.8 ? R3[2] : null) });
        S.mask().ell(0, y + 2 * s, 2.3 * s, 1.9 * s).each((a, b) => L.set(a, b, R2[b > y + 3 * s ? 1 : 2])); if (D.ears !== 'up') two((q) => { const w = C.ear || 0, f = S.mask().chain([[q * 3.6 * s - 0.5, y - 2.2 * s, 1.4 * s], [q * (4.8 * s + w) - 0.5, y + 0.6 * s, 1.6 * s], [q * (4.6 * s + w) - 0.5, y + 2.4 * s, 1.1 * s]]); paint(L, f, R3); });
        const ny = rnd(y + 1.2 * s); L.set(-1, ny, OUT); L.set(0, ny, OUT); if (s > 1.1) { L.set(-2, ny, OUT); L.set(1, ny, OUT); L.set(-1, ny + 1, OUT); L.set(0, ny + 1, OUT); } const my = rnd(y + 2.9 * s); L.set(-1, my, R2[0]); L.set(0, my, R2[0]); if (F >= 3) two((q) => { const x = q < 0 ? -rnd(1.3 * s) - 1 : rnd(1.3 * s); L.set(x, my, '#fffbe8'); L.set(x, my + 1, '#fffbe8'); }); else if (D.tongue) { L.set(-1, my + 1, '#e8607a'); L.set(0, my + 1, '#e8607a'); }
        E(y - 0.4 * s, 1.5 * s);
    }
    function headBack(L, S, D, y, s, F, C) {
        const R1 = C.R1, two = (fn) => { fn(-1); fn(1); }, h = D.head === 'horse' ? 4.2 : D.head === 'rabbit' ? 0 : D.head === 'panther' ? 3.6 : (D.eh || 4.4);
        if (D.head === 'rabbit') two((q) => { const a = q * 0.16, l = 7.6 * s, ex = q * 1.7 * s - 0.5, ey = y - 2 * s; paint(L, S.mask().chain([[ex, ey, 1.1 * s], [ex + sin(a) * l * 0.6, ey - cos(a) * l * 0.6, 1.6 * s], [ex + sin(a) * l, ey - cos(a) * l, 0.8 * s]]), R1); });
        else if (D.ears !== 'drop') two((q) => paint(L, S.mask().tri(q * 0.9 * s - 0.5, y - 2 * s, q * 4.2 * s - 0.5, y - 1.6 * s, q * 3.3 * s - 0.5, y - 2 * s - h * s), R1, { bot: 1 }));
        paint(L, S.mask().ell(0, y, (D.head === 'horse' ? 3.4 : 4.3) * s, 3.6 * s), R1, { backDark: false }); if (D.ears === 'drop') two((q) => paint(L, S.mask().chain([[q * 3.6 * s - 0.5, y - 2.2 * s, 1.4 * s], [q * 4.8 * s - 0.5, y + 0.6 * s, 1.6 * s], [q * 4.6 * s - 0.5, y + 2.4 * s, 1.1 * s]]), C.R3));
        if (D.earTip) two((q) => { L.set(q * 3.3 * s - 0.5, y - 2 * s - h * s + 0.6, D.earTip); L.set(q * 3.3 * s - 0.5, y - 2 * s - h * s + 1.6, D.earTip); });
        if (D.stripe) for (let i = 0; i < 3; i++) { L.set(-1, y - 2.6 * s + i * 1.6 * s, D.stripe); L.set(0, y - 2.6 * s + i * 1.6 * s, D.stripe); }
    }

    /* ================= QUADRÚPEDES ================= */
    function colors(D) { const R1 = ramp(D.c1), R2 = ramp(D.c2), R3 = ramp(D.c3 || D.c1); return { R1, R2, R3, F1: ramp(R1[1]), F2: ramp(R2[1]), F3: ramp(R3[1]) }; }
    // manta e couraça: pinta por cima dos pixels que já são do corpo
    function cover(L, m, cond, R, trim) { m.each((x, y) => { if (!cond(x, y)) return; const edge = !cond(x, y + 1) || !m.has(x, y + 1), top = !m.has(x, y - 1); L.set(x, y, edge && trim ? trim : top ? R[3] : (x + y) % 5 === 0 ? R[1] : R[2]); }); }
    function saddleSide(S, sx, sy, k, by, sd) {   // cilha, manta com franja, assento com encosto
        S.put((L) => {
            const w = rnd(5 * min(1.15, k)), c = sd.c || '#7a4520', R = ramp(c), M = ramp(sd.m || '#8e2a2e'), g = sd.g || '#e8bc4a';
            if (by > sy + 5) { L.rect(sx, sy + 4, 2, by - sy - 4, R[0]); L.set(sx, by - 2, g); L.set(sx + 1, by - 2, g); }
            L.rect(sx - w, sy + 1, w * 2 + 1, 4, M[2]); L.rect(sx - w, sy + 1, w * 2 + 1, 1, M[3]); L.rect(sx - w, sy + 5, w * 2 + 1, 1, g); if (sd.fur) { for (let i = -w; i <= w; i += 2) L.set(sx + i, sy + 6, M[1]); return; }
            L.rect(sx - w + 1, sy, w * 2 - 1, 2, R[2]); L.rect(sx - w + 2, sy, w * 2 - 3, 1, R[3]); L.rect(sx - w, sy - 2, 2, 4, R[1]); L.set(sx - w, sy - 2, g); L.rect(sx + w - 1, sy - 2, 2, 3, R[1]); L.set(sx + w, sy - 2, g);
        });
    }
    function saddleFB(S, sy, k, sd, back) {
        S.put((L) => { const w = rnd(6.5 * min(1.15, k)), R = ramp(sd.c || '#7a4520'), M = ramp(sd.m || '#8e2a2e'), g = sd.g || '#e8bc4a'; L.rect(-w - 1, sy + 1, w * 2 + 2, 5, M[2]); L.rect(-w - 1, sy + 1, w * 2 + 2, 1, M[3]); L.rect(-w - 1, sy + 6, w * 2 + 2, 1, g); if (sd.fur) return; L.rect(-w + 1, sy, w * 2 - 2, 2, R[2]); L.rect(-w + 2, sy, w * 2 - 4, 1, R[3]); if (back) L.rect(-w + 1, sy + 2, w * 2 - 2, 1, g); });
    }
    function tailSide(L, S, D, x, y, k, g, C, u, run, F) {
        const w = g.tail, t = D.tail, R1 = C.R1, R2 = C.R2;
        const lag = (i) => sin(TAU * u - i * 0.9) * k;
        if (t === 'cat') { const q = run ? [[x, y, 1.1], [x - 5 * k, y - 1 * k + lag(0) * 0.6, 1.1], [x - 10 * k, y - 0.5 * k + lag(1), 1], [x - 14 * k, y - 3 * k + lag(2) * 1.4, 1]] : [[x, y, 1.1], [x - 4 * k, y + 1.4 * k, 1.1], [x - 7 * k, y - 1 * k + lag(0) * 0.4, 1], [x - (7.6 - w * 0.8) * k, y - 6 * k, 1], [x - (6 - w * 1.6) * k, y - 9 * k, 1]]; const n = D.twin ? 2 : 1; for (let j = 0; j < n; j++) paint(L, S.mask().chain(q.map((p, i) => [p[0] - j * i * 0.9 * k, p[1] + j * i * 1.3 * k, max(0.8, p[2] * k * (D.tw || 1))])), j ? C.F1 : R1, { fn: (a, b) => (D.tailTip && (run ? a < x - 11 * k : b < y - 6.5 * k) ? D.tailTip : D.stripe && (run ? rnd(a) % 4 === 0 : rnd(b) % 4 === 0) ? D.stripe : null) }); return; }
        if (t === 'curl') { const a = w * 0.9 * k; paint(L, S.mask().chain([[x, y, 1.4 * k], [x - 3 * k, y - 3 * k + (run ? 2 : 0) * k, 1.4 * k], [x - 3.4 * k + a, y - 6.5 * k + (run ? 3 : 0) * k, 1.1 * k], [x - 1.6 * k + a * 1.5, y - 8 * k + (run ? 4 : 0) * k, 0.9 * k]].map((q) => [q[0], q[1], max(0.8, q[2])])), R1); return; }
        if (t === 'puff') { paint(L, S.mask().ell(x - 1 * k, y - 0.6 * k, 2.4 * k, 2.3 * k), R2); return; }
        if (t === 'brush' || t === 'wolf') {   // cauda cheia; na raposa evoluída, várias caudas em leque com a ponta acesa
            const n = F >= 3 && D.tails ? D.tails : 1, long = (t === 'brush' ? 13 : 11) * k, rad = (t === 'brush' ? 3 : 2.6) * k;
            for (let j = n - 1; j >= 0; j--) {
                const base = run ? 176 + j * -14 + lag(j) * 5 / k : (t === 'wolf' ? 128 : 196) - w * 7 + (n > 1 ? (j - 0.6) * 25 + sin(TAU * u + j * 1.3) * 5 : 0) * (t === 'brush' ? 1 : -1), a = base * PI / 180, a2 = a + (run ? 0.1 : t === 'wolf' ? 0.35 : 0.45), l = long * (n > 1 ? 1.12 - abs(j - (n - 1) / 2) * 0.05 : 1), p1 = [x + cos(a) * l * 0.45, y + sin(a) * l * 0.45], p2 = [p1[0] + cos(a2) * l * 0.4, p1[1] + sin(a2) * l * 0.4], p3 = [p2[0] + cos(a2) * l * 0.28, p2[1] + sin(a2) * l * 0.28];
                const m = S.mask().chain([[x, y, rad * 0.55], [p1[0], p1[1], rad], [p2[0], p2[1], rad * 0.85], [p3[0], p3[1], max(0.6, rad * 0.25)]]), dt = (q, z) => Math.hypot(q - x, z - y); paint(L, m, j ? C.F1 : R1, { fn: (q, z, c, up, dn) => (dt(q, z) > l * 0.74 ? (D.tipC && F >= 3 ? (dt(q, z) > l * 0.92 ? D.tipC[3] : D.tipC[2]) : R2[dn ? 2 : 1]) : null) });
                if (D.tipC && F >= 3) flame(L, S, p3[0], p3[1], 2.1 * k, u, j, D.tipC, cos(a2) * 0.6, sin(a2) * 0.4 - 0.8);
            } return;
        }
        if (t === 'hair' || t === 'flame') {
            const q = run ? [[x, y, 1.6], [x - 5 * k, y - 1.5 * k + lag(0) * 0.7, 2.3], [x - 11 * k, y + 0.5 * k + lag(1) * 1.2, 2.1], [x - 16 * k, y + 2.5 * k + lag(2) * 1.6, 0.8]] : [[x, y, 1.6], [x - 3 * k, y + 1.5 * k, 2.2], [x - (4.2 + w * 0.6) * k, y + 7 * k, 2.3], [x - (4 + w * 1.4) * k, y + 12 * k, 0.9]];
            if (t === 'flame') { for (let i = 3; i >= 0; i--) { const p = q[i]; flame(L, S, p[0], p[1], (i === 3 ? 2.4 : 3.4) * k, u, i, D.fl, run ? -0.8 : -0.5, run ? -0.5 : i === 3 ? 0.4 : -0.5); } return; }
            paint(L, S.mask().chain(q.map((p) => [p[0], p[1], max(0.8, p[2] * k)])), C.R3, { fn: (a, b, c) => (D.mane2 && (rnd(a * 0.7 + b) % 4 === 0) ? D.mane2 : (rnd(a + b * 0.4) % 4 === 0 ? C.R3[1] : null)) });
        }
    }
    function quadSide(S, D, mode, u, k, F, sad) {
        const C = colors(D), g = gaitOf(mode, u, k, D), run = mode === 'run', walk = mode === 'walk', r = D.r.map((v) => v * k), lg = D.lg * k, cy = -lg - r[1] * 0.45, hx = -D.len / 2 * k + g.P[0], hy = cy + g.P[1] + (D.hipY || 0) * k, cx = D.len / 2 * k + g.C[0], ccy = cy + g.C[1] - (D.chY || 0) * k;
        C.ear = run ? (D.head === 'rabbit' ? -0.7 : 0.9 * k) : walk ? 0.12 : 0; const hs = D.hs * Math.pow(k, 0.62) * (F < 2 ? 1.1 - F * 0.04 : 1) * (F >= 3 ? D.hsE || 1 : 1), blink = mode === 'idle' && u > 0.86 || mode === 'sleep';
        const sit = mode === 'sleep', c = { gy: -1, mask: () => S.mask() }, lw = (D.lw || [3.2, 2.2, 1.7, 1.8]).map((v) => max(1.1, v * k)), hoof = D.hoof ? [D.hoof, max(2, rnd(2.8 * k)), max(1, rnd(1.6 * k))] : null;
        const hh = -(cy + r[0] * 0.25) - 1, HL = { l: [hh * 0.42, hh * 0.42, hh * 0.32], w: lw, bend: -1, hoof, top: [r[0] * 0.72, lw[1] * 0.62] }, fh = hh, FL = { l: [fh * 0.42, fh * 0.42, fh * 0.22], w: [lw[0] * 0.95, lw[1], lw[2], lw[3]], bend: 1, hoof, top: [r[2] * 0.6, lw[1] * 0.6] };
        const leg = (L, near, hind) => { const key = (near ? 'n' : 'f') + (hind ? 'h' : 'f'), f = Object.assign({}, g.f[key]), jx = hind ? hx + 0.5 * k : cx - 0.5 * k, jy = (hind ? hy : ccy) + r[1] * 0.25; f.x += jx + (hind ? -1.2 : 0.4) * k; f.up = max(0, f.up); limb(L, c, jx, jy, f, Object.assign({}, hind ? HL : FL, { paw: D.sock || C.R1[1] }), near ? C.R1 : C.F1);
            if (D.sock && near) { for (let y = -1; y > -lg * 0.34; y--) for (let x = rnd(f.x) - 6; x < f.x + 6; x++) if (L.get(x, y - rnd(f.up)) && abs(x - f.x) < 3.4 * k) { const cc = L.get(x, y - rnd(f.up)); if (cc === C.R1[1] || cc === C.R1[2]) L.set(x, y - rnd(f.up), D.sockR ? D.sockR[cc === C.R1[1] ? 1 : 2] : D.sock); } }
            if (D.legFire) { flame(L, S, f.x - 1 * k, -2 - f.up, 2.2 * k, u, hind ? 1 : 2, D.fl, -0.5, -0.8); }
            if (D.feather) { const m = S.mask(); tufts(m, f.x, -2.6 * k - f.up, 1.6 * k, 1.4 * k, 100, 190, 3, 1.8 * k, 0, 0.6); paint(L, m, near ? C.R2 : C.F2); } };
        const nk = D.neck, nr = run && D.neckR ? D.neckR : nk, NX = cx + nr[0] * k + g.H[0], NY = ccy + nr[1] * k + g.H[1], sl = sit ? 1 : 0;
        const hX = sl ? cx + r[2] * 0.7 : NX, hY = sl ? -hs * 3.2 : NY; let body;
        S.put((L) => {
            if (D.aura && F >= 3) { for (let i = 0; i < 7; i++) flame(L, S, hx - 1 + i * (cx - hx + 3) / 6, cy - r[1] * 0.7, 3.2 * k, u, i, D.aura, -0.55, -0.8); }
            if (!sit) { leg(L, 0, 1); leg(L, 0, 0); }
            const dy = sit ? lg * 0.86 : 0; tailSide(L, S, D, hx - r[0] * 0.75, hy + dy - r[0] * 0.45, k, g, C, u, run, F);
            const m = body = S.mask(); m.ell(hx, hy + dy, r[0] * 1.08, r[0]); m.chain([[hx, hy + dy, r[0] * 0.9], [(hx + cx) / 2, cy + dy + (g.P[1] + g.C[1]) / 2 + (D.tuck || 0) * -k, r[1]], [cx, ccy + dy, r[2] * 0.95]]); m.ell(cx, ccy + dy, r[2] * 1.02, r[2] * 1.06);
            if (!sl) m.cap(cx + 0.5 * k, ccy - r[2] * 0.25, r[2] * 0.72, NX - 0.6 * hs, NY + 0.8 * hs, D.nr * hs);
            if (D.fluff) tufts(m, cx, ccy + dy, r[2], r[2], 20, 100, 4, 1.8 * k, 0, 0);
            const by = cy + dy, mid = (hx + cx) / 2;
            paint(L, m, C.R1, { top: k > 1.05 ? 2 : 1, fn: (x, y, col, up, dn) => {
                if (D.bones) { if (x > hx + r[0] * 0.7 && x < cx + r[2] * 0.6 && y > by - r[1] * 0.5) return ((x - rnd(cx)) % 3 + 3) % 3 === 0 ? C.R1[dn ? 2 : 1] : '#1a1626'; if (dn > 0 && up > 0 && (x + y) % 5 === 0) return C.R1[1]; }
                if (D.backC && up < (D.backN || 2) && x < cx + r[2] * 0.4) return D.backC[up ? 1 : 2];
                if (D.stripe && x > hx - r[0] * 0.5 && x < cx + 1 && y < by + r[1] * 0.35 && ((rnd(x) % (k > 1 ? 5 : 4)) + 5) % (k > 1 ? 5 : 4) === 0) return D.stripe;
                if (D.cracks && ((x * 7 + rnd(y / 2) * 5) % 11 + 11) % 11 === 0 && up > 0 && dn > 0) return D.cracks[(x + y + rnd(u * 12)) % 3 === 0 ? 3 : 2];
                if (D.runes && up > 1 && dn > 1 && ((x - rnd(hx)) % 6 + 6) % 6 === (rnd(y) % 2 ? 0 : 1) && abs(y - by) < r[1] * 0.6) return D.runes;
                if (D.patch && Math.hypot(x - hx - 1.5 * k, (y - by + r[1] * 0.4) * 1.3) < r[0] * 0.75) return C.R3[up ? 2 : 3];
                if (D.belly !== 0 && y > by + r[1] * (x > cx ? -0.1 : 0.42)) return dn ? C.R2[2] : C.R2[1]; return null;
            } });
            if (!sit) { leg(L, 1, 1); leg(L, 1, 0); } else { paint(L, S.mask().ell(hx + 1 * k, -2 * k, 3.4 * k, 1.9 * k), C.R1); paint(L, S.mask().cap(cx - 1 * k, -1.4, 1.2 * k, cx + 4 * k, -1.4, 1.1 * k), C.R1); }
            const cl = D.cloth, bk = sit ? null : cl; if (bk) { cover(L, m, (x, y) => (x < hx + r[0] * 1.1 || (x > cx - r[2] * 0.7 && x < cx + r[2] * 1.2)) && y < cy + r[1] * 0.62 && y > cy - r[1] * 2.2 && !(x > cx + r[2] * 0.5 && y < ccy - r[2] * 0.6), ramp(bk), D.trim || '#e8bc4a'); for (const q of [[hx, hy], [cx + r[2] * 0.3, ccy]]) { L.set(q[0], q[1], D.trim || '#ffe08a'); L.set(q[0] + 1, q[1], D.trim || '#ffe08a'); L.set(q[0], q[1] - 1, '#fff4c0'); L.set(q[0] + 1, q[1] - 1, D.trim || '#ffe08a'); } }
            if (D.spikes) { const s = S.mask(); for (let i = 0; i < 6; i++) { const x = hx - r[0] * 0.4 + i * (cx - hx) / 5.4; if (sad && abs(x - (D.seat || 0) * k) < 6 * k) continue; let y = -S.OY; while (y < 0 && !m.has(rnd(x), rnd(y))) y++; s.tri(x - 1.4 * k, y + 1, x + 1.4 * k, y + 1, x - 1.6 * k, y - 3.6 * k); } paint(L, s, ramp(D.spikes)); }
            if (D.ridge && !sit) { const s = S.mask(); for (let i = 0; i < 9; i++) { const x = hx + i * (cx - hx) / 8; if (sad && abs(x - (D.seat || 0) * k) < 5 * k) continue; let y = -S.OY; while (y < 0 && !m.has(rnd(x), rnd(y))) y++; s.tri(x - 1.8 * k, y + 1.5, x + 1.8 * k, y + 1.5, x - 2.6 * k, y - 2.4 * k); } paint(L, s, D.ridge, { bot: 1 }); }
            // juba: três camadas de pontas em volta do pescoço, da testa ao peito, mais clara por dentro
            const mx = (hX * 0.52 + cx * 0.48), my = (hY * 0.52 + (ccy + dy) * 0.48);
            if (D.mane === 'lion') { const wv = sin(TAU * u) * 0.8 * k - (run ? 2.6 * k : walk ? 0.8 * k : 0), M3 = D.maneR, big = D.maneS || 1; [[1, 0, 0], [0.78, 2, 0.8], [0.52, 1, 1.6]].forEach((q) => { const mm = S.mask(), rr = 5.4 * k * big * q[0]; mm.ell(mx + q[2] * k * 0.5, my + q[2] * k * 0.3, rr, rr * 1.12); tufts(mm, mx + q[2] * k * 0.5, my + q[2] * k * 0.3, rr * 0.92, rr * 1.04, 46, 285, 9, 4.2 * k * big * q[0], wv - 1.1 * k, 1.2 * k); paint(L, mm, M3[q[1]], { bot: 1, top: 1 }); }); }
            else if (D.mane === 'hair' || D.mane === 'flame') {
                const n = 7; for (let i = n - 1; i >= 0; i--) { const t = i / (n - 1), x = hX - 1.6 * hs + (cx - 1.2 * k - hX + 1.6 * hs) * t, y = hY - 2.4 * hs + (ccy - r[2] * 1 - hY + 2.4 * hs) * t, sw = sin(TAU * u - i * 0.6) * 0.7 * k + (run ? 3.2 * k : walk ? 1 * k : 0); if (D.mane === 'flame') flame(L, S, x - 0.4 * k, y + 0.4 * k, 2.9 * k, u, i, D.fl, run ? -0.95 : -0.6, run ? -0.4 : -0.8); else { const s = S.mask().tri(x + 1.6 * k, y - 0.8 * k, x - 0.8 * k, y + 2.6 * k, x - 3.2 * k - sw, y + (4.4 - (run ? 3 : 0)) * k).ell(x, y + 0.6 * k, 1.7 * k, 1.7 * k); paint(L, s, C.R3, { bot: 1, fn: (a, b) => (D.mane2 && i % 2 ? (D.mane2R || (D.mane2R = ramp(D.mane2)))[2] : null) }); } }
            } else if (D.ruff) { const mm = S.mask(); mm.ell(mx, my + 0.6 * k, 3.6 * k, 3.9 * k); tufts(mm, mx, my + 0.6 * k, 3.4 * k, 3.7 * k, 30, 170, 6, 2.2 * k, -0.6 * k, 0.6 * k); paint(L, mm, C.R2, { bot: 1 }); }
            if (D.collar) { const w = max(1, rnd(1.4 * k)), a = Math.atan2(hY - ccy, hX - cx), R = ramp(D.collar); for (let q = -3.4 * hs; q <= 3.6 * hs; q += 0.5) for (let j = 0; j < w; j++) { const x = mx + 1.4 * k + cos(a + PI / 2) * q + cos(a) * j, y = my - 0.6 * k + sin(a + PI / 2) * q + sin(a) * j; if (L.get(x, y)) L.set(x, y, R[j ? 1 : 2]); } if (F >= 3) for (let q = -2.6; q <= 3; q += 1.8) { const x = mx + 1.4 * k + cos(a + PI / 2) * q * hs, y = my - 0.6 * k + sin(a + PI / 2) * q * hs; L.set(x, y, '#f4f6fa'); L.set(x - 1, y - 1, '#c4ccd8'); } else { L.set(mx + 2.4 * k, my + 3 * hs, '#ffd24a'); } }
            headSide(L, S, D, hX, hY, hs, F, C, blink);
            if (D.mane === 'hair' && !D.bones) { const fl = S.mask().tri(hX - 1.6 * hs, hY - 3 * hs, hX + 1.6 * hs, hY - 2.4 * hs, hX + 1.6 * hs, hY + 1.6 * hs - 1); paint(L, fl, C.R3, { bot: 1 }); }
            if (D.mane === 'flame') flame(L, S, hX, hY - 2.6 * hs, 2.6 * k, u, 9, D.fl, -0.6, -0.9);
            if (D.mask) { const R = ramp(D.mask), s = S.mask().cap(hX + 0.2 * hs, hY - 1.4 * hs, 1.5 * hs, hX + 6 * hs, hY + 4.1 * hs, 1 * hs); paint(L, s, R, { bot: 1 }); L.set(hX + 1.2 * hs, hY - 1 * hs, D.trim || '#ffe08a'); const ex = rnd(hX + 1.3 * hs), ey = rnd(hY + 0.4 * hs); L.set(ex, ey, D.eye); L.set(ex + 1, ey, D.eye2 || '#ffffff'); L.set(ex - 1, ey, OUT); L.set(ex + 2, ey, OUT); }
            if (D.horn) { const H = D.horn, R = ramp(H.c), bx = hX + (H.x || 0) * hs, by2 = hY - 2.6 * hs, n = H.l * hs; if (H.t === 'uni') { for (let i = 0; i < n; i++) { const w = max(1, rnd((1 - i / n) * 2.4 * hs)); L.rect(rnd(bx + 1.6 * hs + i * 0.5), rnd(by2 + 1 - i), w, 1, i % 3 === 0 ? R[1] : R[3]); } } else if (H.t === 'antler') { for (const o of [[0.9, 1], [-0.9, 0]]) { const B = (a, b, c2, d) => L.line(bx + a * hs + o[0], by2 + b * hs, bx + c2 * hs + o[0], by2 + d * hs, R[o[1] ? 1 : 2]); B(0, 0.6, -1.6, -3); B(-1.6, -3, -0.6, -7); B(-1.6, -3, -4, -5); B(-1.1, -5, 1, -6.4); if (o[1] === 0) { B(-1.3, -2.6, 1, -3.6); } } } else { const s = S.mask().chain([[bx, by2 + 0.6 * hs, 1.2 * hs], [bx - n * 0.5, by2 - n * 0.42, 0.95 * hs], [bx - n * 0.62, by2 - n * 1.02, 0.5]]); paint(L, s, R); } }
            if (D.crown) crystals(L, S, hX - 1.6 * hs, hY - 3 * hs, 0.8 * hs, D.crown);
        });
        const sx = rnd((D.seat || 0) * k + (g.P[0] + g.C[0]) / 2); let sy = -S.OY; while (sy < 0 && !body.has(sx, sy)) sy++; sy -= 1; if (sad) { let b = sy + 2; while (b < 0 && body.has(sx, b)) b++; saddleSide(S, sx, sy, k, b, sad); }
        S.seat = { x: sx * U, y: sy * U };
    }
    function crystals(L, S, x, y, s, c) { const R = ramp(c);[[-1.6, 2.6, -0.5], [1.5, 2.8, 0.5], [0, 4.4, 0]].forEach((q) => { const m = S.mask(), a = x + q[0] * s; poly(m, [[a - 1.1 * s, y + 0.8 * s], [a - 1 * s + q[2] * s, y - q[1] * 0.6 * s], [a + q[2] * 1.6 * s, y - q[1] * s], [a + 1 * s + q[2] * s, y - q[1] * 0.6 * s], [a + 1.1 * s, y + 0.8 * s]]); m.each((p, z) => L.set(p, z, !m.has(p - 1, z) ? R[3] : !m.has(p + 1, z) ? R[1] : p < a ? '#f4ffff' : R[2])); }); }
    function legFB(L, S, D, x, y0, up, dy, w, R, C, near) {
        const yb = -1 - max(0, up) + dy, m = S.mask().seg(x, y0, w[0], x, (y0 + yb) / 2, w[1]).seg(x, (y0 + yb) / 2, w[1], x, yb - 1, w[2]); paint(L, m, R, { bot: 0, top: 0 }); const fw = max(2, rnd(w[2] + 1)), fx = rnd(x - fw / 2 - 0.01);
        if (D.sock) for (let y = rnd(yb - 1); y > yb - (-y0) * 0.35; y--) for (let a = fx - 1; a < fx + fw + 1; a++) if (m.has(a, y)) L.set(a, y, D.sockR ? D.sockR[near ? 2 : 1] : D.sock);
        if (D.feather) { const t = tufts(S.mask(), x, yb - 2.2, w[2] * 0.7, 1.4, 20, 160, 4, 1.8, 0, 0); paint(L, t, near ? C.R2 : C.F2); }
        if (D.hoof) { L.rect(fx, yb - 1, fw, 2, D.hoof); L.rect(fx, yb - 1, fw, 1, mix(D.hoof, '#ffffff', 0.2)); } else { L.rect(fx, yb - 1, fw, 2, D.sock || R[2]); L.rect(fx, yb, fw, 1, D.sock ? mix(D.sock, OUT, 0.25) : R[1]); }
        if (D.legFire) flame(L, S, x, yb - 2, 2.2, near ? 0.3 : 0.7, x, D.fl);
    }
    function quadFB(S, D, mode, u, k, F, sad, back) {
        const C = colors(D), g = gaitOf(mode, u, k, D), run = mode === 'run', walk = mode === 'walk', r = D.r.map((v) => v * k), lg = D.lg * k, sw = walk ? sin(TAU * u) * 0.5 : 0, P = g.P[1], Cc = g.C[1], cy = -lg - r[1] * 0.45, far = 2.2 * k, hs = D.hs * Math.pow(k, 0.62) * (F < 2 ? 1.1 - F * 0.04 : 1) * (F >= 3 ? D.hsE || 1 : 1), blink = mode === 'idle' && u > 0.86;
        C.ear = run ? 1.2 * k : 0; const lw = (D.lw || [3.2, 2.2, 1.7]).map((v) => max(1.4, v * k)), lx = max(1.6, r[2] * 0.62), two = (fn) => { fn(-1); fn(1); };
        const F0 = (n) => g.f[n], up = (n) => max(0, F0(n).up) * (run ? 1 : 1.25), dy = (n) => clamp(F0(n).x / (k * 9), -1, 1) * (back ? -0.8 : 0.8) * k;
        const nf = (q) => (q < 0 ? 'nf' : 'ff'), nh = (q) => (q < 0 ? 'nh' : 'fh'); let body;
        const R1 = C.R1, headY = (back ? D.hyB : D.hy) * k + Cc + g.H[1] + (run ? (back ? 1 : 1.6) * k : 0);
        const mane = (L, y, b) => {
            if (D.mane === 'lion') { const M3 = D.maneR, big = D.maneS || 1, wv = sin(TAU * u) * 0.5; [[1, 0, 0], [0.8, 2, 0.6], [0.56, 1, 1]].forEach((q) => { if (b && q[1] === 1) return; const mm = S.mask(), rr = 6 * k * big * q[0]; mm.ell(0, y + 1.6 * k, rr, rr * 1.1); for (const z of [-1, 1]) tufts(mm, -0.5, y + 1.6 * k, rr * 0.9, rr, z < 0 ? 262 : 278, z < 0 ? 130 : 410, 6, 4 * k * big * q[0], wv + z * 0.2 * k, 1.5 * k); tufts(mm, -0.5, y + 1.6 * k, rr * 0.7, rr, 60, 120, 3, 4.6 * k * big * q[0], 0, 0.8 * k); paint(L, mm, M3[q[1]], { bot: 1, backDark: false }); }); }
            else if (D.ruff) { const mm = S.mask().ell(0, y + 3.4 * k, 4.6 * k, 3.6 * k); tufts(mm, -0.5, y + 3.4 * k, 4.2 * k, 3.2 * k, 10, 170, 7, 2 * k, 0, 0.4 * k); paint(L, mm, b ? C.R1 : C.R2, { bot: 1 }); }
        };
        const tail = (L) => {
            const x = sin(TAU * u - 0.6) * (mode === 'idle' ? 1.2 : 1.8) * k, y = cy + P - r[0] * 0.35, t = D.tail;
            if (t === 'puff') paint(L, S.mask().ell(0, y + r[0] * 0.8, 2.6 * k, 2.4 * k), C.R2);
            else if (t === 'cat' || t === 'curl') for (let j = D.twin ? 1 : 0; j >= 0; j--) paint(L, S.mask().chain([[j * 1.4, y + 1.5 * k, 1.1], [x * 0.5 + j * 2 * k, y - 4 * k, 1.05], [x + j * 4 * k, y - (t === 'cat' ? 10 : 6) * k, 0.95]].map((q) => [q[0], q[1], max(0.8, q[2] * k * (D.tw || 1))])), R1, { fn: (a, b) => (D.tailTip && b < y - 7 * k ? D.tailTip : D.stripe && rnd(b) % 4 === 0 ? D.stripe : null) });
            else if (t === 'brush' || t === 'wolf') { const n = F >= 3 && D.tails ? D.tails : 1; for (let j = n - 1; j >= 0; j--) { const a = n > 1 ? (-90 + (j - (n - 1) / 2) * 34 + sin(TAU * u + j) * 5) * PI / 180 : PI / 2 + x * 0.05, l = (n > 1 ? 14 : 10) * k, m = S.mask().chain([[0, y + 1.5 * k, 1.4 * k], [cos(a) * l * 0.5 + (n > 1 ? 0 : x * 0.6), y + sin(a) * l * 0.5, 2.9 * k], [cos(a) * l * 0.85 + (n > 1 ? 0 : x), y + sin(a) * l * 0.85, 2 * k], [cos(a) * l * 1.1 + (n > 1 ? 0 : x * 1.2), y + sin(a) * l * 1.1, 0.7]]); paint(L, m, R1, { fn: (p, z, c, q, dn) => (Math.hypot(p, z - y) > l * 0.78 ? (D.tipC && F >= 3 ? D.tipC[2] : C.R2[dn ? 2 : 1]) : null) }); if (D.tipC && F >= 3) flame(L, S, cos(a) * l * 1.05, y + sin(a) * l * 1.05, 2.2 * k, u, j, D.tipC); } }
            else if (t === 'flame') { for (let i = 3; i >= 0; i--) flame(L, S, x * i * 0.3, y + 2 * k + i * 3 * k, (3.6 - i * 0.3) * k, u, i, D.fl, 0, run ? -1 : i > 2 ? 0.5 : -0.8); }
            else if (t === 'hair') paint(L, S.mask().chain([[0, y + 1 * k, 1.8 * k], [x * 0.4, y + 5 * k, 2.6 * k], [x, y + (run ? 9 : 11) * k, 2.3 * k], [x * 1.4, y + (run ? 13 : 15) * k, 0.8]]), C.R3, { fn: (a, b) => (rnd(a) % 3 === 0 ? (D.mane2 || C.R3[1]) : null) });
        };
        const body0 = (L, b) => {   // tronco visto de frente (peito) ou de costas (garupa)
            const m = body = S.mask(), yy = cy + (b ? P : Cc), rr = b ? r[0] : r[2]; m.ell(sw, yy, rr * 1.12, rr * 1.12); m.ell(sw, yy + rr * 0.3, rr * 1.02, rr);
            paint(L, m, R1, { backDark: false, top: 2, fn: (x, y, c, uq, dn) => {
                if (D.bones && uq && dn) return (rnd(y) % 3 === 0 || abs(x + 0.5) < 1) ? R1[2] : '#1a1626'; if (D.backC && b && uq < 3) return D.backC[2]; if (D.stripe && uq > 0 && rnd(y) % 3 === 0 && abs(x + 0.5) > rr * 0.5) return D.stripe;
                if (D.cracks && ((x * 5 + y * 3) % 11 + 11) % 11 === 0 && uq && dn) return D.cracks[2]; if (D.runes && uq > 1 && dn > 1 && rnd(y) % 4 === 0 && abs(abs(x + 0.5) - rr * 0.5) < 1) return D.runes; if (!b && D.belly !== 0 && abs(x + 0.5) < rr * 0.62 && y > yy - rr * 0.4) return dn ? C.R2[2] : C.R2[1]; return null;
            } });
            if (D.cloth) cover(L, m, (x, y) => y < yy + rr * 0.55, ramp(D.cloth), D.trim || '#e8bc4a');
        };
        if (!back) {
            S.put((L) => { if (D.aura && F >= 3) for (let i = -2; i <= 2; i++) flame(L, S, i * 2.4 * k, cy - r[0] * 0.6, 3.6 * k, u, i + 2, D.aura); if (D.tail === 'cat' || D.tail === 'curl' || (D.tail === 'brush' && F >= 3 && D.tails)) tail(L); two((q) => legFB(L, S, D, q * (lx + 0.6 * k) - 0.5, cy + P - far * 0.4, up(nh(q)), -far + dy(nh(q)), lw, C.F1, C, 0)); const m = S.mask().ell(0, cy + P - far * 0.55, r[0] * 1.2, r[0] * 1.05); paint(L, m, C.F1); two((q) => legFB(L, S, D, q * lx + sw - 0.5, cy + Cc + r[2] * 0.3, up(nf(q)), dy(nf(q)), lw, R1, C, 1)); body0(L, 0); });
            const sy = rnd(cy + Cc - r[2] * 1.1) - 1; if (sad) saddleFB(S, sy, k, sad, 0); S.seat = { x: 0, y: sy * U };
            S.toFront(); S.put((L) => {
                const y = cy + headY; mane(L, y, 0); if (D.head === 'horse' || D.nkF) { const m = S.mask().cap(sw, cy + Cc - r[2] * 0.2, r[2] * 0.62, 0, y + 1 * hs, D.nr * hs); paint(L, m, R1, { backDark: false, fn: (x, yy, c) => (D.bones ? (rnd(yy) % 3 === 0 ? R1[2] : R1[0]) : null) }); }
                if (D.mane === 'flame') for (let i = -2; i <= 2; i++) flame(L, S, i * 1.5 * k, y - (2.4 - abs(i) * 0.5) * hs, 3 * k, u, i + 3, D.fl); else if (D.mane === 'hair') { const m = S.mask().ell(-0.5, y - 1.6 * hs, 3.4 * hs, 2.8 * hs).tri(1.6 * hs, y - 1 * hs, 4.4 * hs, y - 0.6 * hs, 4 * hs + sin(TAU * u) * 0.8, y + 7 * hs); paint(L, m, C.R3); }
                headFront(L, S, D, y, hs, F, C, blink);
                if (D.mane === 'hair' && !D.bones) paint(L, S.mask().tri(-2 * hs, y - 3.4 * hs, 2 * hs, y - 3.4 * hs, 0.6 * hs, y + 1.4 * hs), D.mane2 ? ramp(D.mane2) : C.R3, { bot: 1 });
                if (D.mask) { const m = S.mask().cap(-0.5, y - 1.4 * hs, 1.9 * hs, -0.5, y + 5.4 * hs, 1.3 * hs); paint(L, m, ramp(D.mask), { backDark: false }); L.set(-1, y - 1 * hs, D.trim || '#ffe08a'); L.set(0, y - 1 * hs, D.trim || '#ffe08a'); }
                if (D.collar) { const R = ramp(D.collar); L.rect(-rnd(2.8 * hs), y + 3.8 * hs, rnd(2.8 * hs) * 2, max(1, rnd(1.3 * k)), R[2]); if (F >= 3) two((q) => { L.set(q * 2.4 * hs - 0.5, y + 4.6 * hs, '#f4f6fa'); L.set(q * 0.8 * hs - 0.5, y + 5.2 * hs, '#f4f6fa'); }); else { L.set(-1, y + 5 * hs, '#ffd24a'); L.set(0, y + 5 * hs, '#ffd24a'); } }
                if (D.horn) hornFB(L, S, D, y, hs); if (D.crown) crystals(L, S, -0.5, y - 3 * hs, 0.8 * hs, D.crown);
            });
        } else {
            S.put((L) => {
                if (D.aura && F >= 3) for (let i = -2; i <= 2; i++) flame(L, S, i * 2.4 * k, cy - r[0] * 0.6, 3.6 * k, u, i + 2, D.aura);
                two((q) => legFB(L, S, D, q * lx - 0.5, cy + Cc - far * 0.4, up(nf(q)), -far + dy(nf(q)), lw, C.F1, C, 0)); const y = cy + headY; if (D.head === 'horse') paint(L, S.mask().cap(0, cy + Cc - r[2] * 0.6, r[2] * 0.66, 0, y + 1.5 * hs, 2.4 * hs), R1);
                headBack(L, S, D, y, hs, F, C); if (D.horn) hornFB(L, S, D, y, hs); if (D.crown) crystals(L, S, -0.5, y - 3 * hs, 0.8 * hs, D.crown); mane(L, y + 1 * k, 1);
                if (D.mane === 'hair') { const m = S.mask().chain([[-0.5, y - 3 * hs, 1.4 * hs], [sin(TAU * u) * 0.5, y + 2 * hs, 2 * hs], [sin(TAU * u - 0.6), y + 6 * hs, 1.8 * hs]]); paint(L, m, C.R3, { fn: (a, b) => (D.mane2 && rnd(b) % 3 === 0 ? D.mane2 : null) }); } else if (D.mane === 'flame') for (let i = 0; i < 4; i++) flame(L, S, 0, y - 2 * hs + i * 2.4 * k, 3.4 * k, u, i, D.fl);
                const m = S.mask().ell(0, cy + Cc - far * 0.55, r[2] * 1.1, r[2]); paint(L, m, C.F1); two((q) => legFB(L, S, D, q * (lx + 0.6 * k) - 0.5, cy + P + r[0] * 0.2, up(nh(q)), dy(nh(q)), [lw[0] * 1.25, lw[1], lw[2]], R1, C, 1)); body0(L, 1); if (!sad) tail(L);
            });
            const sy = rnd(cy + P - r[0] * 1.15) - 1; if (sad) { saddleFB(S, sy, k, sad, 1); S.put(tail); } S.seat = { x: 0, y: sy * U };
        }
    }
    function hornFB(L, S, D, y, hs) {
        const H = D.horn, R = ramp(H.c), n = H.l * hs, by = y - 2.8 * hs; if (H.t === 'uni') { for (let i = 0; i < n; i++) { const w = max(1, rnd((1 - i / n) * 2.6 * hs)); L.rect(rnd(-w / 2 - 0.01), rnd(by + 1 - i), w, 1, i % 3 === 0 ? R[1] : R[3]); } return; }
        for (const q of [-1, 1]) { if (H.t === 'antler') { const B = (a, b, c, d) => L.line(q * a * hs - 0.5, by + b * hs, q * c * hs - 0.5, by + d * hs, R[q < 0 ? 2 : 1]); B(1, 0.6, 3, -3); B(3, -3, 3.4, -7); B(3, -3, 6, -5); B(3.2, -5, 1.4, -6.4); } else paint(L, S.mask().chain([[q * 2.2 * hs - 0.5, by + 0.8 * hs, 1.2 * hs], [q * (2.4 * hs + n * 0.5) - 0.5, by - n * 0.25, 0.95 * hs], [q * (2.2 * hs + n * 0.45) - 0.5, by - n * 0.95, 0.5]]), R); }
    }

    /* ================= GOLEM: blocos de pedra que se movem juntos; evoluído tem a altura de uma árvore ================= */
    const hash = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
    function rock(L, S, p, R, k, o) {   // bloco facetado: topo claro, base escura, grão e rachadura
        o = o || {}; const m = poly(S.mask(), p), big = k > 1.3; paint(L, m, R, { top: big ? 2 : 1, bot: big ? 3 : 2, fn: (x, y, c, up, dn) => { const h = hash(x, y); if (o.moss && up < (big ? 3 : 1) + (h > 0.5 ? 1 : 0) && x < o.moss) return h > 0.6 ? '#7cb84e' : up ? '#3f7a34' : '#5b9a42'; if (up > 1 && dn > 1) { if (h > 0.93) return R[1]; if (h < 0.05) return R[3]; } return null; } }); return m;
    }
    function golem(S, view, mode, u, k, F, sad) {
        const st = ramp(F >= 3 ? '#7c8496' : '#8b919e'), lt = ramp(F >= 3 ? '#9aa2b4' : '#a9afba'), dk = ramp(st[1]), glow = F >= 3 ? '#6af0ff' : '#5ad8f8', run = mode === 'run', walk = mode === 'walk', p = TAU * u, mv = run || walk, sw = mv ? sin(p) : 0, sl = mode === 'sleep';
        const bob = mv ? -abs(sin(p)) * (run ? 1.6 : 0.8) * k : sin(p) * 0.25 * k, crouch = sl ? 6 * k : 0, b = bob + crouch, P = (pts, dx, dy) => pts.map((q) => [q[0] * k + (dx || 0), q[1] * k + (dy || 0)]), pulse = 0.5 + 0.5 * sin(p);
        const run1 = (L, x0, y0, pts) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i]; for (let w = 0; w < (k > 1.3 ? 2 : 1); w++) L.line(x0 + a[0] * k + w, y0 + a[1] * k, x0 + z[0] * k + w, y0 + z[1] * k, pulse > 0.5 ? glow : mix(glow, st[2], 0.35)); } };
        const crys = (L, x, y, s) => crystals(L, S, x, y, s, '#4ac8f0');
        const foot = (x, up, R) => S.put((L) => { rock(L, S, P([[-2.4, -8], [2.2, -8.4], [2.8, -3], [-2.6, -2.6]], x, -up * 0.6 + b * 0.4), R, k); rock(L, S, P([[-3.4, 0], [-3.2, -2.6], [-1.4, -3.6], [2.8, -3.4], [4, -1.8], [4, 0]], x, -up), ramp(R[1]), k); });
        const arm = (sx, sy, ex, ey, fx, fy, R, big) => { S.put((L) => { paint(L, S.mask().cap(sx, sy, 2.2 * k, ex, ey, 1.9 * k), R); rock(L, S, P([[-2.4, -3.4], [1.8, -3.8], [2.8, 0.4], [2, 3.2], [-2.6, 2.8]], (ex + fx) / 2, (ey + fy) / 2), R, k); }); S.put((L) => { rock(L, S, P([[-3.2, -1.6], [-1.6, -3.2], [2, -3], [3.6, -0.6], [3, 2.6], [-1.6, 3], [-3.4, 1.4]], fx, fy), lt, k); for (let i = 0; i < 3; i++) L.set(fx + (i * 1.7 - 1) * k, fy + 1.4 * k, lt[0]); if (big) run1(L, fx, fy, [[-1.6, -1], [0, 0], [1.4, -1.2]]); }); };
        const gs = (ph) => (mv ? step(u - ph, (run ? 11 : 7.5) * k, (run ? 3.4 : 2.2) * k, run ? 0.5 : 0.62, 0) : { x: 0, up: 0 });
        if (view === 'side') {
            const n = gs(0), f = gs(0.5), lean = run ? 2.5 * k : 0, tx = lean * 0.5; const an = run ? gs(0.55) : { x: -sw * 3.4 * k, up: 0 }, af = run ? gs(0.1) : { x: sw * 3.4 * k, up: 0 };
            const fy = (a) => (run ? -3 * k - a.up * 1.3 : -4.4 * k + b - abs(a.x) * 0.14);
            arm(3.6 * k + lean, -18.6 * k + b, 4.4 * k + lean + af.x * 0.5, -11 * k + b, 6 * k + lean + af.x, fy(af), dk, 0); if (!sl) { foot(1 * k + f.x, f.up, dk); }
            S.put((L) => {
                if (F >= 2) { crys(L, -5.6 * k + tx, -21.5 * k + b, 1.15 * k); if (F >= 3) crys(L, -7.6 * k + tx, -15.5 * k + b, 0.9 * k); }
                rock(L, S, P([[-4, -6.5], [-4.4, -10.5], [3, -11], [3.4, -6.8], [0, -5.4]], tx * 0.3, b), dk, k);
                const m = rock(L, S, P([[-5, -8.6], [-7.8, -13], [-8, -18.4], [-5, -23], [1.4, -24.2], [6, -21.6], [7, -15.6], [4.4, -9.4]], tx, b), st, k, { moss: -1.5 * k + tx }); S.body = m;
                run1(L, tx - 4 * k, -16 * k + b, [[0, -3], [2, -0.6], [0.6, 1.4], [2.8, 4]]); if (k > 1.3) { run1(L, tx - 6 * k, -13 * k + b, [[0, -2], [1.2, 0]]); L.line(tx + 2 * k, -20 * k + b, tx + 0.5 * k, -17 * k + b, st[0]); L.line(tx + 0.5 * k, -17 * k + b, tx + 1.6 * k, -14 * k + b, st[0]); }
                rock(L, S, P([[-2.6, 2.4], [-3.4, -1.4], [-1.2, -3.8], [2.6, -3.4], [4.2, -1], [4, 2.2], [1.6, 3.4]], 8 * k + lean, -17.4 * k + b + (mv ? sin(p * 2) * 0.4 * k : 0)), lt, k); const hx = 8 * k + lean, hy = -17.4 * k + b; L.rect(hx + 0.2 * k, hy - 0.9 * k, 3.4 * k, max(1, 1.5 * k), '#141822'); if (!sl) { L.rect(hx + 1.6 * k, hy - 0.8 * k, max(1, 1.5 * k), max(1, 1 * k), glow); L.set(hx + 2 * k, hy - 0.8 * k, '#ffffff'); } L.line(hx + 1 * k, hy + 1.8 * k, hx + 3.6 * k, hy + 1.6 * k, lt[0]); if (F >= 3) { rock(L, S, P([[-2.4, -3], [-3.8, -6.6], [-0.6, -3.8]], hx, hy), lt, 1); rock(L, S, P([[0.4, -3.4], [0.2, -7.4], [2.4, -3.4]], hx, hy), lt, 1); }
            });
            if (!sl) foot(-1.6 * k + n.x, n.up, st); arm(-0.4 * k + lean, -19 * k + b, 0.4 * k + lean + an.x * 0.5, -11 * k + b, 1.6 * k + lean + an.x, fy(an), st, 1);
            S.put((L) => { rock(L, S, P([[-4, 2.4], [-4.6, -1], [-2.4, -4], [2, -4], [4.2, -1], [3.6, 2.6], [0, 3.8]], -0.6 * k + lean, -19.4 * k + b), lt, k, { moss: 0.5 * k + lean }); run1(L, -0.6 * k + lean, -19 * k + b, [[-1.4, -1], [0, 1.2], [1.6, -1]]); });
            const sy = rnd(-23.6 * k + b), sx = rnd(-2.6 * k + tx); if (sad) S.put((L) => { const R = ramp('#7a4520'); L.rect(sx - 6, sy, 12, 3, '#8e2a2e'); L.rect(sx - 6, sy + 3, 12, 1, '#e8bc4a'); L.rect(sx - 7, sy - 4, 2, 7, R[1]); L.rect(sx - 5, sy - 1, 10, 2, R[2]); L.rect(sx - 5, sy - 1, 10, 1, R[3]); }); S.seat = { x: sx * U, y: (sy - 1) * U }; return;
        }
        const bk = view === 'back', n = gs(0), f = gs(0.5), rl = mv ? sw * 0.7 * k : 0, two = (fn) => { fn(-1, n, f); fn(1, f, n); };
        const fists = () => two((q, a, z) => { const y = run ? -3 * k - z.up * 1.2 : -4.6 * k + b + (mv ? z.x * 0.16 : 0); arm(q * 9 * k + rl, -18 * k + b, q * 10.6 * k + rl, -11 * k + b, q * 9.8 * k + rl * 0.6, y, st, 1); });
        const shoulders = () => two((q) => S.put((L) => { rock(L, S, P([[-3.8, 2.6], [-4.2, -1], [-2, -4], [2, -4.2], [4.2, -1], [3.8, 2.4], [0, 3.8]], q * 8.6 * k + rl, -19.4 * k + b), lt, k, { moss: q < 0 ? 99 : -99 }); run1(L, q * 8.6 * k + rl, -19 * k + b, [[-1.4, -1], [0, 1.2], [1.6, -1]]); }));
        if (!sl) two((q, a) => foot(q * 3.8 * k, a.up, bk ? st : dk)); if (F >= 2) S.put((L) => { crys(L, -5.4 * k + rl, -22.6 * k + b, 1.05 * k); crys(L, 5.4 * k + rl, -22.6 * k + b, 1.05 * k); });
        S.put((L) => { rock(L, S, P([[-5, -6.4], [-5.6, -10.5], [5.6, -10.5], [5, -6.4], [0, -5.2]], 0, b), dk, k); S.body = rock(L, S, P([[-5.6, -8.6], [-8.6, -14], [-8.8, -20], [-5, -23.6], [5, -23.6], [8.8, -20], [8.6, -14], [5.6, -8.6]], rl, b), st, k, { moss: -3 * k });
            if (bk) { run1(L, rl, -15 * k + b, [[-4, -4], [-2, 0], [0, -3], [2, 0], [4, -4]]); run1(L, rl, -15 * k + b, [[-2, 3], [0, 0.6], [2, 3]]); if (k > 1.3) { L.line(rl - 6 * k, -13 * k + b, rl - 4 * k, -10 * k + b, st[0]); L.line(rl + 5 * k, -12 * k + b, rl + 3.6 * k, -10 * k + b, st[0]); } }
            else { const cx = rl, cy = -12 * k + b; crystals(L, S, cx - 0.5, cy + 1.6 * k, 0.72 * k, '#4ac8f0'); run1(L, cx, cy, [[-5, -1], [-3.4, 1], [-2, 0.6]]); run1(L, cx, cy, [[5, -1], [3.4, 1], [2, 0.6]]); } });
        const sy = rnd(-22.8 * k + b), sx = rnd(rl); if (sad) S.put((L) => { L.rect(sx - 7, sy, 14, 4, '#8e2a2e'); L.rect(sx - 7, sy + 4, 14, 1, '#e8bc4a'); L.rect(sx - 6, sy - 1, 12, 2, '#a8602c'); }); S.seat = { x: sx * U, y: (sy - 1) * U };
        const head = (L) => { const hx = rl, hy = -18.4 * k + b + (run ? 1.6 * k : 0); rock(L, S, P([[-3.6, 2.2], [-4.2, -1], [-2.6, -3.8], [2.6, -3.8], [4.2, -1], [3.6, 2.2], [1.6, 3.6], [-1.6, 3.6]], hx, hy), lt, k); if (F >= 3) for (const q of [-1, 1]) rock(L, S, P([[q * 1.8, -3.4], [q * 3.8, -7], [q * 3.8, -2.6]], hx, hy), lt, 1); if (bk) return; const w = max(1, 1.5 * k), h = max(1, 1.1 * k); L.rect(hx - 3 * k, hy - 0.9 * k, 6 * k, max(1, 1.5 * k), '#141822'); if (!sl) { L.rect(hx - 2.4 * k, hy - 0.8 * k, w, h, glow); L.rect(hx + 1.1 * k, hy - 0.8 * k, w, h, glow); } L.rect(hx - 1.6 * k, hy + 1.8 * k, 3.4 * k, 1, lt[0]); };
        if (bk) { shoulders(); fists(); } else { S.toFront(); S.put(head); shoulders(); fists(); }
    }

    /* ================= SLIME ================= */
    function slime(S, view, mode, u, k, F) {
        const c = F >= 3 ? '#2fae8a' : '#5ccc62', R = ramp(c), run = mode === 'run', mv = run || mode === 'walk', p = TAU * u, hop = mv ? max(0, sin(p)) * (run ? 6 : 3) * k : 0, q = mv ? -sin(p) * (run ? 0.2 : 0.13) - (u > 0.5 && u < 0.62 ? 0.08 : 0) : sin(p) * 0.05, sl = mode === 'sleep' ? 0.72 : 1, w = 7.6 * k * (1 + (mv ? -q * 0.9 : q) + (1 - sl) * 0.5), h = 10.6 * k * (1 + (mv ? q * -1 : -q)) * sl, by = -hop, d = view === 'side' ? 1 : 0, lx = d ? (run ? 1.4 : 0.6) * k : 0;
        S.put((L) => {
            const m = S.mask(); for (let i = 0; i <= 12; i++) { const t = i / 12, yy = by - h * t, ww = w * Math.pow(Math.cos(t * PI / 2), 0.55) * (1 - t * 0.12); for (let x = -ww; x <= ww; x++) for (let j = 0; j < h / 12 + 1; j++) m.px(x + lx * t - 0.5, yy - 1 + j - h / 24); } for (const a of [-0.8, -0.25, 0.4, 0.85]) if (hop < 0.4 || abs(a) < 0.5) m.ell(a * w, by - 1.2, 1.9 * k, 1.5 * k);
            if (F >= 3) tufts(m, 0, by - h * 0.55, w * 0.8, h * 0.42, 188, 352, 7, 2.6 * k, 0, 0);
            paint(L, m, R, { top: 2, bot: 2, fn: (x, y, col, up, dn) => { const a = x / w, b = (y - by) / h; if (up > 1 && dn > 1 && a * a + (b + 0.42) * (b + 0.42) * 3 < 0.32) return mix(R[2], F >= 3 ? '#0c5a5a' : '#2c8a3c', 0.28); return null; } });
            const cx = rnd(lx * 0.4), cy = rnd(by - h * 0.17); if (F >= 3) { S.mask().ell(cx, cy, 2.3 * k, 2.2 * k).each((x, y) => L.set(x, y, '#ffd85a')); S.mask().ell(cx - 0.4 * k, cy - 0.4 * k, 1.2 * k, 1.1 * k).each((x, y) => L.set(x, y, '#fff6c0')); }
            for (let i = 0; i < 4 + F; i++) { const t = (u + i * 0.29) % 1, x = (hash(i, 3) - 0.5) * w * 1.1, y = by - 2 - t * h * 0.6; if (m.has(rnd(x), rnd(y))) { L.set(rnd(x), rnd(y), R[3]); if (k > 1.1) L.set(rnd(x) + 1, rnd(y), mix(R[3], '#ffffff', 0.4)); } }
            const hx = -w * 0.42 + lx, hy = by - h * 0.76; L.rect(hx, hy, max(2, 2.4 * k), max(1, 1.2 * k), '#f4fff0'); L.rect(hx - 1, hy + 1.4 * k, 1, max(1, 1.6 * k), '#d8ffd8');
            if (view !== 'back') {
                const ey = rnd(by - h * 0.56), ex = rnd((d ? 2.6 : 0) * k), g = rnd(2.4 * k), cl = mode === 'sleep' || (mode === 'idle' && u > 0.88); for (const s of [-1, 1]) { const x = ex + (s < 0 ? -g - (k > 0.9 ? 1 : 0) : g) - (d && s < 0 ? -1 : 0), n = k > 0.9 ? 2 : 1; if (cl) L.rect(x, ey, n, 1, OUT); else if (F >= 3) { L.rect(x, ey, 2, 2, '#fff2a0'); L.set(s < 0 ? x : x + 1, ey - 1, OUT); L.set(s < 0 ? x + 1 : x, ey, OUT); L.set(s < 0 ? x - 1 : x + 2, ey - 2, OUT); } else { L.rect(x, ey - 1, n, 2 + (k > 0.9 ? 1 : 0), OUT); L.set(x, ey - 1, '#ffffff'); } }
                const my = ey + rnd(2.6 * k); if (F >= 3) { L.rect(ex - 3, my, 7, 2, OUT); L.set(ex - 2, my, '#fffbe8'); L.set(ex + 3, my, '#fffbe8'); L.set(ex, my + 1, '#e8607a'); } else if (!cl) { L.set(ex - 1, my, OUT); L.set(ex, my + 1, OUT); L.set(ex + 1, my, OUT); }
            }
            if (F >= 3) { const cy2 = rnd(by - h * 1.02 - 1), x0 = rnd(lx); L.rect(x0 - 5, cy2, 10, 3, '#e8b02e'); L.rect(x0 - 5, cy2, 10, 1, '#fbe38a'); for (const q2 of [-5, -1, 3]) { L.rect(x0 + q2, cy2 - 2, 2, 2, '#e8b02e'); L.set(x0 + q2, cy2 - 3, '#fbe38a'); } L.set(x0 - 3, cy2 + 1, '#e0405a'); L.set(x0, cy2 + 1, '#5ad8f8'); L.set(x0 + 3, cy2 + 1, '#e0405a'); }
        });
        S.seat = { x: 0, y: (by - h) * U };
    }

    /* ================= AVES: coruja e fênix ================= */
    function owl(S, view, mode, u, k, F) {
        const D = F >= 3 ? { c: '#5c4a86', b: '#e2d4f2', w: '#6e58a4', t: '#f0c040', e: '#ffd24a' } : { c: '#a2744a', b: '#f0dcb4', w: '#b0824e', t: '#6e4a2a', e: '#ffc83a' }, R = ramp(D.c), B2 = ramp(D.b), sl = mode === 'sleep', run = mode === 'run', side = view === 'side', bk = view === 'back', lift = sl ? 0 : -(5 * k + 3) + cos(TAU * u - 0.5) * 1.3 * k, y = -7 * k + lift, hy = y - 7.4 * k, w = (s) => S.wing({ kind: 'feather', pitch: run && side ? 0 : 1, view, side: s, far: side && s < 0, u, mode: run ? 'fly' : 'walk', R: 12.5 * k, c1: D.w, c2: D.t, sx: side ? s * 0.6 * k - 1 : s * 3.2 * k, sy: y - 3 * k }), tilt = side && !sl ? (run ? 3.4 : 1.4) * k : 0;
        if (!sl && !bk) { w(-1); if (!side) w(1); }
        S.put((L) => {
            const t = S.mask(); poly(t, [[-2 * k - tilt, y + 2 * k], [2 * k - tilt, y + 2 * k], [2.4 * k - tilt * 2.4, y + 9 * k - tilt * 0.6], [-2.4 * k - tilt * 2.6, y + 9 * k - tilt * 0.6]]); paint(L, t, ramp(R[1]), { fn: (a, b) => (rnd(b) % 3 === 0 ? D.t : null) });
            const m = S.mask().chain([[tilt * 0.6, y - 2.6 * k, 4 * k], [-tilt * 0.4, y + 2.6 * k, 3.7 * k]]), fx = side ? 1.6 * k : 0; paint(L, m, R, { fn: (a, b, c, up, dn) => (!bk && abs(a + 0.5 - fx) < (side ? 2.4 : 3) * k && b > y - 3.4 * k ? ((rnd(a) + rnd(b) * 2) % 4 === 0 ? R[2] : dn ? B2[2] : B2[1]) : null) });
            if (!sl) for (const q of [-1.6, 1]) { L.rect(q * k - tilt * 0.7, y + 5.8 * k, max(1, k), 2 * k, '#f0b02e'); L.rect(q * k - tilt * 0.7 - 1, y + 7.4 * k, 3, 1, '#c8801a'); }
            const hx = tilt; for (const q of [-1, 1]) { const e = S.mask().tri((side ? q * 2.2 - 1 : q * 1.6) * k + hx - 0.5, hy - 2.6 * k, (side ? q * 2.2 + 1.2 : q * 4.4) * k + hx - 0.5, hy - 1.6 * k, (side ? q * 2.2 - 1.6 : q * (F >= 3 ? 6 : 5)) * k + hx - 0.5, hy - (F >= 3 ? 8 : 5.6) * k); paint(L, e, F >= 3 ? ramp(D.t) : ramp(R[1])); }
            paint(L, S.mask().ell(hx, hy, 4.8 * k, 4 * k), R, { backDark: false }); if (bk) { for (let i = 0; i < 3; i++) L.rect(-1.6 * k, hy - 1.6 * k + i * 1.6 * k, 3 * k, 1, R[1]); return; }
            const g = side ? 1.7 : 2.1, ox = side ? 1.2 * k : 0; for (const q of [-1, 1]) { const ex = hx + ox + q * g * k - 0.5, r = 1.95 * k; S.mask().ell(ex + 0.5, hy, r, r).each((a, b) => L.set(a, b, B2[3])); if (sl || (mode === 'idle' && u > 0.9)) L.rect(ex - 1, hy, 3, 1, OUT); else { S.mask().ell(ex + 0.5, hy, max(1, r * 0.66), max(1, r * 0.66)).each((a, b) => L.set(a, b, D.e)); L.set(ex, hy, OUT); if (k > 0.8) { L.set(ex, hy - 1, OUT); L.set(ex - 1, hy - 1, '#ffffff'); } if (F >= 3) { L.set(ex + q, hy - rnd(1.6 * k), OUT); L.set(ex, hy - rnd(1.3 * k), OUT); L.set(ex + q * 2, hy - rnd(2 * k), OUT); } } }
            L.set(hx + ox - 0.5, hy + 1.2 * k, '#f0a020'); L.set(hx + ox - 0.5, hy + 1.2 * k + 1, '#c8701a'); if (F >= 3) { const x = hx + ox - 0.5; L.set(x, hy - 3 * k, '#8ff0ff'); L.set(x - 1, hy - 3 * k + 1, '#4ac8f0'); L.set(x + 1, hy - 3 * k + 1, '#4ac8f0'); L.set(x, hy - 3 * k + 1, '#ffffff'); L.set(x, hy - 3 * k + 2, '#4ac8f0'); }
        });
        if (!sl) { if (side) w(1); else if (bk) { w(-1); w(1); } } S.seat = { x: 0, y: (y - 4 * k) * U };
    }
    function phoenix(S, view, mode, u, k, F, sad) {
        const cA = F >= 3 ? '#e8541c' : '#ee7a26', R = ramp(cA), G = ramp('#ffc23a'), sl = mode === 'sleep', run = mode === 'run', p = TAU * u, lift = sl ? 4 * k : -(5 + 4 * k) - (run ? 2 : 0) + cos(p - 0.5) * (run ? 1.8 : 1.2) * k, y = -7 * k + lift, lag = (i) => sin(p - 0.5 - i * 0.8) * k, two = (fn) => { fn(-1); fn(1); };
        const wing = (s, sx, sy, far) => sl || S.wing({ kind: 'feather', view, side: s, far, u, mode: run ? 'fly' : 'walk', amp: mode === 'idle' ? 0.8 : 1, R: (view === 'side' ? 21 : 18) * k, c1: '#f0641e', c2: '#ffd24a', sx, sy });
        const plume = (L, pts, w, i) => { const m = S.mask().chain(pts.map((q, j) => [q[0], q[1], max(0.6, w * (1 - j / pts.length * 0.55))])); paint(L, m, i & 1 ? G : R); const e = pts[pts.length - 1]; paint(L, S.mask().ell(e[0], e[1], 1.9 * k, 1.7 * k), G); if (k > 0.7) { L.set(e[0], e[1], '#c8321a'); L.set(e[0] - 1, e[1], '#fff0a0'); } flame(L, S, e[0], e[1] - 1 * k, 1.9 * k, u, i, FIRE); };
        const crest = (L, x, yy) => { for (let i = 0; i < (F >= 3 ? 4 : 3); i++) flame(L, S, x - i * 1.1 * k, yy + i * 0.5 * k, (2.1 - i * 0.15) * k, u, i, FIRE, view === 'side' ? -0.6 : 0, -0.9); };
        if (view === 'side') {
            const wx = -3.4 * k; wing(-1, wx + 2, y - 3 * k, true);
            S.put((L) => {
                for (let i = 0; i < 3; i++) { const dn = run ? 0.3 : 1, a = (i - 1) * 2.6 * k; plume(L, [[-6 * k, y], [-12 * k, y + (1.5 * dn) * k + a * 0.5 + lag(1) * 0.7], [-18 * k, y + 2 * dn * k + a + lag(2) * 1.1], [-(23 + (i === 1 ? 3 : 0)) * k, y + (0.5 + 2 * dn) * k + a * 1.3 + lag(3) * 1.6]], 1.4 * k, i); }
                if (!sl) for (const q of [-3, -1]) { const m = S.mask().cap(q * k, y + 3 * k, 1.1 * k, (q - (run ? 4 : 1.4)) * k, y + (run ? 5 : 6.4) * k, 0.7 * k); paint(L, m, ramp('#e0a02a')); L.rect((q - (run ? 5.4 : 2)) * k, y + (run ? 5.4 : 7) * k, 3, 1, '#a86a14'); }
                const nk = run ? [[6 * k, y - 1.4 * k, 3 * k], [10.5 * k, y - 4 * k + lag(0.8) * 0.4, 2 * k], [14 * k, y - 5.6 * k + lag(1) * 0.7, 2.1 * k]] : [[6 * k, y - 1.6 * k, 3 * k], [9.4 * k, y - 6 * k, 1.9 * k], [11 * k, y - 10 * k + lag(1) * 0.6, 2.1 * k]], h = nk[2], m = S.mask().chain([[-6 * k, y - 0.4 * k, 2.4 * k], [0, y, 4 * k]].concat(nk));
                paint(L, m, R, { top: 2, fn: (a, b, c, up, dn) => (dn <= (a > 2 * k ? 3 * k : 1.4 * k) && a > -4 * k ? ((rnd(a) + rnd(b)) % 3 === 0 ? G[1] : G[2]) : up > 1 && dn > 1 && (rnd(a) % 4 === 0) && rnd(b) % 3 === 0 ? R[1] : null) });
                crest(L, h[0] - 0.8 * k, h[1] - 1.8 * k); paint(L, S.mask().ell(h[0], h[1], 2.9 * k, 2.5 * k), R); const bk = S.mask().tri(h[0] + 2 * k, h[1] - 1.2 * k, h[0] + 2 * k, h[1] + 1.4 * k, h[0] + 6 * k, h[1] + 1.8 * k); paint(L, bk, G); const ex = rnd(h[0] + 1 * k), ey = rnd(h[1] - 0.5 * k); if (sl) L.rect(ex - 1, ey, 2, 1, OUT); else { L.set(ex, ey, '#fff6c0'); L.set(ex + 1, ey, OUT); L.set(ex, ey - 1, OUT); L.set(ex - 1, ey - 1, OUT); }
            });
            const sx = rnd(0.8 * k + 2), sy = rnd(y - 4.2 * k); if (sad) S.put((L) => { L.rect(sx - 6, sy + 1, 12, 3, '#7a2438'); L.rect(sx - 6, sy + 4, 12, 1, '#ffe08a'); L.rect(sx - 6, sy, 12, 1, '#b0405a'); }); S.seat = { x: sx * U, y: sy * U }; S.toFront(); wing(1, wx, y - 2 * k, false); return;
        }
        const bk = view === 'back', tail = () => S.put((L) => { for (let i = 0; i < 3; i++) { const a = (i - 1) * 4.6 * k + lag(1.6) * 1.2, d = bk ? 1 : -0.1; plume(L, [[0, y + 1 * k], [a * 0.5, y + (bk ? 6 : 4) * k * d + 2], [a, y + (bk ? 12 : 6) * k * d + 3]], 1.4 * k, i); } });
        const hd = (yy, b) => S.put((L) => { paint(L, S.mask().cap(-0.5, y - 2 * k, 2.6 * k, -0.5, yy, 2.1 * k), R); crest(L, 0, yy - 1.8 * k); paint(L, S.mask().ell(-0.0, yy, 3 * k, 2.6 * k), R, { backDark: false }); if (b) return; paint(L, S.mask().tri(-1.6 * k, yy + 0.4 * k, 1.6 * k, yy + 0.4 * k, 0, yy + 3.6 * k), G); two((q) => { const x = q < 0 ? -rnd(1.5 * k) - 1 : rnd(1.5 * k); L.set(x, yy - 0.4 * k, sl ? OUT : '#fff6c0'); L.set(x, yy - 0.4 * k - 1, OUT); L.set(x + q, yy - 0.4 * k - 1, OUT); }); });
        const bd = () => S.put((L) => { const m = S.mask().ell(0, y, 4.8 * k, 4.4 * k); paint(L, m, R, { backDark: false, top: 2, fn: (a, b, c, up, dn) => (!bk && abs(a + 0.5) < 3 * k && up > 1 ? ((rnd(a) + rnd(b)) % 3 === 0 ? G[1] : G[2]) : up > 1 && dn > 1 && rnd(b) % 3 === 0 && rnd(a) % 3 === 0 ? R[1] : null) }); if (!bk) two((q) => { L.rect(q * 2 * k - 0.5, y + 4 * k, max(1, k), 2 * k, '#e0a02a'); L.rect(q * 2 * k - 1.5, y + 6 * k, 3, 1, '#a86a14'); }); });
        const sy = rnd(y - 4.4 * k), mat = () => sad && S.put((L) => { L.rect(-6, sy, 12, 1, '#b0405a'); L.rect(-6, sy + 1, 12, 3, '#7a2438'); L.rect(-6, sy + 4, 12, 1, '#ffe08a'); }); S.seat = { x: 0, y: sy * U };
        if (bk) { hd(y - (run ? 7 : 9) * k, 1); bd(); mat(); tail(); S.toFront(); wing(-1, -max(6, 4 * k), y - 2 * k); wing(1, max(6, 4 * k), y - 2 * k); } else { tail(); wing(-1, -max(6, 4 * k), y - 2 * k); wing(1, max(6, 4 * k), y - 2 * k); mat(); S.toFront(); bd(); hd(y - (run ? 1.6 : 4.4) * k + lag(1) * 0.4); }
    }

    /* ================= FADA: ninfa da mata, adulta e esguia, vestida de folhas e cipó. Evoluída, leva o jogador pelo cangote ================= */
    // carry = levando o jogador: voa acima e atrás dele, os braços descem até a gola. HANG = quanto os pés dele ficam acima do chão
    const HANG = 11, NAPE = -HANG - 15;
    const LEAF = ['#24502c', '#3c7a38', '#62a844', '#b4e47c'], NYMPH = [
        { skin: ['#9a5a44', '#d8986e', '#f0bc94', '#ffdcb8'], hair: ramp('#8a4a26'), petal: ['#5a9aa8', '#a8e4e0', '#f0fffa'], wing: ['#6fc8c0', '#e6fff2'], eye: '#2f8a4a' },
        { skin: ['#a05e48', '#dc9c74', '#f4c49c', '#ffe2c4'], hair: ramp('#c0502a'), petal: ['#c0508c', '#ff9cc4', '#ffe4f0'], wing: ['#e07ab4', '#ffe6f2'], eye: '#3a9a4a' }];
    function fairy(S, view, mode, u, k, F, carry) {
        const big = F >= 3, C = NYMPH[big ? 1 : 0], sk = C.skin, hr = C.hair, side = view === 'side', bk = view === 'back', run = mode === 'run', walk = mode === 'walk', sl = mode === 'sleep', p = TAU * u, bob = sl ? 0 : cos(p - 0.5) * 0.8;
        const torso = 7 * k, leg = 10.5 * k, head = big ? 6 : k > 0.7 ? 5 : 4, hw = big ? 5 : 4;
        // o corpo pende do ombro numa curva: quanto mais rápido, mais deitado
        const tilt = sl ? 1.35 : !side ? 0 : carry ? (run ? 1.15 : walk ? 0.95 : 0.75) : run ? 1.05 : walk ? 0.55 : 0.12, short = !side && run ? 0.72 : 1;
        const sx = carry && side ? -5 : side && !sl ? tilt * 4 * k : sl ? 6 * k : 0, sy = carry ? NAPE - (side ? 10 : 11) + bob : sl ? -3 : -(5 + (torso + leg) * cos(tilt * 0.8) * short) + bob - (run && !side ? 2 : 0);
        const at = (d, o) => { const q = tilt * (0.75 + 0.25 * min(1, d / (torso + leg))), c = cos(q), n = sin(q), w = d > torso ? sin(p - d * 0.25) * 0.5 : 0; return [sx - n * d + c * (o || 0) + (side ? 0 : w * 0.6), sy + (c * d + n * (o || 0)) * short + (side ? w : 0)]; };
        const line = (L, pts, c) => { for (let i = 1; i < pts.length; i++) L.line(rnd(pts[i - 1][0]), rnd(pts[i - 1][1]), rnd(pts[i][0]), rnd(pts[i][1]), c); };
        const wing = (s, far) => S.wing({ kind: 'fairy', pitch: 1, view, side: s, far, u, mode: sl ? 'idle' : 'fly', R: (big ? 14 : 15) * k, c1: C.wing[0], c2: C.wing[1], sx: side ? at(2 * k, -1)[0] : s, sy: at(2 * k)[1] });
        const wings = () => { if (side) { wing(-1, true); wing(1, false); } else { wing(-1); wing(1); } }; if (!bk) wings();
        const hx = rnd(sx + (side ? (sl ? 2 : 1) : 0) - hw / 2), hy = rnd(sy - head - (sl ? -2 : 0.6));
        const flow = big ? 13 * k : 9 * k;   // cabelo solto, puxado para trás pelo voo
        const hairBack = (L) => { for (let j = 0; j < flow; j++) { const q = j / flow, w = max(1, rnd((side ? 2.6 : hw * (j < 1 ? 0.45 : 0.64)) * (1 - q * q * 0.8))), x = side ? hx + 0.6 - j * tilt * 0.75 - q : hx + hw / 2, y = hy + 1.5 + j * (side ? 1 - tilt * 0.42 : 1), o = sin(p - j * 0.45) * q * 1.2; for (let i = side ? 0 : -w; i < w; i++) L.set(x + i + (side ? 0 : o), y + (side ? o : 0), hr[i === (side ? 0 : -w) ? 3 : i === w - 1 ? 1 : !side && (i + (j >> 2)) % 3 === 0 ? 1 : 2]); } };
        S.put((L) => {
            if (!bk) hairBack(L);
            if (!carry) {   // braço de trás, solto
                if (side) { const e = at(3.4 * k, 2.4 * k); line(L, [at(0.8, 0.6), e, [e[0] + 2.4 * k, e[1] + 1 * k + sin(p) * 0.6]], sk[1]); }
            }
            // pernas finas, uma um pouco dobrada, com cipó no tornozelo
            [[0.85, 0.9, sk[1]], [-0.75, 1, sk[2]]].forEach(([o, m, c], i) => { const h = at(torso, o), n = at(torso + leg * 0.5 * m, o + (i ? 0 : 0.5)), f = at(torso + leg * m, o * 0.6); line(L, [h, n, f], c); if (big) line(L, [[h[0] + 1, h[1]], [n[0] + 1, n[1]]], i ? sk[2] : sk[1]); L.set(rnd(f[0]), rnd(f[1]), sk[1]); const v = at(torso + leg * 0.8 * m, o * 0.7); L.set(rnd(v[0]), rnd(v[1]), LEAF[2]); });
            // corpete fechado de folhas, cintura fina
            for (let d = 0.4; d < torso + 0.6; d += 0.5) { const q = d / torso, w = (q < 0.45 ? 1.9 : q < 0.8 ? 1.35 : 1.8) * (big ? 1.1 : 0.9) * (side ? 0.85 : 1); for (let o = -w; o <= w; o += 0.5) { const [x, y] = at(d, o), g = rnd(x) + rnd(y) * 2; L.set(rnd(x), rnd(y), q < 0.12 ? sk[2] : o < -w * 0.45 ? LEAF[2] : g % 5 === 0 ? LEAF[2] : LEAF[o > w * 0.5 ? 0 : 1]); } }
            // saia de folhas compridas e pétalas, em duas camadas, até o joelho
            const N2 = big ? 7 : 5; for (const lay of [0, 1]) for (let i = 0; i < N2; i++) { if (i % 2 === lay) continue; const a = (i / (N2 - 1) - 0.5) * 2, len = (lay ? 3.4 : 7) * k + (i % 3) * 0.6, P = lay ? [0, LEAF[0], LEAF[1], LEAF[2]] : [C.petal[0], C.petal[0], C.petal[1], C.petal[2]]; for (let d = 0; d < len; d += 0.5) { const q = d / len, o = a * (1.4 * k + d * 0.42) + sin(p - d * 0.4 + i) * q * 0.7, [x, y] = at(torso + d * (1 - abs(a) * 0.15), o); L.set(rnd(x), rnd(y), P[q > 0.6 || a < -0.5 ? 3 : 2]); if (q < 0.5) L.set(rnd(x) + 1, rnd(y), P[1]); } }
            if (big) { const [x, y] = at(torso, -0.5); L.set(x, y, '#ffd84a'); L.set(x - 1, y, C.petal[2]); L.set(x + 1, y, C.petal[2]); }
            if (!carry) {   // braços
                const w = sin(p) * 0.8; if (side) { const e = at(3.8 * k, 0.8); line(L, [at(0.8, -0.4), e, [e[0] + 3 * k, e[1] + 0.6 * k + w]], sk[2]); L.set(rnd(e[0]), rnd(e[1]), LEAF[2]); }
                else for (const q of [-1, 1]) { const e = [q * 3.6 * k, sy + 3.6 * k]; line(L, [[q * 1.8 * k, sy + 0.8], e, [q * 5 * k, e[1] + (q > 0 ? 2 : -0.6) * k + w * q]], q > 0 ? sk[1] : sk[2]); L.set(rnd(e[0]), rnd(e[1]), LEAF[2]); }
            }
            // rosto: queixo fino e orelhas compridas
            const X = hx, Y = hy; for (let y = 0; y < head; y++) for (let x = 0; x < hw; x++) { if ((y === 0 || y === head - 1) && (x === 0 || x === hw - 1)) continue; L.set(X + x, Y + y, bk ? hr[x === 0 ? 3 : x > hw - 2 ? 1 : 2] : x > hw - 2 ? sk[1] : x === 0 ? sk[2] : sk[3]); }
            if (!bk) {
                const ey = Y + (big ? 3 : 2), ex = side ? [hw - 2] : big ? [1, 3] : [0, 3], cl = sl || (mode === 'idle' && u > 0.9); ex.forEach((x) => { L.set(X + x, ey, cl ? sk[1] : big ? OUT : C.eye); if (big && !cl) { L.set(X + x, ey + 1, C.eye); } }); if (big) L.set(X + (side ? 3 : 2), Y + 5, '#d86a6a');
                for (let x = 0; x < hw; x++) { L.set(X + x, Y, hr[x < 2 ? 3 : 2]); if (!side ? x === 0 || x === hw - 1 || (big && x === 1) : x < (big ? 2 : 1)) L.set(X + x, Y + 1, hr[2]); } for (let x = 1; x < hw - 1; x++) L.set(X + x, Y - 1, hr[3]);
                if (side) { for (let y = 1; y < head; y++) L.set(X, Y + y, hr[2]); L.set(X, Y + 3, sk[2]); L.set(X - 1, Y + 2, sk[3]); if (big) L.set(X - 2, Y + 1, sk[3]); }
                else for (const q of [0, 1]) { const x = q ? X + hw : X - 1, d = q ? 1 : -1; for (let y = 1; y < head + (big ? 3 : 1); y++) L.set(x, Y + y, hr[q ? 1 : 2]); L.set(x + d, Y + 2, sk[3]); if (big) L.set(x + d * 2, Y + 1, sk[3]); }
            }
            // coroa de cipó; evoluída, galhos com folha e flor
            for (let x = 0; x < hw; x++) L.set(X + x, Y - (x && x < hw - 1 ? 1 : 0), LEAF[x % 2 ? 3 : 1]);
            if (big) { for (const q of side ? [0] : [-1, 1]) { const bx = side ? X + 1 : X + (q < 0 ? 0 : hw - 1), d = side ? -0.7 : q * 0.7; for (let i = 1; i < 5; i++) L.set(bx + d * i, Y - 1 - i, i === 4 ? LEAF[3] : '#b07a48'); } L.set(X + 2, Y - 1, '#ffd84a'); L.set(X + 1, Y - 1, C.petal[2]); L.set(X + 3, Y - 1, C.petal[2]); L.set(X + 2, Y - 2, C.petal[2]); }
            else L.set(X + (side ? hw - 2 : 1), Y - 1, C.petal[2]);
        });
        if (bk) { wings(); S.put(hairBack); }
        if (carry) {   // braços e mãos por cima do jogador, agarrados na gola
            S.toFront(); S.put((L) => { const two = (a, b) => { line(L, a, sk[2]); line(L, a.map((q) => [q[0] + 1, q[1]]), sk[1]); L.rect(b[0], b[1], 3, 2, sk[3]); L.rect(b[0], b[1] + 2, 3, 1, sk[1]); };
                if (side) { two([[sx, sy + 1], [-7, sy + 5], [-5, NAPE + 1]], [-6, NAPE + 1]); L.set(-6, sy + 5, LEAF[2]); }
                else for (const q of [-1, 1]) { const o = q < 0 ? -1 : 0; two([[q * 2.4 + o, sy + 1], [q * 6 + o, sy + 5], [q * 6 + o, NAPE + 1]], [q < 0 ? -8 : 5, NAPE + 1]); L.set(q * 6 + o, sy + 5, LEAF[2]); } });
            S.seat = { x: 0, y: -HANG * U + rnd(bob) * U };
        } else S.seat = { x: 0, y: rnd(at(torso)[1]) * U };
    }

    /* ================= ESPÉCIES ================= */
    // medidas em pixels no tamanho 1; k = [filhote, adulto, forma final]; e1 e e2 = o que muda na 1ª e na 2ª evolução; evo = o que muda na forma bruta
    const FURW = ramp('#8b94a6'), LMANE = [ramp('#3f4658'), ramp('#e6ebf4'), ramp('#7b869c')];
    const Q = {
        gato: { head: 'cat', hs: 1.05, c1: '#a4aab8', c2: '#f6f2ea', c3: '#6d7480', stripe: '#6a7082', inner: '#f0a0a8', eye: '#5ad06a', len: 8, lg: 5.6, r: [3.1, 2.9, 3], lw: [2.6, 1.8, 1.4, 1.6], neck: [3.6, -4.2], neckR: [5, -2.6], nr: 1.9, st: 7, tail: 'cat', sock: '#f6f2ea', hy: -4.4, hyB: -4, k: [0.62, 1, 1.42],
            evo: { c1: '#8e94a8', stripe: '#3c4054', eye: '#8aff6a', ruff: 1, tw: 1.5, tailTip: '#3c4054', r: [3.3, 2.9, 3.7], ridge: ramp('#4a5068'), collar: '#c8323a' }, e1: { collar: '#c8323a', tailTip: '#6a7082' }, e2: { collar: '#c8323a', tailTip: '#3c4054', stripe: '#3c4054', ruff: 1, eye: '#8aff6a' } },
        cachorro: { head: 'dog', ears: 'drop', hs: 1.05, sn: 0.75, c1: '#c88a4c', c2: '#f8ead0', c3: '#7a4826', patch: 1, eye: '#4a2a1a', len: 8.6, lg: 6, r: [3.3, 3.1, 3.5], neck: [3.6, -4.6], neckR: [5.2, -3], nr: 2.1, st: 7.5, tail: 'curl', sock: '#f8ead0', tongue: 1, collar: '#d0303a', hy: -4.8, hyB: -4.4, k: [0.62, 1, 1.45],
            evo: { sn: 0.62, c1: '#a8642e', c3: '#4c2a1a', eye: '#ffb02e', r: [3.5, 3.2, 4.4], lw: [3.8, 2.6, 2.1, 2.3], collar: '#5a2a1a', cloth: '#a82a34', trim: '#ffd24a', hsE: 1.1, fluff: 1 }, e1: { fluff: 1, collar: '#2c56a8', c1: '#bc7a3c' }, e2: { fluff: 1, collar: '#2c56a8', c1: '#b26e34', cloth: '#2c56a8', trim: '#e8ecf4' } },
        coelho: { head: 'rabbit', hs: 1, c1: '#efe8dc', c2: '#ffffff', inner: '#f4a8b4', nose: '#e87a90', cheek: '#ffc4cc', eye: '#c03a52', len: 6, lg: 4, r: [3.5, 3.1, 2.7], lw: [2.8, 2, 1.5, 1.7], neck: [2.8, -3.6], neckR: [3.8, -2.4], nr: 1.8, st: 8, tail: 'puff', hop: 1, hy: -3.8, hyB: -3.6, k: [0.62, 1, 1.5],
            evo: { c1: '#b89a78', c2: '#f4e8d2', eye: '#ff4a4a', horn: { t: 'antler', c: '#d8b070', l: 6, x: 0.4 }, ruff: 1, r: [4.1, 3.3, 3.1], lw: [3.4, 2.3, 1.7, 2] }, e1: { ruff: 1, c1: '#dcccb4' }, e2: { ruff: 1, c1: '#c8b08e', c2: '#f4e8d2', horn: { t: 'antler', c: '#d8b070', l: 3.4, x: 0.4 } } },
        raposa: { head: 'dog', ears: 'up', eh: 5.4, hs: 1, sn: 1, c1: '#ec7a2a', c2: '#fff6e8', c3: '#3a2426', inner: '#4a2a2a', earTip: '#2c1c22', eye: '#5a3a10', len: 8.8, lg: 6, r: [3, 2.7, 3], lw: [2.6, 1.7, 1.3, 1.5], neck: [3.8, -4.2], neckR: [5.4, -2.6], nr: 1.8, st: 7.5, tail: 'brush', sock: '#3a2426', hy: -4.4, hyB: -4, k: [0.62, 1, 1.42],
            evo: { c1: '#f08a2c', eye: '#ffe04a', tails: 5, tipC: FIRE, ruff: 1, ridge: ramp('#c8321a') }, e1: { ruff: 1 }, e2: { ruff: 1, ridge: ramp('#c8321a'), eye: '#c88a1a' } },
        lobinho: { head: 'dog', ears: 'up', eh: 4.4, hs: 1.05, sn: 0.95, mask3: 1, c1: '#8b94a6', c2: '#eef1f6', c3: '#5b6478', inner: '#d8a8a8', eye: '#e8b43a', backC: ramp('#5b6478'), len: 9.4, lg: 6.4, r: [3.2, 3, 3.5], neck: [3.6, -4.4], neckR: [5.4, -2.6], nr: 2.1, st: 8, tail: 'wolf', hy: -4.6, hyB: -4.2, fluff: 1, k: [0.62, 1.05, 1.62], seat: -1.6,
            evo: { eye: '#ffc83a', mane: 'lion', maneR: LMANE, maneS: 1, r: [3.3, 3, 4], lw: [3.4, 2.3, 1.8, 2.1], ridge: ramp('#4a5268'), neck: [4.6, -5], neckR: [6.4, -3], hsE: 1.12, len: 10.4, lg: 7.3 }, e1: { ridge: ramp('#4a5268') }, e2: { ridge: ramp('#3a4258'), ruff: 1, eye: '#ffc83a', c1: '#7f889c' } }
    };
    const HORSE = { head: 'horse', hs: 1, len: 14, lg: 12.4, r: [4.7, 4.5, 5], lw: [3.6, 2.4, 1.9, 2], neck: [6.6, -10.2], neckR: [9.6, -7], nr: 2.5, st: 13, lift: 3, tail: 'hair', mane: 'hair', hoof: '#3a2a22', hy: -8.8, hyB: -10, seat: -1.5, inner: '#e0a8a0', eye: '#ff8a3a', hipY: -0.2, chY: 0.4 };
    const H = (o) => Object.assign({}, HORSE, o);
    // montarias: s = o que muda em cada fase (filhote, adestrada, veterana, lendária); sad = cores da sela
    const MNT = {
        cav_marrom: { d: H({ c1: '#94552a', c2: '#a8683a', c3: '#3a2218', muz: '#5a3424', sock: '#f2ece0', sockR: ramp('#e8e0d0'), blaze: '#f6f0e4' }), s: [{ hs: 1.08 }, {}, { cloth: '#2f6a44', trim: '#e8c45a' }, { cloth: '#2f6a44', trim: '#ffd85a', mask: '#c08a3a', feather: 1, c2: '#f2ece0', c1: '#7e4420', r: [5.4, 5, 5.9], lw: [4.4, 3, 2.6, 2.8], belly: 0, eye: '#ffb03a' }], sad: { m: '#3a6a3a' } },
        cav_branco: { d: H({ c1: '#e4e6ee', c2: '#f8f8fc', c3: '#b9a06a', mane2: '#e8d49a', muz: '#c8b4b8', hoof: '#8a7a6a' }), s: [{ hs: 1.08 }, {}, { cloth: '#2c56a8', trim: '#e8ecf4' }, { cloth: '#2c56a8', trim: '#ffe08a', mask: '#c8d2e4', feather: 1, r: [5.1, 4.8, 5.7], lw: [4.2, 2.8, 2.3, 2.5], belly: 0, eye: '#6ac8ff' }], sad: { m: '#2c56a8', g: '#e8ecf4' } },
        cav_guerra: { d: H({ c1: '#4a3a40', c2: '#5c4a50', c3: '#241a22', muz: '#2e2228', hoof: '#1c161a', r: [5, 4.7, 5.5], cloth: '#9a2430', trim: '#d8b04a' }), s: [{ hs: 1.05 }, { mask: '#7a8290' }, { mask: '#7a8290', spikes: '#a8b0be' }, { mask: '#5a606e', spikes: '#d0d6e0', cloth: '#5e1420', trim: '#ff9a2a', horn: { t: 'horn', c: '#d8cdb8', l: 4.6, x: 0.6 }, feather: 1, c2: '#6a5258', belly: 0, r: [5.7, 5.2, 6.3], lw: [4.8, 3.3, 2.7, 2.9], eye: '#ff3a1a', eye2: '#ffd24a', glowEye: 1 }], sad: { m: '#5e1420', c: '#3a2a22' } },
        cav_esqueleto: { d: H({ c1: '#dcd8c4', c2: '#c4bfa8', c3: '#8a8672', bones: 1, glowEye: 1, eye: '#2fb4dc', eye2: '#d8fbff', mane: 'flame', tail: 'flame', fl: SOUL, belly: 0, r: [4.3, 3.7, 4.7], lw: [2.4, 1.5, 1.2, 1.6], nr: 1.8, hoof: '#4a4650' }), s: [{ hs: 1.08 }, {}, { cloth: '#26304e', trim: '#6ac8e8' }, { cloth: '#1c2440', trim: '#6af0ff', horn: { t: 'horn', c: '#efe8cc', l: 6.4, x: 0.4 }, legFire: 1, spikes: '#efe8cc', r: [4.8, 4, 5.4], lw: [2.8, 1.8, 1.5, 1.9] }], sad: { m: '#26304e', c: '#3a3440', g: '#6ac8e8' } },
        cav_fogo: { d: H({ c1: '#5a2a28', c2: '#7a3428', c3: '#c8321a', cracks: FIRE, glowEye: 1, eye: '#ffb52e', eye2: '#fff6c0', mane: 'flame', tail: 'flame', fl: FIRE, hoof: '#ff8a2a', belly: 0 }), s: [{ hs: 1.06 }, {}, { legFire: 1 }, { legFire: 1, c1: '#3a1a20', horn: { t: 'horn', c: '#ffb040', l: 6, x: 0.4 }, mask: '#4a3238', trim: '#ffc83a', aura: FIRE, r: [5.4, 4.9, 6], lw: [4.2, 2.8, 2.2, 2.4] }], sad: { m: '#2c1418', c: '#4a2a20', g: '#ff9a2a' } },
        unicornio: { d: H({ c1: '#f4eefa', c2: '#ffffff', c3: '#e87ac0', mane2: '#9a8af0', muz: '#f4c8dc', hoof: '#e8b84a', inner: '#ffb0d0', horn: { t: 'uni', c: '#f0c04a', l: 5.4, x: 0 } }), s: [{ hs: 1.08, horn: { t: 'uni', c: '#f0c04a', l: 3.4, x: 0 } }, {}, { cloth: '#8a5ad8', trim: '#ffe08a', horn: { t: 'uni', c: '#f0c04a', l: 7, x: 0 } }, { cloth: '#7a3ad0', trim: '#ffe08a', horn: { t: 'uni', c: '#ffd85a', l: 9.6, x: 0 }, feather: 1, c2: '#ffffff', mask: '#f0c04a', belly: 0, r: [5.1, 4.8, 5.7], lw: [4.1, 2.7, 2.2, 2.4], eye: '#d86aff' }], sad: { m: '#d86ab0', c: '#8a6a9a', g: '#ffe08a' } },
        lobo_gigante: { d: Object.assign({}, Q.lobinho, { hs: 1.42, len: 14.6, lg: 10.4, r: [4.7, 4.5, 5.5], lw: [4, 2.7, 2.1, 2.5], neck: [6.6, -6.2], neckR: [9, -3.6], nr: 2.3, st: 12, lift: 2.8, hy: -5.8, hyB: -6.4, seat: -2, k: null, tuck: 0.3, ruff: 1 }), s: [{ hs: 1.5 }, { ridge: ramp('#4a5268') }, { ridge: ramp('#4a5268'), mane: 'lion', maneR: LMANE, maneS: 0.86, ruff: 0 }, { c1: '#6c7690', backC: ramp('#3a4258'), eye: '#8ae8ff', ridge: ramp('#2c3448'), mane: 'lion', maneR: [ramp('#2c3448'), ramp('#f2f6ff'), ramp('#6c7a98')], maneS: 1.14, ruff: 0, r: [5.1, 4.7, 6.3], lw: [4.6, 3.1, 2.5, 3], tailTip: '#eef1f6' }], sad: { m: '#6a3a2a', c: '#5a3a24', g: '#d8c49a', fur: 1 } },
        pantera: { d: { head: 'panther', hs: 1.3, c1: '#40346a', c2: '#5e4c94', c3: '#2a2048', inner: '#8a6ad0', nose: '#a06ac8', eye: '#ffc02e', runes: '#8a68dc', len: 16, lg: 9.8, r: [4.5, 3.9, 4.8], lw: [4, 2.7, 2, 2.6], neck: [6.6, -4], neckR: [8.8, -1.6], nr: 2.5, st: 13, lift: 2.6, tail: 'cat', tw: 1.5, hy: -4.4, hyB: -4.6, seat: -2, belly: 0, tuck: 0.5 }, s: [{ hs: 1.4 }, {}, { runes: '#b48aff', spikes: '#8a6ad8' }, { c1: '#2e2454', runes: '#d8a8ff', spikes: '#c8a0ff', twin: 1, tailTip: '#d8a8ff', eye: '#ffd84a', aura: DARK, horn: { t: 'horn', c: '#b490f0', l: 4.4, x: -0.6 }, r: [5, 4.2, 5.7], lw: [4.6, 3.1, 2.4, 3.1] }], sad: { m: '#3a1a5a', c: '#4a2a4a', g: '#c8a0ff', fur: 1 } }
    };
    const MK = [0.84, 0.94, 1.05, 1.18];   // tamanho das montarias por fase
    const SPEC = { golem: [0.5, 1.06, 2.02], slime: [0.62, 1, 1.75], coruja: [0.6, 0.92, 1.4], fenix: [0.5, 0.88, 1.5], fada: [0.6, 0.83, 1] };
    // tamanho: cresce um pouco a cada nível e dá um salto em cada evolução (4, 7 e 10)
    const GROW = [0, 0, 0.125, 0.25, 0.55, 0.62, 0.7, 1, 1.12, 1.25];
    const form = (l) => l >= 10 ? 3 : l >= 7 ? 2 : l >= 4 ? 1 : 0, kOf = (id, l) => { if (DRK[id]) return PX.Drake.size(clamp(l, 1, 10)) * 1.3; const q = Q[id] ? Q[id].k : SPEC[id]; if (l >= 10) return q[2]; const g = GROW[clamp(l | 0, 1, 9)]; return g > 1 ? q[1] + (q[2] - q[1]) * (g - 1) : q[0] + (q[1] - q[0]) * g; };
    const DRK = { dragao_fogo: 'fogo', dragao_gelo: 'gelo' };   // dragõezinhos: o mesmo desenho do Dragão Jovem (pixeldrake.js), com cores próprias
    const DEF = {};
    function def(kind, id, lv) { const F = kind === 'mount' ? lv : form(lv), key = kind + id + F; if (DEF[key]) return DEF[key]; if (kind === 'mount') return (DEF[key] = Object.assign({}, MNT[id].d, MNT[id].s[lv])); const q = Q[id]; return (DEF[key] = Object.assign({}, q, [null, q.e1, q.e2, q.evo][F])); }

    /* ---------------- quadro ---------------- */
    function build(kind, id, view, mode, f, lv, ride) {
        const u = (f + 0.5) / N; let S;
        if (kind === 'mount') { const D = def(kind, id, lv), k = MK[lv]; S = new Stage(rnd(46 * k), rnd(50 * k), 6); const sad = ride ? MNT[id].sad : MNT[id].sad; if (view === 'side') quadSide(S, D, mode, u, k, lv, sad); else quadFB(S, D, mode, u, k, lv, sad, view === 'back'); return S; }
        const k = kOf(id, lv), F = form(lv);
        if (Q[id]) { S = new Stage(rnd(26 * k + 8), rnd(28 * k + 6), 6); const D = def(kind, id, lv), sad = ride ? { m: '#5a3a6a', g: '#e8dcc0', fur: 1 } : null; if (view === 'side') quadSide(S, D, mode, u, k, F, sad); else quadFB(S, D, mode, u, k, F, sad, view === 'back'); return S; }
        if (id === 'golem') { S = new Stage(rnd(20 * k + 6), rnd(34 * k + 6), 5); golem(S, view, mode, u, k, F, ride); return S; }
        if (id === 'slime') { S = new Stage(rnd(16 * k + 6), rnd(24 * k + 10), 4); slime(S, view, mode, u, k, F); return S; }
        if (id === 'coruja') { S = new Stage(rnd(20 * k + 6), rnd(34 * k + 12), 8); owl(S, view, mode, u, k, F); return S; }
        if (id === 'fenix') { S = new Stage(rnd(34 * k + 6), rnd(40 * k + 12), 12); phoenix(S, view, mode, u, k, F, ride); return S; }
        S = new Stage(rnd(30 * k + 6), rnd(38 * k + 12) + (ride ? 24 : 0), 6); fairy(S, view, mode, u, k, F, ride); return S;
    }
    function crop(B, S) {   // guarda só a área usada
        let x0 = B.w, y0 = B.h, x1 = -1, y1 = -1; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.p[y * B.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return null; const C = new PX.Buf(x1 - x0 + 1, y1 - y0 + 1); for (let y = 0; y < C.h; y++) for (let x = 0; x < C.w; x++) C.p[y * C.w + x] = B.p[(y + y0) * B.w + x + x0];
        return { cv: C.canvas(), x: x0 - S.OX, y: y0 - S.OY, w: C.w, h: C.h };
    }
    function frame(kind, id, view, mode, f, lv, ride) {
        if (DRK[id]) { const r = PX.Drake.frame(view, f, mode === 'sleep' ? 'idle' : mode, DLV(lv), DRK[id], !!ride); return r; }
        return PX.cached('pet|' + [kind, id, view, mode, f, lv, ride ? 1 : 0].join('|'), () => { const S = build(kind, id, view, mode, f, lv, ride); return { back: crop(S.back, S), front: S.front && crop(S.front, S), seat: S.seat }; });
    }
    const DLV = (l) => clamp(l, 1, 10);

    /* ---------------- desenho ---------------- */
    const FLY = { coruja: 3, fenix: 1, fada: 4, dragao_fogo: 1, dragao_gelo: 1 };
    const mod = (a, n) => ((a % n) + n) % n;
    function frameNo(id, o, mode) { if (FLY[id] && mode !== 'sleep') return mod(Math.floor((o.wp == null ? (o.t || 0) * 0.9 : o.wp) * N), N); if (mode === 'walk' || mode === 'run') return mod(Math.floor((o.ph || 0) / TAU * N), N); return mod(Math.floor((o.t || 0) * (mode === 'sleep' ? 0.25 : 0.42) * N), N); }
    const modeOf = (o) => (o.sleep ? 'sleep' : o.mv > 0.3 ? (o.run ? 'run' : 'walk') : 'idle');
    function blit(ctx, q, X, Y, fl, sc) { if (!q) return; const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(X, Y); if (fl < 0) ctx.scale(-1, 1); ctx.drawImage(q.cv, q.x * U * sc, q.y * U * sc, q.cv.width * U * sc, q.cv.height * U * sc); ctx.restore(); ctx.imageSmoothingEnabled = pre; }
    function shadow(ctx, X, Y, w, a) { ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.beginPath(); ctx.ellipse(X, Y + 1, w, max(2, w * 0.28), 0, 0, TAU); ctx.fill(); }
    // partículas da forma final (opacas, em pixel): brasa, gelo, sombra, luz
    const SPARK = { cav_fogo: ['#ffb52e', '#f0701c'], cav_esqueleto: ['#8ff0ff', '#2fb4dc'], unicornio: ['#ffb0e0', '#fff0a0'], pantera: ['#b48aff', '#6a3ac0'], lobo_gigante: ['#d8f4ff', '#8ac8ea'], cav_marrom: ['#ffe08a', '#d8a634'], cav_branco: ['#ffffff', '#a8d0ff'], cav_guerra: ['#ff8a3a', '#c8321a'], fenix: ['#ffd24a', '#f0701c'], fada: ['#ffd0e0', '#b4e47c'], golem: ['#8ff0ff', '#4ac8f0'], raposa: ['#ffb52e', '#f0701c'], coruja: ['#c8b0ff', '#ffe08a'], dragao_fogo: ['#ffb52e', '#f0701c'], dragao_gelo: ['#e8fbff', '#8ad8ff'], lobinho: ['#e8eefa', '#a8b8d0'] };
    function sparks(ctx, id, X, Y, w, h, t, n) { const c = SPARK[id]; if (!c) return; for (let i = 0; i < n; i++) { const q = mod((t || 0) * 0.45 + i / n, 1), a = i * 2.4; if (q > 0.82) continue; ctx.fillStyle = c[i & 1]; ctx.fillRect(rnd((X + sin(a + q * 3) * w * (0.55 + q * 0.4)) / U) * U, rnd((Y - h * 0.25 - q * h) / U) * U, U, U); } }
    const SHW = { golem: 11, slime: 8, coruja: 6, fenix: 9, fada: 5 };
    function pet(ctx, id, x, y, o) {
        o = o || {}; const lv = clamp(o.lvl | 0 || 1, 1, 10), mode = modeOf(o), v = o.view === 'front' || o.view === 'back' ? (mode === 'sleep' ? 'side' : o.view) : 'side', fl = v === 'side' && o.flip < 0 ? -1 : 1, r = frame('pet', id, v, mode, frameNo(id, o, mode), lv, 0), X = rnd(x), Y = rnd(y), sc = o.scale || 1, up = o.lift || 0;
        const k = kOf(id, lv), w = (SHW[id] || (v === 'side' ? 8.5 : 5)) * k * U * sc; if (!o.noShadow) shadow(ctx, X, Y, w, FLY[id] && mode !== 'sleep' ? 0.22 : 0.3);
        blit(ctx, r.back, X, Y - up, fl, sc); blit(ctx, r.front, X, Y - up, fl, sc); if (lv >= 7 && !o.still) sparks(ctx, id, X, Y - up, w, 24 * k, o.t, lv >= 10 ? 5 : 2); return 0;
    }
    function mount(ctx, kind, id, x, y, o, rider) {
        o = o || {}; const lv = kind === 'pet' ? 10 : clamp(o.stage | 0, 0, 3), mode = modeOf(o), v = o.view === 'front' || o.view === 'back' ? o.view : 'side', fl = v === 'side' && o.flip < 0 ? -1 : 1, r = frame(kind, id, v, mode, frameNo(id, o, mode), lv, 1), X = rnd(x), Y = rnd(y), sc = o.scale || 1, up = o.lift || 0;
        const k = kind === 'mount' ? MK[lv] : kOf(id, 10), w = (SHW[id] || (kind === 'mount' ? (v === 'side' ? 14 : 8) : v === 'side' ? 8.5 : 5.5)) * k * U * sc; shadow(ctx, X, Y, w, FLY[id] ? 0.24 : 0.3);
        blit(ctx, r.back, X, Y - up, fl, sc); const seat = { x: X + r.seat.x * fl * sc, y: Y - up + r.seat.y * sc }; if (rider) rider(seat); blit(ctx, r.front, X, Y - up, fl, sc);
        if (kind === 'pet' || lv >= 3) sparks(ctx, id, X, Y - up, w * 1.1, 30 * k, o.t, 7); return seat;
    }
    /* retrato (ícones e painel): o bicho inteiro, no maior tamanho inteiro que couber */
    function portrait(id, kind, S, lv) {
        lv = kind === 'mount' ? clamp(lv | 0, 0, 3) : clamp(lv | 0 || 6, 1, 10);
        return PX.cached('petp|' + [id, kind, S, lv].join('|'), () => {
            const r = frame(kind, id, kind === 'mount' ? 'side' : 'front', 'idle', FLY[id] ? 1 : 3, lv, 0), ps = [r.back, r.front].filter(Boolean), x0 = min(...ps.map((v) => v.x)), y0 = min(...ps.map((v) => v.y)), w = max(...ps.map((v) => v.x + v.cv.width)) - x0, h = max(...ps.map((v) => v.y + v.cv.height)) - y0, q = document.createElement('canvas'); q.width = w; q.height = h; ps.forEach((v) => q.getContext('2d').drawImage(v.cv, v.x - x0, v.y - y0));
            const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / max(w, h), z = k >= 1 ? Math.floor(k * 2) / 2 : k; g.imageSmoothingEnabled = z < 1; g.drawImage(q, rnd((S - w * z) / 2), rnd((S - h * z) / 2), w * z, h * z); return c;
        });
    }

    /* ================= JEITO DE MONTAR =================
       legs: desenho das pernas (pixelhook.js); lean: inclinação do tronco [andando, correndo], em pixels na altura da cabeça; arms: braços à frente (rédea, juba);
       hang: pendurado; stand: de pé; turn: sentado de lado (vira de frente para quem olha); up: sobe o quadril */
    const RIDE = {
        cav_marrom: { legs: 'astride', lean: [0, 3], arms: 1 }, cav_branco: { legs: 'astride', lean: [-1, 2], arms: 1 }, cav_guerra: { legs: 'long', lean: [0, 4], arms: 1 },
        cav_esqueleto: { legs: 'long', lean: [-1, 1], arms: 1 }, cav_fogo: { legs: 'jockey', lean: [2, 5], arms: 1, up: [1, 3] }, unicornio: { legs: 'aside', lean: [0, 0], turn: 1 },
        lobo_gigante: { legs: 'tuck', lean: [3, 6], arms: 1 }, pantera: { legs: 'tuck', lean: [4, 7], arms: 1, up: [-1, -2] }, dragao: { legs: 'astride', lean: [0, 0] },
        serpe: { legs: 'jockey', lean: [2, 6], arms: 1, up: [0, 1] }, celestial: { legs: 'astride', lean: [1, 4], arms: 1 }, espectral: { legs: 'long', lean: [1, 5], arms: 1 },
        lobinho: { legs: 'tuck', lean: [2, 5], arms: 1 }, golem: { legs: 'neck', lean: [0, 1] }, fada: { hang: 1 }, fenix: { legs: 'kneel', lean: [2, 5], arms: 1 },
        dragao_fogo: { legs: 'jockey', lean: [2, 4], arms: 1, up: [1, 2] }, dragao_gelo: { stand: 1, lean: [1, 3] }
    };
    // a passada acompanha o tamanho: bicho grande dá passos mais longos
    const stride = (kind, id, lv, run) => { const k = kind === 'mount' ? MK[clamp(lv | 0, 0, 3)] * 1.12 : id === 'golem' ? kOf(id, lv) * 0.95 : DRK[id] ? 0.8 : kOf(id, lv) * 0.72; return (run ? 0.056 : 0.082) / k; };
    PX.Pet = { pet, mount, portrait, frame, build, RIDE, stride, kOf, form, HANG, MK, ids: { pet: Object.keys(Q).concat(Object.keys(SPEC), Object.keys(DRK)), mount: Object.keys(MNT) } };
})(typeof window !== 'undefined' ? window : globalThis);
