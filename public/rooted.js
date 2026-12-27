/* ============================================================
   MiniScape 2D - ÁRVORES E ARBUSTOS ENRAIZADOS NO TERRENO
   Cada planta lê o chão onde foi colocada (grama, neve, areia, terra, laje, cinza, água) e se encaixa nele:
   • No chão, embaixo dela: raízes, terra remexida, folhas caídas da própria copa e a sombra; na laje o piso aparece quebrado em volta.
   • Na frente do pé: capim, montinho de neve ou de areia, cascalho... cobrindo a linha reta onde o tronco ou a moita encostava no chão.
   • Na divisa de dois terrenos, cada lado segue o seu.
   Só o desenho muda: posição, colisão, corte e mundo salvo são os mesmos, e vale para o que já está nos mapas e para a visão fantasma do editor.
   Não pesa: o mesmo pedaço de chão serve para várias plantas iguais e fica guardado; só entra na conta o que está na tela. Modo Clássico: nada muda.
   API: ground(ctx, área, peças, fantasmas) · cover(ctx, peça) depois de desenhar a peça · has(peça) = o chão dela já tem sombra · tone(peça) e tint(rampa, tom) = a copa puxa um pouco para a cor do chão
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, NG = root.NatGroup; if (!PX || !PX.Buf || !NG || !NG.terrain) return;
    const U = 2, rnd = Math.round, floor = Math.floor, abs = Math.abs, max = Math.max, min = Math.min, sin = Math.sin, cos = Math.cos, VARS = 7, BUILD_MS = 3, KEEP = 1500;
    const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const soft = (x, y, d, s) => { x /= d; y /= d; const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b; };
    const rgb = (s) => { const v = parseInt(String(s).slice(1), 16) || 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }, lum = (c, k) => c.map((v) => max(0, min(255, v * k))), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

    /* peças que nascem do chão: r = meia largura da mancha e f = largura da frente do pé, em relação à largura da peça */
    const KIND = { tree: { r: 0.42, f: 0.27 }, bush: { r: 0.6, f: 0.92 }, hedge: { r: 0.53, f: 0.96 }, deadtree: { r: 0.5, f: 0.34 }, palm: { r: 0.44, f: 0.27 }, cactus: { r: 0.6, f: 0.5 }, stump: { r: 0.62, f: 0.72 } };
    const typeOf = (o) => (o.type === 'tree' ? 'tree' : o.type === 'decor' && !o.hf && o.active !== false && o.kind !== 'tree' && KIND[o.kind] ? o.kind : null);
    const BARK = { std: ['#3a2416', '#5a3a22', '#7a5230', '#9a6e42'], dark: ['#2a1e16', '#40302a', '#5e4a3a', '#7e6a58'], cherry: ['#2a1418', '#4a2a2a', '#6a3e3a', '#8a5a52'], magic: ['#1e1030', '#3a2458', '#5a3a80', '#7a5aa8'], birch: ['#6e675c', '#a8a090', '#d2ccbe', '#f4f1e8'] };
    const barkOf = (s) => BARK[s === 'dead' || s === 'deadtree' || s === 'willow' || s === 'yew' || s === 'stump' ? 'dark' : BARK[s] ? s : 'std'];
    const ROOTS = { palm: 0.5, birch: 0.7, pine: 0.8, yew: 0.8, stump: 0.7, dead: 1.15, deadtree: 1.15, bush: 0, hedge: 0, cactus: 0 };
    const LITTER = { normal: 9, oak: 12, maple: 18, cherry: 22, magic: 12, willow: 9, birch: 12, pine: 10, yew: 9, palm: 3, bush: 5, hedge: 3, dead: 3, deadtree: 3 };
    const leafOf = (s) => (s === 'dead' || s === 'deadtree' ? ['#4c3a30', '#75604e', '#75604e', '#a58d74'] : s === 'pine' || s === 'yew' ? ['#4a3018', '#6e4a26', '#7e5a30', '#a07a44'] : (PX.World && PX.World.LEAF[s]) || (PX.World && PX.World.LEAF.normal) || ['#1d4a2a', '#2f7a3a', '#4fae48', '#8fd86a']);
    const GREEN = [66, 124, 48], DRY = [150, 132, 62];
    /* cores do mato que nasce em cada chão: [pé, meio, ponta] */
    function blades(t) {
        const c = rgb(t.col); if (t.kind === 'grass') return [lum(c, 0.66), lum(c, 1.12), lum(mix(c, [190, 220, 90], 0.22), 1.3)];
        const g = t.kind === 'sand' ? DRY : t.kind === 'snow' ? [122, 134, 104] : t.kind === 'ash' ? [92, 78, 56] : t.kind === 'dirt' ? mix(GREEN, DRY, 0.4) : GREEN; return [lum(g, 0.68), g, lum(g, 1.36)];
    }

    /* ---------- o que há embaixo da peça: meio, esquerda, direita e frente ---------- */
    let info = new WeakMap(), gen = null, sprites = new Map(), spent = 0;
    function look(o, now) {
        const c = info.get(o); if (c && c.k === typeOf(o) && c.tk === o.tk && c.x === o.x && c.y === o.y && c.w === o.w && c.h === o.h && c.a === o.active && now < c.t) return c;
        const k = typeOf(o), w = o.w || 76, h = o.h || 96, cx = o.x + w / 2, by = o.y + h, d = KIND[k], r = w * d.r, sp = k === 'tree' ? (o.active === false ? 'cut' : PX.World.kindOf(o)) : k;
        const at = (x, y) => NG.terrain(x, y), m = at(cx, by - 3), T = [m, at(cx - r * 0.8, by - 3), at(cx + r * 0.8, by - 3), at(cx, by + 7)].map((q, i) => (i && m.kind !== 'water' && q.kind === m.kind && q.col === m.col ? m : q));
        const id = Number(o.id), v = floor(h2(isFinite(id) ? id | 0 : String(o.id).length * 31 + String(o.id).charCodeAt(0), 7, 5) * VARS), key = [sp, max(5, rnd(r / U)), max(3, rnd(w * d.f / U / 2)), v].concat(T.map((q) => q.kind + q.col)).join('|');
        const n = { tk: o.tk, x: o.x, y: o.y, w: o.w, h: o.h, a: o.active, t: now + KEEP + h2(o.x | 0, o.y | 0, 1) * KEEP, k, sp, T, v, key, cx, by, rx: max(5, rnd(r / U)), fw: max(3, rnd(w * d.f / U / 2)) }; info.set(o, n); return n;
    }
    function sprite(n, now) {   // null = o tempo deste quadro acabou; a peça aparece com a sombra antiga e a vez dela chega no próximo
        let s = sprites.get(n.key); if (s) { s.at = now; return s; } if (spent > BUILD_MS) return null;
        const t0 = performance.now(); s = { g: patch(n), c: front(n), at: now }; if (root.Atlas) for (const q of [s.g, s.c]) { const cv = q && (q.c || q); if (cv && cv.getContext) Atlas.still(cv); } spent += performance.now() - t0; sprites.set(n.key, s);
        if (sprites.size > 420) { const L = [...sprites].sort((a, b) => a[1].at - b[1].at); for (let i = 0; i < 120; i++) sprites.delete(L[i][0]); } return s;
    }

    /* ============================ CHÃO ============================ */
    function patch(n) {
        const flat = n.k === 'bush' || n.k === 'hedge', rx = n.rx, ry = max(4, rnd(rx * (flat ? 0.4 : 0.46))), w = rx * 2 + 17, h = ry * 2 + 11, cx = rx + 8, cy = ry + 5, s = n.v * 97 + n.sp.length * 13 + 5;
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
        const T = n.T.map((t) => ({ k: t.kind, c: rgb(t.col), b: blades(t) })), own = (x, y) => { const j = (h2(x, y, s + 4) - 0.5) * 0.24, u = (x - cx) / rx + j, v = (y - cy) / ry + j; return u < -0.52 ? T[1] : u > 0.52 ? T[2] : v > 0.42 ? T[3] : T[0]; };
        const put = (x, y, q, a) => { x = rnd(x); y = rnd(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; D[i] = q[0]; D[i + 1] = q[1]; D[i + 2] = q[2]; D[i + 3] = a || 255; };
        const wob = (x, y) => (soft(x, y, 7, s) - 0.5) * 0.62 + (soft(x, y, 3, s + 1) - 0.5) * 0.3, dist = (x, y) => Math.hypot((x - cx) / rx, (y - cy) / ry) + wob(x, y), leafy = !(n.sp === 'cut' || n.sp === 'dead' || n.k === 'deadtree' || n.k === 'stump' || n.k === 'cactus');
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const t = own(x, y), d = dist(x, y), r = h2(x, y, s + 2), odd = (x + y) & 1, k = t.k;
            if (k === 'water') { const q = Math.hypot((x - cx) / rx, (y - cy) / ry); if (abs(q - 0.62) < 0.07 && soft(x, y, 4, s) > 0.4) put(x, y, [214, 240, 252], 190); else if (abs(q - 0.95) < 0.05 && soft(x, y, 5, s + 3) > 0.52) put(x, y, [190, 226, 244], 130); else if (q < 0.5) put(x, y, [14, 34, 60], 80); continue; }
            /* sombra: deslocada para a direita, com furos de luz de copa e a beirada desmanchando */
            const e = Math.hypot((x - cx - 2) / (rx * (leafy ? 0.98 : 0.66)), (y - cy) / (ry * (leafy ? 0.94 : 0.7))) + wob(x + 40, y) * 0.7;
            if (e < 1 && !(e > 0.84 && odd) && !(leafy && e > 0.42 && soft(x, y, 3.2, s + 8) > 0.74)) put(x, y, k === 'snow' ? [52, 78, 128] : [16, 12, 26], e < 0.55 ? 92 : 68);
            /* o chão em volta do pé, do jeito de cada terreno */
            if (k === 'grass') {
                const soil = mix(t.c, [66, 44, 28], 0.6); if (d < 0.4 || (d < 0.52 && r > 0.45)) put(x, y, lum(soil, r > 0.86 ? 1.2 : r < 0.2 ? 0.74 : 0.92)); else if (d < 0.68 && r > 0.72) put(x, y, r > 0.9 ? t.b[1] : lum(t.c, 0.7));
            } else if (k === 'snow') {   // a neve afunda junto do pé e se amontoa em volta
                if (d < 0.34) put(x, y, lum([172, 192, 214], r > 0.8 ? 0.9 : 1)); else if (d < 0.66) { if (e > 0.95 || y < cy + 1 || r > 0.3) put(x, y, y > cy && d > 0.58 ? [198, 214, 232] : r > 0.85 ? [226, 236, 246] : [246, 250, 255]); } else if (d < 0.78 && odd && y > cy) put(x, y, lum(t.c, 0.86));
            } else if (k === 'sand') {   // monte de areia com as ondinhas do vento
                const up = y < cy ? 1.12 : 0.9; if (d < 0.36) put(x, y, lum(t.c, r > 0.8 ? 0.7 : 0.78)); else if (d < 0.5) put(x, y, lum(t.c, y < cy ? up : 1.1)); else if (d < 0.58 && (y > cy || odd)) put(x, y, lum(t.c, 0.84));
                else if (d < 1.12) { const o = (y - cy) * 1.9 + soft(x, y, 9, s + 5) * 7, q = ((o % 5) + 5) % 5; if (q < 1 && soft(x, 3, 6, s + floor(o / 5)) > 0.36) put(x, y, lum(t.c, 0.86)); else if (q >= 1 && q < 2 && soft(x, 3, 6, s + floor(o / 5)) > 0.5) put(x, y, lum(t.c, 1.13)); }
            } else if (k === 'dirt') {
                if (d < 0.46) put(x, y, lum(t.c, r > 0.84 ? 0.96 : r < 0.25 ? 0.6 : 0.74)); else if (d < 0.56) put(x, y, lum(t.c, y < cy ? 0.86 : 1.2)); else if (d < 1 && r > 0.95) put(x, y, lum(mix(t.c, [150, 146, 140], 0.6), 1.1));
            } else if (k === 'stone') {   // o piso cede: buraco de terra de borda quebrada em lascas, e rachas saindo dele
                const cellx = floor((x + (floor(y / 4) & 1) * 3) / 6), cd = Math.hypot((cellx * 6 + 3 - (floor(y / 4) & 1) * 3 - cx) / rx, (floor(y / 4) * 4 + 2 - cy) / ry) + (h2(cellx, floor(y / 4), s) - 0.5) * 0.3, q = d * 0.55 + cd * 0.45;
                if (q < 0.6) put(x, y, lum([86, 62, 42], r > 0.86 ? 1.28 : r < 0.22 ? 0.68 : y < cy - ry * 0.3 ? 0.72 : 0.95)); else if (q < 0.69) put(x, y, lum(t.c, y < cy ? 0.58 : 1.26)); else if (q < 0.75) put(x, y, lum(t.c, y < cy ? 1.12 : 0.62));
                else if (q < 1.15) { const a = Math.atan2((y - cy) / ry, (x - cx) / rx) * 2.2 + soft(x, y, 6, s) * 1.6; if (abs(a - rnd(a)) < 0.075) put(x, y, lum(t.c, 0.56)); else if (r > 0.965) put(x, y, lum(t.c, 1.24)); }
            } else {   // cinza: chão tostado, com uma ou outra brasa
                if (d < 0.5) put(x, y, lum(t.c, r > 0.85 ? 1.3 : 0.62)); else if (d < 0.6) put(x, y, lum(t.c, y < cy ? 0.8 : 1.4)); else if (d < 1.05 && r > 0.955) put(x, y, r > 0.99 ? [226, 98, 40] : lum(t.c, 1.6));
            }
        }
        const dry = (x, y) => own(rnd(x), rnd(y)).k !== 'water', R = (i, j) => h2(i, j, s + 31), P = barkOf(n.sp).map(rgb);
        /* raízes: saem do pé, serpenteiam, afinam e mergulham no chão */
        const len = n.sp === 'cut' ? 0.8 : ROOTS[n.sp] === undefined ? 1 : ROOTS[n.sp]; if (len) {
            const A = [-0.02, 0.42, 1.05, 2.02, 2.72, 3.2]; A.forEach((a0, i) => {
                if (i !== 0 && i !== 5 && R(i, 1) < 0.22) return; const a = a0 + (R(i, 2) - 0.5) * 0.36, L = rx * (0.42 + R(i, 3) * 0.34) * len; let x = cx + cos(a) * 2, y = cy + sin(a) * 1, b = a; const S = rnd(L * 1.25);
                for (let q = 0; q < S; q++) {
                    const u = q / S; if (!dry(x, y)) break; const buried = u > 0.55 && soft(q, i, 3, s + 9) > 0.62, wd = u < 0.4 ? 2 : 1; if (!buried) { put(x, y - 1, P[3]); for (let j = 0; j < wd; j++) put(x, y + j, P[j ? 1 : 2]); put(x, y + wd, mix(P[0], [16, 12, 20], 0.35)); }
                    b += (soft(q, i + 7, 4, s) - 0.5) * 0.5; x += cos(b) * 0.95; y += sin(b) * 0.52;
                }
            });
        }
        /* folhas caídas da própria copa e tufos de mato em volta */
        const F = leafOf(n.sp).map(rgb), snowy = T[0].k === 'snow', N = rnd((LITTER[n.sp] || 0) * (snowy ? 0.45 : 1) * (0.7 + R(1, 9) * 0.6));
        for (let i = 0; i < N; i++) { const a = R(i, 11) * 6.283, q = 0.3 + Math.sqrt(R(i, 12)) * 0.75, x = rnd(cx + cos(a) * q * rx), y = rnd(cy + sin(a) * q * ry), l = R(i, 13); if (!dry(x, y)) continue; const col = F[l > 0.6 ? 3 : l > 0.25 ? 2 : 1]; put(x, y, col); if (R(i, 14) > 0.4) put(x + 1, y, lum(col, 0.8)); if (R(i, 15) > 0.7) put(x, y + 1, lum(F[0], 0.9)); }
        const many = { grass: 9, sand: 3, snow: 2, dirt: 4, stone: 4, ash: 2, water: 0 };
        for (let i = 0; i < 12; i++) {
            const a = R(i, 21) * 6.283, q = (T[0].k === 'stone' ? 0.5 : 0.62) + R(i, 22) * 0.3, x = rnd(cx + cos(a) * q * rx), y = rnd(cy + sin(a) * q * ry), t = own(x, y); if (i >= many[t.k]) continue; const b = t.b, H = 2 + rnd(R(i, 23) * 2);
            for (let j = 0; j < H; j++) put(x, y - j, b[j === H - 1 ? 2 : j ? 1 : 0]); put(x - 1, y, b[0]); put(x - 1, y - 1, b[1]); put(x + 1, y, b[0]); if (R(i, 24) > 0.4) { put(x + 1, y - 1, b[1]); put(x + 2, y - 2, b[2]); } else put(x - 2, y - 2, b[2]);
        }
        g.putImageData(im, 0, 0); return { c, ox: cx, oy: cy };
    }

    /* ============================ FRENTE DO PÉ ============================ */
    function front(n) {
        const wide = n.k === 'bush' || n.k === 'hedge', hw = n.fw, w = hw * 2 + 13, h = 14, cx = hw + 6, base = 9, B = new PX.Buf(w, h), s = n.v * 53 + n.sp.length * 7 + 2, hex = (c) => '#' + c.map((v) => ('0' + max(0, min(255, rnd(v))).toString(16)).slice(-2)).join('');
        const dip = (x) => rnd((wide ? 4 : 2) * min(1, ((x - cx) / (hw + 3)) ** 2));   // o pé é redondo: a frente desce no meio e sobe nas pontas
        const T = n.T.map((t) => ({ k: t.kind, c: rgb(t.col), b: blades(t) })), own = (x) => { const u = (x - cx) / hw + (h2(x, 1, s) - 0.5) * 0.3; return u < -0.6 ? T[1] : u > 0.6 ? T[2] : T[0]; }, set = (x, y, c) => B.set(rnd(x), rnd(y) - dip(x), hex(c));
        const HEAP = { snow: 5, sand: 4, dirt: 2.4, ash: 3, stone: 1.8, grass: 1.5 };
        for (let x = 1; x < w - 1; x++) {   // montinho do próprio chão, mais alto dos lados do pé que no meio
            const t = own(x), u = abs(x - cx) / (hw + 4); if (t.k === 'water') { if (u < 0.95 && soft(x, 2, 3, s) > 0.3) { set(x, base, [214, 240, 252]); if (h2(x, 3, s) > 0.5) set(x, base + 1, [143, 208, 240]); } continue; }
            const side = wide ? 1 : 0.45 + 0.75 * min(1, u * 1.5), H = HEAP[t.k] * side * Math.sqrt(max(0, 1 - u * u)) * (0.35 + soft(x, 4, 4, s) * 1.15), top = rnd(H); if (top < 1) continue; const c = t.k === 'stone' ? [86, 62, 42] : t.k === 'grass' ? mix(t.c, [66, 44, 28], 0.35) : t.k === 'snow' ? [240, 246, 253] : t.c;
            for (let j = -1; j < top; j++) set(x, base - j, j === top - 1 ? lum(c, t.k === 'snow' ? 1.06 : t.k === 'ash' ? 1.5 : 1.2) : j < 0 ? lum(c, t.k === 'snow' ? 0.86 : 0.78) : h2(x, j, s + 1) > 0.84 ? lum(c, 0.86) : lum(c, t.k === 'snow' && j < 1 ? 0.93 : 1));
            if ((t.k === 'stone' || t.k === 'dirt') && h2(x, 6, s) > 0.86) { const p = t.k === 'stone' ? t.c : [140, 132, 122]; set(x, base, lum(p, 0.8)); set(x, base - 1, lum(p, 1.25)); set(x + 1, base, lum(p, 0.6)); }
        }
        const step = { grass: 2.1, sand: 7, snow: 8, dirt: 5, ash: 8, stone: 4.5, water: 99 };   // tufos: fartos na grama, ralos no resto
        for (let x = 2, i = 0; x < w - 2; i++) {
            const t = own(rnd(x)), u = abs(x - cx) / (hw + 4), q = (k) => h2(i, k, s + 17), b = t.b; if (t.k !== 'water' && u < 0.98) {
                const mid = !wide && u < 0.45, H = max(1, rnd((mid ? 1.6 : 2.4) + q(1) * (wide ? 3.4 : mid ? 1.6 : 3.6))), lean = q(2) < 0.33 ? -1 : q(2) > 0.66 ? 1 : 0, y0 = base + (q(3) > 0.6 ? 1 : 0), n2 = t.k === 'grass' ? 1 : 3;
                for (let m = 0; m < n2; m++) { const l = n2 > 1 ? m - 1 : lean, X = x + (n2 > 1 ? m - 1 : 0), HH = n2 > 1 && m !== 1 ? H - 1 : H; for (let j = 0; j <= HH; j++) set(X + (j > HH * 0.55 ? l : 0), y0 - j, b[j === HH ? 2 : j ? 1 : 0]); }
            } x += step[t.k] * (0.6 + q(4) * 0.8);
        }
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(B.canvas(), 0, 0); return { c, ox: cx, oy: base };
    }

    /* ---------- no jogo ---------- */
    const open = (m) => !(m && (m.isHome || m.env === 'home' || m.env === 'castle' || m.id === 'casa')), blit = (g, q, x, y) => g.drawImage(q.c, x - q.ox * U, y - q.oy * U, q.c.width * U, q.c.height * U);
    let live = new WeakSet(), known = new WeakSet(), alive = false;
    function sync() {   // mudou o mapa ou a pintura: o chão de cada peça é lido de novo
        const st = NG._state(); if (gen === st) return; gen = st; info = new WeakMap(); live = new WeakSet(); known = new WeakSet(); alive = PX.on() && open(st.m); for (const o of (st.m && st.m.entities) || []) if (o && typeOf(o)) known.add(o);
    }
    /* o chão pinta a planta: { s: neve por cima (0 a 3), k: chave, c: cor, a: quanto } ou null. Só vale para peças do mapa (não para as figuras dos menus) */
    const DUST = { sand: [[172, 150, 74], 0.3], ash: [[96, 74, 52], 0.34], dirt: [[122, 112, 56], 0.14] };
    function tone(o) {
        if (!PX.on()) return null; sync(); if (!alive || !known.has(o) || !typeOf(o)) return null;   // a peça pode ter virado outra (biomes.js)
        const n = look(o, performance.now()); if (n.tone !== undefined) return n.tone; const t = n.T[0];
        if (t.kind === 'snow') return (n.tone = { s: 2, k: 'n', c: null, a: 0 }); if (t.kind === 'grass') return (n.tone = { s: 0, k: 'g' + t.col, c: lum(rgb(t.col), 1.15), a: 0.2 }); const d = DUST[t.kind]; return (n.tone = d ? { s: 0, k: t.kind, c: d[0], a: d[1] } : null);
    }
    /* rampa [funda, sombra, base, luz] puxada para a cor do chão, sem perder o contraste */
    const tint = (P, q) => (!q || !q.a ? P : P.map((c, i) => '#' + mix(rgb(c), lum(q.c, [0.45, 0.8, 1.15, 1.6][i]), q.a * [1, 1, 0.9, 0.6][i]).map((v) => ('0' + rnd(v).toString(16)).slice(-2)).join('')));
    function ground(g, V, L, ghosts, veil) {   // dentro da camada do chão: na câmera inclinada deita junto com ele
        const m = NG._state().m; alive = PX.on() && open(m); if (!alive) return; const now = performance.now(); sync(); spent = veil ? -60 : 0;
        const pre = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        const one = (o) => { if (!o || !typeOf(o)) return; const w = o.w || 76, h = o.h || 96, cx = o.x + w / 2, by = o.y + h; if (cx + w < V.x || cx - w > V.x + V.w || by + 60 < V.y || by - 60 > V.y + V.h) return; const n = look(o, now), s = sprite(n, now); if (!s) { live.delete(o); return; } live.add(o); blit(g, s.g, rnd(n.cx / U) * U, rnd((n.by - 2) / U) * U); };
        for (const o of L) one(o); if (ghosts && ghosts.length) for (const o of ghosts) { known.add(o); one(o); } g.imageSmoothingEnabled = pre;
    }
    /* adianta a mancha de uma peça que está por entrar na tela (warm.js); false = o tempo deste quadro acabou */
    function prep(o) { if (!alive || !typeOf(o)) return true; const now = performance.now(); return !!sprite(look(o, now), now); }
    function cover(ctx, o) {
        if (!alive || !live.has(o) || !typeOf(o)) return; const n = info.get(o), s = n && sprites.get(n.key); if (!s || (n.sp === 'cut' && n.w < 20)) return;
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; blit(ctx, s.c, rnd(n.cx), rnd(n.by)); ctx.imageSmoothingEnabled = pre;
    }
    const has = (o) => alive && live.has(o);

    /* o mesmo que NatGroup._swap, para as raízes */
    function swap(s) { const was = { info, gen, live, known, alive }; ({ info, gen, live, known, alive } = s || { info: new WeakMap(), gen: null, live: new WeakSet(), known: new WeakSet(), alive: false }); return was; }
    root.Rooted = { _swap: swap, _sync: sync, ground, prep, cover, has, tone, tint, is: (o) => !!typeOf(o), _look: (o) => look(o, performance.now()), _size: () => sprites.size, _front: front, _patch: patch };
})(typeof window !== 'undefined' ? window : globalThis);
