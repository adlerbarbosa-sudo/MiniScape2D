/* ============================================================
   MiniScape 2D - MAPAS EMENDADOS
   Quem olha a divisa vê o mapa vizinho de verdade (scenery.js). Aqui os dois lados passam a combinar, como um mapa só:
   1) ÁGUA: o Rio do Vale nasce no lago dos Campos, cruza a Estrada da Costa por baixo de uma ponte e chega ao mar; o mar que era fechado por uma
      faixa de areia segue pela divisa e para fora do mundo; onde o vizinho é terra firme, a praia faz a curva e a água acaba antes.
   2) MATA E PEDRAS: as fileiras coladas na borda (uma de cada lado, como um espelho) viram bosques soltos que atravessam a divisa, com clareiras
      entre eles. O desenho dos bosques é uma conta só para os dois mapas. Nada é criado: as peças mudam de lugar e a sobra empilhada sai.
   (e a mancha de chão que acabava em linha reta na divisa recua um pouco)
   3) MURO EM DOBRO: onde dois muros de cidade se encostam fica um só.
   Uma vez por mapa, no login do admin e depois de tudo. Marca: m.c13 = VER. Peça colocada no Dev (id de data, > 1e12) nunca muda, e a água só é
   refeita se a original ainda está onde o jogo a pôs. O servidor guarda uma cópia do mundo antes (emendas-*.json).
   API: pending · apply · run · grove(mapa, lado, ao longo, para dentro) · conferido por tests/emendas.js
   ============================================================ */
