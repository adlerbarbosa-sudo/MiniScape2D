/* MiniScape 2D: motor da cena da tela de entrada (login/cena*.js).
   Uma tela pequena em pixel art, ampliada pelo navegador sem suavizar. Não depende de nenhum outro arquivo do jogo: aparece antes de o resto carregar.
   • Cor por número: cada camada guarda só o número da cor de cada pixel. A hora do dia muda a tabela de cores, não o desenho; por isso dia e noite saem de um desenho só.
   • Camada parada é pintada uma vez. Por quadro só andam os bonecos, o céu e os brilhos.
   • Máquina fraca: teto de 30 quadros por segundo, que cai sozinho; para quando a aba some ou o jogo abre. Menos movimento no aparelho: uma imagem parada, de fim de tarde. */
(function (root) {
    'use strict';
    const TAU = Math.PI * 2, fl = Math.floor, rnd = Math.round, min = Math.min, max = Math.max, abs = Math.abs, sin = Math.sin, cos = Math.cos, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mod = (a, n) => ((a % n) + n) % n, lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
    const h2 = (x, y, s) => { let n = (x * 374761393 + y * 668265263 + (s | 0) * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const BAY = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map((v) => (v + 0.5) / 64), bay = (x, y) => BAY[(y & 7) * 8 + (x & 7)];
    const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, w); c.height = max(1, h); return c; };

    /* ---------- cores ---------- */
    const COL = [null], byKey = new Map();
    function add(key, o) { let i = byKey.get(key); if (!i) { i = COL.length; COL.push(o); byKey.set(key, i); } return i; }
    const c = (h) => (typeof h === 'number' ? h : add(h, { b: hex(h), l: 0 }));
    /* luz própria: acende à noite. g = turma (cada uma acende e apaga numa hora); always = nunca apaga */
    const glow = (h, day, g, always) => add('e' + h + day + g + (always ? 1 : 0), { b: hex(day || h), e: hex(h), g: g | 0, a: always, l: 0 });
    /* a mesma cor debaixo de um lampião: n = 1..3 */
    const lit = (i, n) => { const o = COL[i]; if (!o || o.e || o.l >= n) return i; return add('l' + n + ':' + (o.o || i), Object.assign({}, COL[o.o || i], { l: n, o: o.o || i })); };
    /* cor que muda para outra (terra corrompida, névoa): k = nome de um valor em scene.v */
    const turn = (a, b, k) => add('t' + a + b + k, { b: hex(a), t: hex(b), k, l: 0 });
    /* a mesma cor vista na água */
    const wet = (i) => { const o = COL[i]; return o ? add('w' + i, Object.assign({}, o, { b: mix(o.b, [40, 92, 128], 0.42).map((v) => v * 0.86), e: o.e && o.e.map((v) => v * 0.8), w: 1 })) : 0; };
    const ramp = (s) => s.split(' ').map(c);

    /* ---------- hora do dia ---------- */
    const lampMul = [[1, 1, 1], [0.62, 0.5, 0.5], [0.95, 0.68, 0.46], [1.22, 0.92, 0.6]];
    function timeOf(K, t) {
        let i = 0; while (i < K.length - 1 && K[i + 1].t <= t) i++; const A = K[i], B = K[i + 1] || Object.assign({}, K[0], { t: 1 }), k = ease(clamp((t - A.t) / (B.t - A.t), 0, 1)), q = (n) => mix(A[n], B[n], k), n = lerp(A.n, B.n, k);
        return { t, n, mul: q('mul'), add: q('add'), haze: q('haze'), sky: A.sky.map((s, j) => mix(s, B.sky[j], k)), cloud: A.cloud.map((s, j) => mix(s, B.cloud[j], k)), sun: lerp(A.sun, B.sun, k) };
    }
    const KEY = (t, n, sun, mul, add, haze, sky, cloud) => ({ t, n, sun, mul: mul, add: add, haze: hex(haze), sky: sky.split(' ').map(hex), cloud: cloud.split(' ').map(hex) });
    const on = (g, T) => { const j = (g * 0.37) % 1, late = g % 4 === 3 && T.t > 0.8 && T.t < 0.98; return late ? 0 : clamp((T.n - 0.22 - j * 0.4) * 7, 0, 1); };
    function shade(i, T, fog, v) {
        const o = COL[i], L = o.l, m = L ? mix(T.mul, lampMul[L], T.n) : T.mul, b = o.t ? mix(o.b, o.t, clamp(v[o.k] || 0, 0, 1)) : o.b, lum = (b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) / 255, ad = (L ? 0.4 : 1) * (0.35 + lum * 0.65);
        let r = b[0] * m[0] + T.add[0] * ad, g = b[1] * m[1] + T.add[1] * ad, u = b[2] * m[2] + T.add[2] * ad;
        if (o.e) { const k = o.a ? 1 : on(o.g, T); r = lerp(r, o.e[0], k); g = lerp(g, o.e[1], k); u = lerp(u, o.e[2], k); if (k > 0.5) fog *= 0.45; }
        r = lerp(r, T.haze[0], fog); g = lerp(g, T.haze[1], fog); u = lerp(u, T.haze[2], fog);
        return (255 << 24 | clamp(u, 0, 255) << 16 | clamp(g, 0, 255) << 8 | clamp(r, 0, 255)) >>> 0;
    }

    /* ---------- camada: números de cor e pincéis ---------- */
    class Layer {
        constructor(w, h, fog) { this.w = w; this.h = h; this.fog = fog || 0; this.p = new Uint16Array(w * h); }
        set(x, y, i) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = i; }
        get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.p[(y | 0) * this.w + (x | 0)] : 0; }
        rect(x, y, w, h, i) { x = rnd(x); y = rnd(y); w = rnd(w); h = rnd(h); for (let b = max(0, y); b < min(this.h, y + h); b++) this.p.fill(i, b * this.w + clamp(x, 0, this.w), b * this.w + clamp(x + w, 0, this.w)); }
        line(x0, y0, x1, y1, i) { x0 = rnd(x0); y0 = rnd(y0); x1 = rnd(x1); y1 = rnd(y1); const dx = abs(x1 - x0), dy = -abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { this.set(x0, y0, i); if (x0 === x1 && y0 === y1) break; const q = 2 * e; if (q >= dy) { e += dy; x0 += sx; } if (q <= dx) { e += dx; y0 += sy; } } }
        poly(pts, f) { const n = pts.length; let y0 = 1e9, y1 = -1e9; pts.forEach((q) => { y0 = min(y0, q[1]); y1 = max(y1, q[1]); }); for (let y = fl(y0); y <= y1; y++) { const X = [], cy = y + 0.5; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; if ((a[1] <= cy) !== (b[1] <= cy)) X.push(a[0] + (cy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let x = rnd(X[i]); x < rnd(X[i + 1]); x++) { const q = typeof f === 'function' ? f(x, y, (x - X[i]) / max(1, X[i + 1] - X[i]), (y - y0) / max(1, y1 - y0)) : f; if (q) this.set(x, y, q); } } }
        disc(cx, cy, rx, ry, f) { for (let y = fl(cy - ry); y <= cy + ry; y++) for (let x = fl(cx - rx); x <= cx + rx; x++) { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (u * u + v * v <= 1) { const q = typeof f === 'function' ? f(x, y, u, v) : f; if (q) this.set(x, y, q); } } }
        /* chão: de top(x) até embaixo; f(x, y, d) com d = fundura a partir do topo */
        ground(top, f, x0, x1, y1) { for (let x = max(0, x0 || 0); x < (x1 || this.w); x++) { const t = rnd(top(x)); for (let y = max(0, t); y < (y1 || this.h); y++) { const q = f(x, y, y - t); if (q) this.p[y * this.w + x] = q; } } }
        /* poça de luz de um lampião ou janela: só aparece à noite */
        light(cx, cy, rx, ry, k) { for (let y = fl(cy - ry); y <= cy + ry; y++) for (let x = fl(cx - rx); x <= cx + rx; x++) { const i = this.get(x, y); if (!i) continue; const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry); if (d >= 1) continue; const s = (1 - d) * 3.4 * (k || 1) + (bay(x, y) - 0.5) * 0.7, n = clamp(rnd(s), 0, 3); if (n) this.set(x, y, lit(i, n)); } }
        outline(i) { const q = this.p.slice(), w = this.w; for (let y = 1; y < this.h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; if (!q[k] && (q[k - 1] || q[k + 1] || q[k + w] || q[k - w])) this.p[k] = i; } }
    }

    /* ---------- bonecos: mapas de letras e folhas de imagem, também por número de cor ---------- */
    const SPR = new Map();
    class Sprite {
        constructor(w, h, p, ox, oy) { this.w = w; this.h = h; this.p = p; this.ox = ox; this.oy = oy; this.cv = [null, null]; this.at = [-1, -1]; }
        canvas(S, lamp) { const k = lamp ? 1 : 0; if (this.at[k] === S.step && this.cv[k]) return this.cv[k]; let q = this.cv[k]; if (!q) { q = this.cv[k] = canvas(this.w, this.h); q._g = q.getContext('2d'); q._i = q._g.createImageData(this.w, this.h); q._u = new Uint32Array(q._i.data.buffer); } const u = q._u, p = this.p, fog = this.fog || 0; for (let i = 0; i < p.length; i++) u[i] = p[i] ? S.color(lamp ? lit(p[i], lamp) : p[i], fog) : 0; q._g.putImageData(q._i, 0, 0); this.at[k] = S.step; return q; }
        half() { if (this._h) return this._h; const w = this.w >> 1, h = this.h >> 1, p = new Uint16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = [0, 1, this.w, this.w + 1].map((d) => this.p[y * 2 * this.w + x * 2 + d]).filter(Boolean); if (q.length >= 2) p[y * w + x] = q[(x + y) % q.length]; } const s = new Sprite(w, h, p, rnd(this.ox / 2), rnd(this.oy / 2)); s.fog = 0.42; return (this._h = s); }
    }
    /* def('nome', 'linha|linha', { letra: cor }, ax, ay): âncora no pé */
    function def(name, rows, P, ax, ay) { const R = rows.trim().split('|'), w = max(...R.map((r) => r.length)), h = R.length, p = new Uint16Array(w * h); R.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (P[r[x]]) p[y * w + x] = c(P[r[x]]); }); SPR.set(name, new Sprite(w, h, p, -(ax == null ? w >> 1 : ax), -(ay == null ? h : ay))); }
    function fromLayer(name, L, ax, ay) { SPR.set(name, new Sprite(L.w, L.h, L.p, -ax, -ay)); }
    function sheet(url, M, pre) { return new Promise((ok) => { const im = new Image(); im.onload = () => { const q = canvas(im.width, im.height), g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = new Uint32Array(g.getImageData(0, 0, im.width, im.height).data.buffer), memo = new Map(), num = (v) => { let i = memo.get(v); if (i === undefined) { i = (v >>> 24) < 128 ? 0 : c('#' + ((1 << 24) | (v & 255) << 16 | (v & 0xff00) | (v >> 16) & 255).toString(16).slice(1)); memo.set(v, i); } return i; }; for (const n in M) { const [X, Y, w, h, ox, oy] = M[n], p = new Uint16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p[y * w + x] = num(d[(Y + y) * im.width + X + x]); SPR.set((pre || '') + n, new Sprite(w, h, p, ox, oy)); } ok(true); }; im.onerror = () => ok(false); im.src = url; }); }

    /* halo em degraus, somado por cima à noite */
    const halos = {}; function halo(r, col) { const k = r + col; if (halos[k]) return halos[k]; const q = canvas(r * 2, r * 2), g = q.getContext('2d'), b = hex(col); for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d >= 1) continue; const s = rnd((1 - d) * (1 - d) * 7 + (bay(x, y) - 0.5) * 0.9); if (s > 0) { g.fillStyle = `rgba(${b},${s * 0.085})`; g.fillRect(x, y, 1, 1); } } return (halos[k] = q); }

    /* ---------- cena ---------- */
    function start(cv, def) {
        let out = cv.getContext('2d', { alpha: false }); const still = !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
        const S = { w: 0, h: 0, x: 0, y: 0, t: 0, dt: 0, step: 0, T: null, v: {}, still, g: out, tall: false, W: def.W, H: def.H };
        let views = [], skyI = null, skyQ = null, skyAt = -1, memo = new Map(), Z = 0, run = true, last = 0, prev = 0, gap = 33, slow = 0, t0 = def.start || 0, clock = 0, cloudsQ = [], stars = [], CW = 0, CH = 0, DPR = 0, turnI = 0;
        S.color = (i, fog) => { const f = rnd(fog * 40), k = i * 64 + f; let q = memo.get(k); if (q === undefined) { q = shade(i, S.T, f / 40, S.v); memo.set(k, q); } return q; };
        const L = {}; S.L = L; def.layers.forEach(([n, fog]) => { L[n] = new Layer(def.W, def.H, fog); }); S.layer = (w, h) => new Layer(w, h, 0);
        def.paint(S, L);
        const skyN = 30, free = () => { const b = cv.parentNode.querySelector('.login-box'), r = b && b.getBoundingClientRect(); return r && r.height ? r.top : cv.parentNode.clientHeight * 0.6; };   // altura livre acima da caixa, no celular em pé
        function view() {
            const box = cv.parentNode, W = box.clientWidth, H = box.clientHeight, d = root.devicePixelRatio || 1; if (!(W > 0 && H > 0)) return false; if (W === CW && H === CH && d === DPR) return true;
            if (CW === W && H < CH && document.documentElement.classList.contains('teclado')) return true;   // teclado aberto: a cena não se refaz
            CW = W; CH = H; DPR = d; const pw = W * d, ph = H * d; S.tall = H > W * 1.05; Z = max(1, S.tall ? clamp(fl(free() * d / 322), rnd(pw / 380) || 1, rnd(pw / 195)) : max(fl(ph / 326), Math.ceil(pw / (def.W * 1.5)))); S.w = Math.ceil(pw / Z); S.h = Math.ceil(ph / Z); cv.width = S.w; cv.height = S.h; cv.style.width = S.w * Z / d + 'px'; cv.style.height = S.h * Z / d + 'px'; out.imageSmoothingEnabled = false;
            S.free = min(S.h, rnd(free() * d / Z)); const m = def.camera(S.w, S.h, S.tall, S.free), bx = cv.parentNode.querySelector('.login-box'), br = bx && bx.getBoundingClientRect(); S.x = rnd(m[0]); S.y = rnd(m[1]); S.hz = def.horizon - S.y; S.box = br && br.width ? [S.x + br.left * d / Z, S.x + br.right * d / Z] : [S.x + S.w, S.x + S.w]; S.boxTop = br && br.width ? S.y + br.top * d / Z : S.y + S.h;   // onde fica a caixa, em pixels do mundo
            views = def.layers.map(([n]) => { const A = L[n], p = new Uint16Array(S.w * S.h); for (let y = 0; y < S.h; y++) { const wy = min(def.H - 1, y + S.y); if (wy < 0) continue; for (let x = 0; x < S.w; x++) { let X = x + S.x; if (X < 0) X = -X; else if (X >= def.W) X = 2 * def.W - 2 - X; p[y * S.w + x] = A.get(X, wy); } } const q = canvas(S.w, S.h), g = q.getContext('2d'), im = g.createImageData(S.w, S.h); return { n, p, q, g, im, u: new Uint32Array(im.data.buffer), at: -1, fog: A.fog }; }); S.view = {}; views.forEach((q) => { S.view[q.n] = q; });
            skyQ = canvas(S.w, S.h); skyQ._g = skyQ.getContext('2d'); skyI = skyQ._g.createImageData(S.w, S.h); skyI._u = new Uint32Array(skyI.data.buffer); const top = max(40, S.hz); S.skyP = new Uint8Array(S.w * S.h); for (let y = 0; y < S.h; y++) { const f = clamp(y / top, 0, 0.9999) * (skyN - 1); for (let x = 0; x < S.w; x++) S.skyP[y * S.w + x] = min(skyN - 1, fl(f + bay(x, y) * 0.9)); } skyAt = -1;
            stars = []; for (let i = 0; i < S.w * top / 150; i++) stars.push([fl(h2(i, 1, 9) * S.w), fl(Math.pow(h2(i, 2, 9), 1.25) * top * 0.95), h2(i, 3, 9), h2(i, 4, 9)]);
            if (def.resize) def.resize(S); return true;
        }
        function relight(all) {
            const st = fl(S.time * (def.steps || 260)); if (st !== S.step || !S.T) { S.step = st; S.T = timeOf(def.keys, S.time); memo.clear(); if (def.values) def.values(S); S.T.moon = clamp(S.T.n * 1.4 - 0.3, 0, 1); }
            const one = (q) => { if (q.at === S.step) return false; const pal = new Map(), u = q.u, p = q.p; let li = 0, lc = 0; for (let i = 0; i < p.length; i++) { const v = p[i]; if (!v) continue; if (v !== li) { li = v; lc = pal.get(v); if (lc === undefined) { lc = S.color(v, q.fog); pal.set(v, lc); } } u[i] = lc; } q.g.putImageData(q.im, 0, 0); q.at = S.step; return true; };
            if (skyAt !== S.step) { const P = new Uint32Array(skyN), s = S.T.sky; for (let i = 0; i < skyN; i++) { const f = i / (skyN - 1) * (s.length - 1), k = min(s.length - 2, fl(f)), q = mix(s[k], s[k + 1], f - k); P[i] = (255 << 24 | q[2] << 16 | q[1] << 8 | q[0]) >>> 0; } const u = skyI._u, p = S.skyP; for (let i = 0; i < p.length; i++) u[i] = P[p[i]]; skyQ._g.putImageData(skyI, 0, 0); skyAt = S.step; }
            if (all) views.forEach(one); else for (let k = 0; k < views.length; k++) { turnI = (turnI + 1) % views.length; if (one(views[turnI])) break; }   // uma camada por quadro
        }
        /* ----- pincéis de quadro (coordenadas do mundo) ----- */
        const px = (x, y, col, a) => { out.fillStyle = col; if (a != null) out.globalAlpha = a; out.fillRect(rnd(x) - S.x, rnd(y) - S.y, 1, 1); if (a != null) out.globalAlpha = 1; };
        S.px = px; S.rect = (x, y, w, h, i, fog) => { out.fillStyle = typeof i === 'number' ? S.css(i, fog) : i; out.fillRect(rnd(x) - S.x, rnd(y) - S.y, w, h); };
        S.css = (i, fog) => { const v = S.color(i, fog || 0); return `rgb(${v & 255},${(v >> 8) & 255},${(v >> 16) & 255})`; };
        S.has = (n) => SPR.has(n); S.sprite = (n) => SPR.get(n);
        /* o: { flip, lamp: 0..3, half, fog, a, breathe } */
        S.spr = (n, x, y, o) => { let s = SPR.get(n); if (!s) return; o = o || {}; if (o.half) s = s.half(); if (o.fog != null && s.fog !== o.fog) { s.fog = o.fog; s.at = [-1, -1]; } x = rnd(x) - S.x; y = rnd(y) - S.y; const L0 = x + (o.flip ? -s.ox - s.w : s.ox); if (L0 > S.w || L0 + s.w < 0) return; const q = s.canvas(S, S.T.n > 0.12 ? o.lamp | 0 : 0); if (o.a != null) out.globalAlpha = o.a; if (o.flip) { out.save(); out.translate(x, y); out.scale(-1, 1); } else out.translate(x, y); if (o.breathe) { const k = max(4, s.h - 9); out.drawImage(q, 0, k, s.w, s.h - k, s.ox, s.oy + k, s.w, s.h - k); out.drawImage(q, 0, 0, s.w, k, s.ox, s.oy + 1, s.w, k); } else out.drawImage(q, s.ox, s.oy); if (o.flip) out.restore(); else out.setTransform(1, 0, 0, 1, 0, 0); if (o.a != null) out.globalAlpha = 1; };
        S.halo = (x, y, r, col, a) => { if (a <= 0.02) return; out.globalAlpha = min(1, a); out.globalCompositeOperation = 'lighter'; out.drawImage(halo(r, col), rnd(x) - S.x - r, rnd(y) - S.y - r); out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1; };
        S.draw = (n) => out.drawImage(S.view[n].q, 0, 0);
        S.sky = () => out.drawImage(skyQ, 0, 0); S.skyCanvas = () => skyQ; S.canvas = canvas;
        S.on = (g, fn) => { const o = out; out = g; try { fn(); } finally { out = o; } };   // desenha o que fn mandar em outra tela
        S.stars = () => { const n = clamp(S.T.n * 1.6 - 0.5, 0, 1); if (n <= 0) return; for (const s of stars) { const tw = sin(S.t * (1 + s[3] * 1.6) + s[2] * 40); if (s[2] > n || tw < -0.75) continue; out.fillStyle = s[3] < 0.18 ? '#ffe9b0' : s[3] < 0.4 ? '#b4ccff' : s[2] < 0.3 ? '#ffffff' : '#8c98cc'; out.fillRect(s[0], s[1], 1, 1); if (s[2] < 0.05 && tw > 0.3) { out.fillStyle = '#7480bc'; out.fillRect(s[0] - 1, s[1], 1, 1); out.fillRect(s[0] + 1, s[1], 1, 1); out.fillRect(s[0], s[1] - 1, 1, 1); out.fillRect(s[0], s[1] + 1, 1, 1); } } };
        /* sol e lua no arco do céu: p de 0 a 1 */
        S.orb = (kind, x, y, r, col, rim, a) => { const X = rnd(x), Y = rnd(y); if (Y - r > S.h) return; const q = orb(kind, r, col, rim); if (a != null) out.globalAlpha = a; out.drawImage(q, X - (q.width >> 1), Y - (q.height >> 1)); out.globalAlpha = 1; };
        S.halo2 = (x, y, r, col, a) => S.halo(x + S.x, y + S.y, r, col, a);
        const orbs = {}; function orb(kind, r, col, rim) { const k = kind + r + col; if (orbs[k]) return orbs[k]; const q = canvas(r * 2 + 2, r * 2 + 2), g = q.getContext('2d'), cx = r + 1; for (let y = 0; y < q.height; y++) for (let x = 0; x < q.width; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cx); if (d > r) continue; let f = d > r - 1.2 ? rim : col; if (kind === 'moon') { const u = (x - cx) / r, v = (y - cx) / r; if ([[-0.35, -0.25, 0.26], [0.32, 0.28, 0.2], [0.12, -0.5, 0.13], [-0.18, 0.45, 0.16], [0.5, -0.12, 0.12]].some((s) => Math.hypot(u - s[0], v - s[1]) < s[2])) f = '#cfc6a4'; else if (u + v > 0.75) f = rim; } g.fillStyle = f; g.fillRect(x, y, 1, 1); } return (orbs[k] = q); }
        /* nuvens: montes de discos com quatro tons, que mudam com a hora */
        const CL = []; S.cloud = (seed, w, h) => { const k = seed + '|' + w; if (CL[k]) return CL[k]; const p = new Uint8Array(w * h), n = 4 + fl(w / 13), D = [], pk = 0.3 + h2(seed, 1, 7) * 0.4; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, e = Math.max(0.12, 1 - abs(u - pk) * (u < pk ? 1 / pk : 1 / (1 - pk))), r = h * (0.13 + 0.3 * Math.sqrt(e) * (0.7 + h2(i, seed, 3) * 0.45)); D.push([u * (w - h * 0.4) + h * 0.2, h - 1 - r * (0.55 + e * (0.5 + h2(i, seed, 4) * 0.7)), r]); D.push([u * (w - h * 0.4) + h * 0.2 + 3, h - 1 - r * 0.4, r * 0.8]); } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let b = 0; for (const d of D) { const X = (x + 0.5 - d[0]) / d[2], Y = (y + 0.5 - d[1]) / d[2] * 1.15; if (X * X + Y * Y < 1) { const s = 0.5 - X * 0.32 - Y * 0.5 + (bay(x, y) - 0.5) * 0.16; b = max(b, s > 0.72 ? 4 : s > 0.45 ? 3 : s > 0.2 ? 2 : 1); } } if (y >= h - 1 && b) b = 1; p[y * w + x] = b; } const q = canvas(w, h), g = q.getContext('2d'), im = g.createImageData(w, h); return (CL[k] = { p, q, g, im, u: new Uint32Array(im.data.buffer), at: -1, w, h }); };
        S.clouds = (list, a) => { for (const o of list) { const q = S.cloud(o[0], o[3], o[4]); if (q.at !== S.step) { const P = [0].concat(S.T.cloud.map((s) => (255 << 24 | s[2] << 16 | s[1] << 8 | s[0]) >>> 0)); for (let i = 0; i < q.p.length; i++) q.u[i] = P[q.p[i]]; q.g.putImageData(q.im, 0, 0); q.at = S.step; } const W = S.w + 160; out.globalAlpha = a || 1; out.drawImage(q.q, rnd(mod(o[1] + S.t * o[5], W) - 120), rnd(o[2] * S.hz)); out.globalAlpha = 1; } };
        S.night = (g) => on(g, S.T);

        function paint() { out.setTransform(1, 0, 0, 1, 0, 0); S.sky(); def.frame(S); }
        function frame(now) {
            if (!run) return; const ov = cv.parentNode; if (ov.style.display === 'none') { run = false; return; } requestAnimationFrame(frame);
            if (document.hidden || now - last < gap - 4) return; const cg = document.getElementById('cg-overlay'); if (cg && cg.classList.contains('on') && now - last < 250) return;   // atrás da criação do personagem: quase parada
            const dt = min(100, now - (prev || now)); prev = last = now; if (!view()) return; clock += dt / 1000; S.dt = dt / 1000; S.t = clock; S.time = mod(t0 + clock / def.day, 1); if (S.force != null) S.time = S.force;
            const a = performance.now(); relight(); paint(); const ms = performance.now() - a; slow = slow * 0.95 + ms * 0.05; gap = slow > 26 ? 100 : slow > 13 ? 66 : 33;
        }
        const first = () => { if (!view()) return; S.time = still ? (def.stillAt || 0.52) : t0; relight(true); paint(); };
        (def.load ? def.load(S) : Promise.resolve()).then(() => { S.ready = true; if (still) first(); });
        first(); if (still) root.addEventListener('resize', () => first()); else requestAnimationFrame(frame);
        return { S, restart() { if (!run && !still) { run = true; prev = 0; requestAnimationFrame(frame); } }, at(time, t, dt) { run = false; if (!view()) return; clock = t; S.t = t; S.dt = dt || 1 / 30; S.time = mod(time, 1); relight(true); paint(); }, ms: () => slow };
    }
    root.LoginKit = { c, glow, lit, turn, wet, ramp, KEY, Layer, def, fromLayer, sheet, start, h2, bay, clamp, mod, lerp, ease, mix, SPR, scenes: root.LoginKit ? root.LoginKit.scenes : {} };
})(window);
