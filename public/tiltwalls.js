/* ============================================================
   MiniScape 2D - PAREDES COM VOLUME NA CÂMERA INCLINADA
   Na câmera plana a parede é um desenho deitado; na inclinada (tilt.js) ela precisa ser um bloco em pé: topo, frente e o
   lado que a câmera enxerga. O lado aparece mais quanto mais longe do meio da tela a parede está.
   • Só o desenho muda: posição, tamanho, colisão e mundo salvo são os mesmos.
   • Parede comprida entra na fila de profundidade em trechos (SEG), senão quem anda ao lado dela ficaria todo atrás ou todo na frente.
   • O que está pendurado numa parede (quadro, tocha, janela, porta) acompanha a perspectiva da frente dela (place).
   • Casas: a fachada é a mesma; atrás dela entram a lateral e as águas do telhado (HOUSE), 2 a 6 desenhos pequenos já prontos por casa.
   • Outras construções (banco, fornalha, poço, mausoléu, bocas de caverna...) seguem a mesma regra, com a tabela BLOCK.
   API: house(ctx, o) · beside(x, pés, sortY) · is(o) · queue(fila, o, sortY, fantasma) · place(ctx, o) · clip(ctx, x, largura, pés) · point(o, alturaRelativa)
   ============================================================ */
