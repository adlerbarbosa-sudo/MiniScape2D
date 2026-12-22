/* MiniScape 2D — desenhos das magias em pixel art (window.SpellArt). Só arte: não sabe de dano, alvo nem rede.
   Nada é imagem pronta: cada quadro sai de uma função "que cor tem este pixel?" e fica guardado num canvas pequeno (1 pixel da arte = 2 unidades do mundo).
   Todo elemento usa a mesma receita com outra paleta e outra forma (fogo é nuvem, gelo é estilhaço, vento é risco...).
   Quadros são feitos na hora em que aparecem pela primeira vez, um por vez, então nenhuma magia trava o jogo ao ser lançada.
   API (x, y no mundo; p = andamento de 0 a 1; t = segundos):
     blast(c, el, x, y, r, p, seed)        explosão                     proj(c, el, x, y, ang, t, size)     projétil com cauda
     wave(c, el, x, y, r, p)               onda no chão                 glyph(c, el, x, y, r, t, a)         círculo mágico no chão
     mark(c, kind, x, y, r, p, seed, soil) marca no chão (crater, cracks, scorch, frost, runes)   spike(c, el, x, y, h, k, seed) espinho/cristal saindo do chão
     tornado(c, x, y, h, t, a, el) · hole(c, el, x, y, r, t) · pillar(c, el, x, y, w, h, t, a) · dome(c, el, x, y, w, h, t, a) · slash(c, el, x, y, r, ang, p)
     bolt(x0, y0, x1, y1, seed) -> forma;  drawBolt(c, el, forma, p)   elOf('#cor') -> elemento mais parecido */
