/* ============================================================
   MiniScape 2D - O QUE SE VÊ ALÉM DA BORDA DO MAPA
   Onde a câmera passa da borda (câmera inclinada, ou mapa mais estreito que a tela) não fica mais o fundo preto:
   • Lado com passagem: o mapa vizinho de verdade, emendado na junção (as duas aberturas da estrada se encontram; veja m.edges em edges.js).
     No canto dele aparece também o vizinho do vizinho, no lugar certo: de longe o mundo é um mapa só.
   • Resto da borda: o terreno do lugar continua. Rio, mar e chão pintado que chegam à borda seguem para fora, e a mata da beirada vira floresta fechada
     (mapa "de fora", montado por artworld.js com m.out). Não é espelho: nada do que está dentro se repete do outro lado.
   Tudo clareado por uma névoa do lugar, mais forte quanto mais longe: serve de cenário e mostra onde o mapa acaba.
   É só desenho: não entra em clique, colisão, combate, minimapa nem no mundo salvo, e nunca mostra jogador, monstro, morador, item no chão ou
   plaquinha de dono do outro mapa. Casas por dentro, castelos e masmorras (que não têm passagem a pé) continuam escuros: ali é parede.
   Perto de uma passagem, a cena do outro lado já fica pronta (ahead): quem atravessa não vê o cenário se montando.
   Não pesa: cada pedaço do chão de fora (512 px) é montado uma vez, fora do quadro (groundwork.js), e guardado na metade do tamanho (o pixel da
   arte tem 2 px do mundo: nada se perde); cada árvore ou casa de fora vira uma figura pronta. Por quadro é só copiar o que aparece.
   API: on(mapa) · frame(mapa, área) antes de desenhar · ground(ctx, área) embaixo do chão do mapa · queue(fila, área) peças em pé · step(ms) adianta
   ============================================================ */
