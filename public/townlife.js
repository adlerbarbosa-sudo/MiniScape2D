/* ============================================================
   MiniScape 2D - VIDA NAS CIDADES (só na tela de cada jogador; nada disso é salvo nem passa pelo servidor)
   • Moradores com rota (o.walk = "x,y;x,y;…", pontos dos pés) passeiam pela cidade, param de vez em quando e esperam se o jogador chega perto.
   • Pombos em volta dos chafarizes: ciscam e voam quando alguém se aproxima.
   • Borboletas sobre canteiros de flores.
   ============================================================ */
(function () {
    'use strict';
    const A = window.Art; if (!A || !A.tickAll || !A.fxDraw) return;
    const SPEED = 38, NEAR = 78, TAU = Math.PI * 2; let last = 0, mapSeen = null, birds = [], flies = [];
    const R = new WeakMap();   // estado do passeio de cada morador
    window.TownHome = (o) => { const r = R.get(o); return r ? [r.px, r.py] : null; };   // de onde o morador saiu: é onde ele mora no mapa salvo (vivo.js)
    const feet = (o) => [o.x + (o.w || 30) / 2, o.y + (o.h || 44)];
    const low = () => !!(window.Quality && Quality.level === 0);
    function route(o) {
        let r = R.get(o); if (r && r.src === o.walk) return r;
        const pts = String(o.walk).split(';').map((p) => p.split(',').map(Number)).filter((p) => p.length === 2 && isFinite(p[0]) && isFinite(p[1]));
        const f = feet(o); let i = 0, bd = 1e9; pts.forEach((p, k) => { const d = Math.hypot(p[0] - f[0], p[1] - f[1]); if (d < bd) { bd = d; i = k; } });
        r = { src: o.walk, pts, i: pts.length ? (i + 1) % pts.length : 0, wait: 1 + Math.random() * 3, px: o.x, py: o.y }; R.set(o, r); return r;
    }
    function step(o, dt) {
        const r = route(o); if (r.pts.length < 2) return;
        const f = feet(o); if (Math.hypot(player.x - f[0], player.y - (f[1] - 12)) < NEAR) { r.wait = Math.max(r.wait, 0.8); return; }   // gente perto: para e dá atenção
        if (player.pendingAutoAction === o) return;
        if (r.wait > 0) { r.wait -= dt; return; }
        const p = r.pts[r.i], dx = p[0] - f[0], dy = p[1] - f[1], d = Math.hypot(dx, dy), s = SPEED * dt;
        if (d <= s) { o.x = p[0] - (o.w || 30) / 2; o.y = p[1] - (o.h || 44); r.i = (r.i + 1) % r.pts.length; r.wait = Math.random() < 0.6 ? 1 + Math.random() * 4 : 0; return; }
        o.x += dx / d * s; o.y += dy / d * s; if (Math.random() < dt * 0.05) r.wait = 1.5 + Math.random() * 2.5;
    }
    function enter(m) {
        birds = []; flies = []; if (!m || !(m.c9 > 0) || low()) return;
        const es = m.entities || [];
        es.filter((o) => o && o.type === 'decor' && o.kind === 'fountain').forEach((o) => { for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, x = o.x + o.w / 2 + Math.cos(a) * (o.w * 0.62 + Math.random() * 40), y = o.y + o.h * 0.7 + Math.sin(a) * (o.h * 0.42 + 20 + Math.random() * 20); birds.push({ hx: x, hy: y, x, y, z: 0, st: 0, t: Math.random() * 5, face: Math.random() < 0.5 ? 1 : -1, c: Math.random() < 0.25 ? '#f2f2f4' : '#8d97a8' }); } });
        es.filter((o) => o && o.type === 'decor' && (o.kind === 'flowerbed' || o.kind === 'planter' || o.kind === 'flowerarch')).slice(0, 40).forEach((o, i) => { if (i % 3 === 0) flies.push({ x: o.x + o.w / 2, y: o.y, p: Math.random() * TAU, c: ['#ffd54a', '#ff8ab0', '#8ad0ff', '#ffffff'][i % 4] }); });
    }
    function tick() {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
        if (typeof gameMaps === 'undefined' || typeof player === 'undefined' || !player) return; const m = gameMaps[currentMap]; if (!m) return;
        if (m !== mapSeen) { mapSeen = m; enter(m); }
        if (!(m.c9 > 0) && !m.indoor) return;
        const dev = typeof isDevBuildMode !== 'undefined' && isDevBuildMode; if (dev) for (const o of m.entities) { const r = o && o.walk && R.get(o); if (r) { if (!o.vvp) { o.x = r.px; o.y = r.py; } R.delete(o); } }   // editor aberto: cada um no seu lugar, e o Dev pode mudar esse lugar
        if (!dev && !(window.Vivo && Vivo.on())) for (const o of m.entities) if (o && o.walk && !o.vvp && o.type === 'npc' && o.active !== false) step(o, dt);   // vvp: quem manda é o mundo vivo (vivo.js)
        for (const b of birds) {
            b.t -= dt; const d = Math.hypot(player.x - b.x, player.y - b.y);
            if (b.st === 0) { if (d < 66) { const a = Math.atan2(b.y - player.y, b.x - player.x) + (Math.random() - 0.5); b.st = 1; b.t = 1.6; b.vx = Math.cos(a) * 130; b.vy = Math.sin(a) * 70; b.face = b.vx < 0 ? -1 : 1; } else if (b.t <= 0) { b.t = 1 + Math.random() * 3; b.nx = b.hx + (Math.random() - 0.5) * 36; b.ny = b.hy + (Math.random() - 0.5) * 16; } if (b.nx !== undefined) { const dx = b.nx - b.x, dy = b.ny - b.y, k = Math.hypot(dx, dy); if (k > 1.5) { b.x += dx / k * 16 * dt; b.y += dy / k * 16 * dt; b.face = dx < 0 ? -1 : 1; } else b.nx = undefined; } }
            else if (b.st === 1) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += 90 * dt; if (b.t <= 0) { b.st = 2; b.t = 5 + Math.random() * 6; } }
            else if (b.st === 2) { if (b.t <= 0 && Math.hypot(player.x - b.hx, player.y - b.hy) > 130) { b.st = 3; b.x = b.hx - b.face * 150; b.y = b.hy - 20; b.z = 130; } }
            else { const k = Math.min(1, dt * 1.6); b.x += (b.hx - b.x) * k; b.y += (b.hy - b.y) * k; b.z += (0 - b.z) * k; if (b.z < 3) { b.z = 0; b.st = 0; b.t = 1; b.nx = undefined; } }
        }
    }
    const px = window.Atlas ? Atlas.rect : (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    /* pombo pronto, por cor, lado e pose (0 e 1 = asas voando, 2 = em pé, 3 = ciscando): uma figura no lugar de nove retângulos */
    const poses = new Map();
    function birdCv(col, f, pose) {
        const key = col + f + pose; let cv = poses.get(key); if (cv) return cv; cv = document.createElement('canvas'); cv.width = 24; cv.height = 18; const g = cv.getContext('2d'), x = 12, y = 14, q = (n) => (f > 0 ? n : -n - 2), px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        if (pose < 2) { px('#2a2f3a', x - 6, y - 7, 12, 6); px(col, x - 4, y - 6, 8, 4); px(col, x + q(4), y - 8, 2, 2); if (pose) { px(col, x - 4, y - 12, 4, 6); px('#5a6374', x + 1, y - 11, 3, 5); } else px('#5a6374', x - 7, y - 4, 14, 2); }
        else { const peck = pose === 3, hx = x + q(4), hy = peck ? y - 5 : y - 11; px('#2a2f3a', x - 5, y - 7, 10, 6); px(col, x - 4, y - 6, 8, 4); px('#5a6374', x + (f > 0 ? -6 : 2), y - 6, 4, 2); px('#4a7a6a', hx, hy + 2, 2, 4); px(col, hx, hy, 3, 3); px('#ffb03a', hx + (f > 0 ? 3 : -2), hy + 1, 2, 1); px('#d8604a', x - 2, y - 1, 1, 2); px('#d8604a', x + 1, y - 1, 1, 2); }
        poses.set(key, window.Atlas ? Atlas.still(cv) : cv); return cv;
    }
    function draw(g) {
        const m = typeof gameMaps !== 'undefined' && gameMaps[currentMap]; if (!m || m !== mapSeen || low()) return; const t = performance.now() / 1000, cam = !(window.Tilt && Tilt.on()) && A.camPos, W = g.canvas._lw || g.canvas.width, H = g.canvas._lh || g.canvas.height, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        for (const b of birds) {
            if (b.st === 2) continue; const x = Math.round(b.x / 2) * 2, y = Math.round((b.y - b.z) / 2) * 2, f = b.face, fly = b.z > 0 || b.st; if (cam && (x + cam.x < -30 || y + cam.y < -40 || x + cam.x > W + 30 || y + cam.y > H + 90)) continue;
            px(g, 'rgba(0,0,0,0.22)', x - 5, Math.round(b.y / 2) * 2, 10, 2);
            const up = fly ? (Math.floor(t * 14 + b.hx) % 2 ? 1 : 0) : 2 + (Math.sin(t * 3 + b.hx) > 0.4 && b.nx === undefined ? 1 : 0); g.drawImage(birdCv(b.c, f, up), x - 12, y - 14);
        }
        g.imageSmoothingEnabled = sm;
        for (const b of flies) { const a = t * 0.8 + b.p, x = Math.round(b.x + Math.sin(a) * 34 + Math.sin(a * 2.7) * 9), y = Math.round(b.y - 14 + Math.cos(a * 1.4) * 14), w = Math.floor(t * 9 + b.p) % 2; px(g, b.c, x - (w ? 4 : 2), y - 3, w ? 3 : 2, 4); px(g, b.c, x + 1, y - 3, w ? 3 : 2, 4); px(g, '#2a1a1a', x - 0.5, y - 3, 1.5, 5); }
    }
    const ot = A.tickAll, od = A.fxDraw;
    A.tickAll = function () { const r = ot.apply(this, arguments); try { tick(); } catch (e) { if (!tick._e) { tick._e = 1; console.error('[cidades] vida', e); } } return r; };
    A.fxDraw = function (g) { try { draw(g); } catch (e) { } return od.apply(this, arguments); };
    window.TownLife = { tick, draw, route };
})();
