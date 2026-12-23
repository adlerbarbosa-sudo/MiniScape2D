/* ============================================================
   MiniScape 2D - PAREDES COM VOLUME NA CÂMERA INCLINADA
   Na câmera plana a parede é um desenho deitado; na inclinada (tilt.js) ela precisa ser um bloco em pé: topo, frente e o
   lado que a câmera enxerga. O lado aparece mais quanto mais longe do meio da tela a parede está.
   • Só o desenho muda: posição, tamanho, colisão e mundo salvo são os mesmos.
   • Parede comprida entra na fila de profundidade em trechos (SEG), senão quem anda ao lado dela ficaria todo atrás ou todo na frente.
   • O que está pendurado numa parede (quadro, tocha, janela, porta) acompanha a perspectiva da frente dela (place).
   API: is(o) · queue(fila, o, sortY, fantasma) · place(ctx, o) · clip(ctx, x, largura, pés) · point(o, alturaRelativa)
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
    function make(key, w, h, draw, dark) {
        const px = root.PX && PX.on && PX.on() && PX.pixelize, id = key + '|' + (px ? 1 : 0) + '|' + (dark ? 1 : 0); let t = tex.get(id); if (t) return t;
        let c; if (px) c = PX.pixelize(w, h, draw); else { c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); draw(g); }
        if (dark) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = 'rgba(18,10,26,' + SIDE + ')'; g.fillRect(0, 0, c.width, c.height); }
        t = { c, k: c.width / w, w, h, px: !!px }; tex.set(id, t); return t;
    }
    const castle = (kind, v, w, h, dy) => (g) => { g.translate(0, -(dy || 0)); Art.drawDecor(g, { type: 'decor', kind, id: 1, v: v || 0, x: 0, y: 0, w, h, active: true }, 0); };
    const face = (m, dark) => (m.stone
        ? make('sf', TILE, STONE_H, (g) => { Art.kit.bricks(g, 0, 0, TILE, STONE_H, '#a5a29a', 26, 13.5); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, TILE, 4); g.fillStyle = 'rgba(30,22,16,0.3)'; g.fillRect(0, STONE_H - 6, TILE, 6); }, dark)
        : make('cf' + (m.v || 0), m.v === 8 ? 340 : m.v > 3 && m.v < 10 ? 416 : TILE, CASTLE_H, castle('castle_wall', m.v, m.v === 8 ? 340 : m.v > 3 && m.v < 10 ? 416 : TILE, CASTLE_H + 20, 20), dark));
    const capOf = (m, vert) => { const w = vert ? DEPTH : TILE, h = vert ? TILE : DEPTH; return m.stone
        ? make('sc' + vert, w, h, (g) => { g.fillStyle = '#b9b6ad'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.28)'; vert ? g.fillRect(0, 0, 2, h) : g.fillRect(0, 0, w, 2); g.fillStyle = 'rgba(40,34,30,0.45)'; vert ? g.fillRect(w - 2, 0, 2, h) : g.fillRect(0, h - 2, w, 2); g.fillStyle = 'rgba(50,44,40,0.28)'; for (let i = 38; i < TILE; i += 52) vert ? g.fillRect(2, i, w - 4, 2) : g.fillRect(i, 2, 2, h - 4); })
        : make('cc' + vert + (m.v === 10 ? 2 : 0), w, h, castle('castle_top', m.v === 10 ? 2 : 0, w, h)); };
    const woodTex = (v, dark) => make('wd' + v, 48, 62, (g) => { const c = WOODS[((v || 1) - 1) % WOODS.length]; g.fillStyle = c; g.fillRect(0, 0, 48, 62); g.fillStyle = Art.shade(c, -0.3); for (let x = 0; x < 48; x += 12) g.fillRect(x, 0, 2, 62); g.fillStyle = '#e8c04a'; g.fillRect(0, 10, 48, 4); g.fillRect(0, 48, 48, 4); }, dark);

    /* ---------- faces ---------- */
    /* paralelogramo: A = canto de cima à esquerda da textura, B = à direita, C = embaixo */
    function affine(g, t, su, sv, sw, sh, A, B, C) {
        g.setTransform(S.sx * (B.x - A.x) / sw, S.sy * (B.y - A.y) / sw, S.sx * (C.x - A.x) / sh, S.sy * (C.y - A.y) / sh, S.sx * A.x, S.sy * A.y);
        g.drawImage(t.c, su * t.k, sv * t.k, sw * t.k, sh * t.k, 0, 0, sw + 0.6, sh + 0.6);
    }
    /* pedaços [início, tamanho, posição na textura] de um trecho a..b de uma textura que se repete a cada n */
    function tiles(a, b, from, n) { const r = []; for (let p = a; p < b - 0.01;) { const u = (((p - from) % n) + n) % n, l = Math.min(b - p, n - u); r.push([p, l, u]); p += l; } return r; }
    /* face de frente (y fixo) ou topo largo (z fixo): faixas horizontais, como o chão */
    function rows(g, t, x0, x1, from, n, at, th) {
        const m = midX(), far = S.LW / 2 / 0.6 + 60; x0 = Math.max(x0, m - far); x1 = Math.min(x1, m + far); if (x1 <= x0) return; g.setTransform(S.sx, 0, 0, S.sy, 0, 0); const parts = tiles(x0, x1, from, t.w);
        for (let i = 0; i < n; i++) {
            const p = at(i / n), q = at((i + 1) / n), f = (p.f + q.f) / 2; if (q.y < 0 || p.y > S.LH || q.y <= p.y) continue;
            for (const e of parts) g.drawImage(t.c, e[2] * t.k, i / n * th * t.k, e[1] * t.k, th / n * t.k, S.cx + (e[0] + S.off.x - S.cx) * f, p.y, e[1] * f + 0.5, q.y - p.y + 0.5);
        }
    }
    const front = (g, t, x0, x1, y, z0, z1, from) => rows(g, t, x0, x1, from, Math.max(2, Math.ceil((z1 - z0) / 6)), (k) => P(0, y, z1 - (z1 - z0) * k), Math.min(t.h, z1 - z0));
    const roof = (g, t, x0, x1, ya, yb, z, from) => rows(g, t, x0, x1, from, 4, (k) => P(0, ya + (yb - ya) * k, z), t.h);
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
    let idx = null;
    function index() {
        const map = gameMaps[currentMap], E = (map && map.entities) || [], now = performance.now(), edit = typeof isDevBuildMode !== 'undefined' && isDevBuildMode;
        if (idx && idx.E === E && idx.n === E.length && now - idx.t < (edit ? 250 : 4000)) return idx;
        const all = E.filter((o) => is(o) && o.active !== false); idx = { E, n: E.length, t: now, H: all.filter((o) => KIND[o.kind] === 'h'), V: all.filter((o) => KIND[o.kind] === 'v'), info: new WeakMap() }; return idx;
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
            const n = Math.min(o.y + o.h, y + st); [[8, 12], [18, 22]].forEach((z) => { const a = P(x, y, z[1]), b = P(x, n, z[1]), c = P(x, n, z[0]), e = P(x, y, z[0]), w = 2 * a.f; g.setTransform(S.sx, 0, 0, S.sy, 0, 0); g.fillStyle = '#7a5530'; g.beginPath(); g.moveTo(a.x - w, a.y); g.lineTo(b.x - w, b.y); g.lineTo(c.x + w, c.y); g.lineTo(e.x + w, e.y); g.closePath(); g.fill(); });
            const p = P(x, y + st * 0.6, 0), w = 10.4 * p.f, h = 28.6 * p.f; g.setTransform(S.sx, 0, 0, S.sy, 0, 0); g.drawImage(t.c, 2.6 * t.k, 3.9 * t.k, 10.4 * t.k, 28.6 * t.k, p.x - w / 2, p.y - h, w, h);
        }
    }

    /* parede de lado (ou a verga da porta) na frente do próprio jogador: fica translúcida, para ele nunca sumir */
    function hides(m, ya, yb, H) {
        const px = renderPX || player.x, py = (renderPY || player.y) + 8; if (yb <= py || ya > py + 150) return false;
        const p = P(px, py, 0), a = P(m.x, ya, H), b = P(m.x + m.w, yb, H), c = P(m.x, yb, 0), d = P(m.x + m.w, yb, 0), r = 15 * p.f; return p.x + r > Math.min(a.x, c.x) && p.x - r < Math.max(b.x, d.x) && a.y < p.y && c.y > p.y - 56 * p.f;
    }

    function queue(q, o, sortY, ghost) {
        if (!is(o)) return false; if (o.kind === 'fence_v' && root.SpellTerrain && SpellTerrain.isBroken(o.id)) return false;
        const m = info(o), k = KIND[o.kind], add = (sy, fn) => q.push({ type: 'w3', sortY: sy, fn: (g) => { g.imageSmoothingEnabled = !(root.PX && PX.on && PX.on()); if (ghost) g.globalAlpha = 0.72; fn(g); } });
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

    /* ---------- o que fica preso na frente de uma parede ---------- */
    const LOOKS = new Set(['door', 'gate', 'vault', 'cellar']);
    /* [linha do chão da parede, quanto o desenho sobe, escala da altura] ou null */
    function hung(o) {
        if (o.type === 'decor' && o.kind === 'castle_door') return [o.y + o.h, 0, 0.8];   // o batente era mais alto para cobrir o topo deitado da parede
        const deco = o.type === 'decor' && (o.kind === 'torch' || (CATALOG.DECOR[o.kind] || {}).wall); if (!deco && !(o.type === 'portal' && LOOKS.has(o.look))) return null;
        const cx = o.x + (o.w || 22) / 2, cy = o.y + (o.h || 50) * (o.kind === 'torch' ? 0.2 : 0.5), w = index().H.filter((q) => cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.h).sort((p, q) => q.y + q.h - p.y - p.h)[0]; if (!w) return null;
        const base = w.y + w.h; return [base, Math.max(0, o.y + (o.h || 50) - base + (o.type === 'portal' ? 0 : 4)), 1];
    }
    /* põe o ctx na frente da parede: o desenho continua usando as coordenadas planas da peça */
    function place(g, o) {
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
    root.TiltWalls = { is, queue, place, clip, point, info, P };
})(typeof window !== 'undefined' ? window : globalThis);
