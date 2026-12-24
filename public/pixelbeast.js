/* ============================================================
   MiniScape 2D - PIXEL ART: quadrúpedes e dragões (4ª versão)
   Corpo = massas anatômicas (peito, barriga, quadril, pescoço) presas a dois
   pontos que se movem: a BACIA e o PEITO. Pernas com 3 ossos, como nos bichos
   de verdade: atrás coxa / canela / jarrete, na frente braço / antebraço /
   munheca. O passo sai do quadril e da escápula, não só do joelho.
   ANDAR   sequência lateral (trás-perto, frente-perto, trás-longe, frente-longe),
           cada pata ~61% do ciclo no chão (medida em ovelhas: 60-61%).
   TROTE   pares em diagonal, patas no chão menos de 50% do ciclo.
   ATAQUE  10 poses: 1-3 recolhe, 4-5 dispara, 6-7 acerta, 8-10 volta.
   Cabeças desenhadas à mão. Perfil olhando para a DIREITA (o motor espelha).
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M, SP = PX.Mob.SP;
    const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, hyp = Math.hypot;
    const lerp = (a, b, k) => a + (b - a) * k, NW = PX.Mob.NW;

    /* ---------------- máscara (silhueta) ---------------- */
    // ox/oy = margem à esquerda/no alto: o desenho pode usar coordenadas negativas; warp(x, y) desloca as massas do corpo
    function Mask(w, h, ox, oy) { this.w = w; this.h = h; this.ox = ox || 0; this.oy = oy || 0; this.m = new Uint8Array(w * h); this.warp = null; }
    Mask.prototype.px = function (x, y) { x = rnd(x) + this.ox; y = rnd(y) + this.oy; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = 1; };
    Mask.prototype.has = function (x, y) { x += this.ox; y += this.oy; return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x] === 1; };
    Mask.prototype.each = function (fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.m[y * this.w + x]) fn(x - this.ox, y - this.oy); };
    Mask.prototype.ell = function (cx, cy, rx, ry) {
        if (this.warp) { const q = this.warp(cx, cy); cx = q[0]; cy = q[1]; }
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
        mk.each((x, y) => {
            let up = 0; while (up < 3 && mk.has(x, y - up - 1)) up++;
            let dn = 0; while (dn < 3 && mk.has(x, y + dn + 1)) dn++;
            let c = R[2];
            if (up < top) c = R[3];
            else if (dn === 0) c = R[0];
            else if (dn < bot) c = R[1];
            else if (!mk.has(x - 1, y) && o.backDark !== false) c = R[1];
            if (o.fn) c = o.fn(x, y, c, up, dn) || c;
            B.set(x, y, c);
        });
    }
    function paintLeg(B, mk, R) {
        mk.each((x, y) => {
            const l = mk.has(x - 1, y), r = mk.has(x + 1, y);
            B.set(x, y, !l && r ? R[1] : !r && l ? R[2] : !l && !r ? R[1] : R[2]);
            if (!mk.has(x, y - 1) && !l) B.set(x, y, R[2]);
        });
    }

    /* ---------------- pernas ---------------- */
    // ordem em que cada pata TOCA o chão (perto/longe x traseira/dianteira), em fração do ciclo
    const OFF = { walk: { nh: 0, nf: 0.25, fh: 0.5, ff: 0.75 }, run: { nh: 0, ff: 0, fh: 0.5, nf: 0.5 } };
    const DUTY = { walk: 0.61, run: 0.46 };
    // uma pata no ciclo -> { x, up, a }: a = inclinação do último osso (graus; + = jarrete/munheca atrás do dedo).
    // Apoio: o pé fica parado no chão e o corpo passa por cima. Balanço: dobra logo que sai do chão e estica antes de pisar.
    function step(ph, S, lift, duty, fold) {
        ph = ((ph % 1) + 1) % 1;
        if (ph < duty) { const k = ph / duty; return { x: S / 2 - S * k, up: 0, a: 22 - 54 * k }; }
        const u = (ph - duty) / (1 - duty), e = u * u * (3 - 2 * u);
        return { x: -S / 2 + S * e, up: lift * sin(PI * Math.pow(u, 0.8)), a: u < 0.35 ? lerp(-32, -32 - fold, u / 0.35) : lerp(-32 - fold, 22, (u - 0.35) / 0.65) };
    }
    // IK de 2 ossos -> [juntaX, juntaY, pontaX, pontaY]. bend +1 = junta para trás (cotovelo), -1 = para a frente (joelho)
    function ik(hx, hy, fx, fy, l1, l2, bend) {
        let dx = fx - hx, dy = fy - hy, d = hyp(dx, dy);
        const mx = l1 + l2 - 0.05; if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
        if (d < 0.01) return [hx, hy + l1, hx, hy];
        const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        const ux = dx / d, uy = dy / d;
        return [hx + ux * a + (-uy) * h * bend, hy + uy * a + ux * h * bend, hx + dx, hy + dy];
    }
    // perna de 3 ossos. L: { l:[osso1, osso2, osso3], w:[4 larguras], bend, hoof:[cor, larg, alt] | paw, top:[raio no quadril/escápula, raio no joelho/cotovelo] }
    function limb(B, c, jx, jy, f, L, R) {
        const hh = L.hoof ? L.hoof[2] : 1, tx = f.x, ty = c.gy + (f.dy || 0) - f.up - hh, an = f.a * PI / 180;
        const [kx, ky, ax, ay] = ik(jx, jy, tx - sin(an) * L.l[2], ty - cos(an) * L.l[2], L.l[0], L.l[1], L.bend);
        const mk = c.mask(), w = L.w;
        if (L.top) mk.cap(jx, jy, L.top[0], kx, ky, L.top[1]);
        mk.seg(jx, jy, w[0], kx, ky, w[1]); mk.seg(kx, ky, w[1], ax, ay, w[2]); mk.seg(ax, ay, w[2], tx, ty, w[3]);
        paintLeg(B, mk, R);
        if (L.hoof) { const [hc, hw] = L.hoof, x0 = rnd(tx - hw / 2 + 0.3), y0 = rnd(ty) + 1; B.rect(x0, y0, hw, hh, hc); if (hh > 1) B.rect(x0, y0, hw, 1, PX.mix(hc, '#ffffff', 0.18)); }
        else B.rect(rnd(tx - w[3] / 2), rnd(ty) + 1, w[3] + 1, 1, L.paw || R[1]);
    }

    /* ---------------- pose do corpo inteiro ---------------- */
    // Ataques por quadro-chave: P = bacia, C = peito, H = cabeça em relação ao peito, F = patas da frente [x, ergue, inclinação], j = boca (0 fechada, 1 aberta, 2 cabeça baixa), T = cauda erguida
    // Medidas em pixels do lobo; cada bicho multiplica pelo seu tamanho (K.k).
    const ATK = {
        // bote: agacha e recolhe, as patas de trás empurram, as da frente saem do chão, morde e sacode a cabeça
        bite: {
            3: { P: [-2, 2], C: [-3.5, 3], H: [-2, 1.5], F: [0, 0, 5], j: 0, T: 0.6 },
            4: { P: [1, 0], C: [2.5, -3], H: [1, -1], F: [3, 4, -80], j: 1, T: 1 },
            5: { P: [4, -1], C: [7.5, -2.5], H: [2, 0], F: [9, 3, 15], j: 1, T: 1 },
            6: { P: [5, 0.5], C: [8, 1], H: [1.5, 3], F: [9, 0, 15], j: 1, T: 1 },
            7: { P: [4.5, 0.5], C: [7, 1], H: [-0.5, 1.5], F: [9, 0, 10], j: 0, T: 0.8 },
            8: { P: [3, 0.5], C: [4.5, 0.5], H: [0, 1], F: [5, 2, -50], j: 0, T: 0.5 },
            9: { P: [1.5, 0], C: [2, 0], H: [0, 0.5], F: [2, 0, 5], j: 0, T: 0.3 }
        },
        // cabeçada: recua e ergue a frente, baixa a testa, bate com o peso do corpo e quica para trás
        butt: {
            3: { P: [-2.5, 1.5], C: [-3.5, -3], H: [-1, -1], F: [-2, 3.5, -75], j: 0, T: 0 },
            4: { P: [0.5, 0.5], C: [1.5, -1], H: [1, 2.5], F: [2, 1.5, -30], j: 2, T: 0 },
            5: { P: [4, 0], C: [6, 1], H: [2, 3.5], F: [6, 0, 20], j: 2, T: 0 },
            6: { P: [5, 0], C: [7, 1.5], H: [1.5, 4], F: [6, 0, 15], j: 2, T: 0 },
            7: { P: [4, 0], C: [5, 0.5], H: [0.5, 3], F: [6, 0, 20], j: 2, T: 0 },
            8: { P: [2.5, 0], C: [3, -0.5], H: [0, 1], F: [3, 1.5, -45], j: 0, T: 0 },
            9: { P: [1, 0], C: [1, 0], H: [0, 0], F: [1, 0, 5], j: 0, T: 0 }
        },
        // chifrada / presas: baixa a cabeça, avança e joga a cabeça para CIMA na hora do golpe
        gore: {
            3: { P: [-1.5, 0], C: [-3, 1.5], H: [-1, 4.5], F: [0, 0, 5], j: 0, T: 0.3 },
            4: { P: [1, 0], C: [2, 1.5], H: [1, 4.5], F: [3, 2, -55], j: 0, T: 0.6 },
            5: { P: [4, 0], C: [6, 1], H: [2, 3], F: [7, 0, 20], j: 1, T: 1 },
            6: { P: [4.5, 0.5], C: [6.5, -1], H: [2, -2.5], F: [7, 0, 10], j: 1, T: 1 },
            7: { P: [4, 0.5], C: [5.5, -1.2], H: [1, -3], F: [7, 0, 10], j: 1, T: 0.8 },
            8: { P: [2.5, 0], C: [3, 0], H: [0, -0.5], F: [3.5, 1.5, -45], j: 0, T: 0.4 },
            9: { P: [1, 0], C: [1, 0], H: [0, 0], F: [1, 0, 5], j: 0, T: 0.2 }
        },
        // sopro: o pescoço em S recolhe, o peito enche e a cabeça é lançada para a frente cuspindo fogo
        breath: {
            3: { P: [-1.5, 1], C: [-2.5, -1], H: [-6, -2], F: [0, 0, 5], j: 0, T: 0 },
            4: { P: [0, 0.5], C: [1, 0], H: [1, 1], F: [0, 0, 5], j: 1, T: 0 },
            5: { P: [1, 0], C: [3, 0.5], H: [5, 4], F: [2, 0, 15], j: 1, T: 0 },
            6: { P: [1.5, 0], C: [3.5, 1], H: [6, 5], F: [2, 0, 15], j: 1, T: 0 },
            7: { P: [1.5, 0], C: [3.5, 1], H: [6, 4], F: [2, 0, 15], j: 1, T: 0 },
            8: { P: [1, 0], C: [2.5, 0.5], H: [4, 3], F: [2, 0, 10], j: 1, T: 0 },
            9: { P: [0.5, 0], C: [1, 0], H: [1.5, 1], F: [1, 0, 5], j: 0, T: 0 }
        }
    };
    const REST = { P: [0, 0], C: [0, 0], H: [0, 0], F: [0, 0, 5], j: 0, T: 0 };
    function atkKey(kind, act) {
        if (act >= 3) return ATK[kind][act] || REST;
        const k = act / 3, to = ATK[kind][3], o = {}; for (const n of ['P', 'C', 'H', 'F']) o[n] = to[n].map((v, i) => lerp(REST[n][i], v, k)); o.j = 0; o.T = to.T * k; return o;   // poses 1 e 2: a caminho do recolhimento
    }
    // K: { S, Sr (passada andando / trotando), lift, bob, k (tamanho), atk }  ->  { P, C, H, j, T, sway, f: { nh, nf, fh, ff } }
    /* comendo e bebendo (wildlife.js), st.gz: 8, 1, 9 = abaixando (1/4, 1/2, 3/4) · 2-3 = focinho no chão, mastigando · 4-5 = mordendo um arbusto.
       O bicho dobra as patas e baixa o corpo; a cabeça desce inteira, com o mesmo desenho de quando está em pé (nunca inclinar nem esticar o rosto).
       K.gz = { p: [x, y] nuca, m: [x, y] ponta de baixo do focinho, dx: quanto a cabeça avança, cr: [peito, bacia] quanto abaixa, r: [raio do pescoço no ombro, na nuca], f: quanto a cabeça desce de frente, b: [x, y] da mordida no arbusto, flat: sem a sombra em volta da cabeça (porco, que não tem pescoço) } */
    const LOW = { 8: 0.25, 1: 0.5, 9: 0.75, 2: 1, 3: 1 };
    function grazePose(gz, K) {
        const G = K.gz, k = K.k || 1, u = LOW[gz] || 0, chew = gz === 3 ? 1 : 0, b = G.b || [1, 2], cr = u ? [G.cr[0] * u, G.cr[1] * u] : [1, 0.5];
        const down = K.ch - 2 - G.m[1] + (K.rise || 0) - G.cr[0], H = u ? [G.dx * u - chew * 0.6, down * u - chew] : gz === 4 ? b : [b[0] + 2, b[1] + 1];
        return { P: [-0.5 * u, cr[1]], C: [0.5 * u, cr[0]], H, j: 0, T: 0, sway: gz === 3 || gz === 5 ? 0.7 : -0.3, act: 0, gz, u, low: u > 0.6,
            f: { nh: { x: 0.5 * u, up: 0, a: 8 + 14 * u }, nf: { x: 2.5 * k * u, up: 0, a: 8 + 14 * u }, fh: { x: 1.5 * k + u, up: 0, a: 8 + 14 * u }, ff: { x: -2.5 * k * u - 1, up: 0, a: 2 - 34 * u } } };
    }
    function pose(st, K) {
        if (st.gz && K.gz) return grazePose(st.gz, K);
        const act = st.act | 0, k = K.k || 1;
        if (act > 0 && act < 10) {
            const q = atkKey(K.atk || 'bite', act), m = v => [v[0] * k, v[1] * k], push = act >= 4 && act <= 8;
            const hind = d => ({ x: d, up: 0, a: push ? -30 : 8 }), fore = d => ({ x: q.F[0] * k + d, up: q.F[1] * k, a: q.F[2] });
            return { P: m(q.P), C: m(q.C), H: m(q.H), j: q.j, T: q.T, sway: 0, act, f: { nh: hind(0), fh: hind(1.5 * k), nf: fore(0), ff: fore(1.2 * k) } };
        }
        if (!(st.w >= 0)) return { P: [0, 0], C: [0, 0], H: [0, 0], j: 0, T: 0, sway: 0, act: 0, f: { nh: { x: 0, up: 0, a: 8 }, nf: { x: 0, up: 0, a: 4 }, fh: { x: 1.5 * k, up: 0, a: 8 }, ff: { x: -1.5 * k, up: 0, a: 4 } } };
        const g = st.run ? 'run' : 'walk', t = st.w / NW, S = st.run ? K.Sr : K.S, A = (K.bob == null ? 0.7 : K.bob) * (st.run ? 1.3 : 1), f = {};
        for (const n in OFF[g]) f[n] = step(t - OFF[g][n], S, K.lift * (st.run ? 1.25 : 1), DUTY[g], n[1] === 'f' ? 55 : 30);
        const w = (at) => -A * cos(4 * PI * (t - at));   // sobe quando a pata de apoio está bem embaixo do corpo
        // andando, a frente e a traseira sobem alternadas (o dorso ondula) e a cabeça acompanha o peito com atraso; no trote o corpo quica inteiro
        return st.run ? { P: [0, w(0.48)], C: [0, w(0.48)], H: [0, w(0.55) * 0.4], j: 0, T: 0.5, sway: sin(2 * PI * t), act: 0, f }
            : { P: [0, w(0.31)], C: [0, w(0.06)], H: [0.4 * w(0.18), w(0.12) * 0.7], j: 0, T: 0, sway: sin(2 * PI * t), act: 0, f };
    }

    /* ---------------- moldura genérica de bicho ---------------- */
    // K: { cw, ch, pad:[esq, alto, dir, baixo], w, side(B, ctx), front(B, ctx), back(B, ctx), extra }. O desenho usa as coordenadas de cw x ch; a margem é espaço para o bote.
    function beast(K) {
        const pd = K.pad || [0, 0, 0, 0], W = K.cw + pd[0] + pd[2], H = K.ch + pd[1] + pd[3];
        // px por ciclo de cada marcha: o motor escolhe o quadro pela DISTÂNCIA andada, então a pata não patina
        const cyc = { walk: K.S / DUTY.walk, run: (K.Sr || K.S) / DUTY.run };
        return {
            cw: W, ch: H, fx: pd[0] + (K.cw >> 1), fy: pd[1] + K.ch - 1, w: K.w, shw: K.cw, dead: K.ch - 1, cyc, sideOnly: K.sideOnly, fly: K.fly, alpha: K.alpha, fire: K.fire,
            draw(B0, P0, st) {
                const B = B0; if (K.pad) B.set = (x, y, c) => PX.Buf.prototype.set.call(B, Math.floor(x) + pd[0], Math.floor(y) + pd[1], c);
                const R1 = PX.ramp(st.c1), R2 = PX.ramp(st.c2);
                const P = PX.pal({ c1: st.c1, c2: st.c2, extra: typeof K.extra === 'function' ? K.extra(st) : (K.extra || {}) });
                const ctx = { st, P, R1, R2, F1: PX.ramp(R1[1]), F2: PX.ramp(R2[1]), gy: K.ch - 2, W: K.cw, H: K.ch, q: pose(st, K), mask: () => new Mask(W, H, pd[0], pd[1]) };
                K[st.view === 'side' || K.sideOnly ? 'side' : st.view](B, ctx);
                if (K.pad) delete B.set;
            }
        };
    }

    /* ---------------- quadrúpede genérico ----------------
       K.rise = quanto o tronco sobe em relação às coordenadas do desenho (pernas mais compridas)
       K.side: { body(m), col(x, y, c, up, dn, lu, b, ctx), F:[x, y] ponta do ombro, Hd:[x, y] quadril, LF, LH, stand:[dx frente, dx trás], under (pernas saem de baixo da lã),
                 hx (x da cabeça), head(B, c, dx, dy), tail(B, c, dx, dy), deco(B, c, dx, dy) }   dx/dy = deslocamento do ponto do corpo
       K.front / K.back: { body(m, cx, b), col, F:[dx, y], Hd:[dx, y], LF, LH, head(B, c, cx, b), tail(B, c, cx, b) } */
    function animal(K) {
        const D = K.side, FR = K.front, BK = K.back, rise = K.rise || 0;
        K.side = function (B, c) {
            const { q, R1 } = c, LR = D.legR ? D.legR(c) : R1, LRf = PX.ramp(LR[1]), so = D.stand || [-0.5, -1.5];
            const Px = q.P[0], Py = q.P[1] - rise, Cx = q.C[0], Cy = q.C[1] - rise, x0 = D.Hd[0], x1 = D.F[0], x2 = D.hx;
            const at = x => { if (x <= x0) return [Px, Py]; if (x <= x1) { const u = (x - x0) / (x1 - x0); return [lerp(Px, Cx, u), lerp(Py, Cy, u)]; } const u = Math.min(1, (x - x1) / Math.max(1, x2 - x1)); return [Cx + q.H[0] * u, Cy + q.H[1] * u]; };
            const F = (n, front) => { const f = q.f[n]; return { x: (front ? x1 + so[0] : x0 + so[1]) + f.x, up: f.up, a: f.a }; };
            // a escápula e a bacia giram junto com a pata: a perna inteira balança, não só do joelho para baixo
            const hind = (n, R, dx) => limb(B, c, x0 + dx + Px + (q.act ? 0 : q.f[n].x * 0.07), D.Hd[1] + Py, F(n, false), D.LH, R);
            const fore = (n, R, dx) => limb(B, c, x1 + dx + Cx + (q.act ? 0 : q.f[n].x * 0.17), D.F[1] + Cy, F(n, true), D.LF, R);
            hind('fh', LRf, 1); fore('ff', LRf, 1);
            const near = () => { hind('nh', LR, 0); fore('nf', LR, 0); };
            const ta = at(x0), mid = at((x0 + x1) / 2);
            if (D.tail) D.tail(B, c, rnd(ta[0]), rnd(ta[1]));
            if (D.under) near();
            const m = c.mask(); m.warp = (x, y) => { const d = at(x); return [x + d[0], y + d[1]]; }; D.body(m, 0, 0);
            m.warp = null; if (D.neck) { const h = at(x2), s = at(x1), n = D.neck; m.cap(n[0] + s[0], n[1] + s[1], n[2], n[3] + h[0], n[4] + h[1], n[5]); }
            const G = q.gz && K.gz, hd = G && at(x2); if (G && q.u) { m.warp = null; m.cap(x1 + 1 + Cx, D.F[1] - 3 + Cy, G.r[0], G.p[0] + hd[0], G.p[1] + hd[1], G.r[1]); }   // pescoço até a cabeça baixa
            paint(B, m, D.R ? D.R(c) : R1, { top: D.top, fn: D.col ? (x, y, col, up, dn) => D.col(x, y, col, up, dn, rnd(Cx), rnd(mid[1]), c, rnd(Cy)) : null });
            if (D.deco) D.deco(B, c, rnd(mid[0]), rnd(mid[1]), x => at(x));
            if (!D.under) near();
            const h = at(x2), hx = rnd(h[0]), hy = rnd(h[1]);
            if (q.u && !G.flat) {   // cabeça baixa na frente do corpo: uma linha de sombra em volta separa o rosto do pescoço
                const own = Object.prototype.hasOwnProperty.call(B, 'set'), set = B.set, hm = c.mask(), sh = R1[0];
                B.set = (x, y, col) => { if (col) hm.px(Math.floor(x), Math.floor(y)); }; D.head(B, c, hx, hy); if (own) B.set = set; else delete B.set;
                hm.each((x, y) => { for (const d of [[-1, 0], [0, -1]]) { const X = x + d[0], Y = y + d[1]; if (!hm.has(X, Y) && m.has(X, Y)) B.set(X, Y, sh); } });
            }
            D.head(B, c, hx, hy);
        };
        // frente / costas: a passada vira profundidade (pé que vai à frente desce na tela quando o bicho olha para nós) e o corpo pende para o lado de apoio
        const fb = (V, back) => function (B, c) {
            const { q, R1 } = c, sg = back ? -1 : 1, dep = 0.42, sw = rnd(q.sway * (K.sw == null ? 0.8 : K.sw)), cx = (c.W >> 1);
            const cb = rnd(q.C[1] + q.C[0] * dep * sg) - rise, pb = rnd(q.P[1] + q.P[0] * dep * sg) - rise; let hb = rnd(q.C[1] + q.H[1] * 0.6 + (q.C[0] + q.H[0]) * dep * sg) - rise;
            if (q.gz) hb = cb + rnd(K.gz.f * (q.u || 0.2) - (q.gz === 3 ? 1 : 0));
            if (back) hb = Math.max(hb, cb) + 1;   // de costas a cabeça fica atrás do corpo, nunca solta dele
            const LR = V.legR ? V.legR(c) : R1, LRf = PX.ramp(LR[1]);
            const lg = (n, side, front, far) => {
                const f = q.f[n], J = front ? V.F : V.Hd, L = front ? V.LF : V.LH, dx = J[0], b = front ? cb : pb, d = f.x * dep * sg;
                // de frente a junta não aparece de lado: a perna fica reta sob o corpo e só abre um pouco o joelho quando a pata sai do chão
                const jx = cx + side * dx + sw, jy = J[1] + b, hf = L.hoof, tx = cx + side * (dx - 0.5), ty = c.gy + rnd(d) - (far ? 1 : 0) - rnd(f.up) - (hf ? hf[2] : 1), w = L.w, R = far ? LRf : LR;
                const m = c.mask(), my = (jy + ty) / 2, mx = (jx + tx) / 2 + side * Math.min(1, f.up * 0.35);
                m.seg(jx, jy, w[0], mx, my, w[1]); m.seg(mx, my, w[1], tx, ty, w[3]); paintLeg(B, m, R);
                if (hf) B.rect(rnd(tx - hf[1] / 2 + 0.3), ty + 1, hf[1], hf[2], hf[0]); else B.rect(rnd(tx - w[3] / 2), ty + 1, w[3] + 1, 1, L.paw || R[1]);
            };
            const A = back ? [['nf', -1, true], ['ff', 1, true]] : [['nh', 1, false], ['fh', -1, false]], N = back ? [['nh', -1, false], ['fh', 1, false]] : [['nf', 1, true], ['ff', -1, true]];
            if (back && V.head) V.head(B, c, cx + sw, hb);
            A.forEach(a => lg(a[0], a[1], a[2], true));
            const near = () => N.forEach(a => lg(a[0], a[1], a[2], false)); if (V.under) near();
            const b = back ? pb : cb, m = c.mask(); V.body(m, cx + sw, b, q.low); if (rnd(cb - pb)) V.body(m, cx + sw, back ? cb : pb, q.low);   // low: cabeça no chão, sem o pescoço erguido
            paint(B, m, V.R ? V.R(c) : R1, { top: V.top, fn: V.col ? (x, y, col, up, dn) => V.col(x, y, col, up, dn, cx + sw, b, c) : null });
            if (!V.under) near();
            if (V.tail) V.tail(B, c, cx + sw, pb);
            if (!back) V.head(B, c, cx + sw, hb);
        };
        K.front = fb(FR, false); K.back = fb(BK, true);
        return beast(K);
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
    SP.wolf = animal({
        cw: 44, ch: 27, pad: [10, 12, 18, 8], rise: 2, w: 46, S: 9.5, Sr: 12, lift: 3, k: 1, atk: 'bite',
        extra: { Y: '#ffcf3a', R: '#ff5a3a', z: '#1a1418', w: '#f4f0e6', r: '#8a2a34' },
        side: {
            F: [29.5, 13.5], Hd: [14.5, 12], hx: 36, neck: [29, 10, 4.2, 33.5, 7, 3.2],
            LF: { l: [4.3, 5.8, 2.6], w: [3, 2, 2, 2], bend: 1, top: [2.8, 1.6] },
            LH: { l: [5.6, 6, 4.2], w: [3, 3, 2, 2], bend: -1, top: [3.6, 1.8] },
            body(m) { m.ell(14.5, 12, 5, 4.3); m.ell(21, 11.8, 6, 3.4); m.ell(24, 12.2, 5, 4); m.ell(28, 12.3, 5, 5); },
            col(x, y, col, up, dn, lu, b, c) { return dn <= 2 && x > 28 + lu && y > 9 + b ? c.R2[dn === 0 ? 1 : 2] : dn <= 1 && x > 17 && x < 27 + lu ? c.R1[dn] : null; },
            deco(B, c, lu, b, at) { for (let i = 0; i < 5; i++) { const x = 16 + i * 3, d = at(x); B.set(x + rnd(d[0]), 9 + rnd(d[1]) + (i & 1), c.R1[1]); } const n = at(32); B.set(30 + rnd(n[0]), 9 + rnd(n[1]), c.R1[1]); B.set(32 + rnd(n[0]), 10 + rnd(n[1]), c.R1[1]); },
            // cauda espessa: caída e solta andando, na linha do dorso no trote, erguida no bote
            tail(B, c, dx, dy) {
                const T = c.q.T, s = c.q.sway, x = 10.5 + dx, y = 10 + dy;
                const m = c.mask().chain([[x, y, 1.6], [x - lerp(3, 4, T), y + lerp(2.5, 0, T), 2.1], [x - lerp(4.8, 8, T) + s * 0.5, y + lerp(6, -0.5, T), 2.2], [x - lerp(5, 11, T) + s, y + lerp(9, -1.5, T), 1.2]]);
                paint(B, m, c.R1, { fn: (px, py) => hyp(px - (x - lerp(5, 11, T) + s), py - (y + lerp(9, -1.5, T))) < 1.8 ? c.R2[2] : null });
            },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? WOLF_HA : WOLF_H, 30 + dx, dy, c.P); }
        },
        front: {
            F: [2.8, 14], Hd: [4.6, 13],
            LF: { l: [4, 4.5, 2.5], w: [3, 2, 2, 2] }, LH: { l: [4, 5, 2.5], w: [3, 2, 2, 2] },
            body(m, cx, b) { m.ell(cx, 12 + b, 6, 5); m.ell(cx, 15 + b, 4.5, 2.8); },
            col(x, y, col, up, dn, cx, b, c) { return abs(x + 0.5 - cx) < 3 && up > 1 ? c.R2[dn < 1 ? 1 : 2] : null; },
            head(B, c, cx, b) { B.map(c.q.j === 1 ? WOLF_HFA : WOLF_HF, cx - 5, b, c.P); }
        },
        back: {
            F: [2.8, 14], Hd: [3.4, 14],
            LF: { l: [4, 4.5, 2.5], w: [2, 2, 2, 2] }, LH: { l: [4, 4.5, 2.5], w: [3, 2, 2, 2] },
            body(m, cx, b) { m.ell(cx, 12 + b, 6.5, 5); m.ell(cx - 3, 14.5 + b, 3, 3); m.ell(cx + 3, 14.5 + b, 3, 3); },
            tail(B, c, cx, b) { const tw = c.q.sway * 1.6, T = c.q.T; paint(B, c.mask().chain([[cx, 10 + b, 1.8], [cx + tw * 0.6, lerp(14, 9, T) + b, 2.3], [cx + tw, lerp(18.5, 6, T) + b, 1.4]]), c.R1, { fn: (x, y, col, up, dn) => (T > 0.5 ? up === 0 : dn === 0) ? c.R2[2] : null }); },
            head(B, c, cx, b) { B.map(WOLF_HB, cx - 5, 1 + b, c.P); }
        }
    });

    // ruído estável para manchas (vaca, cervo)
    const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

    /* =====================================================================
       PORCO — baixinho, barril redondo, patas curtas, focinho em disco,
       cabeça grande emendada no corpo (sem pescoço), orelha caída, rabo enrolado
       ===================================================================== */
    // c = pele, C = luz, a = sombra; 1 = disco do focinho, 3 = luz do disco, 2 = narina, e = olho
    const PIG_H = M(`
|...aaa.........|
|..acccaCC......|
|.CaccccacCC....|
|CccacccacccC...|
|ccccaccaeccca..|
|cccccaaccccca31|
|cccccccccccca11|
|ccccccccccccca2|
|cccccccccccca11|
|.cccccccccaaa11|
|..accccccaaa...|
|...aaaaaa......|`);
    const PIG_HA = M(`
|...aaa.........|
|..acccaCC......|
|.CaccccacCC....|
|CccacccacccC...|
|ccccaccarccca..|
|cccccaaccccca31|
|cccccccccccca11|
|ccccccccccccca2|
|cccccccccrrra11|
|.cccccccrwrw...|
|..accccccaaa...|
|...aaaaaa......|`);
    const PIG_HF = M(`
|.aaa......aaa.|
|acccaCCCCaccca|
|aaccccccccccca|
|.aaccccccccca.|
|.cceccccccecc.|
|.ccca3311acca.|
|.ccca1111acca.|
|.ccca2112acca.|
|..cca1111aca..|
|...aaaaaaaa...|`);
    const PIG_HB = M(`
|.aaa......aaa.|
|acccaCCCCaccca|
|aaccccccccccca|
|.acccccccccaa.|
|..ccccccccca..|
|...aaaaaaaa...|`);
    const pigX = { '2': '#7a2a40', '3': '#ffd0d0', w: '#f4ecd8', r: '#8a2a34', e: '#1a1424' };
    SP.pig = animal({
        cw: 36, ch: 22, w: 42, pad: [4, 4, 12, 4], rise: 1, S: 5, Sr: 7.5, lift: 2, bob: 0.5, k: 0.75, atk: 'gore', gz: { p: [23, 9], m: [33, 15], dx: 0, flat: 1, cr: [3, 2], r: [6, 5], f: 3, b: [1, 0] }, extra: c => Object.assign({}, pigX, { '1': PX.mix(c.c1, '#d8486c', 0.38) }),
        side: {
            F: [23, 13], Hd: [10, 13], hx: 29,
            LF: { l: [2.6, 3, 1.8], w: [3, 3, 2, 2], bend: 1, top: [2.4, 1.6], hoof: ['#7a4048', 3, 1] },
            LH: { l: [2.8, 2.8, 2.1], w: [3, 3, 2, 2], bend: -1, top: [3, 1.8], hoof: ['#7a4048', 3, 1] },
            body(m, lu, b) { m.ell(15 + lu * 0.5, 11 + b, 11.5, 7); m.ell(9.5, 11.5 + b, 6.5, 6.4); m.ell(22 + lu, 11 + b, 6.2, 6.6); },
            col(x, y, col, up, dn, lu, b, c) { if (dn <= 1 && x > 12 && x < 24) return c.R2[2]; },
            tail(B, c, dx, b) { const P = c.P; B.set(3 + dx, 9 + b, P.a); B.set(2 + dx, 8 + b, P.c); B.set(1 + dx, 7 + b, P.c); B.set(0 + dx, 8 + b, P.c); B.set(1 + dx, 9 + b, P.c); },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? PIG_HA : PIG_H, 20 + dx, 4 + dy, c.P); }
        },
        front: {
            F: [3, 15], Hd: [6, 14],
            LF: { w: [3, 3, 3, 3], hoof: ['#7a4048', 3, 1] },
            LH: { w: [3, 3, 3, 3], hoof: ['#7a4048', 3, 1] },
            body(m, cx, b) { m.ell(cx, 11.5 + b, 9, 6.8); },
            col(x, y, col, up, dn, cx, b, c) { if (dn <= 1 && abs(x - cx) < 4) return c.R2[2]; },
            head(B, c, cx, b) { B.map(PIG_HF, cx - 7, 4 + b, c.P); }
        },
        back: {
            F: [6, 14], Hd: [3, 15],
            LF: { w: [3, 3, 3, 3], hoof: ['#7a4048', 3, 1] },
            LH: { w: [3, 3, 3, 3], hoof: ['#7a4048', 3, 1] },
            body(m, cx, b) { m.ell(cx, 11.5 + b, 9, 6.8); },
            tail(B, c, cx, b) { const P = c.P; B.set(cx, 9 + b, P.a); B.set(cx + 1, 8 + b, P.c); B.set(cx, 7 + b, P.c); B.set(cx - 1, 8 + b, P.c); },
            head(B, c, cx, b) { B.map(PIG_HB, cx - 7, 2 + b, c.P); }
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
        cw: 46, ch: 31, w: 50, pad: [4, 6, 14, 6], rise: 2, S: 8.5, Sr: 13, lift: 2.5, bob: 0.6, k: 1, atk: 'gore', gz: { p: [35, 9], m: [42, 13], dx: 0, cr: [8, 5.5], r: [5, 3.6], f: 8, b: [1, 2] }, extra: cowX,
        side: {
            F: [31, 16], Hd: [13, 15], hx: 38,
            LF: { l: [4.5, 5.5, 3.8], w: [4, 3, 3, 3], bend: 1, top: [3.4, 2], hoof: ['#2a2024', 3, 2] },
            LH: { l: [5, 5.5, 4.6], w: [4, 3, 3, 3], bend: -1, top: [4.4, 2.2], hoof: ['#2a2024', 3, 2] },
            legR: c => c.R1,
            body(m, lu, b) { m.ell(14, 12.5 + b, 7, 6.5); m.ell(13, 16 + b, 5, 4.5); m.ell(22 + lu * 0.4, 13.5 + b, 9, 6.5); m.ell(30 + lu, 13 + b, 5.5, 6.5); m.cap(32 + lu, 11 + b, 4, 35 + lu, 9 + b, 3.6); },
            col(x, y, col, up, dn, lu, b, c) { if (up > 0 && dn > 1 && inE(x - (x > 27 ? lu : 0), y - b, COW_SS)) return c.R2[up < 2 ? 3 : 2]; },
            tail(B, c, dx, b) { const P = c.P; B.line(8 + dx, 9 + b, 7 + dx, 18 + b, P.a); B.line(7 + dx, 9 + b, 6 + dx, 18 + b, P.c); B.rect(5 + dx, 18 + b, 3, 3, c.R2[2]); B.set(6 + dx, 21 + b, c.R2[1]); },
            deco(B, c, lu, b) { const u = '#f0a8b0', d = '#c87882'; B.rect(17 + lu, 19 + b, 4, 2, u); B.set(17 + lu, 21 + b, d); B.set(20 + lu, 21 + b, d); B.rect(17 + lu, 19 + b, 4, 1, d); },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? COW_HA : COW_H, 33 + dx, 3 + dy, c.P); }
        },
        front: {
            F: [3.5, 19], Hd: [6, 18],
            LF: { w: [4, 3, 3, 3], hoof: ['#2a2024', 3, 2] },
            LH: { w: [3, 3, 3, 3], hoof: ['#2a2024', 3, 2] },
            body(m, cx, b) { m.ell(cx, 14 + b, 8, 6.5); },
            col(x, y, col, up, dn, cx, b, c) { if (up > 0 && dn > 1 && inE(x - cx, y - b, COW_SF)) return c.R2[2]; },
            head(B, c, cx, b) { B.map(COW_HF, cx - 6, 2 + b, c.P); }
        },
        back: {
            F: [6, 18], Hd: [4, 19],
            LF: { w: [3, 3, 3, 3], hoof: ['#2a2024', 3, 2] },
            LH: { w: [4, 3, 3, 3], hoof: ['#2a2024', 3, 2] },
            body(m, cx, b) { m.ell(cx, 14 + b, 8.5, 6.5); m.ell(cx - 4, 17 + b, 3.5, 3.5); m.ell(cx + 4, 17 + b, 3.5, 3.5); },
            col(x, y, col, up, dn, cx, b, c) { if (up > 0 && dn > 1 && inE(x - cx, y - b, COW_SB)) return c.R2[2]; },
            tail(B, c, cx, b) { const P = c.P, w = rnd(c.q.sway); B.line(cx, 9 + b, cx + w, 18 + b, P.a); B.rect(cx - 1 + w, 18 + b, 3, 3, c.R2[2]); B.rect(cx - 1, 20 + b, 3, 1, '#f0a8b0'); },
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
        cw: 40, ch: 26, w: 44, pad: [5, 7, 14, 4], rise: 2, S: 7, Sr: 11, lift: 2.5, bob: 0.6, k: 0.95, atk: 'gore', gz: { p: [31, 11], m: [39, 15], dx: 0, cr: [5, 3.6], r: [5, 3.6], f: 3, b: [1, 0] }, extra: boarX,
        side: {
            F: [27, 14], Hd: [12, 14], hx: 34,
            LF: { l: [3.8, 4.6, 3.2], w: [3, 2, 2, 2], bend: 1, top: [3, 1.8], hoof: ['#1e1612', 2, 1] },
            LH: { l: [4, 4.2, 3.8], w: [3, 2, 2, 2], bend: -1, top: [3.4, 1.9], hoof: ['#1e1612', 2, 1] },
            body(m, lu, b) { m.ell(12, 13 + b, 5, 4.5); m.ell(19, 12.5 + b, 8, 5); m.ell(26 + lu, 11 + b, 6, 6.5); m.ell(28 + lu, 15 + b, 3.5, 3); },
            col(x, y, col, up, dn, lu, b, c) { if (up === 0) return c.R1[0]; if (up === 1 && (x & 1)) return c.R1[1]; },
            deco(B, c, lu, b, at) { for (let x = 14; x <= 30; x += 2) { const d = at(x); B.set(rnd(x + d[0]), rnd(5 + (x > 22 ? -1 : 0) + abs(x - 26) * 0.22 + d[1]), c.R1[0]); } },
            tail(B, c, dx, b) { B.line(7 + dx, 11 + b, 5 + dx, 14 + b, c.R1[0]); B.set(5 + dx, 15 + b, c.R1[1]); },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? BOAR_HA : BOAR_H, 29 + dx, 6 + dy, c.P); }
        },
        front: {
            F: [3, 18], Hd: [5, 17],
            LF: { w: [3, 2, 2, 2], hoof: ['#1e1612', 2, 1] },
            LH: { w: [2, 2, 2, 2], hoof: ['#1e1612', 2, 1] },
            body(m, cx, b) { m.ell(cx, 12 + b, 7.5, 7); },
            col(x, y, col, up, dn, cx, b, c) { if (up === 0) return c.R1[0]; },
            head(B, c, cx, b) { B.map(BOAR_HF, cx - 6, 7 + b, c.P); }
        },
        back: {
            F: [5, 17], Hd: [3, 18],
            LF: { w: [2, 2, 2, 2], hoof: ['#1e1612', 2, 1] },
            LH: { w: [3, 2, 2, 2], hoof: ['#1e1612', 2, 1] },
            body(m, cx, b) { m.ell(cx, 12 + b, 7.5, 7); },
            col(x, y, col, up, dn, cx, b, c) { if (up === 0 || (abs(x - cx) < 1 && up < 6)) return c.R1[0]; },
            tail(B, c, cx, b) { B.line(cx, 12 + b, cx + rnd(c.q.sway), 16 + b, c.R1[0]); },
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
|...www.....|
|..wWWWww...|
|.aaWWWWwwq.|
|aqqQWWwqqqq|
|.a.qQQqqqqq|
|...aqqeqqqq|
|....aqqqqqq|
|.....aqqqq.|
|.....a11qa.|
|......aaa..|`);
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
        cw: 38, ch: 25, w: 42, pad: [6, 9, 14, 4], rise: 3, S: 7.5, Sr: 11, lift: 3, bob: 0.6, k: 0.95, atk: 'butt', gz: { p: [29, 8], m: [36, 11], dx: 0, cr: [6, 4.6], r: [3.6, 2.6], f: 5, b: [1, 1] }, extra: c => ({ w: PX.ramp(c.c1)[2], W: PX.ramp(c.c1)[3], '1': '#d8a0a8' }),
        side: {
            F: [24.5, 13], Hd: [12, 12], hx: 31, under: true,
            LF: { l: [4.2, 5.2, 3.6], w: [2, 2, 2, 2], bend: 1, hoof: ['#1e1a20', 2, 1] },
            LH: { l: [4.4, 4.8, 4.4], w: [2, 2, 2, 2], bend: -1, hoof: ['#1e1a20', 2, 1] },
            legR: c => c.R2,
            body(m, lu, b) { woolBody(m, [[18 + lu * 0.4, 11 + b, 9.5, 0.62], [10, 10 + b, 3.6], [14, 7.5 + b, 3.6], [19, 7 + b, 3.6], [24 + lu * 0.6, 8 + b, 3.6], [26 + lu, 11.5 + b, 3.6], [9, 13.5 + b, 3.4], [14, 15 + b, 3.2], [20, 15 + b, 3.2], [25 + lu, 14.5 + b, 3.2]]); },
            col: woolCol,
            tail(B, c, dx, b) { const m = c.mask().ell(6 + dx, 10 + b, 2, 2); paint(B, m, c.R1); },
            head(B, c, dx, dy) { B.map(c.q.j === 2 ? SHEEP_HA : SHEEP_H, 27 + dx, 4 + dy, c.P); }
        },
        front: {
            F: [3, 16], Hd: [5, 16],
            LF: { w: [2, 2, 2, 2], hoof: ['#1e1a20', 2, 1] },
            LH: { w: [2, 2, 2, 2], hoof: ['#1e1a20', 2, 1] },
            legR: c => c.R2,
            body(m, cx, b) { woolBody(m, [[cx, 12 + b, 7.5, 0.85], [cx - 5, 9 + b, 3.4], [cx, 7.5 + b, 3.6], [cx + 5, 9 + b, 3.4], [cx - 5.5, 14 + b, 3.2], [cx + 5.5, 14 + b, 3.2], [cx, 16 + b, 3]]); },
            col: woolCol,
            head(B, c, cx, b) { B.map(SHEEP_HF, cx - 5, 5 + b, c.P); }
        },
        back: {
            F: [5, 16], Hd: [3, 16],
            LF: { w: [2, 2, 2, 2], hoof: ['#1e1a20', 2, 1] },
            LH: { w: [2, 2, 2, 2], hoof: ['#1e1a20', 2, 1] },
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
        cw: 40, ch: 40, w: 46, pad: [6, 5, 14, 5], rise: 0, S: 10, Sr: 17, lift: 4, k: 1, atk: 'gore', gz: { p: [29, 9], m: [35, 11], dx: 2, cr: [11, 8], r: [3, 2.2], f: 14, b: [2, 5] }, extra: deerX,
        side: {
            F: [26, 22], Hd: [13, 21], hx: 30,
            LF: { l: [5, 6.4, 5], w: [3, 2, 2, 2], bend: 1, top: [2.6, 1.6], hoof: ['#2a1c14', 2, 1] },
            LH: { l: [5.5, 6, 5.8], w: [3, 2, 2, 2], bend: -1, top: [3.2, 1.7], hoof: ['#2a1c14', 2, 1] },
            body(m, lu, b) { m.ell(13, 20 + b, 5, 4.6); m.ell(13, 23 + b, 3.5, 3); m.ell(19.5, 20 + b, 7, 4); m.ell(25 + lu, 20 + b, 4.5, 4.8); m.cap(26 + lu, 18 + b, 3.2, 29 + lu, 11 + b, 2.4); },
            col(x, y, col, up, dn, lu, b, c) { if (dn <= 1 && up > 1) return c.R2[2]; if (up > 1 && x > 11 && x < 24 && y < 20 + b && hash2(x, y - b) > 0.86) return '#fbf3e0'; },
            tail(B, c, dx, b) { B.rect(7 + dx, 17 + b, 2, 2, '#fbf3e0'); B.set(8 + dx, 16 + b, c.R1[2]); },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? DEER_HA : DEER_H, 25 + dx, 1 + dy, c.P); }
        },
        front: {
            F: [2.5, 25], Hd: [4.5, 24],
            LF: { w: [3, 2, 2, 2], hoof: ['#2a1c14', 2, 1] },
            LH: { w: [2, 2, 2, 2], hoof: ['#2a1c14', 2, 1] },
            body(m, cx, b, low) { m.ell(cx, 21 + b, 5.5, 5); if (!low) m.cap(cx, 18 + b, 3, cx, 12 + b, 2.5); },
            col(x, y, col, up, dn, cx, b, c) { if (abs(x + 0.5 - cx) < 2 && y > 13 + b) return c.R2[2]; },
            head(B, c, cx, b) { B.map(DEER_HF, cx - 5, 3 + b, c.P); }
        },
        back: {
            F: [4.5, 24], Hd: [2.5, 25],
            LF: { w: [2, 2, 2, 2], hoof: ['#2a1c14', 2, 1] },
            LH: { w: [3, 2, 2, 2], hoof: ['#2a1c14', 2, 1] },
            body(m, cx, b, low) { m.ell(cx, 21 + b, 5.5, 5); if (!low) m.cap(cx, 18 + b, 3, cx, 12 + b, 2.5); },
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
        cw: 26, ch: 15, w: 30, pad: [4, 4, 8, 3], rise: 1, S: 4, Sr: 6, lift: 1.4, bob: 0.4, k: 0.55, atk: 'bite', extra: ratX,
        side: {
            F: [16, 9], Hd: [9, 9], hx: 20,
            LF: { l: [1.5, 1.7, 1.2], w: [2, 1, 1, 1], bend: 1, paw: '#e8a0a8' },
            LH: { l: [1.6, 1.7, 1.4], w: [2, 1, 1, 1], bend: -1, top: [1.8, 1.2], paw: '#e8a0a8' },
            body(m, lu, b) { m.ell(10, 8.5 + b, 4.5, 3.6); m.ell(15 + lu * 0.5, 8.5 + b, 3.6, 3); },
            col(x, y, col, up, dn, lu, b, c) { if (dn === 0 && up > 1) return c.R2[1]; },
            tail(B, c, dx, b) { const s = rnd(c.q.sway); B.line(6 + dx, 10 + b, 3 + dx, 11, '#d890a0'); B.line(3 + dx, 11, 0 + dx, 10 + s, '#d890a0'); },
            head(B, c, dx, dy) { B.map(c.q.j === 1 ? RAT_HA : RAT_H, 17 + dx, 4 + dy, c.P); }
        },
        front: {
            F: [2, 10], Hd: [3.5, 10],
            LF: { w: [2, 1, 1, 1], paw: '#e8a0a8' },
            LH: { w: [1, 1, 1, 1], paw: '#e8a0a8' },
            body(m, cx, b) { m.ell(cx, 9 + b, 4.5, 3.5); },
            head(B, c, cx, b) { B.map(RAT_HF, cx - 4, 3 + b, c.P); }
        },
        back: {
            F: [3.5, 10], Hd: [2, 10],
            LF: { w: [1, 1, 1, 1], paw: '#e8a0a8' },
            LH: { w: [2, 1, 1, 1], paw: '#e8a0a8' },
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
    Mask.prototype.clr = function (cx, cy, r) { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r && this.has(x, y)) this.m[(y + this.oy) * this.w + x + this.ox] = 0; } return this; };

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
        const { st, R1, R2, F1, q } = c, a = q.j === 1 ? 1 : 0;
        const K = v => v * k, oy = big ? 15 : 9;
        const t = st.t || 0, fi = Math.floor(t * (big ? 5 : 7)) % 6, flap = q.act ? (q.act < 4 ? 0.4 + q.act * 0.3 : q.act < 8 ? -0.5 : 0.2) : cos(fi / 6 * PI * 2);   // 6 quadros de batida: 1 (alto) .. -1 (baixo)
        const b = rnd(q.C[1]), lu = q.C[0], pu = q.P[0], pb = q.P[1] - q.C[1];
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
            m.each((x, y) => B.set(x, y, !m.has(x, y - 1) || !m.has(x - 1, y) ? Rm[1] : !m.has(x, y + 1) ? Rm[3] : Rm[2]));
            // ossos: braço grosso, dedos finos
            const bm = c.mask(); bm.seg(S[0], S[1], K(3), E[0], E[1], K(2.4)); bm.seg(E[0], E[1], K(2.4), Wr[0], Wr[1], K(2));
            paintLeg(B, bm, Rb);
            tips.forEach(tp => B.line(Wr[0], Wr[1], tp[0], tp[1], Rb[1]));
            B.set(rnd(Wr[0]), rnd(Wr[1]) - 1, '#efe6cf'); B.set(rnd(Wr[0]) - 1, rnd(Wr[1]) - 1, '#efe6cf');
        }
        const LF = { l: [K(5), K(6), K(3.4)], w: [K(4.5), K(3.4), K(2.8), K(2.6)], bend: 1, paw: '#efe6cf' };
        const LH = { l: [K(6), K(6.4), K(4.4)], w: [K(5), K(4), K(3), K(3)], bend: -1, top: [K(5), K(2.8)], paw: '#efe6cf' };
        const hipX = K(28) + pu, hipY = Y(31.5) + pb, shX = K(46) + lu, shY = Y(33.5);
        const foot = (n, x) => ({ x: x + q.f[n].x, up: q.f[n].up, a: q.f[n].a });
        // asa de longe + patas de longe
        wing(K(4), -K(2), F1, MEMf);
        limb(B, c, hipX + 2 + q.f.fh.x * 0.07, hipY, foot('fh', K(28) + 2), LH, F1);
        limb(B, c, shX + 2 + q.f.ff.x * 0.17, shY, foot('ff', K(46) + 2), LF, F1);
        // cauda
        const sw = q.sway * K(1.2) + sin(fi / 6 * PI * 2) * K(0.8);
        const tail = [[K(22) + pu, Y(31) + pb, K(5)], [K(14) + pu * 0.6, Y(34), K(3.6)], [K(8), Y(35) + sw * 0.4, K(2.6)], [K(3.5), Y(33) + sw, K(1.7)]];
        const tm = c.mask().chain(tail);
        paint(B, tm, R1, { fn: (x, y, col, up, dn) => dn === 0 ? R2[1] : null });
        // ponta de lança
        const tx = K(3.5), ty = Y(33) + sw; const sp = c.mask().tri(tx, ty - K(2.6), tx, ty + K(2.6), tx - K(3.2), ty).tri(tx, ty - K(2.2), tx, ty + K(2.2), tx + K(2), ty); paint(B, sp, R2);
        // corpo
        const m = c.mask();
        m.ell(K(28) + pu, Y(32) + pb, K(8), K(7)); m.ell(K(28) + pu, Y(35) + pb, K(6), K(5)); m.ell(K(37) + (lu + pu) * 0.5, Y(32) + pb * 0.5, K(10), K(7.5)); m.ell(K(46) + lu, Y(31), K(7), K(7.5)); m.ell(K(47) + lu, Y(35), K(4), K(3.5));
        // o pescoço em S arma e desarma o golpe: cada vértebra acompanha uma parte do movimento da cabeça
        const N = (x, y, r, u) => [K(x) + lu + q.H[0] * u, Y(y) + q.H[1] * u, K(r)];
        const neck = big ? [N(48, 28, 5.5, 0), N(53, 23, 4.2, 0.35), N(54, 18, 3.6, 0.7), N(57, 14, 3.2, 1)] : [N(48, 28, 5.5, 0), N(52, 23, 4.6, 0.5), N(55, 20, 4.2, 1)];
        m.chain(neck);
        paint(B, m, R1, { fn: (x, y, col, up, dn) => {
            if (dn <= 1 && up > 2 && x > K(30) && x < K(56) + lu) return dn === 0 ? R2[1] : ((x + (y & 1) * 2) % 4 === 0 ? R2[1] : R2[2]);   // placas da barriga
            if (up === 1) return R1[3];
            if (up > 1 && dn > 2 && ((y - b) % 3 === 0) && ((x + ((y - b) % 6 === 0 ? 2 : 0)) % 4 === 0)) return PX.mix(R1[2], R1[1], 0.55);   // escamas
        } });
        // espinhos do dorso (da nuca ao rabo)
        const spine = c.mask();
        for (let x = K(18); x < K(52); x += Math.max(2, K(3))) {
            let y = -20; const xx = rnd(x + (x > K(33) ? lu : 0)); while (y < c.H && !m.has(xx, y) && !tm.has(xx, y)) y++;
            if (y >= c.H - 1) continue; const h = K(2.2); spine.tri(xx - K(1.2), y + 1, xx + K(1.2), y + 1, xx - K(0.6), y - h);
        }
        paint(B, spine, R2, { top: 0 });
        // patas de perto (garras claras)
        limb(B, c, hipX + q.f.nh.x * 0.07, hipY, foot('nh', K(28)), LH, R1);
        limb(B, c, shX + q.f.nf.x * 0.17, shY, foot('nf', K(46) - 1), LF, R1);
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
    SP.dragon = beast({ cw: 80, ch: 62, pad: [10, 6, 24, 0], w: 150, S: 13, Sr: 17, lift: 4, bob: 0.8, k: 1.3, atk: 'breath', fire: true, sideOnly: true, extra: drgX, side(B, c) { drakeDraw(B, c, 1, true); } });
    SP.whelp = beast({ cw: 50, ch: 40, pad: [8, 6, 18, 0], w: 72, S: 8, Sr: 11, lift: 3, bob: 0.7, k: 0.85, atk: 'breath', fire: true, sideOnly: true, extra: drgX, side(B, c) { drakeDraw(B, c, 0.62, false); } });

    PX.Beast = { Mask, paint, paintLeg, limb, ik, step, pose, beast, animal, hash2 };
})(typeof window !== 'undefined' ? window : globalThis);
