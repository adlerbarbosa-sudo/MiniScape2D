/* ============================================================
   MiniScape 2D - MINÉRIOS, FLORES E CAIXAS QUE SE JUNTAM SOZINHOS
   Peças da mesma família colocadas perto umas das outras se reconhecem e viram uma coisa só:
   • Minérios: um paredão de rocha saindo de um buraco no chão. O formato sai dos próprios minérios (id e distância), então cada grupo
     fica diferente; a rocha e a beirada do buraco seguem o terreno embaixo de cada um (areia, neve, terra, grama, laje, cinza).
   • Flores: um jardim com terra, folhagem e flores misturadas, com abelhas e, de vez em quando, um beija-flor (só de dia e sem chuva).
   • Caixas: uma pilha arrumada, com fileira de baixo, camadas de cima e caixas de vários tipos. A de trás fica mais alta.
   Só o desenho se junta: cada minério continua sendo uma peça separada, minerada e esgotada sozinha, e o mundo salvo não muda.
   A visão fantasma do editor entra na conta, então a prévia já mostra a peça encostando no grupo. Modo Clássico: nada muda.
   API: frame(mapa, fantasmas) · ground(ctx, área) · flower(ctx, o) · queue(fila, área, T) · crate(ctx, o) · terrain(x, y) = chão naquele ponto · hit(o, caixa) · of(o)
   Minerar no grupo: stand(o) = onde o personagem para · touch(o) = dá para minerar daqui · pick(x, y, at) = minério debaixo do clique
   ============================================================ */
