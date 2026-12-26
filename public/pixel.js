/* ============================================================
   MiniScape 2D - PIXEL ART (jogadores, NPCs e criaturas)
   Sprites desenhados pixel a pixel (mapas ASCII + peças animadas),
   com paleta por rampas de cor (sombra puxa para o azul/roxo, luz para o amarelo)
   e contorno seletivo automático. 1 pixel da arte = 2 unidades do mundo.
   Convenção: (0,0) = pés no centro; o motor espelha quando vira para a esquerda.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = {};
    const U = 2;   // unidades do mundo por pixel da arte

    /* ---------- cor ---------- */
    function hx(c) {
        if (typeof c !== 'string' || c[0] !== '#') return [128, 128, 128];
        let h = c.slice(1); if (h.length === 3) h = h.split('').map(x => x + x).join('');
        const n = parseInt(h.slice(0, 6), 16); return isNaN(n) ? [128, 128, 128] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    function toHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
        if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
        return [h, s, l];
    }
    function fromHsl(h, s, l) {
        h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
        const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2; let r, g, b;
        if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x]; else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
        const f = v => ('0' + Math.round((v + m) * 255).toString(16)).slice(-2); return '#' + f(r) + f(g) + f(b);
    }
    function towards(h, target, amt) { let d = ((target - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); }
    const _rc = {};
    function ramp(base) {   // [profunda, sombra, base, luz]
        if (_rc[base]) return _rc[base];
        const [r, g, b] = hx(base); const [h, s, l] = toHsl(r, g, b);
        const grey = s < 0.08;
        const deep = fromHsl(grey ? h : towards(h, 250, 20), Math.min(1, s * 0.9 + (grey ? 0.04 : 0)), l * 0.45);
        const dark = fromHsl(grey ? h : towards(h, 250, 9), Math.min(1, s * 0.88), l * 0.76);
        const lite = fromHsl(grey ? h : towards(h, 55, 9), s * 0.95, l + (1 - l) * 0.32);
        return (_rc[base] = [deep, dark, base, lite]);
    }
    function mixc(a, b, k) { const A = hx(a), B = hx(b); const f = i => ('0' + Math.round(A[i] + (B[i] - A[i]) * k).toString(16)).slice(-2); return '#' + f(0) + f(1) + f(2); }
    PX.ramp = ramp; PX.mix = mixc;

    /* ---------- paleta: letra -> cor ---------- */
    // rampas (profunda, sombra, base, luz): pele K k s S | cabelo G g h H | cor1 A a c C | cor2 Q q p P | metal N n m M | couro V v l L
    const RAMPS = { skin: 'KksS', hair: 'GghH', c1: 'AacC', c2: 'QqpP', metal: 'NnmM', leather: 'VvlL', x: 'XxjJ' };
    const FIXED = { o: '#1c1220', e: '#1a1424', w: '#f3eee2', W: '#ffffff', r: '#a8283a', R: '#e0503a', u: '#8a5a14', y: '#d8a634', Y: '#fbe38a', t: '#4a2a1a', z: '#2c1c28' };
    function pal(o) {
        const p = Object.assign({}, FIXED);
        for (const k in RAMPS) { const col = o[k]; if (!col) continue; const r = ramp(col), L = RAMPS[k]; for (let i = 0; i < 4; i++) p[L[i]] = r[i]; }
        if (o.iris) p.i = o.iris; else p.i = '#3a2a1a';
        if (o.extra) Object.assign(p, o.extra);
        return p;
    }
    PX.pal = pal;

    /* ---------- buffer de pixels ---------- */
    function Buf(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null); }
    Buf.prototype.set = function (x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return; this.p[y * this.w + x] = c; };
    Buf.prototype.get = function (x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; return this.p[y * this.w + x]; };
    // desenha um mapa ASCII (array de strings). '.' e ' ' = transparente. flip: espelha horizontalmente dentro do próprio mapa
    Buf.prototype.map = function (rows, ox, oy, P, flip) {
        for (let y = 0; y < rows.length; y++) { const r = rows[y], n = r.length; for (let x = 0; x < n; x++) { const ch = r[flip ? n - 1 - x : x]; if (ch === '.' || ch === ' ') continue; const c = P[ch]; if (c) this.set(ox + x, oy + y, c); } }
    };
    Buf.prototype.rect = function (x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); };
    Buf.prototype.line = function (x0, y0, x1, y1, c) {   // Bresenham
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
        for (let k = 0; k < 200; k++) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    };
    Buf.prototype.disc = function (cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.set(x, y, c); } };
    // contorno seletivo: pixel vazio encostado num pintado vira uma versão bem escura da cor vizinha
    const _oc = {};
    function outCol(c) { return _oc[c] || (_oc[c] = mixc(c, '#140a16', 0.78)); }
    Buf.prototype.outline = function () {
        const w = this.w, h = this.h, src = this.p.slice();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (src[y * w + x]) continue; let n = null;
            if (y + 1 < h && src[(y + 1) * w + x]) n = src[(y + 1) * w + x]; else if (y > 0 && src[(y - 1) * w + x]) n = src[(y - 1) * w + x];
            else if (x > 0 && src[y * w + x - 1]) n = src[y * w + x - 1]; else if (x + 1 < w && src[y * w + x + 1]) n = src[y * w + x + 1];
            if (n) this.p[y * w + x] = outCol(n);
        }
        return this;
    };
    Buf.prototype.image = function () {   // os pixels prontos, sem passar por canvas nenhum
        const id = new ImageData(this.w, this.h), d = id.data;
        for (let i = 0; i < this.p.length; i++) { const c = this.p[i]; if (!c) continue; const [r, gg, b] = hx(c); d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
        return id;
    };
    /* willReadFrequently: o desenho fica na memória comum. Num canvas da placa de vídeo, ler um pixel de volta (ou copiar para outro que está na memória)
       para o jogo inteiro até a placa terminar tudo o que estava na fila */
    Buf.prototype.canvas = function () {
        const cv = Object.assign(document.createElement('canvas'), { width: this.w, height: this.h });
        cv.getContext('2d', { willReadFrequently: true }).putImageData(this.image(), 0, 0); return root.Atlas ? Atlas.still(cv) : cv;
    };
    PX.Buf = Buf;
    const M = s => s.split('\n').map(r => r.replace(/^\s*\|/, '').replace(/\|\s*$/, '')).filter(r => r.length);   // mapa entre barras: |....|
    PX.M = M;

    /* ---------- cache de quadros ---------- */
    const _cache = new Map(); const CMAX = 1500;
    function cached(key, fn) {
        let v = _cache.get(key); if (v) return v;
        v = fn(); _cache.set(key, v); if (_cache.size > CMAX) _cache.delete(_cache.keys().next().value);
        return v;
    }
    PX.cached = cached;

    root.PX = PX;
})(typeof window !== 'undefined' ? window : globalThis);