(function (root) {
    'use strict';
    const VER = 1, WATER = '#3498db', STONE = '#7f8c8d', SAND = '#cdb57a', ROAD = { '#5c4033': 1, '#7f8c8d': 1, '#8b5a2b': 1, '#b8a78a': 1, '#cdb57a': 1, '#6b5b52': 1 }, PLANK = { '#7a5a3a': 1, '#5c4028': 1 }, BAND = 150, DEEP = 215, CELL = 20;
    const max = Math.max, min = Math.min, abs = Math.abs, floor = Math.floor, rnd = Math.round, clamp = (v, a, b) => max(a, min(b, v));
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - floor(n); };
    const vn = (x, y) => { const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
    const seedOf = (s) => { let n = 7; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 9973; return n / 7.3; };
    const W = (m) => m.width || 800, H = (m) => m.height || 600, mine = (o) => !(typeof o.id === 'number' && o.id > 1e12);   // mine: veio dos arquivos do jogo, não do editor
    const box = (o) => { let h = null; try { h = getHitbox(o); } catch (e) { } return h || { x: o.x + 4, y: o.y + (o.h || 30) - 14, w: (o.w || 30) - 8, h: 12 }; };
    const hit = (a, b, p) => a.x - p < b.x + b.w && a.x + a.w + p > b.x && a.y - p < b.y + b.h && a.y + a.h + p > b.y;
    const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };

    /* ============================ QUEM ENCOSTA EM QUEM ============================
       { e: passagem, q: vizinho, d: lado, off: posição do vizinho ao longo do lado, a, b: trecho do lado em que ele encosta } */
    function sides(m, maps) {
        const r = []; (m.edges || []).forEach((e) => {
            const q = e && maps[e.to]; if (!q || q === m || OPP[e.d] !== e.td) return; const hz = e.d === 'w' || e.d === 'e', off = rnd((e.a + e.b - e.ta - e.tb) / 4) * 2, L = hz ? H(m) : W(m), l = hz ? H(q) : W(q);
            r.push({ e, q, d: e.d, off, a: max(0, off), b: min(L, off + l) });
        }); return r;
    }

    /* ============================ 1) ÁGUA ============================ */
    /* tira a pintura antiga e põe no lugar dela, na mesma posição da lista, as faixas de CELL px de alto que cobrem inside(x, y) */
    function rows(m, tag, color, inside, x0, y0, x1, y1) {
        const R = [], open = new Map(); let n = 0;
        for (let y = y0; y < y1; y += CELL) {
            const now = new Map(); let s = null; for (let x = x0; x <= x1; x += CELL) { const on = x < x1 && inside(x + CELL / 2, y + CELL / 2); if (on && s === null) s = x; else if (!on && s !== null) { now.set(s + ',' + x, 1); s = null; } }
            open.forEach((o, k) => { if (!now.has(k)) open.delete(k); }); now.forEach((_, k) => { const [a, b] = k.split(',').map(Number), o = open.get(k); if (o) o.h += min(CELL, y1 - y); else { const p = { id: 'c13_' + m.id + '_' + tag + (n++), type: 'paint', name: 'Chão', color, x: a, y, w: b - a, h: min(CELL, y1 - y), active: true }; open.set(k, p); R.push(p); } });
        }
        return R;
    }
    /* a pintura original ainda está como o jogo a fez? [id, x, y, w, h] */
    const find = (m, q) => m.entities.find((o) => o && o.type === 'paint' && String(o.id) === String(q[0]) && o.x === q[1] && o.y === q[2] && o.w === q[3] && o.h === q[4]);
    function redo(m, old, parts) { const L = old.map((q) => find(m, q)); if (L.some((o) => !o)) return false; const E = m.entities, i = E.indexOf(L[0]); E.splice(i, 0, ...parts); m.entities = E.filter((o) => L.indexOf(o) < 0); return true; }
    /* distância até o fio do rio: pontos [x, y, largura] */
    const river = (P, amp) => (x, y) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), w = a[2] + (b[2] - a[2]) * t; if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < w / 2 + (vn(x / 90, y / 90 + 3) - 0.5) * (amp || 0)) return true; } return false; };
    const WET = {
        campos(m) {   // o rio sai do lago, passa atrás do moinho e do celeiro e desce até a divisa com o Vale do Rio
            if (!find(m, [605145, 1360, 300, 440, 40])) return 0; const f = river([[-60, 485, 220], [90, 485, 220], [230, 440, 190], [350, 330, 150], [470, 225, 130], [700, 185, 120], [980, 190, 115], [1220, 225, 120], [1420, 310, 130]], 0);
            const R = rows(m, 'rio', WATER, (x, y) => f(x, y), 0, 0, 1440, 640), i = m.entities.indexOf(find(m, [605145, 1360, 300, 440, 40])); m.entities.splice(i, 0, ...R); return 1;
        },
        estrada_costa(m) {   // mar aberto a oeste; no sul a costa vira para o mar. O rio deságua aqui, por baixo da ponte da estrada
            const f = river([[760, 485, 220], [560, 485, 220], [380, 480, 210], [240, 475, 240], [120, 470, 280]], 0), sea = (y) => 210 * (1 - smooth(1220, 1540, y)) + 6;
            if (!redo(m, [[635004, 40, 40, 170, 1520]], rows(m, 'mar', WATER, (x, y) => x < sea(y) || f(x, y), 0, 0, 700, 1600))) return 0;
            let at = -1; m.entities.forEach((o, i) => { if (o && o.type === 'paint') at = i; }); m.entities.splice(at + 1, 0, { id: 'c13_estrada_costa_ponte', type: 'paint', name: 'Chão', color: STONE, x: 380, y: 360, w: 200, h: 250, active: true }); return 1;
        },
        estrada_rei(m) { const a = find(m, [610035, 760, 30, 80, 40]), b = find(m, [610046, 760, 650, 80, 40]); if (!a || !b) return 0; a.y = 0; a.h = 70; b.h = H(m) - b.y; return 1; },
        porto_mares(m) {   // baía aberta dos dois lados; a costa do Estaleiro começa em x = 520, e o píer do ferreiro para antes da areia
            const pier = find(m, [640090, 1740, 1310, 90, 300]); return redo(m, [[640004, 40, 1320, 2560, 360]], rows(m, 'mar', WATER, (x, y) => y > 1320 && y < 1724 - 90 * smooth(470, 640, x), 0, 1320, 2640, 1720)) ? ((pier && (pier.h = 270)), 1) : 0;
        },
        praia_naufragios(m) { return redo(m, [[645002, 40, 900, 1920, 460], [645003, 40, 640, 420, 260]], rows(m, 'mar', WATER, (x, y) => (x < 460 && y > 640) || y > 900 + 280 * smooth(1560, 1940, x), 0, 640, 2000, 1400)) ? 1 : 0; },
        vila_farol(m) { const o = find(m, [1110004, 40, 40, 300, 1780]); if (!o) return 0; o.x = o.y = 0; o.w = 340; o.h = H(m); return 1; },
        baia_piratas(m) { return redo(m, [[1115004, 40, 1000, 1920, 360], [1115005, 40, 500, 380, 500]], rows(m, 'mar', WATER, (x, y) => y > 1000 || x < 440 + 30 * Math.sin(y / 500 * Math.PI), 0, 0, 2000, 1400)) ? 1 : 0; },
        costa_ossos(m) {
            const f = (x, y) => x > 1660 + 400 * smooth(960, 1400, y), sand = (x, y) => f(x + 45, y) || f(x + 32, y - 32) || f(x, y - 45);
            return redo(m, [[820234, 1660, 40, 300, 1320], [820235, 1620, 40, 50, 1320]], rows(m, 'areia', SAND, sand, 1600, 0, 2000, 1400).concat(rows(m, 'mar', WATER, f, 1600, 0, 2000, 1400))) ? 1 : 0;
        },
        falesias(m) {   // a poça do canto vira um lago inteiro, longe da divisa; a grama e a areia vão até perto das bordas
            const f = (x, y) => Math.hypot((x - 285) / 190, (y - 1180) / 118) < 0.9 + 0.24 * vn(x / 60 + 4, y / 60); if (!redo(m, [[1105008, 40, 1080, 360, 280]], rows(m, 'lago', WATER, f, 60, 1020, 520, 1340))) return 0;
            const a = find(m, [1105006, 60, 760, 1880, 280]), b = find(m, [1105007, 60, 1040, 1880, 300]); [a, b].forEach((o) => { if (o) { o.x = 30; o.w = W(m) - 30; } }); if (b) b.h = H(m) - 30 - b.y; return 1;
        }
    };
    const NATURE = new Set(['boulder', 'deadtree', 'cactus', 'palm', 'icespire', 'stump', 'bush', 'flowers', 'mushrooms', 'bones', 'reeds', 'gravestone', 'crystal']), AFLOAT = new Set(['boat', 'lily', 'reeds']);
    const natural = (o) => o.type === 'tree' || (o.type === 'decor' && NATURE.has(o.kind));
    const TALL = (o) => o.type === 'tree' || (o.type === 'decor' && ['boulder', 'deadtree', 'cactus', 'palm', 'icespire', 'gravestone'].includes(o.kind));
    const foot = (o) => [o.x + (o.w || 30) / 2, o.y + (o.h || 30)];
    const wetAt = (m, x, y) => Art.isWater(m, clamp(x, 1, W(m) - 1), clamp(y, 1, H(m) - 1));
    /* o que ficou dentro da água nova: mato sai; carroça, bicho e o resto vão para o lugar seco mais perto. Barco que ficou no seco volta para a água */
    function settle(m, was) {
        Art.waterGrid(m); const solid = m.entities.filter((o) => o && o.type !== 'paint' && o.type !== 'ground_item' && o.active !== false);
        const R = m.entities.filter((o) => o && o.type === 'paint' && ROAD[o.color]), onRoad = (b) => R.some((q) => hit(b, q, 6)), bridge = m.entities.filter((o) => o && o.type === 'paint' && /_ponte$/.test(o.id));
        const free = (o, fx, fy, wet) => { const w = o.w || 30, h = o.h || 30, b = box(Object.assign({}, o, { x: fx - w / 2, y: fy - h, _nx: 1 })); for (const p of [[0, -4], [-w / 2, -4], [w / 2, -4], [0, -h * 0.5]]) if (wetAt(m, fx + p[0], fy + p[1]) !== wet) return false; if (!wet && (onRoad(b) || Art.isDeck(m, fx, fy - 4))) return false; return fx > w / 2 + 8 && fx < W(m) - w / 2 - 8 && fy > h && fy < H(m) - 8 && !solid.some((q) => q !== o && hit(b, box(q), 10)); };
        const move = (o, wet) => { const [fx, fy] = foot(o); for (let r = 20; r < 700; r += 20) for (let i = 0; i < 20; i++) { const x = rnd(fx + Math.cos(i / 20 * 6.283) * r), y = rnd(fy + Math.sin(i / 20 * 6.283) * r); if (free(o, x, y, wet)) { o.x = rnd(x - (o.w || 30) / 2); o.y = y - (o.h || 30); delete o.homeX; delete o.homeY; return true; } } return false; };
        m.entities = m.entities.filter((o) => {
            if (!o || o.type === 'paint' || !mine(o) || o.type === 'house' || o.type === 'portal') return true; const [fx, fy] = foot(o); if (natural(o) && bridge.some((q) => hit(box(o), q, 12))) return false; const wet = wetAt(m, fx, fy - 3) || (o.type === 'tree' && wetAt(m, fx, fy + 8)), before = was(fx, fy - 3);
            if (o.kind === 'boat' || o.type === 'fishing_spot') { const all = wetAt(m, fx - (o.w || 30) * 0.4, fy - 6) && wetAt(m, fx + (o.w || 30) * 0.4, fy - 6); if (!all && before) move(o, true); return true; }
            if (AFLOAT.has(o.kind) || wet === before) return !(wet && before && o.kind === 'boulder' && (o.x < 14 || o.y < 14)); if (!wet) return true;
            if (natural(o)) return false; if (o.type === 'enemy' && root.mobMedium && mobMedium(o) !== 'land') return true; move(o, false); return true;
        });
    }
    function water(id, m) {
        if (!WET[id]) return 0; const g = Art.waterGrid(m), cols = g.cols, G = Uint8Array.from(g.g), any = g.any, was = (x, y) => any && G[clamp(floor(y / 10), 0, g.rows - 1) * cols + clamp(floor(x / 10), 0, cols - 1)] === 1;
        /* algo construído no Dev no caminho: a água fica como estava */
        const snap = m.entities; m.entities = snap.map((o) => (o && o.type === 'paint' ? Object.assign({}, o) : o)); if (!WET[id](m)) { m.entities = snap; return 0; }
        Art._wgReset(); if (snap.some((o) => { if (!o || o.type === 'paint' || natural(o) || o.type === 'enemy' || o.type === 'ground_item' || (mine(o) && o.type !== 'house' && o.type !== 'npc' && o.type !== 'portal')) return false; const [x, y] = foot(o); return wetAt(m, x, y - 4) && !was(x, y - 4); })) { m.entities = snap; Art._wgReset(); console.warn('[emendas] ' + id + ': tem construção no caminho da água, ficou como estava'); return 0; }
        settle(m, was); return 1;
    }

    /* ============================ 2) MATA E PEDRAS ============================ */
    /* bosque ou clareira em um ponto perto da borda: a = posição ao longo do lado, f = quanto para dentro (negativo = fora). Os dois mapas da divisa dão a mesma resposta */
    function field(m, maps, d) {
        const S = sides(m, maps).filter((s) => s.d === d), own = seedOf(m.id + d);
        return (a, f) => {
            const s = S.find((q) => a >= q.a && a <= q.b); let sd = own, u = a, v = f; if (s) { const k = m.id < s.q.id; sd = seedOf(k ? m.id + s.q.id : s.q.id + m.id); u = k ? a : a - s.off; v = k ? f : -f; }
            return { g: vn(u / 215 + sd, v / 165 + 40) * 0.72 + vn(u / 74 + sd * 2, v / 70 + 9) * 0.28, s };
        };
    }
    const grove = (m, d, a, f) => field(m, root.gameMaps || gameMaps, d)(a, f).g;
    /* peças em fileira perto do lado d: 4 ou mais quase no mesmo alinhamento, uma perto da outra */
    function fringe(m, d) {
        const w = W(m), h = H(m), hz = d === 'w' || d === 'e', far = (o) => { const [x, y] = foot(o); return d === 'w' ? x : d === 'e' ? w - x : d === 'n' ? y : h - y; }, al = (o) => foot(o)[hz ? 1 : 0];
        const L = m.entities.filter((o) => o && TALL(o) && far(o) < BAND).map((o) => ({ o, f: far(o), a: al(o), r: null })).sort((p, q) => p.a - q.a), out = [];
        L.forEach((p, i) => { if (p.r) return; const run = [p]; p.r = run; for (let k = 0; k < run.length; k++) for (let j = 0; j < L.length; j++) { const q = L[j]; if (!q.r && abs(q.a - run[k].a) <= 230 && abs(q.f - run[k].f) <= 20) { q.r = run; run.push(q); } } });
        L.forEach((p) => { if (p.r.length >= 4 && max(...p.r.map((q) => q.a)) - min(...p.r.map((q) => q.a)) > 260) out.push(p); }); return out;
    }
    function woods(m, maps) {
        const w = W(m), h = H(m); let n = 0;
        for (const d of ['n', 's', 'w', 'e']) {
            const R = fringe(m, d).filter((p) => mine(p.o)); if (R.length < 4) continue; const hz = d === 'w' || d === 'e', len = hz ? h : w, pool = new Set(R.map((p) => p.o)), F = field(m, maps, d);
            const rest = m.entities.filter((o) => o && !pool.has(o)), busy = rest.filter((o) => o.type !== 'paint' && o.type !== 'ground_item' && o.type !== 'enemy'), made = busy.filter((o) => !natural(o) && !/^rock/.test(o.type)), doors = busy.filter((o) => o.type === 'portal' || o.type === 'house_door').map((o) => ({ x: o.x - 70, y: o.y - 10, w: (o.w || 30) + 140, h: (o.h || 30) + 90 })), roads = rest.filter((o) => o.type === 'paint' && (o.color === '#5c4033' || o.color === STONE || (min(o.w, o.h) <= 150 && o.color !== WATER)));
            const gaps = (m.edges || []).filter((e) => e && e.d === d), C = [], trees = busy.filter((o) => o.type === 'tree').map(foot), wild = rest.filter((o) => o.type === 'enemy' && o.active !== false);
            for (let i = 0, k = seedOf(m.id + d); i < len * DEEP / 700; i++) {   // pontos soltos (o que fica perto demais de outro cai fora logo abaixo): nada de fileira
                const a = 20 + h2(i, k) * (len - 40), f = 22 + h2(i + 0.5, k + 3) * (DEEP - 22), q = F(a, f), v = q.g + (q.s ? 0 : 0.34 * (1 - f / DEEP)) - (f > 150 ? (f - 150) / 500 : 0); if (v > 0.51) C.push({ a, f, v: v + h2(i, k + 7) * 0.12 });
            }
            C.sort((p, q) => q.v - p.v); m.entities = rest; const put = [], af = (x, y) => (hz ? [y, d === 'w' ? x : w - x] : [x, d === 'n' ? y : h - y]), line = busy.filter((o) => TALL(o)).map((o) => af(...foot(o))).filter((p) => p[1] < BAND + 40);
            const inRow = (a, f) => { let n = 1; for (const k of [-1, 1]) { let e = a; for (;;) { let b = null; for (const p of line) if (abs(p[1] - f) <= 13 && (p[0] - e) * k > 0 && (p[0] - e) * k <= 175 && (!b || abs(p[0] - e) < abs(b[0] - e))) b = p; if (!b) break; e = b[0]; if (++n > 5) return true; } } return false; };   // esta peça fecharia uma fila?
            for (const c of C) {
                if (!R.length) break; if (gaps.some((e) => c.a > e.a - 66 && c.a < e.b + 66)) continue; let k = 0; R.forEach((p, i) => { if (abs(p.a - c.a) < abs(R[k].a - c.a)) k = i; }); const o = R[k].o, ow = o.w || 30, oh = o.h || 30;
                const x = hz ? (d === 'w' ? c.f : w - c.f) : c.a, y = clamp(hz ? c.a : d === 'n' ? c.f + 16 : h - c.f, 30, h - 4), t = { x: rnd(x - ow / 2), y: rnd(y - oh) }, b = box(Object.assign({}, o, t)), see = { x: t.x - 8, y: t.y - 20, w: ow + 16, h: oh + 20 };
                if (inRow(...af(x, y)) || put.concat(trees).some((p) => Math.hypot(p[0] - x, (p[1] - y) * 1.25) < 58) || busy.some((q) => hit(b, box(q), TALL(q) ? 30 : 16)) || wild.some((q) => hit(b, { x: q.x, y: q.y, w: q.w || 30, h: q.h || 30 }, 14) || (q.homeX !== undefined && hit(b, { x: q.homeX, y: q.homeY, w: q.w || 30, h: q.h || 30 }, 14))) || made.some((q) => hit(see, { x: q.x, y: q.y, w: q.w || 30, h: q.h || 30 }, 6)) || doors.some((q) => hit(see, q, 0)) || roads.some((q) => hit(b, q, 8)) || [[0, -4], [-24, -4], [24, -4], [0, -26], [0, 12]].some((p) => wetAt(m, x + p[0], y + p[1]))) continue;
                R.splice(k, 1); Object.assign(o, t); put.push([x, y]); line.push(af(x, y)); rest.push(o);
            }
            n += pool.size;
        }
        /* sobras do gerador: na beirada, árvore em cima de outra sai */
        const kept = []; m.entities = m.entities.filter((o) => { if (!o || o.type !== 'tree') return true; const [x, y] = foot(o); if (mine(o) && min(x, y, w - x, h - y) < DEEP && kept.some((p) => Math.hypot(p[0] - x, (p[1] - y) * 1.25) < 44)) { n++; return false; } kept.push([x, y]); return true; });
        for (const d of ['n', 's', 'w', 'e']) for (let t = 0; t < 6; t++) {   // e se nos cantos ainda se formou fila, sai a do meio
            const hz = d === 'w' || d === 'e', L = m.entities.filter((o) => o && TALL(o)).map((o) => { const [x, y] = foot(o); return { o, a: hz ? y : x, f: d === 'w' ? x : d === 'e' ? w - x : d === 'n' ? y : h - y }; }).filter((p) => p.f < BAND).sort((p, q) => p.a - q.a); let cut = null;
            for (const p of L) { const r = [p]; for (const q of L) if (q.a > r[r.length - 1].a && q.a - r[r.length - 1].a <= 170 && abs(q.f - p.f) <= 11) r.push(q); if (r.length >= 7) { cut = r.slice(2, -2).find((q) => mine(q.o)); if (cut) break; } }
            if (!cut) break; m.entities = m.entities.filter((o) => o !== cut.o); n++;
        }
        return n;
    }

    /* ============================ 3) MURO EM DOBRO ============================ */
    const wallsOn = (m, d, a, b) => m.entities.filter((o) => { if (!o || o.type !== 'decor' || !/^wall_[hv]$/.test(o.kind)) return false; const hz = d === 'w' || d === 'e', far = d === 'w' ? o.x : d === 'e' ? W(m) - o.x - o.w : d === 'n' ? o.y : H(m) - o.y - o.h, s = hz ? o.y : o.x, e = s + (hz ? o.h : o.w); return far < 60 && (hz ? o.kind === 'wall_v' : o.kind === 'wall_h') && s >= a - 30 && e <= b + 30; });
    function walls(m, maps, big) {   // sai o do mapa que chegou depois (o outro muro já fecha o trecho inteiro)
        let n = 0; sides(m, maps).forEach((s) => { if (big[s.q.id] === undefined || big[m.id] > big[s.q.id]) return; const o = -s.off, A = wallsOn(m, s.d, s.a, s.b), B = wallsOn(s.q, OPP[s.d], s.a + o, s.b + o); if (A.length < 3 || B.length < 3) return; const gone = new Set(A.filter(mine)); m.entities = m.entities.filter((q) => !gone.has(q)); n += gone.size; }); return n;
    }

    /* ============================ 4) CHÃO PINTADO ============================ */
    /* mancha grande de outra cor que ia até a divisa terminava em linha reta no mapa vizinho: recua um pouco, e a mistura dos biomas faz a passagem */
    function floors(m, maps) {
        let n = 0; const S = sides(m, maps), w = W(m), h = H(m); m.entities.forEach((o) => {
            if (!o || o.type !== 'paint' || !mine(o) || o.color === WATER || ROAD[o.color] || PLANK[o.color] || min(o.w, o.h) < 200) return; for (const s of S) {
                if (S.some((q) => q !== s && q.d === s.d)) continue; if (s.d === 'n' && o.y <= 0) { o.h += o.y - 34; o.y = 34; n++; } else if (s.d === 'w' && o.x <= 0) { o.w += o.x - 34; o.x = 34; n++; } else if (s.d === 's' && o.y + o.h >= h) { o.h = h - 34 - o.y; n++; } else if (s.d === 'e' && o.x + o.w >= w) { o.w = w - 34 - o.x; n++; }
            }
        }); return n;
    }

    /* ============================ APLICAR ============================ */
    const pending = (maps) => Object.keys(maps).filter((id) => { const m = maps[id]; return m && Array.isArray(m.entities) && Array.isArray(m.edges) && m.edges.length && !(m.c13 >= VER) && !m.isHome; });
    function apply(maps) {
        const ids = pending(maps), done = [], age = {}; Object.keys(maps).forEach((k, i) => { age[k] = -i; }); ids.forEach((id) => { if (!maps[id].id) maps[id].id = id; });
        ids.forEach((id) => {
            const m = maps[id], snap = JSON.stringify(m.entities), r = { id, water: 0, woods: 0, walls: 0 };
            try { r.water = water(id, m); r.woods = woods(m, maps); r.walls = walls(m, maps, age); r.floors = floors(m, maps); } catch (e) { console.error('[emendas] ' + id, e); m.entities = JSON.parse(snap); }
            m.c13 = VER; done.push(r);
        }); Art._wgReset(); return done;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        try {
            const ids = pending(gameMaps); if (!ids.length) return []; const snap = {}; ids.forEach((id) => { snap[id] = JSON.stringify(gameMaps[id]); });
            const done = apply(gameMaps); let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { ids.forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); console.warn('[emendas] o servidor não aceitou; os mapas ficaram como estavam'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { } return done;
        } finally { running = false; }
    }
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._mapseam) { const op = PA.run; PA.run = async function () {
        root._worldHold = (root._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[emendas]', e); } finally { root._worldHold--; } }
    }; Object.assign(PA.run, op, { _mapseam: true }); }
    root.MapSeam = { VER, pending, apply, run, sides, field, grove, fringe, wallsOn };
})(window);
