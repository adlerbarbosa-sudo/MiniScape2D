/* ============================================================
   MiniScape 2D - CENÁRIO DOS MAPAS, pixel a pixel
   Mausoléu, bocas de mina e de caverna, arco em ruínas, cratera do dragão, cacto, palmeira, árvore seca, coluna, rochedo, ossada, lápide,
   lava, gelo, barco, poço, quadro de avisos, varal, espantalho… Mesma família do pixeldecor.js (paleta, luz da esquerda, sombra no chão):
   as peças entram na lista dele e usam o mesmo acabamento. Aqui ficam as de natureza, pedra e pano.
   • Só o desenho muda: tamanho, posição, colisão e mundo salvo são os mesmos. Modo Clássico: nada muda.
   • O que tem fogo ou brilho troca de quadro poucas vezes por segundo; cada quadro é pintado uma vez e guardado.
   • Entradas (mausoléu, mina, caverna, ruína, cratera): o contorno acompanha a tabela BLOCK do tiltwalls.js, que dá o volume na câmera inclinada.
   API: PX.Scene.tree(espécie, tronco, copa, cx, chão, sorteio) = árvore seca e palmeira de cortar (pixelworld.js) · PX.Scene.station(ctx, o, t) = caldeirão e mesa de encantamento (pixelobj.js)
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, N = PX && PX.Decor; if (!N || !N.kit) return;
    const { plank, post, oval, round, leaves, bloom, h2 } = N.kit, C = N.kit.C;
    const abs = Math.abs, rnd = Math.round, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, max = Math.max, min = Math.min, PI = Math.PI, TAU = PI * 2;
    const { WOOD, DARKW, PALE, IRON, LEAF, RED, GOLD, PINK, PURP, WHITE, BLUE, ORANGE, STRAW, CLAY } = C;
    /* rampas de pedra: [racha, sombra, base, luz, brilho] */
    const ROCK = {
        grey: ['#2b2d3a', '#4b4e60', '#757a8b', '#a1a6b3', '#d3d8de'], sand: ['#4a3420', '#7d5c38', '#b08a54', '#d8b77c', '#f2dfae'], snow: ['#2c3850', '#4e6484', '#7f9ab8', '#b4cbe0', '#eef6fc'],
        dark: ['#14131e', '#2a2938', '#454456', '#6a6a80', '#9a9ab0'], ash: ['#1a1114', '#33252a', '#54403f', '#7a605a', '#a58a7c'], moss: ['#262b28', '#454d48', '#6c7669', '#97a08c', '#c6ccb4'], basalt: ['#120c12', '#241a22', '#3b2d34', '#5a464a', '#806664']
    };
    const BONE = ['#4a3a34', '#94806a', '#cfbd98', '#f0e4c4', '#fffaea'], DEAD = ['#2c211c', '#4c3a30', '#75604e', '#a58d74'], TRUNK = ['#4a2e18', '#7a5228', '#a8793f', '#d8a860'], FROND = ['#17482a', '#26733a', '#46a548', '#94dc62'],
        CACT = ['#164430', '#23683c', '#3c9450', '#7cc862'], ICE = ['#2c5c96', '#5a9cd4', '#a2d6f4', '#e4f8ff'], CRYS = ['#1f3f8c', '#3b7ad0', '#79bdf2', '#d8f4ff'], FIRE = ['#c23a14', '#ff8426', '#ffc83c', '#fff4b4'], BLACK = '#07060c', SOIL = ['#33201a', '#54362a', '#76503a', '#96694a'];
    const rr = (s, i) => h2(i, s, 77), clampK = (k, n) => max(0, min(n, k));

    /* ---------- pincéis ---------- */
    /* polígono; fn(x, y, u, v) dá a cor (u = posição na linha, v = altura, de 0 a 1). seam: fio escuro na beirada do que já estava atrás */
    function shape(b, pts, fn, seam) {
        const n = pts.length / 2, ys = pts.filter((_, i) => i % 2), y0 = min(...ys), y1 = max(...ys), rows = [];
        for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) { const X = [], c = y + 0.5; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[j * 2], by = pts[j * 2 + 1]; if ((ay <= c) !== (by <= c)) X.push(ax + (c - ay) / (by - ay) * (bx - ax)); } X.sort((p, q) => p - q); for (let i = 0; i + 1 < X.length; i += 2) if (rnd(X[i + 1]) > rnd(X[i])) rows.push([y, rnd(X[i]), rnd(X[i + 1])]); }
        if (seam) { const e = (x, y) => { if (b.get(x, y)) b.set(x, y, seam); }; rows.forEach(([y, a, z], i) => { e(a - 1, y); e(z, y); if (!i) for (let x = a; x < z; x++) e(x, y - 1); if (i === rows.length - 1) for (let x = a; x < z; x++) e(x, y + 1); }); }
        rows.forEach(([y, a, z]) => { for (let x = a; x < z; x++) { const k = typeof fn === 'function' ? fn(x, y, (x + 0.5 - a) / (z - a), (y + 0.5 - y0) / max(1, y1 - y0)) : fn; if (k) b.set(x, y, k); } });
    }
    const inside = (pts, x, y) => { let c = false; for (let i = 0, n = pts.length / 2, j = n - 1; i < n; j = i++) { const ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[j * 2], by = pts[j * 2 + 1]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c; };
    /* pedra lapidada pelo tempo: tampo claro e faces planas em volta, cada uma com a sua luz. clip(x, y) = onde ela pode ser pintada; dim = degraus a menos de luz */
    function stone(b, cx, cy, rx, ry, P, seed, clip, dim) {
        const n = 7, V = [], T = []; for (let i = 0; i < n; i++) { const a = (i + 0.25 + rr(seed, i) * 0.5) / n * TAU, k = 0.88 + rr(seed, i + 20) * 0.2; V.push(cx + cos(a) * rx * k, cy + sin(a) * ry * k); T.push(cx - rx * 0.1 + cos(a) * rx * 0.52 * k, cy - ry * 0.3 + sin(a) * ry * 0.46 * k); }
        const F = []; for (let i = 0; i < n; i++) { const m = (i + 0.75) / n * TAU, l = -(cos(m) * 0.62 + sin(m) * 0.78); F.push(l > 0.45 ? 4 : l > 0.05 ? 3 : l > -0.55 ? 2 : 1); }
        const tone = (x, y, k) => { if (clip && !clip(x, y)) return null; const q = h2(x, y, seed); if (q > 0.93) k--; else if (q < 0.03) k++; return P[clampK(k - (dim || 0), 4)]; };
        shape(b, V, (x, y) => { const a = Math.atan2((y + 0.5 - cy) / ry, (x + 0.5 - cx) / rx) / TAU * n; return tone(x, y, F[Math.floor(a < 0 ? a + n : a) % n]); }, P[0]); shape(b, T, (x, y) => tone(x, y, 3));
    }
    /* monte de pedras preenchendo um contorno, de cima para baixo; fica guardado: os quadros da chama e da brasa não refazem as pedras */
    const heaps = new Map();
    function heap(b, out, P, seed, s, shadeAt) {
        let c = heaps.get(seed); if (!c) { const m = new PX.Buf(140, 100), w = Object.create(m); w.set = (x, y, k) => m.set(rnd(x) + 10, rnd(y) + 10, k); w.get = (x, y) => m.get(rnd(x) + 10, rnd(y) + 10); pile(w, out, P, seed, s, shadeAt); c = []; m.p.forEach((k, i) => { if (k) c.push([i % 140 - 10, Math.floor(i / 140) - 10, k]); }); heaps.set(seed, c); }
        for (const q of c) b.set(q[0], q[1], q[2]);
    }
    function pile(b, out, P, seed, s, shadeAt) {
        const mask = new Uint8Array(14000), can = (x, y) => mask[y * 140 + x]; shape({ set: (x, y) => { if (x >= 0 && y >= 0) mask[y * 140 + x] = 1; }, get() { } }, out, '#000000');
        const xs = out.filter((_, i) => !(i % 2)), ys = out.filter((_, i) => i % 2), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys); shape(b, out, P[1]); let n = 0;
        for (let r = 0, y = y0 + s * 0.45; y < y1 + s * 0.3; y += s * 0.82, r++) for (let x = x0 + (r % 2 ? 0.2 : 0.8) * s; x < x1 + s * 0.5; x += s * 1.35) { const i = ++n + seed * 100, px = x + (rr(i, 1) - 0.5) * s * 0.5, py = y + (rr(i, 2) - 0.5) * s * 0.4, z = 0.85 + rr(i, 3) * 0.4; stone(b, px, py, s * 0.88 * z, s * 0.68 * z, P, i, can, shadeAt ? shadeAt((px - x0) / (x1 - x0), (py - y0) / (y1 - y0)) : 0); }
    }
    /* parede de blocos: fio de luz em cima e à esquerda, junta escura, cada bloco com o seu tom */
    function blocks(b, x, y, w, h, P, bw, bh, seed, clip) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            if (clip && !inside(clip, x + i + 0.5, y + j + 0.5)) continue; const r = Math.floor(j / bh), s = i + (r % 2 ? bw >> 1 : 0), c = Math.floor(s / bw), mx = s % bw, my = j % bh, q = rr(seed + r * 31 + c * 7, 1);
            let k = mx === bw - 1 || my === bh - 1 ? 0 : my === 0 || mx === 0 ? 3 : q > 0.75 ? 3 : q < 0.25 ? 1 : 2; const f = h2(x + i, y + j, seed); if (k > 1 && f > 0.93) k--; if (i >= w - 2 && k > 1) k--; b.set(x + i, y + j, P[k]);
        }
    }
    /* galho que afina: anda de (x, y) no rumo a, torcendo um pouco; devolve o caminho para os galhos filhos */
    function limb(b, x, y, a, len, w0, w1, P, seed, twist, bend) {
        const path = [], S = 0.6, n = Math.ceil(len / S); for (let i = 0; i <= n; i++) {
            const t = i / n, r = (w0 + (w1 - w0) * t) / 2, nx = -sin(a), ny = cos(a); path.push([x, y, a]);
            for (let s = -r; s <= r + 0.01; s += 0.45) { const l = -(nx * 0.75 + ny * 0.6) * s / max(0.5, r); let k = l > 0.3 ? 3 : l > -0.25 ? 2 : l > -0.7 ? 1 : 0; if (r < 0.8) k = 2; if (k === 2 && h2(rnd(x * 1.3), rnd(y), seed) > 0.78) k = 1; b.set(x + nx * s, y + ny * s, P[k]); }
            a += (rr(seed, i >> 3) - 0.5) * (twist === undefined ? 0.16 : twist) - (bend || 0) * S; x += cos(a) * S; y += sin(a) * S;
        } return path;
    }
    /* chama em n quadros: línguas de fogo, do vermelho na borda ao claro no pé */
    function flame(b, cx, by, w, h, f, n) {
        const p = f / n * TAU, H = h * (0.88 + 0.12 * sin(p)); for (let j = 0; j < H; j++) { const k = j / H, hw = w / 2 * Math.pow(1 - k, 0.75) * (0.65 + min(0.35, k * 1.6)), sw = sin(p - k * 4) * k * w * 0.16; for (let x = Math.floor(cx + sw - hw); x < cx + sw + hw; x++) { const d = abs(x + 0.5 - cx - sw) / max(0.6, hw); b.set(x, by - j, FIRE[d < 0.4 && k < 0.42 ? 3 : d < 0.65 && k < 0.66 ? 2 : d < 0.9 || k < 0.2 ? 1 : 0]); } }
        const q = (f % n) / n; b.set(cx + sin(p) * w * 0.35, by - h - 1 - q * 4, FIRE[q < 0.5 ? 2 : 1]);
    }
    const tuft = (b, x, y, i) => { b.set(x - 1, y, LEAF[1]); b.set(x, y, LEAF[2]); b.set(x + 1, y, LEAF[1]); b.set(x - 2, y - 1, LEAF[2]); b.set(x, y - 1, LEAF[3]); if (i & 1) b.set(x + 1, y - 2, LEAF[2]); else b.set(x + 2, y - 1, LEAF[3]); };
    function moss(b, x, y, w, seed) { for (let i = 0; i < w; i++) { const d = 1 + Math.floor(h2(x + i, 1, seed) * 3.4) - (i < 2 || i > w - 3 ? 1 : 0); for (let j = 0; j < d; j++) if (b.get(x + i, y + j)) b.set(x + i, y + j, LEAF[j === 0 ? 3 : j === d - 1 ? 1 : 2]); } }
    function ivy(b, x, y, len, seed) { for (let j = 0; j < len; j++) { const q = x + rnd(sin(j * 0.5 + seed) * 1.4); b.set(q, y + j, LEAF[1]); if (j % 3 === 0) { b.set(q + 1, y + j, LEAF[3]); b.set(q + 1, y + j + 1, LEAF[2]); } else if (j % 3 === 1) { b.set(q - 1, y + j, LEAF[2]); b.set(q - 1, y + j + 1, LEAF[1]); } } }
    function bone(b, x0, y0, x1, y1) { const s = abs(x1 - x0) >= abs(y1 - y0) ? [0, 1] : [1, 0]; b.line(x0 + s[0], y0 + s[1], x1 + s[0], y1 + s[1], BONE[1]); b.line(x0, y0, x1, y1, BONE[3]); [[x0, y0], [x1, y1]].forEach((p, i) => { const d = i ? 1 : -1; b.set(p[0] + (s[1] ? d : 0), p[1] + (s[0] ? d : 0) - (s[1] ? 1 : 0), BONE[4]); b.set(p[0] + (s[1] ? d : 1), p[1] + (s[0] ? d : 0) + (s[1] ? 1 : 0), BONE[2]); b.set(p[0], p[1], BONE[3]); }); }
    const BP = { L: BONE[4], B: BONE[3], S: BONE[2], T: BONE[1], d: '#1c1216', h: '#6a4a36', H: '#9a7450', g: '#c9a06a' };
    const SKULL = ['..LLLLB..', '.LLLBBBS.', 'LLBBBBBSS', 'LBddBddST', 'LBddBddST', '.BBBdBST.', '..BBBBT..', '..BdSdT..', '..STSTT..'];
    const OX = ['h...............h', 'hH.............Hh', 'gHH...LLLB...HHH.', '.gHHHLLBBBSHHHH..', '..gHHLBBBBSTHH...', '.....LddBddT.....', '.....LddBddT.....', '......BBBST......', '......LBBST......', '......BdBdT......', '......SBSTT......', '.......SST.......'];
    /* crânio de dragão de frente: chifres para trás, órbitas acesas, focinho com narinas e presas */
    function dragonSkull(b, cx, y, k, eye) {
        if (PX.DragonArt) return PX.DragonArt.gate(b, cx, y, k, eye);   // no estilo dos dragões novos (dragondecor.js)
        const S = (v) => v * k, X = (l) => l.map((v, i) => (i % 2 ? y + S(v) : cx + S(v))), P = BONE, face = (x, yy, u) => P[u < 0.3 ? 4 : u < 0.62 ? 3 : u < 0.86 ? 2 : 1], HORN = ['#2a1c1c', '#5a4238', '#8c6c54', '#c4a27c'];
        [-1, 1].forEach((d) => { shape(b, X([d * 7, 3, d * 13, 1, d * 19, -5, d * 21, -14, d * 25, -5, d * 22, 3, d * 15, 9, d * 8, 10]), (x, yy, u) => HORN[(x + yy) % 4 === 0 ? 1 : (d < 0 ? u : u + 0.25) < 0.45 ? 3 : u < 0.8 ? 2 : 1], HORN[0]); shape(b, X([d * 8, 10, d * 14, 11, d * 17, 15, d * 11, 15, d * 8, 16]), HORN[2], HORN[0]); });
        shape(b, X([-6, 0, 0, -3, 6, 0, 10, 5, 10, 12, 7, 16, 6, 23, 3, 26, -3, 26, -6, 23, -7, 16, -10, 12, -10, 5]), face, P[0]);
        [-1, 1].forEach((d) => { shape(b, X([d * 2.4, 11, d * 8.6, 7, d * 8, 12.4, d * 4, 14]), BLACK); shape(b, X([d * 4, 10.6, d * 7, 9.2, d * 6.4, 12, d * 4.6, 12.6]), eye[0]); b.set(cx + S(d * 5.4) - (d < 0 ? 1 : 0), y + S(10.8), eye[1]); b.rect(cx + S(d * 2) - (d > 0 ? 0 : 1), y + S(20), max(1, rnd(S(1))), max(1, rnd(S(1.6))), '#2a1a1c'); });
        b.line(cx, y + S(0), cx, y + S(9), P[2]); [-4.6, -1.6, 1.6, 4.6].forEach((q, i) => { const l = i % 3 ? 3 : 5; shape(b, X([q - 1.2, 24, q + 1.2, 24, q, 25 + l]), (x, yy, u) => P[u < 0.5 ? 4 : 2], P[0]); });
    }
    /* boca de caverna: a espessura da pedra aparece à esquerda e em cima; o fundo é escuro */
    function mouth(b, pts, P, dx, dy, deep) { shape(b, pts, P[0]); shape(b, pts.map((v, i) => (i % 2 ? v + 1 : v)), (x, y) => (inside(pts, x + 0.5 - dx, y + 0.5 - dy) ? (deep ? deep(x, y) : BLACK) : P[h2(x >> 1, y >> 1, 3) > 0.6 ? 1 : 0])); }

    const V3 = (o) => ((o.id | 0) - 1 + 300) % 3, D = {}, FLAT = [], LIVE = {};
    /* ---------- entradas ---------- */
    D.tomb = (b, o, f) => {   // 86 x 73
        const P = ['#262736', '#4a4d61', '#747a8e', '#a0a6b6', '#d6dae2'], g = [0.3, 0.6, 1, 0.6][f || 0], GH = ['#0d2a22', '#1c5a42', '#3aa876', '#a8ffd0'];
        blocks(b, 5, 27, 76, 41, P, 11, 6, 5); for (let x = 5; x < 81; x++) for (let y = 27; y < 31; y++) b.set(x, y, P[y < 29 ? 0 : 1]);   // sombra do beiral
        const roof = [1, 27, 43, 3, 85, 27]; shape(b, roof, (x, y, u, v) => P[v > 0.88 ? 3 : 2]); shape(b, [10, 24, 43, 6, 76, 24], (x, y) => P[h2(x >> 2, y >> 1, 4) > 0.7 ? 2 : 1], P[0]);
        for (let i = 0; i < 42; i++) { const y = 26 - rnd(i * 24 / 42); [1 + i, 84 - i].forEach((x, d) => { b.set(x, y, P[4]); b.set(x, y - 1, P[4]); b.set(x, y + 1, P[d ? 2 : 3]); b.set(x, y + 2, P[1]); }); } b.rect(1, 25, 85, 1, P[4]); b.rect(1, 26, 85, 1, P[3]); b.rect(1, 27, 85, 1, P[1]);
        b.rect(39, 0, 9, 4, P[3]); b.rect(39, 0, 9, 1, P[4]); b.rect(46, 1, 2, 3, P[1]); [[1, 21], [79, 21]].forEach((p) => { b.rect(p[0], p[1], 6, 4, P[3]); b.rect(p[0], p[1], 6, 1, P[4]); b.rect(p[0] + 4, p[1] + 1, 2, 3, P[1]); });   // acrotérios
        oval(b, 43.5, 16, 7.5, 7, P[0]); oval(b, 43.5, 16, 6.5, 6, P[1]); b.map(SKULL, 39, 12, BP);
        [[8, 1], [23, 2], [58, 3], [73, 4]].forEach((c) => { const x = c[0]; for (let y = 32; y < 64; y++) for (let i = 0; i < 6; i++) b.set(x + i, y, P[i === 0 ? 3 : i === 1 ? 4 : i === 2 ? 2 : i === 3 ? 3 : i === 4 ? 1 : 0]); b.rect(x - 1, 29, 8, 3, P[3]); b.rect(x - 1, 29, 8, 1, P[4]); b.rect(x - 1, 31, 8, 1, P[1]); b.rect(x - 1, 63, 8, 4, P[2]); b.rect(x - 1, 63, 8, 1, P[4]); });
        const arch = (r, y0, col) => { oval(b, 43.5, y0, r, r, (x, y) => (y < y0 ? (typeof col === 'function' ? col(x, y) : col) : null)); for (let y = rnd(y0); y < 67; y++) for (let x = rnd(43.5 - r); x < rnd(43.5 + r); x++) b.set(x, y, typeof col === 'function' ? col(x, y) : col); };
        arch(13, 45, (x, y) => P[(Math.floor((Math.atan2(y - 45, x - 43) + PI) * 3) + (y > 45 ? y >> 2 : 0)) % 2 ? 3 : 2]); arch(10.5, 45, P[0]); arch(9.5, 45.6, (x, y) => { const d = sqrt((x - 43) * (x - 43) + (y - 60) * (y - 60) * 0.6) + h2(x, y, 7) * 3; return d < 5 * g + 1 ? GH[2] : d < 11 * g + 2 ? GH[1] : d < 15 ? GH[0] : BLACK; });
        [36, 40].forEach((x) => { for (let y = 40; y < 66; y++) if (y > 45 - sqrt(max(0, 90 - (x - 43) * (x - 43)))) b.set(x, y, IRON[y % 7 ? 2 : 3]); }); b.rect(34, 47, 8, 1, IRON[2]); b.rect(34, 58, 8, 1, IRON[2]); [[48, 40], [51, 43]].forEach((p, i) => b.line(p[0], p[1], p[0] + 2 - i, 66, IRON[2])); b.line(48, 50, 52, 52, IRON[2]);   // grade: uma folha fechada, outra empenada
        b.rect(26, 66, 35, 3, P[3]); b.rect(26, 66, 35, 1, P[4]); b.rect(26, 68, 35, 1, P[1]); b.rect(20, 69, 47, 4, P[2]); b.rect(20, 69, 47, 1, P[4]); b.rect(20, 72, 47, 1, P[0]); [[5, 68, 15], [67, 68, 14]].forEach((q) => { b.rect(q[0], q[1], q[2], 4, P[1]); b.rect(q[0], q[1], q[2], 1, P[2]); });
        [[64, 9, 66, 14], [66, 14, 63, 19], [63, 19, 68, 24], [68, 31, 66, 38], [66, 38, 71, 45], [71, 45, 69, 52]].forEach((q) => { b.line(q[0], q[1] + 4, q[2], q[3] + 4, P[0]); b.line(q[0] + 1, q[1] + 4, q[2] + 1, q[3] + 4, P[3]); });   // a rachadura
        moss(b, 9, 19, 14, 3); moss(b, 62, 16, 9, 8); moss(b, 4, 28, 16, 2); ivy(b, 7, 28, 26, 1); ivy(b, 16, 29, 13, 4); ivy(b, 78, 28, 18, 2); [[8, 71, 1], [15, 72, 0], [74, 72, 1], [80, 71, 0]].forEach((t) => tuft(b, t[0], t[1], t[2]));
    };
    const MINE = [3, 75, 1, 40, 10, 20, 30, 6, 53, 3, 78, 8, 98, 22, 105, 43, 104, 75];
    D.minegate = (b, o, f) => {   // 107 x 79
        const P = ROCK.grey; heap(b, MINE, P, 3, 15, (u, v) => (u > 0.74 ? 1 : 0) + (v > 0.85 ? 1 : 0)); const E = [36, 77, 36, 36, 40, 32, 68, 32, 72, 36, 72, 77];
        mouth(b, E, P, 0, 3, (x, y) => (y > 62 ? (h2(x >> 1, y, 2) > 0.7 ? '#2a1e1a' : '#1c1416') : y > 52 && h2(x, y, 5) > 0.75 ? '#151018' : BLACK));
        [[43, 40, 1], [63, 40, 1]].forEach((q) => { b.rect(q[0], q[1], 2, 24, DARKW[0]); }); b.rect(42, 39, 24, 2, DARKW[0]);   // escora lá no fundo
        [0, 1, 2, 3, 4].forEach((i) => { const y = 60 + i * 4, w = 7 + i * 1.6; b.rect(54 - w, y, w * 2, 2, i < 2 ? DARKW[1] : WOOD[1]); b.rect(54 - w, y, w * 2, 1, i < 2 ? DARKW[2] : WOOD[2]); }); [[-1, 49.5, 46], [1, 58, 61.5]].forEach((r) => { for (let y = 58; y < 79; y++) { const x = rnd(r[1] + (r[2] - r[1]) * (y - 58) / 20); b.set(x, y, IRON[3]); b.set(x + 1, y, IRON[1]); } });
        [32, 70].forEach((x) => { for (let y = 34; y < 78; y++) for (let i = 0; i < 6; i++) b.set(x + i, y, WOOD[i === 0 ? 3 : i === 5 ? 0 : h2(x + i, y >> 2, 6) > 0.7 ? 1 : 2]); [46, 60].forEach((y) => { b.rect(x, y, 6, 2, IRON[2]); b.rect(x, y, 3, 1, IRON[3]); }); b.rect(x - 1, 75, 8, 4, ROCK.grey[2]); b.rect(x - 1, 75, 8, 1, ROCK.grey[4]); b.rect(x - 1, 78, 8, 1, ROCK.grey[0]); });
        plank(b, 26, 27, 56, 4, WOOD, 4); plank(b, 26, 31, 56, 4, WOOD, 7); b.rect(26, 34, 56, 1, WOOD[0]); [26, 81].forEach((x, i) => { b.rect(x, 27, 1, 8, PALE[i ? 0 : 2]); }); [[37, 38, 42, 34], [70, 38, 65, 34]].forEach((q) => { for (let i = 0; i < 3; i++) b.line(q[0], q[1] + i, q[2], q[3] + i, WOOD[i === 0 ? 3 : i]); });
        b.rect(46, 22, 16, 9, DARKW[1]); plank(b, 46, 22, 16, 8, PALE, 3); b.line(50, 24, 56, 28, IRON[1]); b.line(57, 24, 51, 28, IRON[1]); b.rect(49, 23, 3, 1, IRON[2]); b.rect(56, 23, 3, 1, IRON[2]); [[47, 23], [60, 23]].forEach((p) => b.set(p[0], p[1], IRON[2]));   // placa com picaretas
        const L = (x, y) => { b.rect(x + 1, y - 4, 1, 4, IRON[1]); b.rect(x - 1, y, 5, 1, IRON[2]); b.rect(x - 1, y + 1, 5, 5, f % 2 ? '#ffc24a' : '#ffb03a'); b.rect(x + (f === 2 ? 1 : 0), y + 2, 2, 3, '#fff2b0'); b.rect(x - 2, y + 1, 1, 5, IRON[1]); b.rect(x + 4, y + 1, 1, 5, IRON[0]); b.rect(x - 1, y + 6, 5, 1, IRON[1]); }; L(28, 39); L(77, 39);
        stone(b, 12, 72, 10, 7, P, 41); stone(b, 23, 75, 6, 4, P, 42); stone(b, 95, 72, 9, 7, P, 43, null, 1); stone(b, 84, 75, 6, 4, P, 44); [[93, 69], [97, 73], [11, 70]].forEach((p) => { b.set(p[0], p[1], ORANGE[3]); b.set(p[0] + 1, p[1], ORANGE[2]); b.set(p[0], p[1] + 1, ORANGE[1]); });
        moss(b, 22, 10, 14, 5); moss(b, 74, 8, 12, 9); [[4, 77, 0], [30, 78, 1], [103, 77, 1]].forEach((t) => tuft(b, t[0], t[1], t[2]));
    };
    const CAVE = [3, 71, 4, 36, 16, 17, 38, 5, 64, 6, 84, 18, 96, 39, 96, 71];
    D.cavemouth = (b, o, f) => {   // 99 x 74: toca de goblins
        const P = ROCK.moss; heap(b, CAVE, P, 6, 14, (u, v) => (u > 0.76 ? 1 : 0) + (v > 0.85 ? 1 : 0)); moss(b, 18, 15, 22, 2); moss(b, 40, 6, 24, 6); moss(b, 68, 11, 14, 3); moss(b, 6, 36, 10, 4); moss(b, 84, 33, 11, 5); ivy(b, 21, 19, 18, 1); ivy(b, 80, 20, 20, 3);
        const eyes = f !== 3; mouth(b, [25, 72, 24, 50, 32, 38, 49, 33, 67, 38, 75, 50, 74, 72], P, 1, 3, (x, y) => (y > 66 ? '#1a1512' : BLACK)); if (eyes) [[41, 52], [59, 56]].forEach((e) => { [0, 4].forEach((d) => { b.rect(e[0] + d, e[1], 2, 1, '#ffd23a'); b.set(e[0] + d, e[1] + 1, '#d8801c'); }); });
        [[27, 0], [69, 1]].forEach((q) => { for (let y = 34; y < 73; y++) for (let i = 0; i < 4; i++) b.set(q[0] + i + (q[1] ? 1 : -1) * rnd((y - 34) / 26), y, DARKW[i === 0 ? 3 : i === 3 ? 0 : h2(i, y >> 1, 3) > 0.7 ? 1 : 2]); }); for (let i = 0; i < 58; i++) for (let j = 0; j < 4; j++) b.set(20 + i, 33 + j + rnd(sin(i * 0.12) * 1.2), DARKW[j === 0 ? 3 : j === 3 ? 0 : 2]);
        shape(b, [28, 36, 50, 34, 71, 36, 70, 45, 66, 42, 63, 49, 58, 43, 54, 47, 49, 42, 44, 51, 40, 44, 35, 47, 31, 42], (x, y, u, v) => { const q = h2(x >> 1, y >> 1, 9); return v > 0.7 ? '#5e3a24' : (x % 9 === 0) ? '#6e4428' : q > 0.8 ? '#a87848' : '#8a5c36'; }, '#2a1812'); [[33, 38], [49, 37], [66, 38]].forEach((p) => { b.rect(p[0], p[1] - 3, 2, 3, PALE[3]); });   // couro remendado
        b.rect(46, 39, 6, 1, RED[2]); b.rect(48, 38, 2, 4, RED[2]);
        [[8, 0], [88, 1]].forEach((q) => { const x = q[0]; for (let y = 31; y < 73; y++) { b.set(x + 1, y, WOOD[3]); b.set(x + 2, y, WOOD[1]); } if (q[1]) { shape(b, [x, 32, x + 2, 22, x + 4, 32], (a, y, u) => ROCK.grey[u < 0.5 ? 4 : 2], ROCK.grey[0]); b.rect(x, 32, 4, 2, RED[1]); b.line(x + 4, 34, x + 6, 39, RED[2]); } else b.map(SKULL, x - 3, 22, BP); });
        [[17, 0], [80, 1]].forEach((q) => { b.rect(q[0], 58, 3, 15, DARKW[2]); b.rect(q[0], 58, 1, 15, WOOD[3]); b.rect(q[0] - 1, 56, 5, 3, IRON[2]); b.rect(q[0] - 1, 56, 5, 1, IRON[3]); flame(b, q[0] + 1.5, 55, 7, 10, (f + q[1] * 2) % 4, 4); });
        stone(b, 7, 70, 7, 5, P, 21); stone(b, 92, 70, 7, 5, P, 22, null, 1); bone(b, 38, 70, 46, 72); b.map(SKULL.slice(0, 7), 52, 66, BP); [[24, 73, 0], [63, 73, 1], [77, 73, 0]].forEach((t) => tuft(b, t[0], t[1], t[2]));
    };
    D.ruinarch = (b) => {   // 107 x 79: portal de arenito
        const P = ROCK.sand, cx = 53.5, cy = 36, ring = (r0, r1, fn) => { for (let y = 0; y < cy; y++) for (let x = 14; x < 94; x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = sqrt(dx * dx + dy * dy); if (r >= r0 && r < r1) b.set(x, y, fn(Math.atan2(-dy, dx), r)); } };
        blocks(b, 7, 16, 22, 60, P, 11, 8, 3); blocks(b, 78, 31, 24, 45, P, 12, 8, 8, [78, 76, 78, 34, 84, 33, 87, 29, 95, 32, 102, 39, 102, 76]);
        ring(20, 32, (a, r) => { const s = a / PI * 9, k = Math.floor(s), e = s - k; return P[r > 30.8 ? 4 : r < 21 ? 0 : e < 0.06 || e > 0.95 ? 0 : k === 2 ? (r > 27 ? 0 : 1) : k > 4 ? (r > 29 ? 3 : 2 + (k & 1)) : 2 - (k < 2 && r < 24 ? 1 : 0)]; });   // aduelas, uma já caiu
        const E = [33, 77, 33, 36]; for (let i = 0; i <= 12; i++) { const a = PI - i / 12 * PI; E.push(cx + cos(a) * 20, cy - sin(a) * 20); } E.push(74, 77); mouth(b, E, P, 3, 2, (x, y) => BLACK);
        blocks(b, 29, 36, 5, 40, P, 9, 8, 5); blocks(b, 73, 36, 6, 40, P, 9, 8, 6); for (let i = 0; i < 6; i++) { const y = 71 - i * 6, x = 36 + i * 1.6, w = 74 - x - i * 1.6, c = [3, 2, 2, 1, 1, 0][i]; b.rect(x, y, w, 6, P[max(0, c - 1)]); b.rect(x, y, w, 2, P[c]); b.rect(x, y + 5, w, 1, P[0]); }   // degraus descendo no escuro
        b.rect(5, 13, 26, 4, P[3]); b.rect(5, 13, 26, 1, P[4]); b.rect(5, 16, 26, 1, P[0]); b.rect(7, 10, 16, 3, P[2]); b.rect(7, 10, 16, 1, P[4]); b.rect(5, 72, 26, 5, P[3]); b.rect(5, 72, 26, 1, P[4]); b.rect(5, 76, 26, 1, P[1]); b.rect(76, 72, 27, 5, P[3]); b.rect(76, 72, 27, 1, P[4]); b.rect(76, 76, 27, 1, P[1]);
        oval(b, 53.5, 9.5, 7, 6.5, P[0]); oval(b, 53.5, 9.5, 6, 5.5, GOLD[1]); oval(b, 53.5, 9.5, 3.6, 3.2, GOLD[3]); oval(b, 54, 10, 2.8, 2.5, GOLD[2]); for (let i = 0; i < 8; i++) b.set(53 + cos(i / 8 * TAU) * 4.8, 9 + sin(i / 8 * TAU) * 4.4, GOLD[3]);   // sol de Sahr-Kal
        const gl = (x, y, m) => m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { b.set(x + i, y + j, P[0]); b.set(x + i + 1, y + j + 1, b.get(x + i + 1, y + j + 1) === P[0] ? P[0] : P[4]); } }); gl(14, 21, ['.###.', '#...#', '.###.', '..#..', '.###.', '..#..']); gl(14, 37, ['#...#', '.#.#.', '..#..', '.#.#.', '#...#']); gl(14, 53, ['..#..', '.#.#.', '#...#', '#####']); gl(87, 45, ['.###.', '#.#.#', '.###.', '..#..', '..#..']);
        [[22, 18, 20, 30], [20, 30, 24, 40], [92, 36, 89, 50], [89, 50, 94, 60]].forEach((q) => b.line(q[0], q[1], q[2], q[3], P[0]));
        const sand = (cx, w, h) => { for (let x = -w; x <= w; x++) { const t = rnd(h * Math.pow(cos(x / w * PI / 2), 1.3)); for (let j = 0; j < t; j++) b.set(cx + x, 78 - j, j === t - 1 ? '#fbeec2' : j === t - 2 ? '#ecd296' : (x + j * 2) % 7 === 0 ? '#c9a462' : '#dcbc78'); } }; stone(b, 66, 73, 8, 6, P, 12); stone(b, 96, 71, 8, 6, P, 14, null, 1); sand(12, 14, 8); sand(92, 14, 6); sand(48, 10, 3); sand(70, 9, 4);
    };
    const CRAT = [3, 78, 3, 46, 14, 24, 36, 9, 60, 4, 83, 9, 105, 24, 117, 46, 117, 78];
    D.craterrim = (b, o, f) => {   // 120 x 82: a toca do dragão. A boca da gruta é a mandíbula dele
        const P = ROCK.basalt, g = [0, 1, 2, 1][f || 0], L = ['#7a1c0c', '#d8441a', '#ff9a2e', '#ffe27a'], cx = 60; heap(b, CRAT, P, 9, 17, (u, v) => (u > 0.72 ? 1 : 0) + (v > 0.88 ? 1 : 0));
        const vein = (l) => { for (let i = 0; i + 3 < l.length; i += 2) { b.line(l[i], l[i + 1] + 1, l[i + 2], l[i + 3] + 1, L[0]); b.line(l[i] + 1, l[i + 1], l[i + 2] + 1, l[i + 3], L[0]); b.line(l[i], l[i + 1], l[i + 2], l[i + 3], L[(i >> 1) % 2 ? min(3, 1 + g) : min(3, 2 + (g >> 1))]); } }; vein([12, 40, 16, 47, 13, 54, 19, 61, 17, 68]); vein([16, 47, 22, 49]); vein([106, 36, 102, 44, 107, 52, 101, 60, 104, 69]); vein([102, 44, 97, 46]); vein([32, 14, 35, 20, 30, 26, 33, 31]); vein([88, 14, 84, 21, 90, 27]);
        const E = [27, 80, 26, 56, 32, 43, 45, 36, 60, 34, 75, 36, 88, 43, 94, 56, 93, 80];
        mouth(b, E, P, 0, 3, (x, y) => { const d = sqrt((x - cx) * (x - cx) * 0.55 + (y - 84) * (y - 84) * 1.5) + (h2(x >> 1, y >> 1, 4) - 0.5) * 5 - g * 1.6; return d < 13 ? L[3] : d < 20 ? L[2] : d < 27 ? L[1] : d < 34 ? L[0] : d < 41 ? '#3a0f10' : '#14080c'; });
        for (let x = 30; x < 91; x++) { const y = 78 + rnd(sin(x * 0.4) * 0.8); for (let j = y; j < 82; j++) b.set(x, j, L[j === y ? 3 : (x + j + g) % 5 === 0 ? 3 : 2]); } [[40, 74, 6], [76, 75, 7], [57, 77, 5]].forEach((s, i) => stone(b, s[0], s[1], s[2], 3.4, P, 60 + i));   // lava escorrendo entre pedras
        const fang = (x, y, w, h, up) => shape(b, up ? [x - w, y, x + w, y, x + (x < cx ? 1 : -1), y - h] : [x - w, y, x + w, y, x + (x < cx ? 1 : -1), y + h], (q, yy, u) => BONE[u < 0.3 ? 4 : u < 0.6 ? 3 : u < 0.85 ? 2 : 1], BONE[0]);
        fang(33, 43, 3.4, 15); fang(42, 38, 2.6, 9); fang(78, 38, 2.6, 9); fang(87, 43, 3.4, 15); fang(30, 81, 3, 14, 1); fang(90, 81, 3, 14, 1); fang(38, 81, 2.2, 7, 1); fang(82, 81, 2.2, 7, 1);
        dragonSkull(b, cx, 10, 1.12, g ? ['#ff7a1e', '#fff0a0'] : ['#e0501a', '#ffd04a']);
        [[10, 74, 10, 8], [110, 74, 9, 8], [21, 78, 6, 4], [101, 78, 6, 4]].forEach((s, i) => stone(b, s[0], s[1], s[2], s[3], P, 70 + i, null, i % 2)); [[24, 50], [95, 40], [50, 62], [70, 58]].forEach((p, i) => b.set(p[0] + (f + i) % 2, p[1] - ((f + i) % 4) * 3, L[2 + (i & 1)]));   // brasas subindo
    };

    /* ---------- natureza ---------- */
    D.boulder = (b, o) => {   // 31 x 25
        const T = ROCK[o.tone] || ROCK.grey, v = V3(o), P = T; if (v === 0) { stone(b, 20, 13, 11, 12, P, 3); stone(b, 9, 17, 9, 8, P, 5); stone(b, 25, 21, 6, 4, P, 8); } else if (v === 1) { stone(b, 15.5, 12, 15, 13, P, 11); stone(b, 5, 21, 5, 4, P, 6); } else { stone(b, 11, 11, 10, 11, P, 21); stone(b, 23, 16, 8, 9, P, 24); stone(b, 13, 20, 9, 5, P, 27); }
        if (o.tone === 'snow') { for (let x = 0; x < 31; x++) for (let y = -2; y < 20; y++) if (b.get(x, y) && !b.get(x, y - 1)) { const d = 2 + rnd(h2(x >> 1, 2, v) * 3); for (let j = 0; j < d; j++) if (b.get(x, y + j)) b.set(x, y + j, j < d - 1 ? '#ffffff' : '#cfe0ee'); break; } }
        else if (o.tone === 'moss' || (!o.tone && v)) for (let x = 3; x < 24; x++) for (let y = -2; y < 16; y++) if (b.get(x, y) && !b.get(x, y - 1)) { const d = rnd(h2(x >> 1, 2, v + 4) * (o.tone ? 5 : 3)); for (let j = 0; j < d; j++) b.set(x, y + j, LEAF[j === 0 ? 3 : j === d - 1 ? 1 : 2]); break; }
        if (o.tone !== 'snow' && o.tone !== 'ash' && o.tone !== 'dark' && o.tone !== 'sand') { tuft(b, 3, 24, v); tuft(b, 27, 24, v + 1); }
    };
    D.cactus = (b, o) => {   // 17 x 33
        const v = V3(o); const col = (cx, top, bot, r) => { for (let y = top; y <= bot; y++) { const c = y - top < r ? r * sqrt(1 - Math.pow(1 - (y - top + 0.6) / r, 2)) : r; for (let x = rnd(cx - c); x < rnd(cx + c); x++) { const i = x - rnd(cx - r), u = i / (r * 2 - 1); let k = i % 2 ? 1 : u < 0.4 ? 3 : 2; if (u > 0.78) k = i % 2 ? 0 : 1; b.set(x, y, CACT[k]); } } for (let y = top + 2; y < bot; y += 3) for (let i = 1; i < r * 2 - 1; i += 2) if (h2(i, y, 3) > 0.45) b.set(rnd(cx - r) + i, y + (i & 2 ? 1 : 0), '#eef0c0'); };
        const arm = (d, x, y, h, r) => { const m = 8.5; for (let q = min(x, m); q <= max(x, m); q++) for (let j = 0; j < r * 2 - 1; j++) b.set(q, y + j, CACT[j === 0 ? 3 : j < r * 2 - 2 ? 2 : 0]); col(x, y - h, y + r, r); };
        const flower = (x, y, P) => { b.set(x, y - 1, P[3]); b.set(x - 1, y, P[2]); b.set(x, y, GOLD[2]); b.set(x + 1, y, P[2]); b.set(x - 2, y - 1, P[1]); b.set(x + 2, y - 1, P[1]); };
        if (v === 0) { arm(-1, 2.5, 17, 8, 2); arm(1, 14.5, 13, 9, 2); col(8.5, 1, 32, 3.5); flower(8, 0, PINK); flower(14, 3, PINK); } else if (v === 1) { arm(1, 14, 18, 7, 2); col(7.5, 3, 32, 4); flower(7, 2, RED); oval(b, 14, 29, 3, 3.6, (x, y, u) => CACT[x % 2 ? 1 : u < 0.2 ? 3 : 2]); flower(14, 25, PINK); }
        else { oval(b, 8.5, 25, 8, 8, (x, y, u, w) => { const i = Math.floor((Math.asin(max(-1, min(1, u / sqrt(max(0.05, 1 - w * w))))) + 1.6) * 3.4); return CACT[i % 2 ? (u > 0.5 ? 0 : 1) : u < 0 && w < 0.3 ? 3 : u > 0.6 ? 1 : 2]; }); [[4, 20], [8, 23], [12, 21], [5, 27], [10, 28], [13, 26]].forEach((p) => { b.set(p[0], p[1], '#eef0c0'); b.set(p[0] + 1, p[1] + 1, '#eef0c0'); }); flower(8, 17, PINK); flower(5, 18, PINK); flower(12, 18, PINK); }
        [[1, 32], [15, 32]].forEach((p) => { b.set(p[0], p[1], ROCK.sand[3]); b.set(p[0] + 1, p[1], ROCK.sand[2]); });
    };
    /* palmeira: tronco em anéis e folhas de verdade, com nervura clara e folíolos caindo dos dois lados */
    function palm(T, Cr, cx, by, H, R, sd) {
        const lean = (sd % 2 ? -1 : 1) * (0.1 + rr(sd, 4) * 0.08) * H, at = (k) => cx + lean * (sin(k * 1.9 - 0.3) + 0.3) * 0.9 - lean * 0.45; let hx = cx;
        for (let j = 0; j <= H; j++) { const k = j / H, x = at(k), r = 1.5 + (1 - k) * 0.9 + (j < 3 ? 0.8 : 0), ring = j % 4; for (let q = rnd(x - r); q < rnd(x + r) + (ring === 3 ? 1 : 0); q++) { const u = (q + 0.5 - x + r) / (r * 2); T.set(q, by - j, TRUNK[ring === 0 ? 0 : u < 0.35 ? 3 : u < 0.7 ? 2 : 1]); } hx = x; }
        const hy = by - H - 1, leaf = (a, L, drop, dark) => {
            const n = rnd(L * 1.4); let px = hx, py = hy; const pt = [];
            for (let i = 0; i <= n; i++) { const k = i / n; pt.push([px, py, k]); px += cos(a) * L / n; py += sin(a) * L / n * 0.85 + k * drop / n * 2; }
            pt.forEach(([x, y, k], i) => { const ln = (1 - Math.pow(k * 2 - 0.9, 2) * 0.55) * R * 0.3, d = cos(a) >= 0 ? 1 : -1; if (k < 0.1) return; for (let s = 0; s < ln; s++) { const c = s < 1.2 ? 2 : s < ln * 0.65 ? 2 - (i & 1) : 1 - (i & 1); if (s > ln - 1.4 && i % 3 === 0) continue; Cr.set(x + d * s * 0.45, y + 1 + s * 0.9, FROND[max(0, c - dark)]); if (s < ln * 0.4) Cr.set(x + d * s * 0.9, y - s * 0.55, FROND[max(0, 3 - dark - (i & 1))]); } });
            pt.forEach(([x, y]) => Cr.set(x, y, FROND[3 - dark]));
        };
        [[-2.62, 0.86, 7, 1], [-0.52, 0.86, 7, 1], [-1.57, 0.55, 2, 1], [-3.25, 1, 9, 0], [0.1, 1, 9, 0], [-2.25, 0.9, 8, 0], [-0.88, 0.9, 8, 0], [2.5, 0.62, 5, 0], [0.66, 0.62, 5, 0]].forEach((q, i) => leaf(q[0] + (rr(sd, i + 9) - 0.5) * 0.22, R * q[1], R * q[2] / 16, q[3]));
        [[-2, 1], [2, 2], [0, 3]].forEach((p) => oval(Cr, hx + p[0], hy + p[1] + 1, 1.7, 1.9, (x, y, u, v) => (u + v < -0.3 ? '#a87848' : u + v < 0.6 ? '#74481f' : '#3e2412')));
    }
    /* árvore seca: tronco torcido que se abre em galhos finos; cada número dá uma árvore diferente */
    function dead(T, Cr, cx, by, H, sd) {
        for (let i = 0; i < 4; i++) { const d = i < 2 ? -1 : 1; limb(T, cx + d * 1.5, by - 3 + (i & 1), d < 0 ? PI - 0.3 - (i & 1) * 0.3 : 0.3 + (i & 1) * 0.3, H * 0.09 + 1, 2.6, 1, DEAD, sd + i, 0); }
        const w = H * 0.125, m = rr(sd, 6) > 0.5 ? 1 : -1, tr = limb(T, cx, by, -PI / 2 + m * 0.1, H * 0.46, w, w * 0.62, DEAD, sd + 3, 0.05, m * 0.012), at = (k) => tr[rnd((tr.length - 1) * k)], hole = at(0.5); oval(T, hole[0], hole[1] + 1, 1.2, 1.8, DEAD[0]);
        /* galho: abre para o lado d e volta a subir na ponta; no caminho solta dois gravetos */
        const arm = (k, d, open, len, ww, id) => { const s0 = at(k), p = limb(Cr, s0[0], s0[1], -PI / 2 + d * open, H * len, ww, 1, DEAD, id, 0.1, d * open * 0.5 / (H * len)), q = (f) => p[rnd((p.length - 1) * f)], u = q(0.4 + rr(id, 1) * 0.15), v = q(0.72); limb(Cr, u[0], u[1], -PI / 2 + d * (open + 0.55), H * len * 0.5, 1.3, 0.8, DEAD, id + 1, 0.1, d * 0.05); limb(Cr, v[0], v[1], -PI / 2 - d * 0.2, H * len * 0.42, 1.2, 0.8, DEAD, id + 2, 0.1); };
        arm(0.6, -m, 1.15 + rr(sd, 9) * 0.2, 0.26, 1.8, sd * 7 + 1); arm(1, m, 0.7 + rr(sd, 10) * 0.25, 0.42, 2.4, sd * 7 + 2); arm(0.95, -m, 0.5 + rr(sd, 11) * 0.25, 0.46, 2.2, sd * 7 + 5);
    }
    D.palm = (b, o) => { palm(b, b, 18, 50, 33, 18, V3(o) + 2); tuft(b, 14, 50, 0); tuft(b, 23, 50, 1); };
    D.deadtree = (b, o) => { dead(b, b, 14, 41, 45, [4, 13, 7][V3(o)]); tuft(b, 5, 41, 0); };
    D.reeds = (b, o) => {   // 20 x 22
        const s = V3(o); for (let i = 0; i < 11; i++) { const x = 1.5 + i * 1.7, h = 9 + rr(s, i) * 11, l = (rr(s, i + 20) - 0.5) * 6, P = i % 2 ? LEAF : FROND; const y0 = 21 - rnd(abs(i - 5) * 0.5 + rr(s, i + 40)); for (let j = 0; j < h; j++) { const k = j / h, q = x + l * k * k; b.set(q, y0 - j, P[k < 0.15 ? 0 : k < 0.4 ? 1 : k < 0.8 ? 2 : 3]); if (i % 3 === 0 && k < 0.6) b.set(q + 1, y0 - j, P[k < 0.2 ? 0 : 1]); } }
        [[4, 3], [10, 0], [15, 5]].forEach((p, i) => { const x = p[0] + (s === 1 ? i % 2 : 0), y = p[1] + s; b.line(x, y + 6, x, 20, LEAF[1]); b.set(x, y - 1, STRAW[3]); b.set(x, y, STRAW[2]); for (let j = 1; j < 7; j++) { b.set(x, y + j, j === 1 ? '#a8693a' : '#8a4f28'); b.set(x + 1, y + j, '#58301a'); } });
    };
    const shard = (b, cx, by, h, w, tilt, P) => {   // prisma: face clara, face média, face escura e ponta lapidada
        const tx = cx + tilt * h, cap = h * 0.26, m = tilt * (h - cap); shape(b, [cx - w, by, cx - w + m, by - h + cap, tx - w * 0.1, by - h, cx + w + m, by - h + cap * 1.2, cx + w, by], (x, y) => { const k = (by - y) / h, c = cx + tilt * h * min(k, 0.95), u = (x + 0.5 - c) / w; if (k > 0.74) return P[u < 0 ? 3 : 2]; return P[u < -0.45 ? 2 : u < 0.12 ? 3 : u < 0.55 ? 1 : 0]; }, P[0]); b.line(cx - w * 0.2, by - 2, cx - w * 0.2 + m * 0.7, by - h * 0.7, P === CRYS || P === ICE ? '#ffffff' : P[3]);
    };
    D.icespire = (b, o) => {   // 20 x 36
        const v = V3(o); [[[14, 34, 18, 3, 0.18], [5, 35, 21, 3, -0.14], [10, 35, 35, 4.6, 0.02]], [[5, 34, 27, 3.6, -0.06], [15, 35, 14, 2.8, 0.2], [11, 35, 33, 4.2, 0.08]], [[12, 34, 30, 4, 0.1], [4, 35, 16, 2.8, -0.16], [8, 35, 24, 4, -0.05], [16, 35, 12, 2.6, 0.16]]][v].forEach((q) => shard(b, q[0], q[1], q[2], q[3], q[4], ICE));
        for (let x = 0; x < 20; x++) { const d = 1 + rnd(h2(x >> 1, 4, v) * 2.4); for (let j = 0; j < d; j++) b.set(x, 35 - j, j === d - 1 ? '#ffffff' : '#cfe2f0'); }
    };
    D.crystal = (b, o) => {   // 20 x 30
        const v = V3(o); [[[4, 27, 15, 2.8, -0.2], [15.5, 27, 17, 3, 0.16], [10, 28, 29, 4.2, 0], [7, 29, 11, 2.6, -0.1], [13.5, 29, 9, 2.4, 0.14]], [[13, 27, 25, 3.8, 0.08], [4, 28, 12, 2.6, -0.18], [7, 28, 20, 3.4, -0.08], [16, 29, 10, 2.4, 0.2]], [[6, 27, 24, 3.6, -0.06], [12, 28, 28, 3.8, 0.06], [16.5, 28, 14, 2.8, 0.18], [3, 29, 9, 2.4, -0.2], [9, 29, 10, 2.6, 0.02]]][v].forEach((q) => shard(b, q[0], q[1], q[2], q[3], q[4], CRYS));
        [[3, 28, 4, 2.4], [16, 28, 4, 2.4], [9.5, 28.6, 5, 2]].forEach((s, i) => stone(b, s[0], s[1], s[2], s[3], ROCK.grey, 30 + i)); [[3, 6], [17, 9], [1, 15]].forEach((p, i) => { const x = p[0] + v, y = p[1]; b.set(x, y, '#ffffff'); if (i === 0) { b.set(x - 1, y, CRYS[2]); b.set(x + 1, y, CRYS[2]); b.set(x, y - 1, CRYS[2]); b.set(x, y + 1, CRYS[2]); } });
    };
    D.lily = (b, o, f) => {   // 22 x 14
        const pad = (cx, cy, rx, ry, a) => { oval(b, cx, cy + 1, rx, ry, LEAF[0]); oval(b, cx, cy, rx, ry, (x, y, u, v) => { const t = Math.atan2(v, u), d = abs(((t - a + PI * 3) % TAU) - PI); if (d < 0.26 && u * u + v * v > 0.03) return null; const r = u * u + v * v; return r > 0.78 ? LEAF[u + v < 0.2 ? 3 : 1] : abs(((t * 8 / TAU + 8) % 1) - 0.5) > 0.4 ? LEAF[1] : LEAF[u + v < -0.2 ? 3 : 2]; }); }, v = V3(o); pad(8, 8, 7.6, 4.8, 0.9); pad(17, 10.4, 4.6, 2.8, 2.6); if (v) pad(17.5, 4, 3.6, 2.2, 1.6);
        const P = v === 1 ? WHITE : PINK, x = 8, y = 6; [[-4, 0, 2], [4, 0, 1], [-3, -2, 3], [3, -2, 2], [-2, 1, 2], [2, 1, 1], [0, 2, 1]].forEach((q) => { b.rect(x + q[0] - (q[0] < 0 ? 0 : 1), y + q[1], 2, 1, P[q[2]]); }); shape(b, [x - 3, y, x - 1, y - 5, x + 1, y - 5, x + 3, y, x + 1, y + 2, x - 1, y + 2], (a, c, u) => P[u < 0.4 ? 3 : u < 0.75 ? 2 : 1]); b.rect(x - 1, y - 1, 2, 2, GOLD[2]); b.set(x - 1, y - 1, GOLD[3]);
        const s = [[3, 9], [13, 6], [16, 10], [6, 11], [12, 9], [4, 6]][(f || 0) % 6]; b.set(s[0], s[1], '#e8fff0');
    };
    D.lava = (b, o, f, z, w, h) => {   // rente ao chão: crosta de basalto em volta e placas escuras boiando
        const cx = w / 2, cy = h / 2, L = ['#6a160c', '#c8361a', '#f4761e', '#ffb838', '#fff09a'], P = ROCK.basalt, q = (x, y) => { const u = (x + 0.5 - cx) / (w / 2), v = (y + 0.5 - cy) / (h / 2), a = Math.atan2(v, u); return sqrt(u * u + v * v) / (0.9 + 0.055 * sin(a * 3 + 1) + 0.045 * sin(a * 5 + 2)); }, p = (f || 0) / 8 * TAU;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = q(x, y); if (d >= 1) continue; const e = h2(x >> 2, y >> 1, 8) * 0.09; if (d > 0.8 - e) { b.set(x, y, P[y < cy ? (d > 0.92 ? 3 : 1) : d < 0.88 ? 4 : 2]); if (h2(x, y, 4) > 0.9) b.set(x, y, P[0]); continue; } if (d > 0.74 - e) { b.set(x, y, L[y < cy ? 0 : 3]); continue; }
            const n = sin(x * 0.42 + sin(y * 0.5 + p) * 1.3) + sin(y * 0.75 - x * 0.16 + p) + (0.6 - d) * 1.2; b.set(x, y, n > 1.25 ? L[4] : n > 0.5 ? L[3] : n > -0.5 ? L[2] : n > -1.25 ? L[1] : L[0]); }
        [[0.3, 0.42, 4.4, 1.9], [0.62, 0.34, 3.4, 1.5], [0.56, 0.66, 4.8, 2]].forEach((s, i) => { const X = w * s[0] + sin(p + i * 2) * 0.9, Y = h * s[1]; oval(b, X, Y + 0.8, s[2], s[3], L[0]); oval(b, X, Y, s[2], s[3], (x, y, u, v) => P[u + v < -0.3 ? 4 : v > 0.4 ? 1 : 2]); });
        const k = (f || 0) % 8, bx = rnd(w * 0.42), by = rnd(h * 0.6); if (k < 5) { oval(b, bx, by, 1 + k * 0.45, 0.8 + k * 0.35, k === 4 ? L[1] : L[4]); if (k > 1 && k < 4) b.set(bx - 1, by - 1, '#ffffff'); }
    };
    const rib = (b, x, y, h, d) => { for (let j = 0; j < h; j++) { const k = j / (h - 1), q = x + d * sin(k * 2.6) * h * 0.34; b.set(q, y - j, BONE[k > 0.75 ? 4 : 3]); b.set(q + 1, y - j, BONE[1]); } };
    D.bones = (b, o) => {   // 26 x 14
        const v = V3(o); if (v === 0) { bone(b, 9, 11, 22, 5); bone(b, 10, 4, 23, 11); bone(b, 15, 12, 20, 12); b.map(SKULL, 1, 3, BP); [[24, 8], [13, 1]].forEach((p) => { b.set(p[0], p[1], BONE[3]); b.set(p[0] + 1, p[1], BONE[1]); }); }
        else if (v === 1) { for (let i = 0; i < 9; i++) { b.rect(8 + i * 2, 11 - (i > 5 ? 1 : 0), 2, 2, BONE[i % 2 ? 2 : 3]); b.set(8 + i * 2, 11 - (i > 5 ? 1 : 0), BONE[4]); } [[10, 8], [13, 10], [16, 10], [19, 8], [22, 6]].forEach((r) => rib(b, r[0], 10, r[1], 1)); b.map(SKULL.slice(0, 8), 0, 4, BP); bone(b, 11, 13, 17, 13); }
        else { b.map(OX, 1, 0, BP); bone(b, 17, 11, 24, 8); bone(b, 18, 5, 23, 2); b.rect(3, 11, 3, 1, BONE[3]); b.rect(3, 12, 3, 1, BONE[1]); b.set(14, 13, BONE[2]); b.set(15, 13, BONE[1]); }
    };

    /* ---------- pedra trabalhada ---------- */
    D.pillar = (b, o) => {   // 20 x 40: um dos três modelos (tecla R no editor) está quebrado
        const n = o.id | 0, broken = V3(o) === 1, P = ROCK[o.tone] || ROCK.sand, top = broken ? 13 + n % 3 * 2 : 8;
        const slab = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / (w - 1); b.set(x + i, y + j, P[j === 0 ? 4 : j === h - 1 ? 0 : u < 0.12 ? 4 : u < 0.6 ? 3 : u < 0.88 ? 2 : 1]); } };
        for (let x = 4; x < 16; x++) { const u = (x - 3.5) / 12, cut = broken ? top + rnd(abs(x - 8) * 0.7 + h2(x >> 1, 3, n) * 3) : top, fl = (x - 4) % 3; for (let y = cut; y < 34; y++) { let k = fl === 2 ? 0 : fl === 0 ? (u < 0.5 ? 4 : 3) : u < 0.6 ? 3 : 2; if (u > 0.7) k = max(0, k - 1); if (broken && y < cut + 2) k = y === cut ? 4 : 3; if (k > 1 && h2(x, y, 6) > 0.93) k--; b.set(x, y, P[k]); } }   // caneluras
        b.line(12, top + 6, 10, top + 11, P[0]); b.line(10, top + 11, 13, top + 16, P[0]); [22, 23].forEach((y) => { if (y > top + 3) for (let x = 4; x < 16; x++) if (y === 22) b.set(x, y, P[0]); else b.set(x, y, P[x < 11 ? 4 : 2]); });
        slab(3, 33, 14, 3); slab(1, 36, 18, 4); if (!broken) { slab(4, 7, 12, 2); slab(2, 4, 16, 3); slab(0, 1, 20, 4); [[1, 5], [16, 5]].forEach((q) => { oval(b, q[0] + 1.5, q[1] + 1.5, 2.6, 2.6, P[2]); oval(b, q[0] + 1.5, q[1] + 1.5, 1.4, 1.4, P[0]); b.set(q[0], q[1], P[4]); }); } else stone(b, 16, 37, 4.4, 3.2, P, 5 + n);
        if (o.tone === 'moss') { moss(b, 3, broken ? top + 3 : 5, 12, n); ivy(b, 6, top + 3, 14, n); } if (o.tone === 'moss' || o.tone === 'grey') tuft(b, 2, 39, n);
    };
    D.gravestone = (b, o) => {   // 17 x 22
        const v = V3(o), P = v === 1 ? ROCK.moss : ROCK.grey, sh = (x, y, u) => P[u < 0.12 ? 4 : u < 0.62 ? (h2(x >> 1, y, 5) > 0.85 ? 2 : 3) : u < 0.86 ? 2 : 1];
        if (v === 2) { shape(b, [6, 18, 6, 9, 2, 9, 2, 5, 6, 5, 6, 0, 11, 0, 11, 5, 15, 5, 15, 9, 11, 9, 11, 18], sh); b.rect(6, 0, 5, 1, P[4]); b.rect(2, 5, 4, 1, P[4]); b.rect(11, 5, 4, 1, P[4]); [[2, 8], [11, 8]].forEach((q) => b.rect(q[0], q[1], 4, 1, P[0])); b.rect(8, 6, 1, 2, P[0]); b.line(9, 11, 7, 14, P[0]); oval(b, 8.5, 7, 4.4, 4.4, (x, y, a, c) => (a * a + c * c > 0.62 && !b.get(x, y) ? P[2] : null)); }
        else { const p = v ? [2, 18, 2, 4, 5, 1, 9, 2, 12, 4, 15, 9, 15, 18] : [2, 18, 2, 6, 4, 2, 8.5, 0, 13, 2, 15, 6, 15, 18]; shape(b, p, sh); for (let x = 2; x < 15; x++) for (let y = 0; y < 12; y++) if (b.get(x, y)) { b.set(x, y, P[4]); break; }
            if (!v) { b.map(['..d..', '.ddd.', '..d..', '..d..'].map((r) => r), 6, 4, { d: P[0] }); [[5, 10, 7], [4, 12, 9], [6, 14, 5]].forEach((l) => { for (let i = 0; i < l[2]; i++) if (i % 4 !== 3) b.set(l[0] + i, l[1], P[1]); b.rect(l[0], l[1] + 1, l[2], 1, P[4 - (l[0] & 1)]); }); } else { [[5, 7, 6], [4, 9, 8], [5, 11, 5]].forEach((l) => { for (let i = 0; i < l[2]; i++) if (i % 3 !== 2) b.set(l[0] + i, l[1], P[1]); }); b.line(11, 5, 9, 9, P[0]); b.line(9, 9, 12, 14, P[0]); moss(b, 2, 4, 6, 3); } }
        for (let i = 0; i < 17; i++) { b.set(i, 18, P[4]); b.set(i, 19, P[i < 11 ? 3 : 2]); b.set(i, 20, P[i < 11 ? 2 : 1]); } for (let i = 0; i < 17; i++) { const d = 1 + rnd(h2(i >> 1, 5, v) * 1.6); for (let j = 0; j < d; j++) b.set(i, 21 - j, SOIL[j === d - 1 ? 3 : 1]); } tuft(b, 2, 21, v); if (v === 0) { b.line(13, 20, 13, 17, LEAF[1]); bloom(b, 13, 16, RED, 1); b.set(12, 19, LEAF[2]); } else tuft(b, 14, 21, 1);
    };
    D.sarcophagus = (b) => {   // 36 x 22: tampo com a espada do dono, visto um pouco de cima
        const P = ROCK.grey, G = ['#74461a', '#b47a26', '#e6b444', '#fdeaa0']; for (let y = 11; y < 20; y++) for (let x = 1; x < 35; x++) b.set(x, y, P[y === 11 ? 0 : (x - 1) % 8 === 0 ? 1 : (x - 1) % 8 === 1 ? 3 : y === 19 ? 1 : 2]);
        for (let i = 0; i < 4; i++) { const x = 4 + i * 8; b.rect(x, 13, 4, 5, P[1]); b.rect(x, 13, 4, 1, P[0]); b.set(x + 1, 14, G[2]); b.set(x + 2, 15, G[3]); b.set(x + 1, 16, G[2]); b.set(x + 2, 16, G[1]); } b.rect(0, 19, 36, 3, P[3]); b.rect(0, 19, 36, 1, P[4]); b.rect(0, 21, 36, 1, P[0]);
        shape(b, [2, 1, 34, 1, 36, 11, 0, 11], (x, y, u, v) => P[v < 0.12 || u < 0.03 ? 4 : v > 0.86 ? 2 : 3]); b.rect(0, 9, 36, 2, P[2]); b.rect(0, 9, 36, 1, P[4]); shape(b, [4, 2, 32, 2, 33, 8, 3, 8], P[2]);   // tampa
        b.rect(12, 4, 18, 3, P[4]); b.rect(12, 5, 18, 1, '#ffffff'); b.rect(12, 7, 18, 1, P[1]); b.rect(30, 5, 1, 1, P[4]); b.rect(10, 2, 2, 7, G[2]); b.rect(10, 2, 1, 7, G[3]); b.rect(10, 8, 2, 1, G[0]); b.rect(6, 5, 4, 1, G[1]); b.rect(6, 4, 4, 1, G[3]); b.rect(4, 4, 2, 2, G[2]); b.set(4, 4, G[3]);   // espada em relevo
        b.line(24, 10, 26, 14, P[0]); b.line(26, 14, 24, 18, P[0]); [[2, 21, 0], [33, 21, 1]].forEach((t) => tuft(b, t[0], t[1], t[2]));
    };
    D.well = (b) => {   // 29 x 34
        const P = ROCK.grey; blocks(b, 4, 20, 21, 13, P, 7, 4, 2); b.rect(3, 18, 23, 3, P[3]); b.rect(3, 18, 23, 1, P[4]); b.rect(3, 20, 23, 1, P[1]); [8, 14, 20].forEach((x) => b.set(x, 19, P[1])); shape(b, [6, 14, 23, 14, 25, 18, 4, 18], (x, y) => (y < 15 ? P[1] : y < 16 ? BLUE[0] : x > 9 && x < 15 && y === 16 ? BLUE[3] : BLUE[1])); b.rect(4, 17, 21, 1, P[4]); b.rect(3, 18, 23, 1, P[3]);
        [4, 23].forEach((x) => { for (let y = 8; y < 19; y++) { b.set(x, y, WOOD[3]); b.set(x + 1, y, WOOD[1]); } }); b.rect(6, 10, 17, 2, WOOD[2]); b.rect(6, 10, 17, 1, WOOD[3]); b.rect(12, 9, 5, 4, STRAW[2]); [13, 15].forEach((x) => b.rect(x, 9, 1, 4, STRAW[1])); b.rect(25, 10, 2, 1, IRON[2]); b.rect(26, 10, 1, 4, IRON[3]);
        b.rect(17, 13, 1, 2, STRAW[3]); b.rect(15, 15, 5, 5, WOOD[2]); b.rect(15, 15, 5, 1, PALE[3]); b.rect(15, 15, 1, 5, WOOD[3]); b.rect(19, 16, 1, 4, WOOD[0]); b.rect(15, 17, 5, 1, IRON[2]);   // balde na sarilha
        shape(b, [0, 9, 14.5, 0, 29, 9], (x, y, u) => { const c = ['#4a1c1a', '#7c3226', '#a84c34', '#d07a4e'], r = y % 3, s = (x + (Math.floor(y / 3) % 2) * 2) % 4; return c[r === 2 ? 0 : s === 3 ? 1 : r === 0 ? 3 : u > 0.7 ? 1 : 2]; }); for (let i = 0; i < 15; i++) { const y = 9 - rnd(i * 0.62); b.set(i, y, '#e09a68'); b.set(28 - i, y, '#8c3c2c'); } b.rect(0, 9, 29, 1, WOOD[0]); [[3, 33, 0], [25, 33, 1]].forEach((t) => tuft(b, t[0], t[1], t[2]));
    };

    /* ---------- madeira e pano ---------- */
    const FL = [['#64141c', '#a02430', '#d8443c', '#ff8a6a'], ['#1c2c62', '#2a4c9c', '#4478d0', '#8ab8f4'], ['#123e2a', '#1f6a40', '#3a9c58', '#86d488'], ['#361a5a', '#5c2f92', '#8a54c4', '#c49af0'], ['#7a4210', '#b8701c', '#eaa030', '#ffdc7c']];
    D.banner = (b, o, f) => {   // 16 x 42
        const P = FL[(o.v ? o.v - 1 : 0) % 5], p = (f || 0) / 14 * TAU; post(b, 7, 3, 2, 37, DARKW); round(b, 8, 38, 40, (k) => 2.6 + k * 1.6, IRON, 1); b.rect(7, 0, 2, 1, GOLD[3]); b.rect(6, 1, 4, 2, GOLD[2]); b.set(9, 2, GOLD[0]);
        for (let y = 5; y < 32; y++) { const k = (y - 5) / 27, dx = sin(p - k * 3.4) * k * 1.7; for (let x = 0; x < 13; x++) { const tail = 23 + (abs(x - 6) * 0.65); if (y - 5 > tail) continue; const w = sin(p - k * 3.4 + x * 0.35); let c = x === 0 || x === 12 || y - 5 > tail - 1.2 ? GOLD[x < 6 ? 2 : 1] : P[w > 0.45 ? 3 : w > -0.35 ? 2 : 1]; if (y < 7) c = P[1]; b.set(1.5 + x + dx, y, c); } }
        const e = sin(p - 1.4) * 0.8; b.map(['G.G.G', 'GGGGG', 'gGhGg', 'ggggg'], 5 + rnd(e), 14, { G: GOLD[3], g: GOLD[2], h: P[0] }); b.map(['.G.', 'GgG', '.G.'], 6 + rnd(e), 21, { G: GOLD[2], g: GOLD[3] });
        b.rect(0, 3, 16, 2, WOOD[2]); b.rect(0, 3, 16, 1, WOOD[3]); b.rect(0, 3, 1, 2, GOLD[2]); b.rect(15, 3, 1, 2, GOLD[1]);
    };
    D.flagpole = (b, o, f) => {   // 30 x 68
        const P = FL[(o.v ? o.v - 1 : 0) % 5], p = (f || 0) / 10 * TAU; for (let y = 4; y < 63; y++) { b.set(3, y, PALE[2]); b.set(4, y, WOOD[2]); b.set(5, y, WOOD[0]); } [20, 40].forEach((y) => { b.rect(3, y, 3, 2, IRON[2]); b.set(3, y, IRON[3]); }); oval(b, 4.5, 2.4, 2.6, 2.4, (x, y, u, v) => GOLD[u + v < -0.4 ? 3 : u + v < 0.6 ? 2 : 1]);
        for (let i = 0; i < 24; i++) { const k = i / 24, dy = sin(p - k * 5) * k * 2.2, s = cos(p - k * 5) * min(1, k * 3); for (let j = 0; j < 15; j++) { const cut = i > 18 && abs(j - 7) < (i - 18); if (cut) continue; let c = P[s > 0.35 ? 3 : s > -0.4 ? 2 : 1]; if (j === 0 || j === 14) c = P[j ? 1 : 3]; if (j > 5 && j < 9 && !(i > 7 && i < 15)) c = GOLD[s > -0.2 ? 3 : 2]; b.set(6 + i, 6 + j + dy, c); } }
        const dy = sin(p - 2.3) * 1; oval(b, 17.5, 13.5 + dy, 3.6, 3.6, GOLD[1]); oval(b, 17, 13 + dy, 2.8, 2.8, GOLD[3]); blocks(b, 0, 62, 10, 6, ROCK.grey, 5, 3, 3); b.rect(0, 62, 10, 1, ROCK.grey[4]);
    };
    D.bunting = (b, o, f) => {   // 111 x 55
        const p = (f || 0) / 16 * TAU, S = [[RED, GOLD, BLUE, LEAF, ORANGE, PURP], [WHITE, BLUE, ICE, WHITE, BLUE, ICE], [PINK, GOLD, WHITE, LEAF, PINK, GOLD]][(o.v ? o.v - 1 : 0) % 3]; [1, 107].forEach((x) => { for (let y = 3; y < 54; y++) { b.set(x, y, WOOD[3]); b.set(x + 1, y, WOOD[2]); b.set(x + 2, y, WOOD[0]); } [10, 12, 30].forEach((y) => b.rect(x, y, 3, 1, STRAW[2])); b.rect(x - 1, 52, 5, 3, ROCK.grey[2]); b.rect(x - 1, 52, 5, 1, ROCK.grey[4]); oval(b, x + 1.5, 1.8, 2.4, 2.2, (q, y, u, v) => GOLD[u + v < 0 ? 3 : 1]); });
        const at = (k) => 5 + 47 * k * (1 - k) + sin(p) * sin(k * PI); for (let x = 3; x < 108; x++) b.set(x, at((x - 2) / 106), STRAW[3]);
        for (let i = 0; i < 12; i++) { const c = 7.5 + i * 8.6, y = at((c - 2) / 106) + 1, s = sin(p * 2 + i * 1.1) * 1.5, P = S[i % 6]; for (let j = 0; j < 9; j++) { const w = 3.6 * (1 - j / 9), m = c + s * j / 9; for (let x = rnd(m - w); x <= rnd(m + w); x++) b.set(x, y + j, P[j === 0 ? 1 : x < m - w * 0.25 ? 3 : x < m + w * 0.5 ? 2 : 1]); } }
    };
    D.clothesline = (b, o, f) => {   // 62 x 38
        const p = (f || 0) / 14 * TAU; [2, 58].forEach((x) => { post(b, x, 3, 3, 34, WOOD); b.rect(x - 2, 4, 7, 2, WOOD[2]); b.rect(x - 2, 4, 7, 1, PALE[2]); b.rect(x, 2, 3, 1, PALE[3]); tuft(b, x, 37, x); }); const at = (x) => 6 + 3 * (1 - Math.pow((x - 31) / 29, 2)); for (let x = 5; x < 58; x++) b.set(x, at(x), STRAW[3]);
        const cloth = (x, w, h, P, k, cut) => { const y = rnd(at(x + w / 2)); for (let j = 0; j < h; j++) { const q = j / h, dx = sin(p + k + q * 1.4) * 1.6 * q; for (let i = 0; i < w; i++) { if (cut && cut(i, j)) continue; const s = sin(i * 0.9 + p + k); b.set(x + i + dx, y + j, P[j === h - 1 ? 1 : s > 0.4 ? 3 : s > -0.6 ? 2 : 1]); } } [x + 1, x + w - 2].forEach((c) => { b.rect(c, y - 1, 1, 3, PALE[2]); }); };
        cloth(7, 12, 15, WHITE, 0); cloth(21, 9, 17, BLUE, 1.4, (i, j) => j > 6 && abs(i - 4) < 1); cloth(32, 12, 13, PINK, 2.6, (i, j) => (j > 4 && (i < 2 || i > 9)) || (j === 0 && i > 3 && i < 8)); cloth(46, 10, 16, GOLD, 3.7, null);
    };
    D.noticeboard = (b) => {   // 33 x 35
        [4, 26].forEach((x) => { post(b, x, 8, 3, 26, DARKW); }); b.rect(2, 11, 29, 17, WOOD[1]); b.rect(2, 11, 29, 1, WOOD[3]); b.rect(2, 26, 29, 2, WOOD[2]); b.rect(2, 27, 29, 1, WOOD[0]); [2, 29].forEach((x, i) => b.rect(x, 11, 2, 17, WOOD[i ? 1 : 3])); for (let y = 13; y < 26; y++) for (let x = 4; x < 29; x++) b.set(x, y, h2(x, y, 3) > 0.85 ? '#a8743e' : h2(x >> 1, y >> 1, 9) > 0.8 ? '#dcae6c' : '#c8965a'); b.rect(4, 13, 25, 1, '#7a4c28');
        const note = (x, y, w, h, c, pin, sl) => { b.rect(x, y, w, h, c); b.rect(x + w, y + 1, 1, h, '#8a5c30'); b.rect(x + 1, y + h, w, 1, '#8a5c30'); for (let j = 3; j < h - 1; j += 2) b.rect(x + 1, y + j, w - 2 - (j % 4 === 1 ? 1 : 0), 1, sl || '#a89878'); b.set(x + (w >> 1), y, pin[2]); b.set(x + (w >> 1), y + 1, pin[1]); }; note(5, 15, 7, 9, '#fff8e0', RED); note(14, 14, 6, 6, '#ffe7a0', BLUE); note(22, 15, 6, 8, '#f6f0de', RED); note(14, 21, 7, 4, '#d6ecfa', GOLD, '#8aa8c0'); b.rect(24, 20, 2, 2, RED[2]);
        shape(b, [0, 11, 0, 9, 16.5, 0, 33, 9, 33, 11, 16.5, 4], (x, y, u) => { const c = ['#561c1c', '#8e3428', '#bc5038', '#e4845a']; return c[(x + y * 2) % 5 === 0 ? 0 : x < 16 ? ((x + y) % 5 < 2 ? 3 : 2) : 1 + ((x + y) % 5 < 2 ? 1 : 0)]; }, '#3a1614'); b.rect(15, 5, 3, 6, WOOD[2]); b.rect(15, 5, 1, 6, WOOD[3]); [[4, 34, 0], [28, 34, 1]].forEach((t) => tuft(b, t[0], t[1], t[2]));
    };
    D.veggies = (b, o) => {   // 43 x 31, rente ao chão
        for (let y = 0; y < 31; y++) for (let x = 0; x < 43; x++) { const e = min(x, 42 - x, y, 30 - y); if (e === 0 && h2(x >> 1, y >> 1, 2) > 0.6) continue; const r = y % 10, q = h2(x >> 1, y, 6); b.set(x, y, SOIL[e < 1 ? 1 : r < 2 || r > 8 ? 0 : r === 2 ? 3 : q > 0.8 ? 3 : q < 0.15 ? 1 : 2]); }
        for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = 5 + i * 6.5, y = 6 + r * 10, k = (r + V3(o)) % 3; if (k === 0) { oval(b, x, y, 3.4, 3, (q, w, u, v) => LEAF[u * u + v * v > 0.7 ? 1 : h2(q, w, i) > 0.6 ? 3 : 2]); oval(b, x, y, 1.8, 1.6, '#c4ee8c'); b.set(x, y, '#8fd86a'); } else if (k === 1) { [[-2, -3], [0, -4], [2, -3], [-1, -2], [1, -2]].forEach((p, j) => { b.line(x, y, x + p[0], y + p[1], LEAF[1 + j % 3]); }); b.rect(x - 1, y, 3, 2, ORANGE[2]); b.set(x - 1, y, ORANGE[3]); b.set(x + 1, y + 1, ORANGE[1]); } else { b.rect(x, y - 5, 1, 7, WOOD[3]); leaves(b, [[x - 1, y - 2, 2.6, 2.2], [x + 1.5, y, 2.4, 2]], LEAF, i + 5); [[-2, -1], [2, 0], [0, 1]].forEach((p) => { b.set(x + p[0], y + p[1], RED[3]); b.set(x + p[0] + 1, y + p[1], RED[2]); b.set(x + p[0], y + p[1] + 1, RED[2]); b.set(x + p[0] + 1, y + p[1] + 1, RED[1]); }); } }
    };
    D.scarecrow = (b, o, f) => {   // 26 x 39
        const s = sin((f || 0) / 14 * TAU), d = rnd(s * 0.8); post(b, 12, 22, 3, 16, WOOD); for (let i = 0; i < 24; i++) { b.set(1 + i, 17 + rnd((i - 12) / 12 * d), WOOD[3]); b.set(1 + i, 18 + rnd((i - 12) / 12 * d), WOOD[1]); }
        shape(b, [7, 15, 19, 15, 19, 21, 20, 31, 17, 29, 15, 32, 13, 30, 10, 32, 8, 29, 6, 31, 7, 21], (x, y, u) => ((x + 1) % 5 === 0 || y % 5 === 0 ? BLUE[0] : BLUE[u < 0.35 ? 2 : u < 0.8 ? 1 : 0])); [[2, 7, -1], [19, 24, 1]].forEach((a) => shape(b, [a[0], 15 + a[2] * d, a[1], 15, a[1], 21, a[0], 20 + a[2] * d], (x, y, u, v) => BLUE[v < 0.35 ? 2 : (x + 1) % 5 === 0 ? 0 : 1], '#141c38')); b.rect(7, 25, 12, 1, STRAW[2]); b.rect(14, 26, 1, 3, STRAW[2]); b.rect(8, 21, 4, 3, RED[2]); b.rect(8, 21, 4, 1, RED[3]); b.set(8, 23, GOLD[3]);
        [[1, -1], [24, 1]].forEach((h) => [-2, 0, 2].forEach((q) => { b.line(h[0], 18 + h[1] * d, h[0] + h[1] * 2, 18 + q + h[1] * d, STRAW[3]); })); [[9, 32], [13, 33], [16, 32]].forEach((q) => b.rect(q[0], q[1] - 1, 1, 2, STRAW[2]));
        oval(b, 13 + d, 10.5, 4.6, 4.8, (x, y, u, v) => (h2(x, y, 4) > 0.86 ? '#c49a5a' : u < -0.2 ? '#f6dfa4' : u < 0.5 ? '#e4c480' : '#b88c50')); [[10, 9], [14, 9]].forEach((e) => { b.rect(e[0] + d, e[1], 2, 2, '#2a1a14'); }); b.set(12 + d, 11, ORANGE[1]); b.set(13 + d, 11, ORANGE[2]); for (let i = 0; i < 6; i++) b.set(10 + i + d, 13 + (i === 0 || i === 5 ? -1 : 0), i % 2 ? '#2a1a14' : '#6a4426'); [8, 11, 14, 17].forEach((x, i) => b.set(x + d, 14 + (i & 1), STRAW[2]));
        shape(b, [9 + d, 6, 11 + d, 1, 14 + d, -2, 16 + d, 1, 18 + d, 6], (x, y, u) => STRAW[(x + y) % 4 === 0 ? 1 : u < 0.4 ? 3 : u < 0.8 ? 2 : 1]); oval(b, 13 + d, 6.5, 8, 2, (x, y, u, v) => STRAW[v < -0.2 ? 3 : x % 3 ? 2 : 1]); b.rect(9 + d, 4, 9, 2, RED[1]); b.rect(9 + d, 4, 5, 1, RED[2]); tuft(b, 9, 38, 0); tuft(b, 18, 38, 1);
    };
    D.flowerarch = (b, o) => {   // 68 x 60
        const s = (o.id | 0) * 9; [4, 60].forEach((x) => { [0, 4].forEach((i) => { for (let y = 22; y < 59; y++) { b.set(x - 1 + i, y, '#fffdf4'); b.set(x + i, y, '#c8c0b4'); } }); for (let y = 25; y < 57; y += 5) { b.line(x, y, x + 3, y + 3, '#e6ded0'); } b.rect(x - 2, 58, 8, 2, ROCK.grey[3]); b.rect(x - 2, 59, 8, 1, ROCK.grey[1]); });
        const bl = []; for (let i = 0; i <= 22; i++) { const a = PI + PI * i / 22; bl.push([34 + cos(a) * 28, 25 + sin(a) * 23.5, 3.8 + rr(s, i) * 1.4, 3.6 + rr(s, i + 30) * 1.2]); } leaves(b, bl, LEAF, 5 + s); [[6, 0], [62, 1]].forEach((q) => { const l = []; for (let y = 27; y < 58; y += 5) l.push([q[0] + sin(y * 0.6 + q[1]) * 2, y, 3 + rr(s, y) * 1, 2.8]); leaves(b, l, LEAF, 9 + s + q[1]); });
        const Q = [PINK, WHITE, PURP, GOLD, RED]; for (let i = 0; i < 17; i++) { const a = PI + PI * i / 16, r = (i % 2 ? 1.8 : -1.6); bloom(b, 34 + cos(a) * (28 + r), 25 + sin(a) * (23.5 + r), Q[(i + s) % 5], i % 3 !== 1); } [6, 62].forEach((x, k) => { for (let i = 0; i < 6; i++) bloom(b, x + (i % 2 ? 2 : -2), 29 + i * 5, Q[(i * 2 + k + s) % 5], i % 2 === 0); }); [6, 62].forEach((x, i) => tuft(b, x - 2, 59, i));
    };
    D.snowman = (b) => {   // 23 x 33
        const S = ['#7f9cc0', '#b0c8e0', '#dfeaf6', '#ffffff'], ball = (cx, cy, r, k) => oval(b, cx, cy, r, r * (k || 0.94), (x, y, u, v) => { const l = -(u * 0.6 + v * 0.7); return S[l > 0.05 ? 3 : l > -0.35 ? 2 : l > -0.68 ? 1 : 0]; }); ball(11.5, 25, 8.4); limb(b, 6, 16, -2.6, 7, 1.4, 1, DARKW, 3, 0); limb(b, 17, 16, -0.6, 7, 1.4, 1, DARKW, 4, 0); [[0, 10], [2, 9], [21, 9], [23, 11]].forEach((p) => b.set(p[0], p[1], DARKW[2])); for (let x = 7; x < 17; x++) b.set(x, 18, S[0]); ball(11.5, 14.6, 6); ball(11.5, 7, 4.8, 1);
        b.rect(6, 10, 11, 2, RED[2]); b.rect(6, 10, 5, 1, RED[3]); b.rect(6, 11, 11, 1, RED[1]); b.rect(14, 12, 3, 5, RED[2]); b.rect(16, 12, 1, 5, RED[1]); b.set(14, 17, RED[3]); b.set(16, 17, RED[2]); [[9, 6], [13, 6]].forEach((e) => { b.rect(e[0], e[1], 1, 2, '#1c1a26'); }); b.rect(11, 8, 4, 1, ORANGE[2]); b.rect(11, 7, 2, 1, ORANGE[3]); b.set(15, 8, ORANGE[1]); [[11, 14], [11, 17], [11, 23]].forEach((p) => { b.set(p[0], p[1], '#2a2838'); b.set(p[0] + 1, p[1], '#56546a'); });
        b.rect(5, 2, 13, 2, IRON[1]); b.rect(5, 2, 7, 1, IRON[3]); b.rect(7, -4, 9, 6, IRON[1]); b.rect(7, -4, 2, 6, IRON[2]); b.rect(7, -4, 9, 1, IRON[3]); b.rect(7, 0, 9, 2, RED[2]); b.rect(7, 0, 4, 1, RED[3]); b.set(14, 0, LEAF[3]); b.set(15, -1, LEAF[2]); for (let x = 1; x < 22; x++) b.set(x, 32, S[x < 12 ? 3 : 2]);
    };
    D.brazier = (b, o, f) => {   // 20 x 30
        [[5, 17, 2, 29], [14, 17, 17, 29], [10, 18, 10, 29]].forEach((l) => { b.line(l[0], l[1], l[2], l[3], IRON[3]); b.line(l[0] + 1, l[1], l[2] + 1, l[3], IRON[1]); }); b.rect(5, 24, 11, 1, IRON[2]); flame(b, 6.5, 12, 7, 9, (f + 3) % 8, 8); flame(b, 14, 12, 7, 10, (f + 6) % 8, 8); flame(b, 10, 13, 11, 16, f || 0, 8);
        for (let y = 11; y < 19; y++) { const w = 9.4 * sqrt(1 - Math.pow((y - 11) / 9, 2)); for (let x = rnd(10 - w); x < rnd(10 + w); x++) { const u = (x + 0.5 - 10) / 10; b.set(x, y, IRON[u < -0.55 ? 2 : u < -0.15 ? 3 : u < 0.4 ? 2 : u < 0.75 ? 1 : 0]); } } b.rect(0, 11, 20, 2, IRON[2]); b.rect(0, 11, 12, 1, IRON[3]); b.rect(0, 13, 20, 1, IRON[0]); [3, 7, 11, 15].forEach((x, i) => { b.set(x, 15, FIRE[(i + (f || 0)) % 2 ? 1 : 2]); b.set(x + 1, 16, FIRE[1]); });
    };
    D.torch = (b, o, f, z, w, h) => {   // 14 x 33 (nas masmorras antigas, 11 x 25): cabo em cone preso num aro de ferro
        const cx = w / 2, t = rnd(h * 0.4); for (let y = t + 2; y < h; y++) { const r = 2.1 - (y - t) / (h - t) * 1.1; for (let x = rnd(cx - r); x < rnd(cx + r); x++) b.set(x, y, WOOD[x < cx - 0.6 ? 3 : x < cx + 0.6 ? 2 : 0]); } const m = rnd(h * 0.66); b.rect(cx - 3, m, 6, 2, IRON[2]); b.rect(cx - 3, m, 3, 1, IRON[3]); b.rect(cx - 1, m + 2, 2, 1, IRON[1]);
        flame(b, cx, t + 1, w * 0.72, h * 0.4, f || 0, 6); b.rect(cx - 3, t, 6, 1, IRON[3]); b.rect(cx - 3, t + 1, 6, 2, IRON[1]); b.rect(cx - 3, t + 1, 2, 2, IRON[2]); b.set(cx, t + 1, FIRE[1]); b.rect(cx - 2, t + 3, 4, 1, STRAW[1]);
    };
    D.campfire = (b, o, f) => {   // 20 x 17
        [[2, 13], [5, 15], [10, 16], [15, 15], [18, 13]].forEach((s, i) => { if (i === 0 || i === 4) stone(b, s[0], s[1], 2.6, 2, ROCK.grey, 50 + i); }); for (let x = 3; x < 17; x++) { b.set(x, 13, '#2a1a18'); b.set(x, 14, (x + (f || 0)) % 3 ? FIRE[0] : FIRE[2]); } const log = (x0, y0, x1, y1) => { for (let i = 0; i < 3; i++) b.line(x0, y0 + i, x1, y1 + i, WOOD[i === 0 ? 3 : i === 1 ? 2 : 0]); b.rect(x0 - (x0 < x1 ? 1 : 0), y0, 2, 3, PALE[2]); b.set(x0, y0 + 1, PALE[0]); };
        flame(b, 6.5, 12, 6, 8, ((f || 0) + 2) % 6, 6); flame(b, 13.5, 12, 6, 9, ((f || 0) + 4) % 6, 6); flame(b, 10, 13, 10, 15, f || 0, 6); log(3, 11, 14, 13); log(17, 11, 6, 13); [[5, 15.4], [10, 16], [15, 15.4]].forEach((s, i) => stone(b, s[0], s[1] - 0.6, 2.8, 1.9, ROCK.grey, 54 + i));
    };
    D.totem = (b) => {   // 22 x 56
        const FACE = [ORANGE, ['#0f4a44', '#1f7a6c', '#34a890', '#86e0c0'], RED]; [[3, 41, 2], [3, 27, 1], [3, 13, 0]].forEach((q, i) => { const y = q[1], P = FACE[q[2]], h = 14; for (let j = 0; j < h; j++) for (let x = 0; x < 16; x++) { const u = x / 15; b.set(q[0] + x, y + j, j === h - 1 ? P[0] : P[j === 0 ? 3 : u < 0.12 ? 3 : u < 0.66 ? 2 : u < 0.88 ? 1 : 0]); }
            b.rect(4, y + 2, 14, 1, P[0]); [[5, 0], [12, 1]].forEach((e) => { b.rect(e[0], y + 3, 5, 4, '#fff4d8'); b.rect(e[0] + 1 + e[1], y + 4, 2, 2, '#1c1420'); b.rect(e[0], y + 3, 5, 1, WHITE[1]); }); b.rect(10, y + 5, 2, 4, P[3]); b.rect(11, y + 6, 1, 3, P[0]);
            if (i === 0) { b.rect(6, y + 9, 10, 3, '#3a1418'); [6, 9, 12, 15].forEach((x) => b.rect(x, y + 9, 1, 2, '#fff4d8')); } else if (i === 1) { b.rect(7, y + 10, 8, 2, '#fff0c8'); [9, 11, 13].forEach((x) => b.rect(x, y + 10, 1, 2, P[0])); } else { shape(b, [8, y + 7, 14, y + 7, 11, y + 13], (x, yy, u) => GOLD[u < 0.5 ? 3 : 1], '#5a2410'); } });
        [[-1, 1], [1, 0]].forEach((s) => { const x = s[0] < 0 ? 3 : 19; for (let k = 0; k < 4; k++) shape(b, [x, 17 + k * 2, x + s[0] * (8 - k), 10 + k * 4, x + s[0] * (6 - k), 15 + k * 4, x, 20 + k * 2], (a, c, u, v) => (v < 0.35 ? GOLD : [RED, BLUE][k % 2])[2 - (s[0] > 0 ? 1 : 0)], '#2a1420'); });   // asas
        [[5, BLUE, 3], [11, RED, 0], [17, LEAF, 3]].forEach((q) => shape(b, [q[0] - 2.4, 13, q[0] - 2.2, q[2] + 4, q[0], q[2] - 1, q[0] + 2.2, q[2] + 4, q[0] + 2.4, 13], (x, y, u) => (abs(x - q[0]) < 1 && u > 0.4 && u < 0.65 ? q[1][0] : q[1][u < 0.45 ? 3 : u < 0.75 ? 2 : 1]), '#2a1420')); b.rect(2, 12, 18, 2, GOLD[2]); b.rect(2, 12, 12, 1, GOLD[3]); b.rect(1, 54, 20, 2, DARKW[2]); b.rect(1, 54, 20, 1, DARKW[3]); tuft(b, 2, 55, 0); tuft(b, 19, 55, 1);
    };
    D.netrack = (b) => {   // 39 x 30
        [1, 34].forEach((x) => { post(b, x, 3, 3, 26, WOOD); b.rect(x, 2, 3, 1, PALE[3]); }); b.rect(0, 5, 39, 2, WOOD[2]); b.rect(0, 5, 39, 1, PALE[2]); [2, 35].forEach((x) => { b.rect(x - 1, 4, 3, 1, STRAW[3]); b.rect(x - 1, 7, 3, 1, STRAW[1]); });
        for (let x = 5; x < 34; x++) { const sag = 22 + rnd(sin((x - 5) / 29 * PI * 3) * 1.6); for (let y = 7; y < sag; y++) { const q = (x + y) % 6 === 0, w = (x - y + 60) % 6 === 0; b.set(x, y, q && w ? '#fff6da' : q || w ? (y > 15 ? '#d4c69c' : '#ece0ba') : y > 15 ? '#6e6a58' : '#807a64'); } b.set(x, sag, STRAW[1]); }
        [[8, 23], [16, 21], [24, 23], [31, 22]].forEach((p, i) => { const P = i % 2 ? WHITE : RED; oval(b, p[0], p[1] + 1, 2.2, 2.2, (x, y, u, v) => P[u + v < -0.5 ? 3 : u + v < 0.6 ? 2 : 1]); }); shape(b, [20, 12, 24, 10, 28, 12, 30, 10, 30, 15, 28, 13, 24, 15], (x, y, u, v) => (v < 0.35 ? '#dff0fa' : v < 0.7 ? '#9cc0d8' : '#5c86a8'), '#2a3a4e'); b.set(21, 12, '#16202c');
    };
    D.boat = (b, o) => {   // 72 x 35: barco a remo ou com vela
        const sail = V3(o) === 1, HULL = ['#3a1e14', '#6c3e22', '#9c6234', '#cc9254'];
        if (sail) { for (let y = 1; y < 24; y++) { b.set(35, y, WOOD[3]); b.set(36, y, WOOD[1]); } shape(b, [38, 3, 40, 4, 55, 19, 38, 19], (x, y, u, v) => (y === 9 || y === 10 || y === 15 || y === 16 ? (u < 0.6 ? RED[2] : RED[1]) : u < 0.55 ? '#fff8e6' : u < 0.85 ? '#eadcbc' : '#c8b490'), '#6a5a44'); shape(b, [34, 5, 34, 19, 22, 19], (x, y, u) => (u > 0.5 ? '#fff4dc' : '#dccba6'), '#6a5a44'); b.rect(37, 0, 6, 2, RED[2]); b.rect(37, 0, 6, 1, RED[3]); b.rect(20, 20, 37, 1, WOOD[2]); }
        const top = (x) => 20 - rnd(5.4 * Math.pow(abs(x - 36) / 36, 2.6)); for (let x = 1; x < 71; x++) { const u = (x - 36) / 35, t = top(x), bot = rnd(22 + 11 * Math.pow(max(0, 1 - u * u * u * u), 0.55)); for (let y = t; y <= bot; y++) { const d = y - t; b.set(x, y, d === 0 ? PALE[3] : d === 1 ? PALE[1] : d < 5 ? (d === 4 ? HULL[2] : '#4a2a1c') : (d - 5) % 4 === 3 ? HULL[0] : (d - 5) % 4 === 0 ? HULL[3] : h2(x >> 2, y, 3) > 0.75 ? HULL[1] : HULL[2]); if (d > 1 && d < 5 && abs(u) > 0.84) b.set(x, y, HULL[1]); if ((d === 5 || d === 6) && abs(u) < 0.97) b.set(x, y, RED[d === 5 ? 2 : 1]); if (y > bot - 2 && d > 6) b.set(x, y, HULL[y === bot ? 0 : 1]); } }
        [20, 49].forEach((x) => { b.rect(x, 21, 8, 2, PALE[2]); b.rect(x, 21, 8, 1, PALE[3]); b.rect(x, 23, 8, 1, HULL[0]); }); if (!sail) { for (let i = 0; i < 26; i++) { b.set(28 + i, 18 - rnd(i * 0.1), PALE[2]); b.set(28 + i, 19 - rnd(i * 0.1), WOOD[1]); } b.rect(54, 13, 6, 4, PALE[2]); b.rect(54, 13, 6, 1, PALE[3]); oval(b, 40, 20.4, 3.4, 1.8, STRAW[2]); oval(b, 40, 20, 1.6, 0.8, STRAW[0]); } [[1, 13], [69, 13]].forEach((p, i) => { b.rect(p[0], p[1], 2, 5, HULL[i ? 1 : 3]); b.rect(p[0], p[1], 2, 1, GOLD[2]); });
        for (let x = 6; x < 66; x++) { const k = h2(x >> 2, 1, 5); if (k > 0.35) b.set(x, 34, k > 0.7 ? '#ffffff' : '#bfe4f6'); }
    };

    ['bones', 'lily', 'lava', 'veggies', 'reeds', 'torch', 'tomb', 'minegate', 'cavemouth', 'ruinarch', 'craterrim', 'boat', 'bunting', 'clothesline', 'flowerarch', 'campfire'].forEach((k) => FLAT.push(k));   // sem a sombra redonda
    ['tomb', 'minegate', 'cavemouth', 'craterrim'].forEach((k) => { LIVE[k] = [1.2, 4]; }); LIVE.lava = [2.4, 8];
    /* bancadas de poção e de encantamento (não são decoração: quem chama é o pixelobj.js) */
    const ST = {
        cauldron(b, o, f, z, w, h) {
            const cx = w / 2, G = ['#0f4a34', '#1f8a54', '#4fd07c', '#c4ffcc'], p = f / 8 * TAU, y0 = rnd(h * 0.24), r = w * 0.47, bot = h - 3; b.rect(cx - r * 0.8, h - 3, rnd(r * 1.6), 2, WOOD[1]); b.rect(cx - r * 0.8, h - 3, rnd(r * 1.6), 1, WOOD[3]); [-0.72, 0.72, -0.3, 0.3].forEach((k, i) => flame(b, cx + r * k, h - 2, 6, i < 2 ? 7 : 5, (f + i * 3) % 8, 8));
            for (let y = y0; y < bot; y++) { const k = (y - y0) / (bot - y0), R = r * (k < 0.35 ? 0.9 + k * 0.29 : sqrt(max(0.05, 1 - Math.pow((k - 0.35) / 0.68, 2)))); for (let x = rnd(cx - R); x < rnd(cx + R); x++) { const u = (x + 0.5 - cx) / R; b.set(x, y, IRON[u < -0.75 ? 2 : u < -0.35 ? 3 : u < 0.2 ? 2 : u < 0.72 ? 1 : 0]); } }
            [-1, 1].forEach((d) => { b.rect(cx + d * (r - 0.5) - 1, y0 + 4, 2, 4, IRON[3]); }); oval(b, cx, y0, r, 3.6, (x, y, u) => IRON[u < 0.1 ? 3 : 2]); oval(b, cx, y0, r - 1.6, 2.5, (x, y, u, v) => { const n = sin(x * 0.7 + p) + sin(y * 1.3 - p); return G[v < -0.55 ? 0 : n > 0.9 ? 3 : n > -0.4 ? 2 : 1]; });
            [[-0.4, 0], [0.35, 3], [0, 5]].forEach((q) => { const k = ((f + q[1]) % 8) / 8, x = cx + r * q[0] + sin(p + q[1]), y = y0 - 1 - k * 9; if (k < 0.8) { b.set(x, y, G[3]); if (k < 0.4) { b.set(x + 1, y, G[2]); b.set(x, y + 1, G[2]); } } });
        },
        enchant_table(b, o, f, z, w, h) {   // mesa de pedra com toalha bordada, livro aberto e o cristal flutuando
            const cx = rnd(w / 2), t = rnd(h * 0.36), S = ROCK.dark, V = ['#2a1650', '#5a2fa0', '#9a64e0', '#e0c4ff'], up = rnd(sin(f / 8 * TAU) * 1.4); for (let y = t + 4; y < h - 2; y++) for (let x = 2; x < w - 2; x++) b.set(x, y, S[x < 4 ? 3 : x > w - 5 ? 0 : (x - 2) % 6 === 0 ? 1 : 2]); b.rect(1, h - 3, w - 2, 3, S[2]); b.rect(1, h - 3, w - 2, 1, S[4]);
            b.rect(0, t, w, 5, S[3]); b.rect(0, t, w, 1, S[4]); b.rect(0, t + 4, w, 1, S[1]); const a = cx - 6, e = cx + 6; for (let x = a; x < e; x++) { const l = h - 6 - rnd(abs(x + 0.5 - cx) * 0.7); for (let y = t; y < l; y++) b.set(x, y, x === a || x === e - 1 || y >= l - 1 ? GOLD[2] : V[y < t + 4 ? 2 : 1]); } b.map(['.##.', '#..#', '.##.'], cx - 2, t + 4, { '#': f % 8 < 4 ? V[3] : V[2] });
            b.rect(cx - 5, t - 1, 10, 3, '#fff6dc'); b.rect(cx, t - 1, 1, 3, '#c4ac84'); b.rect(cx - 5, t + 2, 10, 1, '#7a4a2a'); b.rect(cx - 4, t, 3, 1, '#a89878'); b.rect(cx + 2, t, 2, 1, '#a89878');
            [2, w - 4].forEach((x, i) => { b.rect(x, t - 4, 2, 4, '#f4ead0'); b.rect(x + 1, t - 4, 1, 4, '#c8b490'); b.set(x, t - 5 - ((f + i) & 1), FIRE[2]); b.set(x + 1, t - 5, FIRE[3]); });
            const y = t - 12 + up; shape(b, [cx, y - 1, cx + 4, y + 4, cx, y + 10, cx - 4, y + 4], (x, q, u, v) => V[u < 0.35 ? 3 : v < 0.45 ? 2 : u < 0.7 ? 2 : 1]); b.set(cx - 1, y + 3, '#ffffff'); b.set(cx - 1, y + 4, '#ffffff');
            for (let i = 0; i < 3; i++) { const q = f / 8 * TAU + i * 2.1; b.set(cx + cos(q) * 8, y + 4 + sin(q) * 3, i ? V[2] : V[3]); }
        }
    };
    const sc = new Map(), STB = { w: 54, h: 46 };
    function station(ctx, o, t) {
        const w = o.w || 40, h = o.h || 40, f = Math.floor(t * 6) % 8, k = o.type + rnd(w) + 'x' + rnd(h) + '|' + f, ML = 16, MT = 34; let c = sc.get(k); if (!c) { c = N.make(o.type, w, h, STB, o, f, w + ML * 2, h + MT + 12, ML, MT); if (sc.size > 120) sc.clear(); sc.set(k, c); }
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, rnd(o.x - ML), rnd(o.y - MT), c.width * 2, c.height * 2); ctx.imageSmoothingEnabled = pre;
    }
    N.add(ST, { native: Object.keys(ST), hidden: true });
    N.add(D, { flat: FLAT, native: ['torch', 'lava'], slim: { palm: 0.5, deadtree: 0.6, scarecrow: 0.6 }, live: LIVE });

    PX.Scene = {
        station,
        tree(kind, T, Cr, cx, by, sd) { if (kind === 'palm') palm(T, Cr, cx, by, 40, 21, sd % 97 + 1); else dead(T, Cr, cx, by, 52, sd % 97 + 1); }
    };
})(typeof window !== 'undefined' ? window : globalThis);
