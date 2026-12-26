/* ============================================================
   MiniScape 2D - VIDA NOS RIOS E LAGOS (só na tela de cada jogador; nada é salvo nem passa pelo servidor)
   • Lê a água direto do mapa (Art.waterGrid): cada mancha de água é medida, e o tamanho decide o que ela tem. Água nova feita no editor já ganha vida.
   • Poça (menos de FISH_AREA): pedrinhas e alga, sem peixe e sem pesca. Lago ou rio: correnteza, ondas na beira, peixes nadando e pulando,
     plantas e, nas águas doces, sapinhos. O que aparece combina com o lugar (rio, mar, pântano, gelo, oásis, caverna, lava).
   • fishing.js pergunta aqui se dá para pescar num ponto (fishable). Os pontos de pesca do mapa viram um cardume (shoal).
   Plantas e pedras saem da posição do lago (iguais para todos e a cada visita); os bichos são sorteados na hora.
   ============================================================ */
(function (root) {
    'use strict';
    const A = root.Art; if (!A || !A.waterGrid) { console.error('artworld.js precisa carregar antes de waterlife.js'); return; }
    const U = 2, C = 10, TAU = Math.PI * 2, floor = Math.floor, min = Math.min, max = Math.max, abs = Math.abs, sin = Math.sin, cos = Math.cos, rnd = Math.round, R = Math.random;
    const FISH_AREA = 128, DMAX = 14;   // 128 células de 10 px = 8 quadrados de água do editor (40 x 40)
    const hash = (x, y, s) => { const n = sin(x * 127.1 + y * 311.7 + (s || 0) * 74.7) * 43758.5453; return n - floor(n); };
    const q2 = (v) => rnd(v / U) * U, lvl = () => (root.Quality ? root.Quality.level : 2);
    const NOLIFE = { casa: 1, fenda: 1 };

    /* o que vive em cada água. fish: [costas, barriga]; plants: chance de cada planta/pedra num ponto da beira; frogs: sapos */
    const ZONES = {
        rio: { fish: [['#3f5f52', '#c8d8b0'], ['#6a5a3a', '#e6d3a0'], ['#d8743a', '#fff0dc'], ['#4c6a86', '#d6e6f0']], lily: 0.6, weed: 0.75, cat: 0.55, frogs: 1 },
        oasis: { fish: [['#d8943a', '#fff2c4'], ['#5a7f8a', '#dff0e8'], ['#d8743a', '#fff0dc']], lily: 0.5, weed: 0.6, cat: 0.7, frogs: 1 },
        pantano: { fish: [['#46503a', '#b8b48a'], ['#3a4a44', '#9ab0a0']], lily: 0.9, weed: 0.95, cat: 0.8, frogs: 1.7 },
        mar: { fish: [['#3a6a9a', '#e8f2fa'], ['#5f86a8', '#f2f8ff'], ['#d8a83a', '#fff4c8']], lily: 0, weed: 0.5, cat: 0, frogs: 0 },
        gelo: { fish: [['#6f97b0', '#f2fbff'], ['#8fa6b8', '#ffffff']], lily: 0, weed: 0.12, cat: 0, frogs: 0 },
        caverna: { fish: [['#b8a8a0', '#f4ece6'], ['#3a5a7a', '#7fe8ff']], lily: 0, weed: 0.25, cat: 0, frogs: 0 },
        lava: { fish: [['#a8442a', '#ffc07a']], lily: 0, weed: 0, cat: 0, frogs: 0 }
    };
    const zoneOf = (id) => { try { return ZONES[Fishing.zoneOf(id)] ? Fishing.zoneOf(id) : 'rio'; } catch (e) { return 'rio'; } };

    /* ============================ MEDIR A ÁGUA ============================ */
    /* L = mancha de cada célula (0 = seco); D = distância até a beira, em células; F = sentido da correnteza (só em rio) */
    const FLOW = [[1, 0], [1, 1], [0, 1], [-1, 1]];
    let W = null;
    function world(m) {
        const w = A.waterGrid(m); if (W && W.key === w.key && W.m === m) return W;
        const { cols, rows, g } = w, N = cols * rows, same = W && W.m === m ? W : null; W = { m, g, key: w.key, cols, rows, bodies: [null], L: new Uint16Array(N), D: new Uint8Array(N), F: new Uint8Array(N), fish: [], frogs: [], jumps: [], rings: [], items: [], stand: [], edge: [], perch: [], nextJump: 1.5, last: [] };
        if (!w.any) return W;
        const { L, D, F, bodies } = W, Q = new Int32Array(N), deck = A.hasDeck(m) ? A.deckGrid(m).d : null;
        // manchas: a água dos dois lados de uma ponte é a mesma
        const seen = new Uint8Array(N);
        for (let s = 0; s < N; s++) {
            if (!g[s] || seen[s]) continue; const b = { id: bodies.length, n: 0, x0: cols, y0: rows, x1: 0, y1: 0, md: 0 }; let h = 0, t = 0; Q[t++] = s; seen[s] = 1;
            while (h < t) {
                const c = Q[h++], x = c % cols, y = (c / cols) | 0; if (g[c]) { L[c] = b.id; b.n++; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; }
                if (x && !seen[c - 1] && (g[c - 1] || (deck && deck[c - 1]))) { seen[c - 1] = 1; Q[t++] = c - 1; } if (x < cols - 1 && !seen[c + 1] && (g[c + 1] || (deck && deck[c + 1]))) { seen[c + 1] = 1; Q[t++] = c + 1; }
                if (y && !seen[c - cols] && (g[c - cols] || (deck && deck[c - cols]))) { seen[c - cols] = 1; Q[t++] = c - cols; } if (y < rows - 1 && !seen[c + cols] && (g[c + cols] || (deck && deck[c + cols]))) { seen[c + cols] = 1; Q[t++] = c + cols; }
            }
            bodies.push(b);
        }
        // distância até a beira (a borda do mapa não é beira: o rio segue para fora)
        let h = 0, t = 0; const dry = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !g[y * cols + x];
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const c = y * cols + x; if (!g[c]) continue; if (dry(x - 1, y) || dry(x + 1, y) || dry(x, y - 1) || dry(x, y + 1)) { D[c] = 1; Q[t++] = c; } }
        while (h < t) { const c = Q[h++], x = c % cols, y = (c / cols) | 0, d = D[c]; if (d >= DMAX) continue; for (const j of [x ? c - 1 : -1, x < cols - 1 ? c + 1 : -1, y ? c - cols : -1, y < rows - 1 ? c + cols : -1]) if (j >= 0 && g[j] && !D[j]) { D[j] = d + 1; Q[t++] = j; } }
        for (let c = 0; c < N; c++) if (g[c]) { if (!D[c]) D[c] = DMAX; const b = bodies[L[c]]; if (D[c] > b.md) b.md = D[c]; }
        const z = zoneOf(m.id);
        for (let i = 1; i < bodies.length; i++) { const b = bodies[i]; b.fish = b.n >= FISH_AREA && b.md >= 2; b.river = z !== 'mar' && b.fish && b.md < DMAX && b.n > 11 * b.md * b.md; }
        // correnteza: o rumo em que a água segue por mais tempo
        if (bodies.some((b) => b && b.river)) {
            const run = FLOW.map(([dx, dy]) => {
                const a = new Uint16Array(N), st = dx + dy * cols;
                const ok = (x, y) => x >= 0 && x < cols && y >= 0 && y < rows;
                for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const c = y * cols + x; if (g[c]) a[c] = ok(x - dx, y - dy) ? a[c - st] + 1 : 1; }
                for (let y = rows - 1; y >= 0; y--) for (let k = 0; k < cols; k++) { const x = dx > 0 && !dy ? cols - 1 - k : k, c = y * cols + x; if (g[c] && ok(x + dx, y + dy) && a[c + st]) a[c] = max(a[c], a[c + st]); }
                return a;
            });
            for (let c = 0; c < N; c++) if (g[c] && bodies[L[c]].river) { let k = 0, best = 0; for (let i = 0; i < 4; i++) { const v = run[i][c] * (i & 1 ? 1.3 : 1); if (v > best) { best = v; k = i; } } F[c] = k + 1; }
        }
        W.zone = z; layout(W);
        if (same) { W.fish = same.fish.filter((f) => { const b = bodyAt(f.x, f.y); if (!b || !b.fish) return false; f.b = b.id; b.have = (b.have || 0) + 1; return true; }); }   // mapa sendo editado: os peixes que já nadavam ali continuam
        populate(W); return W;
    }
    function cell(x, y) { const cx = floor(x / C), cy = floor(y / C); return !W || cx < 0 || cy < 0 || cx >= W.cols || cy >= W.rows ? -1 : cy * W.cols + cx; }
    function bodyAt(x, y) { const c = cell(x, y); return c < 0 ? null : W.bodies[W.L[c]]; }
    const depth = (x, y) => { const c = cell(x, y); return c < 0 ? 0 : W.D[c]; };
    const body = (m, x, y) => { if (!m || NOLIFE[m.id]) return null; world(m); return bodyAt(x, y); };
    const fishable = (m, x, y) => { const b = body(m, x, y); return !!(b && b.fish); };

    /* ============================ DESENHOS (grade de 2 px) ============================ */
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const memo = {}, once = (k, f) => memo[k] || (memo[k] = f());
    const put = (g, s, x, y, flip) => { const w = s.width * U, h = s.height * U; if (flip) { g.save(); g.translate(q2(x) * 2, 0); g.scale(-1, 1); } g.drawImage(s, q2(x - (s.ax || 0) * U), q2(y - (s.ay || 0) * U), w, h); if (flip) g.restore(); };
    function fromText(rows, pal, ax, ay) { const c = mk(max(...rows.map((r) => r.length)), rows.length), g = c.getContext('2d'); rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const k = pal[r[x]]; if (k) { g.fillStyle = k; g.fillRect(x, y, 1, 1); } } }); c.ax = ax; c.ay = ay; return c; }
    /* peixe visto de cima (nadando) ou de lado, com contorno (pulando), em 16 direções */
    function fishSprite(col, size, dir, tail, air) {
        return once('f' + col[0] + size + ',' + dir + ',' + tail + (air ? 'a' : ''), () => {
            const L = [5, 7, 10][size], w = L * 2 + 9, c = mk(w, w), g = c.getContext('2d'), o = L + 4, a = dir / 16 * TAU, ca = cos(a), sa = sin(a), sq = air ? 1 : 0.72, bw = [2.1, 2.8, 3.8][size], px = new Map(), bend = (tail - 1) * 0.5;
            for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
                const X = x - o, Y = (y - o) / sq, u = (X * ca + Y * sa) / L; let v = -X * sa + Y * ca; v -= bend * max(0, -u) * 2.2 * (1 + size * 0.4); let hw = -1;
                if (u <= 1 && u > -0.6) hw = bw * Math.sqrt(max(0, 1 - Math.pow((u - 0.18) / 0.84, 2))); else if (u <= -0.6 && u > -1.05) hw = bw * (0.25 + (-0.6 - u) * 1.9);
                if (hw > 0.3 && abs(v) <= hw) px.set(y * w + x, (air ? v * (ca < 0 ? -1 : 1) > hw * 0.15 : abs(v) < hw * 0.3 && u > -0.3 && u < 0.6) ? col[1] : col[0]);
            }
            if (air) for (const k of [...px.keys()]) for (const d of [-1, 1, -w, w]) if (!px.has(k + d)) { g.fillStyle = '#16232e'; g.fillRect((k + d) % w, ((k + d) / w) | 0, 1, 1); }
            px.forEach((v, k) => { g.fillStyle = v; g.fillRect(k % w, (k / w) | 0, 1, 1); });
            if (air && size) { g.fillStyle = '#10161c'; g.fillRect(rnd(o + ca * L * 0.62 + sa * (ca < 0 ? -1 : 1) * 0.6), rnd(o + sa * L * 0.62 - 0.6), 1, 1); }
            c.ax = c.ay = o; return c;
        });
    }
    const dirOf = (a) => ((rnd(a / TAU * 16) % 16) + 16) % 16;
    const lilySprite = (r, seed, flower) => once('l' + r + ',' + seed + (flower ? 'f' : ''), () => {
        const c = mk(r * 2 + 3, r * 2 + 3), g = c.getContext('2d'), o = r + 1, na = seed / 5 * TAU + 0.4, S = 0.66, in1 = (x, y) => { const X = x - o, Y = (y - o) / S, d = Math.hypot(X, Y); let a = Math.atan2(Y, X) - na; a = abs(Math.atan2(sin(a), cos(a))); return d <= r && (a > 0.36 || d < r * 0.25) ? d / r : -1; };
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const d = in1(x, y); if (d >= 0) { const ed = d > 0.8, ray = abs(sin(Math.atan2((y - o) / S, x - o) * 4)) < 0.22 && d > 0.25; g.fillStyle = ed ? (y > o ? '#24602f' : '#6fbf58') : ray ? '#3f8f42' : y < o ? '#5aae4c' : '#4a9c46'; g.fillRect(x, y, 1, 1); } else if (in1(x, y - 1) >= 0) { g.fillStyle = 'rgba(8,38,70,0.45)'; g.fillRect(x, y, 1, 1); } }
        if (flower) [[0, -2, '#ffd8ea'], [-2, -1, '#f59ac4'], [2, -1, '#f59ac4'], [-1, -2, '#ffc0dc'], [1, -2, '#ffc0dc'], [-1, -1, '#ffe6f2'], [1, -1, '#ffe6f2'], [0, -1, '#ffe07a'], [0, 0, '#e07aa8'], [-1, 0, '#e07aa8'], [1, 0, '#e07aa8']].forEach((p) => { g.fillStyle = p[2]; g.fillRect(o + p[0], o + p[1], 1, 1); });
        c.ax = c.ay = o; return c;
    });
    const weedSprite = (seed, f, z) => once('w' + seed + ',' + f + z, () => {   // alga debaixo da água, balançando
        const c = mk(17, 14), g = c.getContext('2d'), P = z === 'mar' ? ['rgba(30,92,70,0.8)', 'rgba(70,150,96,0.75)'] : z === 'gelo' || z === 'caverna' ? ['rgba(30,80,100,0.7)', 'rgba(80,140,150,0.65)'] : ['rgba(22,84,52,0.78)', 'rgba(74,146,62,0.75)'];
        for (let i = 0; i < 5; i++) { const x0 = 3 + i * 2.6 + hash(i, seed) * 1.5, h = 6 + hash(i, seed, 2) * 6; for (let k = 0; k < h; k++) { const x = rnd(x0 + sin(k * 0.55 + f / 4 * TAU + i) * (0.3 + k * 0.16)); g.fillStyle = P[(i + (k > h * 0.6 ? 1 : 0)) & 1]; g.fillRect(x, 13 - k, 1, 1); if (k % 3 === 1) g.fillRect(x + (k % 2 ? 1 : -1), 13 - k, 1, 1); } }
        c.ax = 8; c.ay = 9; return c;
    });
    const rockSprite = (seed, z) => once('r' + seed + z, () => {   // pedrinhas com o pé na água
        const c = mk(22, 14), g = c.getContext('2d'), P = z === 'gelo' ? ['#5f7f96', '#a8cbe0', '#f4fbff'] : z === 'lava' ? ['#2c2020', '#54403c', '#8a6a5c'] : z === 'mar' ? ['#6a6258', '#a89c86', '#ddd2b8'] : z === 'caverna' ? ['#34343e', '#5c5c6a', '#8c8c9c'] : ['#4c524e', '#838a80', '#bcc2b2'], n = 2 + (seed % 3);
        for (let i = 0; i < n; i++) { const r = 1.7 + hash(i, seed, 5) * 2.5 * (i ? 0.7 : 1), x = 5 + (i ? hash(i, seed, 6) * 12 : 5), y = 8 + (i ? hash(i, seed, 7) * 3 : 0); for (let b = -r; b <= r * 0.6; b++) for (let a = -r * 1.3; a <= r * 1.3; a++) if ((a * a) / (r * r * 1.69) + (b * b) / (r * r) <= 1) { g.fillStyle = b < -r * 0.35 && a < r * 0.5 ? P[2] : b > r * 0.2 || a > r * 0.8 ? P[0] : P[1]; g.fillRect(rnd(x + a), rnd(y + b), 1, 1); }
            if (!(seed % 2) && z !== 'mar' && z !== 'gelo' && z !== 'lava' && z !== 'caverna') { g.fillStyle = '#5a8f3e'; g.fillRect(rnd(x - 1), rnd(y - r * 0.8), 2, 1); } }
        c.ax = 11; c.ay = 9; return c;
    });
    const catSprite = (seed, f) => once('c' + seed + ',' + f, () => {   // taboa em pé na beira
        const c = mk(18, 24), g = c.getContext('2d');
        for (let i = 0; i < 5; i++) { const x0 = 5 + i * 2 + (hash(i, seed) > 0.5 ? 1 : 0), h = 11 + floor(hash(i, seed, 1) * 9), ln = (hash(i, seed, 2) - 0.5) * 5, bend = [0, 0.6, 1, 0.6][f]; let x = x0; for (let k = 0; k < h; k++) { const u = k / h; x = rnd(x0 + (ln + bend) * u * u); g.fillStyle = i % 2 ? '#3f7a34' : u > 0.55 ? '#86b84e' : '#5a9640'; g.fillRect(x, 23 - k, 1, 1); } if (i % 2) { g.fillStyle = '#4a2c18'; g.fillRect(x, 23 - h - 2, 2, 5); g.fillStyle = '#8a5a30'; g.fillRect(x, 23 - h - 2, 1, 4); } }
        c.ax = 9; c.ay = 23; return c;
    });
    const starSprite = (k) => once('s' + k, () => (k % 2 ? fromText(['..o..', 'ooyoo', '.oyo.', '.o.o.'], { o: '#e07a4a', y: '#ffc48a' }, 2, 2) : fromText(['.ww.', 'wpwp', 'wpwp', '.dd.'], { w: '#fff0e4', p: '#e8b8b0', d: '#a87a78' }, 2, 2)));
    const floeSprite = (k) => once('i' + k, () => { const c = mk(22, 12), g = c.getContext('2d'); for (let y = 0; y < 12; y++) for (let x = 0; x < 22; x++) { const u = (x - 11) / (8 + k), v = (y - 5) / 4, d = u * u + v * v + (hash(x >> 2, y >> 1, k) - 0.5) * 0.35; if (d < 0.9) { g.fillStyle = d < 0.55 ? '#f4fbff' : '#cfe6f4'; g.fillRect(x, y, 1, 1); g.fillStyle = '#7fb0d0'; g.fillRect(x, y + 1, 1, 1); } } c.ax = 11; c.ay = 5; return c; });
    /* sapinho: parado (papo cheio ou vazio), saltando */
    const FROG = {
        sit: ['......ee...', '.....ekge..', '..dggggggg.', '.dgsgggggkg', 'dggggsgbbbb', 'dgddggbbbb.', '.ddggd.gg..'],
        puff: ['......ee...', '.....ekge..', '..dggggggg.', '.dgsgggggkg', 'dggggsgbbbbb', 'dgddggbbbbbb', '.ddggd.gbbb.'],
        hop: ['..........ee..', '.....dgggekge.', '...dggsggggggg', '.ddggggsgbbbk.', 'ddd.ddggbbbb..', 'd........gg...', '..........gg..'],
        front: ['.ee...ee.', 'ekge.ekge', '.ggggggg.', 'gggggsggg', 'gkbbbbbkg', 'dgbbbbbgd', 'dgg...ggd']
    };
    const FPAL = [['#2c5e2a', '#5cae3e', '#8fd85a', '#e8f0b0'], ['#4f5a22', '#94a03a', '#c4cc5e', '#f2eec0'], ['#5a3f22', '#9a7038', '#c89a54', '#f0dcae'], ['#1f5a4a', '#38a07a', '#7ce0ac', '#e4f6d8']];
    const frogSprite = (pose, c) => once('g' + pose + c, () => { const P = FPAL[c]; return fromText(FROG[pose], { d: P[0], g: P[1], s: P[2], e: P[2], b: P[3], k: '#14180e' }, pose === 'hop' ? 7 : 5, 6); });

    /* ============================ O QUE CADA LAGO GANHA ============================ */
    function layout(w) {
        const { m, cols, rows, L, D, g } = w, z = w.zone, Z = ZONES[z], E = m.entities || [], deck = A.hasDeck(m) ? A.deckGrid(m).d : null; w.items = []; w.stand = []; w.edge = []; w.perch = []; if (NOLIFE[m.id]) return;
        const avoid = E.filter((o) => o && o.active !== false && o.type && !/^(paint|enemy|npc|ground_item)$/.test(o.type)).map((o) => { const p = /^(portal|house_door|fishing_spot)$/.test(o.type) ? 26 : 8; return [o.x - p, o.y - p, o.x + (o.w || 30) + p, o.y + (o.h || 30) + p]; });
        const clear = (x, y) => { if (x < 24 || y < 24 || x > cols * C - 24 || y > rows * C - 24) return false; for (const a of avoid) if (x > a[0] && x < a[2] && y > a[1] && y < a[3]) return false; if (deck) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const cx = floor(x / C) + i, cy = floor(y / C) + j; if (cx >= 0 && cy >= 0 && cx < cols && cy < rows && deck[cy * cols + cx]) return false; } return true; };
        const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : g[y * cols + x]);
        const taken = [], room = (x, y, r) => { for (const t of taken) if (abs(t[0] - x) < r && abs(t[1] - y) < r) return false; taken.push([x, y]); return true; };
        const painted = new Set(); for (const o of E) if (o && o.type === 'paint' && o.color !== '#3498db' && o.color !== '#27ae60') for (let y = floor(o.y / 20); y < (o.y + (o.h || 40)) / 20; y++) for (let x = floor(o.x / 20); x < (o.x + (o.w || 40)) / 20; x++) painted.add(x + y * 9999);
        for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
            const c = y * cols + x; if (D[c] !== 1) continue; let nx = 0, ny = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (at(x + i, y + j)) { nx += i; ny += j; } const nl = Math.hypot(nx, ny); if (nl < 2) continue; nx /= nl; ny /= nl;   // para dentro da água
            const X = x * C + 5, Y = y * C + 5, b = w.bodies[L[c]], k = hash(x, y, 1); b.rim = (b.rim || 0) + 1; if (deck && (deck[c - 1] || deck[c + 1] || deck[c - cols] || deck[c + cols])) continue;
            if ((x + y) % 2 === 0) w.edge.push({ x: X, y: Y, nx, ny, p: hash(x >> 2, y >> 2, 3) * TAU });
            const inX = X + nx * 13, inY = Y + ny * 13; if (!at(floor(inX / C), floor(inY / C))) continue;
            const lx = X - nx * 12, ly = Y - ny * 12, land = !painted.has(floor(lx / 20) + floor(ly / 20) * 9999);
            if (Z.frogs && land && k > 0.55 && clear(lx, ly)) w.perch.push({ x: lx, y: ly, nx, ny, b: b.id });
            if ((b.n < 1000 ? k > 0.55 : k > 0.3 || hash(floor(x / 11), floor(y / 11), 8) < 0.38) || !clear(inX, inY)) continue; const s = floor(hash(x, y, 4) * 5), q = hash(x, y, 5);
            if (!room(inX, inY, b.fish ? 46 : 34)) continue;
            if (q < Z.weed * 0.55) w.items.push({ k: 'weed', x: X + nx * 19, y: Y + ny * 19, s, b: b.id }); else w.items.push({ k: 'rock', x: inX, y: inY, s, b: b.id });
            if (hash(x, y, 6) < Z.cat * 0.6 && land) w.stand.push({ x: X + nx * 5 + 10 * (s & 1 ? 1 : -1) * abs(ny), y: Y + ny * 5 + 8, s });
            if (z === 'mar' && land && q > 0.6 && clear(lx, ly)) w.items.push({ k: 'star', x: lx - nx * 4, y: ly - ny * 4, s });
        }
        for (let gy = 0; gy < rows; gy += 9) for (let gx = 0; gx < cols; gx += 9) {   // mais para dentro: vitória-régia, algas do fundo, gelo boiando
            const x = gx + floor(hash(gx, gy, 11) * 9), y = gy + floor(hash(gx, gy, 12) * 9); if (x >= cols || y >= rows) continue; const c = y * cols + x, b = w.bodies[L[c]]; if (!b || D[c] < 3 || !clear(x * C, y * C)) continue; const q = hash(gx, gy, 13), X = x * C + 5, Y = y * C + 5, s = floor(hash(gx, gy, 14) * 5);
            if (Z.lily && D[c] <= 9 && q < Z.lily * (b.n < 1000 ? 1.1 : 0.62)) { if (!room(X, Y, 40)) continue; const n = 1 + floor(hash(gx, gy, 15) * 3.4); for (let i = 0; i < n; i++) { const a = i * 2.3 + s, r = i ? 17 + i * 3 : 0, px = X + cos(a) * r, py = Y + sin(a) * r * 0.7; if (depth2(w, px, py) < 2) continue; const o = { k: 'lily', x: px, y: py, s: (s + i) % 5, r: i ? 4 + (s + i) % 2 : 6, fl: (s + i) % 3 === 0, b: b.id }; w.items.push(o); if (o.r === 6 && Z.frogs && s % 2) w.perch.push({ x: px, y: py + 1, nx: 0, ny: 1, b: b.id, pad: 1 }); } }
            else if (z === 'gelo' && D[c] >= 4 && q < 0.3) { if (room(X, Y, 60)) w.items.push({ k: 'floe', x: X, y: Y, s: s % 3 }); }
            else if (q > 1 - Z.weed * 0.3 && room(X, Y, 40)) w.items.push({ k: 'weed', x: X, y: Y, s, b: b.id });
        }
        const order = { weed: 0, star: 1, rock: 2, lily: 3, floe: 3 }; w.items.sort((a, b) => order[a.k] - order[b.k] || a.y - b.y);
    }
    const depth2 = (w, x, y) => { const cx = floor(x / C), cy = floor(y / C); return cx < 0 || cy < 0 || cx >= w.cols || cy >= w.rows ? 0 : w.D[cy * w.cols + cx]; };
    function populate(w) {
        if (NOLIFE[w.m.id]) return; const Z = ZONES[w.zone]; let total = w.fish.length; const byBody = w.bodies.map(() => []); w.perch.forEach((p) => byBody[p.b].push(p));
        for (let i = 1; i < w.bodies.length; i++) {
            const b = w.bodies[i];
            if (b.fish) { const want = min(60, max(3, rnd(b.n / 120))) - (b.have || 0); for (let k = 0; k < want && total < 170; k++) { const p = spotIn(w, b, 2); if (p) { total++; const s = R(); w.fish.push({ x: p[0], y: p[1], b: i, a: R() * TAU, v: 0, turn: 0, t: R() * 3, c: floor(R() * Z.fish.length), s: s < 0.5 ? 0 : s < 0.88 || b.md < 4 ? 1 : 2, ph: R() * 9 }); } } }
            const P = byBody[i]; if (P.length) { const n = b.fish ? min(7, max(1, rnd((b.rim || 0) / 55 * Z.frogs))) : hash(b.x0, b.y0, 21) < 0.45 ? 1 : 0; for (let k = 0; k < n; k++) { const p = P[floor(R() * P.length)]; w.frogs.push({ b: i, P, x: p.x, y: p.y, at: p, st: 'sit', t: R() * 6, c: w.zone === 'pantano' ? k % 3 : [0, 3, 0, 1][floor(R() * 4)], f: R() < 0.5 ? -1 : 1, front: R() < 0.35 }); } }
        }
    }
    function spotIn(w, b, d) { for (let i = 0; i < 24; i++) { const x = b.x0 + R() * (b.x1 - b.x0 + 1) | 0, y = b.y0 + R() * (b.y1 - b.y0 + 1) | 0, c = y * w.cols + x; if (w.L[c] === b.id && w.D[c] >= d) return [x * C + 5, y * C + 5]; } return null; }

    /* ============================ MOVIMENTO ============================ */
    let lastT = 0;
    const ring = (x, y, r, life) => { if (W.rings.length < 60) W.rings.push({ x, y, r, t: 0, life }); };
    const splash = (x, y, big) => { ring(x, y, big ? 15 : 9, 0.9); ring(x, y, big ? 24 : 14, 1.3); W.drops = W.drops || []; if (W.drops.length < 80) for (let i = 0; i < (big ? 9 : 5); i++) W.drops.push({ x, y, z: 0, vx: (R() - 0.5) * 60, vz: 50 + R() * 60, t: 0 }); };
    function step(m, V, dt) {
        const w = W, me = typeof player !== 'undefined' && player ? player : null, lv = lvl(), wet = me && depth(me.x, me.y) > 0;
        for (const f of w.fish) {
            if (f.x < V.x - 160 || f.x > V.x + V.w + 160 || f.y < V.y - 160 || f.y > V.y + V.h + 160) continue;
            f.t -= dt; if (f.t <= 0) { f.t = 0.7 + R() * 2.8; f.turn = (R() - 0.5) * 1.6; f.go = R() < 0.22 ? 3 : 11 + R() * 17; }
            if (wet && !f.fear && Math.hypot(me.x - f.x, me.y - f.y) < 62) { f.fear = 0.9; f.a = Math.atan2(f.y - me.y, f.x - me.x); }
            let go = f.go || 12; if (f.fear) { f.fear = max(0, f.fear - dt); go = 95; if (!f.fear) f.fear = 0; }
            const need = f.s === 2 ? 3 : 2, look = 14 + go * 0.35, dh = depth(f.x + cos(f.a) * look, f.y + sin(f.a) * look), bn = bodyAt(f.x + cos(f.a) * look, f.y + sin(f.a) * look);
            if (dh < need || !bn || bn.id !== f.b) { const l = depth(f.x + cos(f.a - 0.9) * look, f.y + sin(f.a - 0.9) * look), r = depth(f.x + cos(f.a + 0.9) * look, f.y + sin(f.a + 0.9) * look); if (!f.sd || l !== r) f.sd = l > r ? -1 : 1; f.a += f.sd * dt * (f.fear ? 9 : 3.4); go *= 0.6; } else { f.sd = 0; f.a += f.turn * dt; }
            f.v += (go - f.v) * min(1, dt * 3); const nx = f.x + cos(f.a) * f.v * dt, ny = f.y + sin(f.a) * f.v * dt * 0.8, b2 = bodyAt(nx, ny); if (b2 && b2.id === f.b) { f.x = nx; f.y = ny; } f.ph += dt * (3 + f.v * 0.22);
        }
        // pulos: num ponto sorteado da água à vista, nunca perto de onde foram os últimos
        w.nextJump -= dt; if (w.nextJump <= 0) {
            let tries = 0, done = false; while (tries++ < 26 && !done) {
                const x = V.x + R() * V.w, y = V.y + 40 + R() * (V.h - 40), b = bodyAt(x, y); if (!b || !b.fish || depth(x, y) < 2 || w.last.some((q) => Math.hypot(q[0] - x, q[1] - y) < 130)) continue; const d = R() < 0.5 ? -1 : 1, big = R() < 0.18 && b.md >= 4, len = (big ? 34 : 20) + R() * 14; if (depth(x + d * len, y) < 1) continue;
                const Z = ZONES[w.zone]; w.jumps.push({ x, y, d, len, h: (big ? 34 : 19) + R() * 9, t: 0, T: big ? 0.95 : 0.72, s: big ? 2 : R() < 0.5 ? 0 : 1, c: floor(R() * Z.fish.length) }); splash(x, y, big); w.last.push([x, y]); if (w.last.length > 5) w.last.shift(); done = true;
            }
            w.nextJump = done ? (1.4 + R() * 4.6) * (lv ? 1 : 2) : 1;
        }
        for (let i = w.jumps.length - 1; i >= 0; i--) { const j = w.jumps[i]; j.t += dt / j.T; if (j.t >= 1) { splash(j.x + j.d * j.len, j.y, j.s === 2); w.jumps.splice(i, 1); } }
        for (let i = w.rings.length - 1; i >= 0; i--) { const q = w.rings[i]; q.t += dt; if (q.t >= q.life) w.rings.splice(i, 1); }
        if (w.drops) for (let i = w.drops.length - 1; i >= 0; i--) { const q = w.drops[i]; q.t += dt; q.x += q.vx * dt; q.z += q.vz * dt; q.vz -= 260 * dt; if (q.z < 0) w.drops.splice(i, 1); }
        for (const f of w.frogs) stepFrog(f, V, dt, me);
    }
    function hopTo(f, p, dive) { f.st = 'hop'; f.t = 0; f.sx = f.x; f.sy = f.y; f.to = p; f.dive = dive; f.f = p.x < f.x ? -1 : 1; f.T = 0.34 + Math.hypot(p.x - f.x, p.y - f.y) * 0.0035; }
    function stepFrog(f, V, dt, me) {
        if (f.st !== 'gone' && (f.x < V.x - 120 || f.x > V.x + V.w + 120 || f.y < V.y - 120 || f.y > V.y + V.h + 120)) return; f.t += dt;
        const near = (x, y) => (me ? Math.hypot(me.x - x, me.y - y) : 1e9);
        if (f.st === 'sit') {
            if (near(f.x, f.y) < 58) { const p = f.at, k = p.pad ? 26 : 34; hopTo(f, { x: f.x + p.nx * k, y: f.y + p.ny * k }, true); return; }
            f.w = f.w || 4 + R() * 9; if (f.t > f.w) { f.t = 0; f.w = 0; const P = f.P.filter((p) => p !== f.at && Math.hypot(p.x - f.x, p.y - f.y) < 86 && !W.frogs.some((q) => q !== f && q.at === p)); if (P.length && R() < 0.7) { const p = P[floor(R() * P.length)]; f.at = p; hopTo(f, p, false); } else { f.f = -f.f; f.front = R() < 0.35; } }
        } else if (f.st === 'hop') {
            const u = min(1, f.t / f.T); f.x = f.sx + (f.to.x - f.sx) * u; f.y = f.sy + (f.to.y - f.sy) * u; f.z = sin(u * Math.PI) * 15;
            if (u >= 1) { f.z = 0; f.t = 0; if (f.dive && depth(f.x, f.y)) { splash(f.x, f.y, false); f.st = 'gone'; f.w = 6 + R() * 10; } else { f.st = 'sit'; f.w = 0; f.front = R() < 0.3; if (f.at.pad) ring(f.x, f.y, 12, 0.9); } }
        } else if (f.t > f.w) {   // volta à tona noutro canto, longe do jogador
            const P = f.P.filter((p) => near(p.x, p.y) > 130 && !W.frogs.some((q) => q !== f && q.at === p)); if (!P.length) { f.t = 0; f.w = 4; return; } const p = P[floor(R() * P.length)]; f.at = p; f.x = p.x + p.nx * 30; f.y = p.y + p.ny * 30; splash(f.x, f.y, false); hopTo(f, p, false);
        }
    }

    /* ============================ NA TELA ============================ */
    /* água por baixo de tudo: correnteza, ondas chegando na beira, peixes, plantas e anéis (chamado por Art.drawWaterAnim, na camada do chão) */
    const dot = window.Atlas ? Atlas.rect : (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // retângulo com a cor tirada da folha (atlas.js)
    const LIGHT = ['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0.46)'], DARK = 'rgba(8,52,110,0.2)', bins = [[], [], [], []];
    /* risquinho da água pronto (f: 3 = descendo, 2 e 4 = na diagonal, outros = deitado): uma figura no lugar de três retângulos */
    const ripples = [], still = (c) => (window.Atlas ? Atlas.still(c) : c);
    function ripple(b, f) {
        const v = f === 3 ? 1 : f === 2 ? 2 : f === 4 ? 3 : 0, k = b * 4 + v; if (ripples[k]) return ripples[k]; const c = mk(16, 16), g = c.getContext('2d'), x = 8, y = 8; g.fillStyle = b === 3 ? DARK : LIGHT[b];
        if (v === 1) { g.fillRect(x, y - 6, U, 6); g.fillRect(x + U, y, U, 6); } else if (v > 1) { const d = v === 2 ? 1 : -1; g.fillRect(x - 4 * d, y - 4, U * 2, U); g.fillRect(x - d, y - 2, U * 2, U); g.fillRect(x + 2 * d, y, U * 2, U); }
        else { g.fillRect(x - 6, y, 4, U); g.fillRect(x - 2, y - U, 4, U); g.fillRect(x + 2, y, 4, U); } return (ripples[k] = still(c));
    }
    function surface(g, w, T, V, lv) {
        const { cols, rows, F, D, L, bodies } = w, sx = lv > 1 ? 30 : 42, sy = lv > 1 ? 20 : 28; bins.forEach((b) => { b.length = 0; });
        for (let j = floor(V.y / sy); j <= (V.y + V.h) / sy; j++) for (let i = floor(V.x / sx); i <= (V.x + V.w) / sx; i++) {
            const h = hash(i, j, 31), x0 = (i + 0.5) * sx + (h - 0.5) * sx * 0.8, y0 = (j + 0.5) * sy + (hash(i, j, 32) - 0.5) * sy * 0.8, cx = floor(x0 / C), cy = floor(y0 / C); if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue; const c = cy * cols + cx; if (!D[c]) continue;
            const riv = bodies[L[c]].river, fl = riv ? FLOW[F[c] - 1] : null, per = riv ? 2.1 + h * 1.3 : 3.6 + h * 2.4, p = (T / per + h * 7) % 1, al = sin(p * Math.PI); if (al < 0.25) continue;
            let x, y; if (fl) { const k = (p - 0.5) * 56 * (fl[0] && fl[1] ? 0.72 : 1); x = x0 + fl[0] * k; y = y0 + fl[1] * k; } else { x = x0 + (p - 0.5) * 16; y = y0 + sin(T * 1.1 + i * 0.8 + j * 0.5) * 3; }
            if (depth(x - 9, y) < 1 || depth(x + 9, y) < 1 || depth(x, y - 7) < 1 || depth(x, y + 7) < 1) continue;
            bins[hash(i, j, 33) < 0.3 ? 3 : al > 0.85 ? 2 : al > 0.55 ? 1 : 0].push(q2(x), q2(y), fl ? F[c] : 0);
        }
        for (let b = 0; b < 4; b++) { const B = bins[b]; for (let i = 0; i < B.length; i += 3) g.drawImage(ripple(b, B[i + 2]), B[i] - 8, B[i + 1] - 8); }
        // ondinhas chegando na margem
        const sea = w.zone === 'mar', B1 = bins[0], B2 = bins[1]; B1.length = B2.length = 0;
        for (const e of w.edge) { if (e.x < V.x - 20 || e.x > V.x + V.w + 20 || e.y < V.y - 20 || e.y > V.y + V.h + 20) continue; const u = T * (sea ? 0.24 : 0.3) + (e.x + e.y * 0.7) * 0.0035 + e.p * 0.03, p = u % 1; if (p > 0.86 || hash(e.x, e.y, floor(u)) < 0.42) continue; const k = 11 + e.p + (1 - p) * (sea ? 24 : 13), x = e.x + e.nx * k, y = e.y + e.ny * k; if (depth(x, y) < 2) continue; (p > 0.3 && p < 0.7 ? B2 : B1).push(q2(x), q2(y), abs(e.nx) > abs(e.ny) ? 1 : 0); }
        [[B1, 'rgba(226,246,255,0.26)'], [B2, sea ? 'rgba(240,252,255,0.62)' : 'rgba(232,248,255,0.46)']].forEach(([B, col]) => { for (let i = 0; i < B.length; i += 3) if (B[i + 2]) dot(g, col, B[i], B[i + 1] - 6, U, 12); else dot(g, col, B[i] - 6, B[i + 1], 12, U); });
    }
    /* roda na água, pronta por tamanho (de meio em meio pixel) e cor */
    const rings = new Map();
    function ringPath(g, hue, x, y, r) {
        const R2 = rnd(r * 2), key = R2 + hue; let c = rings.get(key);
        if (!c) { const q = R2 / 2, n = max(8, rnd(q * 1.6)), h = (Math.ceil(q) + 5) & ~1; c = mk(h * 2 + 2, h * 2 + 2); const o = c.getContext('2d'); o.fillStyle = hue; for (let i = 0; i < n; i++) { const a = i / n * TAU; o.fillRect(q2(cos(a) * q) + h, q2(sin(a) * q * 0.45) + h, U, U); } c._h = h; if (rings.size > 300) rings.clear(); rings.set(key, still(c)); }
        g.drawImage(c, q2(x) - c._h, q2(y) - c._h);
    }
    function drawFish(g, x, y, col, s, a, ph) { put(g, fishSprite(col, s, dirOf(a), [0, 1, 2, 1][floor(ph) & 3]), x, y); }
    function ground(g, m, T, V) {
        if (!m || NOLIFE[m.id]) return; const w = world(m), dt = min(0.06, max(0, T - lastT)); lastT = T; if (w.bodies.length < 2) return; const lv = lvl(), Z = ZONES[w.zone], vis = (o, p) => o.x > V.x - p && o.x < V.x + V.w + p && o.y > V.y - p && o.y < V.y + V.h + p;
        step(m, V, dt); const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        g.globalAlpha = 0.68; for (const f of w.fish) if (vis(f, 20) && (lv || f.s)) drawFish(g, f.x, f.y, Z.fish[f.c], f.s, Math.atan2(sin(f.a) * 0.8, cos(f.a)), f.ph); g.globalAlpha = 1;
        if (lv) surface(g, w, T, V, lv);
        for (const o of w.items) {
            if (!vis(o, 30)) continue; const bob = lv && sin(T * 1.3 + o.x * 0.05) > 0.3 ? U : 0;
            if (o.k === 'weed') put(g, weedSprite(o.s, lv ? floor(T * 2.2 + o.x * 0.03) & 3 : 0, w.zone), o.x, o.y);
            else if (o.k === 'rock') { if (lv) { const p = (T * 0.45 + o.s * 0.21) % 1; ringPath(g, p < 0.5 ? 'rgba(230,247,255,0.5)' : 'rgba(230,247,255,0.24)', o.x, o.y + 4, 15 + p * 7); } put(g, rockSprite(o.s, w.zone), o.x, o.y); }
            else if (o.k === 'lily') put(g, lilySprite(o.r, o.s, o.fl), o.x + (o.r < 6 ? bob : 0), o.y);
            else if (o.k === 'floe') put(g, floeSprite(o.s), o.x + sin(T * 0.3 + o.y) * 4, o.y + bob); else put(g, starSprite(o.s), o.x, o.y);
        }
        for (const q of w.rings) { const p = q.t / q.life; ringPath(g, p < 0.4 ? 'rgba(238,250,255,0.75)' : p < 0.75 ? 'rgba(238,250,255,0.45)' : 'rgba(238,250,255,0.2)', q.x, q.y, 3 + p * q.r); }
        g.imageSmoothingEnabled = sm;
    }
    /* o que fica em pé (entra na fila por profundidade): taboas, sapos, peixes no ar e pingos */
    function queue(Q, m, V, T) {
        if (!m || NOLIFE[m.id] || !W || W.m !== m) return; const w = W, Z = ZONES[w.zone], lv = lvl(), vis = (o) => o.x > V.x - 40 && o.x < V.x + V.w + 40 && o.y > V.y - 10 && o.y < V.y + V.h + 60;
        const add = (y, fn) => Q.push({ type: 'fn', sortY: y, fn: (g) => { const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; fn(g); g.imageSmoothingEnabled = s; } });
        for (const o of w.stand) if (vis(o)) add(o.y, (g) => put(g, catSprite(o.s, lv ? floor(T * 1.6 + o.x * 0.02) & 3 : 0), o.x, o.y));
        for (const f of w.frogs) if (f.st !== 'gone' && vis(f)) add(f.y + 1, (g) => { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(q2(f.x - 8), q2(f.y), 16, U); const croak = f.st === 'sit' && !f.front && f.t % 3.4 < 1 && (f.t * 5 | 0) % 2; put(g, frogSprite(f.st === 'hop' ? 'hop' : f.front ? 'front' : croak ? 'puff' : 'sit', f.c), f.x, f.y - (f.z || 0), f.f < 0); });
        for (const j of w.jumps) if (vis(j)) add(j.y + 1, (g) => { const u = j.t, vx = j.d * j.len, vy = -cos(u * Math.PI) * Math.PI * j.h; put(g, fishSprite(Z.fish[j.c], j.s, dirOf(Math.atan2(vy, vx)), [0, 1, 2, 1][(u * 9 | 0) & 3], true), j.x + vx * u, j.y - sin(u * Math.PI) * j.h); });
        if (w.drops && w.drops.length) { const by = {}; for (const d of w.drops) (by[d.y] = by[d.y] || []).push(d); for (const y in by) if (vis(by[y][0])) add(+y + 2, (g) => { g.fillStyle = 'rgba(232,248,255,0.9)'; for (const d of by[y]) g.fillRect(q2(d.x), q2(d.y - d.z), U, U); }); }
    }
    /* ponto de pesca do mapa: um cardume rodando e bolhas, no lugar da bolinha. Devolve false fora da água ou no modo construção (o admin precisa enxergar a peça) */
    function shoal(g, o, T) {
        if (typeof isDevBuildMode !== 'undefined' && isDevBuildMode) return false; const m = typeof gameMaps !== 'undefined' && gameMaps[currentMap], x = o.x + (o.w || 46) / 2, y = o.y + (o.h || 46) / 2; if (!m || ![0, -20, 20].some((d) => body(m, x + d, y) || body(m, x, y + d))) return false;
        const Z = ZONES[W.zone], sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.globalAlpha = 0.72;
        for (let i = 0; i < 5; i++) { const s = o.x % 2 < 1 ? 1 : -1, a = s * T * 0.6 + i * TAU / 5 + hash(i, o.x) * 0.5 + o.y, r = 15 + hash(i, o.y, 2) * 13 + sin(T * 0.9 + i * 2) * 3, fx = x + cos(a) * r * 1.25, fy = y + sin(a) * r * 0.7; if (depth(fx, fy)) drawFish(g, fx, fy, Z.fish[(i >> 1) % Z.fish.length], i === 2 ? 1 : 0, a + s * Math.PI / 2, T * 7 + i); }
        g.globalAlpha = 1; for (let i = 0; i < 3; i++) { const p = (T * 0.5 + i * 0.37) % 1.6; if (p < 1) { g.fillStyle = p < 0.6 ? 'rgba(240,251,255,0.8)' : 'rgba(240,251,255,0.4)'; g.fillRect(q2(x + sin(i * 2.4 + o.x) * 12), q2(y + 4 - p * 9), U, U); } }
        g.imageSmoothingEnabled = sm; return true;
    }

    root.WaterLife = { ground, queue, shoal, fishable, body, FISH_AREA, _w: (m) => world(m) };
})(typeof window !== 'undefined' ? window : globalThis);