(function (root) {
    'use strict';
    const Tilt = root.Tilt, Art = root.Art; if (!Tilt || !Art || !Art.kit) return;
    const S = Tilt.S, SEG = 48, CASTLE_H = 84, STONE_H = 54, LOW_H = 26, DEPTH = 24, LEAN = 1.05, TILE = 312, SIDE = 0.3;
    const KIND = { castle_wall: 'h', castle_top: 'v', castle_sidedoor: 'door', wall_h: 'h', wall_v: 'v', fence_v: 'fence' };
    const WOODS = ['#7a4426', '#8f1f2e', '#c9708f', '#4a4f5c', '#2b4c9b'];   // mesmas cores das portas de castleart.js
    const is = (o) => !!(o && o.type === 'decor' && KIND[o.kind]);

    /* ---------- projeção: ponto do mundo a uma altura z do chão -> tela (CSS px) ---------- */
    function P(x, y, z) {
        const Y = y + S.off.y - S.cy, s = Math.sin(S.th), c = Math.cos(S.th), f = S.d / Math.max(S.d * 0.25, S.d - Y * s - z * LEAN);
        return { x: S.cx + (x + S.off.x - S.cx) * f, y: S.cy + (Y * c - z) * f, f };
    }
    const midX = () => S.cx - S.off.x;   // x do mundo no meio da tela

    /* ---------- texturas: um pedaço que se repete, em pixel ou liso conforme a opção do jogador ---------- */
    const tex = new Map();
    let away = null;   // desenhando uma peça do mapa vizinho (scenery.js): { m: mapa dela, fog: cor da névoa por cima das texturas }
    const texId = (key, dark) => (away ? away.fog : '') + key + '|' + (root.PX && PX.on && PX.on() && PX.pixelize ? (smooth() ? 2 : 1) : 0) + '|' + (dark ? 1 : 0);
    function make(key, w, h, draw, dark, own) {   // own: textura pintada direto em pixel (pixelwall.js)
        const px = root.PX && PX.on && PX.on() && PX.pixelize, id = texId(key, dark); let t = tex.get(id); if (t) return t;
        let c; if (px) { c = own && PX.Wall ? PX.Wall.tex(own, w, h) : PX.pixelize(w, h, draw); if (smooth()) c = sharp(c, 3); } else { c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); draw(g); }
        if (dark) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = 'rgba(18,10,26,' + SIDE + ')'; g.fillRect(0, 0, c.width, c.height); }
        if (away) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop'; g.fillStyle = away.fog; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
        t = { c, k: c.width / w, w, h, px: !!px }; tex.set(id, t); return t;
    }
    /* na perspectiva os pixels da arte caem em posições quebradas: sem suavizar, uns saem mais largos que outros e a telha vira um risco que cintila;
       aumentada antes (sem suavizar) e reduzida suavizando, cada pixel fica do mesmo tamanho e com a borda limpa */
    const smooth = () => !(root.PX && PX.on && PX.on()) || !root.Quality || Quality.level > 1;   // suavizar custa cerca de 1 ms por quadro sem placa de vídeo: só nos gráficos em Alto
    function sharp(c, n) { const o = document.createElement('canvas'); o.width = c.width * n; o.height = c.height * n; const g = o.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, o.width, o.height); return o; }
    const castle = (kind, v, w, h, dy) => (g) => { g.translate(0, -(dy || 0)); Art.drawDecor(g, { type: 'decor', kind, id: 1, v: v || 0, x: 0, y: 0, w, h, active: true }, 0); };
    const face = (m, dark) => (m.stone
        ? make('sf', TILE, STONE_H, (g) => { Art.kit.bricks(g, 0, 0, TILE, STONE_H, '#a5a29a', 26, 13.5); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, TILE, 4); g.fillStyle = 'rgba(30,22,16,0.3)'; g.fillRect(0, STONE_H - 6, TILE, 6); }, dark, 'face')
        : make('cf' + (m.v || 0), m.v === 8 ? 340 : m.v > 3 && m.v < 10 ? 416 : TILE, CASTLE_H, castle('castle_wall', m.v, m.v === 8 ? 340 : m.v > 3 && m.v < 10 ? 416 : TILE, CASTLE_H + 20, 20), dark));
    const capOf = (m, vert) => { const w = vert ? DEPTH : TILE, h = vert ? TILE : DEPTH; return m.stone
        ? make('sc' + vert, w, h, (g) => { g.fillStyle = '#b9b6ad'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.28)'; vert ? g.fillRect(0, 0, 2, h) : g.fillRect(0, 0, w, 2); g.fillStyle = 'rgba(40,34,30,0.45)'; vert ? g.fillRect(w - 2, 0, 2, h) : g.fillRect(0, h - 2, w, 2); g.fillStyle = 'rgba(50,44,40,0.28)'; for (let i = 38; i < TILE; i += 52) vert ? g.fillRect(2, i, w - 4, 2) : g.fillRect(i, 2, 2, h - 4); }, false, vert ? 'capv' : 'cap')
        : make('cc' + vert + (m.v === 10 ? 2 : 0), w, h, castle('castle_top', m.v === 10 ? 2 : 0, w, h)); };
    const woodTex = (v, dark) => make('wd' + v, 48, 62, (g) => { const c = WOODS[((v || 1) - 1) % WOODS.length]; g.fillStyle = c; g.fillRect(0, 0, 48, 62); g.fillStyle = Art.shade(c, -0.3); for (let x = 0; x < 48; x += 12) g.fillRect(x, 0, 2, 62); g.fillStyle = '#e8c04a'; g.fillRect(0, 10, 48, 4); g.fillRect(0, 48, 48, 4); }, dark);

    /* ---------- faces ---------- */
    /* paralelogramo: A = canto de cima à esquerda da textura, B = à direita, C = embaixo */
    function affine(g, t, su, sv, sw, sh, A, B, C) {
        const vx = C.x - A.x, vy = C.y - A.y; if (Math.max(A.x, B.x, C.x, B.x + vx) < -2 || Math.min(A.x, B.x, C.x, B.x + vx) > S.LW + 2 || Math.max(A.y, B.y, C.y, B.y + vy) < -2 || Math.min(A.y, B.y, C.y, B.y + vy) > S.LH + 2) return;   // fora da tela
        g.setTransform(S.sx * (B.x - A.x) / sw, S.sy * (B.y - A.y) / sw, S.sx * (C.x - A.x) / sh, S.sy * (C.y - A.y) / sh, S.sx * A.x, S.sy * A.y);
        g.drawImage(t.c, su * t.k, sv * t.k, sw * t.k, sh * t.k, 0, 0, sw + 0.6, sh + 0.6);
    }
    /* pedaços [início, tamanho, posição na textura] de um trecho a..b de uma textura que se repete a cada n */
    function tiles(a, b, from, n) { const r = []; for (let p = a; p < b - 0.01;) { const u = (((p - from) % n) + n) % n, l = Math.min(b - p, n - u); r.push([p, l, u]); p += l; } return r; }
    /* face de frente (y fixo) ou topo largo (z fixo): faixas inclinadas que emendam uma na outra (faixa reta deixava janela e tijolo em degraus longe do meio) */
    function rows(g, t, x0, x1, from, at, th) {
        const m = midX(), far = S.LW / 2 / 0.6 + 60; x0 = Math.max(x0, m - far); x1 = Math.min(x1, m + far); if (x1 <= x0) return; const parts = tiles(x0, x1, from, t.w), e = at(1), dx = S.off.x - S.cx; let p = at(0);
        const n = Math.max(1, Math.ceil(Math.min(x1 - x0, t.w) * Math.abs(e.f - p.f) / 3)), sh = th / n * t.k;   // erro na borda de cada pedaço abaixo de 1 px
        for (let i = 0; i < n; i++) {
            const q = at((i + 1) / n), f = (p.f + q.f) / 2, h = q.y - p.y; if (h > 0 && q.y >= 0 && p.y <= S.LH) for (const u of parts) {
                const w = u[1], mx = u[0] + w / 2 + dx; if (Math.max((mx + w / 2) * p.f, (mx + w / 2) * q.f) < -S.cx - 3 || Math.min((mx - w / 2) * p.f, (mx - w / 2) * q.f) > S.LW - S.cx + 3) continue; g.setTransform(S.sx * f / t.k, 0, S.sx * mx * (q.f - p.f) / sh, S.sy * h / sh, S.sx * (S.cx + mx * p.f - w * f / 2), S.sy * p.y);
                g.drawImage(t.c, u[2] * t.k, i * sh, w * t.k, sh, 0, 0, (w + 0.6) * t.k, sh * (1 + 1 / h));
            } p = q;
        }
    }
    const front = (g, t, x0, x1, y, z0, z1, from) => rows(g, t, x0, x1, from, (k) => P(0, y, z1 - (z1 - z0) * k), Math.min(t.h, z1 - z0));
    const roof = (g, t, x0, x1, ya, yb, z, from) => rows(g, t, x0, x1, from, (k) => P(0, ya + (yb - ya) * k, z), t.h);
    /* lateral (x fixo), de ya a yb e de z0 a z1 */
    function side(g, t, x, ya, yb, z0, z1, H) { for (const e of tiles(ya, yb, 0, t.w)) affine(g, t, e[2], Math.min(H - z1, t.h - 1), e[1], Math.min(z1 - z0, t.h), P(x, e[0], z1), P(x, e[0] + e[1], z1), P(x, e[0], z0)); }
    /* bloco comprido na vertical: o lado visível é o que olha para o meio da tela */
    function block(g, m, x, w, ya, yb, z0, z1, H, end) {
        const c = midX(), T = capOf(m, 1);
        if (x + w < c) side(g, face(m.R || m, 1), x + w, ya, yb, z0, z1, H); else if (x > c) side(g, face(m.L || m, 1), x, ya, yb, z0, z1, H);
        if (end) front(g, face(m), x, x + w, yb, z0, z1, x);
        for (const e of tiles(ya, yb, 0, T.h)) affine(g, T, 0, e[2], T.w, e[1], P(x, e[0], z1), P(x + w, e[0], z1), P(x, e[0] + e[1], z1));
    }

    /* ---------- encaixes entre as paredes do mapa ---------- */
    const USE = new Set(['house', 'portal', 'bank', 'furnace', 'anvil', 'cauldron', 'enchant_table', 'farm_plot', 'house_door']);
    let idx = null; const others = new WeakMap();
    function index() {
        if (away) { const was = idx, a = away; idx = others.get(a.m) || null; away = null; try { return index.call(a.m); } finally { others.set(a.m, idx); idx = was; away = a; } }
        const map = this || gameMaps[currentMap], E = (map && map.entities) || [], now = performance.now(), edit = typeof isDevBuildMode !== 'undefined' && isDevBuildMode;
        if (idx && idx.E === E && idx.n === E.length && now - idx.t < (edit ? 250 : 4000)) return idx;
        const all = E.filter((o) => is(o) && o.active !== false); idx = { E, n: E.length, t: now, B: E.filter((o) => o && o.type === 'house' && o.active !== false), U: E.filter((o) => o && o.active !== false && USE.has(o.type)), H: all.filter((o) => KIND[o.kind] === 'h'), V: all.filter((o) => KIND[o.kind] === 'v'), info: new WeakMap(), sol: new WeakMap(), B2: E.filter((o) => o && o.active !== false && (o.type === 'house' || o.type === 'bank' || o.type === 'furnace' || (o.type === 'decor' && BLOCK[o.kind]))) }; return idx;
    }
    function info(o) {
        const I = index(); let r = I.info.get(o); if (r && r.k === o.x + ',' + o.y + ',' + o.w + ',' + o.h) return r;
        const stone = o.kind.indexOf('wall_') === 0, k = KIND[o.kind], base = o.y + o.h; r = { k: o.x + ',' + o.y + ',' + o.w + ',' + o.h, stone, v: o.v || 0, x: o.x, w: o.w, y0: o.y, y1: base };
        if (k === 'h') {
            const joined = (x) => I.H.some((q) => q !== o && Math.abs(q.y + q.h - base) < 6 && q.x <= x && q.x + q.w >= x);
            r.openL = !joined(o.x - 3); r.openR = !joined(o.x + o.w + 3);
        } else {
            r.v = o.kind === 'castle_top' && o.v === 2 ? 10 : 0; r.low = o.w > o.h && !stone;
            if (!r.low) {
                /* no desenho plano a ponta da parede some atrás da outra; em pé ela vai até as costas da parede que encontra */
                const meet = (y) => I.H.find((q) => q.x <= o.x + o.w + 3 && q.x + q.w >= o.x - 3 && y >= q.y - 3 && y < q.y + q.h - 2), a = meet(o.y), b = meet(base);
                if (a) r.y0 = Math.min(base - 4, Math.max(r.y0, a.y + a.h - DEPTH)); if (b) r.y1 = Math.max(r.y1, b.y + b.h - DEPTH);
                r.end = !b && !I.V.some((q) => q !== o && Math.abs(q.x - o.x) < 8 && q.y <= base + 6 && q.y + q.h > base + 6);
                /* o lado da parede usa o mesmo papel de parede do cômodo que ele fecha */
                if (!stone && !r.v) { const wallsOf = (x, far) => I.H.filter((q) => q.kind === 'castle_wall' && Math.abs((far ? q.x + q.w : q.x) - x) < 6).sort((p, q) => p.y - q.y); r.rs = wallsOf(o.x + o.w, 0); r.ls = wallsOf(o.x, 1); }
            }
        }
        I.info.set(o, r); return r;
    }
    const paper = (list, y) => { let v = 0; for (const q of list || []) { if (q.y + q.h - DEPTH > y) break; v = q.v || 0; } return { v }; };

    /* ---------- peças ---------- */
    function wallH(g, m) {
        const H = m.stone ? STONE_H : CASTLE_H, x1 = m.x + m.w, yb = m.y1, ya = yb - DEPTH, c = midX(), from = m.stone ? 0 : m.x;
        roof(g, capOf(m, 0), m.x, x1, ya, yb, H, from);
        if (m.openR && x1 < c) side(g, face(m, 1), x1, ya, yb, 0, H, H); if (m.openL && m.x > c) side(g, face(m, 1), m.x, ya, yb, 0, H, H);
        front(g, face(m), m.x, x1, yb, 0, H, from);
    }
    function sideDoor(g, o, m, ya, yb) {
        const f = CATALOG.DECOR.castle_sidedoor.frame, k = +String((f && f(o)) || 'q0').slice(1) / 6, a = m.y0 + 12, b = m.y1 - 12, H = CASTLE_H, L = 62, len = (b - a) * (1 - 0.8 * k) / 2, cx = m.x + m.w / 2;
        const leaf = (p, q) => { p = Math.max(p, ya); q = Math.min(q, yb); if (q <= p) return; const t = woodTex(o.v, 1), x = cx + (cx < midX() ? 4 : -4); side(g, t, x, p, q, 0, L, L); };
        if (ya < a) block(g, m, m.x, m.w, ya, Math.min(a, yb), 0, H, H, true); leaf(a, a + len); leaf(b - len, b); if (yb > b) block(g, m, m.x, m.w, Math.max(b, ya), yb, 0, H, H, true);
        const p = Math.max(a, ya), q = Math.min(b, yb); if (q > p) block(g, m, m.x, m.w, p, q, L, H, H, false);
    }
    function fence(g, o, ya, yb) {   // estacas em pé, uma atrás da outra, com as travessas de lado
        const d = CATALOG.DECOR.fence_h, K = 1.3, t = make('fc', Math.round(d.w * K), Math.round(d.h * K), (c) => castle('fence_h', 0, Math.round(d.w * K), Math.round(d.h * K))(c)), x = o.x + o.w / 2, st = 10 * K;
        for (let y = o.y + st * Math.ceil((ya - o.y) / st); y < yb; y += st) {
            const n = Math.min(o.y + o.h, y + st), e0 = P(x, y, 0); if (e0.x < -60 || e0.x > S.LW + 60) continue; [[8, 12], [18, 22]].forEach((z) => { const a = P(x, y, z[1]), b = P(x, n, z[1]), c = P(x, n, z[0]), e = P(x, y, z[0]), w = 2 * a.f; g.setTransform(S.sx, 0, 0, S.sy, 0, 0); g.fillStyle = '#7a5530'; g.beginPath(); g.moveTo(a.x - w, a.y); g.lineTo(b.x - w, b.y); g.lineTo(c.x + w, c.y); g.lineTo(e.x + w, e.y); g.closePath(); g.fill(); });
            const p = P(x, y + st * 0.6, 0); if (p.x < -40 || p.x > S.LW + 40 || p.y < 0) continue; const w = 10.4 * p.f, h = 28.6 * p.f; g.setTransform(S.sx, 0, 0, S.sy, 0, 0); g.drawImage(t.c, 2.6 * t.k, 3.9 * t.k, 10.4 * t.k, 28.6 * t.k, p.x - w / 2, p.y - h, w, h);
        }
    }

    /* parede de lado (ou a verga da porta) na frente do próprio jogador: fica translúcida, para ele nunca sumir */
    function hides(m, ya, yb, H) {
        if (away) return false; const px = renderPX || player.x, py = (renderPY || player.y) + 8; if (yb <= py || ya > py + 150) return false;
        const p = P(px, py, 0), a = P(m.x, ya, H), b = P(m.x + m.w, yb, H), c = P(m.x, yb, 0), d = P(m.x + m.w, yb, 0), r = 15 * p.f; return p.x + r > Math.min(a.x, c.x) && p.x - r < Math.max(b.x, d.x) && a.y < p.y && c.y > p.y - 56 * p.f;
    }

    function queue(q, o, sortY, ghost) {
        if (!is(o)) return !!root.TiltFurn && TiltFurn.queue(q, o, sortY, ghost);   // móvel com volume (tiltfurn.js)
        if (o.kind === 'fence_v' && root.SpellTerrain && SpellTerrain.isBroken(o.id)) return false;
        const m = info(o), k = KIND[o.kind], add = (sy, fn) => q.push({ type: 'w3', sortY: sy, fn: (g) => { g.imageSmoothingEnabled = smooth(); if (ghost) g.globalAlpha = 0.72; fn(g); } });
        if (k === 'h') { add(sortY, (g) => wallH(g, m)); return true; }
        if (m.low) { add(sortY, (g) => { roof(g, capOf(m, 0), m.x, m.x + m.w, m.y0, m.y1, LOW_H, m.x); front(g, face(m), m.x, m.x + m.w, m.y1, 0, LOW_H, m.x); }); return true; }   // parede de baixo da sala: mureta, para não tapar quem está atrás
        const top = S.cy + S.Ytop - S.off.y - 40, bot = S.cy + S.Ybot - S.off.y + 150, step = k === 'fence' ? 26 : SEG;
        for (let a = m.y0; a < m.y1 - 0.5; a += step) {
            const b = Math.min(m.y1, a + step), ya = a; if (b < top || a > bot) continue; const last = b >= m.y1 - 0.5;
            if (k === 'fence') { add(b, (g) => fence(g, o, ya, b)); continue; }
            const H = m.stone ? STONE_H : CASTLE_H, see = !ghost && hides(m, ya, b, H);
            if (k === 'door') add(b, (g) => { if (see) g.globalAlpha = 0.38; sideDoor(g, o, m, ya, b); });
            else add(b, (g) => { if (see) g.globalAlpha = 0.38; block(g, m.rs ? { stone: m.stone, v: m.v, R: paper(m.rs, ya), L: paper(m.ls, ya) } : m, m.x, m.w, ya, b, 0, H, H, last && m.end); });
        }
        return true;
    }

    /* ---------- casas ---------- */
    const HLEAN = 0.6;
    const round = (o) => !!(o.type === 'house' && root.RoundTowers && RoundTowers.KIND[o.style]);   // torre redonda e alta fica sempre em pé: inclinada parecia cair
    /* plano em pé na linha do chão yl: (x, y) do desenho plano -> tela. k = quanto o alto da casa abre para fora */
    function plane(o, yl) { const cx = o.x + o.w / 2, p = P(cx, yl, 0); return { cx, base: o.y + o.h, x: p.x, y: p.y, f: p.f, k: round(o) ? 0 : (p.x - S.cx) / S.d * HLEAN }; }
    const on = (m, x, y) => ({ x: m.x + (x - m.cx) * m.f + (m.base - y) * m.k, y: m.y - (m.base - y) * m.f });
    /* por estilo, nas medidas de catalog.js: p = [parede esquerda, direita, alto da parede, chão], r = contorno do telhado visto de frente,
       d = comprimento para trás (cada construção tem o seu: igreja comprida, torre quadrada, barraca rasa),
       c = cor do telhado e das variações (as mesmas de artworld.js), m = material da parede, t = tipo de telhado, fl = fileiras de janelas */
    const G = (l, r2, top, base, r, x) => Object.assign({ p: [l, r2, top, base], r }, x);
    const HOUSE = {
        cottage: [G(10, 94, 52, 94, [-3, 57, 52, 6, 107, 57], { d: 64, t: 'thatch', m: 'plaster', w: ['#ecdcb6', '#f0c9a4', '#dfe8d2', '#e9d0c6'], c: ['#d1a94e', '#c98a45', '#a9ad58', '#dcbf6a'] })],
        townhouse: [G(5, 111, 44, 130, [-3, 48, 58, 4, 119, 48], { d: 76, fl: 2, m: 'plaster', w: ['#e6d3a8', '#e4e8ea', '#f0d9b0', '#ecd0d8', '#f4e6b4'], c: ['#b5453a', '#3f6fa8', '#4f8a5a', '#8a4f9a', '#c9852f'] })],
        tavern: [G(12, 148, 54, 126, [-4, 58, 80, 8, 164, 58], { d: 92, m: 'plaster', w: ['#e8d5a6'], c: ['#6a4030', '#9a4630', '#3f5a7a', '#4f6a42'] })],
        stone_house: [G(8, 104, 48, 102, [-2, 54, 56, 10, 114, 54], { d: 72, m: 'brick', w: ['#9a9da2'], c: ['#4e5a70', '#8a4a3a', '#4a7a68', '#7a6a9a'] })],
        cabin: [G(10, 78, 38, 80, [-2, 42, 44, 7, 90, 42], { d: 54, m: 'log', w: ['#8a5f30'], c: ['#7a5a3a', '#8a4a34', '#4f7050', '#56687e'] })],
        longhouse: [G(10, 142, 44, 96, [-4, 50, 76, 10, 156, 50], { d: 78, t: 'thatch', m: 'plank', w: ['#94703f'], c: ['#c9a24c', '#b5843f', '#9aa35a', '#a8764a'] })],
        barn: [G(10, 138, 56, 114, [-4, 60, 22, 22, 74, 6, 126, 22, 152, 60], { d: 104, m: 'plank', w: ['#9a2c22'], c: ['#5a5560'] })],
        smithy: [G(8, 130, 46, 106, [-4, 50, 26, 20, 136, 20, 142, 50], { d: 60, t: 'plank', m: 'brick', w: ['#7b7e85'], c: ['#64421f'] })],
        smithy_shop: [G(8, 130, 48, 106, [-5, 51, 20, 10, 118, 10, 143, 51], { d: 60, m: 'brick', w: ['#8d919b'], c: ['#8c3b30'] })],
        church: [G(20, 130, 98, 174, [10, 100, 38, 74, 112, 74, 140, 100], { d: 132, m: 'brick', w: ['#cfc6b0'], c: ['#4a5f8a'] }), G(52, 98, 28, 76, [46, 30, 75, 2, 104, 30], { d: 46, m: 'brick', w: ['#d8cfb8'], c: ['#3f5580'], blind: 1 })],
        manor: [G(6, 72, 84, 148, [0, 86, 38, 52, 78, 86], { d: 96, m: 'plaster', w: ['#f0e4c8'], c: ['#6a4a3a', '#a8452f', '#3f6fa8', '#4f7a5a'] }), G(112, 178, 84, 148, [106, 86, 146, 52, 184, 86], { d: 96, m: 'plaster', w: ['#f0e4c8'], c: ['#6a4a3a', '#a8452f', '#3f6fa8', '#4f7a5a'] }), G(66, 118, 54, 100, [58, 56, 92, 6, 126, 56], { d: 56, m: 'plaster', w: ['#f4e8cc'], c: ['#4e3a5a', '#8a3428', '#2f4f7a', '#3a5f45'], blind: 1 })],
        watchtower: [G(14, 62, 42, 148, null, { d: 48, m: 'brick', w: ['#a8a49a'], blind: 1 }), G(8, 68, 17, 45, [8, 17, 68, 17], { d: 54, t: 'flat', m: 'brick', w: ['#b8b4aa'], c: ['#8a867c'], blind: 1 })],
        castle: [G(88, 172, 36, 100, [88, 36, 172, 36], { d: 92, t: 'flat', m: 'brick', w: ['#c4bfb2'], c: ['#9a958a'], blind: 1 }), G(8, 68, 58, 186, [2, 58, 38, 6, 74, 58], { d: 62, m: 'brick', w: ['#b8b3a6'], c: ['#3a5fa8'], blind: 1 }), G(192, 252, 58, 186, [186, 58, 222, 6, 258, 58], { d: 62, m: 'brick', w: ['#b8b3a6'], c: ['#a83a3a'], blind: 1 })],
        guildhall: [G(70, 170, 56, 126, [58, 62, 120, 6, 182, 62], { d: 96, m: 'plaster', w: ['#efe0c0'], c: ['#38586e', '#8a3428', '#3a5f45', '#5a3a6a', '#7a5a2a'], blind: 1 }), G(36, 204, 110, 212, [36, 110, 204, 110], { d: 104, t: 'flat', m: 'brick', w: ['#aeb0b6'], c: ['#8e9098'] }), G(4, 52, 84, 211, [-3, 83, 28, 24, 59, 83], { d: 50, m: 'brick', w: ['#a4a6ae'], c: ['#38586e', '#8a3428', '#3a5f45', '#5a3a6a', '#7a5a2a'], blind: 1 }), G(188, 236, 84, 211, [181, 83, 212, 24, 243, 83], { d: 50, m: 'brick', w: ['#a4a6ae'], c: ['#38586e', '#8a3428', '#3a5f45', '#5a3a6a', '#7a5a2a'], blind: 1 })],   // guildart.js
        advhall: [G(116, 184, 82, 140, [108, 87, 148, 58, 192, 87], { d: 62, m: 'plaster', w: ['#f2e2bc'], c: ['#97402c', '#3a669a', '#487052', '#624470'] }), G(6, 122, 54, 140, [-6, 60, 64, 6, 134, 60], { d: 88, fl: 2, m: 'plaster', w: ['#f2e2bc'], c: ['#a8452f', '#3f6fa8', '#4f7a5a', '#6a4a7a'] })],
        tent: [G(0, 0, 0, 0, [4, 64, 42, 4, 80, 64], { d: 60, t: 'cloth', c: ['#d0bc8c', '#c8543c', '#3a92a2', '#d8983a'] })],
        market: [G(6, 82, 24, 66, [-1, 22, 14, 1, 74, 1, 89, 22], { d: 34, t: 'awn', m: 'plank', w: ['#7a5230'], c: ['#d8402f', '#d8402f', '#2f78c0', '#e0982f', '#8a3fb0', '#e8608a', '#1f9a8a'], blind: 1 })]
    };
    const MOUTH = (r, c, d) => [G(0, 0, 0, 0, r, { d, t: 'rock', c: [c] })];
    /* construções que não são casas: chave = kind do decor ou tipo da estação; medidas do desenho de cada uma (as de BOX abaixo) */
    const BLOCK = {
        bank: [G(1, 99, 26, 100, [0, 26, 50, 0, 100, 26], { d: 62, m: 'brick', w: ['#cfc4a6'], c: ['#4a5f8a'], blind: 1 })],
        bank_low: [G(0, 100, 8, 100, [-3, 8, 103, 8], { d: 40, t: 'plank', m: 'plank', w: ['#6a4424'], c: ['#b08a34'], blind: 1 })],
        furnace: [G(4, 96, 14, 100, [4, 14, 96, 14], { d: 32, t: 'flat', m: 'brick', w: ['#7b7e85'], c: ['#6a6d74'], blind: 1 })],
        well: [G(6, 38, 28, 48, [6, 28, 38, 28], { d: 24, t: 'flat', m: 'brick', w: ['#7f8496'], c: ['#757a8b'], blind: 1 }), G(0, 0, 0, 0, [2, 12, 22, 0, 42, 12], { d: 24, c: ['#a84c34'] })],
        noticeboard: [G(3, 47, 16, 41, null, { d: 8, m: 'plank', w: ['#8a5a30'], blind: 1 }), G(0, 0, 0, 0, [0, 14, 25, 1, 50, 14], { d: 14, c: ['#a8452f'] })],
        tomb: [G(8, 124, 42, 108, [1, 40, 66, 4, 131, 40], { d: 78, t: 'flat', m: 'brick', w: ['#7f8598'], c: ['#8c92a4'], blind: 1 })],
        minegate: MOUTH([4, 116, 2, 62, 16, 30, 46, 10, 82, 4, 120, 12, 150, 34, 162, 66, 160, 116], '#686d7e', 70),
        cavemouth: MOUTH([4, 108, 6, 56, 24, 26, 58, 8, 98, 10, 130, 28, 148, 60, 148, 108], '#6c7669', 66),
        craterrim: MOUTH([4, 120, 4, 70, 22, 36, 56, 14, 92, 6, 128, 14, 162, 36, 180, 70, 180, 120], '#3b2d34', 78),
        ruinarch: [G(10, 44, 24, 114, [8, 24, 48, 24], { d: 34, t: 'flat', m: 'brick', w: ['#b08a54'], c: ['#d8b77c'], blind: 1 }), G(120, 156, 46, 114, [120, 50, 136, 34, 156, 46], { d: 34, t: 'rock', m: 'brick', w: ['#b08a54'], c: ['#c9a468'], blind: 1 }), G(0, 0, 0, 0, [36, 40, 48, 18, 64, 8, 82, 5, 100, 8, 116, 18, 128, 40], { d: 34, t: 'rock', c: ['#b08a54'] })]
    };
    const PCT = { w: 100, h: 100, foot: [0, 0.55, 1, 1] };   // banco e fornalha: medidas em porcentagem, porque a largura muda (bancos colados viram um prédio só)
    /* { T: peças, d: medidas do desenho, b: caixa desenhada na tela } ou null se a peça não ganha volume */
    function solid(o) {
        if (!o) return null; if (o.type === 'house') { const st = HOUSE[o.style] ? o.style : Art.B && Art.B[o.style] ? null : 'cottage'; return st && { k: st, T: HOUSE[st], d: CATALOG.BUILDINGS[st], b: o }; }   // sem estilo conhecido o jogo desenha a casinha
        if (o.type === 'decor') { const d = BLOCK[o.kind] && CATALOG.DECOR[o.kind]; return d ? { k: o.kind, T: BLOCK[o.kind], d: d.foot ? d : { w: d.w, h: d.h, foot: PCT.foot }, b: o } : null; }
        if ((o.type !== 'bank' && o.type !== 'furnace') || currentMap === 'casa') return null;   // dentro da casa do jogador os móveis são de outro arquivo
        const px = !!(root.PX && PX.on && PX.on()), I = index(), c = I.sol.get(o); if (c && c.px === px && c.x === o.x && c.y === o.y) return c.s;
        const w = o.w || 30, h = o.h || 30; let s = null;
        if (px && PX.station) { const b = PX.station(o); if (b) s = { k: o.type, T: BLOCK[o.type], d: PCT, b }; }
        else if (o.type === 'bank') s = { k: 'bank_low', T: BLOCK.bank_low, d: PCT, b: { x: o.x, y: o.y, w, h } };
        else { const bw = Math.max(w, 34); s = { k: 'furnace', T: BLOCK.furnace, d: PCT, b: { x: o.x + w / 2 - bw / 2, y: o.y + h * 0.07, w: bw, h: h * 0.93 } }; }
        I.sol.set(o, { px, x: o.x, y: o.y, s }); return s;
    }
    /* fundo livre de cada casa: encurta se logo atrás houver outra casa ou algo que o jogador usa, para não engolir nada */
    function room(o, sp) {
        const I = index(); let r = I.info.get(o); if (r && r.x === o.x && r.y === o.y && r.w === o.w && r.h === o.h) return r; sp = sp || solid(o) || { T: HOUSE.cottage, d: CATALOG.BUILDINGS.cottage, b: o };
        const B = sp.b, kx = B.w / sp.d.w, base = B.y + B.h, foot = B.h * (1 - sp.d.foot[1]), pct = sp.d === PCT;
        let d = Math.max.apply(null, sp.T.map((q) => q.d)) * (pct ? 1 : kx); for (const q of I.U) { if (q === o || q.x + (q.w || 30) < B.x + 8 || q.x > B.x + B.w - 8) continue; const b = q.y + (q.h || 30); if (b < base - foot * 0.7) d = Math.min(d, base - b - 6); }
        const ps = sp.T.filter((q) => q.p[1] > q.p[0]), l = ps.length ? Math.min.apply(null, ps.map((q) => q.p[0])) : 0, rr = ps.length ? Math.max.apply(null, ps.map((q) => q.p[1])) : sp.d.w;
        r = { x: o.x, y: o.y, w: o.w, h: o.h, d: Math.max(Math.min(foot * 0.7, 40), Math.round(d / 8) * 8), base, l: B.x + (o.type === 'house' ? sp.T[0].p[0] || l : l) * kx, r: B.x + (o.type === 'house' ? sp.T[0].p[1] || rr : rr) * kx }; I.info.set(o, r); return r;
    }
    /* quem está ao lado da casa, do lado que a câmera vê, fica na frente da parede lateral mesmo com os pés atrás da fachada */
    function beside(x, foot, sortY) {
        const c = midX(); for (const o of index().B2) { if (Math.abs(o.x - x) > 700 || foot >= o.y + (o.h || 30) || foot < o.y - 60) continue; const sp = solid(o); if (!sp) continue; const b = sp.b; if (x < b.x - 40 || x > b.x + b.w + 40) continue; const z = room(o, sp); if (foot > z.base - z.d && (z.r < c ? x > z.r - 4 : z.l > c ? x < z.l + 4 : false)) sortY = Math.max(sortY, z.base + 0.2 + (foot - z.base) * 1e-4); }
        return sortY;
    }
    let made = 0, madeAt = -1;
    /* poucas texturas novas por quadro: entrar numa cidade não engasga (a lateral que faltar entra nos quadros seguintes) */
    function lazy(key, w, h, draw, dark) { const id = texId(key, dark); if (!tex.has(id)) { const f = Math.floor(performance.now() / 16); if (f !== madeAt) { madeAt = f; made = 0; } if (made >= 2) return null; made++; } return make(key, w, h, draw, dark); }
    const K = Art.kit;
    function roofTex(q, col, w, h) {
        return (g) => {
            if (q.t === 'awn') { g.fillStyle = '#fff1d6'; g.fillRect(0, 0, w, h); g.fillStyle = col; for (let x = 0; x < w; x += 26) g.fillRect(x, 0, 13, h); }
            else if (q.t === 'thatch' || !q.t) { const p = (c) => c.rect(0, 0, w / 2, h / 2), b = [0, 0, w / 2, h / 2]; g.save(); g.scale(2, 2); q.t ? K.thatch(g, p, b, col) : K.tilesRoof(g, p, b, col, 7, 10); g.restore(); }   // traço dobrado: telha fina some na inclinação
            else if (q.t === 'rock') { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(14,10,20,0.5)'; g.fillRect(0, 0, w, h); const R = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; let i = 0;   // pedras encaixadas, como as da boca (pixelscene.js)
                for (let y = 6, r = 0; y < h + 10; y += 15, r++) for (let x = r % 2 ? 0 : 12; x < w + 14; x += 24) { i++; const cx = x + R(i, 1) * 6 - 3, cy = y + R(i, 2) * 5 - 2, p = (s) => { g.beginPath(); for (let q = 0; q < 7; q++) { const a = (q + R(i, q + 3) * 0.5) / 7 * 6.2832; g.lineTo(cx + Math.cos(a) * 13 * s - (1 - s) * 4, cy + Math.sin(a) * 9 * s - (1 - s) * 4); } g.closePath(); g.fill(); }; g.fillStyle = Art.shade(col, -0.16 - R(i, 11) * 0.1); p(1); g.fillStyle = Art.shade(col, R(i, 12) * 0.14 - 0.02); p(0.72); } }
            else { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.25)'; const st = q.t === 'cloth' ? 26 : 12; for (let x = st; x < w; x += st) g.fillRect(x, 0, 2, h); if (q.t === 'flat') for (let y = st; y < h; y += st) g.fillRect(0, y, w, 2); }
            g.fillStyle = 'rgba(18,10,8,0.8)'; g.fillRect(w - 2, 0, 2, h); if (q.t !== 'flat' && q.t !== 'rock') g.fillRect(0, h - 2, w, 2); if (q.t !== 'rock') g.fillRect(0, 0, w, 2);
        };
    }
    function wallTex(q, col, w, h) {
        return (g) => {
            if (q.m === 'plaster') { const b = Math.min(40, h * 0.34); g.fillStyle = col; g.fillRect(0, 0, w, h); K.bricks(g, 0, h - b, w, b, '#8d8f94', 19, 10); [0, h - b - 6, h * 0.36].forEach((y) => K.beam(g, 0, y, w, 6)); [0, w - 6].forEach((x) => K.beam(g, x, 0, 6, h - b)); }
            else if (q.m === 'brick') K.bricks(g, 0, 0, w, h, col, 21, 12);
            else { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(20,10,4,0.45)'; if (q.m === 'log') for (let y = 9; y < h; y += 11) g.fillRect(0, y, w, 2); else for (let x = 8; x < w; x += 10) g.fillRect(x, 0, 2, h); }
            if (!q.blind && w > 36) { const n = Math.max(1, Math.round(w / 62)), fl = q.fl || 1; if (q.m === 'plaster') for (let i = 1; i < n; i++) K.beam(g, w * i / n - 3, 0, 6, h * 0.66); for (let f = 0; f < fl; f++) for (let i = 0; i < n; i++) K.win(g, w * (i + 0.5) / n - 9, h * (fl > 1 ? 0.12 + f * 0.5 : 0.42), 18, 24, { lit: (i + f) % 2 === 0 }); }
            g.fillStyle = 'rgba(18,10,8,0.8)'; g.fillRect(w - 2, 0, 2, h);
        };
    }
    /* desenha o volume atrás da fachada e deixa o ctx pronto para ela. Devolve false se a peça não é casa */
    function house(g, o) {
        const sp = solid(o); if (!sp) {   // moinho e torre do mago são redondos (roundtowers.js) e ficam sempre em pé; com o jogador atrás, ficam translúcidos
            if (o.type !== 'house') return false; const px = renderPX || player.x, py = (renderPY || player.y) + 8, base = o.y + o.h; if (!away && !o._ghost && py < base - o.w * 0.2 && py > base - o.h && Math.abs(px - o.x - o.w / 2) < o.w * 0.35) g.globalAlpha *= 0.55; return place(g, o);
        }
        if (!(root.SpellTerrain && SpellTerrain.isBroken(o.id))) {
            const d = sp.d, B = sp.b, T = sp.T, kx = B.w / d.w, ky = B.h / d.h, base = B.y + B.h, F = plane(B, base), v = o.v || 0, z = room(o, sp), foot = base - B.h * (1 - d.foot[1]), dk = d === PCT ? 1 : kx; if (!prep && (F.x < -B.w * 2 || F.x > S.LW + B.w * 2)) return place(g, o);
            const px = renderPX || player.x, py = (renderPY || player.y) + 8, ga = g.globalAlpha; g.imageSmoothingEnabled = smooth();
            /* o contorno de trás do telhado desce da cumeeira até o beiral: só esconde o jogador se os pés dele estiverem abaixo dessa linha */
            const covers = () => { const h = T[0], N = plane(B, base - z.d), p = P(px, py, 0), hi = on(N, F.cx, B.y + (h.r ? Math.min.apply(null, h.r.filter((n, i) => i % 2)) : h.p[2]) * ky).y, lo = on(N, F.cx, B.y + (h.r ? h.r[1] : h.p[2]) * ky).y; return p.y > hi + (lo - hi) * Math.min(1, Math.abs(px - F.cx) / (B.w / 2)) + 8; };
            const hid = !away && !o._ghost && py < foot + 2 && py > base - B.h - z.d && Math.abs(px - F.cx) < B.w / 2 && covers(); if (o._ghost || hid) g.globalAlpha = ga * 0.4;   // jogador atrás da casa: o telhado de trás não o esconde
            T.forEach((q, n) => {
                const D = Math.max(8, Math.min(z.d, Math.round(q.d * dk / 8) * 8)), N = plane(B, base - D);
                const key = 'h' + sp.k + n + '|' + v + '|' + Math.round(B.w) + 'x' + Math.round(B.h) + 'x' + D + '|', c = (l) => (v && l.length > 1 ? l[1 + (v - 1) % (l.length - 1)] : l[0]), X = (x) => B.x + x * kx, Y = (y) => B.y + y * ky, w = q.p;
                /* face que vai de a a b na fachada e recua D: só se o recuo apontar para fora dela. O recuo é medido na ponta mais alta: as duas águas do telhado se encontram certinho na cumeeira */
                const quad = (k, ax, ay, bx, by, fn, dark) => {
                    if (prep) { if (!prep.ok) return; const l = Math.round(Math.hypot((bx - ax) * kx, (by - ay) * ky)), had = tex.has(texId(key + k, dark)); if (had) return; if (performance.now() > prep.lim) { prep.ok = false; return; } make(key + k, D, l, fn(D, l), dark); return; }
                    const a = on(F, X(ax), Y(ay)), b = on(F, X(bx), Y(by)), hi = ay <= by, t0 = hi ? a : b, t1 = on(N, X(hi ? ax : bx), Y(hi ? ay : by)), vx = t1.x - t0.x, vy = t1.y - t0.y, e = { x: a.x + vx, y: a.y + vy }; if ((b.x - a.x) * vy - (b.y - a.y) * vx >= -1 || Math.min(a.y, b.y) + vy > S.LH || Math.max(a.y, b.y) < 0 || Math.max(a.x, b.x, a.x + vx, b.x + vx) < 0 || Math.min(a.x, b.x, a.x + vx, b.x + vx) > S.LW) return;
                    const len = Math.round(Math.hypot((bx - ax) * kx, (by - ay) * ky)), t = lazy(key + k, D, len, fn(D, len), dark); if (t) affine(g, t, 0, 0, D, len, a, e, b);
                };
                if (w[1] > w[0]) { const side = (a, b) => wallTex(q, c(q.w), a, b); quad('L', w[0], w[3], w[0], w[2], (a, b) => (gg) => { gg.translate(0, b); gg.scale(1, -1); side(a, b)(gg); }, 1); quad('R', w[1], w[2], w[1], w[3], side, 1); }
                if (q.r) for (let i = 0; i + 3 < q.r.length; i += 2) {   // contorno da esquerda para a direita; a textura tem a cumeeira em cima
                    const col = c(q.c), up = q.r[i + 3] < q.r[i + 1]; quad('r' + i, q.r[i], q.r[i + 1], q.r[i + 2], q.r[i + 3], (a, b) => (gg) => { if (up) { gg.translate(0, b); gg.scale(1, -1); } roofTex(q, col, a, b)(gg); }, up === (F.x < S.cx) && q.r.length > 4 && q.r[i + 3] !== q.r[i + 1]);
                }
            });
            g.globalAlpha = hid ? ga * 0.6 : ga;
        }
        place(g, o); return true;
    }

    /* prepara antes as laterais e o telhado de uma construção que está por aparecer (warm.js). false = o tempo acabou, falta terminar */
    let prep = null;
    function warm(g, o, lim) { if (!S.LW || !solid(o)) return true; prep = { lim, ok: true }; g.save(); try { house(g, o); return prep.ok; } catch (e) { return true; } finally { g.restore(); prep = null; } }

    /* ---------- o que fica preso na frente de uma parede ---------- */
    const LOOKS = new Set(['door', 'gate', 'vault', 'cellar', 'shop']);
    /* [linha do chão da parede, quanto o desenho sobe, escala da altura] ou null */
    function hung(o) {
        if (o.type === 'decor' && o.kind === 'castle_door') return [o.y + o.h, 0, 0.8];   // o batente era mais alto para cobrir o topo deitado da parede
        const deco = o.type === 'decor' && (o.kind === 'torch' || (CATALOG.DECOR[o.kind] || {}).wall); if (!deco && !(o.type === 'portal' && LOOKS.has(o.look))) return null;
        const cx = o.x + (o.w || 22) / 2, cy = o.y + (o.h || 50) * (o.kind === 'torch' ? 0.2 : 0.5), w = index().H.filter((q) => cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.h).sort((p, q) => q.y + q.h - p.y - p.h)[0]; if (!w) return null;
        const base = w.y + w.h; return [base, Math.max(0, o.y + (o.h || 50) - base + (o.type === 'portal' ? 0 : 4)), 1];
    }
    /* põe o ctx na frente da parede: o desenho continua usando as coordenadas planas da peça */
    function place(g, o) {
        const sb = o.type === 'house' ? null : solid(o), b = o.type === 'house' ? o : sb ? sb.b : (o.type === 'portal' && LOOKS.has(o.look)) || o.type === 'house_door' ? index().B.find((q) => o.x + o.w / 2 > q.x && o.x + o.w / 2 < q.x + q.w && o.y + o.h > q.y + q.h * 0.5 && o.y + o.h < q.y + q.h + 24) : null;
        if (b) { const m = plane(b, b.y + b.h); g.setTransform(S.sx * m.f, 0, -S.sx * m.k, S.sy * m.f, S.sx * (m.x - m.cx * m.f + m.base * m.k), S.sy * (m.y - m.base * m.f)); return true; }   // casa e a porta dela: a mesma inclinação
        const h = hung(o); if (!h) return false; const cx = o.x + (o.w || 30) / 2, A = P(cx, h[0], 0), B = P(cx, h[0], CASTLE_H), X = (A.x - B.x) / CASTLE_H * h[2], Y = (A.y - B.y) / CASTLE_H * h[2], f = (A.f + B.f) / 2, y0 = h[0] + h[1];
        g.setTransform(S.sx * f, 0, S.sx * X, S.sy * Y, S.sx * (A.x - cx * f - y0 * X), S.sy * (A.y - y0 * Y)); return true;
    }
    /* onde cai na tela um ponto da peça (k = fração da altura, de cima para baixo), para as luzes de env.js */
    function point(o, k) {
        const w = o.w || 30, h = o.h || 30, q = hung(o), cx = o.x + w / 2; if (q) return P(cx, q[0], Math.max(0, (q[0] + q[1] - o.y - h * k) * q[2]));
        const p = Tilt.proj(cx, o.y + h); return { x: p.x, y: p.y - h * (1 - k) * p.f, f: p.f };
    }
    /* quem está do lado de fora de uma parede comprida (x = meio, foot = pés): corta o que apareceria por cima dela.
       Só a ordem por y não resolve: o desenho em pé sobe na tela e cobriria os trechos de trás da parede. */
    function clip(g, x, w, foot) {
        const c = midX(); for (const o of index().V) {
            const right = o.x > c; if (!right && o.x + o.w >= c) continue; const e = right ? o.x + o.w : o.x, gap = right ? x - e : e - x; if (gap < -4 || gap > w / 2 + CASTLE_H || foot < o.y || foot > o.y + o.h + CASTLE_H) continue;
            const m = info(o); if (m.low || foot > m.y1 + 4 || foot < m.y0) continue; const H = m.stone ? STONE_H : CASTLE_H, a = P(e, m.y0, H), b = P(e, m.y1, H), k = (b.x - a.x) / ((b.y - a.y) || 1), far = right ? S.LW + 400 : -400;
            g.setTransform(S.sx, 0, 0, S.sy, 0, 0); g.beginPath(); g.moveTo(a.x + k * (-400 - a.y), -400); g.lineTo(a.x + k * (S.LH + 400 - a.y), S.LH + 400); g.lineTo(far, S.LH + 400); g.lineTo(far, -400); g.closePath(); g.clip();
        }
    }
    /* casa ou banco que aparece no ponto da tela (fachada, ou o telhado que recua atrás dela); a da frente ganha */
    function houseAt(sx, sy) {
        let best = null; if (!Tilt.on() || !S.LW) return best;
        for (const e of index().B2) {   // o banco também: o prédio é bem mais alto que a caixa dele no mapa
            if (e.type !== 'house' && e.type !== 'bank') continue; if (best && best.y + best.h >= e.y + e.h) continue; const sp = solid(e); if (!sp && e.type !== 'house') continue; const o = sp ? sp.b : e, base = o.y + o.h;
            const hit = (yl, m) => { const p = plane(o, yl), up = (p.y - sy) / p.f, x = p.cx + (sx - p.x - up * p.k) / p.f; return up >= 0 && up <= o.h && x > o.x + o.w * m && x < o.x + o.w * (1 - m); };
            if (hit(base, 0.04) || hit(base - room(e, sp).d, 0.2)) best = e;
        }
        return best;
    }
    /* fn desenha peças do mapa m, vistas de longe */
    function far(m, fog, fn) { const was = away; away = { m, fog }; try { return fn(); } finally { away = was; } }
    root.TiltWalls = { far, bulk: (o) => !!solid(o), house, warm, houseAt, smooth, room, beside, is, queue, place, clip, point, info, P };
})(typeof window !== 'undefined' ? window : globalThis);
