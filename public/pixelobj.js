/* ============================================================
   MiniScape 2D - PIXEL ART dos objetos que ainda eram desenho liso:
   canteiro da horta, caldeirão, mesa de encantamento, móveis da casa,
   ponto de pesca, portais e a Fenda Instável.
   Usa o MESMO desenho (e a mesma animação) de cada objeto e converte em pixel
   art na hora: 1 pixel da arte = 2 px do mundo, cores em degraus, contorno escuro
   e brilho/ondas em meia-transparência de um degrau só. O quadro é refeito poucas
   vezes por segundo (animação em "passos", como nos jogos de pixel).
   Textos (nome do portal, Fenda Instável, estrela da colheita) ficam nítidos por cima.
   Tamanho, posição, clique e o modo construção não mudam. Modo Clássico: nada muda.
   ============================================================ */
(function (root) {
    'use strict';
    const U = 2, rnd = Math.round;
    const on = () => !!(root.PX && root.PX.on && root.PX.on());

    /* desenho -> pixel art, guardando os textos para escrever nítidos depois */
    function pz(W, H, draw) {
        const w = Math.max(1, Math.ceil(W / U)), h = Math.max(1, Math.ceil(H / U));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
        const texts = [], ft = g.fillText, st = g.strokeText;
        const rec = (kind) => function (s, x, y) { const m = g.getTransform(); texts.push({ kind, s, x: (m.a * x + m.c * y + m.e) * U, y: (m.b * x + m.d * y + m.f) * U, font: g.font, fill: g.fillStyle, stroke: g.strokeStyle, lw: g.lineWidth, align: g.textAlign, base: g.textBaseline, sc: Math.hypot(m.a, m.b) * U }); };
        g.fillText = rec('f'); g.strokeText = rec('s');
        g.imageSmoothingEnabled = true; g.save(); g.scale(1 / U, 1 / U); try { draw(g); } catch (e) { } g.restore();
        g.fillText = ft; g.strokeText = st;
        const id = g.getImageData(0, 0, w, h), d = id.data, n = w * h, op = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
            const a = d[i * 4 + 3]; if (a < 40) { d[i * 4 + 3] = 0; continue; }
            const k = a >= 150 && a < 250 ? 255 / a : 1;   // só a borda quase opaca é desfeita da mistura; brilho mantém a cor
            for (let j = 0; j < 3; j++) { const v = Math.min(255, d[i * 4 + j] * k); d[i * 4 + j] = Math.round(v / 17) * 17; }
            if (a >= 150) { op[i] = 1; d[i * 4 + 3] = 255; } else d[i * 4 + 3] = a < 90 ? 90 : 150;   // brilho/onda: meia-transparência em degrau
        }
        const out = new Uint8ClampedArray(d);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x; if (op[i]) continue; let nb = -1;
            if (y + 1 < h && op[i + w]) nb = i + w; else if (y > 0 && op[i - w]) nb = i - w; else if (x > 0 && op[i - 1]) nb = i - 1; else if (x + 1 < w && op[i + 1]) nb = i + 1;
            if (nb < 0) continue;
            for (let j = 0; j < 3; j++) out[i * 4 + j] = Math.round(d[nb * 4 + j] * 0.22 + [20, 10, 22][j] * 0.78);
            out[i * 4 + 3] = 255;
        }
        g.putImageData(new ImageData(out, w, h), 0, 0);
        c._texts = texts; return c;
    }
    function texts(ctx, list, ox, oy) {
        if (!list || !list.length) return;
        ctx.save();
        for (const t of list) {
            ctx.font = t.font; ctx.textAlign = t.align; ctx.textBaseline = t.base;
            if (t.kind === 's') { ctx.strokeStyle = t.stroke; ctx.lineWidth = t.lw; ctx.strokeText(t.s, ox + t.x, oy + t.y); }
            else { ctx.fillStyle = t.fill; ctx.fillText(t.s, ox + t.x, oy + t.y); }
        }
        ctx.restore();
    }

    /* objeto vivo: refeito a cada 1/fps s (ou quando muda de lugar/forma) e desenhado pela grade de pixel */
    const mem = new WeakMap(); let turn = 0;   // refazer é caro: um objeto por vez (os outros mostram o quadro anterior por mais alguns milissegundos)
    function live(ctx, o, T, fps, mg, sigExtra, draw) {
        const w = o.w || 40, h = o.h || 40, L = mg[0], Tp = mg[1], R = mg[2], Bm = mg[3];
        const ox = Math.floor((o.x - L) / U) * U, oy = Math.floor((o.y - Tp) / U) * U, W = (o.x - ox) + w + R, H = (o.y - oy) + h + Bm;
        const fr = Math.floor(T * fps), sig = o.x + ',' + o.y + ',' + w + ',' + h + ',' + (o.rot | 0) + ',' + (o.fk || '') + ',' + (sigExtra || '');
        let m = mem.get(o);
        if (!m || m.sig !== sig || (m.fr !== fr && performance.now() - turn > 12)) {
            turn = performance.now();
            const Tq = fps ? fr / fps : T;
            const cv = pz(W, H, (g) => { g.translate(-ox, -oy); draw(g, Tq); });
            m = { sig, fr, cv }; if (o && typeof o === 'object') mem.set(o, m);
        }
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(m.cv, ox, oy, m.cv.width * U, m.cv.height * U); ctx.imageSmoothingEnabled = pre;
        texts(ctx, m.cv._texts, ox, oy);
    }

    /* ponto de pesca em pixel: anéis de onda, mancha funda, peixinho pulando e bolhas, tudo na grade de 2 px */
    function fish(ctx, o, t) {
        const ow = o.w || 30, oh = o.h || 30, cx = o.x + ow / 2, cy = o.y + oh / 2, q = (v) => Math.round(v / U) * U;
        const ell = (rx, ry, fill) => {
            if (fill) { for (let y = -ry; y <= ry; y += U) { const hw = rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))); ctx.fillRect(q(cx - hw), q(cy + y), q(hw * 2) || U, U); } return; }
            const seen = new Set(), n = Math.max(12, Math.ceil(Math.PI * 2 * Math.max(rx, ry) / U));
            for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, x = q(cx + Math.cos(a) * rx), y = q(cy + Math.sin(a) * ry), key = x + ',' + y; if (seen.has(key)) continue; seen.add(key); ctx.fillRect(x, y, U, U); }
        };
        ctx.save();
        ctx.fillStyle = 'rgba(30,90,160,0.3)'; ell(ow * 0.5, oh * 0.32, true);
        for (let i = 0; i < 3; i++) { const p = (t * 0.55 + i / 3) % 1, a = 0.7 * (1 - p); if (a < 0.12) continue; ctx.fillStyle = 'rgba(255,255,255,' + (a > 0.45 ? 0.8 : a > 0.25 ? 0.5 : 0.28) + ')'; ell(ow * 0.15 + p * ow * 0.42, oh * 0.08 + p * oh * 0.2, false); }
        const jp = (t * 0.4 + (Math.sin(o.x * 12.9898) * 43758.5453 % 1 + 1) % 1 * 3) % 1;
        if (jp < 0.22) {   // peixinho
            const k = jp / 0.22, fx = q(cx + Math.sin(o.x) * 6), fy = q(cy - Math.sin(k * Math.PI) * 14), d = k < 0.5 ? -1 : 1;
            ctx.fillStyle = '#1c2a36'; ctx.fillRect(fx - 3 * U, fy - U, 6 * U, 3 * U);
            ctx.fillStyle = '#dfe8f0'; ctx.fillRect(fx - 2 * U, fy, 4 * U, U); ctx.fillStyle = '#9ab0c0'; ctx.fillRect(fx - 2 * U, fy + (d > 0 ? 0 : 0), 4 * U, U / 2 | 0 || 1);
            ctx.fillStyle = '#8fa4b4'; ctx.fillRect(fx + (d < 0 ? 2 : -3) * U, fy - U, U, 3 * U);
        }
        for (let b = 0; b < 4; b++) { const p = (t * 0.7 + b * 0.27) % 1; if (p > 0.8) continue; ctx.fillStyle = 'rgba(255,255,255,' + (p < 0.4 ? 0.85 : 0.5) + ')'; ctx.fillRect(q(cx + Math.sin(b * 2.3) * ow * 0.25), q(cy - p * 10), U, U); }
        ctx.restore();
    }

    /* ---------- embrulhos ---------- */
    function wrapContent() {
        const C = root.Content; if (!C || !C.drawEntity || C.drawEntity._px) return !!(C && C.drawEntity && C.drawEntity._px);
        const o0 = C.drawEntity;
        const f = function (ctx, o, T) {
            if (!on() || !o) return o0.apply(this, arguments);
            const w = o.w || 40, h = o.h || 40;
            if (o.type === 'farm_plot') {
                let st = null; try { st = C.cropState ? C.cropState(o) : null; } catch (e) { }
                const sx = st ? [st.crop || '', Math.round((st.k || 0) * 12), st.ready ? 1 : 0].join('|') : '-';
                return live(ctx, o, T, 4, [8, 34, 8, 8], sx, (g, t) => o0.call(C, g, o, t));
            }
            if (o.type === 'cauldron') return live(ctx, o, T, 6, [w * 0.2 + 6, 26, w * 0.2 + 6, 10], '', (g, t) => o0.call(C, g, o, t));
            if (o.type === 'enchant_table') return live(ctx, o, T, 6, [Math.max(8, 26 - w / 2), 24, Math.max(8, 26 - w / 2), 10], '', (g, t) => o0.call(C, g, o, t));
            return o0.apply(this, arguments);
        };
        f._px = true; C.drawEntity = f; return true;
    }
    function wrapWorld2() {
        const W2 = root.World2; if (!W2 || !W2.drawEntity || W2.drawEntity._px) return !!(W2 && W2.drawEntity && W2.drawEntity._px);
        const o0 = W2.drawEntity;
        const f = function (ctx, o, T) {
            if (!on() || !o || o.type !== 'furniture') return o0.apply(this, arguments);   // a plaquinha da porta é só texto: fica como está
            const w = o.w || 40, h = o.h || 40, mx = Math.max(16, w * 0.3), my = Math.max(26, h * 0.4);
            const sw = (o.fk === 'dummy' || o.fk === 'punchbag') ? 8 : 3;   // boneco/saco balançam: um pouco mais de quadros
            return live(ctx, o, T, sw, [mx, my, mx, 14], '', (g, t) => o0.call(W2, g, o, t));
        };
        f._px = true; W2.drawEntity = f; return true;
    }
    function wrapFendas() {
        const F = root.Fendas; if (!F || !F.drawEntity || F.drawEntity._px) return !!(F && F.drawEntity && F.drawEntity._px);
        const o0 = F.drawEntity;
        const f = function (ctx, o, T) {
            if (!on() || !o) return o0.apply(this, arguments);
            const w = o.w || 60, h = o.h || 80, r = Math.max(w, h) * 0.9;
            return live(ctx, o, T, 8, [r - w / 2 + 2, Math.max(28, r - h / 2 + 2), r - w / 2 + 2, r - h / 2 + 2], '', (g, t) => o0.call(F, g, o, t));
        };
        f._px = true; F.drawEntity = f; return true;
    }
    /* portal e ponto de pesca vêm do desenho de estações (artworld): pega por fora do embrulho do pixelworld */
    function wrapStation() {
        const A = root.Art; if (!A || !A.drawStation || A.drawStation._pxo) return !!(A && A.drawStation && A.drawStation._pxo);
        const o0 = A.drawStation;
        const f = function (ctx, o, t) {
            if (!on() || !o || (o.type !== 'portal' && o.type !== 'fishing_spot')) return o0.apply(this, arguments);
            const w = o.w || 30, h = o.h || 30;
            if (o.type === 'portal') { const m = Math.max(4, w * 0.45); return live(ctx, o, t, 8, [m, Math.max(m, 22), m, m], '', (g, tq) => o0.call(A, g, o, tq)); }
            return fish(ctx, o, Math.floor(t * 8) / 8);
        };
        f._pxo = true; Object.keys(o0).forEach((k) => { f[k] = o0[k]; }); A.drawStation = f; return true;
    }
    function ensure() { wrapContent(); wrapWorld2(); wrapFendas(); wrapStation(); }
    ensure(); if (typeof window !== 'undefined') { window.addEventListener('load', ensure); setInterval(ensure, 1500); }
    root.PX = root.PX || {}; root.PX.Obj = { pz, live };
})(typeof window !== 'undefined' ? window : globalThis);
