/* ============================================================
   MiniScape 2D - ARTE DO MUNDO
   Construções, decoração, terreno, árvores, pedras, efeitos, ambiente.
   ============================================================ */
(function (root) {
    'use strict';
    const A = root.Art; if (!A) { console.error('art.js precisa carregar antes de artworld.js'); return; }
    const { hash, shade, alpha, ell, poly, rrect, limb, lg, rg, glow, tri, paint, OUT, PI, TAU } = A;
    const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
    const CAT = () => root.CATALOG || { BUILDINGS: {}, DECOR: {} };

    /* ---------- pedaços reutilizáveis ---------- */
    function bricks(g, x, y, w, h, base, bw, bh) {
        bw = bw || 13; bh = bh || 7; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
        g.fillStyle = lg(g, x, y, x + w, y + h, [[0, shade(base, 0.14)], [1, shade(base, -0.24)]]); g.fillRect(x, y, w, h);
        const rows = Math.ceil(h / bh);
        for (let r = 0; r < rows; r++) { const off = (r % 2) * bw / 2; for (let c = -1; c < Math.ceil(w / bw) + 1; c++) { const v = hash(r * 31 + c * 7 + x * 0.3) * 0.2 - 0.1; g.fillStyle = v > 0 ? 'rgba(255,255,255,' + v + ')' : 'rgba(0,0,0,' + (-v) + ')'; g.fillRect(x + c * bw + off + 0.6, y + r * bh + 0.6, bw - 1.2, bh - 1.2); } }
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 0.8; g.beginPath();
        for (let r = 0; r <= rows; r++) { g.moveTo(x, y + r * bh); g.lineTo(x + w, y + r * bh); const off = (r % 2) * bw / 2; for (let c = -1; c < Math.ceil(w / bw) + 1; c++) { g.moveTo(x + c * bw + off, y + r * bh); g.lineTo(x + c * bw + off, y + (r + 1) * bh); } }
        g.stroke(); g.restore();
    }
    function plaster(g, x, y, w, h, col) {
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = lg(g, x, y, x + w, y + h, [[0, shade(col, 0.1)], [1, shade(col, -0.18)]]); g.fillRect(x, y, w, h);
        for (let i = 0; i < w * h / 90; i++) { g.fillStyle = 'rgba(0,0,0,' + (hash(i * 3.7 + x) * 0.06) + ')'; g.fillRect(x + hash(i + 1.3) * w, y + hash(i + 5.1) * h, 2, 1.4); } g.restore();
    }
    function beam(g, x, y, w, h) { g.fillStyle = lg(g, x, y, x + w, y + h, [[0, '#6a4326'], [1, '#3e2716']]); g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.7; g.strokeRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y, w > h ? w : 1, w > h ? 1 : h); }
    function tilesRoof(g, path, bb, base, rowH, tw) {   // path: função que traça o polígono; bb: [x,y,w,h]
        g.save(); g.beginPath(); path(g); g.clip();
        g.fillStyle = lg(g, bb[0], bb[1], bb[0], bb[1] + bb[3], [[0, shade(base, 0.18)], [1, shade(base, -0.28)]]); g.fillRect(bb[0], bb[1], bb[2], bb[3]);
        const rows = Math.ceil(bb[3] / rowH) + 1;
        for (let r = 0; r < rows; r++) { const off = (r % 2) * tw / 2; for (let c = -1; c < Math.ceil(bb[2] / tw) + 1; c++) { const cx = bb[0] + c * tw + off, cy = bb[1] + r * rowH; const v = hash(r * 17 + c * 5 + bb[0]) * 0.2 - 0.1; g.fillStyle = v > 0 ? 'rgba(255,255,255,' + v + ')' : 'rgba(0,0,0,' + (-v) + ')'; g.beginPath(); g.arc(cx + tw / 2, cy, tw / 2, 0, PI); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.32)'; g.lineWidth = 0.8; g.stroke(); } }
        g.restore(); g.beginPath(); path(g); g.strokeStyle = OUT; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
    }
    function thatch(g, path, bb, base) {
        g.save(); g.beginPath(); path(g); g.clip(); g.fillStyle = lg(g, bb[0], bb[1], bb[0], bb[1] + bb[3], [[0, shade(base, 0.22)], [1, shade(base, -0.3)]]); g.fillRect(bb[0], bb[1], bb[2], bb[3]);
        g.lineWidth = 0.9; for (let i = 0; i < bb[2] * 1.4; i++) { const x = bb[0] + hash(i * 1.9) * bb[2], y = bb[1] + hash(i * 3.1) * bb[3]; g.strokeStyle = hash(i) > 0.5 ? 'rgba(255,240,180,0.35)' : 'rgba(60,30,0,0.35)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2 + hash(i * 7) * 4, y + 7 + hash(i * 5) * 6); g.stroke(); }
        g.restore(); g.beginPath(); path(g); g.strokeStyle = OUT; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
    }
    function win(g, x, y, w, h, o) {
        o = o || {};
        if (o.shut) { rrect(g, x - w * 0.55, y, w * 0.5, h, 1, o.shut, OUT, 0.8); rrect(g, x + w * 1.05, y, w * 0.5, h, 1, o.shut, OUT, 0.8); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.6; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x - w * 0.55, y + h * i / 4); g.lineTo(x - w * 0.05, y + h * i / 4); g.moveTo(x + w * 1.05, y + h * i / 4); g.lineTo(x + w * 1.55, y + h * i / 4); g.stroke(); } }
        rrect(g, x - 2, y - 2, w + 4, h + 4, o.arch ? w / 2 : 2, '#4a2f18', OUT, 1);
        g.save(); g.beginPath(); if (o.arch) { g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, PI, 0); g.lineTo(x + w, y + h); g.closePath(); } else g.rect(x, y, w, h); g.clip();
        g.fillStyle = o.lit ? lg(g, x, y, x, y + h, [[0, '#ffe9a6'], [1, '#ff9a3c']]) : lg(g, x, y, x + w, y + h, [[0, '#a9d6f0'], [0.5, '#6aa6cc'], [1, '#3f6f96']]); g.fillRect(x, y, w, h);
        if (!o.lit) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(x, y + h * 0.5); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.75, y); g.lineTo(x, y + h * 0.9); g.fill(); }
        if (o.color) { g.fillStyle = o.color; g.fillRect(x, y, w, h); }
        g.restore(); g.strokeStyle = '#4a2f18'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
        g.fillStyle = '#5a3a20'; g.fillRect(x - 3, y + h + 1, w + 6, 2.4);
        if (o.box) { rrect(g, x - 2, y + h + 2, w + 4, 5, 1, '#6a4326', OUT, 0.8); for (let i = 0; i < 5; i++) ell(g, x + i * (w / 4), y + h + 2, 2.2, 2.2, ['#ff6b8a', '#ffd54a', '#ff8a3a', '#f4f4f4', '#c66bff'][i], null); }
        if (o.lit) { glow(g, x + w / 2, y + h / 2, w * 1.3, '#ffb84a', 0.28); if (_rec) _rec.push({ f: litWin, a: [x, y, w, h, 0], ti: 4, k: 'win', m: g.getTransform() }); }
    }
    function door(g, x, y, w, h, col, o) {
        o = o || {}; g.save(); g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, PI, 0); g.lineTo(x + w, y + h); g.closePath();
        g.fillStyle = '#3a2412'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 3; g.stroke(); g.clip();
        g.fillStyle = lg(g, x, y, x + w, y, [[0, shade(col, 0.15)], [1, shade(col, -0.3)]]); g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x + w * i / 4, y); g.lineTo(x + w * i / 4, y + h); g.stroke(); }
        if (o.double) { g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke(); }
        g.fillStyle = '#2a2a2e'; g.fillRect(x, y + h * 0.28, w, 1.8); g.fillRect(x, y + h * 0.7, w, 1.8);
        g.restore(); ell(g, x + w * (o.double ? 0.42 : 0.78), y + h * 0.58, 1.6, 1.6, '#e8c04a', OUT, 0.6); if (o.double) ell(g, x + w * 0.58, y + h * 0.58, 1.6, 1.6, '#e8c04a', OUT, 0.6);
        rrect(g, x - 3, y + h - 2, w + 6, 4, 1, '#8a8f96', OUT, 0.9);
    }
    let _rec = null;   // durante o cache de prédios: fumaça e bandeira são só anotadas (e redesenhadas ao vivo por cima do sprite)
    /* parte móvel de um prédio (placa pendurada, sino, pás do moinho, estandarte): fn(g, t) desenha dentro de box = [x, y, w, h].
       per = duração do ciclo em segundos, fr = quadros por ciclo no pixel art (pixelbuild.js). Nos caches, só é anotada e redesenhada ao vivo */
    function live(g, t, box, per, fr, fn) { if (_rec) { _rec.push({ f: fn, a: [t], ti: 0, k: 'live', box, per, fr, m: g.getTransform() }); return; } fn(g, t); }
    /* vidraça por onde se vê o lado de dentro (loja): fn(g, w, h, t, casa) pinta em pixels da arte, sem conversão, com os mesmos bonecos e peças do interior (forgeart.js) */
    function glass(g, t, box, per, fr, fn, key) { if (_rec) _rec.push({ k: 'glass', f: fn, box, per, fr, key, m: g.getTransform() }); }
    /* luz da janela: clareia e esmaece devagar, cada janela no seu ritmo. Devolve 0 (quase apagada) a 1 (acesa) */
    function winLevel(x, y, t, seed) { const p = hash(x * 1.7 + y * 3.1 + (seed || 0)) * TAU; return max(0, min(1, 0.56 + 0.4 * sin(t * (0.55 + (p % 0.5)) + p) + 0.09 * sin(t * 7.3 + p * 5) * sin(t * 2.1 + p))); }
    function litWin(g, x, y, w, h, t) { const k = winLevel(x, y, t); g.fillStyle = 'rgba(46,20,14,' + (0.42 * (1 - k)).toFixed(2) + ')'; g.fillRect(x, y, w, h); glow(g, x + w / 2, y + h / 2, w * 1.5, '#ffc05a', 0.3 * k); }
    function recBuild(fn) { const keep = _rec, r = _rec = []; try { fn(); } finally { _rec = keep; } return r; }
    const pick = (o, def, alts) => (o && o.v ? alts[(o.v - 1) % alts.length] : def);   // o.v (1, 2, 3...) = variação de cor da construção
    function smoke(g, x, y, t, seed) { if (_rec) { _rec.push({ k: 'smoke', f: smoke, a: [x, y, t, seed], ti: 2, m: g.getTransform() }); return; } for (let i = 0; i < 6; i++) { const p = ((t * 0.28 + i / 6 + seed) % 1), r = 2.4 + p * 8; g.fillStyle = 'rgba(210,210,215,' + (0.42 * (1 - p)) + ')'; g.beginPath(); g.arc(x + sin(t * 1.2 + i) * 3 * p + p * 10, y - p * 34, r, 0, TAU); g.fill(); } }
    function flag(g, x, y, len, h, col, t, seed) {
        if (_rec) { _rec.push({ k: 'live', box: [x - 3, y - len - 6, 30, len + h + 6], per: TAU / 4, fr: 8, f: flag, a: [x, y, len, h, col, t, seed], ti: 5, m: g.getTransform() }); return; }
        limb(g, x, y, x, y - len, 2, '#5a3a20'); ell(g, x, y - len - 1, 2.2, 2.2, '#e8c04a', OUT, 0.6);
        g.beginPath(); g.moveTo(x + 1, y - len + 1); for (let i = 0; i <= 8; i++) g.lineTo(x + 1 + i * 2.6, y - len + 1 + sin(t * 4 + i * 0.7 + (seed || 0)) * (1 + i * 0.25)); for (let i = 8; i >= 0; i--) g.lineTo(x + 1 + i * 2.6, y - len + 1 + h + sin(t * 4 + i * 0.7 + (seed || 0)) * (1 + i * 0.25)); g.closePath(); paint(g, col, OUT, 0.9);
    }
    function shadowBase(g, x, y, w, h) { g.fillStyle = 'rgba(0,0,0,0.26)'; g.beginPath(); g.ellipse(x + w / 2 + 6, y, w * 0.56, h, 0, 0, TAU); g.fill(); }
    function crenels(g, x, y, w, n, h, base) { const cw = w / (n * 2 - 1); for (let i = 0; i < n; i++) { bricks(g, x + i * cw * 2, y - h, cw, h, base, 6, 5); g.strokeStyle = OUT; g.lineWidth = 1; g.strokeRect(x + i * cw * 2, y - h, cw, h); } }

    /* ============================================================
       CONSTRUÇÕES
       ============================================================ */
    const B = {};
    B.cottage = (g, t, o) => {
        shadowBase(g, 4, 95, 96, 5);
        bricks(g, 10, 76, 84, 18, '#8d8f94', 11, 6); plaster(g, 10, 46, 84, 32, pick(o, '#ecdcb6', ['#f0c9a4', '#dfe8d2', '#e9d0c6']));
        beam(g, 9, 44, 86, 4); beam(g, 9, 76, 86, 4); beam(g, 9, 46, 4, 32); beam(g, 91, 46, 4, 32); beam(g, 48, 46, 4, 32); g.strokeStyle = '#4a2f18'; g.lineWidth = 3; g.beginPath(); g.moveTo(13, 78); g.lineTo(28, 50); g.moveTo(91, 78); g.lineTo(76, 50); g.stroke();
        win(g, 20, 56, 15, 16, { shut: pick(o, '#3f7f5a', ['#a8452f', '#3f6fa8', '#8a4f9a']), box: true }); win(g, 69, 56, 15, 16, { shut: pick(o, '#3f7f5a', ['#a8452f', '#3f6fa8', '#8a4f9a']), box: true, lit: true });
        door(g, 43, 58, 18, 36, '#8a5a30');
        bricks(g, 74, 8, 14, 36, '#9a6a52', 7, 5); rrect(g, 72, 6, 18, 5, 1, '#6a4a3a', OUT, 1); smoke(g, 81, 6, t, hash(o.id || 1));
        const path = (g) => { g.moveTo(-2, 56); g.lineTo(52, 8); g.lineTo(106, 56); g.lineTo(98, 56); g.lineTo(52, 17); g.lineTo(6, 56); g.closePath(); g.moveTo(-3, 57); g.lineTo(52, 6); g.lineTo(107, 57); g.quadraticCurveTo(52, 46, -3, 57); g.closePath(); };
        thatch(g, (g) => { g.moveTo(-3, 57); g.lineTo(52, 5); g.lineTo(107, 57); g.quadraticCurveTo(52, 47, -3, 57); g.closePath(); }, [-3, 5, 110, 54], pick(o, '#d1a94e', ['#c98a45', '#a9ad58', '#dcbf6a']));
        g.strokeStyle = 'rgba(90,50,10,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-3, 57); g.quadraticCurveTo(52, 47, 107, 57); g.stroke();
    };
    B.townhouse = (g, t, o) => {
        shadowBase(g, 4, 131, 108, 5);
        bricks(g, 8, 108, 100, 22, '#8d8f94', 11, 6); plaster(g, 8, 80, 100, 30, pick(o, '#efe3c4', ['#dfe4e6', '#eadfc0', '#e8dbe2', '#efe0ac']));
        beam(g, 6, 106, 104, 4); beam(g, 8, 80, 4, 28); beam(g, 104, 80, 4, 28); beam(g, 56, 80, 4, 28);
        // andar de cima (avançado)
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(2, 80, 112, 6);
        plaster(g, 3, 46, 110, 36, pick(o, '#e6d3a8', ['#e4e8ea', '#f0d9b0', '#ecd0d8', '#f4e6b4'])); beam(g, 2, 44, 112, 4); beam(g, 2, 80, 112, 4); [2, 30, 56, 84, 110].forEach(x => beam(g, x, 46, 4, 36));
        g.strokeStyle = '#4a2f18'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 80); g.lineTo(28, 48); g.moveTo(110, 80); g.lineTo(88, 48); g.stroke();
        win(g, 12, 52, 14, 22, { shut: pick(o, '#8a3b2a', ['#2f4f7a', '#3a5f3f', '#5f3a6a', '#8a4f1e']), lit: true }); win(g, 40, 52, 14, 22, { shut: pick(o, '#8a3b2a', ['#2f4f7a', '#3a5f3f', '#5f3a6a', '#8a4f1e']) }); win(g, 66, 52, 14, 22, { shut: pick(o, '#8a3b2a', ['#2f4f7a', '#3a5f3f', '#5f3a6a', '#8a4f1e']), lit: true }); win(g, 94, 52, 14, 22, { shut: pick(o, '#8a3b2a', ['#2f4f7a', '#3a5f3f', '#5f3a6a', '#8a4f1e']) });
        win(g, 16, 88, 14, 16, { box: true }); win(g, 82, 88, 14, 16, { box: true, lit: true }); door(g, 46, 94, 20, 36, '#7a4a28');
        rrect(g, 42, 88, 28, 6, 2, pick(o, '#8a3b2a', ['#2f4f7a', '#3a5f3f', '#5f3a6a', '#8a4f1e']), OUT, 1);
        bricks(g, 88, 4, 14, 38, '#a05a4a', 7, 5); rrect(g, 86, 2, 18, 5, 1, '#6a4a3a', OUT, 1); smoke(g, 95, 2, t, hash(o.id || 2));
        tilesRoof(g, (g) => { g.moveTo(-3, 48); g.lineTo(58, 4); g.lineTo(119, 48); g.closePath(); }, [-3, 4, 122, 46], pick(o, '#b5453a', ['#3f6fa8', '#4f8a5a', '#8a4f9a', '#c9852f']), 6, 9);
        rrect(g, 50, 22, 16, 18, 8, pick(o, '#e6d3a8', ['#e4e8ea', '#f0d9b0', '#ecd0d8', '#f4e6b4']), OUT, 1); win(g, 53, 26, 10, 12, { lit: true });
    };
    B.tavern = (g, t, o) => {
        shadowBase(g, 4, 127, 152, 6);
        bricks(g, 12, 102, 136, 24, '#8a8d92', 12, 6); plaster(g, 12, 56, 136, 48, '#e8d5a6');
        beam(g, 10, 54, 140, 5); beam(g, 10, 100, 140, 5); [10, 44, 80, 116, 146].forEach(x => beam(g, x, 56, 4, 46));
        g.strokeStyle = '#4a2f18'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 100); g.lineTo(42, 60); g.moveTo(146, 100); g.lineTo(118, 60); g.stroke();
        win(g, 22, 68, 16, 20, { lit: true, shut: '#5a2f1e' }); win(g, 52, 68, 16, 20, { lit: true }); win(g, 92, 68, 16, 20, { lit: true }); win(g, 122, 68, 16, 20, { lit: true, shut: '#5a2f1e' });
        // porta e alpendre
        door(g, 68, 88, 24, 38, '#6a3f20', { double: true });
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(60, 84, 40, 4);
        tilesRoof(g, (g) => { g.moveTo(56, 88); g.lineTo(80, 74); g.lineTo(104, 88); g.closePath(); }, [56, 74, 48, 14], '#7a3a26', 5, 8);
        // barris
        [[22, 112], [136, 114]].forEach(([x, y]) => { rrect(g, x - 7, y - 12, 14, 18, 3, lg(g, x - 7, 0, x + 7, 0, [[0, '#a4713a'], [1, '#5a3a1a']]), OUT, 1); g.strokeStyle = '#2a2a2e'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 7, y - 6); g.lineTo(x + 7, y - 6); g.moveTo(x - 7, y + 2); g.lineTo(x + 7, y + 2); g.stroke(); });
        // placa
        limb(g, 14, 66, -6, 66, 2.6, '#4a2f18'); limb(g, 8, 66, 0, 72, 1.6, '#4a2f18');   // braço da placa preso à parede, abaixo do beiral
        live(g, t, [-18, 62, 30, 30], TAU / 1.6, 12, (g, t) => { g.save(); g.translate(-4, 66); g.rotate(sin(t * 1.6) * 0.2); limb(g, 0, 0, 0, 4, 1, '#333'); rrect(g, -9, 4, 18, 15, 3, '#d9b46a', OUT, 1); ell(g, 0, 11, 4.5, 4.5, '#f6d24a', OUT, 0.8); rrect(g, -3.5, 9, 7, 6, 1.2, '#f4f4f4', OUT, 0.6); g.restore(); });
        bricks(g, 116, 6, 18, 48, '#9a6a52', 8, 5); rrect(g, 114, 4, 22, 5, 1, '#6a4a3a', OUT, 1); smoke(g, 125, 4, t, hash(o.id || 3));
        tilesRoof(g, (g) => { g.moveTo(-4, 58); g.lineTo(80, 8); g.lineTo(164, 58); g.closePath(); }, [-4, 8, 168, 50], pick(o, '#6a4030', ['#9a4630', '#3f5a7a', '#4f6a42']), 6, 9);
        tilesRoof(g, (g) => { g.moveTo(18, 58); g.lineTo(42, 32); g.lineTo(66, 58); g.closePath(); }, [18, 32, 48, 26], pick(o, '#7a4a36', ['#a85238', '#4a688a', '#5a7a4c']), 5, 8); win(g, 36, 40, 9, 11, { lit: true, arch: true });
        flag(g, 80, 12, 16, 8, '#e8c04a', t, 1);
        glow(g, 80, 108, 70, '#ffb84a', 0.12);
    };
    B.smithy = (g, t, o) => {
        shadowBase(g, 4, 107, 130, 5);
        bricks(g, 8, 44, 122, 62, '#7b7e85', 13, 7);
        // baia aberta
        g.fillStyle = '#14100e'; g.fillRect(18, 58, 62, 48); g.strokeStyle = OUT; g.lineWidth = 2; g.strokeRect(18, 58, 62, 48);
        glow(g, 34, 92, 46, '#ff7a2a', 0.65 + sin(t * 9) * 0.1);
        bricks(g, 22, 76, 26, 30, '#5a3d30', 8, 6); g.fillStyle = '#0a0706'; g.beginPath(); g.moveTo(28, 106); g.lineTo(28, 88); g.quadraticCurveTo(35, 80, 42, 88); g.lineTo(42, 106); g.fill();
        for (let i = 0; i < 12; i++) { const p = (i / 12 + t * 0.9) % 1; ell(g, 35 + sin(i * 2 + t * 3) * 5, 104 - p * 18, 2.2 * (1 - p) + 0.5, 3 * (1 - p) + 0.5, i % 2 ? '#ffd24a' : '#ff5a1a', null); }
        // bigorna e ferramentas
        rrect(g, 56, 88, 16, 8, 2, '#3a3a40', OUT, 1); tri(g, 52, 88, 58, 84, 58, 88, '#3a3a40', OUT, 0.8); rrect(g, 60, 96, 8, 10, 1, '#5a3a20', OUT, 1);
        for (let i = 0; i < 4; i++) { limb(g, 22 + i * 12, 60, 22 + i * 12, 68, 1.2, '#888'); rrect(g, 20 + i * 12, 66, 5, 9, 1, i % 2 ? '#6a4a2a' : '#8a8f96', OUT, 0.6); }
        // porta lateral e janela
        door(g, 96, 68, 18, 38, '#6a4a2a'); win(g, 108, 52, 10, 10, { lit: true });
        // chaminé
        bricks(g, 100, 4, 22, 46, '#8a5a48', 8, 5); rrect(g, 98, 2, 26, 6, 1, '#5a3a2a', OUT, 1); smoke(g, 111, 2, t, hash(o.id || 4)); glow(g, 111, 2, 18, '#ff8a3a', 0.35);
        // telhado madeira
        g.beginPath(); g.moveTo(-4, 50); g.lineTo(26, 20); g.lineTo(136, 20); g.lineTo(142, 50); g.closePath(); paint(g, lg(g, 0, 20, 0, 50, [[0, '#7a5230'], [1, '#4a3018']]), OUT, 1.6);
        g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(24 + i * 12, 20); g.lineTo(20 + i * 12.6, 50); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(18, 50, 66, 6);
        // placa bigorna
        live(g, t, [76, 52, 32, 20], TAU / 1.4, 12, (g, t) => { g.save(); g.translate(92, 56); g.rotate(sin(t * 1.4) * 0.16); rrect(g, -12, 0, 24, 12, 2, '#3a2a1a', OUT, 1); rrect(g, -6, 3, 12, 4, 1, '#c9d1d8', null); g.restore(); });
    };
    B.church = (g, t, o) => {
        shadowBase(g, 8, 177, 138, 6);
        bricks(g, 20, 96, 110, 78, '#cfc6b0', 14, 8); [[20, 96], [124, 96]].forEach(([x, y]) => { bricks(g, x - 2, y, 12, 78, '#b9b09a', 8, 8); });
        tilesRoof(g, (g) => { g.moveTo(10, 100); g.lineTo(38, 74); g.lineTo(112, 74); g.lineTo(140, 100); g.closePath(); }, [10, 74, 130, 28], '#4a5f8a', 6, 10);
        [[33, 110], [103, 110]].forEach(([x, y]) => win(g, x, y, 14, 30, { arch: true, color: 'rgba(90,60,180,0.55)' }));   // simétricas em relação à porta (centro 75)
        // torre
        bricks(g, 52, 24, 46, 74, '#d8cfb8', 12, 7); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(52, 24, 8, 74);
        g.fillStyle = '#12100e'; g.beginPath(); g.moveTo(64, 62); g.lineTo(64, 46); g.arc(75, 46, 11, PI, 0); g.lineTo(86, 62); g.closePath(); g.fill(); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke();
        live(g, t, [64, 32, 22, 24], TAU / 1.4, 12, (g, t) => { g.save(); g.translate(75, 40); g.rotate(sin(t * 1.4) * 0.26); rrect(g, -1, -6, 2, 6, 1, '#4a3018', null); g.beginPath(); g.moveTo(-6, 10); g.quadraticCurveTo(-7, -2, 0, -3); g.quadraticCurveTo(7, -2, 6, 10); g.closePath(); paint(g, lg(g, -6, 0, 6, 0, [[0, '#f0d060'], [1, '#a8842a']]), OUT, 1); ell(g, 0, 11, 2, 2, '#a8842a', OUT, 0.6); g.restore(); });
        g.beginPath(); g.moveTo(46, 30); g.lineTo(75, -14 + 14); g.lineTo(104, 30); g.closePath(); tilesRoof(g, (g) => { g.moveTo(46, 30); g.lineTo(75, 2); g.lineTo(104, 30); g.closePath(); }, [46, 2, 58, 28], '#3f5580', 5, 9);
        limb(g, 75, 2, 75, -8, 2, '#e8c04a'); limb(g, 70, -4, 80, -4, 2, '#e8c04a');
        // rosácea + porta
        ell(g, 75, 80, 10, 10, 'rgba(0,0,0,0)', '#4a3a2a', 3); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.fillStyle = ['#e04a4a', '#4a7be0', '#e0c04a', '#4ac07a'][i % 4]; g.beginPath(); g.moveTo(75, 80); g.arc(75, 80, 9, a, a + PI / 4); g.closePath(); g.fill(); }
        ell(g, 75, 80, 10, 10, null, OUT, 1.2);
        door(g, 60, 128, 30, 46, '#6a3f20', { double: true }); g.strokeStyle = '#4a3a2a'; g.lineWidth = 3; g.beginPath(); g.arc(75, 130, 17, PI, 0); g.stroke();
        rrect(g, 56, 172, 38, 5, 1, '#9a948a', OUT, 1);
    };
    B.wizard_tower = (g, t, o) => {
        shadowBase(g, 12, 189, 64, 5);
        g.save(); g.translate(43, 189); g.rotate(sin(t * 0.5) * 0.004); g.translate(-43, -189);
        g.beginPath(); g.moveTo(14, 186); g.quadraticCurveTo(20, 130, 24, 74); g.lineTo(62, 74); g.quadraticCurveTo(66, 130, 72, 186); g.closePath(); paint(g, lg(g, 14, 0, 72, 0, [[0, '#6a7fb0'], [0.5, '#8a9fd0'], [1, '#4a5f90']]), OUT, 1.6);
        g.save(); g.clip(); for (let r = 0; r < 20; r++) for (let c = 0; c < 7; c++) { g.fillStyle = 'rgba(' + (hash(r * 7 + c) > 0.5 ? '255,255,255,0.07' : '0,0,0,0.09') + ')'; g.fillRect(16 + c * 8 + (r % 2) * 4, 74 + r * 6, 7, 5); } g.restore();
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(28, 74, 6, 112);
        win(g, 34, 100, 9, 16, { arch: true, lit: true, color: 'rgba(170,80,255,0.4)' }); win(g, 42, 140, 8, 14, { arch: true, lit: true, color: 'rgba(170,80,255,0.4)' });
        door(g, 34, 154, 18, 32, '#5a3a6a');
        // varanda
        ell(g, 43, 76, 26, 6, '#5a6a94', OUT, 1.3); g.strokeStyle = '#3a466a'; g.lineWidth = 1.4; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(21 + i * 5.5, 76); g.lineTo(21 + i * 5.5, 68); g.stroke(); }
        // telhado cônico torto
        g.beginPath(); g.moveTo(14, 74); g.quadraticCurveTo(30, 60, 36, 34); g.quadraticCurveTo(44, 14, 66, 8); g.quadraticCurveTo(52, 22, 56, 40); g.quadraticCurveTo(66, 58, 74, 74); g.quadraticCurveTo(44, 66, 14, 74); g.closePath();
        paint(g, lg(g, 14, 8, 74, 74, [[0, '#4a4ab8'], [1, '#22225a']]), OUT, 1.6);
        [[38, 56], [50, 62], [44, 44], [54, 50], [34, 66]].forEach((p, i) => { g.fillStyle = '#ffe36a'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - PI / 2; g.lineTo(p[0] + cos(a) * 2.6, p[1] + sin(a) * 2.6); const b = a + PI / 5; g.lineTo(p[0] + cos(b) * 1.1, p[1] + sin(b) * 1.1); } g.closePath(); g.fill(); });
        g.restore();
        // orbes flutuantes
        for (let i = 0; i < 3; i++) { const a = t * 0.9 + i * 2.1; const x = 43 + cos(a) * 34, y = 92 + sin(a * 1.3) * 10 + i * 6; glow(g, x, y, 12, '#b76bff', 0.7); ell(g, x, y, 2.6, 2.6, '#fff', null); }
    };
    B.watchtower = (g, t, o) => {
        shadowBase(g, 8, 149, 60, 4);
        bricks(g, 14, 40, 48, 108, '#a8a49a', 12, 7); g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(14, 40, 8, 108); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(52, 40, 10, 108);
        [[34, 60], [34, 88]].forEach(([x, y]) => { g.fillStyle = '#0e0c0a'; g.fillRect(x, y, 4, 15); g.strokeStyle = OUT; g.lineWidth = 1; g.strokeRect(x, y, 4, 15); });
        door(g, 28, 114, 20, 34, '#6a4a2a'); win(g, 30, 74, 0.1, 0.1, {});
        bricks(g, 8, 28, 60, 16, '#b8b4aa', 12, 6); rrect(g, 8, 42, 60, 4, 1, '#6a6660', OUT, 1); crenels(g, 8, 28, 60, 5, 12, '#b8b4aa');
        g.fillStyle = '#2a1a10'; g.fillRect(14, 24, 48, 5);
        flag(g, 38, 26, 22, 11, '#c0392b', t, 2);
    };
    B.castle = (g, t, o) => {
        shadowBase(g, 8, 189, 246, 6);
        // muralha
        bricks(g, 60, 100, 140, 88, '#b5b0a4', 14, 8); crenels(g, 60, 100, 140, 11, 12, '#c2bdb0');
        // torre central (keep)
        bricks(g, 88, 48, 84, 140, '#c4bfb2', 14, 8); crenels(g, 88, 48, 84, 7, 14, '#d0cbbe');
        [[104, 68], [146, 68], [104, 110], [146, 110]].forEach(([x, y]) => win(g, x, y, 10, 20, { arch: true, lit: true }));
        // torres laterais
        [[8, '#3a5fa8'], [192, '#a83a3a']].forEach(([x, col], k) => {
            g.beginPath(); g.moveTo(x, 186); g.lineTo(x, 60); g.lineTo(x + 60, 60); g.lineTo(x + 60, 186); g.closePath(); paint(g, lg(g, x, 0, x + 60, 0, [[0, '#b8b3a6'], [0.5, '#d4cfc2'], [1, '#98938a']]), OUT, 1.6);
            g.save(); g.clip(); for (let r = 0; r < 20; r++) for (let c = 0; c < 6; c++) { g.fillStyle = hash(r * 9 + c + k) > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'; g.fillRect(x + c * 10 + (r % 2) * 5, 60 + r * 6.4, 9, 5.4); } g.restore();
            win(g, x + 24, 90, 10, 22, { arch: true, lit: true }); win(g, x + 24, 130, 10, 22, { arch: true });
            rrect(g, x - 4, 56, 68, 8, 2, '#98938a', OUT, 1.2);
            tilesRoof(g, (g) => { g.moveTo(x - 6, 58); g.lineTo(x + 30, 6); g.lineTo(x + 66, 58); g.closePath(); }, [x - 6, 6, 72, 52], col, 6, 9);
            flag(g, x + 30, 8, 22, 12, k ? '#e8c04a' : '#f4f4f4', t, k);
        });
        // portão
        g.fillStyle = '#0c0a08'; g.beginPath(); g.moveTo(105, 188); g.lineTo(105, 150); g.arc(130, 150, 25, PI, 0); g.lineTo(155, 188); g.closePath(); g.fill(); g.strokeStyle = OUT; g.lineWidth = 3; g.stroke();
        g.save(); g.beginPath(); g.moveTo(108, 188); g.lineTo(108, 150); g.arc(130, 150, 22, PI, 0); g.lineTo(152, 188); g.closePath(); g.clip(); g.fillStyle = lg(g, 108, 0, 152, 0, [[0, '#7a4a28'], [1, '#4a2c16']]); g.fillRect(108, 126, 44, 62);
        g.strokeStyle = '#2a2a2e'; g.lineWidth = 2.4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(112 + i * 7.4, 126); g.lineTo(112 + i * 7.4, 188); g.stroke(); } for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(108, 138 + i * 9); g.lineTo(152, 138 + i * 9); g.stroke(); } g.restore();
        g.strokeStyle = '#8a8f96'; g.lineWidth = 3; g.beginPath(); g.arc(130, 150, 24, PI, 0); g.stroke();
        // estandartes
        live(g, t, [89, 114, 92, 42], PI, 10, (g, t) => { [[92, '#3a5fa8'], [158, '#a83a3a']].forEach(([x, col], i) => { g.beginPath(); g.moveTo(x, 118); for (let k = 0; k <= 6; k++) g.lineTo(x + k * 3, 118 + sin(t * 2 + k * 0.6 + i) * 1.2); g.lineTo(x + 18, 152); g.lineTo(x + 9, 146 + sin(t * 2 + i) * 1); g.lineTo(x, 152); g.closePath(); paint(g, col, OUT, 1); ell(g, x + 9, 130, 3.4, 3.4, '#e8c04a', OUT, 0.6); }); });
        flag(g, 130, 34, 24, 13, '#c0392b', t, 3);
    };
    B.windmill = (g, t, o) => {
        shadowBase(g, 20, 157, 70, 5);
        g.beginPath(); g.moveTo(24, 156); g.lineTo(38, 74); g.lineTo(72, 74); g.lineTo(86, 156); g.closePath(); paint(g, lg(g, 24, 0, 86, 0, [[0, '#d8ccb0'], [0.5, '#f2e8d0'], [1, '#b8ac90']]), OUT, 1.6);
        g.save(); g.clip(); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(20, 80 + i * 7); g.lineTo(90, 80 + i * 7); g.stroke(); } g.restore();
        door(g, 46, 124, 18, 32, '#6a3f20'); win(g, 50, 92, 10, 14, { arch: true, lit: true, shut: '#a83a3a' });
        rrect(g, 34, 70, 42, 6, 2, '#5a3a20', OUT, 1.2);
        g.beginPath(); g.moveTo(34, 72); g.quadraticCurveTo(36, 36, 55, 32); g.quadraticCurveTo(74, 36, 76, 72); g.closePath(); paint(g, lg(g, 34, 32, 76, 72, [[0, '#a05a30'], [1, '#5a3018']]), OUT, 1.6);
        // pás
        live(g, t, [-9, -9, 128, 130], PI / 2 / 0.7, 24, (g, t) => { g.save(); g.translate(55, 56); const rot = t * 0.7;
        for (let i = 0; i < 4; i++) { g.save(); g.rotate(rot + i * PI / 2); g.fillStyle = '#4a2f18'; g.fillRect(-1.6, 0, 3.2, 60); g.strokeStyle = OUT; g.lineWidth = 0.8; g.strokeRect(-1.6, 0, 3.2, 60);
            g.beginPath(); g.rect(1.6, 8, 15, 50); paint(g, 'rgba(244,236,214,0.95)', OUT, 1); g.strokeStyle = '#8a6a44'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(1.6, 8 + k * 8.4); g.lineTo(16.6, 8 + k * 8.4); g.stroke(); } g.beginPath(); g.moveTo(9, 8); g.lineTo(9, 58); g.stroke(); g.restore(); }
        ell(g, 0, 0, 5, 5, '#6a4a2a', OUT, 1.2); ell(g, 0, 0, 2, 2, '#c9a234', null); g.restore(); });
    };
    B.barn = (g, t, o) => {
        shadowBase(g, 4, 115, 140, 5);
        g.beginPath(); g.moveTo(10, 114); g.lineTo(10, 56); g.lineTo(138, 56); g.lineTo(138, 114); g.closePath(); paint(g, lg(g, 0, 56, 0, 114, [[0, '#b5382e'], [1, '#7a2018']]), OUT, 1.6);
        g.save(); g.clip(); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1; for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(10 + i * 5, 56); g.lineTo(10 + i * 5, 114); g.stroke(); } g.restore();
        g.strokeStyle = '#f3ecd8'; g.lineWidth = 3; g.strokeRect(12, 58, 124, 54);
        // porta grande
        g.fillStyle = '#5a1a12'; g.fillRect(48, 70, 52, 44); g.strokeStyle = '#f3ecd8'; g.lineWidth = 3; g.strokeRect(48, 70, 52, 44); g.beginPath(); g.moveTo(48, 70); g.lineTo(100, 114); g.moveTo(100, 70); g.lineTo(48, 114); g.moveTo(74, 70); g.lineTo(74, 114); g.stroke();
        win(g, 20, 76, 12, 14, { shut: '#f3ecd8' }); win(g, 116, 76, 12, 14, { shut: '#f3ecd8' });
        // empena (a parede de trás do telhado): sem ela o telhado ficava vazado
        const gab = (g) => { g.moveTo(10, 62); g.lineTo(36, 34); g.lineTo(74, 22); g.lineTo(112, 34); g.lineTo(138, 62); g.closePath(); };
        g.beginPath(); gab(g); paint(g, lg(g, 0, 22, 0, 62, [[0, '#a8322a'], [1, '#7a2018']]), OUT, 1.4);
        g.save(); g.beginPath(); gab(g); g.clip(); g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1; for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(10 + i * 5, 20); g.lineTo(10 + i * 5, 64); g.stroke(); } g.restore();
        g.strokeStyle = '#f3ecd8'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(14, 60); g.lineTo(38, 36); g.lineTo(74, 25); g.lineTo(110, 36); g.lineTo(134, 60); g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(10, 56, 128, 4);
        // sótão de feno
        g.fillStyle = '#2a1a10'; g.fillRect(64, 36, 20, 20); g.strokeStyle = '#f3ecd8'; g.lineWidth = 2.4; g.strokeRect(64, 36, 20, 20); g.fillStyle = '#e6c46a'; g.fillRect(66, 46, 16, 10); for (let i = 0; i < 6; i++) { g.strokeStyle = '#b8902a'; g.beginPath(); g.moveTo(68 + i * 2.6, 56); g.lineTo(66 + i * 3, 48); g.stroke(); }
        tilesRoof(g, (g) => { g.moveTo(-4, 60); g.lineTo(22, 22); g.lineTo(74, 6); g.lineTo(126, 22); g.lineTo(152, 60); g.lineTo(138, 60); g.lineTo(112, 34); g.lineTo(74, 22); g.lineTo(36, 34); g.lineTo(10, 60); g.closePath(); }, [-4, 6, 156, 54], '#5a5560', 6, 9);
        live(g, t, [59, 0, 30, 13], TAU / 0.8, 12, (g, t) => { g.save(); g.translate(74, 6); g.rotate(sin(t * 0.8) * 0.4); limb(g, -8, 0, 8, 0, 1.6, '#333'); tri(g, 8, -2, 13, 0, 8, 2, '#333', null); g.restore(); }); limb(g, 74, 6, 74, -6, 2, '#333');
    };
    B.market = (g, t, o) => {
        shadowBase(g, 8, 68, 76, 3);
        limb(g, 12, 66, 12, 20, 3, '#5a3a20'); limb(g, 76, 66, 76, 20, 3, '#5a3a20');
        rrect(g, 8, 46, 72, 18, 2, lg(g, 0, 46, 0, 64, [[0, '#8a5a30'], [1, '#5a3a1a']]), OUT, 1.2);
        for (let i = 0; i < 8; i++) ell(g, 16 + i * 8, 44, 3.6, 3.4, ['#e04a3a', '#ffd54a', '#4ac07a', '#ff8a3a'][i % 4], OUT, 0.6);
        rrect(g, 18, 48, 20, 3, 1, '#f4ecd0', null); ell(g, 52, 50, 4, 3.4, '#c66bff', OUT, 0.6); ell(g, 60, 50, 3.4, 3, '#ff6b8a', OUT, 0.6);
        g.beginPath(); g.moveTo(2, 22); g.lineTo(44, 4); g.lineTo(86, 22); g.lineTo(86, 26); for (let i = 0; i <= 8; i++) g.lineTo(86 - i * 10.5, 26 + (i % 2 ? 6 : 0) + sin(t * 2 + i) * 0.6); g.lineTo(2, 22); g.closePath(); paint(g, '#d0d0d0', OUT, 1.4);
        g.save(); g.clip(); for (let i = 0; i < 9; i++) { if (i % 2 === 0) { g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(44, 4); g.lineTo(2 + i * 10.5, 40); g.lineTo(2 + (i + 1) * 10.5, 40); g.closePath(); g.fill(); } } g.restore();
        g.beginPath(); g.moveTo(2, 22); g.lineTo(44, 4); g.lineTo(86, 22); g.strokeStyle = OUT; g.lineWidth = 1.4; g.stroke();
        rrect(g, 26, 26, 36, 8, 2, '#f4ecd0', OUT, 0.9); g.fillStyle = '#5a3a1a'; g.font = 'bold 6px Arial'; g.textAlign = 'center'; g.fillText('FEIRA', 44, 32); g.textAlign = 'start';
    };
    B.stone_house = (g, t, o) => {
        shadowBase(g, 4, 102, 104, 5);
        bricks(g, 8, 48, 96, 54, '#9a9da2', 12, 7);
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(8, 92, 96, 10);
        win(g, 20, 62, 14, 18, { lit: true, arch: true }); win(g, 78, 62, 14, 18, { lit: true, arch: true, shut: pick(o, '#3f5f8a', ['#a8452f', '#3f7f5a', '#c9852f']) });
        door(g, 46, 66, 20, 36, '#6a4326');
        bricks(g, 80, 6, 14, 36, '#8a8d92', 7, 5); rrect(g, 78, 4, 18, 5, 1, '#5a5d62', OUT, 1); smoke(g, 87, 4, t, hash(o.id || 5));
        tilesRoof(g, (g) => { g.moveTo(-2, 54); g.lineTo(56, 12); g.lineTo(114, 54); g.lineTo(104, 54); g.lineTo(56, 22); g.lineTo(8, 54); g.closePath(); g.moveTo(-2, 54); g.lineTo(56, 10); g.lineTo(114, 54); g.quadraticCurveTo(56, 46, -2, 54); g.closePath(); }, [-2, 10, 116, 46], pick(o, '#4e5a70', ['#8a4a3a', '#4a7a68', '#7a6a9a']), 5, 8);
        glow(g, 56, 84, 50, '#ffb84a', 0.1);
    };
    B.longhouse = (g, t, o) => {
        shadowBase(g, 4, 96, 144, 5);
        g.save(); g.beginPath(); g.rect(10, 44, 132, 52); g.clip(); g.fillStyle = lg(g, 10, 44, 10, 96, [[0, '#b58a54'], [1, '#6a4a2a']]); g.fillRect(10, 44, 132, 52);
        for (let i = 0; i < 17; i++) { g.strokeStyle = 'rgba(40,22,8,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(10 + i * 8, 44); g.lineTo(10 + i * 8, 96); g.stroke(); g.fillStyle = 'rgba(255,230,180,0.08)'; g.fillRect(11 + i * 8, 44, 2, 52); } g.restore();
        g.strokeStyle = OUT; g.lineWidth = 1.2; g.strokeRect(10, 44, 132, 52); beam(g, 8, 92, 136, 5);
        win(g, 24, 58, 14, 16, { lit: true, shut: pick(o, '#7a3a1e', ['#a83a3a', '#3f6fa8', '#c9852f']) }); win(g, 100, 58, 14, 16, { lit: true, shut: pick(o, '#7a3a1e', ['#a83a3a', '#3f6fa8', '#c9852f']) });
        door(g, 62, 56, 26, 40, '#5a3a1e', { double: true });
        [[62, 54], [88, 54]].forEach(([x, y]) => { rrect(g, x - 2, y - 2, 4, 8, 1, '#c8a050', OUT, 0.6); });
        thatch(g, (g) => { g.moveTo(-4, 50); g.lineTo(76, 10); g.lineTo(156, 50); g.quadraticCurveTo(76, 40, -4, 50); g.closePath(); }, [-4, 10, 160, 42], pick(o, '#c9a24c', ['#b5843f', '#9aa35a', '#a8764a']));
        g.strokeStyle = '#4a2f18'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-2, 49); g.lineTo(-8, 38); g.moveTo(154, 49); g.lineTo(160, 38); g.moveTo(76, 11); g.lineTo(70, 2); g.moveTo(76, 11); g.lineTo(82, 2); g.stroke();
        smoke(g, 76, 8, t, hash(o.id || 7)); glow(g, 76, 80, 60, '#ffb84a', 0.1);
    };
    B.manor = (g, t, o) => {
        shadowBase(g, 4, 150, 176, 6);
        // alas
        [[6, 84, 66], [112, 84, 66]].forEach(([x, y, w]) => { bricks(g, x, y + 36, w, 28, '#8d8f94', 12, 6); plaster(g, x, y, w, 38, '#f0e4c8'); beam(g, x - 2, y - 1, w + 4, 4); beam(g, x - 2, y + 35, w + 4, 4); win(g, x + 12, y + 8, 14, 20, { lit: true, shut: '#3f5f4a' }); win(g, x + w - 26, y + 8, 14, 20, { lit: true, shut: '#3f5f4a' }); });
        tilesRoof(g, (g) => { g.moveTo(0, 86); g.lineTo(38, 52); g.lineTo(78, 86); g.closePath(); }, [0, 52, 78, 34], pick(o, '#6a4a3a', ['#a8452f', '#3f6fa8', '#4f7a5a']), 5, 8);
        tilesRoof(g, (g) => { g.moveTo(106, 86); g.lineTo(146, 52); g.lineTo(184, 86); g.closePath(); }, [106, 52, 78, 34], pick(o, '#6a4a3a', ['#a8452f', '#3f6fa8', '#4f7a5a']), 5, 8);
        // corpo central com torre
        bricks(g, 66, 100, 52, 50, '#9a9da2', 12, 6); plaster(g, 66, 54, 52, 48, '#f4e8cc'); beam(g, 64, 52, 56, 4); beam(g, 64, 98, 56, 4);
        win(g, 74, 62, 12, 18, { lit: true, arch: true }); win(g, 98, 62, 12, 18, { lit: true, arch: true });
        // colunas e porta
        [72, 106].forEach(x => { rrect(g, x, 104, 6, 46, 2, lg(g, x, 0, x + 6, 0, [[0, '#f2eee4'], [1, '#aaa59a']]), OUT, 1); });
        door(g, 80, 108, 24, 42, '#5a3a22', { double: true });
        tilesRoof(g, (g) => { g.moveTo(58, 56); g.lineTo(92, 6); g.lineTo(126, 56); g.closePath(); }, [58, 6, 68, 50], pick(o, '#4e3a5a', ['#8a3428', '#2f4f7a', '#3a5f45']), 6, 9);
        win(g, 86, 26, 12, 14, { lit: true, arch: true });
        bricks(g, 140, 30, 14, 30, '#9a6a52', 7, 5); rrect(g, 138, 28, 18, 5, 1, '#6a4a3a', OUT, 1); smoke(g, 147, 28, t, hash(o.id || 9));
        flag(g, 92, 8, 16, 8, '#c0392b', t, 2); glow(g, 92, 120, 80, '#ffb84a', 0.1);
    };
    B.cabin = (g, t, o) => {
        shadowBase(g, 4, 80, 80, 4);
        g.save(); g.beginPath(); g.rect(10, 38, 68, 42); g.clip();
        for (let i = 0; i < 7; i++) { const y = 38 + i * 6.2; g.fillStyle = lg(g, 0, y, 0, y + 6.2, [[0, '#a8743a'], [1, '#6a4524']]); g.fillRect(10, y, 68, 6.2); g.strokeStyle = 'rgba(30,16,6,0.6)'; g.lineWidth = 1; g.strokeRect(10, y, 68, 6.2); ell(g, 10, y + 3, 3.4, 3.1, '#8a5a2c', OUT, 0.6); ell(g, 78, y + 3, 3.4, 3.1, '#8a5a2c', OUT, 0.6); }
        g.restore();
        win(g, 54, 50, 14, 14, { lit: true, shut: '#3f7f5a', box: true }); door(g, 22, 50, 18, 30, '#5a3a1e');
        // varanda
        rrect(g, 4, 74, 40, 6, 1, '#7a5430', OUT, 1); [8, 40].forEach(x => rrect(g, x, 50, 4, 28, 1, '#6a4326', OUT, 0.8));
        tilesRoof(g, (g) => { g.moveTo(-2, 42); g.lineTo(44, 8); g.lineTo(90, 42); g.lineTo(84, 42); g.lineTo(44, 16); g.lineTo(4, 42); g.closePath(); g.moveTo(-2, 42); g.lineTo(44, 7); g.lineTo(90, 42); g.quadraticCurveTo(44, 36, -2, 42); g.closePath(); }, [-2, 7, 92, 36], pick(o, '#7a5a3a', ['#8a4a34', '#4f7050', '#56687e']), 4, 10);
        bricks(g, 62, 10, 11, 26, '#8a6a52', 6, 5); rrect(g, 60, 8, 15, 4, 1, '#5a4a3a', OUT, 1); smoke(g, 67, 8, t, hash(o.id || 11));
    };
    B.tent = (g, t, o) => {
        shadowBase(g, 6, 65, 72, 3);
        g.beginPath(); g.moveTo(4, 64); g.lineTo(42, 4); g.lineTo(80, 64); g.closePath(); paint(g, lg(g, 4, 0, 80, 0, pick(o, [[0, '#c9b487'], [0.5, '#e8d8ac'], [1, '#a8946a']], [[[0, '#b8452f'], [0.5, '#e0644a'], [1, '#8a3020']], [[0, '#2f7a8a'], [0.5, '#4aa8b8'], [1, '#1f5a68']], [[0, '#c9852f'], [0.5, '#f0b04a'], [1, '#9a6420']]])), OUT, 1.6);
        g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(42, 4); g.lineTo(4 + i * 15, 64); g.stroke(); }
        g.beginPath(); g.moveTo(30, 64); g.lineTo(42, 24); g.lineTo(54, 64); g.closePath(); paint(g, '#1c1410', OUT, 1.2); g.beginPath(); g.moveTo(42, 24); g.lineTo(28, 66); g.lineTo(20, 64); g.closePath(); paint(g, pick(o, '#b39c70', ['#c95a42', '#3f94a4', '#dc9a3a']), OUT, 1); g.beginPath(); g.moveTo(42, 24); g.lineTo(56, 66); g.lineTo(64, 64); g.closePath(); paint(g, pick(o, '#a58e62', ['#a84432', '#34808f', '#c08430']), OUT, 1);
        g.strokeStyle = '#5a3a20'; g.lineWidth = 1; [[2, 66, -8], [82, 66, 8]].forEach(p => { g.beginPath(); g.moveTo(p[0] < 42 ? 8 : 76, 44); g.lineTo(p[0] + p[2], 66); g.stroke(); });
        flag(g, 42, 6, 12, 8, '#c0392b', t, 4);
    };

    function drawBuilding(ctx, o, t) {
        const cat = CAT().BUILDINGS; const style = (o.style && B[o.style]) ? o.style : 'cottage'; const d = cat[style] || { w: 104, h: 96 };
        const ow = o.w || d.w, oh = o.h || d.h; ctx.save(); ctx.translate(o.x, o.y); ctx.scale(ow / d.w, oh / d.h);
        try { B[style](ctx, t, o); } catch (e) { console.error('[art] prédio', style, e); }
        ctx.restore();
    }

    /* ============================================================
       DECORAÇÃO
       ============================================================ */
    const D = {};
    D.well = (g, t) => { ell(g, 22, 48, 20, 6, 'rgba(0,0,0,0.25)'); bricks(g, 6, 28, 32, 20, '#9a9a9f', 8, 6); ell(g, 22, 28, 16, 6, '#22384a', OUT, 1.2); ell(g, 22, 29, 12, 4, '#2f6ea8', null); limb(g, 8, 28, 8, 8, 3, '#5a3a20'); limb(g, 36, 28, 36, 8, 3, '#5a3a20'); tilesRoof(g, (g) => { g.moveTo(2, 12); g.lineTo(22, 0); g.lineTo(42, 12); g.closePath(); }, [2, 0, 40, 12], '#8a4a2a', 4, 6); limb(g, 22, 10, 22, 26 + sin(t * 2) * 1, 1, '#c9a25a'); rrect(g, 19, 24 + sin(t * 2), 6, 6, 1, '#8a5a30', OUT, 0.7); };
    D.fountain = (g, t) => {
        ell(g, 42, 68, 38, 8, 'rgba(0,0,0,0.25)'); ell(g, 42, 58, 38, 14, '#8f939a', OUT, 1.4); ell(g, 42, 56, 33, 11, '#3f86c0', null); ell(g, 42, 56, 33, 11, lg(g, 20, 45, 64, 67, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(0,0,40,0.25)']]), null);
        rrect(g, 36, 30, 12, 26, 2, '#a8acb2', OUT, 1.2); ell(g, 42, 30, 14, 5, '#8f939a', OUT, 1.2); ell(g, 42, 29, 11, 3.4, '#5aa0d8', null);
        for (let i = 0; i < 9; i++) { const p = (t * 0.9 + i / 9) % 1, a = (i / 9) * TAU; const x = 42 + cos(a) * 20 * p, y = 28 - sin(p * PI) * 20 + 22 * p * p; ell(g, x, y, 1.6, 1.6, 'rgba(210,235,255,' + (0.9 * (1 - p * 0.5)) + ')'); }
        for (let i = 0; i < 3; i++) { const p = (t * 0.5 + i / 3) % 1; g.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - p)) + ')'; g.lineWidth = 1; g.beginPath(); g.ellipse(42, 56, 8 + p * 24, 3 + p * 7, 0, 0, TAU); g.stroke(); }
    };
    D.barrel = (g) => { ell(g, 13, 30, 12, 3, 'rgba(0,0,0,0.25)'); g.beginPath(); g.moveTo(3, 6); g.quadraticCurveTo(-1, 18, 3, 30); g.lineTo(23, 30); g.quadraticCurveTo(27, 18, 23, 6); g.closePath(); paint(g, lg(g, 0, 0, 26, 0, [[0, '#b07a42'], [0.5, '#c9944e'], [1, '#6a4420']]), OUT, 1.3); ell(g, 13, 6, 10, 3.2, '#d0a066', OUT, 1); g.strokeStyle = '#2a2a2e'; g.lineWidth = 1.6; [10, 20].forEach(y => { g.beginPath(); g.moveTo(1, y); g.lineTo(25, y); g.stroke(); }); };
    D.crates = (g) => { ell(g, 22, 36, 21, 4, 'rgba(0,0,0,0.25)'); const bx = (x, y, s) => { rrect(g, x, y, s, s, 1.4, lg(g, x, y, x + s, y + s, [[0, '#c9944e'], [1, '#7a5228']]), OUT, 1.2); g.strokeStyle = '#5a3a1a'; g.lineWidth = 1.4; g.strokeRect(x + 2, y + 2, s - 4, s - 4); g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + s - 2, y + s - 2); g.stroke(); }; bx(3, 18, 20); bx(23, 20, 18); bx(12, 4, 18); };
    D.haystack = (g) => { ell(g, 26, 44, 24, 4, 'rgba(0,0,0,0.25)'); g.beginPath(); g.moveTo(2, 44); g.quadraticCurveTo(0, 14, 26, 4); g.quadraticCurveTo(52, 14, 50, 44); g.closePath(); paint(g, lg(g, 0, 4, 0, 44, [[0, '#f0d270'], [1, '#b8902a']]), OUT, 1.3); g.strokeStyle = 'rgba(120,80,10,0.55)'; g.lineWidth = 1; for (let i = 0; i < 26; i++) { const x = 6 + hash(i) * 40, y = 10 + hash(i + 9) * 32; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 5); g.stroke(); } g.strokeStyle = '#6a4a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 30); g.quadraticCurveTo(26, 34, 48, 30); g.stroke(); };
    D.lamp = (g, t) => { ell(g, 8, 58, 6, 2, 'rgba(0,0,0,0.25)'); limb(g, 8, 58, 8, 14, 3, '#2a2a30'); rrect(g, 3, 4, 10, 12, 2, '#2a2a30', OUT, 1); rrect(g, 4.6, 6, 6.8, 8, 1, '#ffd98a', null); tri(g, 2, 5, 8, -1, 14, 5, '#2a2a30', OUT, 1); glow(g, 8, 10, 30, '#ffb84a', 0.4 + sin(t * 7 + 1) * 0.05); ell(g, 8, 10, 3, 3.6, '#fff6c8', null); };
    D.sign = (g) => { ell(g, 15, 38, 9, 2.4, 'rgba(0,0,0,0.25)'); limb(g, 15, 38, 15, 8, 3.4, '#5a3a20'); poly(g, [3, 6, 22, 6, 28, 12, 22, 18, 3, 18], lg(g, 0, 6, 0, 18, [[0, '#c9994e'], [1, '#8a6a34']]), OUT, 1.2); g.strokeStyle = '#4a2f18'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, 10); g.lineTo(18, 10); g.moveTo(6, 14); g.lineTo(15, 14); g.stroke(); poly(g, [8, 22, 24, 22, 28, 26, 24, 30, 8, 30], '#b48a46', OUT, 1); };
    D.fence_h = (g) => { for (let i = 0; i < 8; i++) { const x = 3 + i * 10; g.beginPath(); g.moveTo(x, 24); g.lineTo(x, 8); g.lineTo(x + 3.5, 4); g.lineTo(x + 7, 8); g.lineTo(x + 7, 24); g.closePath(); paint(g, lg(g, x, 0, x + 7, 0, [[0, '#c9a066'], [1, '#8a6034']]), OUT, 1); } beam(g, 0, 11, 80, 4); beam(g, 0, 19, 80, 3.4); };
    D.fence_v = (g) => { for (let i = 0; i < 8; i++) { const y = 2 + i * 10; g.beginPath(); rrect(g, 1, y, 12, 8, 1.4, lg(g, 0, y, 0, y + 8, [[0, '#c9a066'], [1, '#8a6034']]), OUT, 1); } beam(g, 5, 0, 4, 80); };
    D.wall_h = (g) => { ell(g, 48, 33, 46, 3, 'rgba(0,0,0,0.25)'); bricks(g, 0, 8, 96, 26, '#a5a29a', 12, 7); rrect(g, -1, 4, 98, 7, 2, '#b9b6ad', OUT, 1.2); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, 5, 96, 2); };
    D.wall_v = (g) => { bricks(g, 2, 8, 18, 88, '#a5a29a', 9, 7); rrect(g, 0, 4, 22, 8, 2, '#b9b6ad', OUT, 1.2); ell(g, 11, 96, 10, 2.4, 'rgba(0,0,0,0.25)'); };
    D.flowers = (g, t, o) => { const cols = [['#ff6b8a', '#ffd54a'], ['#c66bff', '#fff'], ['#ffd54a', '#ff8a3a'], ['#f4f4f4', '#ffd54a']]; const c = cols[Math.floor(hash((o.id || 1) * 2.1) * cols.length)]; for (let i = 0; i < 7; i++) { const x = 3 + hash(i * 2 + (o.id || 1)) * 24, y = 8 + hash(i * 3 + 1) * 12, sw = sin(t * 1.6 + i) * 1; g.strokeStyle = '#2f8a3a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 8); g.lineTo(x + sw, y); g.stroke(); for (let k = 0; k < 5; k++) { const a = k * TAU / 5; ell(g, x + sw + cos(a) * 2, y + sin(a) * 2, 1.7, 1.7, c[0], null); } ell(g, x + sw, y, 1.2, 1.2, c[1], null); } };
    D.bush = (g, t) => { ell(g, 18, 26, 17, 3, 'rgba(0,0,0,0.25)'); [[10, 16, 10], [24, 15, 11], [17, 10, 10], [17, 19, 11]].forEach((b, i) => ell(g, b[0], b[1], b[2], b[2] * 0.85, rg(g, b[0] - 3, b[1] - 3, 1, b[2], [[0, '#4fbf5a'], [1, '#1f6a2c']]), OUT, 1)); [[9, 15], [22, 12], [16, 20], [26, 19]].forEach((p, i) => ell(g, p[0], p[1], 1.8, 1.8, '#e0384a', null)); };
    D.stump = (g) => { ell(g, 13, 20, 12, 3, 'rgba(0,0,0,0.25)'); g.beginPath(); g.moveTo(3, 20); g.quadraticCurveTo(2, 10, 4, 8); g.lineTo(22, 8); g.quadraticCurveTo(24, 10, 23, 20); g.closePath(); paint(g, lg(g, 0, 0, 26, 0, [[0, '#8a5a30'], [1, '#4a2f18']]), OUT, 1.2); ell(g, 13, 8, 10, 4, '#c9a066', OUT, 1); ell(g, 13, 8, 6, 2.4, null, '#a07a44', 0.8); ell(g, 13, 8, 3, 1.2, null, '#a07a44', 0.8); };
    D.statue = (g) => { ell(g, 20, 72, 18, 3, 'rgba(0,0,0,0.25)'); rrect(g, 4, 58, 32, 14, 2, '#8a8d92', OUT, 1.3); rrect(g, 8, 52, 24, 8, 2, '#a5a8ad', OUT, 1.1); g.beginPath(); g.moveTo(14, 52); g.lineTo(12, 30); g.lineTo(16, 22); g.lineTo(24, 22); g.lineTo(28, 30); g.lineTo(26, 52); g.closePath(); paint(g, lg(g, 10, 0, 30, 0, [[0, '#c9ccd2'], [1, '#7c8088']]), OUT, 1.2); ell(g, 20, 16, 6, 6.4, '#b9bcc2', OUT, 1.1); rrect(g, 14, 8, 12, 8, 3, '#9a9da4', OUT, 1); g.fillStyle = '#5a5d64'; g.fillRect(16, 14, 8, 1.6); limb(g, 30, 28, 34, 50, 2.6, '#c0c3c9'); limb(g, 34, 6, 34, 50, 2, '#8a8d92'); tri(g, 31.6, 8, 34, 0, 36.4, 8, '#dfe2e6', OUT, 0.7); g.beginPath(); g.arc(10, 38, 8, -1.2, 1.4); g.strokeStyle = OUT; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = '#b0b3b9'; g.lineWidth = 2; g.stroke(); };
    D.gravestone = (g) => { ell(g, 13, 32, 11, 2.4, 'rgba(0,0,0,0.25)'); g.beginPath(); g.moveTo(3, 32); g.lineTo(3, 12); g.quadraticCurveTo(13, -2, 23, 12); g.lineTo(23, 32); g.closePath(); paint(g, lg(g, 3, 0, 23, 0, [[0, '#b0b3b8'], [1, '#6a6d74']]), OUT, 1.2); g.strokeStyle = '#4a4d54'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(13, 8); g.lineTo(13, 20); g.moveTo(9, 12); g.lineTo(17, 12); g.stroke(); ell(g, 6, 30, 5, 2, '#3f7a3a', null); };
    D.banner = (g, t, o) => { ell(g, 12, 62, 8, 2, 'rgba(0,0,0,0.25)'); limb(g, 12, 62, 12, 4, 3, '#4a2f18'); limb(g, 2, 6, 22, 6, 2.4, '#4a2f18'); g.beginPath(); g.moveTo(4, 7); for (let i = 0; i <= 5; i++) g.lineTo(4 + i * 3.2, 7 + sin(t * 2 + i * 0.6) * 0.8); g.lineTo(20, 46); g.lineTo(12, 40 + sin(t * 2) * 1); g.lineTo(4, 46); g.closePath(); paint(g, lg(g, 0, 7, 0, 46, [[0, '#c0392b'], [1, '#7a1f16']]), OUT, 1); ell(g, 12, 22, 4, 4, '#e8c04a', OUT, 0.7); tri(g, 12, 14, 14, 20, 10, 20, '#e8c04a', null); };
    D.cart = (g) => { ell(g, 33, 44, 32, 4, 'rgba(0,0,0,0.25)'); g.beginPath(); g.moveTo(8, 14); g.lineTo(58, 14); g.lineTo(54, 34); g.lineTo(12, 34); g.closePath(); paint(g, lg(g, 0, 14, 0, 34, [[0, '#b58a4a'], [1, '#6a4a22']]), OUT, 1.3); g.strokeStyle = '#4a2f18'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(8 + i * 10, 14); g.lineTo(12 + i * 9.4, 34); g.stroke(); } [[4, 2], [8, 3]].forEach(() => { }); [[16, 8], [30, 6], [44, 8]].forEach(p => ell(g, p[0], p[1], 6, 5, '#e6c46a', OUT, 0.8)); ell(g, 22, 40, 11, 11, '#5a3a1a', OUT, 1.4); ell(g, 22, 40, 4, 4, '#c9a066', OUT, 0.8); for (let i = 0; i < 6; i++) { const a = i * PI / 3; limb(g, 22, 40, 22 + cos(a) * 10, 40 + sin(a) * 10, 1.2, '#3a2412', false); } limb(g, 4, 30, 14, 26, 3, '#5a3a20'); limb(g, 4, 36, 14, 30, 3, '#5a3a20'); };
    D.campfire = (g, t) => { [[6, 20, -0.4], [22, 20, 0.4], [14, 22, 0]].forEach(l => { g.save(); g.translate(l[0], l[1]); g.rotate(l[2]); rrect(g, -8, -2.4, 16, 5, 2, '#6a4326', OUT, 0.9); g.restore(); }); for (let i = 0; i < 6; i++) { const p = ((t * 1.4 + i / 6) % 1); ell(g, 14 + sin(t * 3 + i * 2) * 3 * p, 18 - p * 14, 2.6 * (1 - p) + 1, 3.6 * (1 - p) + 1, p < 0.4 ? '#ffd24a' : '#ff6a1a', null); } glow(g, 14, 16, 30, '#ff8a3a', 0.4 + sin(t * 8) * 0.05); };
    D.bones = (g) => { limb(g, 6, 14, 22, 8, 3, '#e8e2cf'); limb(g, 8, 8, 20, 16, 3, '#d6cfb8'); ell(g, 6, 14, 2.2, 2.2, '#e8e2cf', OUT, 0.6); ell(g, 22, 8, 2.2, 2.2, '#e8e2cf', OUT, 0.6); ell(g, 30, 12, 7, 6, '#efe9d6', OUT, 1); g.fillStyle = '#2a2018'; g.fillRect(27, 10, 2.6, 3); g.fillRect(31.4, 10, 2.6, 3); g.fillRect(29.6, 14, 1.6, 2); };
    D.crystal = (g, t) => { glow(g, 15, 30, 40 + sin(t * 2) * 4, '#6ec8ff', 0.4); ell(g, 15, 44, 12, 3, 'rgba(0,0,0,0.25)'); [[15, 42, 8, 34, '#6ec8ff'], [6, 42, 5, 20, '#9ad8ff'], [24, 42, 5, 24, '#3aa0e8']].forEach(c => { g.beginPath(); g.moveTo(c[0] - c[2], c[1]); g.lineTo(c[0] - c[2] * 0.6, c[1] - c[3] * 0.8); g.lineTo(c[0], c[1] - c[3]); g.lineTo(c[0] + c[2] * 0.6, c[1] - c[3] * 0.8); g.lineTo(c[0] + c[2], c[1]); g.closePath(); paint(g, lg(g, c[0] - c[2], 0, c[0] + c[2], 0, [[0, '#ffffff'], [0.4, c[4]], [1, shade(c[4], -0.4)]]), OUT, 1.1); }); ell(g, 13, 14, 1.6, 4, 'rgba(255,255,255,0.8)', null, 0, 0.3); };
    D.mushrooms = (g) => { [[8, 16, 6], [18, 14, 4.4], [13, 18, 3.4]].forEach((m, i) => { g.fillStyle = '#f0e6c8'; g.fillRect(m[0] - 1.2, m[1] - 2, 2.4, 5); g.beginPath(); g.ellipse(m[0], m[1] - 2, m[2], m[2] * 0.7, 0, PI, 0); g.closePath(); paint(g, i === 1 ? '#c66bff' : '#d8483a', OUT, 0.9); g.fillStyle = '#fff'; g.fillRect(m[0] - 2, m[1] - 4, 1.4, 1.4); g.fillRect(m[0] + 1, m[1] - 3, 1.2, 1.2); }); };
    D.lily = (g, t) => { for (let i = 0; i < 2; i++) { const x = 10 + i * 14, y = 12 + sin(t * 1.4 + i) * 0.8; g.beginPath(); g.ellipse(x, y, 9, 4.6, 0, 0.3, TAU - 0.3); g.lineTo(x, y); g.closePath(); paint(g, '#3f9a4a', OUT, 0.9); } for (let k = 0; k < 6; k++) { const a = k * TAU / 6; ell(g, 17 + cos(a) * 3, 9 + sin(a) * 1.6, 2, 1.4, '#ff9ac0', null); } ell(g, 17, 9, 1.4, 1, '#ffe36a', null); };

    function drawDecor(ctx, o, t) {
        const cat = CAT().DECOR; const d = cat[o.kind]; const fn = D[o.kind]; if (!d || !fn) { ctx.fillStyle = '#888'; ctx.fillRect(o.x, o.y, o.w || 20, o.h || 20); return; }
        const ow = o.w || d.w, oh = o.h || d.h; ctx.save(); ctx.translate(o.x, o.y); ctx.scale(ow / d.w, oh / d.h);
        try { fn(ctx, t, o); } catch (e) { console.error('[art] decor', o.kind, e); } ctx.restore();
    }
    /* hitbox por estilo/decoração (frações do tamanho) */
    function hitboxFor(o) {
        const c = CAT();
        if (o.type === 'house') { const d = c.BUILDINGS[o.style || 'cottage'] || c.BUILDINGS.cottage; const f = (d && d.foot) || [0, 0.65, 1, 1]; const w = o.w || d.w, h = o.h || d.h; return { x: o.x + w * f[0], y: o.y + h * f[1], w: w * (f[2] - f[0]), h: h * (f[3] - f[1]) }; }
        if (o.type === 'decor') { const d = c.DECOR[o.kind]; if (!d || !d.solid) return null; const f = d.foot || [0, 0, 1, 1]; const w = o.w || d.w, h = o.h || d.h; return { x: o.x + w * f[0], y: o.y + h * f[1], w: w * (f[2] - f[0]), h: h * (f[3] - f[1]) }; }
        return null;
    }

    /* ============================================================
       TERRENO (chão, caminhos, água)
       ============================================================ */
    const _pat = {}, _bg = {};
    const pxG = () => (root.PX && root.PX.Ground && root.PX.on && root.PX.on()) ? root.PX.Ground : null;
    const pxPost = (c) => { const pg = pxG(); if (pg) { try { pg.post(c); } catch (e) { } } return c; };
    function tileCanvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
    function patternOf(ctx, name, base) {
        const pg = pxG(), key = (pg ? 'px|' : '') + name + base; if (_pat[key]) return _pat[key];
        if (pg) { try { return (_pat[key] = ctx.createPattern(pg.tile(name, base), 'repeat')); } catch (e) { } }   // chão em pixel art (pixelground.js)
        const S = 64, c = tileCanvas(S), g = c.getContext('2d');
        g.fillStyle = base; g.fillRect(0, 0, S, S);
        const rnd = (i) => hash(i * 12.9898 + name.length * 7.3 + base.length);
        if (name === 'dirt') { for (let i = 0; i < 90; i++) { g.fillStyle = rnd(i) > 0.5 ? 'rgba(255,220,170,0.10)' : 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(rnd(i + 200) * S, rnd(i + 400) * S, 1 + rnd(i + 9) * 3, 0.8 + rnd(i + 7) * 1.6, rnd(i) * 3, 0, TAU); g.fill(); } for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(150,120,90,0.65)'; g.beginPath(); g.ellipse(rnd(i + 900) * S, rnd(i + 950) * S, 1.6, 1.1, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(rnd(i + 900) * S - 1, rnd(i + 950) * S + 0.6, 3, 1); } }
        else if (name === 'stone') { const cw = 16; for (let r = 0; r < 4; r++) for (let cc = 0; cc < 4; cc++) { const x = cc * cw + (r % 2) * 8, y = r * cw; const v = rnd(r * 9 + cc) * 0.2 - 0.1; g.fillStyle = v > 0 ? 'rgba(255,255,255,' + v + ')' : 'rgba(0,0,0,' + (-v) + ')'; g.beginPath(); g.roundRect ? g.roundRect(x + 1, y + 1, cw - 2, cw - 2, 4) : g.rect(x + 1, y + 1, cw - 2, cw - 2); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.32)'; g.lineWidth = 1; g.stroke(); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 2.5, y + 2.5, cw - 7, 1.4); } for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.moveTo(rnd(i) * S, rnd(i + 5) * S); g.lineTo(rnd(i) * S + 5, rnd(i + 5) * S + 3); g.stroke(); } }
        else if (name === 'water') { g.fillStyle = '#3489c8'; g.fillRect(0, 0, S, S); for (let i = 0; i < 9; i++) { const bx = rnd(i + 40) * S, by = rnd(i + 60) * S, br = 9 + rnd(i + 80) * 14, lt = rnd(i + 20) > 0.5; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const rg2 = g.createRadialGradient(bx + ox, by + oy, 0, bx + ox, by + oy, br); rg2.addColorStop(0, lt ? 'rgba(120,190,240,0.20)' : 'rgba(10,60,130,0.20)'); rg2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg2; g.fillRect(bx + ox - br, by + oy - br, br * 2, br * 2); } } for (let i = 0; i < 26; i++) { g.strokeStyle = rnd(i) > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,30,80,0.14)'; g.lineWidth = 1.4; g.beginPath(); const x = rnd(i + 3) * S, y = rnd(i + 11) * S; g.moveTo(x, y); g.quadraticCurveTo(x + 5, y - 2, x + 10, y); g.stroke(); } }
        else if (name === 'ground') { for (let i = 0; i < 70; i++) { g.fillStyle = rnd(i) > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)'; g.beginPath(); g.ellipse(rnd(i + 200) * S, rnd(i + 400) * S, 1.5 + rnd(i + 9) * 4, 1 + rnd(i + 7) * 2.4, rnd(i + 3) * 3, 0, 6.3); g.fill(); } for (let i = 0; i < 14; i++) { g.fillStyle = rnd(i + 50) > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)'; g.fillRect(rnd(i + 600) * S, rnd(i + 700) * S, 1.6, 1.2); } }
        else if (name === 'grass') { for (let i = 0; i < 160; i++) { const x = rnd(i) * S, y = rnd(i + 3) * S, l = 3 + rnd(i + 5) * 5; g.strokeStyle = rnd(i + 8) > 0.5 ? 'rgba(160,255,140,0.22)' : 'rgba(0,50,10,0.24)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd(i + 2) - 0.5) * 3, y - l); g.stroke(); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.beginPath(); g.arc(rnd(i + 70) * S, rnd(i + 80) * S, 3 + rnd(i) * 4, 0, TAU); g.fill(); } }
        return (_pat[key] = ctx.createPattern(c, 'repeat'));
    }
    const PAINT_KIND = { '#5c4033': 'dirt', '#7f8c8d': 'stone', '#27ae60': 'grass', '#3498db': 'water' };
    const PAINT_BASE = { dirt: '#7a5a3e', stone: '#8d9296', grass: '#2f8a3a', water: '#3489c8' };
    let _adj = { key: '', map: null };
    function paintAdjacency(cur) {   // marca lados expostos de cada tile de pintura (para bordas/costa)
        let sum = 0, n = 0; for (const o of cur) if (o && o.type === 'paint') { sum += o.x * 3 + o.y * 7 + (o.w || 0) + (o.h || 0); n++; }
        const key = n + ':' + sum; if (_adj.key === key && _adj.cur === cur) return; _adj = { key, cur };
        const cells = {}; const G = 20;
        for (const o of cur) { if (!o || o.type !== 'paint') continue; const k = PAINT_KIND[o.color] || 'x'; for (let x = Math.floor(o.x / G); x <= Math.floor((o.x + (o.w || 40) - 1) / G); x++) for (let y = Math.floor(o.y / G); y <= Math.floor((o.y + (o.h || 40) - 1) / G); y++) { (cells[x + ',' + y] = cells[x + ',' + y] || {})[k] = 1; } }
        const has = (px, py, k) => { const c = cells[Math.floor(px / G) + ',' + Math.floor(py / G)]; return !!(c && c[k]); };
        for (const o of cur) { if (!o || o.type !== 'paint') continue; const k = PAINT_KIND[o.color] || 'x', w = o.w || 40, h = o.h || 40; let m = 0; const step = 20;
            let top = 0, bot = 0, lef = 0, rig = 0;
            for (let x = o.x + 2; x < o.x + w; x += step) { if (!has(x, o.y - 3, k)) top++; if (!has(x, o.y + h + 3, k)) bot++; }
            for (let y = o.y + 2; y < o.y + h; y += step) { if (!has(o.x - 3, y, k)) lef++; if (!has(o.x + w + 3, y, k)) rig++; }
            o._edge = { t: top > 0, b: bot > 0, l: lef > 0, r: rig > 0 };
            if (k === 'water') { const X = o.x, Y = o.y, XR = o.x + w, YB = o.y + h;   // cantos convexos da união de água ficam arredondados
                o._cr = [!has(X - 3, Y - 3, k) && !has(X - 3, Y + 3, k) && !has(X + 3, Y - 3, k), !has(XR + 3, Y - 3, k) && !has(XR + 3, Y + 3, k) && !has(XR - 3, Y - 3, k), !has(XR + 3, YB + 3, k) && !has(XR + 3, YB - 3, k) && !has(XR - 3, YB + 3, k), !has(X - 3, YB + 3, k) && !has(X - 3, YB - 3, k) && !has(X + 3, YB + 3, k)]; } }
    }
    function drawPaint(ctx, o, t, baked) {   // baked = desenho estático para o cache (sem ondinhas animadas; elas são desenhadas ao vivo por cima)
        const ow = o.w || 40, oh = o.h || 40; const kind = PAINT_KIND[o.color]; const e = o._edge || {};
        if (!kind) { ctx.fillStyle = o.color || '#888'; ctx.fillRect(o.x, o.y, ow, oh); return; }
        const x = o.x, y = o.y;
        const cr = kind === 'water' && o._cr ? o._cr : null, R = Math.min(26, ow / 2, oh / 2);
        const rpath = () => { ctx.beginPath(); ctx.moveTo(x + (cr[0] ? R : 0), y); ctx.lineTo(x + ow - (cr[1] ? R : 0), y); if (cr[1]) ctx.arcTo(x + ow, y, x + ow, y + R, R); ctx.lineTo(x + ow, y + oh - (cr[2] ? R : 0)); if (cr[2]) ctx.arcTo(x + ow, y + oh, x + ow - R, y + oh, R); ctx.lineTo(x + (cr[3] ? R : 0), y + oh); if (cr[3]) ctx.arcTo(x, y + oh, x, y + oh - R, R); ctx.lineTo(x, y + (cr[0] ? R : 0)); if (cr[0]) ctx.arcTo(x, y, x + R, y, R); ctx.closePath(); };
        if (cr && cr.some(Boolean)) { ctx.save(); rpath(); ctx.clip(); ctx.fillStyle = patternOf(ctx, kind, PAINT_BASE[kind]); ctx.fillRect(x, y, ow, oh); ctx.restore(); }
        else { ctx.fillStyle = patternOf(ctx, kind, PAINT_BASE[kind]); ctx.fillRect(x, y, ow, oh); }
        if (kind === 'water') {
            ctx.save(); if (cr && cr.some(Boolean)) rpath(); else { ctx.beginPath(); ctx.rect(x, y, ow, oh); } ctx.clip();
            if (!baked) for (let i = 0; i < Math.max(2, ow * oh / 700); i++) { const px = x + hash(i * 3 + x) * ow, py = y + hash(i * 5 + y) * oh, ph = t * 1.2 + i * 1.7; ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + 0.16 * sin(ph)) + ')'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(px - 6 + sin(ph) * 3, py); ctx.quadraticCurveTo(px, py - 2.4, px + 6 + sin(ph) * 3, py); ctx.stroke(); }
            const shore = (x0, y0, x1, y1, nx, ny) => { const g2 = ctx.createLinearGradient(x0, y0, x0 + nx * 12, y0 + ny * 12); g2.addColorStop(0, 'rgba(205,240,255,0.75)'); g2.addColorStop(1, 'rgba(205,240,255,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 + nx * (8 + sin(t * 2 + x0 * 0.1) * 3), y1 + ny * (8 + sin(t * 2 + x0 * 0.1) * 3)); ctx.lineTo(x0 + nx * (8 + sin(t * 2 + x1 * 0.1) * 3), y0 + ny * (8 + sin(t * 2 + x1 * 0.1) * 3)); ctx.closePath(); ctx.fill(); };
            if (e.t) shore(x, y, x + ow, y, 0, 1); if (e.b) shore(x, y + oh, x + ow, y + oh, 0, -1); if (e.l) shore(x, y, x, y + oh, 1, 0); if (e.r) shore(x + ow, y, x + ow, y + oh, -1, 0);
            ctx.restore();
            ctx.strokeStyle = 'rgba(30,60,30,0.45)'; ctx.lineWidth = 3; ctx.beginPath();
            const c0 = cr ? cr[0] * R : 0, c1 = cr ? cr[1] * R : 0, c2 = cr ? cr[2] * R : 0, c3 = cr ? cr[3] * R : 0;
            if (e.t) { ctx.moveTo(x + c0, y); ctx.lineTo(x + ow - c1, y); } if (e.b) { ctx.moveTo(x + c3, y + oh); ctx.lineTo(x + ow - c2, y + oh); } if (e.l) { ctx.moveTo(x, y + c0); ctx.lineTo(x, y + oh - c3); } if (e.r) { ctx.moveTo(x + ow, y + c1); ctx.lineTo(x + ow, y + oh - c2); }
            if (cr) { if (cr[0]) { ctx.moveTo(x, y + R); ctx.arcTo(x, y, x + R, y, R); } if (cr[1]) { ctx.moveTo(x + ow - R, y); ctx.arcTo(x + ow, y, x + ow, y + R, R); } if (cr[2]) { ctx.moveTo(x + ow, y + oh - R); ctx.arcTo(x + ow, y + oh, x + ow - R, y + oh, R); } if (cr[3]) { ctx.moveTo(x + R, y + oh); ctx.arcTo(x, y + oh, x, y + oh - R, R); } }
            ctx.stroke();
        } else {
            const dark = kind === 'stone' ? 'rgba(0,0,0,0.35)' : 'rgba(30,15,5,0.30)';
            const edge = (x0, y0, x1, y1, nx, ny) => { const g2 = ctx.createLinearGradient(x0, y0, x0 + nx * 7, y0 + ny * 7); g2.addColorStop(0, dark); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 + nx * 7, y1 + ny * 7); ctx.lineTo(x0 + nx * 7, y0 + ny * 7); ctx.closePath(); ctx.fill(); };
            ctx.save(); ctx.beginPath(); ctx.rect(x, y, ow, oh); ctx.clip();
            if (e.t) edge(x, y, x + ow, y, 0, 1); if (e.b) edge(x, y + oh, x + ow, y + oh, 0, -1); if (e.l) edge(x, y, x, y + oh, 1, 0); if (e.r) edge(x + ow, y, x + ow, y + oh, -1, 0);
            ctx.restore();
            // tufos de grama nas bordas expostas
            ctx.strokeStyle = 'rgba(70,150,60,0.9)'; ctx.lineWidth = 1.3;
            const tuft = (px, py) => { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 1.6, py - 4); ctx.moveTo(px, py); ctx.lineTo(px + 0.4, py - 5); ctx.moveTo(px, py); ctx.lineTo(px + 2, py - 3.4); ctx.stroke(); };
            if (kind !== 'grass') { if (e.t) for (let px = x + 3; px < x + ow; px += 9) if (hash(px * 1.3 + y) > 0.45) tuft(px + hash(px) * 3, y + 1); if (e.b) for (let px = x + 3; px < x + ow; px += 9) if (hash(px * 1.7 + y) > 0.55) tuft(px + hash(px) * 3, y + oh + 3); }
        }
    }
    /* ============================================================
       ÁGUA: grade de tiles (colisão dos bichos) e desenho submerso
       ============================================================ */
    const WCELL = 10, _wg = { map: null, key: '', t: 0, any: false, cols: 0, rows: 0, g: null };
    function waterGrid(m) {
        const now = performance.now(), cur = m.entities || [];
        if (_wg.map === m && now - _wg.t < 1000) return _wg;
        let sum = 0, n = 0; for (const o of cur) if (o && o.type === 'paint') { sum += o.x * 3 + o.y * 7 + (o.w || 0) + (o.h || 0) + (PAINT_KIND[o.color] === 'water' ? 1e6 : 0); n++; }
        const W = m.width || 800, H = m.height || 600, key = (m.id || '') + ':' + n + ':' + sum + ':' + W + 'x' + H; _wg.t = now;
        if (_wg.map === m && _wg.key === key) return _wg;
        const cols = Math.ceil(W / WCELL), rows = Math.ceil(H / WCELL), g = new Uint8Array(cols * rows); let any = false;
        /* vale o que aparece na tela (terrain.js): grama por baixo da água, terra e pedra sempre por cima, cor livre na ordem do mapa. Sem isso, num cais de terra
           guardado antes da água, o jogador aparecia afundado em chão seco */
        const kindOf = (o) => (A.FLOORS && A.FLOORS[o.color] ? 'piso' : PAINT_KIND[o.color]), late = A.terrainTile ? cur.filter((o) => o && o.type === 'paint' && /^(dirt|stone|piso)$/.test(kindOf(o) || '')) : [];
        for (const o of late.length ? cur.concat(late) : cur) {
            if (!o || o.type !== 'paint') continue; const kd = kindOf(o), wt = kd === 'water' ? 1 : 0; if (wt) any = true; else if (kd === 'grass' && A.terrainTile) continue;
            const x0 = max(0, Math.floor(o.x / WCELL)), x1 = min(cols - 1, Math.floor((o.x + (o.w || 40) - 1) / WCELL)), y0 = max(0, Math.floor(o.y / WCELL)), y1 = min(rows - 1, Math.floor((o.y + (o.h || 40) - 1) / WCELL));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * cols + x] = wt;
        }
        _wg.map = m; _wg.key = key; _wg.any = any; _wg.cols = cols; _wg.rows = rows; _wg.g = g; return _wg;
    }
    function isWater(m, x, y) { if (!m) return false; const w = waterGrid(m); if (!w.any) return false; const cx = Math.floor(x / WCELL), cy = Math.floor(y / WCELL); if (cx < 0 || cy < 0 || cx >= w.cols || cy >= w.rows) return false; return w.g[cy * w.cols + cx] === 1; }
    /* PONTES E PÍERES: chão pintado (pedra, terra, tábua...) com água dos dois lados, a até DECK_MAX de distância um do outro.
       Sai do próprio desenho do mapa: ponte nova feita no editor já vale, sem marcar nada. */
    const DECK_MAX = 300, _dg = { g: null, d: null, any: false };
    function deckGrid(m) {
        const w = waterGrid(m); if (_dg.g === w.g && _dg.d) return _dg;
        const { cols, rows, g } = w, d = new Uint8Array(cols * rows), lim = DECK_MAX / WCELL; _dg.g = g; _dg.d = d; _dg.any = false;
        if (!w.any) return _dg;
        const painted = new Uint8Array(cols * rows);
        for (const o of m.entities || []) {
            if (!o || o.type !== 'paint') continue;
            const x0 = max(0, Math.floor(o.x / WCELL)), x1 = min(cols - 1, Math.floor((o.x + (o.w || 40) - 1) / WCELL)), y0 = max(0, Math.floor(o.y / WCELL)), y1 = min(rows - 1, Math.floor((o.y + (o.h || 40) - 1) / WCELL));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) painted[y * cols + x] = 1;
        }
        const scan = (n, len, at) => {   // em cada linha/coluna: trecho seco e todo pintado entre duas células de água
            for (let a = 0; a < n; a++) { let last = -1; for (let b = 0; b < len; b++) { const i = at(a, b); if (g[i]) { if (last >= 0 && b - last > 1 && b - last - 1 <= lim) { for (let k = last + 1; k < b; k++) d[at(a, k)] = 1; _dg.any = true; } last = b; } else if (!painted[i]) last = -1; } }
        };
        scan(rows, cols, (a, b) => a * cols + b); scan(cols, rows, (a, b) => b * cols + a);
        // cercado de água por todos os lados é ilha, não ponte: solta (senão quem subisse nela não saía mais)
        if (_dg.any) {
            const seen = new Uint8Array(cols * rows); _dg.any = false;
            for (let s = 0; s < d.length; s++) {
                if (!d[s] || seen[s]) continue; const part = [s]; let land = false; seen[s] = 1;
                for (let q = 0; q < part.length; q++) {
                    const c = part[q], x = c % cols, y = (c / cols) | 0; if (!x || !y || x === cols - 1 || y === rows - 1) land = true;
                    for (const j of [x ? c - 1 : -1, x < cols - 1 ? c + 1 : -1, y ? c - cols : -1, y < rows - 1 ? c + cols : -1]) { if (j < 0) continue; if (d[j]) { if (!seen[j]) { seen[j] = 1; part.push(j); } } else if (!g[j]) land = true; }
                }
                if (land) _dg.any = true; else for (const c of part) d[c] = 0;
            }
        }
        return _dg;
    }
    const hasDeck = (m) => !!m && deckGrid(m).any;
    function isDeck(m, x, y) { if (!hasDeck(m)) return false; const cx = Math.floor(x / WCELL), cy = Math.floor(y / WCELL); return cx >= 0 && cy >= 0 && cx < _wg.cols && cy < _wg.rows && _dg.d[cy * _wg.cols + cx] === 1; }
    const FEET = [[0, 0], [-9, 0], [9, 0], [0, -6], [0, 12]];   // corpo do personagem em volta de (x, y): os pés ficam um pouco abaixo
    const deckEdge = (m, x, y) => FEET.some((f) => isWater(m, x + f[0], y + f[1]));
    /* o passo (x0,y0) -> (x1,y1) derruba quem está na ponte? Só a borda segura: entrar na ponte e sair pelas pontas é livre */
    function leavesDeck(m, x0, y0, x1, y1) {
        if (!isDeck(m, x0, y0)) return false;
        return FEET.some((f) => isWater(m, x1 + f[0], y1 + f[1]) && !isWater(m, x0 + f[0], y0 + f[1]));
    }
    Object.assign(A, { waterGrid, _wgReset() { _wg.map = null; _wg.key = ''; }, deckGrid, hasDeck, isDeck, deckEdge, leavesDeck });
    function nearestLand(m, x, y) {   // ponto seco mais perto (anéis crescentes)
        for (let r = 16; r <= 480; r += 16) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, px = x + cos(a) * r, py = y + sin(a) * r; if (px > 24 && py > 24 && px < (m.width || 800) - 24 && py < (m.height || 600) - 24 && !isWater(m, px, py) && !isWater(m, px, py + 6)) return { x: px, y: py }; }
        return null;
    }
    /* desenha de modo que só a parte de cima apareça: linha d'água a 'frac' da altura, parte de baixo bem fraquinha, ondinhas na superfície */
    function drawSubmerged(ctx, cx, feetY, w, h, frac, T, fn) {
        const wy = feetY - h * frac, top = feetY - h * 3 - 90, hw = w * 1.6 + 60;
        ctx.save(); ctx.beginPath(); ctx.rect(cx - hw, top, hw * 2, wy - top); ctx.clip(); fn(); ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.rect(cx - hw, wy, hw * 2, h * 1.5 + 30); ctx.clip(); ctx.globalAlpha = 0.2; fn(); ctx.restore();
        ctx.save(); ctx.fillStyle = 'rgba(58,140,210,0.32)'; ctx.beginPath(); ctx.ellipse(cx, wy + 1, w * 0.5 + 3, 3.6, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 2; i++) { const p = (T * 0.8 + i * 0.5) % 1; ctx.strokeStyle = 'rgba(235,250,255,' + (0.6 * (1 - p)) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(cx, wy + 1, w * 0.42 + p * 12, 2.6 + p * 4, 0, 0, TAU); ctx.stroke(); }
        ctx.restore();
    }

    /* fundo do mapa em cache: chão (grama, manchas, detalhes) + toda a pintura (caminhos, água base, costa) numa imagem só.
       A pintura é refeita só quando o mapa muda (edição do admin) e, enquanto o admin ainda está editando, desenha ao vivo. */
    let _cam = { x: 0, y: 0 }, _built = 0;
    function cam(x, y) { _cam.x = x; _cam.y = y; _built = 0; }
    const hiQ = () => !root.Quality || root.Quality.level > 0;
    function paintSig(cur) { let sum = 0, n = 0; for (const o of cur) if (o && o.type === 'paint') { sum += o.x * 3 + o.y * 7 + (o.w || 0) * 5 + (o.h || 0) * 11 + (o.color ? o.color.charCodeAt(1) + o.color.charCodeAt(3) * 3 : 0); n++; } return n + ':' + sum; }
    /* O chão NÃO é mais um canvas do tamanho do mapa (2000x1400 = 11 MB por camada; em celular isso estoura a memória de canvas e faz o navegador
       descartar/repintar a textura = tela piscando). Agora o mapa é cortado em blocos de TS px (+TPAD px de sobreposição),
       montados sob demanda só para o que aparece na tela e guardados num cache LRU (TILE_MAX blocos no total, liberados com width=0). */
    /* TPAD: a placa de vídeo suaviza a borda da imagem desenhada em posição quebrada (câmera andando); sem o vizinho opaco por baixo, o fundo escuro vazava
       como uma linha fina. Precisa ser par (a grade de pixel é de 2 px: com 1 px a última coluna saía meio transparente) e cobrir 1 pixel de tela na menor escala (0,5). */
    const TS = 512, TPAD = 4, TILE_MAX = 56, _tiles = new Map();
    const freeTile = (c) => { if (!c) return; if (c.close) c.close(); else c.width = c.height = 0; };   // bloco montado em segundo plano é ImageBitmap; na hora, canvas
    function tileGet(ek, kind, tx, ty, make) {
        const k = ek + '#' + kind + tx + ',' + ty; let c = _tiles.get(k); if (c) { _tiles.delete(k); _tiles.set(k, c); return c; }
        c = make(); _tiles.set(k, c);
        while (_tiles.size > TILE_MAX) { const f = _tiles.keys().next().value; if (f === k) break; const old = _tiles.get(f); _tiles.delete(f); freeTile(old); }
        return c;
    }
    function tilesDrop(prefix) { for (const k of Array.from(_tiles.keys())) if (k.startsWith(prefix)) { const c = _tiles.get(k); _tiles.delete(k); _stale.delete(k); freeTile(c); } }
    function buildBaseTile(m, W, H, tx, ty) {
        const ox = tx * TS, oy = ty * TS, tw = m.out ? TS + TPAD : Math.min(TS + TPAD, W - ox), th = m.out ? TS + TPAD : Math.min(TS + TPAD, H - oy);   // m.out: o chão de fora do mapa (scenery.js), sem fim
        const c = document.createElement('canvas'); c.width = tw; c.height = th; const g = c.getContext('2d', { willReadFrequently: pxG() !== null }); g.translate(-ox, -oy); const base = m.color || '#4a6b2d';
        g.fillStyle = base; g.fillRect(ox, oy, tw, th); g.fillStyle = patternOf(g, 'grass', base); g.fillRect(ox, oy, tw, th);
        if (root.Biomes) { try { Biomes.ground(g, m, ox, oy, tw, th, patternOf); } catch (e) { console.error('[biomas] chão', e); } }   // perto das saídas, o chão do vizinho vai aparecendo
        // manchas suaves de luz/sombra (mesma sequência determinística de antes; só desenha as que tocam este bloco)
        for (let i = 0; i < Math.ceil(W * H / 26000); i++) { const x = hash(i * 1.7 + W) * W, y = hash(i * 2.9 + H) * H, r = 60 + hash(i * 5.3) * 110; if (x + r < ox || x - r > ox + tw || y + r < oy || y - r > oy + th) continue; g.fillStyle = rg(g, x, y, 0, r, [[0, hash(i) > 0.5 ? 'rgba(255,255,200,0.07)' : 'rgba(0,20,0,0.09)'], [1, 'rgba(0,0,0,0)']]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
        // detalhes: flores, pedrinhas, folhas
        for (let i = 0; i < Math.ceil(W * H / 2600); i++) { const x = hash(i * 3.1) * W, y = hash(i * 4.7 + 1) * H, k = hash(i * 9.9); if (x < ox - 8 || x > ox + tw + 8 || y < oy - 8 || y > oy + th + 8) continue; if (k < 0.4) { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y - 5); g.moveTo(x, y); g.lineTo(x - 2, y - 4); g.moveTo(x, y); g.lineTo(x + 3, y - 3.4); g.stroke(); } else if (k < 0.62) { const cols = ['#fff4c2', '#ffb0c8', '#d8b0ff', '#ffe27a']; g.fillStyle = cols[Math.floor(hash(i) * 4)]; g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,200,0,0.9)'; g.fillRect(x - 0.4, y - 0.4, 0.8, 0.8); } else if (k < 0.8) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(x, y + 1, 3.4, 1.7, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(180,180,180,0.7)'; g.beginPath(); g.ellipse(x, y, 3, 1.8, 0, 0, TAU); g.fill(); } }
        if (m.out) for (let i = 0; i < 90; i++) { const q = i * 3.7 + tx * 91.3 + ty * 47.9, x = ox + hash(q) * TS, y = oy + hash(q + 1.3) * TS, k = hash(q + 2.9); if (k < 0.55) { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y - 5); g.moveTo(x, y); g.lineTo(x - 2, y - 4); g.moveTo(x, y); g.lineTo(x + 3, y - 3.4); g.stroke(); } else { g.fillStyle = k < 0.8 ? 'rgba(180,180,180,0.7)' : 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(x, y, 3, 1.8, 0, 0, TAU); g.fill(); } }
        edgeShade(g, m, W, H); return pxPost(c);
    }
    const scenic = (m) => !!m && !m.isHome && m.env !== 'home' && m.env !== 'castle' && ((Array.isArray(m.edges) && m.edges.length > 0) || !(root.Env && Env.mapKind) || Env.mapKind(m) === 'open');   // a vista continua além da borda (scenery.js)
    function edgeShade(g, m, W, H) {   // borda escura suave do mapa (coordenadas do mundo; o bloco só recebe a parte que cai nele)
        if (scenic(m)) return; const b = 26;
        [[0, 0, W, b, 0, 1], [0, H - b, W, b, 0, -1], [0, 0, b, H, 1, 0], [W - b, 0, b, H, -1, 0]].forEach(s => { const gr = g.createLinearGradient(s[0] + (s[4] < 0 ? s[2] : 0), s[1] + (s[5] < 0 ? s[3] : 0), s[0] + (s[4] < 0 ? s[2] : 0) + s[4] * b, s[1] + (s[5] < 0 ? s[3] : 0) + s[5] * b); gr.addColorStop(0, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(s[0], s[1], s[2], s[3]); });
    }
    function buildCompTile(e, m, cur, W, H, tx, ty, baseTile) {   // chão + pintura de um bloco
        const ox = tx * TS, oy = ty * TS, c = document.createElement('canvas'); c.width = baseTile.width; c.height = baseTile.height; const g = c.getContext('2d', { willReadFrequently: pxG() !== null });
        g.drawImage(baseTile, 0, 0); g.translate(-ox, -oy);
        paintInto(g, m, cur, W, H, ox, oy, c); return pxPost(c);
    }
    /* rio que para rente à borda segue além dela (só no desenho): do outro lado o terreno continua (scenery.js) e a água não acaba num barranco */
    function flow(m, cur, W, H) {
        if (!scenic(m) || m.out) return cur; const G = 36, L = (m.edges || []), open = (d, a, b) => L.some((e) => e && e.d === d && a < e.b + 40 && b > e.a - 40);
        return cur.map((o) => { if (!o || o.type !== 'paint' || PAINT_KIND[o.color] !== 'water') return o; let x = o.x, y = o.y, r = x + (o.w || 40), b = y + (o.h || 40); const X = x, Y = y, R = r, B = b;
            if (x <= G && !open('w', Y, B)) x = -80; if (r >= W - G && !open('e', Y, B)) r = W + 80; if (y <= G && !open('n', X, R)) y = -80; if (b >= H - G && !open('s', X, R)) b = H + 80; return x === X && y === Y && r === R && b === B ? o : Object.assign({}, o, { x, y, w: r - x, h: b - y }); });
    }
    function paintInto(g, m, cur, W, H, ox, oy, c) {   // toda a pintura que toca o pedaço c, já com g deslocado para (ox, oy)
        cur = flow(m, cur, W, H);
        for (const o of cur) { if (!o || o.type !== 'paint' || PAINT_KIND[o.color] || A.terrainTile) continue; const ow = o.w || 40, oh = o.h || 40; if (o.x > ox + c.width + 30 || o.x + ow < ox - 30 || o.y > oy + c.height + 30 || o.y + oh < oy - 30) continue; try { drawPaint(g, o, 0, true); } catch (er) { } }   // pinturas sem espécie (ex.: o piso da casa)
        if (A.terrainTile) { try { A.terrainTile(g, cur, ox, oy, c.width, c.height, (cx, kind) => kind.charAt(1) === ':' ? patternOf(cx, 'ground', kind.slice(2)) : patternOf(cx, kind, PAINT_BASE[kind]), m.out ? 0 : W, H); } catch (er) { console.error('[terreno]', er); } }
        else for (const o of cur) { if (!o || o.type !== 'paint' || !PAINT_KIND[o.color]) continue; try { drawPaint(g, o, 0, true); } catch (er) { } }
        edgeShade(g, m, W, H);
    }
    function buildTile(m, tx, ty) {   // bloco completo de uma vez só (usado pelo worker: groundwork.js)
        const W = m.width || 800, H = m.height || 600, bt = buildBaseTile(m, W, H, tx, ty), c = buildCompTile(null, m, m.entities || [], W, H, tx, ty, bt); freeTile(bt); return c;
    }
    function prepPaint(e, m, cur, sig, ek) {   // pintura mudou (ou primeira vez): refaz adjacências/lista de água e descarta os blocos "com pintura"
        paintAdjacency(cur); e.water = []; for (const o of cur) if (o && o.type === 'paint' && PAINT_KIND[o.color] === 'water') e.water.push(o);
        if (bgOn()) { for (const k of _tiles.keys()) if (k.startsWith(ek + '#c')) _stale.add(k); } else tilesDrop(ek + '#c');   // em segundo plano: o bloco antigo fica na tela até o novo chegar
        e.psig = sig; e.dirty = 0; e.gen = 0;
    }
    function drawGround(ctx, m, t, vw) {
        const W = m.width || 800, H = m.height || 600, ek = groundKey(m); let e = _bg[ek]; const cur = m.entities || [];
        if (!e) {
            e = _bg[ek] = { psig: null, dirty: 0, water: [], sigSeen: null, gen: 0 };
        }
        if (_cur !== ek) { _cur = ek; Object.keys(_bg).forEach(k => { if (k !== ek) { delete _bg[k]; tilesDrop(k + '#'); } }); }   // guarda só o mapa atual (e, mais adiante, a chegada dos vizinhos)
        let baked = false; const sig = paintSig(cur);
        if (e.psig === sig) baked = true;
        else if (e.psig === null) { prepPaint(e, m, cur, sig, ek); baked = true; }   // primeira vez neste mapa
        else { const now = performance.now(); if (e.sigSeen !== sig) { e.sigSeen = sig; e.dirty = now; } else if (now - e.dirty > 350) { prepPaint(e, m, cur, sig, ek); baked = true; } }   // admin editando: pintura ao vivo até assentar
        _groundBaked = baked; _waterList = baked ? e.water : null; _waterMap = m;
        const x0 = vw ? Math.max(0, Math.floor(vw.x)) : 0, y0 = vw ? Math.max(0, Math.floor(vw.y)) : 0, x1 = vw ? Math.min(W, Math.ceil(vw.x + vw.w) + 2) : W, y1 = vw ? Math.min(H, Math.ceil(vw.y + vw.h) + 2) : H;
        if (x1 > x0 && y1 > y0) { ctx.fillStyle = m.color || '#4a6b2d'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }   // garantia: atrás dos blocos fica a cor do mapa, nunca o fundo escuro
        if (baked && bgOn()) { bgTiles(ctx, e, m, cur, ek, W, H, x0, y0, x1, y1, vw || { w: x1 - x0, h: y1 - y0 }); return baked; }
        _missing = 0;
        if (x1 > x0 && y1 > y0) for (let ty = Math.floor(y0 / TS); ty <= Math.floor((y1 - 1) / TS); ty++) for (let tx = Math.floor(x0 / TS); tx <= Math.floor((x1 - 1) / TS); tx++) {
            const bt = tileGet(ek, 'b', tx, ty, () => buildBaseTile(m, W, H, tx, ty));
            const src = baked ? tileGet(ek, 'c', tx, ty, () => buildCompTile(e, m, cur, W, H, tx, ty, bt)) : bt;
            if (src.width > 0) ctx.drawImage(src, tx * TS, ty * TS);
        }
        return baked;
    }
    /* ---- blocos montados em segundo plano (groundwork.js) ----
       Cada quadro desenha o que já chegou e pede o que falta, do mais urgente ao menos: o que está na tela, a volta da tela (puxando para o lado
       em que se anda) e, com isso pronto, a chegada dos mapas vizinhos quando se está perto da saída. */
    const bgOn = () => !!(root.GroundWork && root.GroundWork.on), _stale = new Set(), _fly = new Map(); let _cur = '', _missing = 0, _want = [], _lv = null, _nearT = 0, _near = [];
    function stub(ctx, m, cur, W, H, tx, ty) {   // enquanto o bloco não chega: cor e textura certas, sem as bordas trabalhadas
        const x = tx * TS, y = ty * TS, w = Math.min(TS, W - x), h = Math.min(TS, H - y); ctx.fillStyle = patternOf(ctx, 'grass', m.color || '#4a6b2d'); ctx.fillRect(x, y, w, h);
        for (const o of cur) { if (!o || o.type !== 'paint') continue; const l = max(x, o.x), t = max(y, o.y), r = min(x + w, o.x + (o.w || 40)), b = min(y + h, o.y + (o.h || 40)); if (r <= l || b <= t) continue; const k = PAINT_KIND[o.color]; ctx.fillStyle = k ? patternOf(ctx, k, PAINT_BASE[k]) : o.color || '#888'; ctx.fillRect(l, t, r - l, b - t); }
    }
    const touchTile = (k) => { const c = _tiles.get(k); if (c) { _tiles.delete(k); _tiles.set(k, c); } return c; };
    function wantTile(e, m, ek, tx, ty) { const k = ek + '#c' + tx + ',' + ty, c = touchTile(k); if (!c || _stale.has(k)) _want.push({ e, m, k, tx, ty }); return c; }
    function bgTiles(ctx, e, m, cur, ek, W, H, x0, y0, x1, y1, vw) {
        _want = []; _missing = 0; if (x1 <= x0 || y1 <= y0) return; const a = Math.floor(x0 / TS), b = Math.floor(y0 / TS), c = Math.floor((x1 - 1) / TS), d = Math.floor((y1 - 1) / TS);
        for (let ty = b; ty <= d; ty++) for (let tx = a; tx <= c; tx++) { const im = wantTile(e, m, ek, tx, ty); if (im && im.width > 0) ctx.drawImage(im, tx * TS, ty * TS); else { _missing++; stub(ctx, m, cur, W, H, tx, ty); } }
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, vx = _lv ? cx - _lv.x : 0, vy = _lv ? cy - _lv.y : 0, vl = Math.hypot(vx, vy); if (!_lv || vl > 0.5) _lv = { x: cx, y: cy, dx: vl > 0.5 && vl < 60 ? vx / vl : 0, dy: vl > 0.5 && vl < 60 ? vy / vl : 0 };
        const ring = [], mx = Math.ceil(W / TS) - 1, my = Math.ceil(H / TS) - 1; let used = (c - a + 1) * (d - b + 1);
        for (let ty = max(0, b - 1); ty <= min(my, d + 1); ty++) for (let tx = max(0, a - 1); tx <= min(mx, c + 1); tx++) if (tx < a || tx > c || ty < b || ty > d) ring.push([Math.hypot((tx + 0.5) * TS - cx - _lv.dx * 700, (ty + 0.5) * TS - cy - _lv.dy * 700), tx, ty]);
        ring.sort((p, q) => p[0] - q[0]); for (const q of ring) if (used < TILE_MAX) { used++; wantTile(e, m, ek, q[1], q[2]); }
        if (!_want.length || _near.length) used = nearMaps(m, vw.w, vw.h, used);   // a tela inteira: num mapa estreito aparece menos chão que no vizinho
        pump();
    }
    /* chegada dos vizinhos: perto de uma saída (borda ou portal), deixa pronto o chão que aparece do outro lado */
    function nearMaps(m, vw, vh, used) {
        const now = performance.now(), G = typeof gameMaps !== 'undefined' ? gameMaps : {}, P = typeof player !== 'undefined' ? player : null; if (!P) return used;
        if (now - _nearT > 500) {
            _nearT = now; _near = []; const W = m.width || 800, H = m.height || 600, add = (d, id, x, y) => { if (d < 800 && G[id] && G[id] !== m && id !== 'casa') _near.push({ d, id, x, y }); };
            if (Array.isArray(m.edges)) for (const e of m.edges) { const q = e && G[e.to]; if (!q) continue; const hz = e.d === 'e' || e.d === 'w', lat = hz ? P.y : P.x, far = e.d === 'w' ? P.x : e.d === 'e' ? W - P.x : e.d === 'n' ? P.y : H - P.y, tl = e.ta + max(0, min(1, (lat - e.a) / max(1, e.b - e.a))) * (e.tb - e.ta), qw = q.width || 800, qh = q.height || 600; add(Math.hypot(far, max(0, e.a - lat, lat - e.b)), e.to, e.td === 'w' ? 72 : e.td === 'e' ? qw - 72 : tl, e.td === 'n' ? 72 : e.td === 's' ? qh - 72 : tl); }
            for (const o of m.entities || []) if (o && o.type === 'portal' && o.destMap) add(Math.hypot(o.x + (o.w || 30) / 2 - P.x, o.y + (o.h || 30) / 2 - P.y), o.destMap, +o.destX || 0, +o.destY || 0);
            _near.sort((p, q) => p.d - q.d); _near.length = min(_near.length, 2);
            for (const n of _near) { const q = G[n.id]; if (!q.id) q.id = n.id; n.m = q; n.ek = groundKey(q); const sig = paintSig(q.entities || []); let e = _bg[n.ek]; if (!e || e.psig !== sig) { e = _bg[n.ek] = { psig: null, dirty: 0, water: [], sigSeen: null, gen: 0 }; prepPaint(e, q, q.entities || [], sig, n.ek); _adj = { key: '', map: null }; } n.e = e; }
            for (const k of Object.keys(_bg)) if (k !== _cur && !_near.some((n) => n.ek === k)) { delete _bg[k]; tilesDrop(k + '#'); }
        }
        for (const n of _near) {
            const W = n.m.width || 800, H = n.m.height || 600, x = max(0, min(W - vw, n.x - vw / 2)), y = max(0, min(H - vh, n.y - vh / 2)), a = Math.floor(x / TS), b = Math.floor(y / TS), c = Math.floor((min(W, x + vw) - 1) / TS), d = Math.floor((min(H, y + vh) - 1) / TS), k = (c - a + 1) * (d - b + 1);
            if (used + k > TILE_MAX) break; used += k; for (let ty = b; ty <= d; ty++) for (let tx = a; tx <= c; tx++) wantTile(n.e, n.m, n.ek, tx, ty);
        }
        return used;
    }
    function pump() {   // entrega ao segundo plano o que é mais urgente, poucos de cada vez (a ordem muda conforme se anda)
        const GW = root.GroundWork; if (!GW || !GW.on) return; GW.onTile = gotTile;
        for (const [k, f] of _fly) if (performance.now() - f.t > 12000) { _fly.clear(); GW._kill('bloco ' + k + ' não chegou'); return; }
        for (const q of _want) {
            if (!GW.free()) return; if (!q.e.gen) q.e.gen = GW.map(q.m, q.m.id); const f = _fly.get(q.k); if (f && f.gen === q.e.gen) continue;
            _fly.set(q.k, { gen: q.e.gen, e: q.e, t: performance.now() }); GW.tile(q.e.gen, q.tx, q.ty);
        }
    }
    /* o chão de fora (scenery.js) aproveita os blocos já montados e pede os que faltam na mesma conta, para nenhum ser feito duas vezes */
    function groundPeek(m, tx, ty) { const k = groundKey(m) + '#c' + tx + ',' + ty, c = _tiles.get(k); return c && c.width > 0 && !_stale.has(k) ? c : null; }
    function groundAsk(m, tx, ty) { const ek = groundKey(m), e = _bg[ek], k = ek + '#c' + tx + ',' + ty; if (!e || !e.gen) return false; if (!_fly.has(k)) { _fly.set(k, { gen: e.gen, e, t: performance.now() }); root.GroundWork.tile(e.gen, tx, ty); } return true; }
    const groundWaiting = () => _want.length > 0, groundListen = () => { root.GroundWork.onTile = gotTile; };
    function gotTile(gen, tx, ty, im) {
        if (root.Scenery && Scenery.take(gen, tx, ty, im)) { pump(); return; }   // chão de fora do mapa (scenery.js)
        for (const [k, f] of _fly) {
            if (f.gen !== gen || !k.endsWith('#c' + tx + ',' + ty)) continue; _fly.delete(k); const ek = k.slice(0, k.lastIndexOf('#c')); if (!im) break;
            if (_bg[ek] !== f.e || f.e.gen !== gen) break; freeTile(_tiles.get(k)); _tiles.delete(k); _stale.delete(k); tileGet(ek, 'c', tx, ty, () => im); im = null; _want = _want.filter((q) => q.k !== k); break;
        }
        if (im) im.close(); pump();
    }
    /* cortina curta ao entrar num mapa: fica fechada só enquanto falta chão na tela (ou desenho de casa e árvore: warm.js) e abre em ~0,2 s.
       Fechada, a cena nem é desenhada (index.html): todo o tempo vai para aprontar o que falta */
    let _vMap = null, _vT = 0, _vA = 0;
    const veiled = () => _vA >= 1;
    function veilFor(id) { if (_vMap !== id) { _vMap = id; _vT = performance.now(); _vA = 1; } }   // começo do quadro: mapa novo fecha a cortina
    function drawVeil(ctx, cw, ch, busy) {
        const now = performance.now();
        if (_vA <= 0) return; if (_vA < 1 || !(_missing || busy) || now - _vT > 1200) _vA = max(0, _vA - 0.09 * Fps.k);
        if (_vA > 0) { ctx.save(); ctx.fillStyle = 'rgba(8,6,4,' + _vA.toFixed(3) + ')'; ctx.fillRect(0, 0, cw, ch); ctx.restore(); }
    }
    /* ---- editor de mapa: monta só um pedaço do chão ----
       groundRegion = o chão pronto (igual ao do jogo) em volta de r, com a lista de pinturas dada; serve de prévia e de remendo.
       patchGround = depois de uma pincelada, remenda os blocos já prontos (antes o mapa inteiro caía no desenho antigo, de cantos retos, enquanto se pintava). */
    const REG = 56;   // alcance do borrão + enfeites da borda (terrain.js)
    const groundKey = (m) => (m.id || '') + '|' + m.color + '|' + (m.width || 800) + '|' + (m.height || 600) + (pxG() ? '|px' : '') + (root.Biomes ? Biomes.sig(m) : '');
    function groundRegion(m, cur, r) {
        const W = m.width || 800, H = m.height || 600, ek = groundKey(m), x0 = max(0, Math.floor((r.x - REG) / 2) * 2), y0 = max(0, Math.floor((r.y - REG) / 2) * 2), x1 = min(W, Math.ceil((r.x + (r.w || 40) + REG) / 2) * 2), y1 = min(H, Math.ceil((r.y + (r.h || 40) + REG) / 2) * 2);
        if (x1 <= x0 || y1 <= y0) return null; const c = document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0; const g = c.getContext('2d'); g.translate(-x0, -y0);
        for (let ty = Math.floor(y0 / TS); ty <= Math.floor((y1 - 1) / TS); ty++) for (let tx = Math.floor(x0 / TS); tx <= Math.floor((x1 - 1) / TS); tx++) g.drawImage(tileGet(ek, 'b', tx, ty, () => buildBaseTile(m, W, H, tx, ty)), tx * TS, ty * TS);
        paintInto(g, m, cur, W, H, x0, y0, c); return { c: pxPost(c), x: x0, y: y0 };
    }
    function patchGround(m, rects) {
        const ek = groundKey(m), e = _bg[ek], cur = m.entities || []; if (!e || e.psig === null) return;
        for (const r of rects) {
            const im = groundRegion(m, cur, r); if (!im) continue;
            for (const [k, t0] of _tiles) { if (!k.startsWith(ek + '#c') || !t0.width) continue; let t = t0; if (t0.close) { t = document.createElement('canvas'); t.width = t0.width; t.height = t0.height; t.getContext('2d').drawImage(t0, 0, 0); _tiles.set(k, t); t0.close(); } const q = k.slice(ek.length + 2).split(','), ox = q[0] * TS, oy = q[1] * TS; if (im.x < ox + t.width && im.x + im.c.width > ox && im.y < oy + t.height && im.y + im.c.height > oy) { const g = t.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(im.c, im.x - ox, im.y - oy); } }
        }
        e.water = cur.filter((o) => o && o.type === 'paint' && PAINT_KIND[o.color] === 'water'); e.psig = e.sigSeen = paintSig(cur); e.gen = 0; _wg.t = -1e9;
    }
    let _groundBaked = false, _waterList = null, _waterMap = null;
    function paintsBaked() { return _groundBaked; }
    /* ondinhas da água: só linhas claras, só na tela (a base azul e a costa já estão no cache) */
    function drawWaterAnim(ctx, t, vw) {
        if (root.WaterLife) { root.WaterLife.ground(ctx, _waterMap, t, vw); return; }   // correnteza, peixes, plantas e sapos (waterlife.js)
        if (!_waterList || !_waterList.length || !hiQ()) return; const lowQ = root.Quality && root.Quality.level < 2;
        ctx.lineWidth = 1.3; const pg = pxG();
        for (const o of _waterList) {
            const ow = o.w || 40, oh = o.h || 40, x = o.x, y = o.y; if (x + ow < vw.x || x > vw.x + vw.w || y + oh < vw.y || y > vw.y + vw.h) continue;
            const n = Math.max(2, ow * oh / 700) * (lowQ ? 0.5 : 1) | 0, iw = max(1, ow - 24), ih = max(1, oh - 12);
            for (let i = 0; i < n; i++) { const px = x + 12 + hash(i * 3 + x) * iw, py = y + 6 + hash(i * 5 + y) * ih, ph = t * 1.2 + i * 1.7, sw = sin(ph); if (!isWater(_waterMap, px - 8, py) || !isWater(_waterMap, px + 8, py)) continue; if (pg) { pg.ripple(ctx, px, py, sw, 0.22 + 0.16 * sw); continue; } ctx.strokeStyle = 'rgba(255,255,255,' + (0.22 + 0.16 * sw).toFixed(2) + ')'; ctx.beginPath(); ctx.moveTo(px - 6 + sw * 3, py); ctx.quadraticCurveTo(px, py - 2.4, px + 6 + sw * 3, py); ctx.stroke(); }
        }
    }

    /* ============================================================
       ÁRVORES, PEDRAS, ITENS E ESTAÇÕES
       ============================================================ */
    /* copa orgânica: contorno irregular (sem "bolas"); vários lóbulos são unidos e recebem UM único contorno */
    function lump(ctx, cx, cy, rx, ry, seed, n) {
        const pts = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 0.84 + 0.26 * hash(seed + i * 7.31); pts.push([cx + cos(a) * rx * r, cy + sin(a) * ry * r]); }
        const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const s0 = mid(pts[n - 1], pts[0]); ctx.moveTo(s0[0], s0[1]);
        for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], m = mid(p, q); ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
        ctx.closePath();
    }
    function foliage(ctx, o, lobes, sw, pal, seed, tx) {
        ctx.save(); ctx.translate(sw, 0);
        const union = () => { ctx.beginPath(); lobes.forEach((b, i) => lump(ctx, b[0], b[1], b[2], b[3], seed + i * 13.7, 13)); };
        union(); ctx.strokeStyle = OUT; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.stroke();
        union(); ctx.fillStyle = lg(ctx, 0, -72, 0, -22, [[0, pal[0]], [0.5, pal[1]], [1, pal[2]]]); ctx.fill();
        ctx.save(); union(); ctx.clip();
        // luz (cima-esquerda) e sombra (baixo-direita) em manchas irregulares
        lobes.forEach((b, i) => { ctx.fillStyle = pal[3]; ctx.beginPath(); lump(ctx, b[0] - b[2] * 0.28, b[1] - b[3] * 0.34, b[2] * 0.55, b[3] * 0.42, seed + 40 + i * 5.1, 9); ctx.fill();
            ctx.fillStyle = pal[4]; ctx.beginPath(); lump(ctx, b[0] + b[2] * 0.3, b[1] + b[3] * 0.5, b[2] * 0.62, b[3] * 0.4, seed + 70 + i * 3.7, 9); ctx.fill(); });
        // folhas: pequenos "v" claros e escuros
        for (let k = 0; k < 40; k++) { const b = lobes[k % lobes.length], a = hash(seed + k * 2.9) * TAU, r = Math.sqrt(hash(seed + k * 5.3)) * 0.92, x = b[0] + cos(a) * b[2] * r, y = b[1] + sin(a) * b[3] * r; ctx.strokeStyle = (k % 3 ? pal[5] : pal[4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 2.2, y - 1.4); ctx.lineTo(x, y + 1); ctx.lineTo(x + 2.2, y - 1.6); ctx.stroke(); }
        ctx.restore();
        ctx.restore();
    }
    function treeKindOf(o) { if (o && typeof o.tk === 'string') return o.tk; try { return window.Econ ? Econ.treeKind(o, typeof currentMap !== 'undefined' ? currentMap : '') : 'normal'; } catch (e) { return 'normal'; } }
    const TPAL = { oak: ['#6fcf5a', '#2f9a3c', '#165a28'], maple: ['#ffb04a', '#e0602a', '#8a2a14'], cherry: ['#ffd6e8', '#f08cb8', '#b84a86'] };
    function drawTree(ctx, o, t) {
        const tk = treeKindOf(o);
        const ow = o.w || 40, oh = o.h || 50, cx = o.x + ow / 2, by = o.y + oh, v = tk === 'yew' || tk === 'pine' ? 1 : tk === 'birch' ? 2 : (tk === 'oak' || tk === 'maple' || tk === 'cherry') ? 0 : Math.floor(hash((o.id || 1) * 1.37) * 3), sw = sin(t * 1.1 + cx * 0.04) * 1.6, s = ow / 40;
        if (!o._ns) { ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.ellipse(cx + 6 * s, by - 1, 18 * s, 5 * s, 0, 0, TAU); ctx.fill(); }
        ctx.save(); ctx.translate(cx, by); ctx.scale(s, oh / 50);
        const trunk = (w, col) => { ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(-w + 1, -12, -w * 0.7, -26); ctx.lineTo(w * 0.7, -26); ctx.quadraticCurveTo(w - 1, -12, w, 0); ctx.quadraticCurveTo(0, 3, -w, 0); ctx.closePath(); paint(ctx, lg(ctx, -w, 0, w, 0, [[0, shade(col, 0.15)], [1, shade(col, -0.35)]]), OUT, 1.2); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-w * 0.5 + i * w * 0.35, -2); ctx.lineTo(-w * 0.4 + i * w * 0.3, -20); ctx.stroke(); } };
        if (tk === 'willow') {   // salgueiro: copa baixa e cortinas de folhas caídas
            trunk(5.4, '#5e4630'); ctx.strokeStyle = OUT; ctx.lineWidth = 5.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-12, -38); ctx.moveTo(0, -22); ctx.lineTo(13, -40); ctx.stroke(); ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-12, -38); ctx.moveTo(0, -22); ctx.lineTo(13, -40); ctx.stroke();
            foliage(ctx, o, [[0, -52, 25, 12], [-18, -44, 16, 10], [18, -45, 16, 10]], sw * 0.5, ['#a6f0c0', '#4fbf86', '#1f7a56', 'rgba(220,255,225,0.34)', 'rgba(0,50,35,0.34)', 'rgba(220,255,225,0.5)'], (o.id || 1) * 1.9, 0);
            for (let i = 0; i < 11; i++) { const x = -26 + i * 5.2, len = 20 + hash((o.id || 1) * 3.1 + i) * 14, sway = sin(t * 1.3 + i * 0.7) * 1.8 + sw * 0.4, y0 = -46 + Math.abs(x) * 0.12; ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + sway * 0.5, y0 + len * 0.5, x + sway, y0 + len); ctx.stroke(); ctx.strokeStyle = i % 2 ? '#5fcf9a' : '#8fe6b4'; ctx.lineWidth = 1.7; ctx.stroke(); }
        } else if (tk === 'magic') {   // árvore mágica: tronco torto roxo, copa violeta e luzes
            ctx.strokeStyle = OUT; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-1, 0); ctx.bezierCurveTo(-9, -14, 8, -24, -2, -38); ctx.stroke(); ctx.strokeStyle = '#4a2f6a'; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = '#7a52a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3, -2); ctx.bezierCurveTo(-11, -14, 6, -24, -4, -37); ctx.stroke();
            glow(ctx, 0, -48, 34, '#b98cff', 0.28 + 0.1 * sin(t * 2));
            foliage(ctx, o, [[0, -50, 25, 18], [-17, -42, 16, 12], [17, -43, 16, 12], [-5, -62, 16, 11], [9, -60, 14, 10]], sw * 0.6, ['#e0c4ff', '#9a64e0', '#4a2a90', 'rgba(240,225,255,0.4)', 'rgba(20,0,60,0.36)', 'rgba(240,225,255,0.6)'], (o.id || 1) * 2.7, 0);
            for (let i = 0; i < 6; i++) { const a = t * 1.2 + i * 1.05, r = 20 + (i % 3) * 5; ctx.fillStyle = 'rgba(255,250,200,' + (0.55 + 0.4 * sin(t * 3 + i)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(cos(a) * r, -48 + sin(a * 1.3) * 14, 1.4, 0, TAU); ctx.fill(); }
        } else if (tk === 'palm') {   // palmeira
            ctx.strokeStyle = OUT; ctx.lineWidth = 8.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -20, 3 + sw * 0.3, -46); ctx.stroke(); ctx.strokeStyle = '#a8793f'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = 'rgba(70,40,15,0.5)'; ctx.lineWidth = 0.9; for (let i = 0; i < 7; i++) { const y = -4 - i * 6, x = 1.4 + (i / 7) * 5; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y - 1); ctx.stroke(); }
            const hx = 3 + sw * 0.3, hy2 = -46; for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI + sin(t * 1.4 + i) * 0.06, L = 24; const ex = hx + cos(a) * L, ey = hy2 + sin(a) * L * 0.5 + 12; ctx.beginPath(); ctx.moveTo(hx, hy2); ctx.quadraticCurveTo(hx + cos(a) * L * 0.55, hy2 + sin(a) * L * 0.8 - 6, ex, ey); ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = i % 2 ? '#3fae4a' : '#58c85a'; ctx.lineWidth = 3; ctx.stroke(); }
            ell(ctx, hx - 3, hy2 + 3, 3.2, 3.2, '#6b4a24', OUT, 0.8); ell(ctx, hx + 3, hy2 + 4, 3.2, 3.2, '#6b4a24', OUT, 0.8);
        } else if (tk === 'dead') {   // árvore seca
            ctx.strokeStyle = OUT; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const br = [[0, 0, -2, -24], [-2, -24, -12, -40], [-2, -24, 8, -44], [-8, -34, -17, -36], [5, -36, 14, -34], [8, -44, 6, -56]]; ctx.beginPath(); br.forEach((b, i) => { if (i === 0) { ctx.moveTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); } else { ctx.moveTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); } }); ctx.stroke();
            ctx.strokeStyle = '#6d5a4a'; ctx.lineWidth = 5.4; ctx.stroke(); ctx.strokeStyle = '#8c7866'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(-3, -22); ctx.stroke();
        } else if (v === 1) {   // pinheiro (teixo: mais escuro, com frutinhas)
            trunk(4.6, '#6a4326');
            const tiers = [[-10, 22, 24], [-22, 19, 22], [-34, 16, 20], [-46, 12, 18], [-57, 8, 16]];   // [base y, meia largura, altura]: do maior (embaixo) ao menor (topo)
            tiers.forEach((r, i) => {
                const sx = sin(t * 1.2 + i) * 0.5 + sw * (0.15 + i * 0.12), by0 = r[0], hw = r[1], hh = r[2];
                ctx.beginPath(); ctx.moveTo(-hw, by0); ctx.lineTo(sx, by0 - hh); ctx.lineTo(hw, by0);
                for (let k = 4; k >= 0; k--) { const x = -hw + (2 * hw) * (k / 4) * 1; const px = hw - (2 * hw) * ((4 - k) / 4); ctx.quadraticCurveTo(px + hw / 8, by0 + 4, px - hw / 4, by0 + (k % 2 ? 1 : 3.4)); }
                ctx.closePath(); paint(ctx, lg(ctx, -hw, by0 - hh, hw, by0, tk === 'yew' ? [[0, '#3f8f6e'], [0.5, '#1f5f4a'], [1, '#0d3a2c']] : [[0, '#4fb56a'], [0.5, '#2a8a4a'], [1, '#155f33']]), OUT, 1.3);
                ctx.fillStyle = 'rgba(210,255,200,0.16)'; ctx.beginPath(); ctx.moveTo(sx, by0 - hh + 1); ctx.lineTo(-hw * 0.5, by0 - 3); ctx.lineTo(-hw * 0.1, by0 - 2); ctx.closePath(); ctx.fill();
                ctx.fillStyle = 'rgba(0,30,10,0.22)'; ctx.beginPath(); ctx.moveTo(sx, by0 - hh + 1); ctx.lineTo(hw * 0.95, by0 - 1); ctx.lineTo(hw * 0.35, by0 - 2); ctx.closePath(); ctx.fill();
            });
        } else if (v === 2) {   // bétula
            ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.lineTo(-2.8, -30); ctx.lineTo(2.8, -30); ctx.lineTo(3.6, 0); ctx.closePath(); paint(ctx, lg(ctx, -3.6, 0, 3.6, 0, [[0, '#f4f1e8'], [1, '#bfb8a6']]), OUT, 1.1); ctx.fillStyle = '#2a2a2a'; [[-1, -8], [0.6, -16], [-1.4, -23]].forEach(p => ctx.fillRect(p[0], p[1], 2.6, 1.2));
            foliage(ctx, o, [[-11, -38, 15, 12], [11, -40, 14, 12], [0, -50, 17, 13], [0, -34, 16, 10]], sw * (0.5), ['#d5f07a', '#9ccc3c', '#5f9a26', 'rgba(240,255,150,0.42)', 'rgba(20,70,10,0.32)', 'rgba(240,255,170,0.7)'], (o.id || 1) * 1.7, 0);
        } else {   // carvalho
            trunk(6, '#6f4526'); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-11, 2); ctx.lineTo(-4, -3); ctx.fill(); ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(11, 2); ctx.lineTo(4, -3); ctx.fill();
            ctx.strokeStyle = OUT; ctx.lineWidth = 6.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-9, -34); ctx.moveTo(0, -22); ctx.lineTo(10, -36); ctx.stroke();
            ctx.strokeStyle = '#6f4526'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-9, -34); ctx.moveTo(0, -22); ctx.lineTo(10, -36); ctx.stroke();
            foliage(ctx, o, [[0, -45, 26, 19], [-17, -37, 17, 13], [17, -38, 17, 13], [-6, -57, 17, 12], [9, -56, 15, 11]], sw * 0.6, (TPAL[tk] || ['#7ddb6a', '#3fa544', '#1c6a2d']).concat(['rgba(200,255,150,0.34)', 'rgba(0,45,15,0.36)', 'rgba(210,255,160,0.55)']), (o.id || 1) * 2.3, 0);
            if (tk === 'normal' && hash((o.id || 1) * 9.1) > 0.7) { [[-8, -38], [6, -46], [14, -34]].forEach(p => ell(ctx, p[0] + sw, p[1], 2.2, 2.2, '#e0384a', OUT, 0.6)); }
        }
        ctx.restore();
    }
    function drawStump(ctx, o) { const ow = o.w || 40, oh = o.h || 50, cx = o.x + ow / 2, by = o.y + oh; ctx.save(); ctx.translate(cx, by); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 3.4, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-8, -7, -6, -9); ctx.lineTo(6, -9); ctx.quadraticCurveTo(8, -7, 8, 0); ctx.closePath(); paint(ctx, lg(ctx, -8, 0, 8, 0, [[0, '#8a5a30'], [1, '#4a2f18']]), OUT, 1); ell(ctx, 0, -9, 6, 2.6, '#c9a066', OUT, 0.9); ell(ctx, 0, -9, 3, 1.2, null, '#a07a44', 0.7); ctx.restore(); }
    const ORE = { rock_copper: ['#d9822b', '#ffb460'], rock_tin: ['#b8c8d8', '#f0f8ff'], rock_iron: ['#a0522d', '#d98a5a'], rock_coal: ['#26262e', '#5a5a68'], rock_mithril: ['#3f78d0', '#a9d0ff'] };
    function drawRock(ctx, o, t) {
        const ow = o.w || 30, oh = o.h || 30, cx = o.x + ow / 2, by = o.y + oh, s = ow / 30, ore = ORE[o.type] || ['#c8c8c8', '#fff'];
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx + 3, by - 1, 15 * s, 4.4 * s, 0, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(cx, by); ctx.scale(s, oh / 30);
        const depleted = o.active === false;
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-15, -9); ctx.lineTo(-9, -21); ctx.lineTo(0, -26); ctx.lineTo(10, -22); ctx.lineTo(15, -11); ctx.lineTo(14, 0); ctx.closePath();
        paint(ctx, lg(ctx, -15, -26, 15, 0, [[0, depleted ? '#7a7a7e' : '#a0a3a8'], [1, depleted ? '#3e3e42' : '#4a4d54']]), OUT, 1.5);
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(-9, -21); ctx.lineTo(0, -26); ctx.lineTo(-2, -14); ctx.lineTo(-12, -10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(10, -22); ctx.lineTo(15, -11); ctx.lineTo(4, -12); ctx.closePath(); ctx.fill();
        if (!depleted) { [[-6, -14, 4.6], [5, -9, 5.4], [1, -20, 3.6], [-9, -5, 3.4]].forEach((p, i) => { ell(ctx, p[0], p[1], p[2], p[2] * 0.8, rg(ctx, p[0] - 1, p[1] - 1, 0.5, p[2], [[0, ore[1]], [1, ore[0]]]), OUT, 0.8); const tw = (sin(t * 3 + i * 2 + o.x) + 1) / 2; if (tw > 0.85) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(p[0] - 0.6, p[1] - 3, 1.2, 6); ctx.fillRect(p[0] - 3, p[1] - 0.6, 6, 1.2); } }); }
        ctx.restore();
    }
    /* item no chão: luz fraca na cor da raridade (rarity.js), sombra e o ícone boiando de leve; o que acabou de cair dá um pulinho (o id nasce do relógio: newEntId) */
    function drawGroundItem(ctx, o, t, icon) {
        const ow = o.w || 20, oh = o.h || 20, cx = o.x + ow / 2, fy = o.y + oh / 2 + 9, R = root.Rarity, r = R && o.item ? R.of(root.ItemLv ? ItemLv.face(o) : o.item) : 0, seed = (o.x * 0.7 + o.y * 1.3) % 6.28;
        const age = typeof o.id === 'number' && o.id > 1e14 ? (Date.now() - o.id / 100) / 420 : 9, hop = age >= 0 && age < 1 ? sin(age * PI) * 18 + (age > 0.75 ? sin((age - 0.75) * 4 * PI) * 3 : 0) : 0;
        const cy = fy - 13 + sin(t * 2.4 + seed) * 1.2 - hop, S = 28;
        if (R) R.glow(ctx, r, cx, fy - 1, t, seed);
        ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(cx, fy, 9 - hop * 0.2, 3 - hop * 0.06, 0, 0, TAU); ctx.fill();
        if (window.Icons && o.item) { try { ctx.drawImage(Icons.canvas(o.item), cx - S / 2, cy - S / 2, S, S); } catch (e) { } } else { ctx.font = '16px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(icon, cx, cy); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic'; }
        if (R) R.sparks(ctx, r, cx, fy, t, seed);
    }
    function drawStation(ctx, o, t) {   // fornalha, bigorna, banco, fogueira, pesca, portal
        const ow = o.w || 30, oh = o.h || 30, x = o.x, y = o.y;
        if (o.type === 'furnace') {
            const bw = max(ow, 34), bx = x + ow / 2 - bw / 2; ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x + ow / 2, y + oh, bw * 0.55, 5, 0, 0, TAU); ctx.fill();
            bricks(ctx, bx, y + oh * 0.2, bw, oh * 0.8, '#7b7e85', 9, 6); ctx.strokeStyle = OUT; ctx.lineWidth = 1.4; ctx.strokeRect(bx, y + oh * 0.2, bw, oh * 0.8);
            const mx = x + ow / 2, my = y + oh * 0.68; ctx.fillStyle = '#0a0706'; ctx.beginPath(); ctx.moveTo(mx - 9, y + oh); ctx.lineTo(mx - 9, my - 2); ctx.arc(mx, my - 2, 9, PI, 0); ctx.lineTo(mx + 9, y + oh); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1.6; ctx.stroke();
            glow(ctx, mx, my + 4, 26, '#ff7a2a', 0.7 + sin(t * 9) * 0.1);
            for (let i = 0; i < 4; i++) { const p = (t * 1.6 + i / 4) % 1; ell(ctx, mx + sin(t * 5 + i * 2) * 4, y + oh - 2 - p * 14, 3.4 * (1 - p) + 0.6, 5 * (1 - p) + 1, p < 0.5 ? '#ffd24a' : '#ff5a1a', null); }
            bricks(ctx, x + ow / 2 - 5, y - 8, 10, 14, '#6a4a3a', 6, 5); smoke(ctx, x + ow / 2, y - 8, t, hash(o.x));
        } else if (o.type === 'anvil') {
            ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x + ow / 2, y + oh, 15, 4, 0, 0, TAU); ctx.fill();
            rrect(ctx, x + ow / 2 - 7, y + oh * 0.55, 14, oh * 0.45, 2, lg(ctx, 0, y, 0, y + oh, [[0, '#6a6d74'], [1, '#2e3036']]), OUT, 1.2);
            ctx.beginPath(); ctx.moveTo(x + 2, y + oh * 0.2); ctx.lineTo(x + ow - 2, y + oh * 0.2); ctx.lineTo(x + ow + 3, y + oh * 0.35); ctx.lineTo(x + ow - 4, y + oh * 0.55); ctx.lineTo(x + 6, y + oh * 0.55); ctx.lineTo(x - 4, y + oh * 0.36); ctx.closePath(); paint(ctx, lg(ctx, 0, y + oh * 0.2, 0, y + oh * 0.55, [[0, '#dfe3e8'], [0.4, '#8a9098'], [1, '#3a3d44']]), OUT, 1.3);
            const sp = sin(t * 4 + o.x); if (sp > 0.6) { ctx.fillStyle = '#ffd24a'; ctx.fillRect(x + ow * 0.4, y + 2 - (sp - 0.6) * 8, 1.6, 1.6); ctx.fillRect(x + ow * 0.6, y + 4 - (sp - 0.6) * 6, 1.4, 1.4); }
        } else if (o.type === 'bank') {
            ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x + ow / 2, y + oh, ow * 0.55, 5, 0, 0, TAU); ctx.fill();
            rrect(ctx, x, y + 4, ow, oh - 4, 3, lg(ctx, 0, y, 0, y + oh, [[0, '#8a5a30'], [1, '#4a2f18']]), OUT, 1.4); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + i * ow / 6, y + 6); ctx.lineTo(x + i * ow / 6, y + oh - 2); ctx.stroke(); }
            rrect(ctx, x - 3, y, ow + 6, 8, 2, lg(ctx, 0, y, 0, y + 8, [[0, '#e8c04a'], [1, '#a8842a']]), OUT, 1.2);
            [[0.25, 0], [0.5, -3], [0.72, 0]].forEach((c, i) => { ell(ctx, x + ow * c[0], y + 1 + c[1], 4, 2.2, '#f6d24a', OUT, 0.7); ell(ctx, x + ow * c[0], y - 1 + c[1], 4, 2.2, '#ffe27a', OUT, 0.7); });
            ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3; ctx.strokeText('BANCO', x + ow / 2, y - 6); ctx.fillStyle = '#f6d24a'; ctx.fillText('BANCO', x + ow / 2, y - 6); ctx.textAlign = 'start';
        } else if (o.type === 'fire') {
            glow(ctx, x + ow / 2, y + oh * 0.6, 40, '#ff8a3a', 0.5 + sin(t * 9) * 0.08);
            [[-0.35, 0], [0.35, 0], [0, 0.04]].forEach(l => { ctx.save(); ctx.translate(x + ow / 2, y + oh - 4); ctx.rotate(l[0]); rrect(ctx, -10, -2, 20, 5, 2, '#6a4326', OUT, 0.9); ctx.restore(); });
            for (let i = 0; i < 9; i++) { const p = (t * 1.5 + i / 9) % 1, fx = x + ow / 2 + sin(t * 6 + i * 1.9) * 5 * (1 - p), fy = y + oh - 6 - p * (oh - 4); ell(ctx, fx, fy, (5 - p * 3.6) * (ow / 30), (7 - p * 5) * (oh / 30), p < 0.3 ? 'rgba(255,240,150,0.95)' : p < 0.65 ? 'rgba(255,150,40,0.85)' : 'rgba(220,60,20,0.55)', null); }
            for (let i = 0; i < 4; i++) { const p = (t * 0.8 + i / 4) % 1; ctx.fillStyle = 'rgba(255,200,80,' + (1 - p) + ')'; ctx.fillRect(x + ow / 2 + sin(t * 3 + i * 4) * 10, y + oh - p * 40, 1.5, 1.5); }
        } else if (o.type === 'fishing_spot') {
            if (root.WaterLife && root.WaterLife.shoal(ctx, o, t)) return;
            const cx = x + ow / 2, cy = y + oh / 2;
            for (let i = 0; i < 3; i++) { const p = (t * 0.55 + i / 3) % 1; ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - p)) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(cx, cy, ow * 0.15 + p * ow * 0.42, oh * 0.08 + p * oh * 0.2, 0, 0, TAU); ctx.stroke(); }
            ctx.fillStyle = 'rgba(30,90,160,0.28)'; ctx.beginPath(); ctx.ellipse(cx, cy, ow * 0.5, oh * 0.32, 0, 0, TAU); ctx.fill();
            const jp = (t * 0.4 + hash(o.x) * 3) % 1; if (jp < 0.22) { const q = jp / 0.22; ctx.save(); ctx.translate(cx + sin(o.x) * 6, cy - sin(q * PI) * 14); ctx.rotate(-1 + q * 2); ell(ctx, 0, 0, 5, 2.4, '#dfe8f0', OUT, 0.7); tri(ctx, -4, 0, -8, -2.4, -8, 2.4, '#9ab', null); ell(ctx, 1.6, -0.6, 0.7, 0.7, '#111'); ctx.restore(); }
            for (let b = 0; b < 4; b++) { const p = (t * 0.7 + b * 0.27) % 1; ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - p)) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx + sin(b * 2.3) * ow * 0.25, cy - p * 10, 1.4 + p, 0, TAU); ctx.stroke(); }
        } else if (o.type === 'portal') {
            const cx = x + ow / 2, cy = y + oh / 2; glow(ctx, cx, cy, ow * 0.9, '#a35cff', 0.55);
            ctx.save(); ctx.translate(cx, cy); for (let r = 0; r < 3; r++) { ctx.save(); ctx.rotate(t * (r % 2 ? -1 : 1) * (0.9 + r * 0.4)); ctx.strokeStyle = ['#e8c8ff', '#b86bff', '#6a2fd0'][r]; ctx.lineWidth = 3 - r * 0.6; ctx.setLineDash([9 - r * 2, 5]); ctx.beginPath(); ctx.ellipse(0, 0, ow * (0.46 - r * 0.09), oh * (0.46 - r * 0.09), 0, 0, TAU); ctx.stroke(); ctx.restore(); } ctx.setLineDash([]);
            const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, ow * 0.34); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, 'rgba(190,120,255,0.75)'); gr.addColorStop(1, 'rgba(60,20,120,0.2)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, ow * 0.34, oh * 0.34, 0, 0, TAU); ctx.fill();
            for (let i = 0; i < 8; i++) { const a = t * 1.5 + i * PI / 4, rr = ow * 0.5 * ((t * 0.5 + i / 8) % 1); ctx.fillStyle = 'rgba(230,200,255,0.9)'; ctx.fillRect(cos(a) * rr - 1, sin(a) * rr - 1, 2, 2); } ctx.restore();
            ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3; const pl = (o.name && o.name !== 'Chão') ? o.name : 'Portal'; ctx.strokeText(pl, cx, y - 6); ctx.fillStyle = '#efdcff'; ctx.fillText(pl, cx, y - 6); ctx.textAlign = 'start';
        }
    }

    /* ============================================================
       EFEITOS E AMBIENTE
       ============================================================ */
    const FX = [];
    const fxFull = () => FX.length > (root.Quality ? root.Quality.fxCap() : 400);   // limite de partículas conforme os gráficos
    function burst(x, y, col, n, spd) { if (fxFull()) return; for (let i = 0; i < (n || 10); i++) { const a = Math.random() * TAU, s = (0.6 + Math.random() * 1.6) * (spd || 1); FX.push({ x, y, vx: cos(a) * s, vy: sin(a) * s - 0.8, life: 30 + Math.random() * 20, max: 50, col: col || '#fff', r: 1.5 + Math.random() * 2.2, g: 0.05 }); } { const cap = window.Quality ? Quality.fxCap() : 400; if (FX.length > cap) FX.splice(0, FX.length - cap); } }
    function poof(x, y) { if (fxFull()) return; for (let i = 0; i < 12; i++) { const a = Math.random() * TAU; FX.push({ x, y, vx: cos(a) * 1.2, vy: sin(a) * 0.7 - 0.3, life: 30, max: 30, col: 'rgba(230,230,235,', r: 4 + Math.random() * 5, g: -0.01, soft: true }); } burst(x, y, '#ffd24a', 8, 1.2); }
    function fxStep() { for (let i = FX.length - 1; i >= 0; i--) { const p = FX[i]; p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; if (p.life <= 0) FX.splice(i, 1); } }
    function puff(x, y, col, n, rad, up) { if (fxFull()) return; for (let i = 0; i < (n || 2); i++) FX.push({ x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 0.6, vy: -(up || 0.25) - Math.random() * 0.25, life: 22, max: 22, col: col || 'rgba(160,140,110,', r: (rad || 3) * (0.7 + Math.random() * 0.6), g: -0.004, soft: true }); { const cap = window.Quality ? Quality.fxCap() : 400; if (FX.length > cap) FX.splice(0, FX.length - cap); } }
    function fxDraw(ctx) {   // partículas soltas em pixel (grade de 2 unidades, como o resto da arte)
        for (const p of FX) {
            const a = max(0, p.life / p.max), x = Math.round(p.x / 2) * 2, y = Math.round(p.y / 2) * 2;
            if (p.soft) { const r = Math.max(2, Math.round(p.r * (2 - a) / 2) * 2), k = Math.round(r * 0.3) * 2; ctx.fillStyle = p.col + (a > 0.5 ? 0.42 : 0.2) + ')'; ctx.fillRect(x - r, y - k, r * 2, k * 2); if (r > k) { ctx.fillRect(x - k, y - r, k * 2, r - k); ctx.fillRect(x - k, y + k, k * 2, r - k); } }
            else { const s = a > 0.55 && p.r > 2 ? 4 : 2; ctx.globalAlpha = a > 0.25 ? 1 : 0.5; ctx.fillStyle = p.col; ctx.fillRect(x, y, s, s); ctx.globalAlpha = 1; }
        }
    }

    let _vig = null, _vigKey = '', _motes = [], _ffg = null;
    const dot = root.Atlas ? Atlas.rect : (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    function fireflyGlow() { if (_ffg) return _ffg; const c = document.createElement('canvas'); c.width = c.height = 56; glow(c.getContext('2d'), 28, 28, 28, '#d8ff7a', 1); return (_ffg = root.Atlas ? Atlas.still(c) : c); }   // brilho do vaga-lume, pintado uma vez só
    function drawAmbient(ctx, W, H, m, t) {
        const key = W + 'x' + H; if (!_vig || _vigKey !== key) { _vig = ctx.createRadialGradient(W / 2, H / 2, min(W, H) * 0.35, W / 2, H / 2, max(W, H) * 0.75); _vig.addColorStop(0, 'rgba(0,0,0,0)'); _vig.addColorStop(1, 'rgba(0,0,10,0.42)'); _vigKey = key; }
        ctx.fillStyle = _vig; ctx.fillRect(0, 0, W, H);
        const name = ((m && (m.name || m.id)) || '').toLowerCase(); const dark = /covil|caverna|cave|dragon|dragão/.test(name), forest = /floresta|forest|bosque/.test(name);
        if (root.Quality && root.Quality.level === 0) { if (dark) { ctx.fillStyle = 'rgba(40,0,60,0.14)'; ctx.fillRect(0, 0, W, H); } return; }   // gráficos Baixo: sem partículas ambientes
        if (_motes.length < 26) for (let i = _motes.length; i < 26; i++) _motes.push({ x: Math.random(), y: Math.random(), s: 0.3 + Math.random(), p: Math.random() * 6 });
        for (const q of _motes) { q.y -= (dark ? 0.0016 : forest ? 0.0004 : -0.0004) * q.s * Fps.k; q.x += sin(t * 0.6 + q.p) * 0.0006 * Fps.k; if (q.y < -0.02) q.y = 1.02; if (q.y > 1.02) q.y = -0.02; const x = q.x * W, y = q.y * H;
            if (dark) { ctx.fillStyle = 'rgba(255,' + (90 + q.s * 60) + ',40,' + (0.5 * (0.5 + 0.5 * sin(t * 3 + q.p))) + ')'; ctx.fillRect(x, y, 2, 2); }
            else if (forest) { const a = 0.3 + 0.7 * max(0, sin(t * 1.6 + q.p * 3)); ctx.globalAlpha = 0.6 * a; ctx.drawImage(fireflyGlow(), x - 7, y - 7, 14, 14); ctx.globalAlpha = a; dot(ctx, '#ffffc8', x - 1, y - 1, 2, 2); ctx.globalAlpha = 1; }
            else dot(ctx, 'rgba(255,255,230,0.35)', x, y, 1.6, 1.6); }
        if (dark) { ctx.fillStyle = 'rgba(40,0,60,0.14)'; ctx.fillRect(0, 0, W, H); }
    }

    /* ============================================================
       CACHE DE SPRITES (árvores, prédios, decoração): desenha uma vez num canvas e depois só drawImage
       ============================================================ */
    const SPR = new Map(); let sprPx = 0; const SPR_MAX = 14e6, SPR_N = 900, BUILD_PER_FRAME = 10;
    function sprTouch(k) { const v = SPR.get(k); if (v) { SPR.delete(k); SPR.set(k, v); } return v; }
    function sprPut(k, v) { SPR.set(k, v); sprPx += v.px; while ((sprPx > SPR_MAX || SPR.size > SPR_N) && SPR.size > 1) { const k0 = SPR.keys().next().value, v0 = SPR.get(k0); sprPx -= v0.px; SPR.delete(k0); } }
    function mkCanvas(w, h, read) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d', read || (root.PX && PX.on && PX.on()) ? { willReadFrequently: true } : undefined)]; }   // em pixel art estes desenhos são copiados para outro canvas e lidos: se morassem na placa de vídeo, cada cópia parava o jogo esperando por ela
    const snapX = (x) => Math.round(x + _cam.x) - _cam.x, snapY = (y) => Math.round(y + _cam.y) - _cam.y;
    const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

    /* ---- árvore: sprite único por árvore (sem balanço); o balanço ao vivo vira um deslocamento de 1px só na copa ---- */
    function drawTreeC(ctx, o, t) {
        const ow = o.w || 40, oh = o.h || 50, s = ow / 40, vs = oh / 50, tk = treeKindOf(o), key = 'T|' + (o.id || 1) + '|' + ow + '|' + oh + '|' + tk;
        let sp = sprTouch(key);
        if (!sp) {
            if (_built >= BUILD_PER_FRAME) return drawTree(ctx, o, t);
            _built++; const W = Math.ceil(92 * s) + 4, top = Math.ceil(80 * vs) + 2, H = top + Math.ceil(10 * s) + 4, [c, g] = mkCanvas(W, H);
            const fo = { x: W / 2 - ow / 2, y: top - oh, w: ow, h: oh, id: o.id, type: 'tree', tk, _ns: true }; drawTree(g, fo, -(W / 2) * 0.04 / 1.1);   // t escolhido para o balanço ser zero
            sp = { c, W, H, top, px: W * H, cut: Math.max(1, Math.round(top - 27 * vs)) }; sprPut(key, sp);
        }
        const cx = o.x + ow / 2, by = o.y + oh, X = snapX(cx - sp.W / 2), Y = snapY(by - sp.top), sw = Math.round(sin(t * 1.1 + cx * 0.04) * 1.6 * 0.6);
        if (hiQ()) { ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.ellipse(cx + 6 * s, by - 1, 18 * s, 5 * s, 0, 0, TAU); ctx.fill(); }
        ctx.drawImage(sp.c, 0, 0, sp.W, sp.cut, X + sw, Y, sp.W, sp.cut);            // copa (balança)
        ctx.drawImage(sp.c, 0, sp.cut, sp.W, sp.H - sp.cut, X, Y + sp.cut, sp.W, sp.H - sp.cut);   // tronco
    }

    /* ---- prédios e decoração: detecta se o desenho é estático (mesma imagem em tempos/ids diferentes); fumaça e bandeira viram "overlay" ao vivo ---- */
    const KIND = {};   // chave do tipo -> { anim, idDep, overlay? }
    function renderTo(g, fn, t, o) { g.save(); fn(g, t, o); g.restore(); }
    function pixels(c) { return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }
    function classify(kk, W, H, draw) {   // draw(g, t, id) desenha no espaço do sprite
        const info = { anim: false, idDep: false, rec: null };
        try {
            const mk = () => mkCanvas(W, H, true);
            const [c1, g1] = mk(); _rec = []; draw(g1, 0, 1); const rec1 = _rec; _rec = null;
            const [c2, g2] = mk(); _rec = []; draw(g2, 0.41, 1); _rec = null;
            const [c3, g3] = mk(); _rec = []; draw(g3, 0, 2); _rec = null;
            const p1 = pixels(c1), p2 = pixels(c2), p3 = pixels(c3);
            let big = 0; for (let i = 0; i < p1.length; i += 4) { if (abs(p1[i] - p2[i]) > 28 || abs(p1[i + 1] - p2[i + 1]) > 28 || abs(p1[i + 2] - p2[i + 2]) > 28 || abs(p1[i + 3] - p2[i + 3]) > 28) big++; }
            info.anim = big > 420;   // movimentos minúsculos (sino, catavento, franja do toldo) ficam parados no cache; movimento de verdade continua ao vivo
            info.idDep = !same(p1, p3); info.rec = rec1.length ? rec1 : null;
        } catch (e) { _rec = null; info.anim = true; }
        KIND[kk] = info; return info;
    }
    function spriteDraw(ctx, o, kk, ox, oy, bw, bh, sx, sy, mL, mT, drawFn, liveFn, id) {
        // bw/bh = tamanho do sprite em px; (mL,mT) = margem esquerda/superior em unidades locais; drawFn(g,t,fo) desenha em unidades locais
        let info = KIND[kk];
        const W = Math.ceil(bw), H = Math.ceil(bh);
        const local = (g, t, idv) => { g.translate(mL * sx, mT * sy); g.scale(sx, sy); drawFn(g, t, Object.assign({}, o, { x: 0, y: 0, id: idv })); };
        if (!info) { if (_built >= BUILD_PER_FRAME) return liveFn(); _built++; info = classify(kk, W, H, local); }
        if (info.anim) return liveFn();
        const key = 'S|' + kk + '|' + W + 'x' + H + '|' + (info.idDep ? id : 0);
        let sp = sprTouch(key);
        if (!sp) {
            if (_built >= BUILD_PER_FRAME) return liveFn(); _built++;
            const [c, g] = mkCanvas(W, H); let rec = null; if (info.rec) _rec = []; local(g, 0, id); if (info.rec) { rec = _rec; _rec = null; }
            sp = { c, px: W * H, rec }; sprPut(key, sp);
        }
        ctx.drawImage(sp.c, snapX(ox - mL * sx), snapY(oy - mT * sy));
        if (sp.rec) {   // fumaça/bandeiras ao vivo, na mesma posição em que foram anotadas
            const tt = performance.now() / 1000;
            for (const r of sp.rec) { if (r.k === 'glass') continue;   // vidraça: só no desenho em pixels (pixelbuild.js)
                ctx.save(); ctx.translate(ox - mL * sx, oy - mT * sy);
                ctx.transform(r.m.a, r.m.b, r.m.c, r.m.d, r.m.e, r.m.f);
                const a = r.a.slice(); a[r.ti] = tt; r.f(ctx, ...a); ctx.restore();
            }
        }
    }
    function drawBuildingC(ctx, o, t) {
        const cat = CAT().BUILDINGS; const style = (o.style && B[o.style]) ? o.style : 'cottage'; const d = cat[style] || { w: 104, h: 96 };
        const ow = o.w || d.w, oh = o.h || d.h, sx = ow / d.w, sy = oh / d.h, ML = 26, MR = 26, MT = 76, MB = 14;
        if (ow * oh > 400000) return drawBuilding(ctx, o, t);
        spriteDraw(ctx, o, 'B|' + style + '|' + (o.v || 0) + '|' + (o.sign || ''), o.x, o.y, (d.w + ML + MR) * sx, (d.h + MT + MB) * sy, sx, sy, ML, MT, (g, tt, fo) => { try { B[style](g, tt, fo); } catch (e) { console.error('[art] prédio', style, e); } }, () => drawBuilding(ctx, o, t), o.id || 1);
    }
    function drawDecorC(ctx, o, t) {
        const cat = CAT().DECOR; const d = cat[o.kind], fn = D[o.kind]; if (!d || !fn || fn._live) return drawDecor(ctx, o, t);   // _live: decoração sempre animada (townart.js)
        const ow = o.w || d.w, oh = o.h || d.h, sx = ow / d.w, sy = oh / d.h, ML = 14, MR = 14, MT = 26, MB = 8;
        if (ow * oh > 200000) return drawDecor(ctx, o, t);
        spriteDraw(ctx, o, 'D|' + o.kind + (o.v ? '|' + o.v : '') + (o.tone ? ':' + o.tone : ''), o.x, o.y, (d.w + ML + MR) * sx, (d.h + MT + MB) * sy, sx, sy, ML, MT, (g, tt, fo) => { try { fn(g, tt, fo); } catch (e) { console.error('[art] decor', o.kind, e); } }, () => drawDecor(ctx, o, t), o.id || 1);
    }

    function tickAll() { A.nextTick(); fxStep(); }   // uma vez por passo do jogo

    Object.assign(A, { groundPeek, groundAsk, groundWaiting, groundListen, scenic, _KIND: KIND, recBuild, winLevel, kit: { bricks, plaster, beam, tilesRoof, thatch, win, door, shadowBase, live, glass, flag, pick, smoke }, isWater, nearestLand, drawSubmerged, cam, camPos: _cam, paintsBaked, drawWaterAnim, drawBuilding: drawBuildingC, drawDecor: drawDecorC, hitboxFor, drawGround, buildTile, drawVeil, veilFor, veiled, groundMissing: () => _missing, drawPaint, groundRegion, patchGround, paintSig, paintAdjacency, drawTree: drawTreeC, drawStump, drawRock, drawGroundItem, drawStation, burst, poof, puff, fxDraw, tickAll, drawAmbient, B, D });
})(typeof window !== 'undefined' ? window : globalThis);
