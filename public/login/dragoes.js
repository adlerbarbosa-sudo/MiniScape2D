/* MiniScape 2D: os dragões da tela de entrada. Ancião, Serpe, Celestial e Espectral se revezam; no máximo dois ao mesmo tempo, um longe e um mais perto.
   • Três distâncias, cada uma com o desenho feito no tamanho certo (dragoes/quem_l|m|p.png): l = longe, nas serras e atrás do castelo: pequeno, apagado e devagar; m = no meio, na frente do castelo, por cima do morro; p = perto, por cima das casas: grande e mais rápido.
   • A asa anda por fase somada quadro a quadro (S.dt), nunca por relógio vezes velocidade: assim bate igual aos 10 segundos e depois de horas, em qualquer monitor.
   • Quem tem asa bate algumas vezes, sobe um pouco e plana, perdendo altura devagar. O Celestial não tem asa: nada no ar.
   • Cada folha só é baixada quando chega a vez daquele dragão. */
(function (root) {
    'use strict';
    const K = root.LoginKit, { clamp, mod, h2, sheet, lerp, ease } = K, fl = Math.floor, sin = Math.sin, PI = Math.PI, TAU = PI * 2;
    // beat: segundos por batida; n: batidas seguidas; g: segundos planando; v: velocidade; c: do pé ao meio do corpo; e: comprimento
    const WHO = ['anciao', 'serpe', 'celestial', 'espectral'], D = {
        anciao: { beat: 1.7, n: [2, 3], g: [2.4, 4], v: 1, c: 38, e: 141 }, serpe: { beat: 1.15, n: [3, 5], g: [1.2, 2.4], v: 1.18, c: 26, e: 114 },
        celestial: { beat: 2.6, swim: true, v: 0.85, c: 34, e: 124, halo: '#ffd070' }, espectral: { beat: 1.45, n: [2, 4], g: [2, 3.4], v: 0.94, c: 27, e: 116, halo: '#8a48e0' }
    }, FAR = { l: { k: 0.3, v: 15, fog: 0.4, N: 16 }, m: { k: 0.62, v: 31, fog: 0.1, N: 24 }, p: { k: 1, v: 52, fog: 0, N: 24 } }, RAMP = 0.45;
    /* caminhos: a altura do meio do corpo, da entrada à saída (em pixels do mundo; o castelo vai de 12 a 168, as serras de 62 a 178) */
    const LANES = [
        [['l', 'serra', [66, 84, 58, 78, 96, 64, 70]], ['l', 'campo', [104, 92, 100, 78, 84, 96, 74]], ['l', 'serra', [54, 70, 92, 74, 56, 80, 88]], ['l', 'campo', [72, 84, 104, 108, 96, 82, 92]]],
        [['p', 'frente', [92, 70, 84, 96, 78, 62]], ['m', 'morro', [96, 118, 146, 138, 112, 92]], ['p', 'frente', [120, 142, 150, 132, 106, 88]], ['m', 'morro', [150, 138, 112, 86, 78, 94]]]
    ];
    const SL = [{ q: 0, w: 2, off: 2, wait: [5, 9] }, { q: 1, w: 0.8, off: 0, wait: [4, 8] }]; let S = null, seed = 1; const files = {};
    const rnd = (a, b) => a + (b - a) * h2(seed++, 7, 11), cat = (P, u) => { const s = clamp(u, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, fl(s)), k = s - i, g = (j) => P[clamp(j, 0, P.length - 1)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); };
    /* 0 = ainda não veio, 1 = pronta, 2 = falhou (a vez passa para o próximo) */
    function need(who, t) { const n = who + '_' + t; if (files[n] === undefined) { files[n] = 0; const M = {}; root.LoginMapa.dragoes[n].forEach((q, i) => { M[i] = q; }); sheet('login/dragoes/' + n + '.png', M, n + '.').then((ok) => { files[n] = ok ? 1 : 2; if (!ok) setTimeout(() => { delete files[n]; }, 60000); }); } return files[n]; }
    function plan(o, i) { const b = SL[1 - i], L = LANES[o.q], busy = (w) => [b.f, b.next].some((q) => q && q.who === WHO[w]); o.i = (o.i == null ? -1 : o.i) + 1; let w = (o.off + o.i) % 4; while (busy(w)) { o.off++; w = (w + 1) % 4; } const n = o.i + fl(o.i / 4); o.next = { who: WHO[w], lane: L[n % 4], d: (o.i + o.q) & 1 ? -1 : 1 }; if (o.q === 1 && o.i === 0) o.next.d = 1; }
    function launch(o) { const N = o.next, d = D[N.who], T = FAR[N.lane[0]], m = d.e * T.k * 0.6 + 6; o.f = { who: N.who, lane: N.lane, d: N.d, x: N.d > 0 ? S.x - m : S.x + S.w + m, m, ph: 0, alt: 0, t: 0, st: 'g', left: rnd(0.4, 1.2), ph0: 0 }; o.next = null; }
    /* uma sequência de batidas: acelera e para devagar, e termina sempre na mesma pose de planar */
    const run = (t, T) => (t < RAMP ? t * t / (2 * RAMP) : t < T - RAMP ? t - RAMP / 2 : T - RAMP - (T - t) * (T - t) / (2 * RAMP));
    /* na tela deitada, quem chega perto da caixa de entrada sobe e passa por cima do letreiro, para não sumir atrás dela */
    const over = (f, T, y) => { if (S.tall || !S.box) return y; const top = S.boxTop - 34 - 16 * T.k, r = 90 + 130 * T.k, far = Math.max(S.box[0] - f.x, f.x - S.box[1], 0), w = ease(clamp(1 - far / r, 0, 1)); return Math.min(y, lerp(y, top, w)); };
    function fly(f, dt) {
        const d = D[f.who], T = FAR[f.lane[0]]; f.t += dt;
        if (d.swim) f.ph += dt / d.beat; else if (f.st === 'g') { f.left -= dt; f.ph = f.ph0 + 0.035 * sin(f.t * 1.5) * clamp(Math.min(f.left, (f.gl || 0) - f.left), 0, 1); if (f.left <= 0) { f.st = 'b'; f.n = Math.round(rnd(d.n[0] - 0.49, d.n[1] + 0.49)); f.T = f.n * d.beat + RAMP; f.b = 0; } }
        else { f.b = Math.min(f.T, f.b + dt); f.ph = f.ph0 + run(f.b, f.T) / d.beat; if (f.b >= f.T) { f.ph0 = f.ph = fl(f.ph0 + f.n + 0.5); f.st = 'g'; f.gl = f.left = rnd(d.g[0], d.g[1]); } }
        const up = d.swim ? 5 * sin(f.t * 0.8) : f.st === 'b' ? -6 : 6; f.alt += (up * T.k - f.alt) * Math.min(1, dt / 1.3); f.x += f.d * T.v * d.v * (d.swim ? 1 + 0.12 * sin(f.t * 0.8) : f.st === 'b' ? 1.06 : 0.95) * dt;
        const a = S.x - f.m, u = clamp((f.x - a) / (S.w + 2 * f.m), 0, 1); f.y = Math.max(S.y + 30 * T.k + 8, over(f, T, cat(f.lane[2], f.d > 0 ? u : 1 - u))) + f.alt; return f.d > 0 ? f.x > S.x + S.w + f.m : f.x < a;
    }
    function step(s) {
        S = s; if (S.still) return; SL.forEach((o, i) => { if (o.f) { if (fly(o.f, S.dt)) { o.f = null; o.w = rnd(o.wait[0], o.wait[1]); } return; } if (!o.next) plan(o, i); const k = need(o.next.who, o.next.lane[0]); o.w -= S.dt; if (o.w > 0) return; if (k === 1) launch(o); else if (k === 2) { o.next = null; o.w = 3; } }); S.dragons = SL.map((o) => o.f).filter(Boolean);
    }
    function draw(where) {
        if (!S || S.still) return; for (const o of SL) { const f = o.f; if (!f || f.lane[1] !== where) continue; const d = D[f.who], T = FAR[f.lane[0]], n = T.N, y = f.y + d.c * T.k, night = S.T.n;
            if (d.halo && night > 0.3) S.halo(f.x, f.y, Math.round(64 * T.k), d.halo, night * 0.5);
            if (f.who === 'espectral' && T.k > 0.5) for (let i = 0; i < 7; i++) { const p = mod(S.t * 0.45 + i / 7, 1), a = 1 - p; S.g.globalAlpha = a * 0.8; S.rect(f.x - f.d * (d.e * 0.3 + p * 60) * T.k, f.y + (sin(i * 2.4 + S.t) * 9 + p * 6) * T.k, a > 0.6 ? 2 : 1, a > 0.6 ? 2 : 1, i & 1 ? '#c890ff' : '#7a3ac0'); } S.g.globalAlpha = 1;
            S.spr(f.who + '_' + f.lane[0] + '.' + mod(fl(f.ph * n + 0.5), n), f.x, y, { flip: f.d < 0, fog: T.fog, lamp: /* a luz da vila, à noite */ T.k > 0.5 ? 1 : 0 }); }
    }
    /* sombra no morro, de dia: segue quem passa pela frente do castelo */
    function shadow() { const f = SL[1].f; if (!f || S.still || S.T.n > 0.5) return; const T = FAR[f.lane[0]], k = T.k, x = f.x + 20 * k, y = T.k < 1 ? 206 : 236, w = Math.round(36 * k); S.g.globalAlpha = 0.17 * (1 - S.T.n * 2); for (let i = -w; i <= w; i++) { const a = Math.abs(i) / k, h = (3 + (a < 9 ? 3 : a < 26 ? 1.6 : 0)) * k; S.rect(x + i, y - h + a * 0.12 * k, 1, Math.max(1, h * 2), '#101430'); } S.g.globalAlpha = 1; }
    root.LoginDragoes = { load: () => need('anciao', 'p'), need, reset() { seed = 1; SL.forEach((o, i) => { o.f = o.next = null; o.i = null; o.off = i ? 0 : 2; o.w = i ? 0.8 : 2; }); }, step, shadow, peaks: () => draw('serra'), far: () => draw('campo'), mid: () => draw('morro'), near: () => draw('frente'), slots: SL };
})(window);
