/* ============================================================
   DRAGONMOOR - CARROÇAS: o cavalo (tiro.js) e a carroça presa nele, para as caravanas (carv.js) e os caravaneiros das cidades (vivo.js)
   • Quem chama só diz onde o CAVALO deve estar. A carroça vem pelo mesmo chão que ele pisou, a um corpo de distância: faz a curva depois dele, de lado, de frente e de costas.
   • leva(q, x, y): segue um ponto que anda na estrada. Longe do ponto, acha caminho e vai atrás; ponto atrás dele, faz a volta aberta em vez de girar no lugar.
   • linha(mapa, caminho): o trecho com as pontas esticadas para fora do mapa, para ninguém parar na divisa. at(s): o lugar a s passos do começo (negativo e além do fim = fora do mapa).
   API: Carroca.nova(kind, cor, pelo) · poe(q, pontos) · leva(q, x, y, o) · monta(q, x, y, fl) · solta(q) · paint(g, q) · caixa(q, o) · linha(m, p, a, b) · art · FORA
   ============================================================ */
(function () {
    'use strict';
    const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SX = 80, SY = 56, FORA = 150;   // SX, SY: do meio da carroça ao meio do cavalo, deitado e em pé na tela · FORA: quanto a caravana anda para lá da divisa

    /* ============================ DESENHO DA CARROÇA ============================ em pontos de 2 por 2, como o resto do jogo, guardado pronto */
    const pre = new Map(), shade = (c, k) => { const n = parseInt(c.slice(1), 16), f = (v) => clamp(Math.round(v * k), 0, 255); return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1); };
    function wheel(R, x, y, r, a) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.sqrt(i * i + j * j); if (d > r + 0.3) continue; R(x + i, y + j, 1, 1, d > r - 0.7 ? '#2a1a0e' : d > r - 1.8 ? '#8a5a2e' : '#0000'); } for (let k = 0; k < 4; k++) { const t = a + k * Math.PI / 4; for (let q = -r + 2; q <= r - 2; q++) R(Math.round(x + Math.cos(t) * q), Math.round(y + Math.sin(t) * q), 1, 1, '#a8743c'); } R(x - 1, y - 1, 2, 2, '#d8b070'); }
    function art(kind, view, ph, c) {   // kind: 'van' (coberta) ou 'p', 'm', 'g' (aberta, com carga) · ph: 0 a 7, quanto a roda girou
        const k = [kind, view, ph, c].join('|'); let cv = pre.get(k); if (cv) return cv; cv = document.createElement('canvas'); cv.width = 46; cv.height = 42; const g = cv.getContext('2d'), R = (x, y, w, h, col) => { if (col === '#0000') return; g.fillStyle = col; g.fillRect(x, y, w, h); }, a = ph * Math.PI / 32, OUT = '#2a1a0e', W1 = '#9a6a38', W2 = '#7a4f26', W3 = '#b98a50', cv1 = '#efe4c8', cv2 = '#d3c39c', cv3 = '#b7a47a', dk = shade(c, 0.7);
        const crate = (x, y, w, h) => { R(x, y, w, h, OUT); R(x + 1, y + 1, w - 2, h - 2, W3); R(x + 1, y + 1, w - 2, 1, '#d8ae74'); R(x + 1, y + Math.floor(h / 2), w - 2, 1, W2); }, sack = (x, y) => { R(x, y + 1, 7, 6, OUT); R(x + 1, y, 5, 7, OUT); R(x + 1, y + 1, 5, 5, '#c9b283'); R(x + 1, y + 1, 5, 1, '#e4d3aa'); R(x + 2, y - 1, 3, 2, '#8a6a3a'); };
        if (view === 'side') {
            if (kind === 'van') { for (let i = 0; i < 32; i++) { const u = (i - 15.5) / 15.5, top = 3 + Math.round(Math.pow(Math.abs(u), 3.4) * 7); R(5 + i, top, 1, 23 - top, i % 8 === 0 ? cv3 : i % 8 < 5 ? cv1 : cv2); R(5 + i, top, 1, 1, OUT); R(5 + i, top + 1, 1, 1, '#fff6dc'); R(5 + i, 15, 1, 3, i % 8 === 0 ? dk : c); } R(4, 9, 1, 14, OUT); R(37, 9, 1, 14, OUT); R(34, 11, 3, 12, '#4a3420'); R(4, 22, 34, 1, cv3); }
            else { const n = kind === 'p' ? 2 : kind === 'm' ? 3 : 5; crate(7, 14, 11, 9); if (n > 1) sack(20, 16); if (n > 2) crate(28, 15, 9, 8); if (n > 3) { crate(12, 6, 10, 9); sack(23, 9); } R(5, 20, 33, 2, c); R(5, 20, 33, 1, shade(c, 1.25)); }
            R(3, 23, 37, 7, OUT); R(4, 24, 35, 5, W1); R(4, 24, 35, 1, W3); R(4, 27, 35, 1, W2); for (let i = 9; i < 38; i += 8) R(i, 24, 1, 5, W2); wheel(R, 11, 34, 6, a); wheel(R, 31, 34, 6, a);
        } else {
            for (const x of [6, 36]) { R(x, 26, 4, 14, OUT); R(x + 1, 27, 2, 12, '#8a5a2e'); for (let i = 0; i < 2; i++) R(x + 1, 27 + ((view === 'back' ? 7 - ph : ph) + i * 6) % 12, 2, 1, '#c99a5a'); }   // as rodas passam por trás do caixote
            if (kind === 'van') { for (let i = 0; i < 24; i++) { const u = (i - 11.5) / 11.5, top = 2 + Math.round(Math.pow(Math.abs(u), 2.6) * 9); R(11 + i, top, 1, 24 - top, i < 3 || i > 20 ? cv2 : cv1); R(11 + i, top, 1, 1, OUT); } R(10, 11, 1, 13, OUT); R(35, 11, 1, 13, OUT); R(11, 14, 24, 2, c); for (let i = 0; i < 14; i++) { const u = (i - 6.5) / 6.5, top = 8 + Math.round(Math.pow(Math.abs(u), 2.6) * 5); R(16 + i, top, 1, 16 - (top - 8), '#3a2818'); } crate(17, 16, 8, 8); crate(24, 17, 6, 7); if (view === 'front') { R(12, 21, 22, 3, OUT); R(13, 21, 20, 2, W3); } }
            else { crate(12, 13, 10, 10); sack(23, 16); if (kind !== 'p') crate(26, 12, 9, 10); if (kind === 'g') crate(17, 5, 11, 9); R(11, 21, 25, 2, c); }
            R(9, 23, 28, 9, OUT); R(10, 24, 26, 7, W1); R(10, 24, 26, 1, W3); R(10, 28, 26, 1, W2); R(10, 32, 26, 2, OUT);
        }
        if (pre.size > 200) pre.clear(); pre.set(k, cv); return cv;
    }
    function corpo(g, q) {   // só a carroça
        const x = Math.round(q.x), side = q.vw === 'side', bob = q.mv ? Math.round(Math.abs(Math.sin(q.roda * 0.05)) * -1.4) : 0, y = Math.round(q.y); g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(x, y - 1, side ? 40 : 30, 8, 0, 0, 6.283); g.fill();
        const im = art(q.kind, q.vw, Math.floor(q.roda / 13 / (Math.PI / 32)) & 7, q.c), s = g.imageSmoothingEnabled; g.save(); g.imageSmoothingEnabled = false; g.translate(x, y + bob); if (side && q.fl < 0) g.scale(-1, 1); g.drawImage(im, -44, -82, 92, 84); g.restore(); g.imageSmoothingEnabled = s;
    }
    function vara(g, x0, y0, x1, y1) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2) || 1; for (const [c, d, h] of [['#2a1a0e', -2, 6], ['#8a5a2e', 0, 2]]) { g.fillStyle = c; for (let i = 0; i <= n; i++) g.fillRect(Math.round((x0 + (x1 - x0) * i / n) / 2) * 2, Math.round((y0 + (y1 - y0) * i / n) / 2) * 2 + d, 2, h); } }   // os varais que prendem o cavalo
    function paint(g, q) {
        const T = performance.now() / 1000, bicho = () => { if (window.PX && PX.Tiro) PX.Tiro.draw(g, q.hx, q.hy, { view: q.solto ? 'side' : q.hv, flip: q.hf, d: q.d, mv: q.mv, t: T, c: q.pelo, pasta: q.solto }); }; if (q.solto) { if (q.hy < q.y) { bicho(); corpo(g, q); } else { corpo(g, q); bicho(); } return; }
        const pe = q.vw !== 'side', hp = q.hv !== 'side', atras = q.vw === 'back', liga = () => { for (const s of pe || hp ? [-1, 1] : [1]) vara(g, pe ? q.x + s * 14 : q.x + q.fl * 38, q.y - (atras ? 26 : pe ? 18 : 30), hp ? q.hx + s * 17 : q.hx + q.hf * (pe ? -20 : 8), q.hy - (hp ? 36 : 33)); };
        if (q.hy < q.y - 6) { bicho(); liga(); corpo(g, q); } else { corpo(g, q); if (pe) { liga(); bicho(); } else { bicho(); liga(); } }
    }

    /* ============================ A CARROÇA ATRÁS DO CAVALO ============================
       q = { x, y: carroça · hx, hy: cavalo · vw, fl / hv, hf: para onde cada um está virado · d, roda: quanto cada um andou · tr: o chão que o cavalo pisou } */
    const nova = (kind, c, pelo) => ({ kind, c, pelo: pelo | 0, d: 0, roda: 0, mv: 0, solto: 0, tr: null });
    const vista = (dx, dy, v) => { const a = Math.abs(dx), b = Math.abs(dy); if (a + b < 0.5) return v || 'side'; if (v === 'side') return b > a * 1.35 ? (dy < 0 ? 'back' : 'front') : 'side'; return a > b * 1.05 || !v ? (b > a ? (dy < 0 ? 'back' : 'front') : 'side') : dy < 0 ? 'back' : 'front'; };
    function atras(q) {   // o ponto do rastro a um corpo do cavalo: a conta segue o chão pisado, então nada pula quando ele faz a volta
        const L = q.tr; let falta = 1; for (let i = L.length - 1; i > 0; i--) { const a = L[i], b = L[i - 1], n = hyp((a[0] - b[0]) / SX, (a[1] - b[1]) / SY); if (n >= falta) { const f = falta / n; if (i > 40) L.splice(0, i - 40); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } falta -= n; }
        const p = L[0], z = L[1] || [p[0] + (q.fl || 1), p[1]], ux = p[0] - z[0], uy = p[1] - z[1], n = hyp(ux / SX, uy / SY) || 1; return [p[0] + ux / n * falta, p[1] + uy / n * falta];
    }
    function vira(q, e) { const w = atras(q), an = q.x === undefined ? 0 : hyp(w[0] - q.x, w[1] - q.y); q.x = w[0]; q.y = w[1]; q.roda += e ? 0 : an; const L = q.tr; let i = L.length - 1; while (i > 0 && hyp(L[i][0] - q.hx, L[i][1] - q.hy) < 12) i--; const hx = q.hx - L[i][0], hy = q.hy - L[i][1]; if (hyp(hx, hy) > 4) { q.hv = vista(hx, hy, e ? '' : q.hv); if (Math.abs(hx) > 2) q.hf = hx < 0 ? -1 : 1; q.ux = hx / hyp(hx, hy); q.uy = hy / hyp(hx, hy); } q.vw = vista((q.hx - q.x) / SX, (q.hy - q.y) / SY, e ? '' : q.vw); if (Math.abs(q.hx - q.x) > 4) q.fl = q.hx < q.x ? -1 : 1; }
    function poe(q, L) { q.tr = L.map((p) => [p[0], p[1]]); const h = q.tr[q.tr.length - 1]; q.hx = h[0]; q.hy = h[1]; q.rota = null; q.solto = 0; q.hf = q.hf || 1; vira(q, 1); return q; }
    function anda(q, x, y) { const n = hyp(x - q.hx, y - q.hy); if (n < 0.01) return; q.hx = x; q.hy = y; q.d += n; const u = q.tr[q.tr.length - 1], v = q.tr[q.tr.length - 2]; if (v && hyp(u[0] - v[0], u[1] - v[1]) < 3) { u[0] = x; u[1] = y; } else q.tr.push([x, y]); vira(q); }
    const livre = (m, x, y) => x < 24 || y < 40 || x > (m.width || 800) - 24 || y > (m.height || 600) - 24 || !window.Merc || Merc.freeAt(x, y);   // fora do mapa não há em que bater
    const pelo = (m, a, b) => { try { return Vivo._.find(m, a, b, true); } catch (e) { return null; } }, soma = (L) => { let s = 0; const p = L.map((z, i) => { if (i) s += hyp(z[0] - L[i - 1][0], z[1] - L[i - 1][1]); return [z[0], z[1], s]; }); p.len = s; return p; };
    /* o: { m: mapa, dt, v: pressa para alcançar, perto: até onde só acompanha, pula: longe demais para ir andando }. Devolve a distância que falta; -1 = longe demais, quem chama põe de novo */
    function leva(q, x, y, o) {
        const dt = o.dt, dx = x - q.hx, dy = y - q.hy, d = hyp(dx, dy), T = performance.now(), perto = o.perto || 50, d0 = q.d; if (d > (o.pula || 1200)) return -1; q.solto = 0; const tras = d > 5 && q.ux !== undefined && (dx * q.ux + dy * q.uy) / d < -0.35, volta = tras && d > 40;   // ponto logo atrás: espera ele passar; bem atrás: faz a volta
        if (!q.rota && (d > perto || volta) && !(q.rt > T)) {
            const L = []; let a = [q.hx, q.hy]; if (volta) { const s0 = (dx * -q.uy + dy * q.ux) < 0 ? -1 : 1; for (const s of [s0, -s0]) { const V = [[34, 26], [30, 62], [-6, 84], [-50, 76]].map(([k, n]) => [q.hx + q.ux * k - q.uy * n * s, q.hy + q.uy * k + q.ux * n * s]); if (V.every((z) => livre(o.m, z[0], z[1]))) { L.push(a, ...V); a = V[3]; break; } } }
            const p = hyp(x - a[0], y - a[1]) > 24 ? pelo(o.m, a, [x, y]) : null; if (p && p.length > 1) L.push(...p.slice(L.length ? 1 : 0)); else { if (!L.length) L.push(a); L.push([x, y]); } q.rota = soma(L); q.rd = 0; q.para = [x, y]; q.rt = T + 1200;
        }
        if (q.rota) {
            const v = o.v || 130; q.rd += v * dt; let i = 1; while (i < q.rota.length - 1 && q.rota[i][2] < q.rd) i++; const a = q.rota[i - 1], b = q.rota[i], f = clamp((q.rd - a[2]) / Math.max(0.01, b[2] - a[2]), 0, 1); anda(q, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
            const fim = q.rd >= q.rota.len, longe = hyp(q.para[0] - x, q.para[1] - y) > 90; if (fim || (longe && T > q.rt) || (hyp(x - q.hx, y - q.hy) < perto * 0.8 && ((x - q.hx) * q.ux + (y - q.hy) * q.uy) > 0 && !longe)) q.rota = null;
        } else if (d > 0.3 && !tras) { const s = Math.min(d, Math.max(d * Math.min(1, dt * 9), Math.min(d, 6 * dt)), (o.max || 420) * dt); anda(q, q.hx + dx / d * s, q.hy + dy / d * s); }
        const vel = (q.d - d0) / Math.max(0.001, dt); q.vel = (q.vel || 0) + (vel - (q.vel || 0)) * Math.min(1, dt * 8); q.mv = q.vel > 9 ? 1 : 0; return hyp(x - q.hx, y - q.hy);
    }
    /* parar a carroça em (x, y), de lado: vem pelo lado de onde está chegando e solta o cavalo. Devolve true quando está pronta */
    function monta(q, x, y, o) {
        if (q.solto) return true; if (!q.tr) { poe(q, [[x - SX, y], [x + SX, y]]); q.x = x; q.y = y; return solta(q); }
        if (!q.vai || q.vai[0] !== x || q.vai[1] !== y) { const s = Math.abs(q.hx - x) > 60 ? (q.hx > x ? -1 : 1) : q.hf || 1, f = [s, -s].find((k) => livre(o.m, x + k * SX, y) && livre(o.m, x - k * 50, y)) || 1; q.vai = [x, y, f, 0]; q.rota = null; q.rt = 0; } const [, , f] = q.vai, alvo = q.vai[3] ? [x + f * SX, y] : [x - f * 30, y];
        if (!q.vai[3] && Math.abs(q.hy - y) < 16 && Math.abs(q.hx - x) < 60 && q.hf === f) return (q.vai[3] = 1) && false; const falta = leva(q, alvo[0], alvo[1], Object.assign({ v: 105, perto: 30 }, o)), chegou = falta < 5 || (falta < 40 && !q.mv && !q.rota); if (falta < 0 || (q.vai[4] = (q.vai[4] || 0) + o.dt) > 40) { q.tr = null; return monta(q, x, y, o); } if (chegou) { if (q.vai[3]) { q.x = x; q.y = y; return solta(q); } q.vai[3] = 1; q.rota = null; } return false;
    }
    const solta = (q) => { q.solto = 1; q.mv = 0; q.vel = 0; q.vai = null; q.rota = null; q.vw = 'side'; q.fl = q.hx < q.x ? -1 : 1; q.hf = q.fl; q.hx = q.x + q.fl * (SX + 14); q.hy = q.y + 6; q.tr = [[q.hx - q.fl * SX * 2, q.y], [q.hx, q.hy]]; return true; };
    /* a caixa da peça no mapa: ordem de desenho pelo pé mais baixo e clique em qualquer parte */
    function caixa(q, o) { const x0 = Math.min(q.x - 42, q.hx - 30), x1 = Math.max(q.x + 42, q.hx + 30), b = Math.max(q.y, q.hy), t = Math.min(q.y - 74, q.hy - 60); o.x = x0; o.w = x1 - x0; o.y = t; o.h = b - t; }

    /* ============================ O TRECHO, COM AS PONTAS PARA FORA DO MAPA ============================ */
    const divisa = (m, p, r) => { const w = m.width || 800, h = m.height || 600, L = [[p[0], -1, 0], [w - p[0], 1, 0], [p[1], 0, -1], [h - p[1], 0, 1]].sort((a, b) => a[0] - b[0])[0]; return L[0] <= (r || 24) ? [L[1], L[2], L[0]] : null; };
    function linha(m, p, a, b, r) {   // p: caminho com a distância acumulada, ou null (linha reta) · r: até onde a ponta conta como divisa
        const len = p ? p.len : hyp(b[0] - a[0], b[1] - a[1]), A = divisa(m, a, r), B = divisa(m, b, r), i = p ? p[0] : a, f = p ? p[p.length - 1] : b;
        return { len, A, B, at: (s) => (s < 0 ? (A ? [i[0] - A[0] * s, i[1] - A[1] * s] : [i[0], i[1]]) : s > len ? (B ? [f[0] + B[0] * (s - len), f[1] + B[1] * (s - len)] : [f[0], f[1]]) : p ? Vivo._.along(p, len ? s / len : 0) : [a[0] + (b[0] - a[0]) * s / (len || 1), a[1] + (b[1] - a[1]) * s / (len || 1)]) };
    }
    /* em que passo do trecho se está na fração f do tempo, andando fora para lá de cada divisa. corpo: distância do cavalo, que sai e chega na frente */
    const passo = (l, f, fora, corpo) => { const a = l.A ? fora + (l.A[2] > 24 ? l.A[2] : 0) : corpo || 0, b = l.B ? fora + (l.B[2] > 24 ? l.B[2] : 0) : -(corpo || 0); return -a + (l.len + a + b) * f; };
    window.Carroca = { nova, poe, leva, monta, solta, paint, corpo, caixa, linha, passo, livre, art, shade, FORA, SX, SY };
})();
