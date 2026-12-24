/* ============================================================
   MiniScape 2D - MUROS, CERCAS E ESCADAS, pixel a pixel
   Muro de pedra, cerca de madeira e as escadas das passagens. Mesma família do pixelscene.js: 1 pixel da arte = 2 do mundo, luz da esquerda.
   • Muro e cerca são pintados já no tamanho final (nada estica), e a textura do bloco em pé da câmera inclinada (tiltwalls.js) sai do mesmo pincel.
   • Só o desenho muda: tamanho, posição, colisão, encaixe das quinas (mapline.js) e mundo salvo são os mesmos. Modo Clássico: nada muda.
   API: PX.Wall.tex('face' | 'cap' | 'capv', larg, alt) = textura que se repete · PX.Wall.portal(ctx, o, t) = escada ou porta da passagem (true se desenhou)
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, N = PX && PX.Decor; if (!N || !N.kit) return;
    const { h2 } = N.kit, { WOOD, PALE, IRON } = N.kit.C, rnd = Math.round, max = Math.max, min = Math.min, sin = Math.sin;
    const P = ['#2b2d3a', '#5c6072', '#858a9a', '#a4a9b5', '#cfd4da'], CAP = ['#4b4d5e', '#8a8f9e', '#b7bcc6', '#e2e6ea'];
    /* fiadas de blocos de larguras diferentes; a soma de cada fiada é 78, metade da textura que se repete (156) */
    const ROWS = [[14, 11, 15, 12, 13, 13], [9, 15, 11, 14, 12, 17], [16, 10, 13, 15, 11, 13]], SUM = 78, BH = 7;
    const cut = ROWS.map((r) => { const m = []; r.forEach((w, i) => { for (let k = 0; k < w; k++) m.push([i, k, w]); }); return m; });
    function face(b, x, y, w, h, narrow) {
        for (let j = 0; j < h; j++) {
            const r = Math.floor(j / BH), my = j % BH, row = cut[r % 3];
            for (let i = 0; i < w; i++) {
                let c, mx, bw; if (narrow) { const q = i + (r % 2 ? 4 : 0); bw = 9; c = Math.floor(q / bw); mx = q % bw; } else { const q = row[i % SUM]; c = q[0]; mx = q[1]; bw = q[2]; }
                const s = h2(c, r, 11), f = h2(x + i, y + j, 9), last = my === BH - 1 || j === h - 1;
                let k = mx === bw - 1 || last ? 0 : my === 0 ? 4 : mx === 0 ? 3 : my === BH - 2 ? 1 : s > 0.7 ? 3 : s < 0.22 ? 1 : 2;
                if (k === 4 && s < 0.4) k = 3; if (k > 1 && k < 4 && f > 0.94) k--; if (k === 2 && f < 0.03) k = 3;
                if (s > 0.42 && s < 0.5 && k && my > 0 && mx === (bw >> 1) + (my % 3 === 1 ? 1 : 0)) k = 0;   // bloco rachado
                b.set(x + i, y + j, P[k]);
            }
        }
    }
    /* laje do topo: fio claro em cima, sombra embaixo e uma emenda a cada 26 */
    function cap(b, x, y, w, h, vert) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const a = vert ? j : i, q = vert ? i : j, n = vert ? w : h, m = a % 26, f = h2(x + i, y + j, 3);
            b.set(x + i, y + j, CAP[q === n - 1 ? 0 : m === 25 ? 1 : q === 0 ? 3 : q === n - 2 && n > 3 ? 1 : m === 0 ? 3 : f > 0.94 ? 1 : 2]);
        }
    }
    /* estaca de ponta, 5 pixels de largura */
    function stake(b, x, y, h, seed) {
        for (let j = 0; j < h; j++) { const e = j === 0 ? 2 : j === 1 ? 1 : 0; for (let i = e; i < 5 - e; i++) { let k = j < 2 ? 3 : i === 0 ? 3 : i === 4 ? 0 : i === 3 ? 1 : 2; if (k === 2 && h2(i, (j + seed * 5) >> 1, seed) > 0.8) k = 1; b.set(x + i, y + j, k === 3 ? PALE[2] : WOOD[k]); } }
    }
    const pitch = (n) => Math.max(1, rnd(n / 6.5));
    N.add({
        wall_h(b, o, f, z, w, h) { const t = rnd(h * 0.12), c = max(4, rnd(h * 0.23)); face(b, 0, t + c, w, h - t - c); cap(b, -1, t, w + 2, c); for (let i = 0; i < w; i++) { const q = b.get(i, t + c); if (q) b.set(i, t + c, P[i % 26 === 25 ? 0 : 1]); } },
        wall_v(b, o, f, z, w, h) { face(b, 1, 5, w - 2, h - 5, true); cap(b, 0, 2, w, 5); for (let i = 1; i < w - 1; i++) b.set(i, 7, P[1]); },
        fence_h(b, o, f, z, w, h) {
            const n = pitch(w), y = rnd(h * 0.15), r = [rnd(h * 0.44), rnd(h * 0.74)]; for (let i = 0; i < n; i++) stake(b, rnd((i + 0.5) * w / n - 2.5), y + (h2(i, 1, 4) > 0.7 ? 1 : 0), h - y - (h2(i, 1, 4) > 0.7 ? 1 : 0), i + 1);
            r.forEach((q, k) => { for (let i = 0; i < w; i++) { b.set(i, q, h2(i >> 2, q, 3) > 0.8 ? WOOD[2] : WOOD[3]); b.set(i, q + 1, h2(i >> 2, q, 5) > 0.7 ? WOOD[1] : WOOD[2]); if (b.get(i, q + 2)) b.set(i, q + 2, WOOD[0]); } for (let i = 0; i < n; i++) b.set(rnd((i + 0.5) * w / n), q + 1, IRON[3]); });
        },
        fence_v(b, o, f, z, w, h) {
            const n = pitch(h), x = rnd(w / 2 - 2.5), L = 9; for (let j = 2; j < h; j++) { b.set(x + 4, j, WOOD[1]); b.set(x + 5, j, WOOD[2]); b.set(x + 6, j, WOOD[0]); }
            for (let i = 0; i < n; i++) { const e = rnd((i + 1) * h / n), t = e - min(L, e + 3); for (let k = 0; k < 5; k++) b.set(x + k, t - 1, k > 0 && k < 4 && t > 0 ? WOOD[0] : null); stake(b, x, t, e - t, i + 1); b.set(x + 2, e - 4, IRON[3]); }
        }
    }, { native: ['wall_h', 'wall_v', 'fence_h', 'fence_v'], flat: ['wall_h', 'wall_v', 'fence_h', 'fence_v'] });

    /* ---------- texturas da câmera inclinada ---------- */
    function sheet(w, h, fn) { const b = new PX.Buf(w, h); fn(b); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }).drawImage(b.canvas(), 0, 0); return c; }
    const tex = (kind, w, h) => sheet(rnd(w / 2), rnd(h / 2), (b) => {
        if (kind === 'face') { face(b, 0, 0, b.w, b.h); for (let i = 0; i < b.w; i++) { b.set(i, 0, P[0]); b.set(i, 1, P[1]); if (h2(i >> 1, 2, 7) > 0.35) b.set(i, b.h - 1, P[0]); if (h2(i >> 2, 4, 8) > 0.72) { b.set(i, b.h - 2, '#4d6a45'); if (i % 3) b.set(i, b.h - 3, '#6d8f5a'); } } }
        else cap(b, 0, 0, b.w, b.h, kind === 'capv');
    });

    /* ---------- escadas e passagens ---------- */
    /* rampa a partir do tom da passagem (o.tone): [fundo, sombra, base, luz, brilho] */
    const ramp = (c) => { const r = PX.ramp(c); return [PX.mix(r[0], '#0a0812', 0.45), r[0], r[1], r[2], r[3]]; };
    /* desce: o degrau perto de quem chega é o mais claro; lá no fundo só o brilho da passagem */
    function down(b, w, h, o, f) {
        const S = ramp((o.tone || ['#9a9ca3'])[0]), G = String(o.glow || '150,255,190').split(',').map(Number), glow = '#' + G.map((v) => ('0' + max(0, min(255, v | 0)).toString(16)).slice(-2)).join(''), n = 5, top = rnd(h * 0.3), st = (h - top - 1) / n, hot = f === 1 || f === 3 ? 0.42 : f === 2 ? 0.5 : 0.34;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const e = min(x, w - 1 - x);
            if (y < 4 && y >= 0) { const m = x % 9; b.set(x, y, S[y === 3 || m === 8 ? 1 : y === 0 || m === 0 ? 4 : 3]); continue; }   // verga de blocos
            if (e < 4) { const m = (y + (x > w / 2 ? 3 : 0)) % 7; b.set(x, y, S[m === 6 ? 0 : e === 3 ? 1 : m === 0 ? 4 : x < w / 2 && e === 0 ? 4 : 3 - (h2(x, y, 6) > 0.9 ? 1 : 0)]); continue; }
            if (y < top) { const k = max(0, 1 - Math.hypot((x + 0.5 - w / 2) / (w * 0.4), (y - top) / (top * 0.95))); b.set(x, y, PX.mix('#08070d', glow, Math.floor(k * 5) / 5 * hot)); continue; }
            const i = min(n - 1, Math.floor((y - top) / st)), q = y - top - Math.floor(i * st), d = (n - 1 - i) / n, in_ = 4 + (n - 1 - i); if (e < in_) { b.set(x, y, S[0]); continue; }
            const tread = q < st - 2, c = tread ? S[q === 0 ? 4 : h2(x, y, 4) > 0.93 ? 2 : 3] : S[1]; b.set(x, y, PX.mix(PX.mix(c, '#08070d', d * 0.85), glow, i < 2 ? 0.16 * (2 - i) * hot * 2 : 0));
        }
    }
    /* sobe: degraus cada vez mais estreitos até a luz do dia */
    function up(b, w, h) {
        const S = ['#3a3638', '#6e675f', '#9c9484', '#c9c2ae', '#efe9d6'], n = 6, st = h / n;
        for (let y = 0; y < h; y++) { const i = min(n - 1, Math.floor(y / st)), q = y - Math.floor(i * st), r = 9 + i * 1.3; for (let x = 0; x < w; x++) {
            const u = Math.abs(x + 0.5 - w / 2); if (u > r + 3) continue;
            if (u > r) { const m = y % 6; b.set(x, y, S[m === 5 ? 0 : u > r + 2 ? 1 : x < w / 2 ? 3 : 2]); continue; }   // mureta dos lados
            const c = q < st - 2 ? S[q === 0 ? 4 : h2(x, y, 4) > 0.92 ? 2 : 3] : S[q >= st - 1 ? 0 : 1]; b.set(x, y, PX.mix(c, '#fff3c0', (n - 1 - i) * 0.13));
        } }
    }
    /* sem modelo: anel de pedra em pé com a espiral girando dentro */
    const MAGIC = ['#2a1256', '#4a1f96', '#7a3fe0', '#b27aff', '#ead6ff'], NF = 12;
    function ring(b, w, h, o, f) {
        const cx = w / 2, cy = h / 2 - 1, rx = w / 2 - 1, ry = h / 2 - 1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, d = Math.hypot(u, v); if (d > 1) continue; const a = Math.atan2(v, u) / (Math.PI * 2) + 0.5;
            if (d > 0.76) { const m = (a * 14) % 1, s = Math.floor(a * 14), l = -(u * 0.5 + v * 0.8); b.set(x, y, m < 0.1 || d < 0.8 ? P[0] : s % 2 && m > 0.38 && m < 0.66 && d > 0.84 && d < 0.94 ? MAGIC[(s + f) % 6 < 3 ? 4 : 3] : P[l > 0.35 ? 4 : l > -0.1 ? 3 : l > -0.5 ? 2 : 1]); continue; }
            const s = ((a * 3 + d * 1.7 - f / NF) % 1 + 1) % 1, k = d < 0.16 ? 4 : s < 0.16 ? 4 : s < 0.38 ? 3 : s < 0.66 ? 2 : 1; b.set(x, y, MAGIC[max(0, k - (d > 0.68 ? 1 : 0))]);
        }
        for (let x = rnd(cx - rx * 0.62); x < cx + rx * 0.62; x++) for (let j = 0; j < 3; j++) b.set(x, h - 3 + j, P[j === 0 ? 4 : j === 2 ? 1 : 3]);   // base no chão
    }
    const LOOK = { down: { fn: down, n: 4, fps: 3 }, up: { fn: up, n: 1, fps: 1 }, '': { fn: ring, n: NF, fps: 9 } }, made = new Map();
    function portal(ctx, o, t) {
        const L = LOOK[o.look || '']; if (!L) return false; const w = o.w || 64, h = o.h || 64, pw = rnd(w / 2), ph = rnd(h / 2), f = Math.floor(t * L.fps) % L.n, key = [o.look || '', pw, ph, o.tone || '', o.glow || '', f].join('|'); let c = made.get(key);
        if (!c) { c = sheet(pw + 2, ph + 2, (b) => { const q = new PX.Buf(pw, ph); L.fn(q, pw, ph, o, f); q.p.forEach((k, i) => { if (k) b.set(i % pw + 1, Math.floor(i / pw) + 1, k); }); b.outline(); }); if (made.size > 160) made.delete(made.keys().next().value); made.set(key, c); }
        const x = rnd(o.x) - 2, y = rnd(o.y) - 2, cx = o.x + w / 2, p = 0.5 + 0.5 * sin(t * 2 + o.x);
        if (o.look !== 'down') { const R = o.look === 'up' ? 56 : w * 0.72, gy = o.look === 'up' ? o.y + 16 : o.y + h / 2, col = o.look === 'up' ? '255,236,170' : '160,90,255', g = ctx.createRadialGradient(cx, gy, 4, cx, gy, R); g.addColorStop(0, 'rgba(' + col + ',' + (0.34 + 0.12 * p).toFixed(2) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.fillRect(cx - R, gy - R, R * 2, R * 2); }
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, x, y, c.width * 2, c.height * 2); ctx.imageSmoothingEnabled = pre;
        if (o.look === 'up') for (let i = 0; i < 4; i++) { const q = (t * 0.25 + i / 4) % 1; ctx.fillStyle = 'rgba(255,246,205,' + (0.7 * sin(q * Math.PI)).toFixed(2) + ')'; ctx.fillRect(rnd((cx - 18 + i * 12 + sin(t + i * 2) * 4) / 2) * 2, rnd((o.y + 44 - q * 52) / 2) * 2, 2, 2); }   // poeira na luz
        const nm = o.name && o.name !== 'Chão' ? o.name : 'Entrada', ly = o.look ? o.y + h + 12 : o.y - 8; ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3; ctx.strokeText(nm, cx, ly); ctx.fillStyle = o.look === 'down' ? '#efe3c0' : o.look === 'up' ? '#fff3c8' : '#efdcff'; ctx.fillText(nm, cx, ly); ctx.textAlign = 'start'; return true;
    }

    PX.Wall = { tex, portal };
})(typeof window !== 'undefined' ? window : globalThis);
