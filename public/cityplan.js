/* ============================================================
   MiniScape 2D - PLANTAS DAS CIDADES
   Cidade desenhada à mão, com a forma que uma cidade tem: uma estrada de portão a portão, a praça onde as ruas se encontram,
   travessas que dão a volta e voltam, casa com frente e quintal, ofício no portão por onde chega o material dele, e o mato do lado de fora do muro.
   • Cada planta é um arquivo (aldeburgo.js é a primeira) que se inscreve em CityPlan.PLANS. O kit daqui desenha rua curva, largo, lote e luz.
   • Só o Admin aplica, no login, depois de towns.js. A cidade com planta passa de m.c9 = 2 para 3; antes disso o servidor guarda a cópia do mundo ("antes da planta nova da cidade").
   • Vêm junto, com o mesmo id: portas de casa de jogador (vão para uma casa livre), passagens, moradores que o Admin pôs, canteiros da horta e a fenda.
     As outras peças que o Admin pôs na cidade velha saem com ela e ficam na cópia.
   • Voltar atrás: Dev > Importar > Cópias do mundo. O que volta ganha m.c9y e não é redesenhado de novo.
   ============================================================ */
(function () {
    'use strict';
    if (!window.Maps2 || !window.Towns || !Towns.Town) return;
    const VER = 3, PLANS = {}, WET = '#3498db';

    /* ============================ KIT ============================ */
    const CELL = 20, STONE = 'stone', DIRT = 'dirt', PATH = 1;
    const DOOR = { cottage: 52, townhouse: 56, tavern: 80, smithy: 105, church: 75, wizard_tower: 43, watchtower: 38, castle: 130, windmill: 55, barn: 74, stone_house: 56, longhouse: 75, manor: 92, cabin: 31, tent: 42 }, ST = { c: 'cottage', t: 'townhouse', v: 'tavern', f: 'smithy', i: 'church', w: 'wizard_tower', g: 'watchtower', k: 'castle', m: 'windmill', b: 'barn', p: 'stone_house', l: 'longhouse', M: 'manor', h: 'cabin', T: 'tent' };
    function spline(P) { const out = [], n = P.length; if (n < 3) { const d = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), k = Math.ceil(d / 12); for (let i = 0; i <= k; i++) out.push([P[0][0] + (P[1][0] - P[0][0]) * i / k, P[0][1] + (P[1][1] - P[0][1]) * i / k]); return out; }
        for (let i = 0; i < n - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], L = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 12) || 1; for (let k = 0; k <= L; k++) { const t = k / L, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); out.push([f(0), f(1)]); } } return out; }
    /* a forma vai para uma grade de 20 px por tipo de chão; no fim, flush() cobre cada grade com o menor número de retângulos */
    function cells(T, kind, inside, box) {
        const cw = Math.ceil(T.W / CELL), ch = Math.ceil(T.H / CELL), G = (T.grid = T.grid || {}), g = G[kind] = G[kind] || new Uint8Array(cw * ch);
        for (let j = Math.max(0, Math.floor(box[1] / CELL)); j < Math.min(ch, Math.ceil(box[3] / CELL)); j++) for (let i = Math.max(0, Math.floor(box[0] / CELL)); i < Math.min(cw, Math.ceil(box[2] / CELL)); i++) if (inside(i * CELL + 10, j * CELL + 10)) { g[j * cw + i] = 1; T.b.mask.mark(kind === 'water' ? 2 : PATH, i * CELL, j * CELL, CELL, CELL); }
    }
    function flush(T, over) {   // over: chão que fica por cima (o de baixo não precisa desviar dele)
        const cw = Math.ceil(T.W / CELL), ch = Math.ceil(T.H / CELL), out = {};
        Object.keys(T.grid || {}).sort((p, q) => (p === over) - (q === over)).forEach((kind) => {
            const g = T.grid[kind], top = kind !== over && T.grid[over], ok = (k) => g[k] || (top && top[k]), need = new Uint8Array(cw * ch); let left = 0; for (let k = 0; k < g.length; k++) if (g[k] && !(top && top[k])) { need[k] = 1; left++; }
            out[kind] = 0;
            while (left > 0) {
                const h = new Int32Array(cw), s = new Int32Array((cw + 1) * (ch + 1)); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) s[(j + 1) * (cw + 1) + i + 1] = need[j * cw + i] + s[j * (cw + 1) + i + 1] + s[(j + 1) * (cw + 1) + i] - s[j * (cw + 1) + i];
                const sum = (x0, y0, x1, y1) => s[y1 * (cw + 1) + x1] - s[y0 * (cw + 1) + x1] - s[y1 * (cw + 1) + x0] + s[y0 * (cw + 1) + x0]; let best = 0, B = null;
                for (let j = 0; j < ch; j++) { const st = []; for (let i = 0; i <= cw; i++) { if (i < cw) h[i] = ok(j * cw + i) ? h[i] + 1 : 0; const v = i < cw ? h[i] : 0; let start = i; while (st.length && st[st.length - 1][1] >= v) { const [p, q] = st.pop(); if (q * (i - p) > best) { const n = sum(p, j - q + 1, i, j + 1); if (n > best) { best = n; B = [p, j - q + 1, i, j + 1]; } } start = p; } if (v) st.push([start, v]); } }
                if (!B || best < 1) break; T.b.paint(kind, B[0] * CELL, B[1] * CELL, (B[2] - B[0]) * CELL, (B[3] - B[1]) * CELL, true); out[kind]++;
                for (let y = B[1]; y < B[3]; y++) for (let x = B[0]; x < B[2]; x++) if (need[y * cw + x]) { need[y * cw + x] = 0; left--; }
                if (best <= 4 && out[kind] > 30) break;   // o que sobra são quadradinhos soltos na beira: não valem uma peça cada
            }
        }); return out;
    }
    function way(T, P, w, kind) { const S = spline(P); let a = 1e9, c = 1e9, d = -1e9, e = -1e9; S.forEach((p) => { a = Math.min(a, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[0]); e = Math.max(e, p[1]); }); const r = w / 2; cells(T, kind || DIRT, (x, y) => S.some((p) => (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y) < r * r), [a - r - 20, c - r - 20, d + r + 20, e + r + 20]); (T.ways = T.ways || []).push({ S, w, kind: kind || DIRT, P }); return S; }
    const ell = (T, cx, cy, rx, ry, kind) => cells(T, kind || STONE, (x, y) => { const u = Math.abs((x - cx) / rx), v = Math.abs((y - cy) / ry); return Math.pow(u, 3.2) + Math.pow(v, 3.2) < 1; }, [cx - rx, cy - ry, cx + rx, cy + ry]);
    /* casa com frente: entradinha da porta até a rua (to = [x, y] ponto da rua, ou só o y) */
    function lot(T, st, x, base, o) { o = o || {}; const q = T.house(st, x, base, Object.assign({ pots: false }, o)); if (o.path) { const P = [[q.dx, base - 2]].concat(o.path); way(T, P, o.pw || 44, o.pk || T.pathKind || DIRT); } return q; }
    function lamps(T, w, step, off, from, to) { const S = w.S || w, W = off; let acc = step * 0.5, last = S[0], k = 0; for (const p of S) { acc += Math.hypot(p[0] - last[0], p[1] - last[1]); if (acc >= step) { acc = 0; const dx = p[0] - last[0], dy = p[1] - last[1], L = Math.hypot(dx, dy) || 1, s = k % 2 ? 1 : -1, x = p[0] - dy / L * W * s, y = p[1] + dx / L * W * s + 6; if ((!from || (x > from[0] && x < from[2] && y > from[1] && y < from[3])) && !T.b.mask.hit(PATH, x - 10, y - 4, 20, 4) && !T.b.occHit(x - 14, y - 60, 28, 64, 2, 2)) { T.d('lamp', x - 10, y); k++; } } last = p; } }
    const DOORX = (h) => Math.round(h.x + (DOOR[h.style] || h.w / 3.5) * (h.w / Maps2.bsz(h.style)[0]) * (typeof SCALE_BUILD === 'number' ? SCALE_BUILD : 1.75));   // meio da porta, na medida do mundo
    /* margem de água que segue uma linha: inside(x, y) diz onde é água; amp = quanto a beira ondula */
    const wave = (v, s, amp) => (Math.sin(v / 97 + s) + Math.sin(v / 41 + s * 2.3) * 0.5) * (amp === undefined ? 14 : amp);
    const sea = (T, inside, box) => cells(T, 'water', inside, box || [0, 0, T.W, T.H]);
    /* peça que já existia e tem de continuar com o mesmo id, no lugar novo (x, y = canto) */
    const move = (T, old, id, x, y, o) => { const q = old.entities.find((e) => e && String(e.id) === String(id)); if (!q) return null; const n = Object.assign({}, q, { x, y }, o); T.b.E.push(n); T.b.occAdd({ x: x - 10, y: y - 10, w: (n.w || 64) + 20, h: (n.h || 64) + 40, t: 'res' }); return n; };
    /* passagem com enfeites em volta (boca de mina, arco de ruína): muda tudo junto, mantendo a passagem com o mesmo id */
    function moveSet(T, old, id, x, y, r, kinds) {
        const q = old.entities.find((e) => e && String(e.id) === String(id)); if (!q) return null; const dx = x - q.x, dy = y - q.y, cx = q.x + (q.w || 64) / 2, cy = q.y + (q.h || 64) / 2;
        old.entities.forEach((e) => { if (!e || e.type !== 'decor' || !kinds.includes(e.kind) || Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy) > r) return; const n = Object.assign({}, e, { id: T.b.nid(), x: e.x + dx, y: e.y + dy }); T.b.E.push(n); T.b.occAdd({ x: n.x, y: n.y, w: n.w, h: n.h, t: 'decor' }); });
        return move(T, old, id, x, y);
    }
    /* moitas de árvore (ou outra coisa) com clareira entre elas */
    const grove = (T, cx, cy, r, n, v, tk) => { const b = T.b, rnd = b.rnd; for (let i = 0, k = 0; i < n * 14 && k < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r; const e = b.tree(Math.round(cx + Math.cos(a) * q * 1.3 - 38), Math.round(cy + Math.sin(a) * q - 48), v ? v() : 0, { pad: 2, padT: -54, margin: 4 }); if (e) { k++; const t = typeof tk === 'function' ? tk() : tk; if (t) e.tk = t; } } };
    /* muro com outra cor de pedra (sand, dark, snow) */
    const wall = (T, tone, ...a) => { const n = T.b.E.length; T.b.wallLine(...a); T.b.E.slice(n).forEach((e) => { if (tone && /^wall_/.test(e.kind || '')) e.tone = tone; }); };
    /* portão: duas torres e um guarda do lado de fora. d = lado do mapa; c = meio da estrada; l = linha do muro; hw = metade do vão */
    function gate(T, d, c, l, name, hw, o) {
        o = o || {}; hw = hw || 84; const tw = (x, base) => T.house('g', Math.round(x), Math.round(base), { v: o.v || 0, pots: false, name });
        if (d === 'w' || d === 'e') { tw(l - 66, c - hw + 10); tw(l - 66, c + hw + 256); } else { const b = d === 'n' ? l + 75 : l + 40; tw(c - hw + 18 - 133, b); tw(c + hw - 18, b); }
        if (o.guard) { const g = o.guard, q = d === 'w' ? [l - 100, c - hw + 14] : d === 'e' ? [l + 100, c - hw + 14] : d === 'n' ? [c - hw + 14, l - 60] : [c + hw - 6, l + 110]; T.npc(g[0], q[0], q[1], g[1], null, 0); }
    }
    /* junta tudo: água embaixo, chão, pedra, píer, coisas. at = { mapa vizinho: meio do portão }; over = chão que fica por cima dos outros na conta das peças */
    const RANK = { '#3498db': 0, '#7f8c8d': 2, '#7a5a3a': 3 };
    function finish(T, old, m, at, over) {
        const forge = T.b.E.find((o) => o.type === 'house' && o.style === 'smithy'); old.entities.forEach((q) => {   // ferreiro que ainda está na rua: fica na frente da forja nova, e a loja (smithshop.js) o leva para dentro
            if (!forge || !q || q.type !== 'npc' || q.active === false || !((window.SmithShop && SmithShop.isSmith(q)) || (typeof npcDB !== 'undefined' && (npcDB[q.dbKey] || {}).species === 'smith')) || T.b.E.some((o) => o.type === 'npc' && o.name === q.name)) return; T.npc(q.dbKey, forge.x + 70, forge.y + forge.h + 30, q.name);
        });
        flush(T, over || 'stone'); const b = T.b, rank = (o) => (RANK[o.color] === undefined ? 1 : RANK[o.color]), P = b.E.filter((o) => o.type === 'paint').map((o, i) => [o, i]).sort((p, q) => rank(p[0]) - rank(q[0]) || p[1] - q[1]).map((q) => q[0]), th = b.E.filter((o) => o.type !== 'paint');
        P.concat(th).forEach((o) => { delete o._g; }); m.entities = P.concat(th).filter((o) => o.x >= 0 && o.y >= 0 && o.x + (o.w || 30) <= m.width && o.y + (o.h || 30) <= m.height);
        m.edges = (old.edges || []).map((e) => { const c = at[e.to]; if (c === undefined) return Object.assign({}, e); const h = Math.round((e.b - e.a) / 2); return Object.assign({}, e, { a: c - h, b: c + h }); }); m.c11 = 1; return m;   // c11: os retoques do mapa velho (mapfix.js) não valem aqui
    }
    const start = (id, old, W, H, spawn, warn) => { const m = Object.assign({}, old, { width: W, height: H, spawn }), T = Towns.Town(Towns.IDX[id], id, m, old.entities.filter(Boolean), warn); return { m, T }; };
    window.Obra = { spline, cells, flush, way, ell, lot, lamps, wave, sea, move, moveSet, grove, wall, gate, finish, start, DOOR, ST, DOORX };

    /* ============================ TROCA DA CIDADE ============================ */
    const SOFT = new Set(['ground_item', 'fishing_spot', 'farm_plot', 'rift_gate', 'rift_next', 'portal', 'house_door', 'fire', 'paint', 'enemy', 'npc']), HOMES = ['cottage', 'townhouse', 'stone_house', 'cabin', 'longhouse', 'manor'];
    const mid = (o) => o.x + (o.w || 30) / 2, needs = (id, m) => !!(PLANS[id] && m && Array.isArray(m.entities) && m.c9 === 2 && !m.c9x && !m.c9y);
    const boxes = (m) => m.entities.filter((o) => o && o.active !== false && (o.type === 'paint' ? o.color === WET : !SOFT.has(o.type) && !(o.type === 'decor' && !(CATALOG.DECOR[o.kind] || {}).solid))).map((o) => (o.type === 'paint' ? o : getHitbox(o))).filter(Boolean);
    /* lugar livre mais perto de x, y (pés de quem fica ali) */
    function spot(m, x, y, solid, min) {
        const ok = (a, b) => a > 40 && b > 60 && a < m.width - 40 && b < m.height - 40 && !solid.some((h) => a + 24 > h.x && a - 24 < h.x + h.w && b + 14 > h.y && b - 34 < h.y + h.h);
        for (let r = min || 0; r < 900; r += 20) for (let k = 0; k < (r ? 16 : 1); k++) { const a = Math.round(x + Math.cos(k / 16 * 6.283) * r), b = Math.round(y + Math.sin(k / 16 * 6.283) * r); if (ok(a, b)) return { x: a, y: b }; }
        return { x: m.spawn.x, y: m.spawn.y };
    }
    /* o que não foi o jogo que fez e tem de continuar existindo */
    function carry(id, old, m, warn) {
        const fx = m.width / old.width, fy = m.height / old.height, solid = boxes(m), have = new Set(m.entities.map((o) => String(o.id))); let gone = 0; const used = new Set();
        old.entities.forEach((q) => {
            if (!q || have.has(String(q.id)) && q.type !== 'ground_item') return; const o = Object.assign({}, q), to = (min) => spot(m, mid(o) * fx, (o.y + (o.h || 30)) * fy, solid, min), set = (p) => { o.x = Math.round(p.x - (o.w || 30) / 2); o.y = Math.round(p.y - (o.h || 30)); };
            if (o.type === 'house_door') {
                const free = m.entities.filter((h) => h.type === 'house' && !h.sign && HOMES.includes(h.style) && !used.has(h)).sort((a, b) => Math.hypot(mid(a) - mid(o) * fx, a.y + a.h - o.y * fy) - Math.hypot(mid(b) - mid(o) * fx, b.y + b.h - o.y * fy))[0];
                if (free) { used.add(free); o.x = Math.round(DOORX(free) - (o.w || 44) / 2); o.y = Math.round(free.y + free.h - (o.h || 44)); } else { set(to()); warn.push(id + ': porta de casa sem casa livre'); }
                m.entities.push(o); return;
            }
            if (o.type === 'ground_item') { if (have.has(String(o.id))) { let n = 2199000; while (have.has(String(n))) n++; o.id = n; have.add(String(n)); } set(to()); m.entities.push(o); return; }
            if (Towns.generated(id, o)) return;
            if (o.type === 'portal') { if (/^(k|l|tv)_/.test(String(o.id)) || o.look === 'shop') return; set(to()); m.entities.push(o); return; }   // porta de loja e de castelo: quem cuida dela põe de novo
            if (o.type === 'npc') { if (m.entities.some((p) => p.type === 'npc' && p.name === o.name && p.dbKey === o.dbKey)) return; delete o.walk; delete o.homeX; delete o.homeY; set(to()); m.entities.push(o); return; }
            if (!/^(c\d+|gw|k|l|tv|pk|nm\d*)_/.test(String(o.id))) gone++;   // esses são retoques do próprio jogo no mapa velho, não peça posta à mão
        });
        return gone;
    }
    /* quem chega de fora: os vizinhos passam a dar no portão novo, e as saídas de casa, base e afins dão na praça */
    function arrivals(id, maps, old, m) {
        const solid = boxes(m), was = old.spawn || { x: old.width / 2, y: old.height / 2 };
        (m.edges || []).forEach((e) => ((maps[e.to] && maps[e.to].edges) || []).forEach((f) => { const o = (old.edges || []).find((q) => q.id === e.id); if (f.id === e.id || (o && f.to === id && f.td === e.d && Math.abs(f.ta - o.a) < 60)) {   /* passagem de pacote tem outro id na volta */ f.ta = e.a; f.tb = e.b; } }));
        Object.keys(maps).forEach((k) => ((maps[k] && maps[k].entities) || []).forEach((o) => { if (!o || o.destMap !== id || !isFinite(o.destX) || !isFinite(o.destY)) return; const p = Math.hypot(o.destX - was.x, o.destY - was.y) < 260 ? m.spawn : spot(m, o.destX * m.width / old.width, o.destY * m.height / old.height, solid); o.destX = p.x; o.destY = p.y; }));
    }
    /* cidade é lugar seguro: os bichos bravos que andavam dentro dela mudam para o mapa vizinho que a planta escolheu, longe da entrada */
    const WILD = /^(slime|goblin|orc|wolf|rat|snake|boar|spider|skeleton|zombie|bandit|dire_wolf|venom_spider|forest_wisp|ent_|urso|raposa|deer|rabbit)/;
    function wildOut(id, maps, old, P) {
        const m = maps[P.wild]; if (!m || !Array.isArray(m.entities)) return 0; const solid = boxes(m), have = new Set(m.entities.map((o) => o && String(o.id))), E = (m.edges || []).map((e) => ({ x: e.d === 'w' ? 0 : e.d === 'e' ? m.width : (e.a + e.b) / 2, y: e.d === 'n' ? 0 : e.d === 's' ? m.height : (e.a + e.b) / 2 })); let n = 0;
        const list = old.entities.filter((o) => o && o.type === 'enemy' && o.active !== false && WILD.test(o.dbKey || '') && !have.has(String(o.id))), far = (x, y) => E.every((e) => Math.hypot(e.x - x, e.y - y) > 330);
        list.forEach((q, i) => { let p = null; for (let k = 0; k < 40 && !p; k++) { const a = (i * 7 + k * 5) % 40 / 40, b = (i * 11 + k * 3) % 23 / 23, s = spot(m, 160 + a * (m.width - 320), 200 + b * (m.height - 400), solid); if (far(s.x, s.y) && s.x > 100 && s.x < m.width - 100) p = s; } if (!p) return; const o = Object.assign({}, q, { x: Math.round(p.x - (q.w || 30) / 2), y: Math.round(p.y - (q.h || 30)), hp: q.maxHp || q.hp }); ['homeX', 'homeY', 'walk'].forEach((k) => delete o[k]); m.entities.push(o); n++; });
        return n;
    }
    /* maps: mundo. Devolve as cidades trocadas; uma que dê erro fica como estava */
    function apply(maps, warn) {
        warn = warn || []; const done = [];
        Object.keys(PLANS).forEach((id) => {
            const old = maps[id]; if (!needs(id, old)) return; const P = PLANS[id];
            try {
                const m = P.build(old, warn), gone = carry(id, old, m, warn); ['c10', 'c12', 'c13', 'ed'].forEach((k) => delete m[k]); m.c9 = VER;
                maps[id] = m; arrivals(id, maps, old, m); const wild = P.wild ? wildOut(id, maps, old, P) : 0; done.push({ id, n: m.entities.length, gone, wild });
            } catch (e) { console.error('[planta] ' + id, e); warn.push(id + ': ' + e.message); maps[id] = old; }
        });
        return done;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined' || !Object.keys(PLANS).some((id) => needs(id, gameMaps[id]))) return null; running = true;
        const snap = {}; Object.keys(gameMaps).forEach((k) => { const m = gameMaps[k]; if (PLANS[k] || Object.keys(PLANS).some((id) => PLANS[id].wild === k || (m.edges || []).some((e) => e.to === id) || (m.entities || []).some((o) => o && o.destMap === id))) snap[k] = JSON.stringify(m); });
        try {
            const warn = [], done = apply(gameMaps, warn); if (warn.length) console.warn('[planta]', warn.join(' | ')); if (!done.length) return done;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { Object.keys(snap).forEach((k) => { gameMaps[k] = JSON.parse(snap[k]); }); console.warn('[planta] o servidor não aceitou; a cidade ficou como estava'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { }
            const lost = done.reduce((n, d) => n + d.gone, 0); try { setActionText('Cidade nova: ' + done.map((d) => gameMaps[d.id].name).join(', ') + (lost ? '. ' + lost + ' peça(s) suas da cidade velha ficaram na cópia do mundo' : ''), '#2ecc71'); } catch (e) { }
            return done;
        } finally { running = false; }
    }
    const PA = window.PackAuto; if (PA && PA.run && !PA.run._planta) { const op = PA.run; PA.run = async function () {   // logo depois das cidades e antes do castelo, das lojas, dos biomas e das emendas, que se ajeitam à planta
        window._worldHold = (window._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[planta]', e); } finally { window._worldHold--; } }
    }; PA.run._towns = PA.run._planta = true; }
    window.CityPlan = { VER, PLANS, needs, carry, apply, run, spot, boxes };
})();