(function (root) {
    'use strict';
    const Art = root.Art, PX = root.PX; if (!Art || !PX || !PX.Buf) return;
    const U = 2, rnd = Math.round, floor = Math.floor, abs = Math.abs, max = Math.max, min = Math.min, sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
    const GAP = { rock: [26, 16], flower: [26, 20], crate: [22, 16] };   // folga (px do mundo) na horizontal e na vertical que ainda junta duas peças
    const isRock = (o) => typeof o.type === 'string' && o.type.startsWith('rock'), isFlower = (o) => o.type === 'decor' && o.kind === 'flowers' && !o.hf, isCrate = (o) => o.type === 'decor' && o.kind === 'crates' && !o.hf;
    const W = (o) => o.w || (isRock(o) ? 38 : isCrate(o) ? 44 : 30), H = (o) => o.h || (isRock(o) || isCrate(o) ? 38 : 22), CX = (o) => o.x + W(o) / 2, FY = (o) => o.y + H(o);
    const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const soft = (x, y, d, s) => { x /= d; y /= d; const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j, s) * (1 - a) + h2(i + 1, j, s) * a) * (1 - b) + (h2(i, j + 1, s) * (1 - a) + h2(i + 1, j + 1, s) * a) * b; };
    const seedOf = (o) => { const s = String(o.id); let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return floor(h2(h, h >>> 15, 3) * 1e6); };
    const hex = (c) => '#' + c.map((v) => ('0' + max(0, min(255, rnd(v))).toString(16)).slice(-2)).join(''), rgb = (s) => { const v = parseInt(String(s).slice(1), 16) || 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    const lum = (c, k) => c.map((v) => v * k);
    const memo = (cap) => { const M = new Map(); return (key, make) => { let v = M.get(key); if (v !== undefined) { M.delete(key); M.set(key, v); return v; } v = make(); M.set(key, v); if (M.size > cap) M.delete(M.keys().next().value); return v; }; };
    const sprites = memo(260), patches = memo(120);

    /* ---------- o terreno embaixo de um ponto ---------- */
    const RANK = { '#27ae60': 0, '#3498db': 2, '#5c4033': 3, '#7f8c8d': 4 }, SHOWN = { '#27ae60': '#2f8a3a', '#5c4033': '#7a5a3e', '#7f8c8d': '#8d9296' };   // cor pintada -> cor que aparece (artworld.js)
    const kinds = {};
    function kindOf(col) {
        if (kinds[col]) return kinds[col]; const c = rgb(col), hi = max(...c), lo = min(...c), l = (hi + lo) / 510, s = hi - lo; let k;
        if (l > 0.72 && c[2] >= c[0] - 6) k = 'snow'; else if (c[1] >= c[0] && c[1] > c[2] + 8) k = 'grass'; else if (s < 24) k = l < 0.27 ? 'ash' : 'stone'; else if (c[0] > c[2] + 24) k = l > 0.5 ? 'sand' : l < 0.17 ? 'ash' : 'dirt'; else k = l < 0.27 ? 'ash' : 'stone';
        return (kinds[col] = { kind: k, col });
    }
    function terrainAt(m, paints, x, y) {
        let best = null, br = -1; for (const p of paints) if (x >= p.x && x < p.x + (p.w || 40) && y >= p.y && y < p.y + (p.h || 40)) { const r = p.color in RANK ? RANK[p.color] : 1; if (r >= br) { br = r; best = p.color; } }
        if (best === '#3498db') return { kind: 'water', col: '#3489c8' }; const col = best ? SHOWN[best] || best : (m && root.Biomes && Biomes.colorAt ? Biomes.colorAt(m, x, y) : m && m.color) || '#4a6b2d'; return kindOf(/^#[0-9a-f]{6}$/i.test(col) ? col : '#4a6b2d');
    }

    /* ---------- quem está perto de quem ---------- */
    let info = new WeakMap(), state = { m: null, sig: 0, rocks: [], beds: [], piles: [] };
    function gather(L, gap) {
        const left = L.slice(), out = []; while (left.length) { const G = [left.pop()]; for (let i = 0; i < G.length; i++) for (let j = left.length - 1; j >= 0; j--) { const a = G[i], b = left[j]; if (b.x - a.x - W(a) <= gap[0] && a.x - b.x - W(b) <= gap[0] && b.y - a.y - H(a) <= gap[1] && a.y - b.y - H(b) <= gap[1]) G.push(left.splice(j, 1)[0]); } out.push(G); } return out;
    }
    function lines(G, gap) {   // o grupo em fileiras, da esquerda para a direita
        const R = []; G.slice().sort((a, b) => CX(a) - CX(b) || FY(a) - FY(b)).forEach((o) => {
            let best = null, bd = 21; for (const r of R) { const p = r[r.length - 1], d = abs(FY(p) - FY(o)), dx = CX(o) - CX(p); if (d < bd && dx > 15 && dx - (W(p) + W(o)) / 2 <= gap && r.every((q) => abs(FY(q) - FY(o)) <= 28)) { bd = d; best = r; } }
            if (best) best.push(o); else R.push([o]);
        });
        return R;
    }
    function frame(m, ghosts) {   // uma vez por quadro: só refaz a conta se algo mudou de lugar
        const E = (m && m.entities) || [], L = []; let s = E.length; const add = (v) => { s = (Math.imul(s, 31) + v) | 0; };
        for (const o of E) { if (!o) continue; if (o.type === 'paint') { add(o.x); add(o.y); add(o.w); add(o.h); add(parseInt(String(o.color).slice(1), 16) || 0); } else if (isRock(o) || ((isFlower(o) || isCrate(o)) && o.active !== false)) L.push(o); }
        const n = L.length; for (const o of ghosts || []) if (isRock(o) || isFlower(o) || isCrate(o)) L.push(o);
        for (const o of L) { add(o.x); add(o.y); add(W(o)); add(H(o)); add(typeof o.id === 'number' ? o.id : String(o.id).length); add(o.type.length + (isCrate(o) ? 50 : 0)); } add(n);
        if (state.m === m && state.sig === s && state.n === L.length && L.every((o) => info.has(o))) return;
        const paints = E.filter((o) => o && o.type === 'paint' && !o.room); info = new WeakMap(); state = { m, sig: s, n: L.length, rocks: [], beds: [], piles: [], paints }; const at = (o) => terrainAt(m, paints, CX(o), FY(o) - 3);
        for (const [is, gap, to] of [[isRock, GAP.rock, state.rocks], [isCrate, GAP.crate, state.piles]]) for (const G of gather(L.filter(is), gap)) {
            const g = { G, rows: lines(G, gap[0]), box: boxOf(G, 34) }; to.push(g); G.forEach((o) => info.set(o, { g, t: at(o), seed: seedOf(o) }));
            g.rows.forEach((r) => r.forEach((o, i) => Object.assign(info.get(o), { row: r, i, up: g.rows.some((q) => q !== r && q.some((p) => FY(p) > FY(o) + 8 && p.x < o.x + W(o) && p.x + W(p) > o.x)) ? 1 : 0 })));
        }
        for (const G of gather(L.filter(isFlower), GAP.flower)) { if (G.length < 2) continue; G.sort((a, b) => a.x - b.x || a.y - b.y); const g = { G, box: boxOf(G, 30) }; state.beds.push(g); G.forEach((o, i) => info.set(o, { g, i, t: at(o), seed: seedOf(o) })); }
        for (const o of L) if (!info.has(o)) info.set(o, { solo: 1 });
    }
    const boxOf = (G, p) => { const x = min(...G.map((o) => o.x)) - p, y = min(...G.map((o) => o.y)) - p; return { x, y, w: max(...G.map((o) => o.x + W(o))) + p - x, h: max(...G.map(FY)) + p - y }; };
    const seen = (b, V) => b.x < V.x + V.w && b.x + b.w > V.x && b.y < V.y + V.h && b.y + b.h > V.y;

    /* ============================ ROCHA ============================ */
    const GREY = ['#282a33', '#434651', '#656974', '#8d929c', '#bfc4cb'], TINT = { sand: ['#d2a566', 0.46], dirt: ['#94704c', 0.3], ash: ['#33292e', 0.42], snow: ['#a4bdd6', 0.26], grass: ['#6f7a5e', 0.14], stone: ['#8d9296', 0.12], water: ['#5a7686', 0.25] };
    const stones = {}; const stone = (k) => stones[k] || (stones[k] = GREY.map((c, i) => PX.mix(c, PX.mix(TINT[k][0], '#14101c', [0.78, 0.55, 0.3, 0.08, 0][i]), TINT[k][1])));
    /* minério: [funda, sombra, base, luz] */
    const ORE = { rock_copper: ['#6a2c12', '#a8501c', '#e08434', '#ffc47c'], rock_tin: ['#56687c', '#8c9fb4', '#c4d4e2', '#ffffff'], rock_iron: ['#471c12', '#7e3a22', '#b8603c', '#eba07a'], rock_coal: ['#050508', '#0e0e15', '#1e1e29', '#8c8ea6'], rock_gold: ['#7a5208', '#c08a18', '#f0c83c', '#fff6b4'], rock_mithril: ['#17306e', '#2f5fb8', '#5c9cf0', '#d0eaff'] };
    const oreOf = (o) => ORE[o.type] || (/^#[0-9a-f]{6}$/i.test(o.color || '') ? PX.ramp(o.color) : ORE.rock_iron);
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

    /* fileira inteira em pixels da arte. spec: [{ x, y, w, seed, type, ore, kind, col }] já relativo ao canto; dep = esgotada */
    function buildRow(S, w, h, dep) {
        const lv = new Int8Array(w * h).fill(-1), own = new Int16Array(w * h).fill(-1), B = new PX.Buf(w, h), n = S.length;
        const half = (x) => { let k = 0; for (let i = 1; i < n; i++) if (x >= (S[i - 1].x + S[i].x) / 2) k = i; return k; };   // de quem é cada coluna
        function crag(cx, base, hw, ht, s) {   // um bloco de rocha facetado, luz da esquerda
            const R = (i) => h2(i, 5, s), p = (R(1) - 0.5) * hw * 0.7, tw = hw * (0.4 + R(2) * 0.3), top = base - ht;
            const P = [[cx - hw, base + 2], [cx - hw * (0.88 + R(3) * 0.12), base - ht * (0.32 + R(4) * 0.3)], [cx + p - tw, base - ht * (0.74 + R(5) * 0.18)], [cx + p - tw * 0.2, top], [cx + p + tw * 0.75, top + ht * (0.04 + R(6) * 0.12)], [cx + hw * (0.84 + R(7) * 0.16), base - ht * (0.28 + R(8) * 0.36)], [cx + hw, base + 2]];
            const r1 = cx + p * 0.4 - hw * (0.12 + R(9) * 0.3), r2 = cx + hw * (0.4 + R(10) * 0.25), lip = ht * (0.12 + R(11) * 0.1), side = (y) => { const l = [], a = y + 0.5; for (let i = 0; i < 6; i++) { const u = P[i], v = P[i + 1]; if ((u[1] <= a) !== (v[1] <= a)) l.push(u[0] + (v[0] - u[0]) * (a - u[1]) / (v[1] - u[1])); } return l.length < 2 ? null : [min(...l) + (h2(y >> 1, 1, s) - 0.5) * 1.6, max(...l) + (h2(y >> 1, 2, s) - 0.5) * 1.6]; };
            const rows = []; for (let y = floor(top); y <= base; y++) rows.push([y, side(y)]);
            rows.forEach(([y, q]) => { if (q) for (const [a, b] of [[rnd(q[0]) - 1, y], [rnd(q[1]), y]]) if (a >= 0 && a < w && b >= 0 && b < h && lv[b * w + a] >= 0) lv[b * w + a] = 0; });   // fresta escura entre um bloco e o de trás
            rows.forEach(([y, q], i) => {
                if (!q || y < 0 || y >= h) return; const t = (y - top) / ht, up = rows[i - 1] && rows[i - 1][1], a1 = cx + p - tw * 0.2 + (r1 - cx - p + tw * 0.2) * t + sin(y * 0.9 + s) * 0.7, a2 = cx + p + tw * 0.75 + (r2 - cx - p - tw * 0.75) * t + sin(y * 0.7 + s * 2) * 0.7;
                for (let x = max(0, rnd(q[0])); x < min(w, rnd(q[1])); x++) {
                    let k = x < a1 ? 3 : x < a2 ? 2 : 1; const lit = !up || x < up[0] || x >= up[1];   // beirada de cima
                    if (y - top < lip + (x - cx) * 0.12) k = min(4, k + 1); if (lit && x < a2) k = 4; else if (lit) k = max(k, 2);
                    const f = h2(x >> 2, y >> 1, s), d = (x + y) & 1; if (f > 0.86) k = min(4, k + 1); else if (f < 0.17) k--; if (abs(x - a1) < 0.7 && d && k === 3) k = 2; if (abs(x - a2) < 0.7) k = d ? 1 : 2; if (t > 0.86 && d) k--; if (t > 0.95) k--;
                    const j = y * w + x; lv[j] = max(0, min(4, k)); own[j] = half(x);
                }
            });
            for (let c = 0; c < 1 + hw / 6; c++) {   // rachas: descem em degraus, com um fio de luz do lado
                let x = cx + (R(20 + c) - 0.4) * hw * 1.1, y = base - ht * (0.45 + R(30 + c) * 0.35); const len = 3 + R(40 + c) * ht * 0.3; for (let i = 0; i < len; i++, y++) { const X = rnd(x), Y = rnd(y), j = Y * w + X; if (X > 0 && X < w - 1 && Y >= 0 && Y < h && lv[j] > 0) { lv[j] = i ? 0 : 1; if (lv[j + 1] > 1 && lv[j + 1] < 4) lv[j + 1]++; } if (h2(i, c, s) > 0.55) x += h2(i, c + 9, s) > 0.4 ? 1 : -1; }
            }
        }
        /* blocos: um principal por minério, um de ligação em cada vão e os baixos na frente. O ponto alto do paredão cai num lugar sorteado */
        const gs = S.reduce((a, q) => (a ^ q.seed) | 0, n), top = S[0].x + (S[n - 1].x - S[0].x) * h2(gs, 1, 1), back = [], front = [];
        S.forEach((q, i) => {
            const z = q.w / 19, r = (k) => h2(k, i, q.seed), hill = n > 1 ? 0.92 + 0.34 * Math.exp(-(((q.x - top) / 24) ** 2)) : 1; q.ht = (16 + r(1) * 6) * z * hill;
            back.push([q.x + (r(2) - 0.5) * 4 * z, q.y - 1, (8 + r(3) * 2) * z, q.ht, q.seed + 1]);
            if (r(4) > 0.35 || n === 1) { const d = r(5) > 0.5 ? 1 : -1; back.push([q.x + d * (5 + r(6) * 2) * z, q.y - 2, (5 + r(7) * 2) * z, q.ht * (0.62 + r(8) * 0.25), q.seed + 2]); }
            const c = 1 + (r(9) > 0.45 ? 1 : 0); for (let k = 0; k < c; k++) { const d = (k ? 1 : -1) * (r(10) > 0.5 ? 1 : -1); front.push([q.x + d * (5 + r(11 + k) * 3.4) * z, q.y + rnd(r(13 + k)), (3.4 + r(15 + k) * 2.4) * z, (5 + r(17 + k) * 5) * z, q.seed + 5 + k]); }
            const e = S[i + 1]; if (!e) return; const sp = e.x - q.x, m = (q.seed ^ (e.seed * 3)) | 0, b = (k) => h2(k, 77, m), ht = q.ht * (0.66 + b(1) * 0.34);
            back.push([q.x + sp * (0.4 + b(2) * 0.2), min(q.y, e.y) - 1, max(6, sp * 0.4 + 2 + b(3) * 2), ht, m + 1]); front.push([q.x + sp * (0.35 + b(5) * 0.3), (q.y + e.y) / 2 + 0.5, 4 + b(6) * 3, 6 + b(7) * 7, m + 2]);
        });
        back.sort((a, b) => b[3] - a[3]); front.sort((a, b) => a[1] - b[1]); back.concat(front).forEach((c) => crag(...c));
        /* esgotada: a pedra escurece no meio e volta ao tom normal na divisa com o vizinho */
        const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : lv[y * w + x]);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const j = y * w + x; if (lv[j] < 0) continue; const q = S[own[j]], P = stone(q.kind); let k = lv[j];
            if (dep && k > 0) { const e = own[j], a = e ? (q.x - S[e - 1].x) / 2 : 99, b = e < n - 1 ? (S[e + 1].x - q.x) / 2 : 99, u = x < q.x ? 1 - (q.x - x) / a : 1 - (x - q.x) / b; if (u * 1.7 > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) k--; }
            B.set(x, y, P[k]);
        }
        /* neve no alto, musgo na pedra do mato, areia nas quinas */
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const k = at(x, y); if (k < 0) continue; const q = S[own[y * w + x]], open = at(x, y - 1) < 0, two = at(x, y - 2) < 0, g = soft(x, y, 5, q.seed);
            if (q.kind === 'snow') { if (open || (two && g > 0.3) || (k === 4 && g > 0.42)) B.set(x, y, open ? '#ffffff' : (x + y) & 1 ? '#dbe8f4' : '#f2f8fd'); }
            else if (q.kind === 'grass') { if ((open && g > 0.42) || (two && g > 0.58) || (k >= 2 && g > 0.8)) B.set(x, y, open ? '#8cb84e' : k < 3 ? '#4c7a30' : '#6a9a3c'); }
            else if (q.kind === 'sand' || q.kind === 'dirt') { if (open && g > 0.6) B.set(x, y, hex(lum(rgb(q.col), 1.14))); }
        }
        /* veios e pepitas */
        const spots = S.map(() => []), put = (x, y, v, q, i) => {   // um pixel de minério; esgotado: só o sulco vazio
            const k = at(x, y); if (k < 0 || own[y * w + x] !== i) return false; const D = stone(q.kind); B.set(x, y, dep ? D[v === 3 ? 0 : v === 0 ? 3 : v === 2 ? 0 : 1] : q.ore[k ? v : min(v, 1)]); return true;
        };
        /* veio: um filão que atravessa a pedra, ora fino, ora grosso; a luz fica em cima e a sombra embaixo */
        function seam(a, b, i, j, fat, sd) {
            const d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = abs(b[1] - a[1]) > abs(b[0] - a[0]); let best = 0, bp = null;
            for (let c = 0; c <= d; c++) {
                const t = c / (d || 1), who = t < 0.5 ? i : j, q = S[who], wob = (soft(c, 1, 4, sd) - 0.5) * 6, x = rnd(a[0] + (b[0] - a[0]) * t + (nx ? wob : 0)), y = rnd(a[1] + (b[1] - a[1]) * t + (nx ? 0 : wob)), th = (soft(c, 9, 3.4, sd + 1) - 0.34) * fat * (0.5 + Math.sin(t * Math.PI) * 0.7); if (th < 0.25) continue;
                const n = max(1, rnd(th)); for (let k = 0; k < n; k++) { const X = nx ? x + k - (n >> 1) : x, Y = nx ? y : y + k - (n >> 1), v = n === 1 ? 2 : k === 0 ? 3 : k === n - 1 ? (n > 2 ? 0 : 1) : h2(X, Y, sd) > 0.7 ? 1 : 2; put(X, Y, v === 3 && h2(X, Y, sd + 3) > 0.62 ? 2 : v, q, who); }
                const E = nx ? [x + n - (n >> 1), y] : [x, y + n - (n >> 1)]; if (at(E[0], E[1]) > 0 && own[E[1] * w + E[0]] === who) B.set(E[0], E[1], stone(q.kind)[0]); if (th > best && at(x, y) >= 0) { best = th; bp = [x, y]; }
            }
            if (bp) spots[bp[0] < (S[i].x + S[j].x) / 2 || i === j ? i : j].push(bp);
        }
        const LUMP = [['.33..', '32221', '22211', '.110.'], ['..32.', '.3221', '32211', '.100.'], ['.332.', '32210', '.110.'], ['33...', '3222.', '.2211', '..10.'], ['.32..', '3221.', '.2110']];
        const GEM = ['..3..', '.332.', '.321.', '33211', '.211.', '..0..'];
        S.forEach((q, i) => {
            const r = (k) => h2(k, 31, q.seed), z = q.w / 19, d = r(1) > 0.5 ? 1 : -1, x = (u) => q.x + u * d * z, y = (u) => q.y - 2 - u * (q.ht - 5), e = S[i + 1];
            seam([x(-9), y(0.05 + r(2) * 0.25)], [x(5 + r(3) * 3), y(0.6 + r(4) * 0.3)], i, i, 6.4, q.seed + 3); seam([x(-1 + r(5) * 3), y(0.1 + r(6) * 0.1)], [x(9), y(0.25 + r(7) * 0.3)], i, i, 5, q.seed + 13); if (r(8) > 0.4) seam([x(-8), y(0.45 + r(9) * 0.3)], [x(-2), y(0.75)], i, i, 4.4, q.seed + 23);
            if (e && e.type === q.type) { const f = (k) => h2(k, 41, q.seed ^ e.seed); seam([q.x + 3, q.y - 4 - f(1) * q.ht * 0.55], [e.x - 3, e.y - 4 - f(2) * q.ht * 0.55], i, i + 1, 5.4, q.seed + 33); }
            const near = []; for (let k = 0; k < 40 && near.length < 4; k++) {   // pepitas maiores, encravadas na pedra
                const X = rnd(q.x + (r(100 + k) - 0.5) * 17 * z), Y = rnd(q.y - 4 - r(150 + k) * (q.ht - 7)); if (near.some((p) => Math.hypot(p[0] - X, p[1] - Y) < 6) || [[-2, 0], [2, 0], [0, -2], [0, 2]].some((c) => at(X + c[0], Y + c[1]) < 0)) continue;
                const M = LUMP[floor(r(200 + k) * LUMP.length)], fl = r(250 + k) > 0.5; near.push([X, Y]); spots[i].push([X, Y]); M.forEach((R, b) => { for (let a = 0; a < 5; a++) { const v = R[fl ? 4 - a : a], x = X - 2 + a, y = Y - 2 + b; if (v !== '.') put(x, y, +v, q, i); else if (b > 1 && at(x, y) > 0 && own[y * w + x] === i) B.set(x, y, stone(q.kind)[0]); } });
            }
            for (let k = 0; k < 7; k++) { const X = rnd(q.x + (r(40 + k) - 0.5) * 20 * z), Y = rnd(q.y - 2 - r(50 + k) * (q.ht - 4)); if (put(X, Y, 2, q, i) && r(60 + k) > 0.5) put(X + 1, Y, 1, q, i); }
            if (q.type === 'rock_mithril') for (let k = 0; k < 3; k++) { const X = rnd(q.x + (r(70 + k) - 0.5) * 15 * z), Y = rnd(q.y - 5 - r(80 + k) * (q.ht - 11)); GEM.forEach((R, b) => { for (let a = 0; a < 5; a++) if (R[a] !== '.') put(X - 2 + a, Y - 3 + b, +R[a], q, i); }); }   // mithril: cristais
        });
        B.outline();
        /* a frente do buraco: minério solto e um pouco do próprio chão cobrindo o pé da rocha */
        for (let x = 1; x < w - 1; x++) {
            let y = h - 1; while (y > 0 && at(x, y) < 0) y--; if (y <= 0) continue; const q = S[half(x)], c = rgb(q.col), g = soft(x, 3, 5, q.seed + 4), r = h2(x, 8, q.seed); if (q.kind === 'water') { B.set(x, y, (x & 3) ? '#d8f2ff' : '#8fd0f0'); continue; }
            if (q.kind === 'grass') { if (g > 0.46) { const t = 1 + rnd(r * 3); for (let k = 0; k <= t; k++) B.set(x, y + 1 - k, hex(lum(c, k === t ? 1.5 : k ? 1.18 : 0.75))); } }
            else if (g > 0.5) { const t = rnd((g - 0.5) * 9); for (let k = 0; k <= t; k++) B.set(x, y + 1 - k, hex(q.kind === 'snow' && k === t ? [255, 255, 255] : lum(c, k === t ? 1.16 : r > 0.8 ? 0.82 : 0.98))); }
        }
        S.forEach((q) => { if (dep) return; const O = q.ore, c = 1 + (h2(2, 6, q.seed) > 0.5 ? 1 : 0); for (let k = 0; k < c; k++) { const x = rnd(q.x + (h2(k, 7, q.seed) - 0.5) * 20), y = rnd(q.y + 1); [[0, 0, 2], [1, 0, 1], [0, -1, 3], [1, -1, 2], [2, 0, 0], [-1, 0, 1]].forEach((d) => B.set(x + d[0], y + d[1], O[d[2]])); [-1, 0, 1, 2].forEach((d) => B.set(x + d, y + 1, O[0])); } });
        B.glint = spots; return B;
    }
    const TOP = 54;   // altura reservada acima do pé, em pixels da arte
    function rowOf(o) {   // a imagem da fileira de o e o pedaço que é dele
        const f = info.get(o) || {}, R = f.row || [o], i = f.row ? f.i : 0, x0 = floor((min(...R.map((q) => CX(q) - W(q) * 0.5)) - 20) / U) * U, fy = max(...R.map(FY)), y0 = rnd(fy / U) * U - TOP * U;
        const S = R.map((q) => { const e = info.get(q) || {}, t = e.t || terrainAt(state.m, [], 0, 0); return { x: rnd((CX(q) - x0) / U), y: rnd((FY(q) - y0) / U) - 1, w: W(q) / U, seed: e.seed === undefined ? seedOf(q) : e.seed, type: q.type, ore: oreOf(q), kind: t.kind, col: t.col }; });
        const w = max(...S.map((q) => q.x + rnd(q.w / 2))) + 10, h = TOP + 4, big = max(1, ...S.map((q) => q.w / 19)), hh = big > 1.3 ? rnd(h * big) : h, dy = hh - h; if (dy) S.forEach((q) => { q.y += dy; });   // peça ampliada no editor
        const pile = isCrate(o); if (pile) S.forEach((q, k) => { q.up = (info.get(R[k]) || {}).up | 0; }); const key = pile ? 'c' + w + '|' + S.map((q) => [q.x, q.y, rnd(q.w), q.seed, q.up].join()).join(';') : S.map((q) => [q.x, q.y, rnd(q.w), q.seed, q.type, q.kind, q.col].join()).join(';') + '|' + (o.active === false ? 1 : 0), sp = sprites(key, () => { const b = pile ? buildPile(S, w, hh) : buildRow(S, w, hh, o.active === false); return { c: solid(b.canvas()), glint: b.glint }; });
        return { sp, x: x0, y: y0 - dy * U, a: i ? floor((S[i - 1].x + S[i].x) / 2 + 0.5) : 0, b: i < S.length - 1 ? floor((S[i].x + S[i + 1].x) / 2 + 0.5) + 1 : w, h: hh, i, fy, n: S.length };
    }
    const solid = (cv) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return root.Atlas ? Atlas.still(c) : c; };
    const oldRock = Art.drawRock;
    Art.drawRock = function (ctx, o, t) { if (!PX.on()) return oldRock.apply(this, arguments); drawRow(ctx, o, t); };
    function crate(ctx, o, t) { if (!PX.on()) return false; drawRow(ctx, o, t); return true; }
    function drawRow(ctx, o, t) {
        const r = rowOf(o), pre = ctx.imageSmoothingEnabled, w = min(r.b, r.sp.c.width) - r.a, T = root.Tilt; ctx.save(); ctx.imageSmoothingEnabled = false;
        if (r.n > 1 && T && T.on() && r.fy !== FY(o)) { const x = CX(o), a = T.proj(x, r.fy), b = T.proj(x, FY(o)); ctx.translate((a.x - b.x) / b.f, (a.y - b.y) / b.f - (r.fy - FY(o))); }   // câmera inclinada: a fileira toda fica na mesma profundidade, sem degrau na emenda
        ctx.drawImage(r.sp.c, r.a, 0, w, r.h, r.x + r.a * U, r.y, w * U, r.h * U);
        if (o.active !== false && r.sp.glint) { const L = r.sp.glint[r.i], k = t * 0.7 + (o.x % 17) * 0.31, p = L && L.length && k % 1 < 0.22 && L[floor(h2(floor(k), 1, o.x | 0) * L.length)]; if (p) { const X = r.x + (p[0] - 1) * U, Y = r.y + (p[1] - 1) * U; ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y, U, U); if (k % 1 > 0.06 && k % 1 < 0.16) { ctx.fillRect(X - U, Y, U * 3, U); ctx.fillRect(X, Y - U, U, U * 3); } } }
        ctx.restore(); ctx.imageSmoothingEnabled = pre;
    }
    /* os vãos do grupo (entre vizinhos da fileira e até a fileira de trás) estão fechados: ninguém entra no meio, nem com o minério esgotado */
    function hit(o, b) {
        const f = info.get(o); if (!b || !f || !f.row || f.g.G.length < 2) return b; const L = f.row[f.i - 1], R = f.row[f.i + 1]; let x = b.x, r = b.x + b.w, y = b.y;
        if (L && L.x + W(L) < o.x + 4) x = min(x, (L.x + W(L) + o.x) / 2); if (R && o.x + W(o) < R.x + 4) r = max(r, (o.x + W(o) + R.x) / 2);
        for (const q of f.g.G) if (q !== o && FY(q) < b.y && o.y - FY(q) <= GAP.rock[1] && q.x < o.x + W(o) - 6 && q.x + W(q) > o.x + 6) y = min(y, FY(q)); return { x, y, w: r - x, h: b.y + b.h - y };
    }

    /* ============================ MINERAR NO GRUPO ============================ */
    const REACH = 150, apart = (b, x, y) => Math.hypot(max(b.x - x, 0, x - b.x - b.w), max(b.y - y, 0, y - b.y - b.h));   // REACH: o mais fundo que se alcança da beirada (px do mundo)
    const mates = (o) => { const f = info.get(o); return f && f.g ? f.g.G : [o]; };
    /* o personagem está encostado no grupo e o minério ao alcance? */
    function touch(o) { if (!isRock(o) || apart(getHitbox(o), player.x, player.y) > REACH) return false; return mates(o).some((q) => apart(getHitbox(q), player.x, player.y) < 27); }
    /* onde parar para minerar: o chão livre, encostado no grupo e com caminho, mais perto do minério; na frente dele quando dá. null = sem caminho */
    function stand(o) {
        const m = gameMaps[currentMap], E = (m && m.entities) || [], C = PF_CELL, b = getHitbox(o), G = mates(o).map((q) => getHitbox(q)); if (!m) return null;
        if (apart(b, player.x, player.y) < 24 && apart(b, player.x, player.y) >= 9) return { x: player.x, y: player.y };   // já está do lado
        const { cols, rows, grid } = pfBlockedFn(E, m.width || 800, m.height || 600), D = new Int32Array(cols * rows).fill(-1), s = max(0, min(rows - 1, floor(player.y / C))) * cols + max(0, min(cols - 1, floor(player.x / C))), Q = [s]; D[s] = 0; let best = null, bc = 1e9;
        for (let h = 0; h < Q.length; h++) {
            const i = Q[h], cx = i % cols, cy = (i / cols) | 0, x = cx * C + C / 2, y = cy * C + C / 2, e = apart(b, x, y);
            if (e <= REACH && !grid[i] && G.some((q) => apart(q, x, y) < 27)) { const c = e + D[i] * C * 0.12 + (y < b.y ? 16 : 0) + (Art.isWater && Art.isWater(m, x, y) ? 60 : 0); if (c < bc) { bc = c; best = { x, y }; } }
            if (cx && D[i - 1] < 0 && !grid[i - 1]) { D[i - 1] = D[i] + 1; Q.push(i - 1); } if (cx < cols - 1 && D[i + 1] < 0 && !grid[i + 1]) { D[i + 1] = D[i] + 1; Q.push(i + 1); }
            if (cy && D[i - cols] < 0 && !grid[i - cols]) { D[i - cols] = D[i] + 1; Q.push(i - cols); } if (cy < rows - 1 && D[i + cols] < 0 && !grid[i + cols]) { D[i + cols] = D[i] + 1; Q.push(i + cols); }
        }
        return best;
    }
    /* minério debaixo do clique, pelo que aparece na tela (o paredão é mais alto que a área da peça); num esgotado vale o vizinho mais perto */
    function pick(x, y, at) {
        if (!PX.on()) return null; const T = root.Tilt, tl = T && T.on() && at && at.sx !== undefined; let top = null;
        for (const g of state.rocks) { if (g.box.x > x + 300 || g.box.x + g.box.w < x - 300 || g.box.y > y + 400 || g.box.y + g.box.h < y - 400) continue; for (const o of g.G) {
            if (top && FY(o) <= FY(top)) continue; const r = rowOf(o); let X = x, Y = y; if (tl) { const p = T.proj(CX(o), r.fy); X = CX(o) + (at.sx - p.x) / p.f; Y = r.fy + (at.sy - p.y) / p.f; }
            const i = floor((X - r.x) / U), j = floor((Y - r.y) / U), c = r.sp.c; if (i < r.a || i >= r.b || j < 0 || j >= c.height || i >= c.width) continue; const d = r.sp.d || (r.sp.d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data); if (d[(j * c.width + i) * 4 + 3]) top = o;
        } }
        if (!top || top.active) return top; let best = null, bd = 64; for (const q of mates(top)) { const d = Math.hypot(CX(q) - CX(top), FY(q) - FY(top)); if (q.active && d < bd) { bd = d; best = q; } } return best;
    }

    /* ============================ CAIXAS ============================ */
    /* madeira: [funda, sombra, base, luz, brilho] */
    const PLANK = [['#3a2217', '#6b4327', '#9b6a3b', '#c4915a', '#e6bd84'], ['#2f1c17', '#573524', '#805334', '#a8754a', '#cc9c6c'], ['#4a3018', '#80592c', '#b58646', '#d9b06c', '#f4d89c']];
    function box(B, x, base, w, h, P, kind, s) {   // caixa de madeira: tampo à vista em cima, frente com moldura. base = última linha
        const y = base - h + 1, D = 4, set = (i, j, c) => B.set(x + i, y + j, c);
        for (let j = -D; j < 0; j++) for (let i = 0; i < w; i++) set(i, j, j === -D ? P[3] : j === -1 ? P[4] : i === 0 || i === w - 1 ? P[3] : i % 4 === 3 ? P[2] : h2(i >> 1, j, s) > 0.8 ? P[4] : P[3]);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const fr = i < 2 || i >= w - 2 || j < 2 || j >= h - 2; let c = fr ? (j === 0 || i === 0 ? P[3] : j === h - 1 || i === w - 1 ? P[1] : P[2]) : kind === 2 ? (i % 3 === 1 ? P[0] : P[1]) : (j - 1) % 3 === 0 ? P[0] : h2(i >> 2, j, s) > 0.7 ? P[2] : P[1]; if (!fr && (i === 2 || j === 2)) c = P[0]; set(i, j, c);
        }
        const X = (k) => { for (let i = 2; i < w - 2; i++) { const j = 2 + rnd((i - 2) / (w - 5) * (h - 5)), u = k ? w - 1 - i : i; set(u, j, P[3]); if (j + 1 < h - 2) set(u, j + 1, P[2]); if (j + 2 < h - 2) set(u, j + 2, P[0]); } };
        if (kind === 0) X(0); else if (kind === 1) { X(0); X(1); } else if (kind === 3) { const m = w >> 1; for (let j = 0; j < h; j++) { set(m - 1, j, P[3]); set(m, j, P[2]); set(m + 1, j, P[0]); } }   // travessa em pé
        else if (kind === 4) { for (const u of [3, w - 5]) for (let j = -D; j < h; j++) { set(u, j, '#8c93a4'); set(u + 1, j, j < 0 ? '#c4cad6' : '#4a4d5c'); } }   // cintas de ferro
        else if (kind === 5) { const m = w >> 1, n = 2 + ((h - 6) >> 1); [[0, 0], [-1, 1], [0, 1], [1, 1], [0, 2]].forEach((d) => set(m + d[0], n + d[1], '#c8443a')); }   // marca pintada
        [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].forEach((c) => set(c[0], c[1], P[0]));
        if (kind === 6) { const F = [['#7a1c22', '#c43a34', '#f0705a'], ['#8a4a10', '#e08a24', '#ffc470'], ['#3a6a24', '#6aa83c', '#b0e070']][floor(h2(3, 3, s) * 3)]; for (let i = 1; i < w - 1; i++) { set(i, -1, P[0]); set(i, -2, F[0]); } for (let i = 1; i < w - 2; i += 3) { const t = -3 - (h2(i, 1, s) > 0.5 ? 1 : 0); set(i, t, F[2]); set(i + 1, t, F[1]); set(i, t + 1, F[1]); set(i + 1, t + 1, F[0]); set(i + 2, t + 1, F[0]); } }   // aberta, com frutas
    }
    function sack(B, x, base, s) { const C = ['#5c4630', '#8c7048', '#b89a66', '#dcc490']; [[3, 4], [2, 6], [1, 8], [0, 10], [0, 10], [0, 10], [1, 9]].forEach((q, j) => { for (let i = 0; i < q[1]; i++) B.set(x + q[0] + i, base - 6 + j, C[i < 2 ? 3 : i > q[1] - 3 ? 1 : j > 5 ? 1 : h2(i, j, s) > 0.8 ? 1 : 2]); }); B.rect(x + 3, base - 8, 4, 1, C[3]); B.rect(x + 4, base - 7, 3, 1, '#7a2a24'); }
    function buildPile(S, w, h) {
        const B = new PX.Buf(w, h), n = S.length, s0 = S.reduce((a, q) => (Math.imul(a, 31) + q.seed) | 0, n), R = (k) => h2(k, 17, s0), z = max(0.6, min(2, S[0].w / 22)), bh = rnd(12 * z), D = 4, x0 = rnd(S[0].x - S[0].w / 2), x1 = rnd(S[n - 1].x + S[n - 1].w / 2) + 1;
        const footAt = (x) => { let a = S[0], b = S[0]; for (const q of S) { if (q.x <= x) a = q; if (b.x < x) b = q; } return a === b || b.x <= a.x ? a.y : rnd(a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)); }, up = Math.max(...S.map((q) => q.up)); let id = 0;
        const kindOf = (last) => { const k = [0, 1, 0, 3, 4, 2, 5, 1, 0][floor(R(id + 200) * 9)]; return k === last ? (k + 1) % 6 : k; }, wood = () => PLANK[[0, 0, 1, 2, 0][floor(R(id + 300) * 5)]];
        /* camada de baixo: caixas lado a lado, ocupando a fileira inteira */
        const span = x1 - x0, c = max(n === 1 ? 2 : 3, rnd(span / (13.4 * z))), cuts = [x0]; for (let i = 1; i < c; i++) cuts.push(rnd(x0 + span * i / c + (R(i) - 0.5) * 3 * z)); cuts.push(x1);
        let low = [], last = -1; for (let i = 0; i < c; i++) { const a = cuts[i], b = cuts[i + 1]; id++; last = kindOf(last); low.push({ a, b, y: footAt((a + b) / 2), k: last, P: wood(), s: s0 + id }); }
        const layers = [low], most = (n === 1 ? 2 : n < 4 ? 2 : 3) + (n > 1 ? up : 0);
        /* camadas de cima: cada caixa apoiada em duas de baixo (ou alinhada com uma), em blocos seguidos, menores a cada andar */
        for (let l = 1; l < min(4, most); l++) {
            const lo = layers[l - 1], T = []; if (!lo.length) break; const keep = l === 1 ? (n === 1 ? 0.5 : 0.78) : 0.55, m = lo.length, want = max(1, floor((m - (l === 1 && n === 1 ? 0 : 0.4)) * keep)), from = floor(R(l + 60) * (m - want + 0.99)), hole = want > 3 ? from + 1 + floor(R(l + 70) * (want - 2)) : -1, sh = R(l + 80) > 0.5 && from + want < m ? 0.5 : 0; last = -1;
            for (let i = from; i < from + want; i++) { if (i === hole && l > 1) continue; const q = lo[i], e = lo[i + 1]; if (sh && (!e || e.a - q.b > 1)) continue; id++; last = kindOf(last); const wd = q.b - q.a, a = rnd(q.a + (sh ? wd * 0.5 : 0) + (R(id + 90) - 0.5) * 1.6), b = a + rnd(wd * (0.88 + R(id + 100) * 0.1)); if (T.length && a < T[T.length - 1].b) { const t = T[T.length - 1].b; T.push({ a: t, b: max(t + 8, b), y: (sh ? min(q.y, e.y) : q.y) - bh - 1, k: last, P: wood(), s: s0 + id }); } else T.push({ a, b, y: (sh ? min(q.y, e.y) : q.y) - bh - 1, k: last, P: wood(), s: s0 + id }); }
            layers.push(T);
        }
        layers.forEach((T, l) => T.forEach((q, i) => {
            const open = !(layers[l + 1] || []).some((t) => t.a < q.b && t.b > q.a); box(B, q.a, q.y, q.b - q.a, bh, q.P, open && h2(q.s, 5, 5) > 0.72 ? 6 : q.k, q.s); const t = T[i - 1]; if (t && q.a - t.b < 1) for (let j = 0; j < bh; j++) B.set(q.a, q.y - j, q.P[0]);   // fresta entre vizinhas
            if (l) for (let i2 = q.a; i2 < q.b + 1; i2++) if (B.get(i2, q.y + 1)) B.set(i2, q.y + 1, '#2a1812');   // sombra no tampo de baixo
        }));
        /* na frente: um saco ou uma caixinha solta, de vez em quando */
        S.forEach((q, i) => { const r = (k) => h2(k, 23, q.seed), x = rnd(q.x + (r(1) - 0.5) * 12); if (r(2) < (n === 1 ? 0.22 : 0.34)) { if (r(3) > 0.45) sack(B, x - 5, q.y + 1, q.seed); else box(B, x - 4, q.y + 1, 9, 7, PLANK[floor(r(4) * 3)], 3, q.seed); } });
        return B.outline();
    }

    /* ============================ CHÃO ============================ */
    /* distância (negativa = dentro) até as manchas ovais das peças e as ligações entre elas */
    function field(G, near, rx, ry, dy) {
        const N = G.map((o) => [CX(o), FY(o) - dy, W(o) / 2 + rx, info.get(o)]), J = [];
        for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = G[i], b = G[j]; if (b.x - a.x - W(a) <= near[0] && a.x - b.x - W(b) <= near[0] && b.y - a.y - H(a) <= near[1] && a.y - b.y - H(b) <= near[1]) J.push([N[i], N[j]]); }
        const q = ry; return (x, y) => {
            let d = 1e9, o = N[0]; for (const n of N) { const u = x - n[0], v = (y - n[1]) * n[2] / q, e = (Math.hypot(u, v) - n[2]) * q / n[2] * 1.4; if (e < d) { d = e; o = n; } }
            for (const [a, b] of J) { const ux = b[0] - a[0], uy = (b[1] - a[1]) * 1.5, k = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * 1.5 * uy) / (ux * ux + uy * uy || 1))), e = Math.hypot(x - a[0] - ux * k, (y - a[1]) * 1.5 - uy * k) - q * 1.2; if (e < d) { d = e; o = k < 0.5 ? a : b; } } return [d, o[3]];
        };
    }
    function paintPatch(G, box, F, dot) {
        const x0 = floor(box.x / U) * U, y0 = floor(box.y / U) * U, w = Math.ceil(box.w / U), h = Math.ceil(box.h / U), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), id = g.createImageData(w, h), D = id.data;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x * U + 1, Y = y0 + y * U + 1, [d, f] = F(X, Y); if (d > 26) continue; const q = dot(d, f, x, y, X - box.x, Y - box.y); if (!q) continue; const i = (y * w + x) * 4; D[i] = q[0]; D[i + 1] = q[1]; D[i + 2] = q[2]; D[i + 3] = q[3] || 255; }
        g.putImageData(id, 0, 0); return { c, x: x0 - box.x, y: y0 - box.y, w: w * U, h: h * U };
    }
    function hole(g) {   // buraco escuro em volta do pé da rocha, beirada levantada e torrões do próprio chão
        const s0 = g.G.reduce((a, o) => (a ^ info.get(o).seed) | 0, 5), F = field(g.G, GAP.rock, 3, 11, 6);
        return paintPatch(g.G, g.box, F, (d, f, x, y, wx, wy) => {
            const k = f.t.kind; if (k === 'water') return d < 5 && d > 1.5 && h2(x >> 1, y, s0) > 0.45 ? [214, 240, 252, 150] : null; const c = rgb(f.t.col), n = h2(x, y, s0), e = d + (soft(wx, wy, 13, s0) - 0.5) * 9 + (soft(wx, wy, 5, s0 + 1) - 0.5) * 4;
            if (e < 0) return lum(PXmix(c, [24, 16, 22], 0.62), e > -2.2 ? 0.95 : n > 0.8 ? 0.8 : 0.62);
            if (e < 3.4) return k === 'snow' ? lum([246, 250, 255], n > 0.3 ? 1 : 0.93) : k === 'grass' ? (n > 0.35 ? lum(c, n > 0.8 ? 1.3 : 1.08) : null) : lum(c, n > 0.72 ? 1.34 : 1.2); if (e < 5.2 && n > 0.25) return lum(c, 0.76);
            const S = rgb(stone(k)[n > 0.5 ? 3 : 2]), p = 1 - (e - 5) / 15; if (p <= 0) return null; const b = h2(x >> 1, y >> 1, s0 + 7);
            if (b < 0.09 * p) return (y & 1) ? lum(S, 0.6) : S; if (h2(x >> 1, y, s0 + 9) < 0.2 * p) return lum(c, n > 0.5 ? 1.18 : 0.8);
            if (k === 'stone' || k === 'ash') { const a = Math.atan2(wy - g.box.h / 2, wx - g.box.w / 2) * 5 + soft(wx, wy, 9, s0) * 1.5; if (abs(a - rnd(a)) < 0.05 + 0.04 * p && p > 0.35) return lum(c, 0.55); } return null;   // laje: rachas saindo do buraco
        });
    }
    function shade(g) {   // sombra das caixas e uma palhinha caída em volta
        const s0 = g.G.reduce((a, o) => (a ^ info.get(o).seed) | 0, 3), F = field(g.G, GAP.crate, 4, 9, 6);
        return paintPatch(g.G, g.box, F, (d, f, x, y, wx, wy) => { if (d + (h2(x, y, s0) - 0.5) * 2 < 0) return [16, 10, 26, 92]; return f.t.kind !== 'water' && d < 14 && h2(x >> 1, y, s0 + 3) < 0.05 ? ((x & 1) ? [214, 178, 96] : [150, 112, 50]) : null; });
    }
    const PXmix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

    /* ============================ JARDIM ============================ */
    const LEAF = ['#1d4a2a', '#2f7a3a', '#4fae48', '#8fd86a'];
    const PET = [['#8a2a50', '#d8487a', '#ff86a4', '#ffd0da'], ['#4a2a86', '#8a54d0', '#b98af0', '#e8d6ff'], ['#9a5a14', '#e09a24', '#ffd04a', '#fff2a8'], ['#8a90a8', '#c4cad8', '#f0f2f4', '#ffffff'], ['#24407e', '#3c6cc0', '#6aa4ec', '#c4e2ff'], ['#7a1c22', '#c43a34', '#f06a4e', '#ffb08a']];
    function flowerAt(b, x, y, kind, P, ht, s) {   // uma planta: y = pé, ht = altura do cabo
        const t = y - ht, set = (i, j, c) => b.set(x + i, j, c); for (let j = t; j <= y; j++) set(0, j, LEAF[j > y - 2 ? 0 : 1]);
        if (ht > 3) { const d = s > 0.5 ? 1 : -1; set(-d, y - 1, LEAF[2]); set(-2 * d, y - 2, LEAF[2]); set(d, y - 2, LEAF[1]); set(2 * d, y - 3, LEAF[3]); } set(-1, y, LEAF[1]); set(1, y, LEAF[1]);
        if (kind === 0) { set(-1, t - 1, P[3]); set(1, t - 1, P[2]); [-1, 0, 1].forEach((i) => { set(i, t, P[i < 0 ? 3 : i ? 1 : 2]); set(i, t + 1, P[i > 0 ? 1 : 2]); }); set(0, t + 2, P[0]); }   // tulipa
        else if (kind === 1) { for (let j = 0; j < 5; j++) { set(0, t - 2 + j, P[j < 2 ? 3 : 2]); if (j) { set(-1, t - 2 + j, P[j & 1 ? 2 : 3]); set(1, t - 2 + j, P[j & 1 ? 1 : 2]); } } }   // lavanda
        else if (kind === 2) { [[-1, -1, 3], [0, -1, 3], [1, -1, 2], [-2, 0, 3], [2, 0, 1], [-1, 1, 2], [0, 1, 1], [1, 1, 1], [-1, 0, 2], [1, 0, 2]].forEach((q) => set(q[0], t + q[1], P[q[2]])); set(0, t, P === PET[2] ? '#a8561c' : '#ffd04a'); }   // margarida
        else if (kind === 3) { [[0, -1, 3], [-1, 0, 2], [1, 0, 2], [0, 1, 1]].forEach((q) => set(q[0], t + q[1], P[q[2]])); set(0, t, P === PET[2] ? '#a8561c' : '#ffe27a'); }   // miudinha
        else { set(-1, t, LEAF[2]); set(1, t, LEAF[3]); set(0, t - 1, LEAF[3]); set(-2, t + 1, LEAF[2]); set(2, t + 1, LEAF[1]); }   // folhagem
    }
    const colOf = (o) => { const n = Number(o.id), v = (isFinite(n) ? abs(floor(n)) : 0) % 12 + 1; return floor(Art.hash(v * 2.1) * 4); };   // a mesma cor que a flor tem sozinha
    function bed(g) {   // as plantas do jardim, em coordenadas relativas ao canto do grupo; cada uma pertence à flor mais próxima
        if (g.plants) return g.plants; const F = field(g.G, GAP.flower, 3, 13, 9), s0 = g.G.reduce((a, o) => (a ^ info.get(o).seed) | 0, 9), cols = g.G.map(colOf), extra = floor(h2(s0, 1, 2) * 6), L = [], b = g.box;
        for (let y = 12; y < b.h; y += 7) for (let x = 6 + ((y / 7) & 1) * 5; x < b.w; x += 10) {
            const c = floor(x / 5), r = floor(y / 7), R = (k) => h2(c + k * 131, r, s0), px = x + (R(1) - 0.5) * 7, py = y + (R(2) - 0.5) * 5, [d, f] = F(b.x + px, b.y + py); if (d > -1.5 || R(3) < 0.1) continue;
            const edge = d > -5, own = R(4), col = own < 0.62 ? cols[f.i] : own < 0.88 ? cols[floor(R(5) * cols.length)] : extra, small = edge || R(6) < 0.24, kind = R(7) < (edge ? 0.34 : 0.16) ? 4 : small ? 3 : col === 0 || col === 5 ? 0 : col === 1 || col === 4 ? 1 : 2;
            L.push({ x: px, y: py, i: f.i, kind, col, ht: kind === 4 ? 1 + rnd(R(8)) : small ? 2 + rnd(R(8) * 2) : 5 + rnd(R(8) * 4), s: R(9) });
        }
        return (g.plants = L);
    }
    function flower(ctx, o) {   // true = esta flor faz parte de um jardim e já foi desenhada
        const f = info.get(o); if (!f || !f.g || !PX.on()) return false; const g = f.g, b = g.box;
        const c = (g.cut || (g.cut = []))[f.i] || (g.cut[f.i] = (() => {
            const L = bed(g).filter((p) => p.i === f.i).sort((p, q) => p.y - q.y); if (!L.length) return { x: 0, y: 0 }; const X = floor((b.x + min(...L.map((p) => p.x))) / U) - 4, Y = floor((b.y + min(...L.map((p) => p.y))) / U) - 16, w = Math.ceil((b.x + max(...L.map((p) => p.x))) / U) + 5 - X, h = Math.ceil((b.y + max(...L.map((p) => p.y))) / U) + 3 - Y;
            const P = L.map((p) => [rnd((b.x + p.x) / U) - X, rnd((b.y + p.y) / U) - Y, p]), key = 'j' + w + 'x' + h + P.map((q) => q[0] + ',' + q[1] + ',' + q[2].kind + q[2].col + q[2].ht).join(';');
            return { x: X * U, y: Y * U, c: sprites(key, () => { const B = new PX.Buf(w, h); P.forEach((q) => { const one = new PX.Buf(w, h); flowerAt(one, q[0], q[1], q[2].kind, PET[q[2].col], q[2].ht, q[2].s); if (q[2].kind !== 4) rim(one, B, q[0], q[1], q[2].ht); else for (let i = 0; i < one.p.length; i++) if (one.p[i]) B.p[i] = one.p[i]; }); return solid(B.canvas()); }) };
        })());
        if (c.c) { const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c.c, c.x, c.y, c.c.width * U, c.c.height * U); ctx.imageSmoothingEnabled = pre; } return true;
    }
    function rim(a, B, x, y, ht) {   // contorno escuro só em volta da flor (não do cabo), para ela se destacar da folhagem
        for (let j = y - ht - 4; j <= y - ht + 4; j++) for (let i = x - 4; i <= x + 4; i++) if (!a.get(i, j) && (a.get(i - 1, j) || a.get(i + 1, j) || a.get(i, j - 1) || a.get(i, j + 1))) B.set(i, j, '#17351f'); for (let j = max(0, y - ht - 5); j < min(B.h, y + 2); j++) for (let i = max(0, x - 4); i < min(B.w, x + 5); i++) { const c = a.get(i, j); if (c) B.set(i, j, c); }
    }
    function soilBed(g) {   // terra fofa coberta de folhas; na beirada a folhagem desmancha no chão do lugar
        const s0 = g.G.reduce((a, o) => (a ^ info.get(o).seed) | 0, 9), F = field(g.G, GAP.flower, 3, 13, 9), L = LEAF.map(rgb), E = [[62, 42, 28], [84, 58, 38], [48, 32, 24]];
        return paintPatch(g.G, g.box, F, (d, f, x, y, wx, wy) => {
            const e = d + (soft(wx, wy, 12, s0) - 0.5) * 8, n = h2(x, y, s0), v = soft(wx, wy, 7, s0 + 2); if (e > 6) return null; if (e > 0) return f.t.kind === 'grass' ? (n < 0.5 - e * 0.07 ? L[n < 0.12 ? 2 : 1] : null) : n < 0.62 - e * 0.09 ? (n < 0.3 ? L[1] : E[0]) : null;
            if (e > -2.6) return n > 0.55 ? L[2] : n > 0.12 ? L[1] : L[3]; if (v > 0.5) return n > 0.82 ? L[2] : n > 0.4 ? L[1] : L[0]; return n > 0.86 ? L[1] : E[n > 0.6 ? 1 : n > 0.2 ? 0 : 2];
        });
    }
    const patchOf = (q, make, k) => q.p || (q.p = patches(k + (q.box.x & 1) + (q.box.y & 1) + q.G.map((o) => { const f = info.get(o); return [o.x - q.box.x, o.y - q.box.y, W(o), H(o), f.seed, f.t.kind, f.t.col].join(); }).join(';'), () => make(q)));
    /* adianta o chão e a planta de uma peça que está por entrar na tela (warm.js); true = é flor ou caixa de um grupo, e não tem outro desenho */
    function prep(g, o, T) {
        const f = info.get(o); if (!f || !f.g || !PX.on()) return false;
        if (isRock(o)) { patchOf(f.g, hole, 'r'); return false; } if (isFlower(o)) { patchOf(f.g, soilBed, 'f'); return flower(g, o); } patchOf(f.g, shade, 'c'); return crate(g, o, T);
    }
    function ground(g, V) {   // dentro da camada do chão: na câmera inclinada deita junto com ele
        if (!PX.on()) return; const pre = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        for (const [L, make, k] of [[state.rocks, hole, 'r'], [state.beds, soilBed, 'f'], [state.piles, shade, 'c']]) for (const q of L) {
            if (!seen(q.box, V)) continue; patchOf(q, make, k); g.drawImage(q.p.c, q.box.x + q.p.x, q.box.y + q.p.y, q.p.w, q.p.h);
        }
        g.imageSmoothingEnabled = pre;
    }

    /* ---------- visitantes: tudo sai do relógio, nada fica guardado nem passa pelo servidor ---------- */
    const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
    const fair = () => { const E = root.Env; try { return !E || (E.mapKind(state.m) === 'open' && E.daylight() > 0.35 && E.rainLevel() < 0.25); } catch (e) { return true; } };
    /* passeio de flor em flor: chega de fora, para em algumas flores e vai embora */
    function trip(g, s, t, life, stay, far) {
        const L = g.blooms || (g.blooms = bed(g).filter((p) => p.kind < 3)); if (!L.length) return null; const n = floor(life / stay), k = floor(t / stay), u = (t - k * stay) / stay, side = h2(s, 4, 1) > 0.5 ? 1 : -1;
        const stop = (i) => { if (i < 0 || i >= n) return { x: g.box.x + g.box.w / 2 + side * (i < 0 ? 1 : -1) * far, y: g.box.y + g.box.h / 2, z: far * 0.55 }; const p = L[floor(h2(i, 5, s) * L.length)]; return { x: g.box.x + p.x, y: g.box.y + p.y + 1, z: p.ht * U + 3, p }; }, a = stop(k - 1), b = stop(k), m = ease(u / 0.42);
        return { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, z: a.z + (b.z - a.z) * m + sin(m * Math.PI) * 9, dir: abs(b.x - a.x) > 2 && u < 0.42 ? Math.sign(b.x - a.x) : 0, rest: u >= 0.42 && k < n, k };
    }
    function bee(c, q, T, s) {
        const x = rnd((q.x + sin(T * 5 + s) * (q.rest ? 3 : 5)) / U) * U, y = rnd((q.y - q.z - 5 + cos(T * 7 + s) * 2.4) / U) * U, d = q.dir || (sin(T * 0.8 + s) > 0 ? 1 : -1), R = (i, j, w, h, col) => { c.fillStyle = col; c.fillRect(x + (d > 0 ? i : -i - w), y + j, w, h); };
        c.fillStyle = 'rgba(16,10,26,.22)'; c.fillRect(x - 2, rnd(q.y / U) * U, 4, 2); R(-4, 0, 8, 4, '#2a1a14'); R(-2, -2, 4, 2, '#2a1a14'); R(-2, 0, 2, 4, '#ffc93a'); R(2, 0, 2, 4, '#ffc93a'); R(-2, 4, 6, 1, '#7a4a14'); if (floor(T * 24) & 1) { R(-4, -4, 4, 3, 'rgba(236,248,255,.92)'); } else R(-2, -5, 4, 4, 'rgba(214,236,250,.8)');
    }
    const BIRD = ['....ggg.....', '...gGGgg....', '...gGkGgbbbb', '...ggrr.....', '..gGGrw.....', '.gGGgww.....', 'dggggw......', 'dd.g........', 'd...........'], BC = { g: '#1f7a4c', G: '#4cc878', k: '#14101c', b: '#3a3040', r: '#e0305a', w: '#f2f0e4', d: '#155a4a' };
    const birdCv = () => PX.cached('beijaflor', () => { const B = new PX.Buf(14, 11); B.map(BIRD, 1, 1, BC); B.outline(); return solid(B.canvas()); });
    function bird(c, q, T) {   // o bico fica encostado na flor enquanto as asas batem
        const d = q.dir || q.face, x = rnd((q.x - (q.rest ? d * 21 : 0)) / U) * U, y = rnd((q.y - q.z - 4 + sin(T * 6) * 1.6) / U) * U; c.fillStyle = 'rgba(16,10,26,.22)'; c.fillRect(x - 6, rnd(q.y / U) * U, 12, 2);
        c.save(); c.translate(x, y); if (d < 0) c.scale(-1, 1); c.imageSmoothingEnabled = false; const f = floor(T * 26) % 3, wing = (col, pts) => { c.fillStyle = col; pts.forEach((r) => c.fillRect(r[0] * U, r[1] * U, r[2] * U, U)); };
        c.drawImage(birdCv(), -7 * U, -4 * U, 14 * U, 11 * U); if (f === 0) wing('rgba(150,226,190,.95)', [[-6, -7, 3], [-6, -6, 4], [-5, -5, 4], [-4, -4, 4], [-3, -3, 4], [-2, -2, 3]]); else if (f === 1) wing('rgba(196,240,216,.75)', [[-8, -2, 4], [-7, -1, 6], [-5, 0, 6], [-3, 1, 3]]); else wing('rgba(120,204,166,.9)', [[-3, 1, 4], [-4, 2, 4], [-5, 3, 4], [-6, 4, 3], [-6, 5, 2]]);
        c.restore();
    }
    function queue(Q, V, T) {
        if (!PX.on() || !state.beds.length || (root.Quality && root.Quality.level === 0) || !fair()) return; const now = T + (NG._t || 0);
        for (const g of state.beds) {
            if (g.G.length < 3 || !seen(g.box, V) || g.G.every((o) => o.active === false)) continue; const s = info.get(g.G[0]).seed % 9973, cold = g.G.filter((o) => info.get(o).t.kind === 'snow').length * 2 > g.G.length; if (cold) continue;
            for (let i = 0; i < min(3, 1 + floor(g.G.length / 4)); i++) { const life = 21, cyc = 31 + i * 9, t = (now + s * 1.7 + i * 13) % cyc, round = floor((now + s * 1.7 + i * 13) / cyc); if (t > life + 3) continue; const q = trip(g, s + i * 71 + round * 13, t, life, 3, 170); if (q) Q.push({ type: 'fn', sortY: q.y + 0.5, fn: (c) => bee(c, q, T, i * 2 + s) }); }
            const cyc = 74, t = (now + s * 3.1) % cyc, life = 13.2; if (t < life + 2.2) { const q = trip(g, s + 500 + floor((now + s * 3.1) / cyc) * 17, t, life, 2.2, 260); if (q) { q.face = h2(q.k, 8, s) > 0.5 ? 1 : -1; Q.push({ type: 'fn', sortY: q.y + 0.6, fn: (c) => bird(c, q, T) }); } }
        }
    }

    const NG = root.NatGroup = { frame, ground, prep, terrain: (x, y) => terrainAt(state.m, state.paints || [], x, y), flower, crate, queue, hit, touch, stand, pick, of: (o) => { const f = info.get(o); return f && f.g ? f.g.G : [o]; }, _t: 0, _state: () => state,
        /* troca o mapa que está sendo lido (scenery.js desenha peças do mapa vizinho); devolve o de antes */
        _swap(s) { const was = { info, state }; info = s ? s.info : new WeakMap(); state = s ? s.state : { m: null, sig: 0, rocks: [], beds: [], piles: [] }; return was; }, _row: rowOf };
})(typeof window !== 'undefined' ? window : globalThis);