(function (root) {
    'use strict';
    const U = 2, TAU = Math.PI * 2, { sin, cos, abs, min, max, floor, sqrt, atan2, hypot, round, pow } = Math;
    const mkc = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

    /* ============================ PALETAS: 0 = núcleo claro ... 4 = borda, 5 e 6 = fumaça/resto ============================ */
    const PAL = {
        fire:   ['#fffbe0', '#ffe27a', '#ffab2e', '#f0601c', '#b22a14', '#54202a', '#2e1a24'],
        ice:    ['#ffffff', '#dff8ff', '#a2e6ff', '#5fb6f0', '#3a78c8', '#2f4f94', '#24346a'],
        water:  ['#f4ffff', '#b8f0ff', '#62c8f4', '#2f8fdc', '#2262b4', '#1f4486', '#1a2f5c'],
        wind:   ['#ffffff', '#e8fff6', '#bdf2e0', '#86d6c4', '#5aa8a4', '#4a7f86', '#3a5a66'],
        earth:  ['#ffeec0', '#e4c48a', '#c09a5c', '#94703e', '#6a4c2c', '#4a3424', '#30231c'],
        storm:  ['#ffffff', '#fffbc0', '#ffe95e', '#c9b0ff', '#7c6ae8', '#48409c', '#2a2660'],
        arcane: ['#ffffff', '#f6dcff', '#dc9cff', '#a95cf0', '#7034c0', '#44218a', '#28164e'],
        nature: ['#fbffd8', '#d6f78c', '#8fe05a', '#4cb84a', '#2c8048', '#21563c', '#183a2e'],
        light:  ['#ffffff', '#fffbe0', '#ffeea0', '#ffd45a', '#e0a02e', '#a86a28', '#6a4024'],
        shadow: ['#f0c8ff', '#b478e0', '#7c44b0', '#50287e', '#341a56', '#22123a', '#140a22'],
        blood:  ['#ffe4d8', '#ff9a80', '#f0503c', '#c4242e', '#861828', '#561424', '#30101c'],
        metal:  ['#ffffff', '#eef4fa', '#c8d6e2', '#96a8ba', '#667888', '#46525e', '#2e363e']
    };
    const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const PRGB = {}; const palRgb = (el) => PRGB[el] || (PRGB[el] = (PAL[el] || PAL.arcane).map(rgb));
    const palette = (id, cols) => { if (cols && cols.length === 7) { PAL[id] = cols; delete PRGB[id]; } return PAL[id]; };
    const elc = Object.create(null);
    function elOf(col) {   // cor de uma magia antiga -> elemento
        if (PAL[col]) return col; if (elc[col]) return elc[col]; if (!/^#[0-9a-fA-F]{6}$/.test(col || '')) return 'arcane';
        const [r, g, b] = rgb(col), mx = max(r, g, b), mn = min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; const s = mx ? d / mx : 0;
        let e = s < 0.16 ? 'metal' : h < 8 || h > 335 ? 'blood' : h < 34 ? (mx < 215 ? 'earth' : 'fire') : h < 48 ? (s < 0.55 || mx < 200 ? 'earth' : 'light') : h < 66 ? 'light' : h < 145 ? 'nature' : h < 178 ? 'wind' : h < 205 ? (s > 0.75 ? 'water' : 'ice') : h < 232 ? (s > 0.6 ? 'water' : 'ice') : 'arcane';
        return (elc[col] = e);
    }

    /* ============================ RUÍDO E CACHE ============================ */
    const h2 = (x, y, s) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y, s) => { const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); const a = h2(i, j, s), b = h2(i + 1, j, s), c = h2(i, j + 1, s), d = h2(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    const fbm = (x, y, s) => vn(x, y, s) * 0.62 + vn(x * 2.1, y * 2.1, s + 7) * 0.38;
    const C = new Map(); let cpx = 0; const lim = () => (root.Quality && root.Quality.level === 0 ? 2.2e6 : 5e6);   // pixels guardados (4 bytes cada)
    /* fn(x, y) devolve: -1 vazio · 0..6 tom da paleta · +10 meia-transparência · +20 bem leve */
    function frame(key, w, h, el, fn) {
        let v = C.get(key); if (v) { C.delete(key); C.set(key, v); return v; }
        w = max(1, w | 0); h = max(1, h | 0); const cv = mkc(w, h), g = cv.getContext('2d'), id = g.createImageData(w, h), d = id.data, P = typeof el === 'string' ? palRgb(el) : el;
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { let k = fn(x, y); if (!(k >= 0)) continue; let a = 255; if (k >= 20) { a = 70; k -= 20; } else if (k >= 10) { a = 145; k -= 10; } const q = P[k > 6 ? 6 : k | 0]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = a; }
        g.putImageData(id, 0, 0); C.set(key, cv); cpx += w * h;
        const L = lim(); while (cpx > L && C.size > 1) { const k0 = C.keys().next().value, c0 = C.get(k0); cpx -= c0.width * c0.height; C.delete(k0); }
        return cv;
    }
    function put(c, cv, x, y, k, a) {   // centro em x, y; k = escala extra; a = opacidade
        const s = U * (k || 1), w = cv.width * s, h = cv.height * s, sm = c.imageSmoothingEnabled, ga = c.globalAlpha; c.imageSmoothingEnabled = false; if (a !== undefined) c.globalAlpha = ga * max(0, min(1, a));
        c.drawImage(cv, round((x - w / 2) / U) * U, round((y - h / 2) / U) * U, w, h); c.imageSmoothingEnabled = sm; c.globalAlpha = ga;
    }
    const q8 = (r, s) => max(s, round(r / s) * s);

    /* ============================ EXPLOSÃO ============================ */
    const SHARD = { ice: 1, metal: 1, light: 2, storm: 2 };
    const BN = 14;
    function blastFrame(el, R, f, sd) {   // R em pixels da arte
        const S = R * 2 + 10, m = S / 2, p = (f + 0.6) / BN, grow = R * (1 - pow(1 - min(1, p * 1.25), 3)), sh = SHARD[el] || 0, spk = sh === 2 ? 5 : 8, ns = 5.2 / R;
        return frame('b' + el + R + '|' + f + '|' + sd, S, S, el, (x, y) => {
            const dx = x + 0.5 - m, dy = (y + 0.5 - m) * 1.08 + p * p * R * 0.35, d = hypot(dx, dy); if (d > R + 4) return -1;
            const n = fbm(x * ns + sd * 9, y * ns - p * 3 + sd, sd + 3); let lm = grow * (0.74 + n * 0.42);
            if (sh) { const a = atan2(dy, dx), w = abs(((a / TAU * spk + sd * 0.37 + h2(floor(a / TAU * spk + sd * 0.37 + 50), sd, 5) * 0.3) % 1 + 1) % 1 - 0.5) * 2; lm = grow * (0.34 + 0.74 * pow(w, sh === 2 ? 3.2 : 1.7)); }
            if (d > lm) return -1; const u = d / max(1, lm);
            if (p > 0.34) { const hole = (p - 0.34) * 1.75; if (n < hole * (1.05 - u * 0.45)) return -1; if (sh && u < hole * 0.95) return -1; }
            const heat = u * 2.9 + p * 4.3 + (n - 0.5) * 2.4 - 0.6; const k = max(0, min(6, floor(heat)));
            return k >= 5 && !sh ? (((x + y) & 1) && p > 0.72 ? -1 : k) : k;
        });
    }
    function blast(c, el, x, y, r, p, seed) {
        if (!(p >= 0 && p < 1)) return; const R = q8(r / U, 6), f = min(BN - 1, floor(p * BN)); put(c, blastFrame(el, min(R, 66), f, (seed | 0) % 3), x, y, R > 66 ? R / 66 : 1);
    }

    /* ============================ PROJÉTIL (16 direções, 6 quadros) ============================ */
    const DN = 16, PF = 6;
    function projPix(el, S, a, f) {   // devolve a função do pixel, no eixo do voo: u para a frente, v para o lado
        const m = S / 2, ca = cos(a), sa = sin(a), R = S * 0.17, ph = f / PF;
        return (x, y) => {
            const X = x + 0.5 - m, Y = y + 0.5 - m, u = (X * ca + Y * sa) - S * 0.2, v = -X * sa + Y * ca, d = hypot(u, v), L = S * 0.62, back = -u / L;
            if (el === 'ice' || el === 'metal') {   // lasca comprida com farpas de gelo ficando para trás
                const w = u > 0 ? R * 0.72 * (1 - u / (R * 1.7)) : R * 0.72 * (1 + u / (R * 2.3)); if (abs(v) <= w && w > 0) return v < -w * 0.35 ? 0 : v < w * 0.15 ? 1 : v < w * 0.6 ? 2 : 3;
                if (back > 0.15 && back < 1) { const n = h2(floor((u + ph * L * 0.5) / 2), floor(v / 2), 3); if (abs(v) < R * (1.1 - back) && n > 0.7 + back * 0.2) return n > 0.93 ? 1 : 13; } return -1;
            }
            if (el === 'earth') {
                const an = atan2(v, u) + ph * TAU, rr = R * (1 + 0.09 * sin(an * 3 + 1) + 0.07 * sin(an * 7)); if (d < rr) { if (S > 40 && h2(floor(d * cos(an) / 3 + 40), floor(d * sin(an) / 3 + 40), 4) > 0.83) return 4; const l = (X * -0.6 + Y * -0.8) / R; return l > 0.45 ? 1 : l > 0 ? 2 : l > -0.5 ? 3 : 4; }
                if (back > 0 && back < 1 && abs(v) < R * (1 - back * 0.4)) { const n = h2(floor((u + ph * L) / 2), floor(v / 2), 9); if (n > 0.74 + back * 0.18) return n > 0.92 ? 3 : 14; } return -1;
            }
            if (el === 'wind') {   // três lâminas curvas
                for (let i = 0; i < 3; i++) { const uu = u + i * R * 1.25 + sin(ph * TAU + i) * 0.8, cu = hypot(uu + R * 1.1, v), an = abs(atan2(v, uu + R * 1.1)); if (abs(cu - R * 1.55) < 1.5 - an * 0.8 - i * 0.15 && an < 1.15) return i === 0 ? (an < 0.5 ? 0 : 1) : i === 1 ? 2 : 13; } return -1;
            }
            // nuvem/chama/orbe: cabeça redonda e cauda que ondula e se rasga
            const wob = sin(u * (9 / S) * 2 + ph * TAU) * R * 0.3 * max(0, back), n = vn((u + ph * L) * 6 / S, v * 7 / S, 4), wide = back <= 0 ? 0 : R * (1.02 - pow(back, 0.8)) * (0.75 + n * 0.6);
            if (d < R) { const k = d / R + (n - 0.5) * 0.35; if (el === 'storm') { const z = abs(v - sin(u * 1.3 + ph * TAU * 2) * R * 0.5); return z < 0.9 ? 0 : k < 0.45 ? 1 : k < 0.75 ? 3 : 4; } if (el === 'water') return v < -R * 0.2 && u > -R * 0.3 && k < 0.8 && k > 0.45 ? 0 : k < 0.55 ? 2 : k < 0.85 ? 3 : 4; return k < 0.42 ? 0 : k < 0.68 ? 1 : k < 0.9 ? 2 : 3; }
            if (back > 0 && back < 1 && abs(v - wob) < wide) { const e = abs(v - wob) / wide, k = 1 + back * 3.2 + e * 1.4 + (n - 0.5) * 1.6; if (back > 0.55 && n < (back - 0.55) * 1.5) return -1; return k < 5 ? max(1, floor(k)) : (el === 'fire' ? 5 : 14); }
            if (el === 'storm' && d < R * 1.9 && h2(floor(X / 2), floor(Y / 2), f + 20) > 0.93) return 1;
            return -1;
        };
    }
    function proj(c, el, x, y, ang, t, size) {
        const S = max(16, round((size || 1) * 26 / 2) * 2), di = ((round(ang / TAU * DN) % DN) + DN) % DN, f = floor(t * 14) % PF; put(c, frame('p' + el + S + '|' + di + '|' + f, S, S, el, projPix(el, S, di / DN * TAU, f)), x, y);
    }

    /* ============================ ONDA E CÍRCULO MÁGICO (rentes ao chão: altura = metade) ============================ */
    const WN = 9;
    function wave(c, el, x, y, r, p) {
        if (!(p >= 0 && p < 1)) return; const R0 = q8(r / U, 8), R = min(R0, 96), f = floor(p * WN), S = R * 2 + 6, H = R + 8, pp = (f + 1) / WN, rr = R * (1 - pow(1 - pp, 2.2)), th = max(1.2, R * 0.2 * (1 - pp) + 1);
        put(c, frame('w' + el + R + '|' + f, S, H, el, (px, py) => {
            const dx = px + 0.5 - S / 2, dy = (py + 0.5 - H / 2) * 2, d = hypot(dx, dy), e = rr - d; if (e < 0 || e > th * 2.6) return -1; const n = vn(atan2(dy, dx) * 5 + 20, d * 0.12, 6); if (n < pp * 0.72 - 0.1) return -1;
            return e < th * 0.45 ? 0 : e < th ? 2 : e < th * 1.7 ? (pp > 0.6 ? 13 : 3) : ((px + py) & 1 ? -1 : 14);
        }), x, y, R0 / R);
    }
    const GN = 10;
    function glyph(c, el, x, y, r, t, a) {
        const R0 = q8(r / U, 8), R = min(R0, 88), f = floor((t * 6) % GN), S = R * 2 + 4, H = R + 6, rot = f / GN * TAU / 6;
        put(c, frame('g' + el + R + '|' + f, S, H, el, (px, py) => {
            const dx = px + 0.5 - S / 2, dy = (py + 0.5 - H / 2) * 2, d = hypot(dx, dy), u = d / R; if (u > 1) return -1; const an = atan2(dy, dx), w = 1.5 / R;
            if (abs(u - 0.97) < w || abs(u - 0.8) < w * 0.8) return 1;
            if (u > 0.83 && u < 0.94) { const s = ((an - rot) / TAU * 24 + 48) % 1, k = floor((an - rot) / TAU * 24 + 48) % 4; if (s > 0.25 && s < 0.75 && h2(floor(s * 8), floor(u * 60), k) > 0.45) return 2; }
            for (let i = 0; i < 2; i++) { const b = TAU / 3, q = ((an + rot + i * Math.PI / 3) % b + b) % b - b / 2; if (abs(d * cos(q) - R * 0.395) < 1.05 && u < 0.8) return 3; }
            if (abs(u - 0.3) < w) return 2; return u < 0.8 && ((px + py) & 1) === 0 && u > 0.74 ? 23 : -1;
        }), x, y, R0 / R, a);
    }

    /* ============================ MARCAS NO CHÃO ============================ */
    const SOIL = { terra: ['#b48a58', '#8e683e', '#6c4c2e', '#4e3522', '#36241a', '#241812', '#160f0c'], neve: ['#ffffff', '#cfe0ee', '#9db6cc', '#6f88a4', '#4c5f7c', '#34435c', '#222c40'], areia: ['#f0d8a0', '#d2b074', '#ac8850', '#83643a', '#5e462a', '#42301e', '#2a1e14'], pedra: ['#b8bcc4', '#8c9098', '#686c76', '#4c5058', '#363940', '#26282e', '#18191e'], cinza: ['#8c7c78', '#6a5a58', '#4e4042', '#382c30', '#281e22', '#1a1418', '#100c0f'] };
    const SRGB = {}; const soilRgb = (s) => SRGB[s] || (SRGB[s] = (SOIL[s] || SOIL.terra).map(rgb));
    const DV = 7;   // passos do "esmaecer": o desenho se desfaz pixel a pixel
    function cracksMask(R, sd) {   // rachaduras que saem do centro (guardadas por raio e semente)
        const k = R + '|' + sd; if (cracksMask[k]) return cracksMask[k]; const S = R * 2 + 4, H = R + 6, M = new Uint8Array(S * H), n = 9 + (sd % 3);
        for (let i = 0; i < n; i++) { let a = i / n * TAU + h2(i, sd, 1) * 0.6, d = R * 0.12, x = S / 2 + cos(a) * d, y = S / 2 + sin(a) * d; const len = R * (0.65 + h2(i, sd, 2) * 0.35); let br = 0;
            const walk = (x, y, a, d, len, wd, dep) => { while (d < len) { const X = floor(x), Y = floor((y - S / 2) / 2 + H / 2); for (let q = 0; q < (d < len * 0.45 ? wd : 1); q++) if (X + q >= 0 && X + q < S && Y >= 0 && Y < H) { M[Y * S + X + q] = 2; if (Y + 1 < H && !M[(Y + 1) * S + X + q]) M[(Y + 1) * S + X + q] = 1; } a += (h2(floor(d * 3), i + dep * 31, sd) - 0.5) * 0.85; x += cos(a); y += sin(a); d++; if (dep < 2 && h2(floor(d), i, sd + 40 + dep) > 0.93 && br++ < 4) walk(x, y, a + (h2(floor(d), i, 8) > 0.5 ? 0.8 : -0.8), d, d + (len - d) * 0.6, 1, dep + 1); } };
            walk(x, y, a, d, len, 2, 0); }
        return (cracksMask[k] = { M, S, H });
    }
    function mark(c, kind, x, y, r, p, seed, soil) {   // p: 0..1 = inteira; acima disso (até 2) = sumindo
        const R0 = q8(r / U, 8), R = min(R0, 88), sd = (seed | 0) % 4, dv = p <= 1 ? 0 : min(DV, ceilv((p - 1) * DV)); if (dv >= DV) return; const S = R * 2 + 4, H = R + 6, gone = dv / DV, P = kind === 'frost' ? 'ice' : kind === 'runes' ? 'arcane' : soilRgb(soil);
        put(c, frame('m' + kind + R + '|' + sd + '|' + dv + '|' + (soil || ''), S, H, P, (px, py) => {
            if (dv && h2(px, py, 77) < gone) return -1; const dx = px + 0.5 - S / 2, dy = (py + 0.5 - H / 2) * 2, d = hypot(dx, dy) / R; if (d > 1) return -1; const n = fbm(px * 7 / R + sd * 5, py * 11 / R, sd + 11);
            if (kind === 'crater') {
                const e = 0.62 + n * 0.14, cr = d > 0.3 ? cracksMask(R, sd).M[py * S + px] : 0;
                if (d < e) { const v = d / e, l = dy / (R * e); if (v > 0.86) return l < 0 ? 5 : 1; if (v > 0.68) return l < -0.1 ? 4 : 2; return n > 0.62 ? 3 : v < 0.4 ? 5 : 4; }
                if (d < e + 0.13) return dy < 0 ? (n > 0.5 ? 1 : 2) : (n > 0.55 ? 0 : 1); if (cr) return cr === 2 ? 5 : 1; return d < 0.95 && h2(px >> 1, py, 5) > 0.93 ? (h2(px, py, 2) > 0.5 ? 1 : 3) : (n > 0.58 && d < 0.88 ? 22 : -1);
            }
            if (kind === 'cracks') { const cr = cracksMask(R, sd).M[py * S + px]; return cr ? (cr === 2 ? 5 : 1) : n > 0.66 && d < 0.8 ? 23 : -1; }
            if (kind === 'scorch') { const e = 0.6 + n * 0.45; return d < e * 0.55 ? (n > 0.5 ? 6 : 5) : d < e * 0.8 ? 15 : d < e ? ((px + py) & 1 ? 16 : -1) : -1; }
            if (kind === 'frost') { const an = atan2(dy, dx), w = abs(((an / TAU * 6 + 12) % 1) - 0.5) * 2, e = 0.55 + n * 0.3 + pow(w, 3) * 0.2; if (d > e) return -1; const v = h2(floor(px / 3 + py / 2), floor(py / 2), 6); return d > e - 0.07 ? 1 : w > 0.93 && d > 0.15 ? 0 : v > 0.9 ? 1 : n > 0.5 ? 12 : 13; }
            const an = atan2(dy, dx); return abs(d - 0.9) < 0.03 || abs(d - 0.5) < 0.03 ? 13 : h2(floor(an * 7), floor(d * 12), sd) > 0.8 && d > 0.5 && d < 0.9 ? 14 : -1;
        }), x, y, R0 / R);
    }
    const ceilv = Math.ceil;
    function embers(c, el, x, y, r, a, t, seed) {   // brasas acesas por dentro das rachaduras (a = força 0..1)
        const R0 = q8(r / U, 8), R = min(R0, 88), sd = (seed | 0) % 4, lv = min(5, floor(a * 6)), tw = floor(t * 5) % 2; if (lv < 1) return; const K = cracksMask(R, sd);
        put(c, frame('e' + el + R + '|' + sd + '|' + lv + tw, K.S, K.H, el, (px, py) => { const q = K.M[py * K.S + px]; if (q !== 2) return -1; const d = hypot(px + 0.5 - K.S / 2, (py + 0.5 - K.H / 2) * 2) / R, n = vn(px * 0.3, py * 0.5, sd + tw * 3), h = lv / 5 * 1.15 - d * 0.75 + (n - 0.5) * 0.5; return h > 0.62 ? 1 : h > 0.4 ? 2 : h > 0.2 ? 3 : h > 0.08 ? 4 : -1; }), x, y, R0 / R);
    }

    /* ============================ ESPINHOS DE PEDRA E CRISTAIS ============================ */
    function spikeFrame(el, H, v) {
        const W = max(8, round(H * 0.62)), top = [[0.5, 0, 0.3], [0.24, 0.42, 0.2], [0.78, 0.34, 0.2]];
        return frame('s' + el + H + '|' + v, W + 2, H + 2, el, (x, y) => {
            let best = -1; const X = (x + 0.5 - 1) / W, Y = (y + 0.5 - 1) / H; if (Y > 0.94 + 0.06 * h2(x, 0, v)) return -1;
            for (let i = 2; i >= 0; i--) { const q = top[i], lean = (q[0] - 0.5) * 0.5 + (h2(i, v, 2) - 0.5) * 0.14, tx = q[0] + lean * 0.6, tp = q[1] + h2(i, v, 4) * 0.12; if (Y < tp) continue; const k = (Y - tp) / (1 - tp), cx = tx + (q[0] - tx) * k, hw = q[2] * (el === 'earth' ? pow(k, 0.8) : min(1, k * 2.3) * (0.62 + 0.38 * k)) * 0.95; const u = (X - cx) / max(0.001, hw); if (abs(u) > 1) continue;
                const n = h2(x >> 1, y >> 1, v + i); best = abs(u) > 1 - 1.6 / (hw * W) ? (u < 0 ? 4 : 5) : u < -0.25 ? (el === 'earth' ? 1 + (n > 0.7) : (n > 0.86 ? 0 : 1)) : u < 0.18 ? (el === 'earth' ? 2 + (n > 0.6) : 2) : (el === 'earth' ? 3 + (n > 0.65) : 3); if (k < 0.12 && el !== 'earth') best = 0; }
            return best;
        });
    }
    function spike(c, el, x, y, h, k, seed) {   // pés em x, y; k = quanto já saiu do chão
        k = max(0, min(1, k)); if (k <= 0.02) return; const H = q8(h / U, 4), cv = spikeFrame(el, H, (seed | 0) % 5), hh = max(1, round(cv.height * k)), sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
        c.drawImage(cv, 0, 0, cv.width, hh, round((x - cv.width) / U) * U, round((y - hh * U) / U) * U, cv.width * U, hh * U); c.imageSmoothingEnabled = sm;
    }

    /* ============================ TORNADO, BURACO, PILAR, REDOMA ============================ */
    const TN = 12;
    function tornado(c, x, y, h, t, a, el) {
        el = el || 'wind'; const H = min(110, q8(h / U, 10)), W = round(H * 0.86), f = floor(t * 16) % TN, ph = f / TN;
        const cv = frame('t' + el + H + '|' + f, W, H, el, (px, py) => {
            const v = 1 - (py + 0.5) / H, w = W * (0.055 + 0.36 * pow(v, 1.35)) * (0.93 + 0.1 * sin(v * 17 + ph * TAU)), cx = W / 2 + sin(v * 5 + ph * TAU) * W * 0.05 * (0.4 + v), u = (px + 0.5 - cx) / w; if (abs(u) > 1) return abs(u) < 1.35 && h2(px >> 1, py, f) > 0.955 ? 13 : -1;
            const th = Math.asin(u), st = sin(th * 1.6 + v * 23 - ph * TAU * 2), s2 = sin(-th * 2.4 + v * 37 - ph * TAU * 3), e = abs(u);
            if (v > 0.93 && ((px + py) & 1)) return -1; if (st > 0.55) return e > 0.8 ? 1 : 0; if (st > 0.1) return s2 > 0.3 ? 1 : 2; if (e > 0.86) return 4; if (st < -0.72) return s2 > 0 ? 15 : 14; return s2 > 0.55 ? 12 : 13;
        });
        put(c, cv, x, y - H * U / 2, 1, a);
    }
    function hole(c, el, x, y, r, t) {
        const R0 = q8(r / U, 6), R = min(60, R0), f = floor(t * 14) % 12, S = R * 2 + 2, rot = f / 12 * Math.PI;
        put(c, frame('h' + el + R + '|' + f, S, S, el, (px, py) => {
            const dx = px + 0.5 - S / 2, dy = py + 0.5 - S / 2, d = hypot(dx, dy) / R, core = 0.4; if (d < core * 0.86) return 6; if (d < core) return 0; if (d < core * 1.14) return 1;
            const D = hypot(dx, dy * 1.9) / R; if (D > 1) return -1; const an = atan2(dy * 1.9, dx), arm = sin(2 * an + D * 9 + rot * 2), n = vn(an * 4 + 20 + f * 0.4, D * 9, 5); if (arm < -0.15 + D * 0.75 - n * 0.3) return -1; return D < 0.55 ? 1 : D < 0.7 ? 2 : D < 0.84 ? 3 : (n > 0.5 ? 4 : 14);
        }), x, y, R0 / R);
    }
    function pillar(c, el, x, y, w, h, t, a) {
        const W = q8(w / U, 4), H = min(120, q8(h / U, 10)), f = floor(t * 14) % 8;
        put(c, frame('c' + el + W + 'x' + H + '|' + f, W, H, el, (px, py) => { const u = abs(px + 0.5 - W / 2) / (W / 2), v = 1 - py / H, n = vn(px * 0.55, (py + f * H / 8) * 0.09, 4), top = 1 - v; if (top < 0.35 && h2(px, py >> 1, 3) > top / 0.35) return -1; const e = u + (n - 0.5) * 0.5; return e < 0.22 ? 10 : e < 0.45 ? 11 : e < 0.7 ? 22 : e < 0.92 && ((px + py) & 1) ? 23 : -1; }), x, y - H * U / 2, 1, a);
    }
    function dome(c, el, x, y, w, h, t, a) {
        const W = q8(w / U, 2), H = q8(h / U, 2), f = floor(t * 9) % 12;
        put(c, frame('d' + el + W + 'x' + H + '|' + f, W, H, el, (px, py) => {
            const u = (px + 0.5) / W * 2 - 1, v = (py + 0.5) / H * 2 - 1, d = hypot(u, v); if (d > 1) return -1; const edge = 1 - 2.4 / W, z = sqrt(max(0, 1 - d * d)), sx = u / (0.55 + z * 0.6), sy = v / (0.55 + z * 0.6);
            const hy = sy * 4.2, hxx = sx * 3.4 + (floor(hy) & 1) * 0.5, g = min(abs(hxx - round(hxx)), abs(hy - round(hy)) * 0.8), sweep = abs(((u + v) * 0.5 + 1 - f / 6 + 2) % 2 - 1);
            if (d > edge) return u + v < 0 ? 0 : 2; if (d > edge - 0.1) return u + v < 0 ? 11 : 13; if (hypot(u + 0.42, v + 0.5) < 0.13) return 0; if (g < 0.06) return sweep < 0.16 ? 10 : 22; return sweep < 0.1 ? 21 : ((px + py) & 1) ? 23 : -1;
        }), x, y, 1, a);
    }

    palette('cloud', ['#ffffff', '#fff6b0', '#ffe04a', '#8a94ac', '#656f8a', '#474f6a', '#2c3148']);
    const PUFF = [[-0.72, 0.34, 0.24], [-0.42, 0.02, 0.36], [-0.08, -0.22, 0.46], [0.3, -0.08, 0.4], [0.62, 0.22, 0.32], [0.82, 0.42, 0.18], [0.05, 0.34, 0.5], [-0.4, 0.4, 0.4], [0.45, 0.42, 0.4]];
    function cloud(c, x, y, w, t, a) {   // nuvem carregada feita de bolas, clara em cima, escura embaixo, com clarões por dentro
        const W = min(130, q8(w / U, 8)), H = round(W * 0.46), f = floor(t * 6) % 8, ph = f / 8 * TAU, lit = h2(f, 3, 9) > 0.62, lx = h2(f, 5, 2) * 1.4 - 0.7;
        put(c, frame('n' + W + '|' + f, W, H, 'cloud', (px, py) => {
            const u = (px + 0.5) / W * 2 - 1, v = ((py + 0.5) / H * 2 - 1), k = H / W; let top = 9, in_ = 0;
            for (let i = 0; i < PUFF.length; i++) { const q = PUFF[i], r = q[2] * (1 + 0.06 * sin(ph + i * 1.9)), dx = u - q[0], dy = (v - q[1]) * k, d = hypot(dx, dy); if (d < r) { in_ = 1; top = min(top, (dy + dx * -0.35) / r + d / r * 0.25); } }
            if (!in_ || v > 0.72 + 0.12 * sin(u * 13)) return -1; const n = vn(px * 0.16, py * 0.2, 4); if (lit && abs(u - lx) < 0.34 * (0.5 + n) && v > -0.2) return n > 0.62 ? 1 : n > 0.4 ? 2 : 3;
            const z = top + (v + 1) * 0.42 + (n - 0.5) * 0.35; return z < -0.1 ? 3 : z < 0.36 ? 4 : z < 0.8 ? 5 : 6;
        }), x, y, 1, a);
    }

    /* ============================ CORTE ============================ */
    const SN = 6;
    function slash(c, el, x, y, r, ang, p) {
        if (!(p >= 0 && p < 1)) return; const R0 = q8(r / U, 4), R = min(48, R0), di = ((round(ang / TAU * DN) % DN) + DN) % DN, a = di / DN * TAU, f = floor(p * SN), pp = (f + 1) / SN, S = R * 2 + 4;
        put(c, frame('k' + el + R + '|' + di + '|' + f, S, S, el, (px, py) => {
            const dx = px + 0.5 - S / 2, dy = py + 0.5 - S / 2, d = hypot(dx, dy); let q = atan2(dy, dx) - a; q = atan2(sin(q), cos(q)); const lead = -0.7 + min(1, pp * 1.7) * 2.1, tail = -1.35 + max(0, pp - 0.35) * 2.9; if (q > lead || q < tail || q > 1.3 || q < -1.3) return -1;
            const k = (q - tail) / max(0.01, lead - tail), th = R * 0.34 * min(1, k * 1.5 + 0.12) * sqrt(max(0, 1 - pow(q / 1.35, 2))) * (1.15 - pp * 0.6), e = R - d; if (e < 0 || e > th) return -1; const n = h2(px >> 1, py >> 1, f); if (pp > 0.6 && n < (pp - 0.6) * 1.5) return -1; return e < th * 0.3 ? 0 : e < th * 0.55 ? 1 : e < th * 0.8 ? 2 : 13;
        }), x, y, R0 / R);
    }

    /* ============================ RAIO ============================ */
    function bolt(x0, y0, x1, y1, seed, branches) {   // traços em degraus de pixel: [x, y, tamanho] do tronco e dos galhos
        let s = (seed | 0) + 1; const rn = () => h2(s++, 17, 91), main = [], side = [];
        const run = (ax, ay, bx, by, out, jit, dep) => {
            const L = hypot(bx - ax, by - ay), n = max(3, round(L / 16)), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1); let px = ax, py = ay;
            for (let i = 1; i <= n; i++) { const k = i / n, j = i === n ? 0 : (rn() - 0.5) * jit, qx = ax + (bx - ax) * k + nx * j, qy = ay + (by - ay) * k + ny * j, m = max(1, ceilv(max(abs(qx - px), abs(qy - py)) / U)); for (let z = 0; z < m; z++) out.push(round((px + (qx - px) * z / m) / U) * U, round((py + (qy - py) * z / m) / U) * U); if (dep < 1 && i < n && rn() > 0.55 && branches !== 0) { const a = atan2(by - ay, bx - ax) + (rn() > 0.5 ? 1 : -1) * (0.5 + rn() * 0.5), l = L * (0.12 + rn() * 0.2); run(qx, qy, qx + cos(a) * l, qy + sin(a) * l, side, jit * 0.6, dep + 1); } px = qx; py = qy; }
        };
        run(x0, y0, x1, y1, main, 26, 0); return { main, side };
    }
    function drawBolt(c, el, b, p, thick) {
        if (!(p >= 0 && p < 1)) return; const P = PAL[el] || PAL.storm, ga = c.globalAlpha, on = p < 0.18 || (p > 0.28 && p < 0.55) || (p > 0.62 && ((p * 40) | 0) & 1), w = thick || 1; if (!on) return; const M = b.main, B = b.side, a = p < 0.55 ? 1 : 1 - (p - 0.55) * 1.6;
        const g = (w + 3) * U, md = (w + 1) * U, o = g / 2 - U / 2, om = md / 2 - U / 2; c.globalAlpha = ga * a * 0.3; c.fillStyle = P[4]; for (let i = 0; i < M.length; i += 4) c.fillRect(M[i] - o, M[i + 1] - o, g, g);
        c.globalAlpha = ga * a; c.fillStyle = P[3]; for (let i = 0; i < M.length; i += 2) c.fillRect(M[i] - om, M[i + 1], md, U); for (let i = 0; i < B.length; i += 2) c.fillRect(B[i], B[i + 1], U, U);
        c.fillStyle = P[1]; for (let i = 0; i < M.length; i += 2) c.fillRect(M[i], M[i + 1], w * U, U); c.fillStyle = P[0]; for (let i = 0; i < M.length; i += 6) c.fillRect(M[i], M[i + 1], w * U, U); c.globalAlpha = ga;
    }

    /* ============================ CLARÃO ============================ */
    const GL = {};
    function glow(c, el, x, y, r, a) {   // luz macia em degraus; só em gráficos Médio/Alto
        if (root.Quality && root.Quality.level === 0) return; let g = GL[el]; if (!g) { const S = 48; g = GL[el] = mkc(S, S); const k = g.getContext('2d'), P = palRgb(el), id = k.createImageData(S, S); for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) { const d = hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2); if (d >= 1) continue; const v = floor(pow(1 - d, 1.8) * 9) / 9, q = P[d < 0.25 ? 1 : d < 0.55 ? 2 : 3]; id.data[i] = q[0]; id.data[i + 1] = q[1]; id.data[i + 2] = q[2]; id.data[i + 3] = v * 235; } k.putImageData(id, 0, 0); }
        const o = c.globalCompositeOperation, ga = c.globalAlpha; c.globalCompositeOperation = 'lighter'; c.globalAlpha = ga * max(0, min(1, a)); c.drawImage(g, x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = o; c.globalAlpha = ga;
    }
    root.SpellArt = { U, PAL, SOIL, palette, elOf, blast, proj, wave, glyph, mark, embers, spike, tornado, hole, pillar, dome, cloud, slash, bolt, drawBolt, glow, h2, cacheInfo: () => ({ n: C.size, px: cpx }) };
})(typeof window !== 'undefined' ? window : globalThis);
