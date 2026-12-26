/* ============================================================
   MiniScape 2D - PEÇAS DE DRAGÃO: tudo o que lembra dragão no cenário, no mesmo estilo dos bichos de dragonkin.js
     Sala do Tesouro: Crânio de Dragão (o de Kharzul: coroa de lanças e a presa que falta), Presa do Dragão, Asa do Dragão
     Castelo: Troféu de Dragão na parede, pintura "A Queda do Dragão" · Casa: Troféu de Dragão (o Dragão Ancestral)
     Porão: Estátua do Dragão Guardião, Ninho de Ovos, Ossada, Braseiro, Murais, Altar do Sangue Antigo · Cratera: a caveira da boca da gruta
   Só o desenho muda: tamanho, pé, colisão, luz e nome são os de vaultart.js, castleart.js, housefurn.js e draconic.js.
   As peças se pintam direto na grade (PX.Decor.add): (0, 0) = canto da caixa, 1 px = 2 unidades do mundo.
   API: PX.DragonArt = { skullSide, skullFront, BONE, paint, icon }
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, K = PX && PX.DK, D = PX && PX.DKin; if (!D || !PX.Decor) return;
    const { Scene, ramp, mix, clamp, lerp, h2, wingPts, TAU, PI } = K, { KIN, SK, POSE, HEAD, mats, FIRE, VIO } = D, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, flo = Math.floor, max = Math.max, min = Math.min, hyp = Math.hypot;

    /* ---------- da cena para a grade ---------- */
    const HX = new Map(), hx = (v) => { let c = HX.get(v); if (!c) { c = '#' + [v & 255, (v >> 8) & 255, (v >> 16) & 255].map((q) => ('0' + q.toString(16)).slice(-2)).join(''); HX.set(v, c); } return c; };
    const paint = (b, im, x, y, fl) => { x = rnd(x) + (fl ? im.fx - 1 : -im.fx); y = rnd(y) - im.fy; for (let j = 0, k = 0; j < im.h; j++) for (let i = 0; i < im.w; i++, k++) if (im.px[k]) b.set(fl ? x - i : x + i, y + j, hx(im.px[k])); };   // fl: espelhado
    const memo = {}, once = (key, fn) => memo[key] || (memo[key] = K.reto(fn));   // a parte parada da peça é a mesma em todos os quadros da animação

    /* ---------- materiais ---------- */
    const BONE = ['#2a1c1c', '#54402f', '#86694a', '#b3966c', '#d6be92', '#ecdcb6', '#f9f0d6', '#fffdf2'], HOLE = ['#120a10', '#1a0f16', '#241620', '#30202a', '#3e2c34', '#4c3840', '#5a464c', '#6a5458'], GOLD = ['#3c2408', '#6e460e', '#a06c16', '#cc9422', '#e8b838', '#fbd860', '#fff0a2', '#fffbe0'], MARB = ['#5a5048', '#7a6e62', '#9c8f80', '#b9ae9b', '#d6ccb8', '#ebe3d2', '#f8f3e6', '#ffffff'], SLAB = ['#1a1620', '#2a2532', '#3a3444', '#4c4658', '#5e586c', '#736d82', '#8e889c', '#b0aabc'];
    const bm = (o) => mats(Object.assign({ bone: BONE, hole: HOLE, main: BONE, belly: BONE, gold: GOLD, horn: '#6a6078', teeth: ['#7a6a58', '#a08c70', '#c8b592', '#e6d8b8', '#f6eed8', '#fffaec', '#ffffff', '#ffffff'], claw: BONE, spine: BONE, stone: SLAB }, o));
    const pore = (x, y, s) => (h2(flo(x), flo(y), s || 3) > 0.93 ? -1.2 : h2(flo(x) >> 1, flo(y), 7) > 0.86 ? -0.5 : 0);

    /* ---------- pedestais: degrau de pedra com luz em cima, quina clara e plaquinha dourada ---------- */
    function slab(b, x, y, w, top, h, P, seed) {   // tampo visto um pouco de cima + frente
        for (let j = 0; j < top + h; j++) for (let i = 0; i < w; i++) { const u = i / w; let t = j < top ? 6 - (i < 2 || i > w - 3 ? 1 : 0) - (h2((x + i) >> 2, y + j, seed) > 0.8 ? 1 : 0) : j === top ? 5 : 3.4 - u * 1.4 + (h2((x + i) >> 1, (y + j) >> 1, seed) > 0.85 ? -0.8 : 0) + (i === 0 ? 1 : 0) - (i === w - 1 ? 1 : 0); if (j === top + h - 1) t = 1; b.set(x + i, y + j, P[clamp(flo(t), 0, 7)]); }
    }
    const plate = (b, cx, y, w) => { w = w || 11; const x = rnd(cx - w / 2); for (let j = 0; j < 4; j++) for (let i = 0; i < w; i++) b.set(x + i, y + j, GOLD[j === 0 ? 6 : j === 3 ? 2 : i === 0 || i === w - 1 ? 3 : j === 2 && i > 1 && i < w - 2 && i % 2 ? 2 : 4]); };
    const spark = (b, f, n, L, per) => L.forEach((p, i) => { const k = (f / n + i / L.length) % 1; if (k > (per || 0.34)) return; const x = p[0], y = p[1]; b.set(x, y, '#ffffff'); if (k > 0.08 && k < 0.26) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((q) => b.set(x + q[0], y + q[1], '#fff3c4')); });   // brilho de joia
    const pulse = (f, n, o) => 0.5 + 0.5 * sin(f / n * TAU + (o || 0));
    /* brasa no fundo do olho: dois ou três pixels que respiram */
    const ember = (b, x, y, p, C) => { x = rnd(x); y = rnd(y); b.set(x, y, C[p > 0.5 ? 7 : 6]); b.set(x - 1, y, C[p > 0.4 ? 5 : 3]); b.set(x + 1, y, C[p > 0.4 ? 5 : 3]); b.set(x, y + 1, C[p > 0.6 ? 4 : 2]); b.set(x, y - 1, C[p > 0.7 ? 4 : 2]); if (p > 0.6) { b.set(x - 2, y, C[2]); b.set(x + 2, y, C[2]); } };
    /* fogo em pixels: p = volta do ciclo, fecha sem emenda */
    function fire(b, cx, y0, w, h, p, C) {
        const a = p * TAU; for (let i = -flo(w); i <= w; i++) { const u = i / (w + 0.5), H = h * Math.pow(max(0, 1 - u * u), 0.7) * (0.66 + 0.2 * sin(a * 2 + i * 1.1) + 0.16 * sin(a * 3 - i * 1.9 + 1)); for (let j = 0; j < H; j++) { const v = j / H, d = abs(u) * 0.9 + v * 0.95 + 0.14 * sin(a * 2 + j * 0.9 + i); b.set(rnd(cx + i + sin(a + j * 0.35) * v * 1.6), rnd(y0 - j), C[clamp(7 - flo(d * 5.4), 1, 7)]); } }
        for (let i = 0; i < 4; i++) { const k = (p + i / 4) % 1; if (k < 0.8) b.set(rnd(cx + sin(i * 2.4 + k * 5) * w * 0.7), rnd(y0 - h * (0.8 + k * 0.7)), C[k < 0.35 ? 5 : k < 0.6 ? 3 : 2]); }
    }

    /* ============================ caveiras ============================ */
    /* de lado, no molde da cabeça adulta. o: { horns, k, an, jaw, miss: quais presas de cima faltam } -> posição da brasa do olho */
    function skullSide(B, x, y, o) {
        const k = o.k || 1, an = o.an || 0, jaw = o.jaw == null ? 0.3 : o.jaw, H = B.local(x, y, an, k, 6), j0 = H.T([0, 5]), J = B.local(j0[0], j0[1], an + jaw, k, 3), lit = (t, s) => (px, py) => t + pore(px, py, s);
        const sh = (py0, py1, a, c, s) => (px, py) => { const q = clamp((py - y) / k, py0, py1); return lerp(a, c, (q - py0) / (py1 - py0)) + pore(px, py, s); };
        D.horns(H, o.horns || [], 'side', true);
        J.poly([[-5, -3], [-1, -6], [3, -1], [9, 1], [18, 0.6], [25, -1.4], [27, 0.4], [24, 4], [15, 5.6], [5, 6], [-2, 4]], 'bone', sh(-2, 14, 5, 2.4, 5), 0); J.poly([[-2, -2.4], [1, -1], [1.4, 1.6], [-2, 1]], 'hole', 1.4, 0.2); J.poly([[6, 2.8], [17, 2.6], [23, 1.4], [15, 4], [6, 4.4]], 'bone', 2.4, 0.2);
        [[8, 3], [12, 2.6], [16, 3], [20, 2.8], [24, 5]].forEach((t, i) => J.poly([[t[0] - 1.1, 1.4 - i * 0.4], [t[0] + 1.2, 1.4 - i * 0.4], [t[0] + 0.5, 1 - t[1] - i * 0.4]], 'teeth', 4 + (i & 1), 0.3));
        H.poly([[-8, -1], [-5, -8], [3, -11], [11, -9.6], [17, -5.6], [24, -4.8], [30, -3.4], [32.4, 0.4], [30.6, 3.4], [22, 3.6], [13, 4.2], [9, 7], [3, 8.4], [-4, 6]], 'bone', sh(-11, 8, 6.4, 2.6, 3), 1);
        H.poly([[10, -7], [18, -4.6], [25, -3.6], [30.6, -2], [29, -0.4], [20, -1.8], [13, -3]], 'bone', lit(6.2, 4), 1.1);   // dorso do focinho
        H.poly([[-3.4, -4], [1.4, -4.6], [2.4, 1.6], [-1, 3.2], [-4, 1]], 'hole', 1.2, 1.2); H.poly([[4.6, -6.4], [11.6, -6], [14.8, -2], [11, 1.4], [5.4, 0.8]], 'hole', 0.6, 1.25);   // fenda da têmpora e órbita
        H.poly([[16.2, -2.8], [21.6, -1.8], [20, 0.8], [16.4, 0.8]], 'hole', 1, 1.2); H.poly([[26, -3], [30, -1.2], [28, 0.6], [25.6, -0.8]], 'hole', 0.8, 1.2);   // focinho e narina
        H.poly([[2.6, -10.8], [10.6, -10.4 - (o.brow || 0)], [16.8, -4.6], [14.6, -4], [10, -7], [4, -7.6]], 'bone', 6.8, 1.4); H.poly([[1.6, 0.6], [6, 2.2], [13, 2], [15.6, 3.6], [8, 5], [1.6, 3.4]], 'bone', lit(5.4, 6), 1.4);   // arcada e osso da face
        [[-2, -6.6, 3, -9], [18, -4, 23, -3.4], [22, 1.6, 28, 1.4]].forEach((l) => { for (let i = 0; i <= 6; i++) { const p = H.T([lerp(l[0], l[2], i / 6), lerp(l[1], l[3], i / 6) + (i % 2 ? 0.5 : 0)]); B.dot(p[0], p[1], i % 3 ? BONE[3] : BONE[2]); } });   // suturas
        [[29, 2.6, 6.6], [25.2, 3, 3], [22, 3.2, 4.8], [18.6, 3.4, 3], [15.6, 3.6, 3.8], [12.6, 4, 2.6]].forEach((t, i) => { if ((o.miss || []).includes(i)) { const p = H.T([t[0], 3.4]); B.dot(p[0], p[1], HOLE[1]); return; } H.poly([[t[0] - 1.5, t[1]], [t[0] + 1.4, t[1]], [t[0] - 0.4, t[1] + t[2]]], 'teeth', 5 - (i & 1), 1.6); H.poly([[t[0] + 0.1, t[1]], [t[0] + 1.4, t[1]], [t[0] - 0.4, t[1] + t[2]]], 'teeth', 3, 1.65); });
        (o.crest || []).forEach((q, i) => H.poly([[q[0] - q[2] * 0.5, q[1] + 1.4], [q[0] + q[2] * 0.5, q[1] + 1.4], [q[0] - q[3] * 0.7, q[1] - q[3]]], 'bone', 5 + (i & 1), 1.5));
        D.horns(H, o.horns || [], 'side', false); return H.T([9.6, -2.6]);
    }
    /* de frente: arcadas fundas, focinho comprido, narinas e presas. o: { horns, k, sn: focinho, miss } -> [olho direito, olho esquerdo] */
    const skullFront = (B, x, y, o) => K.reto(() => skullFront0(B, x, y, o));
    function skullFront0(B, x, y, o) {
        const k = o.k || 1, sn = o.sn || 1, w = o.w || 1, H = B.local(x, y, 0, k, 6), M = (p) => [p, p.map((q) => [-q[0], q[1]])], y1 = 8 + 12 * sn, lit = (a, c) => (px, py) => lerp(a, c, clamp((py - y) / k / y1 * 0.6 + 0.35, 0, 1)) - clamp((px - x) / k / 11, -1, 1) * 0.9 + pore(px, py, 4);
        D.horns(H, o.horns || [], 'front', true); M([[7 * w, 2], [11.4 * w, 0], [14 * w, 3], [10.4 * w, 6.4], [7 * w, 7]]).forEach((p) => H.poly(p, 'bone', lit(4.8, 3), 0.8));
        const q = 1.18;   // focinho largo de réptil: abre de novo nas narinas
        M([[6 * w, 7], [9.4 * w, 5], [8.4 * w, 10], [6.4, 13]]).forEach((p) => H.poly(p, 'bone', 3, 0.9));
        H.poly([[-9 * w, -4], [-6, -9.4], [-2.4, -11.6], [0, -10.4], [2.4, -11.6], [6, -9.4], [9 * w, -4], [10.4 * w, 1.4], [8 * w, 6.4], [5.4 * q, 9.4], [5.2 * q, y1 - 7], [6.4 * q, y1 - 4], [5.6 * q, y1 - 0.4], [2, y1 + 0.8], [-2, y1 + 0.8], [-5.6 * q, y1 - 0.4], [-6.4 * q, y1 - 4], [-5.2 * q, y1 - 7], [-5.4 * q, 9.4], [-8 * w, 6.4], [-10.4 * w, 1.4]], 'bone', lit(6.4, 3), 1);
        M([[3, -10.6], [6.4, -8.6], [4.6, -5.4], [2.4, -5]]).forEach((p, i) => H.poly(p, 'bone', i ? 6.8 : 5.4, 1.1)); H.poly([[-1.6, -9.6], [1.6, -9.6], [2.6, 2], [2.2, y1 - 6], [-2.2, y1 - 6], [-2.6, 2]], 'bone', (px, py) => 6.8 - clamp((py - y) / k / y1, 0, 1) * 1.8 + pore(px, py, 9), 1.1); [[-8, 4.4], [-2.6, 3.6], [3, 2.8], [8, 2.2]].forEach((t) => H.poly([[-1.5, t[0] + 2.4], [1.5, t[0] + 2.4], [0, t[0] - t[1] + 1]], 'bone', 7, 1.45));   // testa fendida e crista de espinhos no focinho
        M([[2.8, 0], [9 * w, -4.6], [9.6 * w, 0], [6.8, 4], [3.4, 4]]).forEach((p) => H.poly(p, 'hole', 0.6, 1.3)); M([[2, -3], [10.4 * w, -9.6 - (o.brow || 0)], [10.6 * w, -4.4], [3.2, 1]]).forEach((p, i) => H.poly(p, 'bone', i ? 6.8 : 5.8, 1.4));   // órbita e arcada franzida
        M([[1.4, y1 - 4.4], [4.4, y1 - 5.6], [4.8, y1 - 3.4], [2, y1 - 2.6]]).forEach((p) => H.poly(p, 'hole', 0.8, 1.35)); M([[4.2, 7], [6, 6.4], [5.4, 11], [4.2, 11.4]]).forEach((p) => H.poly(p, 'hole', 1.6, 1.2));
        [[5.2, -1, 6.4, 1.5], [2.7, 0.4, 3.4, 1.1], [0.7, 0.6, 2.4, 0.9], [7, -6.6, 3.6, 1.1], [7.2, -10, 2.6, 1]].forEach((t, i) => [-1, 1].forEach((s) => { if (o.miss === i && s > 0) return; H.poly([[s * t[0] * q * 0.94 - t[3], y1 + t[1] - 0.6], [s * t[0] * q * 0.94 + t[3], y1 + t[1] - 0.6], [s * t[0] * q * 0.94 + s * 0.4, y1 + t[1] + t[2] * (o.fang || 1)]], 'teeth', s < 0 ? 5.4 : 4.4, i > 2 ? 0.95 : 1.5); }));
        D.horns(H, o.horns || [], 'front', false); return [H.T([6.2 * w, 0]), H.T([-6.2 * w, 0])];
    }
    const HK = KIN.kharzul.head.horns, HA = KIN.ancestral.head.horns;
    const LANCE = [{ p: [[1, -8, 3.2, 4], [-3, -16, 2.7, 10], [-8, -27, 1.8, 15], [-14, -38, 0.6, 17]], z: 5, ring: 4 }, { p: [[-1, -5, 2.7, 6.6], [-6, -10, 2.2, 16], [-12, -18, 1.4, 24], [-18, -27, 0.5, 29]], z: 4, ring: 4 }, { p: [[-2, 1, 2, 8], [-6, 1, 1.6, 15], [-10, -2, 0.6, 21]], z: 3, ring: 0 }];
    PX.DragonArt = { skullSide, skullFront, BONE, HOLE, GOLD, paint, bm, once, LANCE };

    /* ============================ peças ============================ */
    const P = {};
    const Y = { vk: VIO, or: FIRE };
    P.dragon_skull = (b, o, f) => {   // 88 x 66 · o crânio de Kharzul
        const im = once('skull', () => { const B = new Scene(130, 90, 66, 60, 1), e = skullSide(B, 4, -21, { k: 1.16, an: 0.06, jaw: 0.34, horns: HK, brow: 1.4, miss: [0], crest: [[3, -10, 3.4, 5], [8, -9.8, 3, 4]] }); return Object.assign(B.finish(bm({ horn: ['#17131f', '#2c2536', '#453b52', '#625670', '#82768f', '#a59ab0', '#cbc2d2', '#efeaf4'] }), 1), { e }); });
        slab(b, 9, 57, 70, 3, 6, MARB, 3); slab(b, 13, 51, 62, 3, 4, MARB, 5); for (let i = 0; i < 48; i++) for (let j = 0; j < 3; j++) if (j < 2 || i % 4 !== 3) b.set(20 + i, 51 + j, ['#a83a5a', '#7a2442', '#571830'][j]);   // almofada
        plate(b, 44, 59, 13); paint(b, im, 44, 52); ember(b, 44 + im.e[0], 52 + im.e[1], pulse(f, 8), VIO);
    };
    P.relic_fang = (b, o, f) => {   // 38 x 66 · a presa que falta no crânio
        const im = once('fang', () => {
            const B = new Scene(60, 80, 26, 70, 1), S = [[-1, -2, 0, 8.4], [-3, -11, 0, 8.2], [-3.6, -21, 0, 6.8], [-1.4, -31, 0, 4.8], [3.6, -40, 0, 2.7], [9.6, -47, 0, 0.6]];
            B.chain(S, { m: 'bone', id: 1, fn: (e) => { let t = e.tone + 0.3; const q = e.v * 6 + sin(e.s * 0.24) * 0.9; if (e.f > 0.24 && e.f < 0.86 && (abs(q - 1.6) < 0.34 || (abs(q + 2) < 0.3 && e.f < 0.6))) t -= 1.2; if (e.f < 0.2) return { m: 'root', tone: t - 0.4 + pore(e.x, e.y, 5) }; if (e.f < 0.24) t -= 1.4; return t; } });   // raiz escura e estrias
            [[-7, 1.6], [0.4, 3.4], [6.4, 1.2]].forEach((p, i) => B.chain([[p[0] * 1.1, 1, 9, 2], [p[0] * 1.24, -5, 9 - i * 0.2, 1.7], [p[0] * 1.06, -11, 8, 1.1], [p[0] * 0.86, -14, 7, 0.5]], { m: 'gold' })); return B.finish(bm({ root: '#8a4a3a' }), 1);
        });
        slab(b, 1, 59, 36, 2, 5, MARB, 3); for (let y = 44; y < 60; y++) for (let x = 5; x < 33; x++) { const u = (x - 5) / 28; b.set(x, y, MARB[clamp(flo(5.6 - u * 3 + (((x - 5) % 7) === 6 ? -1.4 : ((x - 5) % 7) === 0 ? 0.8 : 0)), 1, 7)]); }   // coluna canelada
        slab(b, 2, 40, 34, 4, 3, MARB, 7); for (let i = 0; i < 26; i++) { b.set(6 + i, 41, '#a83a5a'); b.set(6 + i, 42, '#8a2a48'); if (i % 3) b.set(6 + i, 43, '#651c36'); } plate(b, 19, 51, 13);
        paint(b, im, 18, 41); spark(b, f, 8, [[27, 2], [12, 22], [20, 12]]);
    };
    P.relic_wing = (b, o, f) => {   // 95 x 79 · a asa esquerda de Kharzul aberta no suporte de ouro
        const im = once('wing', () => {
            const B = new Scene(140, 100, 60, 90, 1), w = { S: [38, -48], E: [16, -62], W: [-9, -74], T: [[-46, -38], [-28, -18], [-4, -8], [18, -14]], H: [36, -26], z: 0, m: 'mem', b: 'wb', r: 3.4, claw: 8, cd: [-0.35, -1.1], cm: 'claw', tip: 5, torn: 0.9, whole: 1, sag: 0.17, bow: -0.1, scale: 0 };
            B.wing(w); [0, 1, 2, 3, 4, 5].forEach((i) => { const u = i / 6, x = lerp(33, -5, u), y = -49.4 - (38 - x) * 0.585, h = 7.5 - i * 0.7; B.chain([[x, y, 3, 1.8 - i * 0.1], [x + 2.4, y - h, 3, 0.5]], { m: 'claw' }); });
            B.chain([[36, -48, 4, 5.4], [41, -45, 4, 5.8], [45, -42, 4, 4.8]], { m: 'wb' }); B.chain([[46, -41.6, 5, 4.2], [47, -41, 5, 3.4]], { m: 'bone', fn: (e) => (hyp(e.nx, e.ny) < 0.45 ? { m: 'hole', tone: 2 } : null) });   // o osso cortado
            [[12, -64.6], [29, -54.6]].forEach((p) => B.chain([[p[0] + 2.4, p[1] - 4.6, 6, 1.5], [p[0], p[1], 9, 1.7], [p[0] - 2.4, p[1] + 4.6, 6, 1.5]], { m: 'gold' }));   // braçadeiras
            return B.finish(bm({ mem: '#8a2c78', wb: '#4a3862', claw: BONE }), 1);
        });
        const g = (x0, y0, x1, y1, w) => { const n = max(abs(x1 - x0), abs(y1 - y0)); for (let i = 0; i <= n; i++) for (let j = 0; j < w; j++) b.set(rnd(lerp(x0, x1, i / n)) + j, rnd(lerp(y0, y1, i / n)), GOLD[j === 0 ? 5 : j === w - 1 ? 2 : 4]); };
        slab(b, 23, 71, 49, 2, 6, MARB, 3); slab(b, 27, 66, 41, 3, 3, MARB, 9); plate(b, 47.5, 73, 13); g(54, 26, 49, 67, 4); g(70, 30, 62, 67, 3); g(41, 30, 33, 67, 2);
        paint(b, im, 48, 82); spark(b, f, 8, [[20, 26], [40, 44], [62, 40], [38, 6]]);
    };
    /* guardião de pedra: sentado, de frente, com as asas erguidas atrás */
    const ROCK = { sk: 'adult', k: 0.62, W: 150, H: 130, ox: 75, oy: 100, wr: 45, wa: 2.7, wc: 4, fa: 40, fm: 18, tip: 'blade', sp: () => 3, hd: [-14, 0], nr: 1.05, scale: 4, head: Object.assign({}, KIN.ancestral.head, { k: 1.14, fw: 1.06, eye: ['#ff9a3a', '#fff0a0', '#5a1408', '#ff7a1e'], horns: [{ p: [[0, -7, 3.2, 4], [-6, -14, 2.8, 9], [-12, -23, 2, 12], [-17, -31, 0.7, 11]], z: 5, ring: 3.2 }, HA[1], HA[2]].map((q) => ({ p: q.p, z: q.z, ring: q.ring })) }) };
    P.dragon_statue = (b, o, f) => {   // 59 x 85
        const im = once('statue', () => {
            ROCK.M = mats({ main: SLAB.map((c) => mix(c, '#8a88a0', 0.12)), belly: SLAB.slice(1).concat('#cfcad8'), horn: '#a29cb0', claw: '#b8b2c4', mem: '#54506a', bone: '#6c6880', spine: '#8a869a', teeth: '#c8c4d2', eye: FIRE }); const S = SK.adult, L = { nh: { x: 10, up: 0, a: 0 }, fh: { x: 10, up: 0, a: 0 }, nf: { x: 25, up: 0, a: 0 }, ff: { x: 25, up: 0, a: 0 } };
            return Object.assign(D.rig(ROCK, { y: -8, pit: 0.42, leg: L, hd: [-10, -9], ha: 0.06, jaw: 0, tl: 0, tw: [0, 0], br: 0, wing: [14, 66, 6, 74, 26, 76, 0.66, 30, 22, 1.0, 32, -40, 1.1, 36, -74, 1.0], spread: 1, wf: 1, air: 0 }, 'front'), {});
        });
        const hau = once('haunch', () => { const B = new Scene(70, 50, 35, 40, 1); [-1, 1].forEach((s) => { const id = 5 + s; B.chain([[s * 10, -17, 4, 6], [s * 14.4, -12, 6, 7.4], [s * 15, -7, 6, 6]], { m: 'main', scale: 4, id }); B.chain([[s * 15, -5, 8, 3.6], [s * 15.6, -2.4, 11, 3.4]], { m: 'main', id: 9 + s }); for (let i = -1; i < 2; i++) { B.chain([[s * 15.6 + i * 2.8, -2.4, 13, 1.8], [s * 15.6 + i * 3.2, -1.4, 14, 1.6]], { m: 'main' }); B.chain([[s * 15.6 + i * 3.3, -0.8, 15, 1.1], [s * 15.6 + i * 3.7, 1.2, 15, 0.5]], { m: 'claw' }); } }); return B.finish(ROCK.M, 1); });
        slab(b, 3, 74, 53, 3, 8, SLAB, 3); slab(b, 6, 68, 47, 4, 3, SLAB, 8); plate(b, 29.5, 79, 13); paint(b, im, 29, 71); paint(b, hau, 29, 71); const p = pulse(f, 8); [-1, 1].forEach((s) => { b.set(29 + s * 3, 32, FIRE[p > 0.6 ? 7 : p > 0.3 ? 5 : 3]); });
    };

    /* ninho de galhos e ossos com três ovos escamados; o do meio já rachou e a brasa aparece */
    P.dragon_eggs = (b, o, f) => {   // 58 x 38
        const im = once('nest', () => {
            const B = new Scene(80, 60, 40, 50, 1), S = (a, r) => [cos(a) * 25 * r, -8 + sin(a) * 8 * r];
            for (let y = -14; y < 0; y++) for (let x = -22; x < 23; x++) if ((x / 22) ** 2 + ((y + 8) / 6) ** 2 < 1) B.put(x, y, -8, 1.4 + (h2(x >> 1, y, 3) > 0.7 ? 1 : 0), B.mat('dirt'), 900);
            for (let i = 0; i < 84; i++) { const a = i / 84 * TAU + h2(i, 3, 1) * 0.3, fr = max(0, sin(a)), q = S(a, 0.84 + h2(i, 5, 1) * 0.24), r = S(a + 0.3 + h2(i, 7, 1) * 0.3, 0.8 + h2(i, 9, 1) * 0.3), z = sin(a) * 16 + h2(i, 1, 2) * 3, bn = i % 11 === 3; q[1] -= fr * (i % 4) * 1.4 - 1; r[1] -= fr * ((i + 1) % 4) * 1.2 - 1; B.chain([[q[0], q[1] - 1.5, z, bn ? 1.4 : 1.1], [r[0], r[1] - 1.5 - h2(i, 2, 2) * 2, z, bn ? 1.5 : 0.8]], { m: bn ? 'bone' : i % 3 ? 'twig' : 'twig2' }); }
            [[-12.6, 0, 'e1', -0.16], [12.6, 0, 'e3', 0.18], [0, -2, 'e2', 0]].forEach((e, i) => { const c = cos(e[3]), s = sin(e[3]), T = (u) => [e[0] - s * u, e[1] - 7 - c * u, i === 2 ? 2 : 0]; B.chain([[...T(1), 6.4], [...T(4.4), 7.4], [...T(9), 6.4], [...T(13), 3.9]], { m: e[2], scale: 4.4, id: 700 + i }); });
            return B.finish(bm({ dirt: '#4a3440', twig: '#8a6644', twig2: '#5e4434', e1: '#b83248', e2: '#c88a24', e3: '#2f8aa8' }), 1);
        });
        paint(b, im, 29, 37); const p = pulse(f, 8), C = FIRE; [[27, 11], [28, 12], [27, 13], [28, 14], [29, 15], [30, 15], [31, 14], [29, 16], [29, 17], [28, 18]].forEach((q, i) => b.set(q[0], q[1], C[clamp(3 + rnd(p * 3) - (i > 6 ? 1 : 0), 0, 7)])); if (p > 0.6) [[26, 12], [30, 16], [28, 17]].forEach((q) => b.set(q[0], q[1], C[3]));
        spark(b, f, 8, [[14, 14], [40, 13]], 0.3);
    };
    /* ossada: crânio, espinha, costelas em arco, a mão da asa e a cauda */
    P.dragon_bones = (b) => {   // 75 x 37
        const im = once('bones', () => {
            const B = new Scene(110, 70, 55, 56, 1), V = [[-35, -2, 0, 1], [-28, -3.4, 0, 1.5], [-20, -6, 0, 2.1], [-10, -10, 0, 2.6], [0, -12, 0, 2.8], [9, -10, 0, 2.5], [15, -7.4, 0, 2.2]], S = B.chain(V, { m: 'bone', fn: (e) => e.tone + (e.s % 4 < 1.1 ? -2 : 0.5) });
            B.spines(S, 0.12, 0.9, () => 4, (u) => 2 + 2.6 * sin(u * PI), { m: 'bone', w: 0.3, lean: 0.5 });
            [-13, -8, -3, 2, 7].forEach((x, i) => { const h = 12.4 - abs(i - 2.4) * 1.5, y = -9 - (i === 0 ? 0 : 2.4) + (i === 4 ? 2 : 0); [[-5, 1.4, 1.2], [5, 0, 1.6]].forEach((q, n) => { const s = n ? 1 : -1; if (!n && i === 1) return; B.chain([[x, y, 1 * s, q[2]], [x - 4.6 - n, y - 3 + n * 6.4, 6 * s, q[2]], [x - 4 - n, y + h * (n ? 0.86 : 0.62), 8 * s, q[2] * 0.9], [x + 1.6, y + h * (n ? 1 : 0.7), 7 * s, 0.6]], { m: 'bone', dark: n ? 0 : 1.7 }); }); });   // costelas: as de longe mais escuras
            [[[-18, -7], [-25, -20], [-14, -25]], [[-14, -25], [-29, -26], [-38, -18]], [[-14, -25], [-27, -32], [-38, -30]], [[-14, -25], [-22, -34], [-31, -37]]].forEach((q, i) => B.chain([[q[0][0], q[0][1], -14, i ? 1 : 1.9], [q[1][0], q[1][1], -14, i ? 0.8 : 1.5], [q[2][0], q[2][1], -14, i ? 0.5 : 1.8]], { m: 'bone', dark: 1.3 }));   // asa caída
            B.chain([[-16, -5, 9, 2.4], [-11, -1.8, 11, 1.7], [-7, -1, 11, 1.8]], { m: 'bone' }); [[-1, 1.4], [0.6, 0.2], [2, -1]].forEach((q) => B.chain([[-7, -1 + q[0] * 0.3, 12, 1], [-3, q[1] - 0.8, 12, 0.8], [-0.6, q[1] + 0.2, 12, 0.4]], { m: 'bone' }));
            skullSide(B, 20, -8.6, { k: 0.72, an: 0.16, jaw: 0.2, brow: 0.6, miss: [2], horns: [{ p: [[0, -7, 3, 3.4], [-9, -13, 2.6, 8], [-19, -15, 1.7, 13], [-28, -11, 0.6, 16]], z: 5 }, { p: [[-3, -1, 2.2, 5.6], [-11, -1, 1.7, 12], [-18, 2, 0.6, 17]], z: 4 }] });
            return B.finish(bm({ horn: '#7a6450' }), 1);
        }); paint(b, im, 38, 33, true); [[6, 35], [25, 36], [48, 36], [66, 35]].forEach((p, i) => { for (let j = 0; j < 4 + (i & 1); j++) b.set(p[0] + j, p[1], BONE[3 + (j & 1)]); });
    };
    /* braseiro: três patas de dragão seguram a bacia; na frente, uma carranca com a argola na boca */
    P.dragon_brazier = (b, o, f) => {   // 26 x 42
        const im = once('brazier', () => {
            const B = new Scene(50, 60, 25, 52, 1); [[-9.6, 0, 4], [9.6, 0, 4], [0, 1, 9]].forEach((l) => { B.chain([[l[0] * 0.5, -17, l[2], 2.6], [l[0] * 0.95, -11, l[2] + 1, 2.2], [l[0] * 0.7, -6, l[2], 1.7], [l[0], -2, l[2] + 2, 2.2]], { m: 'iron', scale: 3.4 }); for (let i = -1; i < 2; i++) B.chain([[l[0] + i * 2, -1.8, l[2] + 4, 1.1], [l[0] + i * 2.8, 0, l[2] + 4, 0.5]], { m: 'gold' }); });
            const R = (y) => 11.6 * Math.sqrt(max(0, 1 - Math.pow((y + 27) / 12.4, 2))); for (let y = -27; y < -14; y++) { const r = R(y); for (let x = -Math.ceil(r); x < r; x++) { const u = (x + 0.5) / r; if (abs(u) < 1) B.put(x, y, 12, 5.4 - (u + 1) * 1.7 - (y + 27) * 0.09 + (abs(u) > 0.9 ? -0.8 : 0), B.mat('iron'), 800); } }
            for (let x = -13; x < 13; x++) for (let y = -30; y < -26; y++) B.put(x, y, 14, y === -30 ? 6 : y === -27 ? 1.6 : 4 - (x + 13) * 0.06, B.mat('gold'), 801);
            [-11, -6.6, 6.6, 11].forEach((x) => B.chain([[x, -27, 15, 1.5], [x * 1.04, -23.6, 15, 0.5]], { m: 'bone' })); const H = B.local(0, -21.6, 0, 0.62, 20); H.poly([[-9, -4], [-5, -9], [5, -9], [9, -4], [9, 2], [5, 7], [5, 15], [-5, 15], [-5, 7], [-9, 2]], 'gold', (x, y) => 5.4 - (x + 4) * 0.4 - (y + 28) * 0.1, 1); [-1, 1].forEach((s) => H.poly([[s * 5, -8], [s * 9, -3], [s * 15, -11]], 'gold', s < 0 ? 6 : 4, 0.9)); [-1, 1].forEach((s) => H.poly([[s * 1.6, -3], [s * 8, -4.4], [s * 7, 0.8], [s * 2, 1]], 'hole', 0.6, 1.4));
            return B.finish(bm({ iron: '#5a5468' }), 1);
        }); fire(b, 12.6, 12, 10, 17, f / 6, FIRE); paint(b, im, 13, 41); const p = pulse(f, 6); [10, 15].forEach((x) => b.set(x, 18, FIRE[p > 0.5 ? 5 : 3])); [[5, 11], [9, 11], [13, 11], [17, 11], [20, 11]].forEach((q, i) => b.set(q[0], q[1], FIRE[2 + ((i + f) % 3)]));
    };
    /* troféu do castelo: a cabeça inteira do dragão que o herói caçou, num escudo de madeira com ferragem dourada */
    P.trophy_head = (b) => {   // 23 x 22
        const im = once('trophy', () => { const B = new Scene(60, 60, 30, 30, 1), C = { M: mats({ main: '#3f8a48', belly: '#c8b878', horn: '#e6d8b4', spine: '#2c5a34', mem: '#2c5a34' }), head: { t: 'adult', k: 0.92, sn: 0.8, fw: 1.08, brow: 1.6, nose: 3.4, eye: ['#ffc83a', '#fff6b0', '#2a0c0c', '#e8901a'], beard: [], horns: [{ p: [[0, -7, 2.8, 4], [-4, -12, 2.4, 9], [-8, -18, 1.6, 13], [-12, -24, 0.6, 14]], z: 5 }, { p: [[-1, 3, 1.6, 7], [-2, 3, 1.2, 11], [-4, 0, 0.5, 15]], z: 3, ring: 0, m: 'spine' }] } }; B.chain([[0, 2, 0, 7], [0, -1, 5, 6.4]], { m: 'main', scale: 4 }); HEAD.adult(B, [0, -1, 6], { ha: 0, jaw: 0.28, tw: [0, 0], pit: 0 }, C, 'front'); return B.finish(C.M, 1); });
        for (let y = 0; y < 23; y++) { const w = y < 11 ? 11 : 11 * Math.pow(1 - (y - 11) / 12.4, 0.62); for (let x = -12; x < 12; x++) { if (abs(x + 0.5) > w) continue; const e = w - abs(x + 0.5), g = e < 1.4 || y < 1; b.set(11 + x + 1, y, g ? GOLD[x < 0 ? 5 : 3] : ['#4a2a18', '#6a3f22', '#85522c', '#a26a3a'][clamp((x < -3 ? 3 : x < 4 ? 2 : 1) - ((x + 20) % 5 === 0 ? 1 : 0) - (h2(x, y >> 2, 3) > 0.8 ? 1 : 0), 0, 3)]); } }
        paint(b, im, 11.6, 8);
    };
    /* murais do porão: afresco em pedra, com as cores gastas */
    const frame = (b) => { for (let y = 0; y < 36; y++) for (let x = 0; x < 75; x++) { const e = min(x, y, 74 - x, 35 - y); if (e < 3) b.set(x, y, SLAB[e === 0 ? (y === 0 || x === 0 ? 6 : 2) : e === 1 ? (h2(x >> 1, y >> 1, 4) > 0.8 ? 3 : 4) : (y < 3 || x < 3 ? 1 : 5)]); } [[2, 2], [71, 2], [2, 32], [71, 32]].forEach((p) => { b.set(p[0], p[1], GOLD[6]); b.set(p[0] + 1, p[1], GOLD[4]); b.set(p[0], p[1] + 1, GOLD[4]); b.set(p[0] + 1, p[1] + 1, GOLD[2]); }); };
    const clip = (b) => { const c = Object.create(b); c.set = (x, y, v) => { if (x >= 3 && x < 72 && y >= 3 && y < 33) b.set(x, y, v); }; return c; };
    const worn = (b, s) => { for (let y = 3; y < 33; y++) for (let x = 3; x < 72; x++) { const n = h2(x >> 1, y >> 1, s), c = b.get(x, y); if (c && n > 0.86) b.set(x, y, mix(c, '#6a6070', 0.28)); else if (c && n < 0.05) b.set(x, y, mix(c, '#fff2d0', 0.18)); } [[10, 3, 15, 9, 12, 16], [50, 32, 54, 26, 51, 21, 55, 17], [69, 6, 64, 10, 66, 16], [30, 3, 28, 7]].forEach((l) => { for (let i = 0; i + 3 < l.length; i += 2) b.line(l[i], l[i + 1], l[i + 2], l[i + 3], '#241a24'); }); };
    const person = (b, x, y, s, C) => { b.map(['.hhh.', '.hff.', '.hff.', 'ccccc', 'cccca', 'ccccA', 'cccc.', 'ccccc', 'cccccc'], x - (s < 0 ? 3 : 2), y - 9, C, s < 0); };
    const flat = (c, d) => { const R = ramp(c); return R.map((q) => mix(q, d || c, 0.35)); };
    const little = (id, over, pose, f, view, k, col) => { const C = Object.assign(Object.create(KIN[id]), { k, W: 120, H: 100, ox: 60, oy: 60, scale: 0, torn: 0 }, over), S = SK[C.sk]; C.M = mats(col); return D.rig(C, Object.assign(POSE[pose](C, S, f)), view); };
    const MURAL = [
        (b) => {   // o primeiro dragão atravessa o pôr do sol
            for (let y = 3; y < 33; y++) for (let x = 3; x < 72; x++) { const d = hyp(x - 37, y - 15), q = clamp(flo((y - 3) / 5.2 + (h2(x, y, 2) > 0.7 ? 0.6 : 0)), 0, 5); b.set(x, y, d < 11 ? '#fff0b0' : d < 12.6 ? '#ffd880' : d < 15 ? '#f6b860' : ['#a8443a', '#c0583c', '#d47040', '#e28a4a', '#eca45a', '#f2bc70'][q]); }
            const M = (h, c, l) => { for (let x = 3; x < 72; x++) { const y = rnd(h(x)); for (let j = y; j < 33; j++) b.set(x, j, j === y ? l : c); } }; M((x) => 23 - 5 * abs(sin(x * 0.11 + 0.6)) - 2 * abs(sin(x * 0.31)), '#8a3c34', '#b4543c'); M((x) => 29 - 5 * abs(sin(x * 0.075 + 2)) - 1.6 * abs(sin(x * 0.4)), '#4e2428', '#74363a');
            const im = once('m1', () => little('ancestral', { nr: 0.9 }, 'fly', 0.3, 'front', 0.32, { main: flat('#3c1c24'), belly: flat('#7a3a30'), horn: '#1c0c14', claw: '#1c0c14', mem: flat('#6e2c34'), bone: '#1c0c14', spine: '#1c0c14' })); paint(clip(b), im, 37, 30);
            [[12, 9], [16, 7], [60, 8], [64, 11]].forEach((q) => { b.set(q[0], q[1], '#3a1a22'); b.set(q[0] - 1, q[1] - 1, '#3a1a22'); b.set(q[0] + 1, q[1] - 1, '#3a1a22'); });   // aves fugindo
        },
        (b) => {   // o pacto do fogo: dois guardiões e o dragão que saiu do escuro
            for (let y = 3; y < 33; y++) for (let x = 3; x < 72; x++) { const d = hyp(x - 37, (y - 24) * 1.2) + h2(x >> 1, y >> 1, 3) * 3; b.set(x, y, y > 27 ? (d < 14 ? '#8a3c30' : d < 24 ? '#64283080'.slice(0, 7) : '#46202a') : d < 11 ? '#7a3440' : d < 18 ? '#5c2c44' : d < 27 ? '#46264a' : '#321e3e'); }
            const im = once('m2', () => { const B = new Scene(90, 70, 45, 30, 1), C = { M: mats({ main: flat('#8a3034'), belly: flat('#b86a4a'), horn: '#c8b088', spine: '#4a1c24', mem: '#4a1c24' }), head: Object.assign({}, KIN.ancestral.head, { k: 0.86, horns: [LANCE[0], LANCE[1], HA[2]].map((q) => ({ p: q.p.map((v) => [v[0], v[1] * 0.5, v[2] * 0.72, v[3] * 1.1]), z: q.z, ring: q.ring })) }) }; B.chain([[0, 24, -9, 12], [0, 10, -4, 9], [0, 0, 0, 7]], { m: 'main', scale: 4, dark: 1.4 }); HEAD.adult(B, [0, 0, 6], { ha: 0, jaw: 0, tw: [0, 0], pit: 0 }, C, 'front'); return B.finish(C.M, 1); }); paint(clip(b), im, 37, 14);
            for (let i = -7; i < 8; i++) { b.set(37 + i, 30, i & 1 ? '#7a6a5e' : '#97867a'); b.set(37 + i, 31, '#4e423e'); } fire(clip(b), 37, 29, 6, 11, 0.2, FIRE); person(b, 17, 31, 1, { h: '#5a3a26', f: '#eac49a', c: '#c8a868', a: '#eac49a', A: '#ffb52e' }); person(b, 58, 31, -1, { h: '#8a8a98', f: '#d8a880', c: '#8ab0a0', a: '#d8a880', A: '#ffb52e' });
        },
        (b) => {   // a ascensão: quem bebeu o sangue antigo abre as asas
            for (let y = 3; y < 33; y++) for (let x = 3; x < 72; x++) { const d = hyp(x - 37, y - 15), a = Math.atan2(y - 15, x - 37), r = d < 30 && sin(a * 9 + 0.6) > 0.35; b.set(x, y, d < 7 ? '#ffe69a' : d < 11 ? '#e8b85a' : d < 16 ? (r ? '#b88a4a' : '#7a7058') : r && d < 27 ? '#4e6a68' : y > 27 ? '#1c3238' : d < 24 ? '#2c505a' : '#203e4c'); }
            const im = once('m3', () => { const B = new Scene(90, 70, 45, 40, 0.84), C = { M: mats({ main: '#b03c30', belly: '#dca040', horn: '#efe0b8', mem: flat('#c04a34'), bone: '#8a2c28', spine: '#efe0b8' }), k: 1 }, w = flap(); function flap() { return [8, 34, -6, 22, 0, 12, 1.05, 20, -18, 1.05, 30, -46, 0.95, 40, -72, 0.8]; }
                [-1, 1].forEach((s) => B.wing(Object.assign(wingPts('front', [0, s * 2, 19], [0, s * 2, 7], s, 25, w), { z: -8, m: 'mem', b: 'bone', r: 1.7, claw: 2.4, sag: 0.2, bow: -0.08 * s }))); [-1, 1].forEach((s) => { B.chain([[s * 2, -9, 1, 2.2], [s * 3, -4, 2, 1.7], [s * 2.6, 0.4, 2, 1.5]], { m: 'main' }); B.chain([[s * 4, -18, 3, 1.9], [s * 7.6, -15, 4, 1.5], [s * 9.6, -19, 5, 1.4]], { m: 'main' }); });
                B.chain([[0, -9, 3, 3.4], [0, -14, 4, 3.8], [0, -18, 3, 4.2]], { m: 'main', fn: (e) => (abs(e.x + 0.5) < 2.4 ? { m: 'belly', tone: e.tone + (e.y % 3 === 0 ? -1.6 : 0.4) } : null) }); B.chain([[0, -22, 5, 2.8], [0, -25.6, 6, 3]], { m: 'main' }); [-1, 1].forEach((s) => { B.chain([[s * 1.8, -27, 7, 1.2], [s * 4.4, -30, 7, 0.9], [s * 5, -33, 7, 0.4]], { m: 'horn', ring: 0 }); B.dot(s * 1.4 + 0.5, -25, '#fff6b0'); }); B.chain([[1, -7, -3, 1.6], [6, -1, -3, 1.2], [12, -1, -3, 0.5]], { m: 'main' }); return B.finish(C.M, 1); }); paint(clip(b), im, 37, 31);
            [[11, 1], [20, 1], [54, -1], [63, -1]].forEach((q, i) => person(b, q[0], 32 + (i === 1 || i === 2 ? 0 : 0), q[1], { h: ['#4a4650', '#7a5a3a', '#8a8894', '#3a3038'][i], f: '#c8a890', c: ['#6a8a90', '#5a7a88', '#6a8a90', '#587078'][i], a: '#c8a890', A: '#c8a890' }));
        }];
    P.dragon_mural = (b, o) => { const i = ((o.v || 1) - 1 + 300) % 3, t = once('mural' + i, () => { const q = new PX.Buf(75, 36); MURAL[i](clip(q)); worn(q, 5 + i); frame(q); return q; }); for (let y = 0; y < 36; y++) for (let x = 0; x < 75; x++) b.set(x, y, t.get(x, y)); };
    /* altar: a caveira do primeiro dragão, os dois chifres em arco e o coração que ainda bate */
    P.dragon_altar = (b, o, f) => {   // 75 x 65
        const im = once('altar', () => {
            const B = new Scene(110, 100, 55, 80, 1); [-1, 1].forEach((s) => B.chain([[s * 9, -15, -4, 6], [s * 18, -20, -3, 5.6], [s * 25, -31, -2, 4.6], [s * 24, -46, -1, 3.2], [s * 17, -58, 0, 1.8], [s * 10, -63, 0, 0.6]], { m: 'horn', fn: (e) => e.tone - (e.s % 5 < 1.2 ? 1.3 : 0) + pore(e.x, e.y, 6) * 0.6 }));
            const e = skullFront(B, 0, -23, { k: 1.06, sn: 0.62, w: 1.1, brow: 1.4, fang: 1, horns: [{ p: [[-2, 5, 2, 8], [-4, 6, 1.5, 14], [-7, 3, 0.5, 18]], z: 3, ring: 0 }] }); return Object.assign(B.finish(bm({ horn: '#a08460' }), 1), { e });
        }), p = pulse(f, 12), P7 = (q) => FIRE[clamp(rnd(1.4 + q * 4.6), 0, 7)];
        slab(b, 3, 51, 69, 2, 11, SLAB, 3); slab(b, 9, 45, 57, 2, 5, SLAB, 8);
        const RN = ['#.#', '.##', '##.', '#..'], R2 = ['.#.', '##.', '.#.', '###']; for (let i = 0; i < 6; i++) { const q = 0.5 + 0.5 * sin(f / 12 * TAU - i * 0.9); (i & 1 ? RN : R2).forEach((r, y) => { for (let x = 0; x < 3; x++) if (r[x] === '#') b.set(12 + i * 10 + x, 56 + y, P7(q)); }); }
        paint(b, im, 37, 59); [[6, 0], [69, 0.5]].forEach((c) => { const x = c[0]; for (let y = 40; y < 53; y++) for (let i = -3; i < 3; i++) b.set(x + i, y, SLAB[clamp(5 - i - (y % 4 === 0 ? 1 : 0), 1, 7)]); for (let j = 0; j < 5; j++) for (let i = -6 + (j >> 1); i < 6 - (j >> 1); i++) b.set(x + i, 36 + j, GOLD[clamp(5 - flo((i + 6) / 3) + (j === 0 ? 1 : j === 4 ? -2 : 0), 1, 7)]); fire(b, x - 0.5, 35, 4, 11, (f / 12 * 2 + c[1]) % 1, FIRE); });
        im.e.forEach((e) => ember(b, 37 + e[0], 59 + e[1], p, FIRE));
        const by = 13 + rnd(sin(f / 12 * TAU) * 1.4), k = f % 6 < 2 ? 1.1 : 1, H = once('heart' + k, () => { const B = new Scene(30, 30, 15, 15, k); B.chain([[-3.4, -3, 0, 3.6], [-2, 0.6, 1, 4], [0.4, 6.6, 1, 0.8]], { m: 'heart', id: 1, scale: 3.4 }); B.chain([[3.2, -3.4, 0, 3.8], [1.8, 0.6, 1, 4], [0.4, 6.6, 1, 0.8]], { m: 'heart', id: 1, scale: 3.4 }); B.chain([[-1.4, -5, -1, 1.6], [-2, -8.4, -1, 1.3]], { m: 'vein' }); B.chain([[2, -6, -1, 1.5], [4, -8.8, -1, 1.1]], { m: 'vein' }); return B.finish(bm({ heart: '#d83420', vein: '#7a1c2c' }), 1); });
        paint(b, H, 37, by); [[-2, -2], [-1, 0], [-2, 2], [3, -2], [2, 0], [3, 2]].forEach((q) => b.set(37 + q[0], by + q[1], FIRE[k > 1 ? 6 : 4])); for (let i = 0; i < 5; i++) { const u = (f / 12 + i / 5) % 1; if (u < 0.8) b.set(rnd(37 + sin(i * 2.6 + u * 4) * 9), rnd(by + 8 - u * 22), FIRE[u < 0.4 ? 5 : 3]); }
    };
    PX.DragonArt.kit = { slab, plate, spark, pulse, ember, fire, hx, MARB, SLAB, little };
    /* peça esticada no editor: pinta no tamanho de sempre e amplia sem borrar */
    const BASE = { dragon_skull: [88, 66], relic_fang: [38, 66], relic_wing: [95, 79], dragon_statue: [59, 85], dragon_eggs: [58, 38], dragon_bones: [75, 37], dragon_brazier: [26, 42], trophy_head: [23, 22], dragon_mural: [75, 37], dragon_altar: [75, 65] };
    Object.keys(P).forEach((k) => { const fn = P[k], [bw, bh] = BASE[k], M = 12; P[k] = (b, o, f, z, w, h) => {
        if (!w || (abs(w - bw) < 2 && abs(h - bh) < 2)) return fn(b, o, f); const t = new PX.Buf(bw + M * 2, bh + M * 2), q = Object.create(t); q.set = (x, y, c) => t.set(rnd(x) + M, rnd(y) + M, c); q.get = (x, y) => t.get(rnd(x) + M, rnd(y) + M); fn(q, o, f);
        const kx = w / bw, ky = h / bh; for (let y = -8; y < h + 8; y++) for (let x = -8; x < w + 8; x++) { const c = t.get(flo((x + 0.5) / kx) + M, flo((y + 0.5) / ky) + M); if (c) b.set(x, y, c); } }; });
    PX.Decor.add(P, { native: Object.keys(P), flat: ['trophy_head', 'dragon_mural'], slim: { relic_wing: 0.6, dragon_statue: 0.95 } });

    /* ---------- a caveira na boca da gruta do vulcão (pixelscene.js pede por ela) ---------- */
    PX.DragonArt.gate = (b, cx, y, k, eye) => { const im = once('gate', () => { const B = new Scene(130, 80, 65, 30, 1), e = skullFront(B, 0, 0, { k: 1.42, sn: 0.6, w: 1.1, brow: 1.6, fang: 1.2, horns: [{ p: [[0, -7, 3.6, 5], [-4, -14, 3.2, 12], [-10, -20, 2.4, 20], [-18, -26, 0.7, 30]], z: 5 }] }); return Object.assign(B.finish(bm({ horn: '#6a4c3c' }), 1), { e }); }); paint(b, im, cx, y + 12); im.e.forEach((e) => ember(b, cx + e[0], y + 12 + e[1], eye[0] === '#ff7a1e' ? 0.8 : 0.3, FIRE)); };

    /* ---------- A Queda do Dragão: Kharzul novo, no mesmo quadro ---------- */
    const Art = root.Art, old = Art && Art.D && Art.D.kingdom_painting;
    if (old) Art.D.kingdom_painting = Object.assign(function (g, t, o) {
        old(g, t, o); if (((o && o.v ? o.v : 1) - 1) % 8 !== 3 || !PX.on || !PX.on()) return;
        const cv = once('queda', () => { const b = new PX.Buf(37, 22); queda(b); return b.canvas(); }); g.save(); g.imageSmoothingEnabled = false; g.drawImage(cv, 6, 6, 74, 44); g.restore();
    }, old);
    function queda(b) {   // só o lado do dragão; o herói e o fogo continuam os de castleart.js
        for (let x = 19; x < 37; x++) for (let y = 0; y < 22; y++) { const h = 15 - 2.4 * abs(sin(x * 0.3)); b.set(x, y, y >= 19 ? (y === 19 ? '#7a4c40' : '#4c2e2c') : y > h ? (y - h < 1.2 ? '#e0a070' : '#c8845a') : ['#eea04c', '#f4b45e', '#fac874', '#ffdc92', '#ffe8ae'][clamp(flo(y / 3.2), 0, 4)]); }
        const im = once('q', () => { const B = new Scene(60, 50, 24, 26, 1), k = KIN.kharzul, C = { M: k.mat('#2a2440', '#b04bff'), k: 1, head: Object.assign({}, k.head, { k: 0.4, horns: HK.slice(0, 3).map((q) => ({ p: q.p.map((v) => [v[0] * 0.8, v[1], v[2] * 1.25, v[3]]), z: q.z, ring: 0 })) }) };
            B.wing({ S: [-6, 3], E: [-9, -6], W: [-3, -13], T: [[-14, -21], [-20, -12], [-19, -3], [-15, 5]], H: [-11, 8], z: -8, m: 'mem', b: 'bone', r: 1.3, claw: 2, sag: 0.2, bow: 0.1 }); B.chain([[-13, 16, 0, 7], [-9, 9, 1, 6], [-5, 2, 2, 4], [-3.4, -4, 3, 3], [-1, -7, 4, 2.6]], { m: 'main', belly: 'belly', bw: 0.4, plate: 2.4 }); HEAD.adult(B, [0, -7.6, 4], { ha: 0.05, jaw: 0.8, tw: [0, 0], pit: 0 }, C, 'side'); return B.finish(C.M); });
        const c = Object.create(b); c.set = (x, y, v) => { if (x > 17) b.set(x, y, v); }; paint(c, im, 31, 13, true);
    }
    /* ---------- troféu da casa (housefurn.js pede por ele): o Dragão Ancestral, com o chifre quebrado ---------- */
    PX.DragonArt.bust = (g) => { if (!PX.on || !PX.on()) return false; const cv = once('bust', () => { const B = new Scene(64, 90, 32, 70, 1), a = KIN.ancestral, C = { M: a.mat('#9c1c1c', '#f3a33a'), k: 1, head: Object.assign({}, a.head, { k: 0.82, beard: [], horns: [{ p: [[0, -7, 3, 4], [-5, -13, 2.7, 9], [-10, -21, 2.4, 13], [-15, -29, 0.8, 14]], z: 5 }, { p: [[-3, -2, 2.6, 5.6], [-7, -4, 2, 12], [-11, -8, 0.6, 17]], near: [[-3, -2, 2.6, 5.6], [-6, -3.6, 2.4, 10], [-7, -4, 2.1, 12]], z: 4.4 }] }) }; B.chain([[0, -5, 0, 9.4], [0, -10, 1, 7.4], [0, -18, 3, 5]], { m: 'main', scale: 4.4, fn: (e) => (abs(e.x + 0.5) < e.r * 0.5 ? { m: 'belly', tone: e.tone + 0.6 - (((e.y % 4) + 4) % 4 === 0 ? 1.6 : 0) } : null) }); B.chain([[-9, -3.4, 6, 1.6], [0, -1.6, 10, 1.8], [9, -3.4, 6, 1.6]], { m: 'gold' }); C.M.gold = GOLD; HEAD.adult(B, [0, -19, 6], { ha: -0.1, jaw: 0.24, tw: [0, 0], pit: 0 }, C, 'front'); const im = B.finish(C.M); return { c: K.toCanvas(im), x: im.fx, y: im.fy }; }); g.imageSmoothingEnabled = false; g.drawImage(cv.c, -cv.x * 2, -cv.y * 2 - 8, cv.c.width * 2, cv.c.height * 2); return true; };

    /* ---------- itens da mochila (32 x 32) ---------- */
    const icon = (w, h, ox, oy, k, M, fn) => { const B = new Scene(w, h, ox, oy, k); fn(B); const b = new PX.Buf(32, 32); paint(b, B.finish(M, 1), ox, oy); return b.outline().canvas(); };
    const ICON = {
        'Dragon Scale': () => icon(32, 32, 16, 16, 1, mats({ main: '#c8281c', gold: '#e8a43a' }), (B) => {   // escama grossa: quilha no meio, anéis de crescimento e borda queimada
            const w = (v) => (v < 0.3 ? 12.6 * Math.sqrt(v / 0.3) : 12.6 * Math.pow(1 - (v - 0.3) / 0.7, 0.62)); for (let y = -15; y < 15; y++) { const v = (y + 15) / 30, W = w(v + 0.01); for (let x = -13; x < 13; x++) { const u = (x + 0.5) / W; if (abs(u) > 1) continue; const d = max(abs(u), 1 - (1 - v) * 1.5), g = hyp(u * 0.9, v - 0.1) * 5; let t = 5.4 - (u + 1) * 1.7 + (abs(x + 0.5) < 1 ? 1.6 : 0) - (g % 1 < 0.22 ? 1.4 : 0) + (v < 0.12 ? 0.8 : 0); B.put(x, y, 0, clamp(t, 0.4, 7.9), B.mat(v > 0.86 || abs(u) > 0.88 ? 'gold' : 'main'), 1); } } }),
        'Dragon Bones': () => icon(40, 40, 16, 13, 0.62, bm({ horn: '#8a7058' }), (B) => {   // caveira sobre dois ossos cruzados
            [-1, 1].forEach((s) => { B.chain([[-s * 17, 24, -8, 3], [0, 12, -8, 2.8], [s * 17, 0, -8, 3]], { m: 'bone' }); [[-s * 19, 21], [-s * 16, 27], [s * 19, 3], [s * 16, -3]].forEach((p) => B.chain([[p[0], p[1], -7, 3.4], [p[0], p[1] + 0.5, -7, 3.4]], { m: 'bone' })); });
            skullFront(B, 0, 2, { k: 1, sn: 0.8, w: 1.1, brow: 1, horns: [{ p: [[0, -7, 3, 5], [-5, -12, 2.6, 13], [-9, -18, 0.8, 19]], z: 5, ring: 0 }] }); })
    };
    ICON.presa_kharzul = () => icon(32, 32, 16, 16, 1, bm({ grip: '#4a2a44', soul: VIO, wing: '#8a2c78' }), (B) => {   // a presa virou lâmina; a guarda são duas asas
        B.chain([[-5, 5, 0, 4], [0, 1.6, 0, 3.9], [6, -4.4, 0, 3], [10.6, -10.4, 0, 1.8], [13.4, -14.6, 0, 0.5]], { m: 'bone', fn: (e) => e.tone + 0.6 - (abs(e.v * 5 - 1.4) < 0.4 && e.f < 0.8 ? 1.4 : 0) }); [0, 1].forEach((i) => { const T = (p) => p.map((q) => (i ? [q[1] * -1 - 0, q[0] * -1] : q)), W = [[-4, 5], [-8.4, 1.4], [-10.4, -4.6], [-7.4, -3.4], [-6.4, -6.6], [-4.4, -3.6], [-2, 1]]; B.poly(T(W), 8, 'wing', (x, y) => (i ? 3.4 : 5) + (((i ? -y : x) + 20) % 3.4 < 0.9 ? -1.2 : 0)); B.chain(T([[-5, 5], [-8.6, 1.4], [-10.6, -5]]).map((q) => [q[0], q[1], 9, 0.9]), { m: 'gold' }); });
        B.chain([[-6, 6, 3, 1.9], [-12, 12, 3, 1.7]], { m: 'grip', ring: 2.4 }); B.chain([[-5.6, 5.6, 6, 2.4], [-5.4, 5.4, 6, 2.3]], { m: 'gold' }); B.chain([[-13, 13, 6, 2.1], [-13.2, 13.2, 6, 2]], { m: 'gold' }); B.dot(-5, 5, '#ffffff'); B.dot(-6, 5, VIO[4]); B.dot(-5, 6, VIO[3]); B.dot(-6, 6, VIO[2]); });
    ICON.asa_kharzul = () => icon(32, 32, 16, 16, 1, bm({ mem: '#a8389a', wb: '#3a2850', claw: BONE, cloth: '#4a2c66' }), (B) => {   // manto: duas asas dobradas presas por uma gola de garras
        B.poly([[-7, -10], [7, -10], [9, 12], [0, 15], [-9, 12]], -6, 'cloth', (x) => 5 - (x + 8) * 0.14 - (abs(x) % 4 < 1 ? 1.4 : 0));
        [-1, 1].forEach((s) => { const F = [[13.6, 8], [10.4, 12.6], [6.4, 11], [3, 14]], K0 = [11, -12]; F.concat([[1.4, 3]]).slice(1).forEach((q, i) => { const p = F[i], m = [lerp((p[0] + q[0]) / 2, K0[0], 0.14), lerp((p[1] + q[1]) / 2, K0[1], 0.14)]; B.poly([K0, p, m, q].map((v) => [v[0] * s, v[1]]), 2 - i * 0.1, 'mem', (x, y) => (s < 0 ? 5.6 : 4) - i * 0.5 + (y + 4) * 0.05, {}); }); B.poly([[2, -9], [11, -12], [1.4, 3]].map((v) => [v[0] * s, v[1]]), 1.4, 'mem', s < 0 ? 3 : 2.2); [0, 1, 2].forEach((i) => { const q = F[i]; B.poly([[K0[0], K0[1]], [K0[0] - 1, K0[1] + 1], [q[0], q[1]]].map((v) => [v[0] * s, v[1]]), 2.5, 'wb', 3.4, { cov: 3 }); }); });
        [-1, 1].forEach((s) => B.chain([[s * 1.6, -8, 6, 2.2], [s * 5, -9.6, 6, 2], [s * 8, -13.6, 6, 0.5]], { m: 'bone' })); B.chain([[0, -7.4, 9, 2.5], [0, -7, 9, 2.4]], { m: 'gold' }); B.dot(0.5, -7.4, '#ffffff'); B.dot(-0.5, -7.4, VIO[4]); B.dot(0.5, -6.4, VIO[3]); B.dot(-0.5, -6.4, VIO[2]); });
    const item0 = PX.itemArt; PX.DragonArt.ICON = ICON;
    if (item0) PX.itemArt = function (it, pick) { const k = it && !it.petId && !it.mountId && !it.mimicSkin ? it.relic || it.name : null; return k && Object.prototype.hasOwnProperty.call(ICON, k) ? ICON[k]() : item0(it, pick); };

    /* ---------- o emote do dragão (life.js pede por ele): balão de 24 x 24 unidades ---------- */
    PX.DragonArt.emote = (g) => { if (!PX.on || !PX.on()) return false; const c = once('emote', () => { const B = new Scene(40, 40, 16, 20, 0.62), a = KIN.ancestral, C = { M: a.mat('#c02a1e', '#f3a33a'), head: Object.assign({}, a.head, { k: 1, an: 0.05, horns: [a.head.horns[0]], beard: [] }) }; B.chain([[-9, 17, -2, 7], [-6, 6, -1, 6], [0, 0, 0, 5]], { m: 'main', belly: 'belly', plate: 3.4 }); HEAD.adult(B, [0, 0, 6], { ha: -0.1, jaw: 0.5, tw: [0, 0], pit: 0 }, C, 'side'); const im = B.finish(C.M); return { c: K.toCanvas(im), w: im.w, h: im.h }; }), s = 20 / max(c.w, c.h); g.imageSmoothingEnabled = false; g.drawImage(c.c, -c.w * s / 2, -c.h * s / 2, c.w * s, c.h * s); return true; };
})(typeof window !== 'undefined' ? window : globalThis);
