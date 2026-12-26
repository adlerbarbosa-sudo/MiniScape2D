/* MiniScape 2D — interface: cena do login, Livro de Ofícios, Guia do Aventureiro, diário de missões e dicas. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const IC = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;

    /* ================= CENA ANIMADA DO LOGIN (vila medieval à noite, em pixel art) =================
       Tudo é desenhado numa tela pequena (1 pixel da arte = S pixels da tela) e ampliado sem suavizar. */
    const scene = (function () {
        const cv = $('login-scene'); if (!cv) return null;
        const g0 = cv.getContext('2d'), lo = document.createElement('canvas'), g = lo.getContext('2d');
        let W = 0, H = 0, S = 4, w = 0, h = 0, t0 = performance.now(), run = true, stars = [], flies = [], clouds = [], houses = [], pines = [], hills = [];
        function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
        const R = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, ww | 0, hh | 0); };
        const P = (x, y, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, 1, 1); };
        function resize() {
            W = cv.clientWidth; H = cv.clientHeight; const d = Math.min(window.devicePixelRatio || 1, 2);
            cv.width = Math.round(W * d); cv.height = Math.round(H * d);
            S = Math.max(2, Math.round(Math.min(W, H * 1.6) / 300)) * d; w = Math.ceil(cv.width / S); h = Math.ceil(cv.height / S); lo.width = w; lo.height = h;
            const r = rnd(7); stars = []; for (let i = 0; i < w * h / 90; i++) stars.push({ x: r() * w | 0, y: r() * h * 0.62 | 0, b: r() < 0.12, p: r() * 6, c: r() < 0.2 ? '#ffe9a8' : r() < 0.3 ? '#a8c8ff' : '#ffffff' });
            flies = []; for (let i = 0; i < 18; i++) flies.push({ x: r() * w, y: h * (0.7 + r() * 0.25), p: r() * 6, sp: 0.2 + r() * 0.5 });
            clouds = []; for (let i = 0; i < 4; i++) { const parts = []; const n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) parts.push([k * 7 + (r() * 4 | 0), -(r() * 5 | 0), 10 + (r() * 8 | 0), 4 + (r() * 3 | 0)]); clouds.push({ x: r() * w, y: h * (0.1 + i * 0.08), sp: 1.2 + r() * 1.8, parts }); }
            houses = []; let x = w * 0.5; while (x < w * 0.98) { const hw = 14 + (r() * 9 | 0), hh = 9 + (r() * 6 | 0); houses.push({ x: x | 0, w: hw, h: hh, by: (h * 0.76 + r() * 3) | 0, roof: r() < 0.5 ? '#3a1e2a' : '#2a2238', chim: r() < 0.6, seed: r() * 9 }); x += hw + 4 + r() * 8; }
            pines = []; for (let x2 = -6; x2 < w + 8; x2 += 7 + r() * 9) pines.push({ x: x2 | 0, by: (h * (0.88 + r() * 0.05)) | 0, hh: 16 + (r() * 16 | 0) });
            hills = [0, 1, 2].map((k) => { const pts = []; const rr = rnd(3 + k * 5); let ph = rr() * 10; for (let x2 = 0; x2 <= w; x2++) pts.push(Math.round(h * [0.6, 0.7, 0.8][k] - Math.sin(x2 * [0.02, 0.03, 0.045][k] + ph) * [9, 6, 4][k] - Math.sin(x2 * 0.09 + ph * 2) * [3, 2, 1.5][k] - (k === 0 ? Math.max(0, 14 - Math.abs(x2 - w * 0.86) * 0.5) : 0))); return pts; });
        }
        const SKY = ['#0b0e24', '#101634', '#182046', '#222a58', '#2e2f66', '#46356c', '#683a6a', '#8c4862'];
        const DITHER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
        let skyCv = null, skyKey = '';
        function skyLayer() {   // o céu com pontilhado não muda: desenhado uma vez
            const key = w + 'x' + h; if (skyCv && skyKey === key) return skyCv;
            const c = document.createElement('canvas'); c.width = w; c.height = h; const cg = c.getContext('2d');
            const band = (h * 0.8) / SKY.length;
            for (let y = 0; y < h; y++) { const f = Math.min(SKY.length - 1.001, y / band), i = f | 0, k = f - i; cg.fillStyle = SKY[i]; cg.fillRect(0, y, w, 1); if (i + 1 < SKY.length) { cg.fillStyle = SKY[i + 1]; for (let x = 0; x < w; x++) if (k * 16 > DITHER[y & 3][x & 3] + 0.5 && k > 0.5) cg.fillRect(x, y, 1, 1); } }
            skyCv = c; skyKey = key; return c;
        }
        function moon(t) {
            const tall = h > w * 1.2, mx = Math.round(w * (tall ? 0.82 : 0.8)), my = Math.round(h * (tall ? 0.07 : 0.2)), r = Math.max(7, Math.round(Math.min(h, w * 1.4) * 0.06));
            for (let y = -r * 2; y <= r * 2; y++) for (let x = -r * 2; x <= r * 2; x++) { const d = Math.hypot(x, y); if (d > r && d < r * 2 && (DITHER[(y + 40) & 3][(x + 40) & 3] < 16 * (1 - (d - r) / r) * 0.45)) P(mx + x, my + y, '#3a3a6e'); }
            for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x + 0.5, y + 0.5); if (d <= r) P(mx + x, my + y, d > r - 1.2 ? '#e8d8a8' : (x + y > r * 0.6 ? '#e8dcb0' : '#fff4cc')); }
            [[-0.35, -0.2, 0.22], [0.3, 0.3, 0.16], [0.1, -0.45, 0.1], [-0.2, 0.45, 0.12]].forEach((c) => { const cx = mx + Math.round(c[0] * r), cy = my + Math.round(c[1] * r), cr = Math.max(1, Math.round(c[2] * r)); for (let y = -cr; y <= cr; y++) for (let x = -cr; x <= cr; x++) if (x * x + y * y <= cr * cr) P(cx + x, cy + y, '#d8c690'); });
        }
        function ridge(pts, col, top) { g.fillStyle = col; for (let x = 0; x < pts.length; x++) g.fillRect(x, pts[x], 1, h - pts[x]); if (top) { g.fillStyle = top; for (let x = 0; x < pts.length; x++) if (pts[x] < (pts[x - 1] || 1e9) || pts[x] < (pts[x + 1] || 1e9)) g.fillRect(x, pts[x], 1, 1); } }
        function castle(t) {
            const s = Math.max(1, Math.round(h / 140)), cx = Math.round(w * 0.2), by = hills[1][Math.min(w, cx)] + 2, C = '#1c1f44', CL = '#262a58', LIT = '#ffcf6a';
            const tw = (x, ww, hh) => { R(x, by - hh, ww, hh, C); R(x, by - hh, 1, hh, CL); for (let i = 0; i < ww; i += 2 * s) R(x + i, by - hh - s * 2, s, s * 2, C); };
            R(cx - 26 * s, by - 18 * s, 52 * s, 18 * s, C); for (let i = 0; i < 52 * s; i += 3 * s) R(cx - 26 * s + i, by - 20 * s, 2 * s, 2 * s, C);
            tw(cx - 32 * s, 10 * s, 30 * s); tw(cx + 22 * s, 10 * s, 30 * s); tw(cx - 6 * s, 12 * s, 40 * s);
            for (let i = 0; i < 7 * s; i++) R(cx - 6 * s + i, by - 40 * s - (7 * s - i), 12 * s - 2 * i, 1, C);   // telhado da torre
            R(cx, by - 54 * s, 1, 8 * s, '#8a7a5a'); const fw = Math.sin(t * 6) > 0 ? 1 : 0; R(cx + 1, by - 54 * s, 5 * s, 3 * s - fw, '#c0392b'); R(cx + 1 + 5 * s, by - 54 * s + fw, 2 * s, 2 * s, '#a02a20');
            [[cx - 29 * s, by - 24 * s], [cx + 25 * s, by - 24 * s], [cx - 2 * s, by - 32 * s], [cx - 2 * s, by - 22 * s], [cx - 16 * s, by - 11 * s], [cx + 12 * s, by - 11 * s]].forEach((p, i) => { const on = Math.sin(t * 1.3 + i * 2.7) > -0.85; R(p[0], p[1], 2 * s, 3 * s, on ? LIT : '#3a3040'); });
            R(cx - 4 * s, by - 7 * s, 8 * s, 7 * s, '#090a18'); R(cx - 3 * s, by - 8 * s, 6 * s, 1, '#090a18');
        }
        function house(o, t) {
            const { x, w: ww, h: hh, by } = o, C = '#151838', LIT = '#ffc35a';
            R(x, by - hh, ww, hh, C); R(x, by - hh, 1, hh, '#1f2350');
            const rh = Math.ceil(ww / 2) + 1; for (let i = 0; i < rh; i++) R(x - 1 + i, by - hh - i, ww + 2 - 2 * i, 1, o.roof);
            const wy = by - hh + Math.round(hh * 0.35); [x + 2, x + ww - 5].forEach((wx, i) => { const fl = Math.sin(t * 3 + o.seed + i) > -0.7; R(wx, wy, 3, 3, fl ? LIT : '#c08a40'); P(wx + 1, wy, '#fff0b0'); });
            if (o.chim) { const cxh = x + ww - 4; R(cxh, by - hh - rh + 3, 2, 4, '#2a1e28'); for (let i = 0; i < 4; i++) { const p = ((t * 0.4 + i / 4 + o.seed) % 1); P(cxh + Math.round(Math.sin(t + i * 2) * p * 3), by - hh - rh + 2 - Math.round(p * 12), p < 0.5 ? '#6a6a88' : '#48486a'); } }
        }
        function pine(o) { const { x, by, hh } = o; R(x, by - 3, 2, 4, '#0a0812'); for (let k = 0; k < 3; k++) { const top = by - 3 - hh * (0.28 + k * 0.24), ww = Math.round(hh * (0.36 - k * 0.08)); for (let i = 0; i < hh * 0.4; i++) { const half = Math.round((i / (hh * 0.4)) * ww); R(x + 1 - half, top + i, half * 2 + 1, 1, k === 0 ? '#0a0e1c' : '#0c1222'); } } }
        const FIRE = ['#fff6c0', '#ffd23a', '#ff8a2a', '#e0401a', '#8a2010'];
        function campfire(cx, by, t) {
            for (let y = -14; y <= 14; y++) for (let x = -22; x <= 22; x++) { const d = Math.hypot(x, y * 1.6) / 22; if (d < 1 && DITHER[(y + 40) & 3][(x + 40) & 3] < 16 * (1 - d) * (0.7 + Math.sin(t * 9) * 0.06)) P(cx + x, by + y - 2, d < 0.45 ? '#5a3a24' : '#3a2a26'); }
            R(cx - 7, by - 1, 14, 2, '#5a3a22'); R(cx - 6, by - 2, 5, 1, '#7a4e2a'); R(cx + 1, by - 2, 5, 1, '#7a4e2a'); R(cx - 8, by, 2, 1, '#6a6a70'); R(cx + 6, by, 2, 1, '#6a6a70');
            for (let i = -4; i <= 4; i++) { const hh = Math.max(1, Math.round((11 - Math.abs(i) * 2) * (0.75 + 0.25 * Math.sin(t * 11 + i * 2.1)))); for (let j = 0; j < hh; j++) { if (j === hh - 1 && ((i + Math.floor(t * 12)) & 1)) continue; P(cx + i, by - 2 - j, FIRE[Math.min(4, Math.floor(j / hh * 3 + Math.abs(i) / 4 * 1.5))]); } }
            for (let i = 0; i < 4; i++) { const p = (t * 0.7 + i / 4) % 1; P(cx + Math.round(Math.sin(t * 3 + i * 4) * 4 * p), by - 8 - Math.round(p * 16), p < 0.5 ? '#ffd23a' : '#ff8a2a'); }
        }
        function heroes(cx, by, t) {   // os bonecos do jogo em pixel, em volta da fogueira
            const Hm = window.PX && PX.Hum; if (!Hm) return;
            const L = [{ view: 'side', frame: 0, sex: 'm', race: 'human', hairStyle: 0, hair: '#6b4a2a', skin: '#f1c27d', shirt: '#3b7dd8', pants: '#3a2e24', armor: '#c3cbd6', helm: 'visor', helmCol: '#c3cbd6', wpn: 'long', wpnCol: '#c3cbd6', shield: 'heater', shieldCol: '#9a3a2a' },
                { view: 'side', frame: 0, sex: 'f', race: 'elf', hairStyle: 4, hair: '#e3c77a', skin: '#f6e4d2', shirt: '#3f9a52', pants: '#4a3a2a', wpn: 'bow', wpnCol: '#7a4e2a' },
                { view: 'front', frame: 0, sex: 'm', race: 'dwarf', hairStyle: 1, hair: '#a8582a', skin: '#e8b48a', shirt: '#7a3fa0', pants: '#3a2e24', robe: true, wpn: 'staff', wpnCol: '#6ec8ff' }];
            const pos = [[-19, 2, 1], [19, 2, -1], [0, -9, 1]];
            const one = (k) => { let c; try { c = Hm.frameCanvas(L[k]); } catch (e) { return; } if (!c) return; const b = Math.sin(t * 2 + k) > 0.92 ? 1 : 0; g.save(); g.translate(cx + pos[k][0], by + pos[k][1] - b); g.scale(pos[k][2], 1); g.drawImage(c, -Hm.FX, -Hm.FY); g.restore(); };
            one(2); campfire(cx, by, t); one(0); one(1);   // o mago fica atrás da fogueira, os outros dois dos lados
        }
        function frame(now) {
            if (!run) return; requestAnimationFrame(frame);
            if ($('login-overlay').style.display === 'none') { run = false; return; }
            if (cv.clientWidth !== W || cv.clientHeight !== H) resize();
            const t = (now - t0) / 1000;
            g.drawImage(skyLayer(), 0, 0);
            stars.forEach((s) => { const a = Math.sin(t * 1.5 + s.p); if (a < -0.6) return; P(s.x, s.y, s.c); if (s.b && a > 0.6) { P(s.x - 1, s.y, '#8890c0'); P(s.x + 1, s.y, '#8890c0'); P(s.x, s.y - 1, '#8890c0'); P(s.x, s.y + 1, '#8890c0'); } });
            { const p = (t * 0.13) % 1; if (p < 0.12) { const k = p / 0.12, sx = Math.round(w * (0.15 + k * 0.4)), sy = Math.round(h * (0.08 + k * 0.12)); for (let i = 0; i < 6; i++) P(sx - i * 2, sy - i, i < 2 ? '#ffffff' : '#8890c0'); } }
            moon(t);
            clouds.forEach((c) => { const x = Math.round(((c.x + t * c.sp) % (w + 60)) - 40); c.parts.forEach((q) => { R(x + q[0], c.y + q[1], q[2], q[3], '#2a2c5c'); R(x + q[0] + 1, c.y + q[1], q[2] - 2, 1, '#3a3c74'); }); });
            ridge(hills[0], '#262452', '#3a3870');
            for (let x = 0; x < w; x++) if (hills[0][x] < h * 0.52) P(x, hills[0][x], '#c8c8e8');   // neve no pico
            castle(t);
            ridge(hills[1], '#1a1b3c', '#25264e');
            houses.forEach((o) => house(o, t));
            ridge(hills[2], '#101228', '#181a36');
            const fx = Math.round(w * 0.2), fy = Math.round(h * 0.9);
            pines.forEach((o) => { if (Math.abs(o.x - fx) > 26) pine(o); });
            R(0, Math.round(h * 0.93), w, h, '#07080f');
            if (h <= w * 1.2) { if (window.PX && PX.Hum) heroes(fx, fy, t); else campfire(fx, fy, t); }   // em tela de celular em pé o grupo ficaria embaixo do texto
            flies.forEach((f) => { const x = Math.round(f.x + Math.sin(t * f.sp + f.p) * 12), y = Math.round(f.y + Math.cos(t * f.sp * 1.3 + f.p) * 6); if (Math.sin(t * 2 + f.p * 3) > 0) { P(x, y, '#fff6a0'); if (Math.sin(t * 2 + f.p * 3) > 0.8) { P(x - 1, y, '#8a8a30'); P(x + 1, y, '#8a8a30'); } } });
            g0.imageSmoothingEnabled = false; g0.drawImage(lo, 0, 0, w * S, h * S);
        }
        resize(); requestAnimationFrame(frame); window.addEventListener('resize', resize);
        return { restart() { if (!run) { run = true; requestAnimationFrame(frame); } } };
    })();
    window._loginScene = scene;

    /* ================= DADOS DE ONDE CADA COISA VEM ================= */
    const NODE_DROPS = { tree: ['Logs'], rock_copper: ['Copper Ore'], rock_tin: ['Tin Ore'], rock_iron: ['Iron Ore'], rock_coal: ['Coal'], rock_mithril: ['Mithril Ore'], fishing_spot: ['Raw Fish', 'Sardinha Crua', 'Tilápia Crua', 'Carpa Crua', 'Bagre-do-Brejo Cru', 'Truta Crua', 'Robalo Cru', 'Piranha Crua', 'Salmão Cru', 'Atum Cru', 'Enguia Elétrica Crua', 'Peixe-Lua Cru', 'Peixe-espada Cru', 'Carpa Dourada Crua', 'Isca de Camarão'] };
    const NODE_LABEL = { tree: 'Árvore', rock_copper: 'Rocha de cobre', rock_tin: 'Rocha de estanho', rock_iron: 'Rocha de ferro', rock_coal: 'Veio de carvão', rock_mithril: 'Veio de mithril', fishing_spot: 'Ponto de pesca' };
    const NODE_HOW = { tree: 'Precisa de um <b>Machado</b> equipado (ou na mochila). Botão direito na árvore, ou chegue perto e aperte <b>Espaço</b>.', rock_copper: 'Precisa de uma <b>Picareta</b>. Botão direito na rocha, ou <b>Espaço</b> perto dela.', rock_tin: 'Precisa de uma <b>Picareta</b>.', rock_iron: 'Precisa de uma <b>Picareta</b>.', rock_coal: 'Precisa de uma <b>Picareta</b> e Mineração nível 5.', rock_mithril: 'Precisa de uma <b>Steel Pickaxe</b> (ou melhor) e Mineração nível 15.', fishing_spot: 'Escolha o modo ao pescar: a <b>Rede de Pesca</b> pega peixes comuns rápido, sem isca. A <b>Vara de Pesca</b> lança a linha: quando a boia afundar aperte <b>Espaço</b> (ou AÇÃO) e mantenha o cursor na zona <b>verde</b> segurando/soltando; tensão demais estoura a linha. Gasta 1 <b>isca</b> por peixe que morde (Minhoca no Pescador; ◀ ▶ troca a isca). Peixes têm raridade e tamanho; veja o <b>Diário de pesca</b> no Menu e cozinhe-os na fogueira para ganhar bônus.' };
    const SMELT = { 'Bronze Bar': 'Leve <b>1 Copper Ore + 1 Tin Ore</b> até uma <b>Fornalha</b> e aperte Espaço.', 'Iron Bar': 'Leve <b>1 Iron Ore</b> até uma <b>Fornalha</b> e aperte Espaço.', 'Steel Bar': 'Leve <b>1 Iron Ore + 2 Coal</b> à <b>Fornalha</b> (Ferraria nível 10).', 'Mithril Bar': 'Leve <b>1 Mithril Ore + 3 Coal</b> à <b>Fornalha</b> (Ferraria nível 20).' };

    function mapNameOf(id) { const m = (typeof gameMaps !== 'undefined') && gameMaps[id]; return (m && m.name) || id; }
    function mapsWith(pred) {
        const out = {}; try { Object.keys(gameMaps).forEach((mk) => { (gameMaps[mk].entities || []).forEach((o) => { if (o && pred(o)) out[mk] = (out[mk] || 0) + 1; }); }); } catch (e) {}
        return Object.keys(out);
    }
    function lootOf(name) {
        const out = [];
        Object.keys(npcDB).forEach((k) => {
            const d = npcDB[k]; if (!d || !d.lootStr) return;
            d.lootStr.split('|').forEach((p) => { const a = p.split(','); if (a[0] && a[0].trim() === name) out.push({ key: k, d, chance: parseFloat(a[1]), qty: parseInt(a[2]) || 1 }); });
        });
        return out;
    }
    function chanceWord(c) { return c >= 0.95 ? 'sempre' : c >= 0.5 ? 'frequente' : c >= 0.25 ? 'às vezes' : 'raro'; }
    function behChip(d) {
        const b = (typeof mobBehavior === 'function') ? mobBehavior(d) : d.behavior;
        return b === 'aggressive' ? ['red', 'agressivo'] : (b === 'passive' || b === 'skittish') ? ['grn', 'pacífico'] : ['yel', 'neutro'];
    }
    function shopsSelling(name) {
        const out = []; Object.keys(npcDB).forEach((k) => { const d = npcDB[k]; if (!d || !d.shopStr) return; d.shopStr.split('|').forEach((p) => { const a = p.split(','); if (a[0] && a[0].trim() === name) out.push({ key: k, d, cost: parseInt(a[1]) || 0 }); }); });
        return out;
    }
    function whereMob(key) { const maps = mapsWith((o) => o.dbKey === key); return maps.length ? maps.map(mapNameOf) : []; }
    function whereNpc(key) { return whereMob(key); }

    /* descreve todas as formas de obter um item (HTML) */
    function sourcesHtml(name) {
        const it = itemDB[name]; const parts = [];
        Object.keys(NODE_DROPS).forEach((nt) => {
            if (NODE_DROPS[nt].includes(name)) {
                const maps = mapsWith((o) => o.type === nt);
                parts.push(`<div class="src"><b>Coletar:</b> ${esc(NODE_LABEL[nt])}${maps.length ? ' em ' + maps.map((m) => `<span class="chip">${esc(mapNameOf(m))}</span>`).join('') : ''}<br>${TT(NODE_HOW[nt])}</div>`);
            }
        });
        if (window.Content) {
            Object.keys(Content.CROPS).forEach((k) => { const c = Content.CROPS[k]; if (c.out === name) parts.push(`<div class="src"><b>Plantar:</b> ${esc(itemDB[c.seed] ? itemDB[c.seed].name : c.seed)} num <span class="chip grn">canteiro</span> (Agricultura ${c.lvl}). Cresce em ${Math.round(c.secs / 60 * 10) / 10} min. Sementes: Fazendeiro.</div>`); });
            Content.BREW.forEach((r) => { if (r.out === name) parts.push(`<div class="src"><b>Preparar:</b> no <span class="chip yel">caldeirão</span> (Alquimia ${r.lvl}): ${r.needs.map((n) => n[1] + '× ' + esc(n[0])).join(' + ')}</div>`); });
        }
        if (SMELT[name]) parts.push(`<div class="src"><b>Fundir:</b> ${TT(SMELT[name])}</div>`);
        const cookedFrom = Object.keys(itemDB).filter((k) => itemDB[k].cooksInto === name);
        if (cookedFrom.length) parts.push(`<div class="src"><b>Cozinhar:</b> jogue ${cookedFrom.map((k) => `${Icons.html(k, 18)} ${esc(itemDB[k].name)}`).join(', ')} numa <b>fogueira</b> (use a <b>Tinderbox</b> com Logs para acender uma) e aperte ${TT('<b>Espaço</b>')} perto do fogo.</div>`);
        const drops = lootOf(name);
        if (drops.length) parts.push(`<div class="src"><b>Cai de monstros:</b><br>${drops.map((x) => { const w = whereMob(x.key); const bc = behChip(x.d); return `<span class="chip ${bc[0]}">${esc(x.d.name)} · ${bc[1]}</span><span class="chip">${chanceWord(x.chance)}</span>${w.length ? ' <span style="opacity:.8">em ' + w.map(esc).join(', ') + '</span>' : ''}`; }).join('<br>')}</div>`);
        const shops = shopsSelling(name);
        if (shops.length) parts.push(`<div class="src"><b>Comprar:</b> ${shops.map((s) => `${esc(s.d.name)} (${s.cost} moedas)${whereNpc(s.key).length ? ' em ' + whereNpc(s.key).map(esc).join(', ') : ''}`).join('; ')}</div>`);
        if (it && it.recipe) parts.push(`<div class="src"><b>Criar:</b> veja a receita no Livro de Ofícios.</div>`);
        if (!parts.length) parts.push(`<div class="src">Encontrado no chão do mundo ou como recompensa. Explore os mapas!</div>`);
        return parts.join('');
    }

    /* ================= LIVRO DE OFÍCIOS ================= */
    let bookTab = 'recipes', bookSel = null;
    function parseRecipe(r) { return r.split('|').map((x) => { const p = x.split(','); return { name: p[0].trim(), qty: parseInt(p[1]) || 1 }; }); }
    function ingredientTree(name, need, depth, seen) {
        const it = itemDB[name]; const have = getInvCount(name); const icon = it ? it.icon : '?';
        let html = `<div class="ing"><span class="em">${esc(icon)}</span><div style="flex:1"><div class="nm">${need}× ${esc(name)}</div>`;
        if (it && it.recipe && depth < 3 && !seen.includes(name)) {
            html += `<div class="src"><b>Fabricável</b> — ${parseRecipe(it.recipe).map((r) => `${r.qty}× ${esc(r.name)}`).join(' + ')}</div>`;
            html += `<div class="tree-indent">${parseRecipe(it.recipe).map((r) => ingredientTree(r.name, r.qty * Math.ceil(need / (it.craftQty || 1)), depth + 1, seen.concat(name))).join('')}</div>`;
        } else html += sourcesHtml(name);
        html += `</div><span class="have ${have >= need ? 'ok' : 'no'}">${have}/${need}</span></div>`;
        return html;
    }
    function canCraft(it) { return parseRecipe(it.recipe).every((r) => getInvCount(r.name) >= r.qty); }
    function bestiaryHtml() {
        const W = window.World2; if (!W) return '<div class="book-page"><p>Bestiário indisponível.</p></div>';
        const list = W.beastList(), p = W.beastProgress();
        let h = `<div class="book-page"><h3>Bestiário</h3><p>Derrote criaturas para descobri-las. Uma vitória revela o perfil e o habitat; cinco revelam o que elas carregam. <b>${p.seen}/${p.total}</b> descobertas.</p><div class="bar" style="height:8px;background:#0003;border-radius:4px;overflow:hidden;margin:4px 0 8px"><div style="height:100%;width:${p.total ? Math.round(p.seen / p.total * 100) : 0}%;background:linear-gradient(#e0b84a,#a77a1c)"></div></div>`;
        h += list.map((k) => {
            const d = npcDB[k], n = W.kills(k);
            if (n < 1) return `<div style="margin:3px 0;opacity:.55;font-family:var(--sans);font-size:.82rem">❔ <b>???</b> <span style="opacity:.8">— ainda não encontrado${d.biome ? ' (dica: ' + esc(d.biome) + ')' : ''}</span></div>`;
            const where = whereMob(k).map(esc).join(', ') || esc(d.biome || '—'); const ch = behChip(d);
            let body = `<div style="font-size:.8rem">${esc(d.desc || '')}</div><div style="font-size:.78rem;margin-top:3px">Nível <b>${d.level || '?'}</b> · Vida <b>${fmtNum(d.hp)}</b> · ${d.dmax > 0 ? 'Dano <b>' + d.dmin + '-' + d.dmax + '</b>' : '<b>Não ataca</b>'} · <span class="chip ${ch[0]}">${ch[1]}</span></div><div style="font-size:.78rem">Habitat: ${where}</div>`;
            if (n >= 5 && d.lootStr) body += `<div style="font-size:.78rem">Carrega: ${d.lootStr.split('|').map((s) => { const a = s.split(','); const it = itemDB[a[0].trim()]; return (it ? Icons.html(a[0].trim(), 18) + ' ' : '') + esc(a[0].trim()) + ' <i>(' + chanceWord(parseFloat(a[1])) + ')</i>'; }).join(', ')}</div>`;
            else if (d.lootStr) body += `<div style="font-size:.74rem;opacity:.65">Derrote mais ${5 - n} para ver o que carrega.</div>`;
            return `<details style="margin:3px 0"><summary style="cursor:pointer;font-family:var(--sans);font-size:.84rem"><b>${esc(d.name)}</b> <span style="opacity:.7">— ${n} abate${n > 1 ? 's' : ''}${d.group === 'chefe' ? ' · CHEFE' : ''}</span></summary>${body}</details>`;
        }).join('');
        return h + '</div>';
    }
    /* Livro de receitas: clicar numa receita só a SELECIONA (detalhes no topo). Quem fabrica é o botão "Criar" (ou Enter no campo de quantidade). */
    let bookQty = 1, bookMsg = null, bookSig = '';
    function bookSigNow() {
        const tab = $('tab-craft'); if (!tab || !tab.classList.contains('active-tab')) return null;   // aba fechada: não reconstrói
        let s = bookTab + '|' + bookSel + '|' + bookQty + '|' + (bookMsg ? bookMsg.t : '');
        if (bookTab === 'recipes') { s += '|' + (INV_SLOTS - player.inventory.length); Object.values(itemDB).forEach((i) => { if (i.recipe) parseRecipe(i.recipe).forEach((r) => { s += ',' + getInvCount(r.name); }); }); s += '|' + Object.values(itemDB).filter((i) => i.recipe).length; }
        else if (bookTab === 'bestiary' && window.World2) { const W = window.World2; s += '|' + W.beastList().reduce((a, k) => a + W.kills(k), 0); }
        else if (bookTab === 'index') s += '|' + Object.keys(itemDB).length;
        return s;
    }
    function paintQty() {   // atualiza só os números (sem reconstruir o painel, para não perder o foco do campo)
        const it = itemDB[bookSel], inf = it && typeof craftInfo === 'function' ? craftInfo(bookSel) : null; if (!inf) return;
        document.querySelectorAll('#craft-list .have[data-per]').forEach((el) => { const need = +el.dataset.per * bookQty, have = +el.dataset.have; el.textContent = have + '/' + need; el.className = 'have ' + (have >= need ? 'ok' : 'no'); });
        const go = document.querySelector('#craft-list .btn-craft'); if (go) { const ok = inf.max >= 1; go.disabled = !ok; go.textContent = ok ? 'Criar' + (bookQty > 1 ? ' ×' + bookQty : '') : (inf.maxMat >= bookQty ? 'Mochila cheia' : 'Faltam materiais'); }
        const out = document.querySelector('#craft-list .rc-out b'); if (out) out.textContent = (inf.per * bookQty) + '× ' + it.name;
    }
    function bookDo() {
        if (!bookSel || typeof craftItem !== 'function') return;
        const r = craftItem(bookSel, bookQty); bookMsg = { t: r.msg, ok: r.ok }; const i2 = craftInfo(bookSel); bookQty = Math.max(1, Math.min(bookQty, i2 && i2.max ? i2.max : 1)); renderCraftBook();
    }
    function renderCraftBook() {
        const box = $('craft-list'); if (!box || typeof player === 'undefined' || !player.inventory) return;
        const sig = bookSigNow(); if (sig === null || (sig === bookSig && box.firstChild)) return; bookSig = sig;
        const list = Object.values(itemDB).filter((i) => i.recipe);
        if (bookSel && (!itemDB[bookSel] || !itemDB[bookSel].recipe)) bookSel = null;
        const keepScroll = (box.querySelector('.rc-list') || {}).scrollTop || 0;
        let h = `<div class="book"><div class="book-tabs"><div class="book-tab ${bookTab === 'recipes' ? 'on' : ''}" data-bt="recipes">Receitas</div><div class="book-tab ${bookTab === 'index' ? 'on' : ''}" data-bt="index">Onde encontrar</div><div class="book-tab ${bookTab === 'bestiary' ? 'on' : ''}" data-bt="bestiary">Bestiário</div></div>`;
        if (bookTab === 'recipes') {
            const it = bookSel ? itemDB[bookSel] : null, inf = it ? craftInfo(bookSel) : null;
            if (it && inf) {
                if (bookQty > Math.max(1, inf.max)) bookQty = Math.max(1, inf.max); if (bookQty < 1) bookQty = 1;
                const ok = inf.fits(bookQty);
                h += `<div class="book-page rc-detail"><h3>${Icons.html(it.name, 26)} ${esc(it.name)}${inf.per > 1 ? ` <small>(faz ${inf.per})</small>` : ''}</h3><p>${esc(Balance.fixDesc(it.desc || ''))}</p>`;
                h += `<div class="rc-need">` + inf.reqs.map((r) => `<div class="ing"><span class="em">${Icons.html(r.n, 22)}</span><div style="flex:1" class="nm">${esc(r.n)}</div><span class="have ${r.have >= r.q * bookQty ? 'ok' : 'no'}" data-per="${r.q}" data-have="${r.have}">${r.have}/${r.q * bookQty}</span></div>`).join('') + `</div>`;
                h += `<div class="rc-out">Resultado: <b>${inf.per * bookQty}× ${esc(it.name)}</b></div>`;
                h += `<div class="rc-qty"><button type="button" class="rc-q" data-q="-1" aria-label="Menos">−</button><input id="rc-q" type="text" inputmode="numeric" maxlength="2" autocomplete="off" value="${bookQty}" aria-label="Quantidade"><button type="button" class="rc-q" data-q="1" aria-label="Mais">+</button><button type="button" class="rc-q rc-max" data-q="max">Máx</button><span class="rc-mx">máx. ${inf.max}</span></div>`;
                h += `<button type="button" class="btn-craft" data-craft="${esc(it.name)}" ${ok ? '' : 'disabled'}>${ok ? 'Criar' + (bookQty > 1 ? ' ×' + bookQty : '') : (inf.locked ? 'Nível insuficiente' : (inf.maxMat >= bookQty ? 'Mochila cheia' : 'Faltam materiais'))}</button>`;
                h += `<div class="rc-msg ${bookMsg ? (bookMsg.ok ? 'ok' : 'no') : (inf.locked ? 'no' : '')}" role="status">${bookMsg ? esc(bookMsg.t) : (inf.locked ? esc(inf.locked) : '')}</div>`;
                h += `<details class="rc-src"><summary>De onde vêm os ingredientes</summary>${inf.reqs.map((r) => ingredientTree(r.n, r.q, 0, [it.name])).join('')}</details></div>`;
            } else h += `<div class="book-page rc-detail"><h3>Receitas</h3><p>Toque numa receita para ver os ingredientes. Nada é criado ao tocar: use o botão <b>Criar</b>.</p></div>`;
            h += `<div class="rc-list">` + list.map((i) => { const c = craftInfo(i.name), okr = c && c.max >= 1; return `<div class="rc-item ${i.name === bookSel ? 'sel' : ''} ${okr ? '' : 'lack'}" data-sel="${esc(i.name)}" tabindex="0" role="button" aria-pressed="${i.name === bookSel}"><span class="em">${Icons.html(i.name, 30)}</span><div style="flex:1"><div class="nm">${esc(i.name)}</div><div class="sub">${parseRecipe(i.recipe).map((r) => r.qty + '× ' + (itemDB[r.name] ? Icons.html(r.name, 20) : esc(r.name))).join(' + ')}</div></div><span class="${okr ? 'rc-ok' : 'rc-no'}">${okr ? 'pronto' : (c && c.locked ? 'nível' : 'falta')}</span></div>`; }).join('') + `</div>`;
        } else if (bookTab === 'bestiary') {
            h += bestiaryHtml();
        } else {
            const all = Object.values(itemDB).filter((i) => i.name !== 'Coins');
            h += `<div class="book-page"><h3>Onde encontrar cada item</h3><p>Toque em uma linha para ver como conseguir. Itens fabricáveis aparecem no Livro de Receitas.</p>` +
                all.map((i) => `<details style="margin:4px 0"><summary style="cursor:pointer;font-family:var(--sans);font-size:.82rem"><b>${Icons.html(i.name, 20)} ${esc(i.name)}</b> <span style="opacity:.7">— ${esc(i.desc || '')}</span></summary>${sourcesHtml(i.name)}</details>`).join('') + `</div>`;
        }
        box.innerHTML = h + '</div>';
        const rl = box.querySelector('.rc-list'); if (rl) rl.scrollTop = keepScroll;
        box.onclick = (ev) => {
            const c = ev.target.closest('[data-craft]'); if (c) { if (!c.disabled) bookDo(); return; }
            const q = ev.target.closest('[data-q]');
            if (q) { const inf = craftInfo(bookSel); if (!inf) return; const mx = Math.max(1, inf.max); bookQty = q.dataset.q === 'max' ? mx : Math.max(1, Math.min(mx, bookQty + (+q.dataset.q))); bookMsg = null; bookSig = ''; renderCraftBook(); return; }
            const s = ev.target.closest('[data-sel]');
            if (s) { if (bookSel !== s.dataset.sel) { bookSel = s.dataset.sel; bookQty = 1; bookMsg = null; } bookSig = ''; renderCraftBook(); const r = box.querySelector('.rc-item.sel'); try { if (r) r.focus({ preventScroll: true }); const d = box.querySelector('.rc-detail'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'nearest' }); } catch (e) { } return; }
            const b = ev.target.closest('[data-bt]'); if (b) { bookTab = b.dataset.bt; bookSig = ''; renderCraftBook(); }
        };
        const qi = $('rc-q');
        if (qi) { qi.oninput = () => { const v = qi.value.replace(/\D/g, ''); const inf = craftInfo(bookSel); const mx = Math.max(1, inf ? inf.max : 1); bookQty = Math.max(1, Math.min(mx, parseInt(v) || 1)); bookMsg = null; paintQty(); }; qi.onblur = () => { qi.value = String(bookQty); }; }
    }
    // Enter: fabrica só quando o foco está no campo de quantidade ou na receita selecionada (não rouba o Enter do chat); sem mexer no resto do teclado
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.repeat) return; const t = e.target; if (!t || !t.closest || !t.closest('#craft-list')) return;
        if (t.id === 'rc-q' || (t.classList.contains('rc-item') && t.dataset.sel === bookSel)) { e.preventDefault(); e.stopPropagation(); const inf = bookSel ? craftInfo(bookSel) : null; if (inf && inf.max >= 1) bookDo(); else if (bookSel) { const r = craftItem(bookSel, 1); bookMsg = { t: r.msg, ok: r.ok }; bookSig = ''; renderCraftBook(); } }
        else if (t.classList.contains('rc-item')) { e.preventDefault(); e.stopPropagation(); t.click(); }
        else e.stopPropagation();
    }, true);
    window.renderCraftBook = renderCraftBook;

    /* ================= GUIA DO AVENTUREIRO ================= */
    const GUIDE = [
        ['compass', 'Como se mover', `<ul><li><b>WASD</b> ou setas para andar; no celular, toque no chão.</li><li>Clique/toque num ponto para o herói ir sozinho até lá (ele contorna obstáculos).</li><li>Nas bordas do mapa há saídas para o mapa vizinho. A vila fica no centro; floresta a oeste, mina a leste, rio ao sul, covil ao norte.</li></ul>`],
        ['star', 'Habilidades (K)', `<ul><li><b>K</b> abre a árvore de Combate, Arquearia e Magia: 1 ponto a cada 2 níveis da perícia. Ativas vão para a barra (<b>Q E F G</b>).</li><li>Conjunto completo equipado libera a <b>Habilidade do Set</b> (tecla <b>Z</b>), com recarga longa.</li></ul>`],
        ['hand', 'Interagir', `<ul><li><b>Espaço</b> age no objeto mais próximo: cortar árvore, minerar, pescar, pegar item, falar com NPC, usar fornalha ou fogueira.</li><li><b>Botão direito</b> (ou segurar no celular) abre o menu com todas as ações do que está sob o cursor.</li><li>Passe o mouse sobre árvores, rochas, NPCs e monstros para ver a dica de ação embaixo da tela.</li><li><b>Mochila:</b> arraste um item para trocar de lugar, para um slot da barra rápida (<b>1–5</b>) ou para fora do painel para jogá-lo no chão (itens em pilha perguntam quanto). Botão direito num slot da barra o limpa.</li><li><b>Usar itens:</b> um clique só <b>seleciona</b> o item e mostra os botões Usar/Equipar, Jogar fora e Cancelar; clique duplo (ou toque duplo) usa direto; Esc cancela. Dá para desligar em Menu &gt; Confirmar uso de itens.</li></ul>`],
        ['sword', 'Combate', `<ul><li><b>Ctrl</b> ou o botão Atacar bate no inimigo mais próximo e o deixa marcado (anel vermelho): você continua só nele, mesmo que outro chegue mais perto. Para trocar, clique em outro inimigo.</li><li>O nome sobre cada criatura mostra o tipo: <b style="color:#ff6a5a">vermelho</b> = agressivo (ataca ao ver você), <b style="color:#ffd24a">amarelo</b> = neutro (só revida), <b style="color:#7be08a">verde</b> = pacífico (foge). Ao lado do nome fica o nível (Nv).</li><li>A barra de vida só aparece depois que o monstro apanha.</li><li>Se sua vida chegar a 0 você renasce na vila. Coma comida cozida para curar: na mochila, toque no item e use o botão <b>Comer</b> (ou clique duas vezes).</li><li>Armas: espada (corpo a corpo), arco + flechas (à distância) e cajado (magia: o Dardo Arcano gasta só mana, as outras gastam runas). Passe o mouse na arma para ver a faixa de dano (por exemplo, <b>Dano: 9-15</b>): ela cresce com o nível da perícia e com a qualidade da arma.</li><li>Sua perícia de combate (Combate, Arquearia ou Magia) sobe quando você <b>causa dano</b>. <b>Defesa</b> e <b>Vitalidade</b> sobem quando você <b>recebe dano</b> de monstros fortes; criaturas muito fracas rendem pouco. Esquivar, bloquear ou ser curado não dá XP.</li><li>A cada nível de <b>Vitalidade</b> você ganha +10 de vida máxima; a cada nível de <b>Magia</b>, +5 de mana. Monstros muito acima do seu nível são mortais: dá para ver o nível ao lado do nome.</li></ul>`],
        ['bag', 'Coleta e ferramentas', `<ul><li><b>Árvore</b> → Logs (precisa de Machado). <b>Rocha</b> → minério (precisa de Picareta). <b>Qualquer lago ou rio</b> → peixe cru (Rede de Pesca ou Vara de Pesca; poça pequena não serve).</li><li>Machado e Picareta são vendidos pelo Ferreiro; a Rede, a Vara e as Minhocas pelo Pescador.</li><li><b>Pesca:</b> a Rede é rápida e pega peixes comuns. A Vara é mais lenta, gasta 1 isca por tentativa e pega peixes maiores e raros; selecione uma isca na mochila e use <b>Escolher isca</b> (ou clique duas vezes); escolher a mesma de novo volta ao automático. Iscas especiais vêm de baús do tesouro, peixes raros e da rede.</li><li>Recursos esgotados voltam depois de alguns segundos.</li></ul>`],
        ['book', 'Fabricar e cozinhar', `<ul><li><b>Fornalha:</b> Copper Ore + Tin Ore → Bronze Bar; Iron Ore → Iron Bar.</li><li><b>Fogueira:</b> use a Tinderbox com Logs, depois aperte Espaço perto do fogo com carne ou peixe crus.</li><li>Abra a aba <b>Ofícios</b>: toque numa receita para ver ingredientes e quanto você já tem, escolha a quantidade e aperte <b>Criar</b> (tocar na lista nunca cria nada sozinho).</li></ul>`],
        ['star', 'Perícias', `<ul><li>Cada ação treina uma perícia (Lenhador, Mineração, Culinária…) e ao subir de nível você fica melhor.</li><li>A aba Perícias mostra o nível e o XP atual/próximo nível de cada uma.</li><li>Recursos e receitas melhores pedem níveis mais altos; os requisitos aparecem na dica do item.</li></ul>`],
        ['chat', 'Chat e amigos', `<ul><li><b>Enter</b> abre o chat; digite e aperte Enter para enviar — o campo continua aberto para você seguir escrevendo. <b>Esc</b> ou Enter com o campo vazio fecha.</li><li>Fechado, o chat fica pequeno e transparente no canto para não atrapalhar.</li><li>O que alguém fala aparece num balão sobre a cabeça por alguns segundos. A fala continua no chat, com data e hora.</li><li>Quem sai do jogo e entra de novo começa com o chat limpo.</li><li>Outros jogadores aparecem no mesmo mapa com o nome sobre a cabeça.</li></ul>`],
        ['chest', 'Vila, lojas e banco', `<ul><li>Fale com os NPCs (Espaço ou botão direito → Falar): lojas vendem ferramentas, comida e runas por moedas.</li><li>Moedas caem dos monstros. O <b>Banco</b> guarda itens além do limite da mochila (peso máximo 50 kg).</li></ul>`],
        ['flag', 'Missões de NPC', `<ul><li>NPC com <b style="color:#b07a1a">!</b> na cabeça tem missão nova; com <b style="color:#3f8a4a">?</b> você pode entregar uma missão pronta.</li><li>Fale com o NPC (botão direito → Falar) e escolha <b>Aceitar missão</b>. O progresso aparece no quadro do canto da tela.</li><li>Recompensas: moedas, experiência e itens. As missões do Guarda Real formam uma sequência até o dragão.</li></ul>`],
        ['star', 'Dia, noite e clima', `<ul><li>Um dia dura 20 minutos reais. À noite tudo escurece, as janelas e lampiões acendem, e monstros enxergam mais longe.</li><li>Chuva apaga fogueiras mais rápido. O selo no canto superior direito mostra hora e clima.</li><li>Ajuste música e efeitos na aba <b>Menu</b>.</li></ul>`],
        ['star', 'Aço e mithril', `<ul><li><b>Coal</b> (carvão) e <b>Mithril Ore</b> são minerados nas minas e no covil. Carvão pede Mineração 10; mithril pede Mineração 30 e uma <b>Steel Pickaxe</b>.</li><li>Na fornalha: <b>Iron Ore + 2 Coal → Steel Bar</b> (Ferraria 20); <b>Mithril Ore + 3 Coal → Mithril Bar</b> (Ferraria 40).</li><li>Em Ofícios você cria espadas, escudos, armaduras e picaretas de aço e mithril.</li></ul>`],
        ['bag', 'Fazenda e alquimia', `<ul><li>Compre sementes com o <b>Fazendeiro</b> e plante nos <b>canteiros</b> (botão direito). Cada planta cresce em tempo real, mesmo com você longe. Volte e colha!</li><li>No <b>caldeirão</b> (perto da igreja) misture ervas, frascos e drops de monstros para fazer poções de cura, mana, força e guarda.</li><li>Poções de força e guarda duram 3 minutos.</li></ul>`],
        ['spark', 'Encantamento', `<ul><li>Na <b>Mesa de Encantamento</b> (perto do Mago) melhore armas e armaduras <b>equipadas</b>: até +3 níveis. Cada nível dá +10% de dano (armas) ou +4 de defesa.</li><li>Usa drops de monstros (Slime Ball, Spider Silk, Ectoplasm, Dragon Scale…) e moedas.</li></ul>`],
        ['flag', 'Casa e Catacumbas', `<ul><li>Na Vila há uma <b>porta com a placa CASA</b>: sua casa é só sua. Dentro, use o botão <b>Decorar casa</b> para comprar camas, mesas, estantes, tapetes, e até <b>banco, fornalha, bigorna, caldeirão e mesa de encantamento</b>. A cama restaura vida e mana. Peças removidas devolvem 80% das moedas.</li><li><b>Receber visitas:</b> dentro de casa, abra <b>Decorar casa</b>, aba <b>Visitas</b>, e digite o nome do jogador. O convite vale até você remover o nome. O convidado entra clicando na porta com o seu nome.</li><li>Derrotar o Dragão ou o Lich libera seus <b>troféus</b> para a casa.</li><li>No Covil do Dragão há uma <b>entrada para as Catacumbas</b>: esqueletos armados, fantasmas, magos e o <b>Lich Rei Ossian</b>. Leve poções, aço e ajuda!</li><li>O <b>Bestiário</b> (aba Ofícios) registra tudo o que você já derrotou.</li></ul>`],
        ['chat', 'Grupo e troca', `<ul><li>O botão <b>Social</b> (canto superior direito) lista quem está por perto: convide para o <b>grupo</b> (até 5, com vida de todos na tela) ou peça uma <b>troca</b> (chegue a poucos passos).</li><li>Na troca, cada um escolhe o que oferece e só conclui quando os dois confirmam. Se algo falhar, os itens voltam. Itens encantados não são trocáveis.</li><li>Chat só do grupo: escreva <b>/g mensagem</b>.</li></ul>`],
        ['spark', 'Itens Mímicos', `<ul><li>Relíquias vivas (Guerreiro, Arqueiro e Mago) que <b>crescem junto de quem as veste</b>: evoluem até o nível 50 com XP própria, mudam de <b>estágio visual</b> (níveis 1, 10, 25 e 50) e de <b>aparência</b> (Violeta, Dourado, Carmesim, Gelo, Sombra, Esmeralda; Aurora e Eclipse são especiais). Equipe todas as peças do set para ganhar o bônus completo.</li><li>Tecla <b>N</b> (ou o botão Mímicos): escolha quanto do seu XP é desviado para as peças equipadas (0% a 100%, padrão 0%) e a aparência de cada peça (ou do set inteiro). São itens pessoais: não se trocam, vendem, desmancham nem jogam fora; o Banco guarda.</li></ul>`],
        ['save', 'Progresso', `<ul><li>Seu progresso é salvo automaticamente. Use “Salvar agora” no Menu para salvar na hora.</li><li>Atalhos: <b>H</b> abre este guia, <b>I</b> mochila, <b>C</b> ofícios, <b>N</b> Mímicos, <b>Enter</b> chat.</li></ul>`],
    ];
    function renderGuide() {
        const b = $('guide-body'); if (!b) return;
        b.innerHTML = `<div class="book-page"><h3>Guia do Aventureiro</h3><p>Tudo o que você precisa para começar no reino. Cumpra o diário de missões no canto da tela para aprender na prática.</p>` +
            GUIDE.map((g) => `<h4>${IC(g[0])} ${TT(g[1])}</h4>${TT(g[2])}`).join('') + `<button class="btn-craft" onclick="resetQuestTracker()">Reiniciar diário de missões</button></div>`;
    }

    /* ================= DIÁRIO DE MISSÕES (tutorial) ================= */
    const sk = (k) => { try { const s = player.stats.skills[k]; return s ? s.xp + (s.level - 1) * 1000 : 0; } catch (e) { return 0; } };
    const has = (n) => { try { return getInvCount(n) > 0 || Object.values(player.equipment || {}).some((e) => e && e.name === n); } catch (e) { return false; } };
    const STEPS = [
        { t: 'Ande pela vila', h: 'Use <b>WASD</b> ou as setas, ou clique no chão. Explore os arredores.', done: () => window._qMoved },
        { t: 'Consiga um Machado', h: 'Fale com o <b>Ferreiro</b> (botão direito → Falar) e compre um <b>Bronze Axe</b>. Moedas caem dos monstros e ficam pelo chão.', done: () => has('Bronze Axe') },
        { t: 'Corte uma árvore', h: 'Botão direito numa árvore → <b>Cortar</b>, ou chegue perto e aperte <b>Espaço</b>. Você ganha Logs.', done: () => sk('woodcutting') > 0 },
        { t: 'Consiga uma Picareta e minere', h: 'Compre uma <b>Bronze Pickaxe</b> e minere rochas de cobre e estanho na mina, a leste.', done: () => sk('mining') > 0 },
        { t: 'Funda uma barra', h: 'Leve Copper Ore + Tin Ore a uma <b>Fornalha</b> e aperte Espaço para fazer um Bronze Bar.', done: () => sk('smithing') > 0 },
        { t: 'Fabrique algo', h: 'Abra a aba <b>Ofícios</b> (livro), toque numa receita de arma ou armadura e aperte <b>Criar</b>.', done: () => sk('crafting') > 0 },
        { t: 'Enfrente um monstro', h: 'Na mochila, selecione uma arma e use <b>Equipar</b>; depois aperte <b>Ctrl</b> perto de um monstro. Cuidado com os de nome vermelho!', done: () => sk('combat') > 0 || sk('ranged') > 0 || sk('magic') > 0 },
        { t: 'Cozinhe uma refeição', h: 'Na mochila, selecione a <b>Tinderbox</b> e use <b>Acender fogueira</b> (precisa de Logs) para acender uma fogueira e cozinhe carne ou peixe cru.', done: () => sk('cooking') > 0 },
    ];
    let qStep = 0, qMin = false, qAllDone = false;
    function qKey() { return 'ms_quest_' + (window.currentUser || 'anon'); }
    function renderQuest() {
        const el = $('quest-tracker'); if (!el) return;
        while (qStep < STEPS.length && STEPS[qStep].done()) qStep++;
        qAllDone = qStep >= STEPS.length;
        el.classList.toggle('done', qAllDone); el.classList.toggle('min', qMin);
        const pct = Math.round((qStep / STEPS.length) * 100), vp = window.VipPromo ? VipPromo.hint() : '';
        const nq = (qAllDone && window.Quests) ? window.Quests.summary() : [];
        if (qAllDone && !nq.length) { el.style.display = 'none'; return; }   // tutorial concluído e sem missões de NPC: o painel some de vez
        el.style.display = '';
        el.innerHTML = qAllDone && nq.length
            ? `<h4>${IC('flag')} Missões de NPC (${nq.length}) <span class="q-x">${qMin ? 'expandir' : 'minimizar'}</span></h4><div class="q-title">${esc(nq[0].title)}</div><div class="q-hint">${nq[0].ready ? 'Pronta! Volte ao ' + esc(nq[0].giverName) + ' para entregar.' : esc(nq[0].text) + ' <b>(' + nq[0].cur + '/' + nq[0].need + ')</b>'}${(window.QuestNav && QuestNav.hint()) ? '<div class="q-hint" style="color:#ffd54a">' + esc(QuestNav.hint()) + '</div>' : ''}</div><div class="q-bar"><i style="width:${Math.round(nq[0].cur / nq[0].need * 100)}%"></i></div>`
            : qAllDone
            ? `<h4>${IC('flag')} Diário do Aventureiro <span class="q-x">ocultar</span></h4><div class="q-title">Você aprendeu o básico!</div><div class="q-hint">Fale com os NPCs da vila: quem tem um <b style="color:#b07a1a">!</b> sobre a cabeça oferece uma missão. Consulte o Guia (tecla H) quando precisar.</div><div class="q-bar"><i style="width:100%"></i></div>`
            : `<h4>${IC('flag')} Missão ${qStep + 1}/${STEPS.length} <span class="q-x">${qMin ? 'expandir' : 'minimizar'}</span></h4><div class="q-title">${esc(STEPS[qStep].t)}</div><div class="q-hint">${TT(STEPS[qStep].h)}${vp ? '<br><b>' + esc(vp) + '</b>' : ''}</div><div class="q-bar"><i style="width:${pct}%"></i></div>`;
    }
    window.refreshQuestTracker = function () { renderQuest(); };
    window.resetQuestTracker = function () { qStep = 0; qMin = false; $('quest-tracker').style.display = ''; renderQuest(); };
    document.addEventListener('DOMContentLoaded', () => {
        const el = $('quest-tracker');
        if (el) el.addEventListener('click', (e) => { if (e.target.classList.contains('q-x')) { if (qAllDone && !(window.Quests && window.Quests.summary().length)) el.style.display = 'none'; else { qMin = !qMin; renderQuest(); } } else openTab('guide'); });
    });
    ['keydown', 'mousedown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { if (ev !== 'keydown') return; }, { passive: true }));
    setInterval(() => {
        try {
            if ($('login-overlay').style.display !== 'none' || typeof player === 'undefined') return;
            if (!window._qStart) window._qStart = { x: player.x, y: player.y };
            if (!window._qMoved && Math.hypot(player.x - window._qStart.x, player.y - window._qStart.y) > 60) window._qMoved = true;
            renderQuest();
            const kh = $('key-hints'); if (kh && !kh.dataset.t) { kh.dataset.t = Date.now(); } if (kh && Date.now() - kh.dataset.t > 45000) kh.classList.add('hide');
            if (!$('tab-guide').dataset.r) { renderGuide(); $('tab-guide').dataset.r = 1; }
        } catch (e) {}
    }, 700);

    /* ================= DICA DE AÇÃO SOB O CURSOR ================= */
    function hintFor(o) {
        if (!o || o.active === false) return null;
        if (o.type === 'tree') return ['Árvore', 'Botão direito: cortar (precisa de machado)'];
        if (typeof o.type === 'string' && o.type.startsWith('rock_')) return [NODE_LABEL[o.type] || 'Rocha', 'Botão direito: minerar (precisa de picareta)'];
        if (o.type === 'fishing_spot') return ['Cardume', 'Clique para pescar (Rede ou Vara de Pesca)'];
        if (o.type === 'house_door') return [o.owner ? 'Casa de ' + o.owner : 'Casa sem dono', (window.HouseRent && o.owner && String(o.owner).toLowerCase() === String(currentUser).toLowerCase() && HouseRent.status()) || 'Clique ou Espaço: entrar'];
        if (window.Seat && Seat.is(o)) return [o.name || 'Banco', 'Clique para sentar'];
        if (o.type === 'furniture') return [o.name || 'Móvel', o.fk === 'bed' ? 'Botão direito: descansar' : o.fk === 'chest' ? 'Clique ou Espaço: abrir (só o dono)' : (window.World2 && World2.TRAIN && World2.TRAIN[o.fk] ? 'Botão direito: treinar' : 'Peça da casa')];
        if (o.type === 'farm_plot') return ['Canteiro', 'Botão direito: plantar ou colher'];
        if (o.type === 'cauldron') return ['Caldeirão de Alquimia', 'Botão direito: preparar poções'];
        if (o.type === 'enchant_table') return ['Mesa de Encantamento', 'Botão direito: encantar equipamento'];
        if (o.type === 'furnace') return ['Fornalha', 'Botão direito: fundir (aço: Iron Ore + 2 Coal)'];
        if (o.type === 'anvil') return ['Bigorna', 'Estação de ferreiro'];
        if (o.type === 'bank') return ['Banco', 'Botão direito: abrir banco'];
        if (o.type === 'fire') return ['Fogueira', 'Espaço: cozinhar carne ou peixe crus'];
        if (o.type === 'portal') return [o.name || 'Portal', 'Clique para entrar, ou chegue perto e aperte Espaço'];
        if (o.type === 'ground_item') return [(typeof o.item === 'string' ? o.item : (o.item && o.item.name)) || 'Item', (window.Rarity ? Rarity.name(o.item) + ' · ' : '') + 'Espaço: pegar'];
        if (o.type === 'enemy') { const d = npcDB[o.dbKey] || {}; const bc = behChip(d); return [`${o.name || d.name} (${bc[1]})`, 'Ctrl: atacar']; }
        if (o.type === 'npc') return [o.name, 'Botão direito: falar'];
        return null;
    }
    document.addEventListener('mousemove', (e) => {
        const h = $('hover-hint'); if (!h) return;
        try {
            if ($('login-overlay').style.display !== 'none' || e.target !== $('gameCanvas') || isDevBuildMode) { $('gameCanvas').style.cursor = 'default'; h.classList.remove('show'); return; }
            const m = gameMaps[currentMap]; if (!m) return; const x = lastWorldX, y = lastWorldY; let best = null;
            for (const o of m.entities || []) {
                if (!o || o.active === false || o.type === 'paint') continue;
                const w = o.w || 30, hh = o.h || 30; if (x >= o.x && x <= o.x + w && y >= o.y && y <= o.y + hh) { const hf = hintFor(o); if (hf) { best = hf; if (o.type === 'enemy' || o.type === 'npc') break; } }
            }
            if (!best && window.Fishing) best = Fishing.waterHint(x, y);
            if (best) { h.innerHTML = `${esc(best[0])}<small>${esc(best[1])}</small>`; h.classList.add('show'); $('gameCanvas').style.cursor = 'pointer'; } else { h.classList.remove('show'); $('gameCanvas').style.cursor = 'default'; }
        } catch (er) {}
    });

    /* atalhos: H guia, I mochila, C ofícios */
    document.addEventListener('keydown', (e) => {
        if ($('login-overlay').style.display !== 'none') return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'h') { openTab('guide'); } else if (k === 'i') { openTab('inv'); } else if (k === 'c') { openTab('craft'); }
    });
})();