(function (root) {
    'use strict';
    const TS = 512, HALF = TS / 2, CELL = 16, N = TS / CELL, REACH = 560, AHEAD = 220, KEEP = 3, TILES = 64, BLEND = 80;
    const max = Math.max, min = Math.min, floor = Math.floor, rnd = Math.round, clamp = (v, a, b) => max(a, min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - floor(n); };
    const vn = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
    const rgb = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [74, 107, 45]), mix = (a, b, k) => a.map((v, i) => rnd(v + (b[i] - v) * k)), css = (c, a) => 'rgba(' + c.join(',') + ',' + a.toFixed(3) + ')';
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const maps = () => (typeof gameMaps !== 'undefined' ? gameMaps : {}), size = (m) => [m.width || 800, m.height || 600];
    const inside = (m) => !m || m.isHome || m.env === 'home' || m.env === 'castle' || m.id === 'casa' || m.id === 'fenda';
    /* mapa a céu aberto, ou com passagem a pé (mina, covil e as terras sombrias): tem o que mostrar em volta */
    const on = (m) => !inside(m) && ((Array.isArray(m.edges) && m.edges.length > 0) || !root.Env || !Env.mapKind || Env.mapKind(m) === 'open');

    /* ---------- quem fica de cada lado: { id, m, d: lado, dx, dy: onde cai o canto dele no nosso mapa } ---------- */
    const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
    function around(m) {
        const G = maps(), [W, H] = size(m), L = [], add = (id, d, at) => {
            const q = G[id]; if (!q || q === m || inside(q)) return; if (!q.id) q.id = id; const [w, h] = size(q), even = (v) => rnd(v / 2) * 2;   // par: os pixels da arte (2 px do mundo) dos dois mapas caem na mesma grade
            L.push({ id, m: q, d, dx: d === 'w' ? -w : d === 'e' ? W : even(at(W, w)), dy: d === 'n' ? -h : d === 's' ? H : even(at(H, h)), w, h });
        };
        if (Array.isArray(m.edges)) m.edges.forEach((e) => { if (e && OPP[e.d] === e.td) add(e.to, e.d, () => (e.a + e.b - e.ta - e.tb) / 2); });
        else if (Number.isInteger(m.gridX) && Number.isInteger(m.gridY)) {   // mapa feito no Dev, sem aberturas: vale a grade antiga, meio com meio
            const S = { '1,0': 'e', '-1,0': 'w', '0,1': 's', '0,-1': 'n' }; Object.keys(G).forEach((k) => { const q = G[k]; if (!q || q === m || Array.isArray(q.edges) || !Number.isInteger(q.gridX) || !on(q)) return; const d = S[(q.gridX - m.gridX) + ',' + (q.gridY - m.gridY)]; if (d) add(k, d, (a, b) => (a - b) / 2); });
        }
        return L;
    }
    function ring(m) {
        /* cantos: os vizinhos dos vizinhos que caem perto da nossa borda, sem passar por cima de nós. Entram primeiro na lista: o vizinho direto fica por cima */
        const G = maps(), [W, H] = size(m), L = around(m), far = []; for (const p of L) for (const e of Array.isArray(p.m.edges) ? p.m.edges : []) {
            const q = e && OPP[e.d] === e.td && G[e.to]; if (!q || q === m || inside(q) || L.some((o) => o.m === q) || far.some((o) => o.m === q)) continue; if (!q.id) q.id = e.to; const [w, h] = size(q), t = rnd((e.a + e.b - e.ta - e.tb) / 4) * 2;
            const dx = p.dx + (e.d === 'w' ? -w : e.d === 'e' ? p.w : t), dy = p.dy + (e.d === 'n' ? -h : e.d === 's' ? p.h : t); if (dx > W + REACH || dy > H + REACH || dx + w < -REACH || dy + h < -REACH) continue;
            if (min(W, dx + w) - max(0, dx) > 8 && min(H, dy + h) - max(0, dy) > 8) continue; const o = { id: q.id, m: q, far: true, via: p, side: e.d, dx, dy, w, h }; far.push(o); (p.join || (p.join = [])).push(o);
        }
        return far.concat(L);
    }

    /* ---------- cena de um mapa ---------- */
    /* os blocos de chão montados servem a todas as cenas: quem passa a divisa encontra prontos os que já via do outro lado */
    const tiles = new Map(), gens = new Map(), nameOf = (s, m) => { let k = s.names.get(m); if (!k) { const t = sigOf(m) + (root.Biomes ? Biomes.sig(m) : ''); let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; s.names.set(m, k = (m.out ? '~' : '') + m.id + '#' + h); } return k; };
    const scenes = new Map(); let S = null, V = null, tilted = false, frameNo = 0;
    const sigOf = (m) => { let s = 0, n = 0; for (const o of m.entities || []) if (o && o.type === 'paint') { s += o.x * 3 + o.y * 7 + (o.w || 0) * 5 + (o.h || 0) * 11 + (o.color ? o.color.charCodeAt(1) + o.color.charCodeAt(3) * 3 : 0); n++; } return [n, s, m.color, m.width, m.height, m.c12, m.c13, (m.edges || []).map((e) => e && e.d + e.a + e.to + e.ta).join()].join('|'); };
    function drop(s) { s.chunks.forEach((c) => { if (c.c) c.c.width = c.c.height = 0; c.s = null; }); s.dead = true; }
    function scene(m) {
        const sig = sigOf(m), near = ring(m), key = sig + near.map((p) => p.id + (p.d || p.side) + p.dx + ',' + p.dy + sigOf(p.m)).join('/'); let s = scenes.get(m.id);
        if (s && s.m === m && s.key === key) { scenes.delete(m.id); scenes.set(m.id, s); s.seen = performance.now(); return s; }
        if (s) { drop(s); scenes.delete(m.id); } const [W, H] = size(m), base = rgb(m.color);
        s = { m, key, W, H, near, fora: outer(m), chunks: new Map(), names: new Map(), tiles, list: null, seen: performance.now(), mist: mist(m, base), dead: false };
        scenes.set(m.id, s); while (scenes.size > KEEP) { const k = scenes.keys().next().value; drop(scenes.get(k)); scenes.delete(k); } return s;
    }
    /* o mapa "de fora": a cor e a mistura de biomas dele, e só as pinturas que chegam à borda, compridas para fora. Mesmas coordenadas: o desenho emenda sem costura */
    function outer(m) {
        const [W, H] = size(m), X = 2400, E = []; for (const o of m.entities || []) {
            if (!o || o.type !== 'paint') continue; const w = o.w || 40, h = o.h || 40; if (w < 8 || h < 8) continue; const G = o.color === '#3498db' ? 36 : 2, l = o.x <= G, t = o.y <= G, r = o.x + w >= W - G, b = o.y + h >= H - G; if (!l && !t && !r && !b) continue;
            const x = l ? -X : o.x, y = t ? -X : o.y; E.push({ id: o.id, type: 'paint', color: o.color, x, y, w: (r ? W + X : o.x + w) - x, h: (b ? H + X : o.y + h) - y });
        }
        const r = {}; for (const k in m) if (k !== 'entities' && k.charAt(0) !== '_') r[k] = m[k]; r.out = 1; r.entities = E; return r;
    }
    /* o que há pintado em (x, y) lá fora: 'w' água, 'p' outra pintura, '' chão livre */
    const outAt = (s, x, y) => { let k = ''; for (const o of s.fora.entities) if (x > o.x - 14 && x < o.x + o.w + 14 && y > o.y - 10 && y < o.y + o.h + 14) k = o.color === '#3498db' ? (k === 'p' ? 'p' : 'w') : min(o.w, o.h) <= 150 ? 'p' : k; return k; };
    /* a névoa tem a cor do lugar: clara no campo e na neve, de poeira no deserto, escura onde o chão já é escuro */
    function mist(m, c) { const l = (max(...c) + min(...c)) / 510; return l < 0.27 ? mix(c, [92, 96, 112], 0.5) : mix(c, [222, 232, 236], 0.62); }
    const haze = (d) => 0.17 * smooth(0, 150, d) + 0.6 * smooth(90, 640, d);   // começa do zero: a linha da divisa não aparece
    const out = (s, x, y) => Math.hypot(max(0, -x, x - s.W), max(0, -y, y - s.H));

    /* quanto de cada vizinho aparece no ponto (x, y) de fora: 1 na frente dele, sumindo aos poucos onde o mapa dele acaba; no canto entre dois, metade de cada */
    const past = (s, p, x, y) => (p.d === 'w' ? -x : p.d === 'e' ? x - s.W : p.d === 'n' ? -y : y - s.H);
    function shares(s, x, y) {
        const r = [], j = (vn(x / 46, y / 46) - 0.5) * 70; for (const p of s.near) {
            if (p.far) { r.push(corner(s, p, x, y, j)); continue; } const f = past(s, p, x, y); if (f < -CELL * 2) { r.push(0); continue; } const hz = p.d === 'w' || p.d === 'e', a = hz ? y - p.dy : x - p.dx, len = hz ? p.h : p.w, deep = (hz ? p.w : p.h) - f;
            let lo = a, hi = len - a; if (p.join) for (const q of p.join) { const k = hz ? min(x - q.dx, q.dx + q.w - x) : min(y - q.dy, q.dy + q.h - y); if (q.side === 'n' || q.side === 'w') { if (hz === (q.side === 'n')) lo = max(lo, k); } else if (hz === (q.side === 's')) hi = max(hi, k); }   // onde ele encosta no vizinho dele não some
            r.push(smooth(0, BLEND, min(lo, hi) + j) * smooth(0, BLEND, deep));
        }
        for (let k = 1; k < r.length; k++) for (let i = 0; i < k; i++) if (r[k] > 0 && r[i] > 0 && !s.near[i].far && !s.near[k].far) r[k] *= clamp(0.5 + (past(s, s.near[k], x, y) - past(s, s.near[i], x, y) + j) / 90, 0, 1);
        return r;
    }
    function corner(s, p, x, y, j) {   // vizinho do vizinho: inteiro no meio, some nas bordas soltas dele e perto de nós
        const v = p.via, k = p.side === 'e' || p.side === 'w' ? min(y - v.dy, v.dy + v.h - y) : min(x - v.dx, v.dx + v.w - x); let l = x - p.dx, r = p.dx + p.w - x, t = y - p.dy, b = p.dy + p.h - y; if (min(l, r, t, b) < -CELL * 2) return 0;
        if (p.side === 'e') l = max(l, k); else if (p.side === 'w') r = max(r, k); else if (p.side === 's') t = max(t, k); else b = max(b, k); return smooth(0, BLEND, min(l, r, t, b) + j) * smooth(0, 110, out(s, x, y));
    }
    const owner = (s, x, y) => { const r = shares(s, x, y); for (let k = r.length - 1; k >= 0; k--) if (r[k] > 0.5) return s.near[k]; return null; };

    /* ---------- peças de fora ---------- */
    const NATURE = new Set(['bush', 'boulder', 'cactus', 'deadtree', 'palm', 'stump', 'reeds', 'mushrooms', 'icespire', 'bones', 'flowers', 'crystal', 'lily', 'hedge', 'lava']);
    const STAND = new Set(['tree', 'house', 'decor', 'bank', 'furnace', 'anvil', 'cauldron']), isRock = (o) => typeof o.type === 'string' && o.type.startsWith('rock');
    const shown = (o) => o && (STAND.has(o.type) || isRock(o)) && !o.hf && !o.shy && !(o.active === false && o.type !== 'tree' && !isRock(o)) && !(root.FarmGround && FarmGround.is(o));
    const grow = (o) => o.type === 'tree' || (o.type === 'decor' && NATURE.has(o.kind));
    /* o mato de fora, onde não há vizinho: as mesmas espécies da nossa beirada, na mesma quantidade. Beirada de mata continua em floresta fechada, com o
       desenho dos bosques de mapseam.js; em volta de cidade murada, o que nasce no bioma do lugar */
    function wild(s, put, low) {
        const { m, W, H } = s, A = 66, B = 58, SM = root.MapSeam, T = {}; for (const d of ['n', 's', 'w', 'e']) {
            const hz = d === 'w' || d === 'e', L = (m.entities || []).filter((o) => { if (!shown(o) || !grow(o) || o.kind === 'lava' || o.kind === 'hedge') return false; const x = o.x + (o.w || 76) / 2, y = o.y + (o.h || 96); return (d === 'w' ? x : d === 'e' ? W - x : d === 'n' ? y : H - y) < 300; });
            T[d] = { L, big: L.filter((o) => o.type === 'tree').length / ((hz ? H : W) * 300 / (A * B)), all: L.length / ((hz ? H : W) * 300 / (A * B)), F: SM && SM.field(m, maps(), d) };
        }
        for (let j = floor(-REACH / B); j * B < H + REACH; j++) for (let i = floor(-REACH / A); i * A < W + REACH; i++) {
            const r = (k) => h2(i * 1.37 + k * 3.1 + W, j * 0.73 + k + H), x = (i + (j & 1) * 0.5 + 0.5) * A + (r(1) - 0.5) * 44, y = (j + 0.5) * B + (r(2) - 0.5) * 38; const ox = max(-x, x - W), oy = max(-y, y - H); if (ox <= 6 && oy <= 2) continue;
            const d = ox > oy ? (x < 0 ? 'w' : 'e') : y < 0 ? 'n' : 's', t = T[d], hz = d === 'w' || d === 'e'; if (owner(s, x, y) || outAt(s, x, y)) continue; if (d === 's' && y < H + 130) { if (r(3) < 0.5) low({ x: clamp(x, 0, W), y: H - 60 }, x, r); continue; }
            const thick = t.big > 0.14, g = thick && t.F ? t.F(hz ? y : x, -max(ox, oy)).g + 0.3 : 0; if (thick ? g < 0.51 || r(3) > 0.9 : r(3) > (t.L.length > 7 ? min(0.4, t.all * 1.1) : 0.16)) continue;
            let o = null; if (t.L.length > 7) { const P = thick ? t.L.filter((q) => q.type === 'tree') : t.L; let k = 1e9; for (let c = 0; c < 4; c++) { const q = P[floor(r(5 + c) * P.length)], e = Math.abs(hz ? q.y - y : q.x - x); if (e < k) { k = e; o = q; } } o = Object.assign({}, o, { id: floor(r(9) * 9e5) + 1, active: true }); }
            else if (root.Biomes && Biomes.nativeAt) { const b = Biomes.nativeAt(m, clamp(x, 0, W), clamp(y, 0, H)), K = r(5) < 0.55 ? b.tall : b.low; if (!K.length) continue; o = Biomes.become({ id: floor(r(9) * 9e5) + 1, x: 0, y: 0, w: 40, h: 40, active: true }, K[floor(r(6) * K.length)]); if (o.kind === 'boulder') o.tone = b.tone; }
            if (!o) continue; o.x = rnd(x - (o.w || 76) / 2); o.y = rnd(y - (o.h || 96)); if (ox > 0 && oy < 0 && (x < 0 ? o.x + (o.w || 76) * 0.6 > 0 : o.x + (o.w || 76) * 0.4 < W)) continue; put(o, m, o.x, o.y);
        }
    }
    /* lista única, feita uma vez: { o, src: mapa de origem, x, y, w, h: onde fica no nosso mapa, d: distância da borda } */
    function pieces(s) {
        const L = [], put = (o, src, x, y) => {
            const w = o.w || (o.type === 'tree' ? 76 : 30), h = o.h || (o.type === 'tree' ? 96 : 30), fx = x + w / 2, fy = y + h, d = out(s, fx, fy); if (d > REACH || d <= 0) return;
            if (fy > s.H && fx > -20 && fx < s.W + 20 && y - 34 < s.H) return;   // embaixo: nada alto o bastante para tapar quem anda na beira do mapa
            const flat = typeof isFlat === 'function' && isFlat(o); L.push({ o, src, x, y, w, h, d, flat, wall: !!(root.TiltWalls && TiltWalls.is(o)), c: null, t: 0, bad: 0, q: null });
        };
        /* logo abaixo da borda não cabe árvore (taparia quem anda na beira): entra um arbusto do lugar */
        const low = (o, X, r) => { let Y = 0; if (!root.Biomes || !Biomes.nativeAt) return; const K = Biomes.nativeAt(s.m, o.x, o.y).low.filter((k) => !/flowers|mushrooms|bones/.test(k)); if (!K.length || r(4) > 0.8) return; const n = Biomes.become({ id: floor(r(5) * 9e5) + 1, x: 0, y: 0, w: 40, h: 40, active: true }, K[floor(r(6) * K.length)]); Y = s.H + 44 + r(7) * 80; n.x = rnd(X - n.w / 2); n.y = rnd(Y - n.h); if (outAt(s, X, Y)) return; put(n, s.m, n.x, n.y); };
        for (const p of s.near) for (const o of p.m.entities || []) { if (!shown(o)) continue; const x = o.x + p.dx, y = o.y + p.dy; if (owner(s, x + (o.w || 30) / 2, y + (o.h || 30)) === p) put(o, p.m, x, y); }
        wild(s, put, low); return L.sort((a, b) => a.y + a.h - b.y - b.h);
    }

    /* desenhar uma peça de outro mapa: os módulos que leem o chão em volta passam a olhar para o mapa dela, só durante fn */
    const ctxs = new Map();
    function within(src, fn) {
        if (src === gameMaps[currentMap]) return fn(); const was = currentMap, k = ctxs.get(src) || {}, NG = root.NatGroup, RT = root.Rooted; const a = NG && NG._swap(k.ng), b = RT && RT._swap(k.rt);
        currentMap = src.id; try { const now = performance.now(); if (NG && !(now - k.t < 3000)) { k.t = now; NG.frame(src, []); } if (RT) RT._sync(); return fn(); } finally { currentMap = was; if (NG) k.ng = NG._swap(a); if (RT) k.rt = RT._swap(b); ctxs.set(src, k); if (ctxs.size > 6) ctxs.delete(ctxs.keys().next().value); }
    }
    let dry = null; const scrap = () => { if (!dry) { dry = canvas(1, 1).getContext('2d'); } return dry; };
    const budget = () => root.PX && PX.budget;
    /* desenha a peça no lugar de origem dela, em g; false = o tempo deste quadro acabou no meio (falta alguma figura) */
    function paint(g, e) {
        const b = budget(), m0 = b ? b.miss : 0; g.save(); let ok = true; try { if (root.Rooted && !Rooted.prep(e.o)) ok = false; else renderEntity(g, e.o.active === false ? Object.assign({}, e.o, { active: true }) : e.o, true); } catch (er) { ok = false; e.bad++; } g.restore();
        return ok && !(b && b.miss !== m0);
    }
    const PAD = { tree: [26, 44, 26, 12], house: [30, 46, 30, 16], '': [14, 34, 14, 12] };
    function bake(s, e) {   // figura pronta da peça, já com a névoa da distância dela
        const p = PAD[e.o.type] || PAD['']; return within(e.src, () => {
            if (!paint(scrap(), e)) return e.bad > 3 ? ((e.dead = true), true) : false;
            const c = canvas(Math.ceil(e.w + p[0] + p[2]), Math.ceil(e.h + p[1] + p[3])), g = c.getContext('2d'); g.translate(p[0] - rnd(e.o.x), p[1] - rnd(e.o.y));
            if (root.Rooted) { const n = canvas(1, 1).getContext('2d'); Rooted.ground(n, { x: e.o.x - 200, y: e.o.y - 200, w: 600, h: 600 }, [e.o]); }   // assim a sombra redonda não sai na figura: ela já está no chão
            if (!paint(g, e)) return false; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(s.mist, haze(e.d)); g.fillRect(0, 0, c.width, c.height);
            e.c = root.Atlas ? Atlas.still(c) : c; e.px = p; e.t = performance.now(); return true;
        });
    }

    /* ---------- chão de fora ---------- */
    /* blocos prontos dos mapas em volta (e do nosso mapa de fora), pedidos ao segundo plano só quando ele está à toa */
    function tile(s, m, tx, ty) {
        const [w, h] = size(m); if (m.out ? false : tx < 0 || ty < 0 || tx * TS >= w || ty * TS >= h) return null; const k = nameOf(s, m) + ':' + tx + ',' + ty; let t = tiles.get(k); if (!t) { t = { k, m, tx, ty, c: null, asked: 0, at: frameNo }; tiles.set(k, t); } t.at = frameNo; return t;
    }
    let flying = [];
    function half(t, im) { const c = canvas(Math.ceil(im.width / 2), Math.ceil(im.height / 2)), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, im.width, im.height, 0, 0, im.width / 2, im.height / 2); t.c = c; }
    function ask(s, t) {
        const GW = root.GroundWork, had = !t.c && !t.m.out && Art.groundPeek(t.m, t.tx, t.ty); if (had) return half(t, had); if (t.c || t.asked || !GW || !GW.on || flying.length > 1 || !GW.idle() || (Art.groundWaiting && Art.groundWaiting())) return; if (Art.groundListen) Art.groundListen(); if (t.m === s.m) { Art.groundAsk(t.m, t.tx, t.ty); return; }
        const gk = nameOf(s, t.m); let g = gens.get(gk); if (!g) { g = GW.map(t.m, t.m.id); gens.set(gk, g); if (gens.size > 24) gens.delete(gens.keys().next().value); } t.asked = performance.now(); flying.push({ g, t, gk }); GW.tile(g, t.tx, t.ty);
    }
    /* bloco chegou (artworld.js entrega aqui primeiro); true = era nosso */
    function take(gen, tx, ty, im) {
        const i = flying.findIndex((f) => f.g === gen && f.t.tx === tx && f.t.ty === ty); if (i < 0) return false; const f = flying.splice(i, 1)[0]; if (!im) { f.t.asked = 0; gens.delete(f.gk); return true; }
        half(f.t, im); im.close(); return true;
    }
    /* pedaços do chão que entram no bloco (cx, cy) de fora: [mapa, fx, ox, fy, oy] = x do nosso mundo é fx * x do mapa + ox */
    function sources(s, c) {
        const { cx, cy } = c, x0 = cx * TS, y0 = cy * TS, x1 = x0 + TS, y1 = y0 + TS, r = [], cell = c.cell = [], use = s.near.map(() => false); let bare = false;
        for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) { const x = x0 + (i + 0.5) * CELL, y = y0 + (j + 0.5) * CELL, v = shares(s, x, y), d = out(s, x, y); cell.push([v, d]); if (d <= 0) continue; let top = 0; v.forEach((q, k) => { if (q > 0.02) use[k] = true; top = max(top, q); }); if (top < 0.985) bare = true; }   // só entra (e só é montado) o mapa que aparece neste bloco
        if (bare) r.push({ m: s.fora, fx: 1, ox: 0, fy: 1, oy: 0, l: x0, t: y0, w: TS, h: TS, k: -1 });
        s.near.forEach((p, k) => { if (!use[k]) return; const l = max(x0, p.dx), t = max(y0, p.dy), w = min(x1, p.dx + p.w) - l, h = min(y1, p.dy + p.h) - t; if (w > 0 && h > 0) r.push({ m: p.m, fx: 1, ox: p.dx, fy: 1, oy: p.dy, l, t, w, h, k }); });
        return r;
    }
    function tilesOf(s, q) {
        const a = [(q.l - q.ox) * q.fx, (q.l + q.w - q.ox) * q.fx], b = [(q.t - q.oy) * q.fy, (q.t + q.h - q.oy) * q.fy], r = [];
        for (let ty = floor(min(...b) / TS); ty <= floor((max(...b) - 1) / TS); ty++) for (let tx = floor(min(...a) / TS); tx <= floor((max(...a) - 1) / TS); tx++) { const t = tile(s, q.m, tx, ty); if (t) r.push(t); } return r;
    }
    let lay = null, msk = null;
    function compose(s, c) {   // tudo chegou: junta as camadas num bloco só
        const x0 = c.cx * TS, y0 = c.cy * TS, cv = canvas(HALF, HALF), g = cv.getContext('2d'); if (!lay) { lay = canvas(HALF, HALF).getContext('2d'); msk = canvas(N + 2, N + 2).getContext('2d'); }
        g.fillStyle = s.m.color || '#4a6b2d'; g.fillRect(0, 0, HALF, HALF); const cell = c.cell; c.cell = null;
        const mask = (t, fn, col) => { const im = msk.createImageData(N + 2, N + 2); cell.forEach((v, i) => { im.data[i * 4] = col[0]; im.data[i * 4 + 1] = col[1]; im.data[i * 4 + 2] = col[2]; im.data[i * 4 + 3] = rnd(255 * fn(v)); }); msk.putImageData(im, 0, 0); t.imageSmoothingEnabled = true; const z = CELL / 2; t.drawImage(msk.canvas, -z, -z, (N + 2) * z, (N + 2) * z); };
        const put = (t, q) => { t.save(); t.imageSmoothingEnabled = false; t.beginPath(); t.rect((q.l - x0) / 2, (q.t - y0) / 2, q.w / 2, q.h / 2); t.clip(); t.setTransform(q.fx, 0, 0, q.fy, (q.ox - x0) / 2, (q.oy - y0) / 2); for (const n of tilesOf(s, q)) if (n.c) t.drawImage(n.c, n.tx * HALF, n.ty * HALF); t.restore(); };
        for (const q of c.src) {
            if (q.k < 0) { put(g, q); continue; } if (!cell.some((v) => v[0][q.k] > 0.02)) continue;
            lay.setTransform(1, 0, 0, 1, 0, 0); lay.globalCompositeOperation = 'source-over'; lay.clearRect(0, 0, HALF, HALF); put(lay, q); lay.globalCompositeOperation = 'destination-in'; mask(lay, (v) => v[0][q.k], [0, 0, 0]); g.drawImage(lay.canvas, 0, 0);
        }
        /* o que é rente ao chão entra no próprio bloco: sombras, raízes, buraco dos minérios, flores, ossos */
        const by = new Map(); c.L.forEach((e) => { if (!by.has(e.src)) by.set(e.src, []); by.get(e.src).push(e); });
        by.forEach((L, src) => within(src, () => {
            for (const e of L) { const dx = e.x - e.o.x, dy = e.y - e.o.y, A = { x: e.o.x - 160, y: e.o.y - 160, w: e.w + 320, h: e.h + 320 }; g.save(); g.setTransform(0.5, 0, 0, 0.5, rnd((dx - x0) / 2), rnd((dy - y0) / 2)); if (root.Rooted) Rooted.ground(g, A, [e.o], null, true); g.restore(); }
            const p = s.near.find((q) => q.m === src); if (p && root.NatGroup) { g.save(); g.setTransform(0.5, 0, 0, 0.5, (p.dx - x0) / 2, (p.dy - y0) / 2); NatGroup.ground(g, { x: x0 - p.dx, y: y0 - p.dy, w: TS, h: TS }); g.restore(); }
            for (const e of L) if (e.flat) { g.save(); g.setTransform(0.5, 0, 0, 0.5, rnd((e.x - e.o.x - x0) / 2), rnd((e.y - e.o.y - y0) / 2)); paint(g, e); g.restore(); }
        }));
        mask(g, (v) => haze(v[1]), s.mist); c.src = null; c.c = cv; c.t = performance.now();
    }

    /* enquanto o bloco não chega: rascunho borrado com as cores certas (terra, água, estrada) dos mapas que caem ali, feito na hora; assim o mar não pisca areia na chegada */
    const FLAT = { '#3498db': '#3489c8', '#5c4033': '#7d5636', '#7f8c8d': '#7f8a90', '#27ae60': '#3f8a3c' };
    function draft(s, c) {
        const Z = 16, n = TS / Z, cv = canvas(n, n), g = cv.getContext('2d'), x0 = c.cx * TS, y0 = c.cy * TS, put = (m, dx, dy) => { g.setTransform(1 / Z, 0, 0, 1 / Z, (dx - x0) / Z, (dy - y0) / Z); for (const w of [0, 1]) for (const o of m.entities || []) if (o && o.type === 'paint' && (o.color === '#5c4033' || o.color === '#7f8c8d') === !!w) { g.fillStyle = FLAT[o.color] || o.color || '#888'; g.fillRect(o.x, o.y, o.w || 40, o.h || 40); } };
        g.fillStyle = s.m.color || '#4a6b2d'; g.fillRect(0, 0, n, n); put(s.fora, 0, 0); for (const p of s.near) { if (p.dx > x0 + TS || p.dy > y0 + TS || p.dx + p.w < x0 || p.dy + p.h < y0) continue; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect((p.dx - x0) / Z, (p.dy - y0) / Z, p.w / Z, p.h / Z); g.clip(); g.fillStyle = p.m.color || '#4a6b2d'; g.fillRect(0, 0, n, n); put(p.m, p.dx, p.dy); g.restore(); }
        g.setTransform(1, 0, 0, 1, 0, 0); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = css(s.mist, haze(out(s, x0 + (i + 0.5) * 128, y0 + (j + 0.5) * 128))); g.fillRect(i * n / 4, j * n / 4, n / 4, n / 4); } return cv;
    }

    /* ---------- a cada quadro ---------- */
    let sigT = 0, seenC = [], seenP = [], wantC = [], wantP = [];
    const depth = () => [260, 400, 540][root.Quality ? Quality.level : 2];   // mais longe que isso a névoa já cobre; nos gráficos Médio e Baixo, menos peças
    function frame(m, vw) {
        S = null; if (!on(m)) return; const now = performance.now(), s0 = scenes.get(m.id); V = vw; tilted = !!(root.Tilt && Tilt.on()); frameNo++;
        if (!s0 || s0.m !== m || now - sigT > 2000) { sigT = now; S = scene(m); } else S = s0;
        const s = S; if (!s.list) s.list = pieces(s); seenC.length = seenP.length = wantC.length = wantP.length = 0; const x0 = vw.x, y0 = vw.y, x1 = x0 + vw.w, y1 = y0 + vw.h;
        const a = AHEAD; if (x0 - a >= 0 && y0 - a >= 0 && x1 + a <= s.W && y1 + a <= s.H) return;
        for (let cy = floor((y0 - a) / TS); cy <= floor((y1 + a) / TS); cy++) for (let cx = floor((x0 - a) / TS); cx <= floor((x1 + a) / TS); cx++) {
            const l = cx * TS, t = cy * TS; if (l >= 0 && t >= 0 && l + TS <= s.W && t + TS <= s.H) continue; const see = l < x1 && l + TS > x0 && t < y1 && t + TS > y0, k = cx + ',' + cy; let c = s.chunks.get(k);
            if (!c) { c = { k, cx, cy, c: null, t: 0, src: null, L: null, i: 0 }; s.chunks.set(k, c); } c.at = frameNo; if (see) seenC.push(c); if (!c.c) { c.see = see; wantC.push(c); }
        }
        const deep = depth(); for (const e of s.list) {
            if (e.flat || e.dead || e.d > deep || e.y + e.h + 20 < y0 || e.y - 60 > y1 + a || e.x + e.w + 40 < x0 - a || e.x - 40 > x1 + a) continue;
            const see = e.x + e.w + 30 > x0 && e.x - 30 < x1 && e.y - 60 < y1; if (e.c) { if (see) seenP.push(e); } else if (e.wall && tilted) { if (see) seenP.push(e); } else { e.see = see; wantP.push(e); }
        }
    }
    function ground(g, vw) {
        if (!S || !seenC.length) return; const s = S, now = performance.now(), pre = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        for (const c of seenC) { const x = c.cx * TS, y = c.cy * TS, k = c.c ? min(1, (now - c.t) / 260) : 0; if (k < 1) { if (!c.s) c.s = draft(s, c); g.imageSmoothingEnabled = true; g.drawImage(c.s, x, y, TS, TS); g.imageSmoothingEnabled = false; if (!k) continue; g.globalAlpha = k; } g.drawImage(c.c, x, y, TS, TS); g.globalAlpha = 1; }
        g.imageSmoothingEnabled = pre;
    }
    /* figura de uma peça: em pé no ponto dela. As casas ganham o volume da câmera inclinada, com as laterais também na névoa */
    function show(ctx, e) {
        const k = min(1, (performance.now() - e.t) / 260); if (k < 1) ctx.globalAlpha = k; const TW = root.TiltWalls;
        if (!tilted) { ctx.imageSmoothingEnabled = false; ctx.drawImage(e.c, rnd(e.x) - e.px[0], rnd(e.y) - e.px[1]); return; }
        if (TW && (e.o.type === 'house' || TW.bulk(e.o))) { shifted(e, () => { TW.house(ctx, e.o); }); if (k < 1) ctx.globalAlpha = k; ctx.drawImage(e.c, rnd(e.o.x) - e.px[0], rnd(e.o.y) - e.px[1]); return; }
        Tilt.at(ctx, e.y + e.h); ctx.imageSmoothingEnabled = true; ctx.drawImage(e.c, e.x - e.px[0], e.y - e.px[1]);
    }
    /* contas da câmera inclinada feitas nas coordenadas do mapa de origem */
    function shifted(e, fn) { const T = Tilt.S, o = T.off; T.off = { x: o.x + e.x - e.o.x, y: o.y + e.y - e.o.y }; try { return TiltWalls.far(e.src, css(S.mist, rnd(haze(e.d) * 6) / 6), fn); } finally { T.off = o; } }
    function queue(Q) {
        if (!S) return; for (const e of seenP) {
            if (e.wall && tilted) { const L = []; shifted(e, () => TiltWalls.queue(L, e.o, e.o.y + (e.o.h || 30))); for (const w of L) Q.push({ type: 'w3', sortY: w.sortY + e.y - e.o.y, fn: (g) => shifted(e, () => w.fn(g)) }); continue; }
            if (!e.q) e.q = { type: 'w3', sortY: e.y + e.h, fn: (g) => show(g, e) }; Q.push(e.q);
        }
    }
    /* adianta o que falta, sem passar de ms; o que já aparece vem primeiro. Com tudo pronto, prepara a chegada do mapa vizinho */
    function step(ms) {
        const s = S; if (!s) return; const lim = performance.now() + ms, b = budget(); if (b) { b.used = 0; b.ms = ms; }
        if (wantC.length || wantP.length) work(s, wantC, wantP, lim, b); else ahead(lim, b);
        if (tiles.size > TILES) { const L = [...tiles.values()].filter((t) => t.c && t.at < frameNo - 300).sort((p, q) => p.at - q.at); for (const t of L.slice(0, tiles.size - TILES + 8)) { t.c.width = 0; tiles.delete(t.k); } }
    }
    function work(s, C, P, lim, b) {
        C.sort((p, q) => q.see - p.see);
        for (const c of C) {
            if (!c.src) c.src = sources(s, c); let ready = !!(root.GroundWork && GroundWork.on); for (const q of c.src) for (const t of tilesOf(s, q)) if (!t.c) { ready = false; ask(s, t); } if (!ready) continue;
            if (!c.L) { const x = c.cx * TS, y = c.cy * TS; c.L = s.list.filter((e) => e.x + e.w + 40 > x && e.x - 40 < x + TS && e.y + e.h + 40 > y && e.y + e.h - 50 < y + TS); }
            while (c.i < c.L.length && performance.now() < lim) { const e = c.L[c.i]; let ok = true; within(e.src, () => { ok = (!root.Rooted || Rooted.prep(e.o)) && (!e.flat || paint(scrap(), e)) && !(root.NatGroup && e.src !== s.m && NatGroup.prep(scrap(), e.o, 0) && b && b.used >= b.ms); }); if (!ok && ++e.bad < 40) return; c.i++; }
            if (c.i < c.L.length || performance.now() >= lim) return; compose(s, c); return;   // um bloco por quadro
        }
        P.sort((p, q) => q.see - p.see || p.d - q.d); for (const e of P) { if (performance.now() >= lim) return; if (!bake(s, e)) return; }
    }
    /* perto de uma passagem: a cena do outro lado, vista do ponto de chegada (72 px para dentro, edges.js) */
    let aimT = 0, aimed = null;
    function ahead(lim, b) {
        const now = performance.now(), P = typeof player !== 'undefined' ? player : null; if (!P || !V || (root.Quality && Quality.level < 1)) return;
        if (now - aimT > 400) {
            aimT = now; aimed = null; let best = 460; for (const e of S.m.edges || []) {
                const q = e && maps()[e.to]; if (!q || !on(q)) continue; const hz = e.d === 'e' || e.d === 'w', lat = hz ? P.y : P.x, far = e.d === 'w' ? P.x : e.d === 'e' ? S.W - P.x : e.d === 'n' ? P.y : S.H - P.y, d = Math.hypot(far, max(0, e.a - lat, lat - e.b)); if (d >= best) continue; best = d;
                const [w, h] = size(q), tl = (e.ta + e.tb) / 2, lw = (canvas._lw || 800) / 2, lh = (canvas._lh || 600) / 2, mid = (v, r, L) => (L < 2 * r ? L / 2 : clamp(v, r, L - r)), cx = mid(e.td === 'w' ? 72 : e.td === 'e' ? w - 72 : tl, lw, w), cy = mid(e.td === 'n' ? 72 : e.td === 's' ? h - 72 : tl, lh, h); aimed = { q, x: cx - V.w / 2, y: cy + V.y - mid(P.y, lh, S.H), w: V.w, h: V.h };
            }
        }
        if (!aimed) return; const A = aimed, s = A.s && !A.s.dead ? A.s : (A.s = scene(A.q)); if (!s.list) { s.list = pieces(s); return; } const C = [], L = [], x1 = A.x + A.w, y1 = A.y + A.h;
        for (let cy = floor(A.y / TS); cy <= floor(y1 / TS); cy++) for (let cx = floor(A.x / TS); cx <= floor(x1 / TS); cx++) { const l = cx * TS, t = cy * TS; if (l >= 0 && t >= 0 && l + TS <= s.W && t + TS <= s.H) continue; const k = cx + ',' + cy; let c = s.chunks.get(k); if (!c) { c = { k, cx, cy, c: null, t: 0, src: null, L: null, i: 0 }; s.chunks.set(k, c); } if (!c.c) { c.see = true; C.push(c); } }
        const deep = depth(); for (const e of s.list) if (!e.flat && !e.dead && !e.c && !(e.wall && tilted) && e.d <= deep && e.x + e.w > A.x && e.x < x1 && e.y + e.h > A.y && e.y < y1) { e.see = true; L.push(e); }
        if (C.length || L.length) work(s, C, L, lim, b);
    }
    root.Scenery = { on, frame, ground, queue, step, take, around, _state: () => (S ? { chunks: seenC.length, ready: seenC.filter((c) => c.c).length, pieces: seenP.length, wantC: wantC.length, wantP: wantP.length, list: S.list.length, near: S.near.map((p) => p.id), all: S } : null), _shares: shares, _drop() { scenes.forEach(drop); scenes.clear(); tiles.clear(); gens.clear(); aimed = null; } };
})(typeof window !== 'undefined' ? window : globalThis);
