/* ============================================================
   MiniScape 2D - PIXEL ART do cenário: árvores (todas as espécies), tocos,
   pedras/minérios e estações (fornalha, bigorna, banco, fogueira).
   Mesmo tamanho, posição e área de clique do desenho antigo: só troca o desenho.
   Copa das árvores separada do tronco para balançar com o vento (mais forte com chuva/tempestade).
   Liga/desliga junto com o resto do pixel art (PX.on()).
   ============================================================ */
(function (root) {
    'use strict';
    const Art = root.Art, PX = root.PX; if (!Art || !PX || !PX.Buf) return;
    const U = 2, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, rnd = Math.round, max = Math.max, min = Math.min;
    const orig = { drawTree: Art.drawTree, drawStump: Art.drawStump, drawRock: Art.drawRock, drawStation: Art.drawStation };
    const hiQ = () => !root.Quality || root.Quality.level > 0;
    const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const hid = (id) => { let n = Number(id); if (!isFinite(n)) { const s = String(id); n = 0; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 1000003; } const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const ramp4 = (a) => a;   // paletas já vêm como [funda, sombra, base, luz]

    /* ---------- copa: bolos de folhas sobrepostos, luz de cima-esquerda, sombra entre os bolos ---------- */
    function canopy(B, clumps, P, seed, o) {
        o = o || {};
        const own = new Int16Array(B.w * B.h).fill(-1);
        clumps.forEach((c, i) => {
            for (let y = Math.floor(c[1] - c[2]); y <= Math.ceil(c[1] + c[2]); y++) for (let x = Math.floor(c[0] - c[2] * (c[3] || 1)); x <= Math.ceil(c[0] + c[2] * (c[3] || 1)); x++) {
                if (x < 0 || y < 0 || x >= B.w || y >= B.h) continue;
                const dx = (x + 0.5 - c[0]) / (c[2] * (c[3] || 1)), dy = (y + 0.5 - c[1]) / c[2], r2 = dx * dx + dy * dy;
                const edge = 1 - 0.16 * h2(x, y, seed + i);   // borda recortada de folhas
                if (r2 <= edge) own[y * B.w + x] = i;
            }
        });
        for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
            const i = own[y * B.w + x]; if (i < 0) continue; const c = clumps[i];
            const dx = (x + 0.5 - c[0]) / (c[2] * (c[3] || 1)), dy = (y + 0.5 - c[1]) / c[2];
            let l = -(dx * 0.62 + dy * 0.78);   // -1 (sombra) .. 1 (luz)
            const below = y + 1 < B.h ? own[(y + 1) * B.w + x] : -1, right = x + 1 < B.w ? own[y * B.w + x + 1] : -1;
            if ((below > i && below >= 0) || (right > i && right >= 0 && dx > 0.3)) l = -0.9;   // borda de um bolo que fica atrás de outro
            const d = (x + y) & 1, n = h2(x, y, seed);
            let k = l > 0.45 ? 3 : l > 0.08 ? 2 : l > -0.42 ? 1 : 0;
            if (k === 3 && l < 0.6 && d) k = 2; else if (k === 2 && l < 0.18 && d) k = 1; else if (k === 1 && l < -0.3 && d) k = 0;   // dither nas transições
            if (n > 0.9 && k < 3) k++; else if (n < 0.06 && k > 0) k--;   // textura de folhinhas
            B.set(x, y, P[k]);
        }
        return own;
    }
    function trunkPx(B, cx, by, top, w0, w1, P, flare) {   // tronco afinando com raízes; luz à esquerda
        for (let y = top; y <= by; y++) {
            const t = (y - top) / max(1, by - top), w = w1 + (w0 - w1) * t * t + (y >= by - 1 && flare ? 2 : 0), x0 = rnd(cx - w / 2);
            for (let i = 0; i < rnd(w); i++) { const u = i / max(1, rnd(w) - 1); B.set(x0 + i, y, u < 0.25 ? P[3] : u > 0.75 ? P[0] : (h2(x0 + i, y, 7) > 0.8 ? P[1] : P[2])); }
        }
    }
    function branch(B, x0, y0, x1, y1, P) { B.line(x0, y0, x1, y1, P[2]); B.line(x0 + 1, y0, x1 + 1, y1, P[1]); }

    const BARK = ['#3a2416', '#5a3a22', '#7a5230', '#9a6e42'], BARK_D = ['#2a1e16', '#40302a', '#5e4a3a', '#7e6a58'];
    const LEAF = {
        normal: ['#1d4a2a', '#2f7a3a', '#4fae48', '#8fd86a'], oak: ['#173a22', '#2a6a32', '#45953f', '#7cc35a'], maple: ['#5a1a10', '#a8361c', '#e0602a', '#ffb04a'],
        cherry: ['#7a2e5a', '#c25a92', '#f08cb8', '#ffd6e8'], magic: ['#2a1650', '#5a2fa0', '#9a64e0', '#e0c4ff'], willow: ['#164a3a', '#2a7a5a', '#4fbf86', '#a6f0c0'],
        yew: ['#0d2a22', '#1f5f4a', '#3f8f6e', '#7ac0a0'], pine: ['#0f3a24', '#1f6a3a', '#3a9a50', '#7ad07a'], birch: ['#3a5a14', '#6a9a26', '#9ccc3c', '#d5f07a'], palm: ['#1d4a1a', '#2f7a2a', '#58c85a', '#a8ee7a']
    };
    const OWN = { cherry: 1, magic: 1, maple: 1, palm: 1, dead: 1 };   // copas que não puxam para a cor do chão
    const TW = 52, TH = 64, FX = 26, FY = 62;   // sprite da árvore (px da arte); pés em (FX, FY); tamanho padrão do jogo 76x96

    // cada espécie devolve { trunk: Buf, crown: Buf } (a copa balança, o tronco não)
    function buildTree(kind, id, snow, soil) {
        const T = new PX.Buf(TW, TH), C = new PX.Buf(TW, TH), r = (k) => hid((id || 1) * 7.13 + k), cx = FX, by = FY;
        const L = soil && !OWN[kind] ? root.Rooted.tint(LEAF[kind] || LEAF.normal, soil) : LEAF[kind] || LEAF.normal;
        if (kind === 'pine' || kind === 'yew') {
            trunkPx(T, cx, by, by - 12, 5, 3, kind === 'yew' ? BARK_D : BARK, true);
            const tiers = [[by - 9, 17], [by - 18, 14], [by - 26, 11], [by - 34, 8], [by - 41, 5]];
            tiers.forEach((tr, i) => {
                const [y0, hw] = tr, hh = 12 - i;
                for (let y = y0 - hh; y <= y0; y++) {
                    const k = (y - (y0 - hh)) / hh, w = hw * k + 1;
                    for (let x = rnd(cx - w); x <= rnd(cx + w); x++) {
                        const u = (x - (cx - w)) / (2 * w), saw = (y === y0 && ((x + i) % 3 === 0));
                        if (saw) continue;
                        let c = u < 0.35 ? 3 : u < 0.6 ? 2 : u < 0.85 ? 1 : 0; if (y >= y0 - 1) c = max(0, c - 1); if (((x + y) & 1) && u > 0.55 && u < 0.62) c = 1; if (h2(x, y, i) > 0.92) c = min(3, c + 1);
                        C.set(x, y, L[c]);
                    }
                }
            });
            if (kind === 'yew') for (let i = 0; i < 9; i++) C.set(rnd(cx - 12 + r(i) * 24), rnd(by - 40 + r(i + 20) * 30), r(i + 40) > 0.5 ? '#d8283a' : '#ff5a5a');
        } else if (kind === 'birch') {
            for (let y = by - 30; y <= by; y++) { const w = y > by - 2 ? 5 : 4; for (let i = 0; i < w; i++) T.set(cx - 2 + i, y, i === 0 ? '#ffffff' : i === w - 1 ? '#b8b0a0' : '#e8e4d8'); if (h2(cx, y, 3) > 0.7) T.set(cx - 1 + (y & 1), y, '#2a2a2a'); }
            branch(T, cx, by - 22, cx - 7, by - 32, ['#2a2a2a', '#b8b0a0', '#e8e4d8']); branch(T, cx, by - 26, cx + 6, by - 36, ['#2a2a2a', '#b8b0a0', '#e8e4d8']);
            canopy(C, [[cx - 9, by - 34, 8, 0.9], [cx + 9, by - 36, 8, 0.9], [cx, by - 30, 8, 1.1], [cx - 2, by - 44, 9, 1], [cx + 5, by - 48, 6, 1]], L, 31);
        } else if (PX.Scene && (kind === 'palm' || kind === 'dead')) {   // pixelscene.js: as mesmas da decoração
            PX.Scene.tree(kind, T, C, cx, by, id || 1);
        } else if (kind === 'palm') {
            let x = cx, prev = null;
            for (let y = by; y >= by - 38; y--) { const k = (by - y) / 38, xx = rnd(cx + sin(k * 1.6) * 6 * k); for (let i = 0; i < 4; i++) T.set(xx - 2 + i, y, (y % 4 === 0) ? '#6a4a24' : i === 0 ? '#d8a860' : i === 3 ? '#7a5228' : '#a8793f'); x = xx; }
            const hx = x, hy = by - 39;
            for (let f = 0; f < 7; f++) {
                const a = -PI + (f / 6) * PI, L0 = 15 + (f % 2) * 3;
                for (let s = 0; s <= L0; s++) { const u = s / L0, fx = hx + cos(a) * s, fy = hy + sin(a) * s * 0.55 + u * u * 9; C.set(rnd(fx), rnd(fy), L[u < 0.5 ? 3 : 2]); C.set(rnd(fx), rnd(fy) + 1, L[1]); if (s % 2 === 0 && u > 0.2) { C.set(rnd(fx), rnd(fy) + 2, L[1]); C.set(rnd(fx) + (cos(a) > 0 ? -1 : 1), rnd(fy) + 2, L[0]); } }
            }
            [[-2, 2], [2, 3], [0, 4]].forEach(p => { C.set(hx + p[0], hy + p[1], '#5a3a1a'); C.set(hx + p[0] + 1, hy + p[1], '#7a5228'); C.set(hx + p[0], hy + p[1] + 1, '#3a2410'); });
        } else if (kind === 'dead') {
            trunkPx(T, cx, by, by - 24, 6, 3, BARK_D, true);
            const br = [[cx, by - 22, cx - 9, by - 36], [cx, by - 24, cx + 8, by - 40], [cx - 5, by - 30, cx - 13, by - 32], [cx + 4, by - 33, cx + 12, by - 31], [cx + 8, by - 40, cx + 6, by - 50], [cx - 9, by - 36, cx - 8, by - 46]];
            br.forEach(b => branch(C, b[0], b[1], b[2], b[3], BARK_D));
        } else {   // folhosas: comum, carvalho, bordo, cerejeira, mágica, salgueiro
            const big = kind === 'oak' ? 1.12 : 1, bark = kind === 'cherry' ? ['#2a1418', '#4a2a2a', '#6a3e3a', '#8a5a52'] : kind === 'magic' ? ['#1e1030', '#3a2458', '#5a3a80', '#7a5aa8'] : kind === 'willow' ? BARK_D : BARK;
            trunkPx(T, cx, by, by - 26, 7 * big, 4, bark, true);
            branch(T, cx - 1, by - 20, cx - 9, by - 30, bark); branch(T, cx, by - 22, cx + 9, by - 32, bark);
            const K = (a, b, c, d) => [cx + a * big, by + b * big, c * big, d || 1];
            let cl = kind === 'willow'
                ? [K(-12, -36, 8, 1.1), K(12, -37, 8, 1.1), K(0, -40, 10, 1.25), K(-5, -47, 7), K(6, -47, 7)]
                : [K(-13, -32, 9), K(13, -33, 9), K(0, -30, 10, 1.2), K(-9, -42, 10), K(9, -43, 9.5), K(0, -50, 10), K(-3, -38, 10, 1.1)];
            cl.sort((a, b) => a[1] - b[1]);
            canopy(C, cl, L, 13 + (id | 0) % 7);
            if (kind === 'willow') {   // cortinas de folhas caídas
                for (let i = 0; i < 12; i++) { const x = rnd(cx - 19 + i * 3.4), y0 = by - 40 + abs(x - cx) * 0.3, len = 12 + rnd(r(i) * 10); for (let j = 0; j < len; j++) { const xx = x + ((j >> 2) & 1 ? 0 : 0); C.set(xx, rnd(y0 + j), L[j < 3 ? 2 : (j & 1 ? 1 : 2)]); if (j % 3 === 1) C.set(xx + 1, rnd(y0 + j), L[3]); } }
            }
            if (kind === 'normal' && r(9) > 0.7) for (let i = 0; i < 5; i++) { const x = rnd(cx - 12 + r(i + 1) * 24), y = rnd(by - 46 + r(i + 7) * 18); C.set(x, y, '#e0384a'); C.set(x, y - 1, '#ff8a8a'); }
            if (kind === 'cherry') for (let i = 0; i < 14; i++) C.set(rnd(cx - 14 + r(i + 3) * 28), rnd(by - 52 + r(i + 30) * 24), '#ffffff');
            if (kind === 'maple') for (let i = 0; i < 8; i++) C.set(rnd(cx - 14 + r(i + 3) * 28), rnd(by - 50 + r(i + 30) * 24), '#ffd24a');
        }
        if (snow) snowOn(C, T, L, snow);
        T.outline(); C.outline();
        return { t: T.canvas(), c: C.canvas() };
    }
    /* neve: borda de cima e folhas iluminadas ficam brancas; lv 1 = salpicada ... 3 = carregada */
    function snowOn(C, T, L, lv) {
        const W = '#f4f9ff', S = '#cfdfee', src = C.p.slice(), at = (x, y) => (y < 0 ? null : src[y * C.w + x]);
        for (let y = 0; y < C.h; y++) for (let x = 0; x < C.w; x++) {
            const c = at(x, y); if (!c) continue; let up = 0; while (up < 4 && at(x, y - up - 1)) up++;
            const n = h2(x >> 1, y >> 1, 5), top = up < (lv === 1 ? 1 : lv === 2 ? 2 : 3) && h2(x >> 1, 3, 9) < 0.45 + lv * 0.2;
            if (top || (c === L[3] && n < lv * 0.3)) C.set(x, y, up > 1 && n > 0.6 ? S : W); else if (c === L[2] && n < (lv - 1) * 0.22) C.set(x, y, S);
        }
    }
    function kindOf(o) {
        let tk = 'normal'; try { tk = (o && typeof o.tk === 'string') ? o.tk : (root.Econ ? Econ.treeKind(o, typeof currentMap !== 'undefined' ? currentMap : '') : 'normal'); } catch (e) { }
        if (tk === 'normal') { const v = Math.floor(hid((o.id || 1) * 1.37) * 3); if (v === 1) return 'pine'; if (v === 2) return 'birch'; }
        return tk;
    }
    // o desenho sai do mesmo número que é a chave do cache: a árvore não muda de detalhe conforme qual foi desenhada primeiro
    const variant = (id) => { const n = Number(id); return ((isFinite(n) ? Math.floor(n) : Math.floor(hid(id) * 997)) % 997) || 1; };
    function wind(t, x) {   // vento: brisa leve sempre; chuva/tempestade balança mais
        let k = 1; try { if (root.Env && Env.rainLevel) k += Env.rainLevel() * 1.6; } catch (e) { }
        return sin(t * 1.1 + x * 0.04) * k + sin(t * 2.7 + x * 0.11) * 0.35 * k;
    }
    const snowOf = (o) => { try { return root.Biomes && typeof currentMap !== 'undefined' && gameMaps[currentMap] ? Biomes.snow(gameMaps[currentMap], o) : 0; } catch (e) { return 0; } };   // perto do gelo a copa vai ficando branca (biomes.js)
    function drawTree(ctx, o, t) {
        if (!PX.on()) return orig.drawTree.apply(this, arguments);
        const ow = o.w || 76, oh = o.h || 96, kind = kindOf(o), vr = variant(o.id), so = root.Rooted && !o._ns ? Rooted.tone(o) : null, sn = max(snowOf(o), so ? so.s : 0), sl = so && so.a && !OWN[kind] ? so : null, sp = PX.cached('tree|' + kind + '|' + vr + (sn ? '|n' + sn : '') + (sl ? '|' + sl.k : ''), () => buildTree(kind, vr, sn, sl));
        const sx = ow / 76, sy = oh / 96, s = U * 1.04 * sx, cx = o.x + ow / 2, by = o.y + oh;
        if (!o._ns && hiQ() && !(root.Rooted && Rooted.has(o))) { ctx.fillStyle = 'rgba(0,0,0,0.26)'; ctx.beginPath(); ctx.ellipse(cx + 6 * sx, by - 1, 30 * sx, 7 * sx, 0, 0, TAU); ctx.fill(); }
        const sw = kind === 'dead' ? 0 : rnd(wind(t, cx) * 0.75) * U * sx;
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
        const X = Math.round(cx - FX * s), Y = Math.round(by - FY * s * (sy / sx));
        ctx.drawImage(sp.t, X, Y, TW * s, TH * s * (sy / sx));
        ctx.drawImage(sp.c, X + sw, Y, TW * s, TH * s * (sy / sx));
        if (kind === 'magic') { for (let i = 0; i < 6; i++) { const a = t * 1.2 + i * 1.05, rr = 16 + (i % 3) * 5; ctx.fillStyle = 'rgba(255,250,200,' + (0.55 + 0.4 * sin(t * 3 + i)).toFixed(2) + ')'; ctx.fillRect(Math.round(cx + cos(a) * rr * sx * 1.5), Math.round(by - 80 * sy + sin(a * 1.3) * 14 * sy), U * sx, U * sx); } }
        ctx.imageSmoothingEnabled = pre;
    }
    function drawStump(ctx, o) {
        if (!PX.on()) return orig.drawStump.apply(this, arguments);
        const ow = o.w || 76, oh = o.h || 96, cx = o.x + ow / 2, by = o.y + oh, s = U * ow / 76;
        const cv = PX.cached('stump', () => {
            const B = new PX.Buf(16, 10), P = BARK;
            for (let y = 3; y < 9; y++) for (let x = 2; x < 14; x++) { const u = (x - 2) / 11; B.set(x, y, u < 0.2 ? P[3] : u > 0.8 ? P[0] : P[2]); }
            B.set(1, 8, P[1]); B.set(14, 8, P[0]); B.set(0, 9, P[1]); B.set(15, 9, P[0]);
            for (let x = 2; x < 14; x++) { B.set(x, 2, '#c9a066'); B.set(x, 3, x < 4 || x > 11 ? '#a07a44' : '#e0bc80'); } B.set(6, 3, '#a07a44'); B.set(7, 3, '#a07a44'); B.set(8, 2, '#a07a44');
            B.outline(); return B.canvas();
        });
        if (!(root.Rooted && Rooted.has(o))) { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(cx, by - 1, 14 * s / U, 4 * s / U, 0, 0, TAU); ctx.fill(); }   // a sombra já está no chão (rooted.js)
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, Math.round(cx - 8 * s), Math.round(by - 10 * s), 16 * s, 10 * s); ctx.imageSmoothingEnabled = pre;
    }

    /* ---------- pedras / minérios ---------- */
    const ORE = { rock_copper: ['#8a4a1a', '#d9822b', '#ffb460'], rock_tin: ['#7a8898', '#b8c8d8', '#f0f8ff'], rock_iron: ['#5a2a14', '#a0522d', '#d98a5a'], rock_coal: ['#101014', '#26262e', '#5a5a68'], rock_gold: ['#8a6a10', '#e8c040', '#fff2a0'], rock_mithril: ['#1a3a80', '#3f78d0', '#a9d0ff'] };
    const STONE = ['#2e3036', '#4a4d54', '#6e727a', '#9a9ea6'], STONE_D = ['#2a2a2e', '#3e3e42', '#58585e', '#7a7a7e'];
    function buildRock(type, depleted, seed) {
        const B = new PX.Buf(24, 20), S = depleted ? STONE_D : STONE, ore = ORE[type];
        const blobs = [[12, 12, 10, 7], [8, 13, 6, 5], [16, 12, 6, 6], [12, 8, 7, 5]];
        const m = (x, y) => blobs.some(b => { const dx = (x + 0.5 - b[0]) / b[2], dy = (y + 0.5 - b[1]) / b[3]; return dx * dx + dy * dy <= 1 - 0.12 * h2(x, y, seed); });
        for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) {
            if (!m(x, y) || y > 18) continue;
            const up = m(x, y - 1), dn = m(x, y + 1) && y < 18, lf = m(x - 1, y), rt = m(x + 1, y);
            const facet = (x - 12) * 0.5 + (y - 10) * 0.8 + (h2(x >> 2, y >> 2, seed) - 0.5) * 3;   // facetas
            let k = facet < -3 ? 3 : facet < 2 ? 2 : facet < 6 ? 1 : 0; if (!up) k = 3; if (!dn) k = 0; if (!rt && k > 1) k = 1;
            B.set(x, y, S[k]);
        }
        for (let x = 4; x < 21; x++) if (h2(x, 3, seed) > 0.6) B.set(x, 11 + rnd(h2(x, 5, seed) * 3), S[1]);   // racha
        if (ore && !depleted) [[8, 9], [15, 8], [12, 13], [6, 14], [17, 13]].forEach((p, i) => {
            const [x, y] = p; B.set(x, y, ore[2]); B.set(x + 1, y, ore[1]); B.set(x - 1, y + 1, ore[1]); B.set(x, y + 1, ore[1]); B.set(x + 1, y + 1, ore[0]); B.set(x, y + 2, ore[0]);
        });
        B.outline(); return B.canvas();
    }
    function drawRock(ctx, o, t) {
        if (!PX.on()) return orig.drawRock.apply(this, arguments);
        const ow = o.w || 38, oh = o.h || 38, cx = o.x + ow / 2, by = o.y + oh, s = U * ow / 38 * 1.12, dep = o.active === false;
        const cv = PX.cached('rock|' + o.type + '|' + (dep ? 1 : 0) + '|' + ((o.id || 1) % 5), () => buildRock(o.type, dep, (o.id || 1) % 5));
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx + 3, by - 1, 19 * ow / 38, 5 * ow / 38, 0, 0, TAU); ctx.fill();
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, Math.round(cx - 12 * s), Math.round(by - 19 * s), 24 * s, 20 * s); ctx.imageSmoothingEnabled = pre;
        const ore = ORE[o.type]; if (ore && !dep) { const tw = sin(t * 3 + o.x) ; if (tw > 0.85) { ctx.fillStyle = '#ffffff'; const p = [[8, 8], [15, 7], [12, 12]][Math.floor(t * 0.5 + o.x) % 3]; ctx.fillRect(Math.round(cx - 12 * s + p[0] * s), Math.round(by - 19 * s + p[1] * s), s, s); } }
    }

    /* ---------- estações ---------- */
    const M = PX.M;
    const FURNACE = M(`
|.......NNNN.......|
|.......nmmn.......|
|.......nmmn.......|
|..NNNNNnmmnNNNNN..|
|.NmMMmMmmmmMmMMmN.|
|.nmmnmmmnmmmnmmmn.|
|.NnmmmnmmmmnmmmnN.|
|.nmmnmm.....mmnmn.|
|.Nmmmm.......mmmN.|
|.nmnm.........mnn.|
|.Nmmm.........mmN.|
|.nmnm.........nmn.|
|.Nmmm.........mmN.|
|.nmmn.........mnn.|
|NNNNNNNNNNNNNNNNNN|`);
    const ANVIL = M(`
|.nMMMMMMMMMMn...|
|NMmmmmmmmmmmmMNN|
|.nnmmmmmmmmmnnn.|
|....nnmmmmn.....|
|.....nmmmn......|
|.....nmmmn......|
|....nnmmmnn.....|
|..vvvvvvvvvvvv..|
|..vlllllllllLv..|
|..vvvvvvvvvvvv..|`);
    const CHEST = M(`
|..vvvvvvvvvvvvvv..|
|.vlLLLLLLLLLLLLlv.|
|vlLlllllllllllllLv|
|vyyyyyyyyyyyyyyyyv|
|vlllllllYYllllllLv|
|vllllllyuuyllllllv|
|vlllllllyyllllllLv|
|vyyyyyyyyyyyyyyyyv|
|.vvvvvvvvvvvvvvvv.|`);
    function stationCv(kind) {
        return PX.cached('st|' + kind, () => {
            if (kind === 'furnace') { const B = new PX.Buf(18, 15); B.map(FURNACE, 0, 0, PX.pal({ metal: '#7b7e85' })); B.outline(); return B.canvas(); }
            if (kind === 'anvil') { const B = new PX.Buf(16, 10); B.map(ANVIL, 0, 0, PX.pal({ metal: '#5a5e66', leather: '#6a4326' })); B.outline(); return B.canvas(); }
            if (kind === 'bank') { const B = new PX.Buf(18, 12); B.map(CHEST, 0, 3, PX.pal({ leather: '#7a4a24' })); [[3, 2], [6, 1], [9, 2], [12, 1], [5, 0], [10, 0]].forEach(p => { B.set(p[0], p[1], '#e8c04a'); B.set(p[0] + 1, p[1], '#fff2a0'); }); B.outline(); return B.canvas(); }
            if (kind === 'logs') { const B = new PX.Buf(16, 6); const P = BARK; [[1, 3, 14], [3, 1, 10]].forEach(l => { for (let x = 0; x < l[2]; x++) { B.set(l[0] + x, l[1], P[3]); B.set(l[0] + x, l[1] + 1, P[2]); B.set(l[0] + x, l[1] + 2, P[1]); } B.set(l[0], l[1] + 1, '#c9a066'); B.set(l[0] + l[2] - 1, l[1] + 1, '#c9a066'); }); for (let i = 0; i < 6; i++) B.set(2 + i * 2, 5, '#3a3a3a'); B.outline(); return B.canvas(); }
            return null;
        });
    }
    const dot = window.Atlas ? Atlas.rect : (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };   // retângulo com a cor tirada da folha (atlas.js)
    const FIRE = ['#fff6c0', '#ffd23a', '#ff8a2a', '#e0401a', '#8a2010'];
    function flames(ctx, cx, by, t, s, n, hgt) {   // chamas em pixel, cada coluna com altura própria que oscila
        for (let i = -n; i <= n; i++) {
            const h = Math.max(1, rnd((hgt - abs(i) * 1.6) * (0.75 + 0.25 * sin(t * 11 + i * 2.1)) + sin(t * 7 + i) * 1));
            for (let j = 0; j < h; j++) { const k = j / h, ci = min(4, Math.floor(k * 3 + abs(i) / n * 1.5)); if (j === h - 1 && ((i + Math.floor(t * 12)) & 1)) continue; dot(ctx, FIRE[ci], Math.round(cx + i * s), Math.round(by - (j + 1) * s), s, s); }
        }
    }
    /* banco em pixel: prédio de pedra com frontão, colunas e balcão. Bancos colados (mesma linha, até 140 de distância) viram um prédio só, mais largo */
    function bankGroup(o) {
        let es = null; try { es = gameMaps[currentMap].entities; } catch (e) { }
        if (!Array.isArray(es)) return { x: o.x, w: o.w || 80 };
        const near = (a, b) => a.type === 'bank' && a.active !== false && abs(a.y - b.y) < 14 && abs(a.x - b.x) <= 140;
        const g = [o]; let grow = true;
        while (grow) { grow = false; for (const e of es) if (e && g.indexOf(e) < 0 && g.some((q) => near(e, q))) { g.push(e); grow = true; } }
        if (g.length === 1) return { x: o.x, w: o.w || 80 };
        const lead = o._ghost ? o : g.reduce((a, b) => (b.x < a.x || (b.x === a.x && String(b.id) < String(a.id)) ? b : a));
        if (lead !== o) return null;
        const x0 = Math.min.apply(null, g.map((e) => e.x)), x1 = Math.max.apply(null, g.map((e) => e.x + (e.w || 80)));
        return { x: x0, w: x1 - x0 };
    }
    function bankCv(Wp) {
        const cvb = PX.cached('bankb|' + Wp, () => {
            const ph = Math.min(13, Math.max(8, rnd(Wp * 0.2))), H = ph + 40, B = new PX.Buf(Wp, H);
            const st = PX.ramp('#d8cdb0'), rf = PX.ramp('#4a5f8a'), wd = PX.ramp('#7a4a24'), G = ['#7a5a1a', '#a8842a', '#e8c04a', '#fff2a0'], IN = '#231a20', cx = (Wp - 1) / 2;
            // frontão
            for (let r = 0; r < ph; r++) { const hw = (r + 1) / ph * (Wp / 2); for (let x = 0; x < Wp; x++) { const d = abs(x - cx); if (d > hw) continue; B.set(x, r, d > hw - 2 ? (x < cx ? rf[3] : rf[1]) : (r < 2 ? rf[2] : st[2])); } }
            const coin = [rnd(cx), Math.round(ph * 0.62)]; B.disc(cx + 0.5, coin[1] + 0.5, 2.6, 2.6, G[1]); B.disc(cx + 0.2, coin[1] + 0.2, 1.8, 1.8, G[2]); B.set(coin[0], coin[1], G[3]); B.set(coin[0] - 1, coin[1] - 1, G[3]);
            // cornija, friso com placa e arquitrave
            B.rect(0, ph, Wp, 2, rf[1]); B.rect(0, ph, Wp, 1, rf[2]);
            B.rect(1, ph + 2, Wp - 2, 7, st[2]); B.rect(1, ph + 2, Wp - 2, 1, st[3]);
            const sw = Math.min(Wp - 6, 26), sx = rnd(cx - sw / 2 + 0.5), signY = ph + 3, signH = 5;
            B.rect(sx, signY, sw, signH, '#3a2416'); B.rect(sx, signY - 1, sw, 1, G[1]); B.rect(sx, signY + signH, sw, 1, G[0]); B.rect(sx - 1, signY, 1, signH, G[1]); B.rect(sx + sw, signY, 1, signH, G[0]);
            B.rect(0, ph + 9, Wp, 1, st[1]); B.rect(0, ph + 10, Wp, 1, st[3]);
            // vão escuro, colunas e balcão
            const top = ph + 11, bot = H - 5, n = Wp >= 64 ? 6 : 4, xs = []; for (let i = 0; i < n; i++) xs.push(rnd(2 + i * (Wp - 7) / (n - 1)));
            B.rect(3, top, Wp - 6, bot - top + 1, IN);
            for (let y = top; y < top + 3; y++) B.rect(3, y, Wp - 6, 1, y === top ? '#120c10' : '#2e2228');
            const cw = Math.max(8, Wp - 16), cxl = rnd(cx - cw / 2 + 0.5);
            for (let x = cxl; x < cxl + cw; x += 2) for (let y = top + 4; y < bot - 5; y++) B.set(x, y, '#5a4630');   // grade do caixa
            B.rect(cxl, bot - 5, cw, 1, wd[3]); B.rect(cxl, bot - 4, cw, 4, wd[2]); B.rect(cxl, bot - 1, cw, 1, wd[0]); for (let x = cxl + 2; x < cxl + cw - 1; x += 4) B.rect(x, bot - 3, 2, 2, wd[1]);
            for (let x = cxl + 2; x < cxl + cw - 2; x += 5) { B.set(x, bot - 6, G[2]); B.set(x + 1, bot - 6, G[3]); B.set(x, bot - 7, G[2]); }   // moedas no balcão
            for (const x of xs) { B.rect(x - 1, top, 5, 1, st[3]); B.rect(x - 1, top + 1, 5, 1, st[1]); for (let y = top + 2; y < bot; y++) { B.set(x, y, st[3]); B.set(x + 1, y, st[2]); B.set(x + 2, y, st[1]); } B.rect(x - 1, bot, 5, 1, st[2]); }
            // escadaria
            B.rect(1, H - 4, Wp - 2, 1, st[3]); B.rect(1, H - 3, Wp - 2, 1, st[1]); B.rect(0, H - 2, Wp, 1, st[2]); B.rect(0, H - 1, Wp, 1, st[0]);
            B.outline();
            const cv = B.canvas(); cv._b = { H, signY, signH, coin }; return cv;
        });
        return Object.assign({ cv: cvb }, cvb._b);
    }
    /* kit da ferraria: fornalha e bigorna encostadas na frente da forja de uma ferraria (smithy) não são desenhadas soltas;
       a própria forja (com fogo ao vivo) e a bigorna do desenho da casa fazem esse papel. A área de clique continua a da entidade. */
    const _kit = new WeakMap();
    function kitOf(o) {
        let es = null; try { es = gameMaps[currentMap].entities; } catch (e) { } if (!Array.isArray(es)) return null;
        const c = _kit.get(o); if (c && c.x === o.x && c.y === o.y && c.es === es && c.n === es.length) return c.h;
        const cx = o.x + (o.w || 40) / 2, cy = o.y + (o.h || 40); let h = null;
        for (const e of es) if (e && e.type === 'house' && e.style === 'smithy' && e.active !== false) { const k = (e.w || 138) / 138; if (cx >= e.x + 14 * k && cx <= e.x + 82 * k && cy >= e.y + e.h - 6 && cy <= e.y + e.h + 26) { h = e; break; } }
            else if (o.type === 'furnace' && e && e.kind === 'great_forge' && e.active !== false && cx > e.x && cx < e.x + e.w && cy > e.y + e.h * 0.5 && cy < e.y + e.h + 26) { h = e; break; }   // a forja grande da loja (forgeart.js) já é a fornalha
        _kit.set(o, { x: o.x, y: o.y, es, n: es.length, h }); return h;
    }
    function drawStation(ctx, o, t) {
        if (o && (o.type === 'furnace' || o.type === 'anvil') && kitOf(o)) {
            if (kitOf(o).kind === 'great_forge') { const x = o.x + (o.w || 60) / 2, y = o.y + (o.h || 76) - 26, R = 190, g = ctx.createRadialGradient(x, y, 8, x, y, R); g.addColorStop(0, 'rgba(255,140,50,' + (0.34 + sin(t * 8) * 0.03 + sin(t * 13.7) * 0.03).toFixed(3) + ')'); g.addColorStop(0.45, 'rgba(255,110,40,0.13)'); g.addColorStop(1, 'rgba(255,100,40,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2); ctx.restore(); }   // o clarão da forja no chão e na parede
            if (typeof isDevBuildMode !== 'undefined' && isDevBuildMode) { ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = o.type === 'furnace' ? 'rgba(255,140,60,.9)' : 'rgba(200,210,220,.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(o.x, o.y, o.w || 40, o.h || 40); ctx.restore(); }
            return;
        }
        if (!PX.on() || !o || !(o.type === 'furnace' || o.type === 'anvil' || o.type === 'bank' || o.type === 'fire')) return orig.drawStation.apply(this, arguments);
        const ow = o.w || 30, oh = o.h || 30, x = o.x, y = o.y, cx = x + ow / 2, by = y + oh, pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
        const G = (rx, ry, r, col, a) => { const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, r); g.addColorStop(0, col.replace(')', ',' + a + ')').replace('rgb', 'rgba')); g.addColorStop(1, col.replace(')', ',0)').replace('rgb', 'rgba')); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(rx, ry, r, 0, TAU); ctx.fill(); };
        if (o.type === 'furnace') {
            const s = U * max(ow, 34) / 36; ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx, by, 18 * s / U * 1.1, 5, 0, 0, TAU); ctx.fill();
            const X = Math.round(cx - 9 * s), Y = Math.round(by - 15 * s); ctx.drawImage(stationCv('furnace'), X, Y, 18 * s, 15 * s);
            ctx.fillStyle = '#1a0c08'; ctx.fillRect(X + 7 * s, Y + 7 * s, 5 * s, 7 * s); ctx.fillRect(X + 6 * s, Y + 8 * s, 7 * s, 6 * s);
            flames(ctx, X + 9.5 * s, Y + 14 * s, t, s * 0.5, 5, 9);
            G(cx, Y + 11 * s, 26, 'rgb(255,122,42)', (0.5 + sin(t * 9) * 0.08).toFixed(2));
            for (let i = 0; i < 4; i++) { const p = (t * 0.5 + i / 4) % 1; ctx.fillStyle = 'rgba(200,200,205,' + (0.5 * (1 - p)).toFixed(2) + ')'; const r = (2 + p * 5) * s / U; ctx.fillRect(Math.round(X + 9 * s + sin(t + i * 2) * 4 * p - r / 2), Math.round(Y - p * 26 - r), r, r); }
        } else if (o.type === 'anvil') {
            const s = U * ow / 30; ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx, by, 15 * s / U, 4, 0, 0, TAU); ctx.fill();
            ctx.drawImage(stationCv('anvil'), Math.round(cx - 8 * s), Math.round(by - 10 * s), 16 * s, 10 * s);
            const sp = sin(t * 4 + o.x); if (sp > 0.6) { ctx.fillStyle = '#ffd24a'; ctx.fillRect(Math.round(cx - 2 * s), Math.round(by - 11 * s - (sp - 0.6) * 10), s / 2, s / 2); ctx.fillRect(Math.round(cx + 3 * s), Math.round(by - 12 * s - (sp - 0.6) * 8), s / 2, s / 2); }
        } else if (o.type === 'bank') {
            const grp = bankGroup(o); if (!grp) { ctx.imageSmoothingEnabled = pre; return; }   // outro banco do grupo desenha o prédio inteiro
            const Wp = Math.max(30, rnd(grp.w / U)), b = bankCv(Wp), X = Math.round(grp.x + grp.w / 2 - Wp * U / 2), Y = Math.round(by - b.H * U);
            ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(grp.x + grp.w / 2, by - 1, grp.w * 0.56, 6, 0, 0, TAU); ctx.fill();
            ctx.drawImage(b.cv, X, Y, Wp * U, b.H * U);
            ctx.font = '700 12px PixelifySans, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffe27a'; ctx.fillText('BANCO', X + Wp * U / 2, Y + (b.signY + b.signH / 2) * U + 1); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'start';
            const tw = (t * 0.6 + o.x * 0.01) % 3; if (tw < 0.25) { ctx.fillStyle = 'rgba(255,250,210,' + (1 - tw * 4).toFixed(2) + ')'; ctx.fillRect(X + b.coin[0] * U - 1, Y + (b.coin[1] - 3) * U, U, U * 1.5); }
        } else if (o.type === 'bank_old') {
            const s = U * ow / 36; ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(cx, by, ow * 0.55, 5, 0, 0, TAU); ctx.fill();
            ctx.drawImage(stationCv('bank'), Math.round(cx - 9 * s), Math.round(by - 12 * s), 18 * s, 12 * s);
            ctx.font = 'bold 9px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3; ctx.strokeText('BANCO', cx, by - 12 * s - 6); ctx.fillStyle = '#f6d24a'; ctx.fillText('BANCO', cx, by - 12 * s - 6); ctx.textAlign = 'start';
        } else {   // fogueira
            const s = U * ow / 30; G(cx, by - 8, 40, 'rgb(255,138,58)', (0.45 + sin(t * 9) * 0.08).toFixed(2));
            ctx.drawImage(stationCv('logs'), Math.round(cx - 8 * s), Math.round(by - 6 * s), 16 * s, 6 * s);
            flames(ctx, cx, by - 3 * s, t, s * 0.75, 4, 11);
            for (let i = 0; i < 4; i++) { const p = (t * 0.8 + i / 4) % 1; ctx.fillStyle = 'rgba(255,200,80,' + (1 - p).toFixed(2) + ')'; ctx.fillRect(Math.round(cx + sin(t * 3 + i * 4) * 10), Math.round(by - 10 - p * 40), s / 2, s / 2); }
        }
        ctx.imageSmoothingEnabled = pre;
    }

    /* caixa em que o banco ou a fornalha aparece desenhado (tiltwalls.js); null se outra peça o desenha */
    PX.station = (o) => {
        const w = o.w || 30, by = o.y + (o.h || 30); if (o.type === 'furnace') { if (kitOf(o)) return null; const s = U * max(w, 34) / 36; return { x: o.x + w / 2 - 9 * s, y: by - 15 * s, w: 18 * s, h: 15 * s }; }
        const q = bankGroup(o); if (!q) return null; const W = Math.max(30, rnd(q.w / U)), H = bankCv(W).H * U; return { x: q.x + q.w / 2 - W * U / 2, y: by - H, w: W * U, h: H };
    };
    Object.assign(Art, { drawTree, drawStump, drawRock, drawStation });
    PX.World = { buildTree, buildRock, kindOf, LEAF, flames, kitOf };
})(typeof window !== 'undefined' ? window : globalThis);
