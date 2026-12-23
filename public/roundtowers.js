/* ============================================================
   MiniScape 2D - MOINHO E TORRE DO MAGO NA CÂMERA INCLINADA
   As duas construções são redondas: não têm "lado" para mostrar, então não entram na tabela HOUSE de tiltwalls.js. Aqui elas são desenhadas
   como torres de verdade: base e beirais curvos, pedras que acompanham a curva, telhado em cone, e portas e janelas que dão a volta
   na parede conforme o jogador anda para o lado (turn). A câmera plana continua com o desenho de artworld.js.
   • Cada torre vira poucas imagens prontas (uma por posição de giro, STEPS); por quadro só as pás e as luzes mágicas se mexem.
   • Medidas nas unidades de catalog.js: moinho 110 x 158, torre 86 x 190. O chão da frente e a porta ficam no mesmo lugar do desenho plano.
   API: draw(ctx, o, t) -> true se desenhou · turn(o) · doorShift(o)
   ============================================================ */
(function (root) {
    'use strict';
    const Art = root.Art, Tilt = root.Tilt; if (!Art || !Art.kit || !Tilt) return;
    const K = Art.kit, S = Tilt.S, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, E = 0.36, OUT = '#1a120e', STEPS = 8, MAX = 0.6, PAD = 26, BLADES = 24;
    const hash = (n) => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
    const lg = (g, x0, x1, l) => { const q = g.createLinearGradient(x0, 0, x1, 0); l.forEach((c, i) => q.addColorStop(i / (l.length - 1), c)); return q; };
    const lerp = (a, b, k) => a + (b - a) * k;

    /* ---------- peças redondas (c = meio, y = linha do meio do círculo, r = raio) ---------- */
    /* parede entre dois círculos; devolve o raio em cada altura, para o que vai preso nela */
    function drum(g, c, y0, r0, y1, r1, cols, row, brick, rot) {
        const R = (y) => lerp(r0, r1, (y - y0) / (y1 - y0)), path = () => { g.beginPath(); g.moveTo(c - r0, y0); g.lineTo(c - r1, y1); g.ellipse(c, y1, r1, r1 * E, 0, PI, 0, true); g.lineTo(c + r0, y0); g.ellipse(c, y0, r0, r0 * E, 0, 0, PI, false); g.closePath(); };
        path(); g.fillStyle = lg(g, c - r1, c + r1, cols); g.fill(); g.save(); path(); g.clip();
        if (row) for (let y = y1, i = 0; y > y0 - row; y -= row, i++) {
            const r = R(y), n = Math.round(TAU * r1 / brick);
            for (let j = 0; j < n; j++) {   // pedra a pedra em volta da curva
                const a = (j + (i % 2) / 2) / n * TAU + rot, b = a + TAU / n; if (cos(a) < -0.05 && cos(b) < -0.05) continue; const h = hash(i * 31 + j), x = (q) => c + sin(q) * r, v = (q) => y + cos(q) * r * E;
                if (h > 0.55) { g.fillStyle = h > 0.8 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.09)'; g.beginPath(); g.moveTo(x(a), v(a)); g.lineTo(x(b), v(b)); g.lineTo(x(b), v(b) - row); g.lineTo(x(a), v(a) - row); g.closePath(); g.fill(); }
                g.strokeStyle = 'rgba(20,14,24,0.3)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x(a), v(a)); g.lineTo(x(a), v(a) - row); g.stroke();
            }
            g.strokeStyle = 'rgba(20,14,24,0.32)'; g.lineWidth = 1.1; g.beginPath(); g.ellipse(c, y, r, r * E, 0, 0, PI); g.stroke();
        }
        g.restore(); path(); g.strokeStyle = OUT; g.lineWidth = 1.7; g.stroke(); return R;
    }
    /* anel de madeira ou pedra em volta da parede */
    function ring(g, c, y, r, h, cols) {
        g.beginPath(); g.moveTo(c - r, y); g.lineTo(c - r, y + h); g.ellipse(c, y + h, r, r * E, 0, PI, 0, true); g.lineTo(c + r, y); g.ellipse(c, y, r, r * E, 0, 0, PI); g.closePath(); g.fillStyle = lg(g, c - r, c + r, cols); g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.4; g.stroke();
    }
    /* desenha algo preso na parede, no ângulo a (0 = de frente): estreita e desce com a curva */
    function stick(g, c, y, r, a, fn) { const k = cos(a); if (k < 0.18) return; g.save(); g.transform(k, -sin(a) * E, 0, 1, c + sin(a) * r, y + k * r * E); fn(g); g.restore(); }
    /* telhado em cone com fileiras de telha; tip = [x, y] da ponta, bend entorta o chapéu */
    function hat(g, c, y, r, tip, bend, cols, row) {
        const path = () => { g.beginPath(); g.moveTo(c - r, y); g.quadraticCurveTo(c - r * 0.42 + bend * 0.2, lerp(y, tip[1], 0.42), tip[0], tip[1]); g.quadraticCurveTo(c + r * 0.42 + bend, lerp(y, tip[1], 0.42), c + r, y); g.ellipse(c, y, r, r * E, 0, 0, PI); g.closePath(); };
        path(); g.fillStyle = lg(g, c - r, c + r, cols); g.fill(); g.save(); path(); g.clip();
        for (let i = 1, n = Math.floor((y - tip[1]) / row); i < n; i++) { const k = i / n, q = r * Math.pow(1 - k, 1.25) + 2, cx = lerp(c, tip[0], k * k), yy = lerp(y, tip[1], k); g.strokeStyle = 'rgba(8,4,16,0.32)'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(cx, yy, q, q * E, 0, 0, PI); g.stroke(); }
        g.restore(); path(); g.strokeStyle = OUT; g.lineWidth = 1.8; g.stroke();
    }
    const shadow = (g, c, y, r) => { g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(c + 6, y + 1, r * 1.18, r * E * 1.25, 0, 0, TAU); g.fill(); };

    /* ---------- moinho ---------- */
    const STONE = ['#8f8a80', '#bdb7a8', '#a49e90', '#6c675e'], LIME = ['#cfc3a6', '#fbf3df', '#ece0c4', '#a99c7e'], WOOD = ['#6a4424', '#a87440', '#7e5230', '#4a2e18'];
    const HUB = [55, 58];
    function mill(g, rot) {
        const c = 55, by = 144; shadow(g, c, by, 34);
        const R = drum(g, c, 74, 20, by, 33, LIME, 0, 0, rot);
        g.save(); g.fillStyle = 'rgba(150,120,80,0.28)'; for (let i = 0; i < 9; i++) stick(g, c, 90 + hash(i) * 38, R(90 + hash(i) * 38), hash(i + 20) * 4 - 2 + rot, (q) => { q.fillStyle = i % 3 ? 'rgba(140,110,70,0.25)' : '#b8765a'; q.fillRect(-4, 0, 8, 3); q.fillRect(-1, 4, 7, 3); }); g.restore();   // reboco gasto
        drum(g, c, 127, R(127) + 1.5, by, R(by) + 1.5, STONE, 8.5, 13, rot);   // pé de pedra
        [-1.15, 1.15].forEach((a) => stick(g, c, 104, R(104), a + rot, (q) => K.win(q, -6, -8, 12, 15, { arch: true, lit: true })));
        stick(g, c, 100, R(100), rot, (q) => K.win(q, -6, -7, 12, 15, { arch: true, lit: true, shut: '#a83a3a' }));
        stick(g, c, by, R(by) + 1.5, rot, (q) => { q.fillStyle = '#6e685c'; q.fillRect(-13, -36, 26, 36); q.fillStyle = 'rgba(255,255,255,0.18)'; q.fillRect(-13, -36, 26, 3); K.door(q, -9, -32, 18, 32, '#7a4a26'); });
        ring(g, c, 70, 23, 5, WOOD);   // beiral de madeira
        hat(g, c, 70, 25, [c, 30], 0, ['#7a3a1e', '#c86a3a', '#a04e28', '#562612'], 6.5);
        g.beginPath(); g.arc(c, 29, 2.6, 0, TAU); g.fillStyle = '#e8c04a'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
        stick(g, c, HUB[1], 15, rot, (q) => { q.fillStyle = OUT; q.fillRect(-7, -8, 14, 13); q.fillStyle = '#6a4424'; q.fillRect(-5.6, -6.6, 11.2, 10.2); q.fillStyle = '#8a5c34'; q.fillRect(-5.6, -6.6, 11.2, 2.4); });   // caixa do eixo
    }
    function sails(g, a) {   // pás: mastro, travessas e pano claro, em volta de (0, 0)
        for (let i = 0; i < 4; i++) {
            g.save(); g.rotate(a + i * PI / 2); g.beginPath(); g.moveTo(2, 14); g.lineTo(15, 14); g.lineTo(17, 58); g.lineTo(2, 58); g.closePath(); g.fillStyle = '#f4ead0'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.4; g.stroke();
            g.fillStyle = 'rgba(150,110,60,0.22)'; g.fillRect(9.5, 15, 7, 42); g.strokeStyle = '#94683c'; g.lineWidth = 1.2; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(2, 14 + k * 8.8); g.lineTo(16, 14 + k * 8.8); g.stroke(); } g.beginPath(); g.moveTo(9, 14); g.lineTo(9.6, 58); g.stroke();
            g.fillStyle = OUT; g.fillRect(-2.6, 0, 5.2, 61); g.fillStyle = '#7a4e2a'; g.fillRect(-1.4, 0, 2.8, 60); g.restore();
        }
        g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fillStyle = '#5a3a20'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1.4; g.stroke(); g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fillStyle = '#e8c04a'; g.fill();
    }

    /* ---------- torre do mago ---------- */
    const BLUE = ['#5a6ea4', '#a4b8e6', '#7d92c8', '#3e4f80'], NIGHT = ['#2a2a78', '#5a58cc', '#3c3aa0', '#1a1a4c'], GOLD = ['#a8842a', '#ffe27a', '#d8ac3a', '#7a5a1a'];
    const RUNE = { arch: true, lit: true, color: 'rgba(170,80,255,0.4)' };
    function wizard(g, rot) {
        const c = 43, by = 177; shadow(g, c, by, 29);
        const R = drum(g, c, 92, 18, by, 26, BLUE, 7.5, 11, rot); drum(g, c, 166, R(166) + 2.5, by, R(by) + 3, ['#58607c', '#98a2c0', '#76809e', '#3c4460'], 6, 13, rot + 0.2);   // pé mais largo
        [[-1.2, 122], [1.25, 136], [2.2, 118], [-2.2, 140]].forEach((w) => stick(g, c, w[1], R(w[1]), w[0] + rot, (q) => K.win(q, -4.5, -8, 9, 15, RUNE)));
        stick(g, c, 124, R(124), rot, (q) => K.win(q, -5, -9, 10, 17, RUNE));
        stick(g, c, by, R(by) + 3, rot, (q) => { q.fillStyle = '#4a5274'; q.fillRect(-13, -36, 26, 36); q.fillStyle = 'rgba(255,255,255,0.2)'; q.fillRect(-13, -36, 26, 3); K.door(q, -9, -32, 18, 32, '#6a3f86'); });
        /* quarto do mago: mais largo que o fuste, apoiado em mãos-francesas */
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + rot; if (cos(a) > 0) stick(g, c, 88, 20, a, (q) => { q.fillStyle = OUT; q.beginPath(); q.moveTo(-2.6, -2); q.lineTo(2.6, -2); q.lineTo(1.6, 9); q.lineTo(-1.6, 9); q.fill(); q.fillStyle = '#5a4a8a'; q.fillRect(-1.4, -1, 2.8, 8); }); }
        drum(g, c, 66, 25, 86, 25, BLUE, 6.6, 10, rot); ring(g, c, 85, 26, 3, GOLD);
        for (let i = 0; i < 8; i++) stick(g, c, 76, 25, i / 8 * TAU + rot, (q) => K.win(q, -4.5, -7, 9, 13, RUNE));
        hat(g, c, 64, 33, [62, 4], 10, NIGHT, 9); ring(g, c, 62, 33, 3, GOLD);
        [[-0.75, 52, 20], [0.1, 48, 17], [0.8, 54, 21], [-0.3, 36, 11], [0.55, 32, 9], [0, 22, 5]].forEach((s, i) => { const a = s[0] + rot * 0.6, x = lerp(c, 56, (64 - s[1]) / 60) + sin(a) * s[2], y = s[1] + cos(a) * s[2] * E, z = i < 3 ? 3.4 : 2.4; g.fillStyle = '#ffe36a'; g.beginPath(); for (let k = 0; k < 10; k++) { const q = k * PI / 5 - PI / 2, m = k % 2 ? z * 0.42 : z; g.lineTo(x + cos(q) * m, y + sin(q) * m); } g.closePath(); g.fill(); });
        g.beginPath(); g.arc(62, 4, 3, 0, TAU); g.fillStyle = '#ffe27a'; g.fill(); g.strokeStyle = OUT; g.lineWidth = 1; g.stroke();
    }

    /* ---------- imagens prontas ---------- */
    const KIND = { windmill: { fn: mill, by: 144, r: 34.5 }, wizard_tower: { fn: wizard, by: 177, r: 29 } }, tex = new Map(); let made = 0, madeAt = -1;
    const pixel = () => !!(root.PX && PX.on && PX.on() && PX.pixelize);
    /* no máximo uma imagem nova por quadro; enquanto a certa não fica pronta, usa a mais parecida (near) */
    function image(key, w, h, draw, near) {
        const id = key + (pixel() ? '|p' : '|l'); let c = tex.get(id); if (c) return c; const f = Math.floor(performance.now() / 16), old = near && tex.get(near + (pixel() ? '|p' : '|l')); if (f !== madeAt) { madeAt = f; made = 0; } if (old && made >= 1) return old; made++;
        if (pixel()) c = PX.pixelize(w, h, draw); else { c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); draw(g); }
        tex.set(id, c); return c;
    }
    let orbCv = null;   // luz mágica: brilho suave com miolo em pixel
    function glowOrb() {
        if (orbCv) return orbCv; const c = orbCv = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'), q = g.createRadialGradient(24, 24, 2, 24, 24, 24); q.addColorStop(0, 'rgba(200,130,255,0.85)'); q.addColorStop(0.45, 'rgba(170,90,255,0.35)'); q.addColorStop(1, 'rgba(150,70,255,0)');
        g.fillStyle = q; g.fillRect(0, 0, 48, 48); g.fillStyle = '#d9a8ff'; g.fillRect(18, 20, 12, 8); g.fillRect(20, 18, 8, 12); g.fillStyle = '#ffffff'; g.fillRect(20, 20, 8, 8); return c;
    }
    /* quanto a torre "gira" para quem olha: à esquerda da tela aparece o lado direito dela, então porta e janelas vão para a esquerda */
    function turn(o) { if (!Tilt.on() || !S.LW) return 0; const x = Tilt.proj(o.x + o.w / 2, o.y + o.h).x, k = Math.max(-1, Math.min(1, (x - S.cx) / (S.LW / 2))); return Math.round(k * STEPS) / STEPS * MAX; }
    const last = new WeakMap(); let lastSail = null;
    function draw(ctx, o, t) {
        const q = KIND[o.style]; if (!q || o.type !== 'house' || !Tilt.on()) return false;
        const d = CATALOG.BUILDINGS[o.style], kx = o.w / d.w, ky = o.h / d.h, rot = turn(o), W = Math.round((d.w + PAD * 2) * kx), H = Math.round((d.h + PAD * 2) * ky), size = o.style + '|' + W + 'x' + H, key = size + '|' + rot.toFixed(3);
        const paint = (g) => { g.scale(kx, ky); g.translate(PAD, PAD); q.fn(g, rot); }, body = image(key, W, H, paint, last.get(o)); if (tex.has(key + (pixel() ? '|p' : '|l'))) last.set(o, key);
        const sm = ctx.imageSmoothingEnabled; ctx.save(); ctx.translate(o.x, o.y); ctx.imageSmoothingEnabled = !pixel();
        const put = () => ctx.drawImage(body, -PAD * kx, -PAD * ky, W, H);
        if (o.style === 'windmill') {
            put(); const f = Math.floor((t * 0.7 / (PI / 2) % 1) * BLADES), w = Math.round(132 * kx), h = Math.round(132 * ky), kk = 'sails|' + w + 'x' + h + '|';
            const c = image(kk + f, w, h, (g) => { g.translate(w / 2, h / 2); g.scale(kx, ky); sails(g, f / BLADES * PI / 2); }, lastSail), k = cos(rot); lastSail = kk + f;
            ctx.transform(k, -sin(rot) * E, 0, 1, (HUB[0] + sin(rot) * 24) * kx, (HUB[1] + k * 24 * E - 4) * ky); ctx.drawImage(c, -w / 2, -h / 2, w, h);
        } else {   // luzes mágicas em volta da torre: passam por trás e pela frente
            const L = [0, 1, 2].map((i) => { const a = t * 0.9 + i * TAU / 3; return { x: (43 + sin(a) * 38) * kx, y: (112 + i * 9 + cos(a) * 38 * E + sin(t * 1.7 + i) * 3) * ky, z: cos(a) }; }), orb = glowOrb();
            const light = (l) => ctx.drawImage(orb, l.x - 24, l.y - 24, 48, 48); L.forEach((l) => { if (l.z < 0) light(l); }); put(); L.forEach((l) => { if (l.z >= 0) light(l); });
        }
        ctx.restore(); ctx.imageSmoothingEnabled = sm; return true;
    }
    /* quanto a porta anda para o lado (px do mundo), para a plaquinha com o nick acompanhar */
    function doorShift(o) { const q = KIND[o.style]; return q ? sin(turn(o)) * q.r * o.w / CATALOG.BUILDINGS[o.style].w : 0; }
    root.RoundTowers = { draw, turn, doorShift, KIND };
})(typeof window !== 'undefined' ? window : globalThis);
