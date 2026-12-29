/* ============================================================
   DRAGONMOOR - VILA VIVA NA TELA (servidor: vivosrv.js; regras: vivosim.js; tabelas: vivodata.js)
   • O servidor manda o PLANO de cada morador (de onde, até onde, de que hora a que hora, fazendo o quê) e só quando muda. Aqui ele vira gente andando:
     a posição sai do relógio do servidor, então todo mundo vê o mesmo morador no mesmo lugar. Nada disto é salvo no mundo (marca vv).
   • Caminho: calculado uma vez por viagem, com o chão do guia (Guia._.solids: rua custa menos, casa e árvore barram) e guardado.
   • Loja do Ferreiro e taverna da vila: vitrine com estoque de verdade. Quadro de avisos: encomendas. Clique num morador: quem é e o que está fazendo.
   • Luta (golpes decididos no servidor, vivoluta.js): threat(bicho) diz a quem ele revida ou de quem foge, near() quem assusta a caça, scent() avisa que um bicho bravo sentiu um morador.
   • Vida da vila: casa apaga a luz quando o dono dorme (dark), sino da igreja, chuva manda todo mundo para dentro, carroça da caravana, cachorro e gato, tocha dos guardas à noite (lights).
   API: ask(pedido) · onSync(resposta) · touch(peça) · isBoard(peça) · noSell() · board() · N (planos)
   ============================================================ */
(function () {
    'use strict';
    const V = 'lumbridge', $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), fn = (n) => Number(n || 0).toLocaleString('pt-BR');
    const say = (t, c) => { try { setActionText(t, c || '#f1c40f'); } catch (e) { } }, nm = (n) => { try { return Labels.tr(n); } catch (e) { return n; } }, sfx = (n) => { try { Sfx.play(n); } catch (e) { } }, online = () => typeof isOfflineMode === 'undefined' || !isOfflineMode;
    const G = () => (typeof gameMaps !== 'undefined' && gameMaps) || {}, here = () => G()[currentMap], building = () => typeof isDevBuildMode !== 'undefined' && isDevBuildMode;
    let seq = 0, off = 0, on = false, raid = null, al = {}, hurt = {}, talk = [], cv = null, wet = false, paused = false, va = []; const N = {}, W = {}, ents = new Map();   // N: plano · W: quem é · ents: boneco no mapa
    const now = () => Date.now() + off, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
    const rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

    /* ============================ DO SERVIDOR ============================ */
    const ask = (p) => { p.vv = seq; if (va.length) { p.va = va; va = []; } };
    function onSync(d) {
        if (d.t) { const o = d.t - Date.now(); off = Math.abs(o - off) > 1500 || !off ? o : off + (o - off) * 0.1; }
        const v = d.vv; if (!v) return; if (!v.s) { if (on) { on = false; seq = 0; clear(); } return; } on = true; seq = v.s; paused = !!v.p;
        (v.w || []).forEach((w) => { W[w[0]] = { n: w[1], job: w[2], look: w[3] || (w[2] === 'guarda' ? ['guard', '#5a6a86', '#c0392b'] : 0) }; delete npcDB['vv_' + w[0]]; });
        for (const i in v.n || {}) { const a = v.n[i]; N[i] = { k: a[0], m: a[1], a: [a[2], a[3]], b: [a[4], a[5]], t0: a[6], t1: a[7], i: a[8] }; }
        al = v.al || {}; hurt = v.h || {}; if (v.f) talk = v.f; cv = v.c || null; wet = !!v.ch; hot(); if (v.g) v.g.forEach((e, k) => setTimeout(blow, k * 130, e)); const old = raid; raid = v.r || null; if (old && (!raid || raid.id !== old.id)) dropRaid(old); if (raid && currentMap === raid.m && (!old || old.id !== raid.id)) { const t = 'Monstros no portão ' + ({ portao_o: 'oeste', portao_l: 'leste', portao_n: 'norte', portao_s: 'sul' }[raid.g] || '') + '! Os guardas estão indo.'; say(t, '#ff9d3a'); ring(9, 0.32); }
    }
    function clear() { for (const [, o] of ents) rm(o); ents.clear(); if (raid) dropRaid(raid); raid = null; }
    const rm = (o) => { for (const k of [currentMap, o._m]) { const m = G()[k], j = m && m.entities ? m.entities.indexOf(o) : -1; if (j >= 0) m.entities.splice(j, 1); } };

    /* ============================ CAMINHO ============================ */
    const Z = 16, paths = new Map(); let grid = null, gridOf = null, budget = 0;
    function ground(m) {   // chão do mapa: refeito quando ele muda de tamanho ou de peças
        const key = m.entities.length - ents.size; if (grid && gridOf === m && Math.abs(grid.key - key) < 6) return grid; if (!window.Guia || !Guia._ || typeof getHitbox !== 'function') return null;
        const s = Guia._.solids(m); s.key = key; grid = s; gridOf = m; paths.clear(); return s;
    }
    function find(m, a, b) {   // A* com o custo do chão; volta a lista de pontos com a distância acumulada
        const S = ground(m); if (!S) return null; const { C, R, g, v } = S, cell = (p) => { let x = clamp(Math.floor(p[0] / Z), 0, C - 1), y = clamp(Math.floor(p[1] / Z), 0, R - 1); if (!g[y * C + x]) return y * C + x; let best = -1, bd = 1e9; for (let j = y - 9; j <= y + 9; j++) for (let i = x - 9; i <= x + 9; i++) if (i >= 0 && j >= 0 && i < C && j < R && !g[j * C + i]) { const d = (i - x) * (i - x) + (j - y) * (j - y) * 0.8; if (d < bd) { bd = d; best = j * C + i; } } return best; };
        const s = cell(a), e = cell(b); if (s < 0 || e < 0) return null; const T = C * R, D = new Float32Array(T).fill(1e9), F = new Int32Array(T).fill(-1), K = new Uint8Array(T), ex = e % C, ey = (e / C) | 0, H = [[0, s]]; D[s] = 0; let it = 0; const wet = window.Art && Art.isWater;
        const push = (f, i) => { H.push([f, i]); let k = H.length - 1; while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; const t = H[p]; H[p] = H[k]; H[k] = t; k = p; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let k = 0; for (;;) { const p = 2 * k + 1; let q = k; if (p < H.length && H[p][0] < H[q][0]) q = p; if (p + 1 < H.length && H[p + 1][0] < H[q][0]) q = p + 1; if (q === k) break; const t = H[q]; H[q] = H[k]; H[k] = t; k = q; } } return r; };
        while (H.length && it++ < 40000) {
            const c = pop()[1]; if (c === e) break; if (K[c]) continue; K[c] = 1; const x = c % C, y = (c / C) | 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= C || ny >= R) continue; const n = ny * C + nx; if (g[n] || (dx && dy && (g[y * C + nx] || g[n - dx]))) continue;
                let w = 1 + v[n] * 0.06; if (wet && Art.isWater(m, nx * Z + 8, ny * Z + 12)) w += 12; const d = D[c] + (dx && dy ? 1.414 : 1) * w; if (d < D[n]) { D[n] = d; F[n] = c; push(d + 1.35 * Math.hypot(nx - ex, ny - ey), n); }
            }
        }
        if (F[e] < 0 && e !== s) return null; const L = []; for (let c = e; c >= 0; c = F[c]) { L.push([(c % C) * Z + 8, ((c / C) | 0) * Z + 8]); if (c === s) break; } L.reverse(); L[0] = a; if (!g[clamp(Math.floor(b[1] / Z), 0, R - 1) * C + clamp(Math.floor(b[0] / Z), 0, C - 1)]) L[L.length - 1] = b;
        /* alisa: média dos vizinhos onde o chão deixa */
        const P = L.map((p, k) => { if (k < 2 || k > L.length - 3) return p; let x = 0, y = 0; for (let j = k - 2; j <= k + 2; j++) { x += L[j][0]; y += L[j][1]; } x /= 5; y /= 5; return g[Math.floor(y / Z) * C + Math.floor(x / Z)] ? p : [x, y]; });
        let sum = 0; const q = P.map((p, k) => { if (k) sum += Math.hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1]); return [p[0], p[1], sum]; }); q.len = sum; return q;
    }
    function route(a, b) {
        const m = here(), k = currentMap + a + '>' + b; if (gridOf !== m) ground(m); let p = paths.get(k); if (p !== undefined) return p; if (budget < 1) return undefined; budget--; try { p = find(m, a, b); } catch (e) { p = null; }
        if (paths.size > 60) paths.delete(paths.keys().next().value); paths.set(k, p); return p;
    }
    function along(p, f) { const d = p.len * f; let a = 0, b = p.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (p[c][2] <= d) a = c; else b = c; } const u = p[a], v = p[b] || u, t = v[2] > u[2] ? (d - u[2]) / (v[2] - u[2]) : 0; return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]; }
    const freeAt = (x, y) => { const S = grid; if (!S) return true; const i = Math.floor(y / Z) * S.C + Math.floor(x / Z); return x > 20 && y > 40 && !S.g[i] && !(window.Art && Art.isWater && Art.isWater(here(), x, y + 4)); };

    /* ============================ BONECOS ============================ */
    const TOOL = { corta: 'axe', minera: 'pickaxe', planta: 'hammer', colhe: 'hammer' }, INSIDE = new Set(['dorme', 'dentro', 'cura', 'forja', 'cozinha', 'pasto', 'esconde', 'reza']), HOLD = { cacador: 'bow', lenhador: 'axe', minerador: 'pickaxe', guarda: 'spear' };
    /* ---------- luta: quem está com quem ---------- */
    const by = new Map(); function hot() { by.clear(); for (const i in al) { const k = String(al[i][0]); if (!by.has(k)) by.set(k, i); } }
    const find1 = (id) => { const L = here() && here().entities; if (!L) return null; for (const e of L) if (e && e.type === 'enemy' && String(e.id) === id) return e; return null; };
    /* para quem este bicho olha agora: o morador que luta com ele, ou o guarda mais perto (monstro do portão) */
    function threat(o) {
        if (!on) return null; if (o.vvr) { let b = null, bd = 420; for (const [i, q] of ents) { if (!N[i] || N[i].k !== 'luta') continue; const d = Math.hypot(q._x - o.x, q._y - o.y); if (d < bd) { bd = d; b = q; } } return b ? { x: b._x + (o.x + 15 < b._x ? -22 : 22), y: b._y - 14 } : null; }
        if (!by.size) return null; const i = by.get(String(o.id)); if (i === undefined || !al[i][1]) return null; const q = ents.get(i), c = o.x + (o.w || 30) / 2; return q ? { x: q._x + (al[i][1] === 2 ? 0 : c < q._x ? -24 : 24), y: q._y - 14 } : null;   // para ao lado, sem subir em cima da pessoa
    }
    const near = (chk) => { if (on) for (const [i, q] of ents) if (!q.vvq && N[i] && N[i].k !== 'caido') chk(q._x, q._y - 14); };
    function scent(o, cx, cy, R) {   // só o navegador que move os bichos chama
        if (!on || !ents.size || o.vvr || by.has(String(o.id))) return; if (o._vs > 0) { o._vs--; return; } o._vs = 40; let b = '', bd = R * 0.95; for (const [i, q] of ents) { if (q.vvq || al[i] || !N[i] || N[i].k === 'caido' || N[i].k === 'luta') continue; const d = Math.hypot(q._x - cx, q._y - 14 - cy); if (d < bd) { bd = d; b = i; } }
        if (b && va.length < 4 && (!window.LOS || LOS.clear(cx, cy, ents.get(b)._x, ents.get(b)._y - 14, here().entities))) { va.push([b, String(o.id)]); o._vs = 150; }
    }
    const float = (x, y, t, c) => { if (Math.hypot(player.x - x, player.y - y) < 900) try { addFloatingText(x, y, t, c); } catch (e) { } };
    function blow(e) {   // um golpe: [morador, bicho, dano no bicho, dano no morador, fala]
        const o = ents.get(e[0]), m = find1(String(e[1])), T = performance.now(); if (!o) return; const bow = W[e[0]].job === 'cacador' && m && Math.hypot(m.x - o._x, m.y - o._y) > 60, wait = bow ? 330 : 140;
        if (e[2]) { o._sh = T; if (m) { if (bow) { shots.push({ x: o._x, y: o._y - 24, e: m, t: T, miss: e[2] < 0 }); sfx2('bow', o._x, o._y); } setTimeout(() => { if (e[2] > 0) { float(m.x + (m.w || 30) / 2, m.y - 4, String(e[2]), '#ffd27a'); sfx2('hit', m.x, m.y); try { Art.burst(m.x + (m.w || 30) / 2, m.y + (m.h || 30) / 2, '#c33', 4, 1); } catch (er) { } } else float(m.x + (m.w || 30) / 2, m.y - 4, 'errou', '#cfd6df'); }, wait); } }
        if (e[3]) { if (m) m.attackCooldown = 70; setTimeout(() => { if (e[3] > 0) { o._ow = performance.now(); float(o._x, o._y - 52, '-' + e[3], '#ff6a5a'); sfx2('hurt', o._x, o._y); try { Art.burst(o._x, o._y - 22, '#d33', 6, 1); } catch (er) { } } else float(o._x, o._y - 52, 'desviou', '#bfe6ff'); }, 170); }
        if (e[4]) { if (e[4][0] === '+') setTimeout(float, 500, o._x, o._y - 60, e[4], '#8fe39f'); else { o._say = e[4]; o._sayT = T + 2600; } }
    }
    /* a ficha do morador só existe aqui no navegador. O mundo recarregado troca o npcDB inteiro: volta na hora */
    function card(i) { const w = W[i], k = 'vv_' + i; if (!w || !w.look) return false; if (!npcDB[k]) npcDB[k] = { name: w.n, group: 'npc', species: w.look[0], behavior: 'npc', w: 32, h: 44, hp: 0, maxHit: 0, xp: 0, c1: w.look[1], c2: w.look[2], lootStr: '', dialog: '', shopStr: '', desc: 'Morador da vila.', vv: i }; return true; }
    const seen = (i, a) => a.m === currentMap && card(i) && !(INSIDE.has(a.k) && currentMap === V) && W[i].job !== 'ferreiro' && W[i].job !== 'taverneiro' && a.k !== 'dorme';
    /* trabalho parado no lugar: a ferramenta sobe e desce; o som é baixinho e só de perto */
    function swing(o, kind, face) { const beat = kind === 'axe' ? 1.25 : kind === 'pickaxe' ? 1.4 : 1.9, sd = o._sd; return (t) => { const p = ((t + sd) / beat) % 1, a = p < 0.38 ? 0.06 + p / 0.38 * 0.28 : p < 0.5 ? 0.35 + (p - 0.38) / 0.12 * 0.65 : p < 0.66 ? 1 : 0; if (a === 1 && !o._hit) { o._hit = 1; const d = Math.hypot(player.x - o.x, player.y - o.y); if (d < 360) try { Sfx.play(kind === 'axe' ? 'chop' : kind === 'pickaxe' ? 'mine' : 'dig', Math.max(0.05, 0.3 - d / 1300)); } catch (e) { } if (d < 700) chips(o, kind, face); } else if (a !== 1) o._hit = 0; return { view: 'side', face, atk: a, wpn: kind }; }; }
    let bits = [], shots = [];
    function chips(o, kind, face) { const x = o.x + 16 + face * 24, y = o.y + 26, c = kind === 'axe' ? '#c89a5a' : kind === 'pickaxe' ? '#a8adb6' : '#7a5a34'; for (let i = 0; i < 5; i++) bits.push({ x, y, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, t: performance.now(), c }); if (bits.length > 80) bits.splice(0, 20); }
    function place(i, a, o, t) {   // onde o boneco está agora (pés) e o que faz com as mãos
        const f = clamp((t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1), job = W[i].job; o.vvw = null; o.vvf = a.k === 'caido' ? 1 : 0; o.wpn = HOLD[job] && a.k !== 'come' && a.k !== 'conversa' && a.k !== 'descansa' && a.k !== 'passeia' ? HOLD[job] : null; o.sit = 0;
        const L0 = al[i], tgt = L0 && find1(String(L0[0])); if (tgt && tgt.active !== false) return L0[1] === 2 ? flee(o, a, tgt) : chase(i, o, a, tgt, job); if (a.k === 'briga') return o._x === undefined ? a.b : [o._x, o._y];
        if (a.k === 'anda' || a.k === 'corre' || a.k === 'manca') { const p = route(a.a, a.b); if (p === undefined) return null; return p ? along(p, f) : [a.a[0] + (a.b[0] - a.a[0]) * f, a.a[1] + (a.b[1] - a.a[1]) * f]; }
        if (a.k === 'luta' && raid) {   // os guardas fazem uma linha do lado de dentro do portão, e os monstros vêm até eles
            const m = here(), G2 = Object.keys(N).filter((q) => N[q].k === 'luta').sort(), k = G2.indexOf(i) - (G2.length - 1) / 2, w = m.width || 800, h = m.height || 600, ix = raid.x < 200 ? 1 : raid.x > w - 200 ? -1 : 0, iy = ix ? 0 : raid.y < 200 ? 1 : -1, at = [raid.x + ix * 75 + (ix ? 0 : k * 52), raid.y + iy * 75 + (ix ? k * 50 : 0)];
            let e = null, bd = 90; for (const q of m.entities) if (q && q.vvr && q.active !== false) { const d = Math.hypot(q.x + 20 - at[0], q.y + 20 - at[1]); if (d < bd) { bd = d; e = q; } } const u = performance.now() - (o._sh || 0), face = e ? (e.x + 20 < at[0] ? -1 : 1) : ix ? -ix : 1; if (e || u < 480) o.vvw = () => ({ view: 'side', face, atk: u < 120 ? 0.35 : u < 330 ? 1 : 0.08, wpn: 'spear' }); return freeAt(at[0], at[1]) ? at : a.b;
        }
        const slow = (r, every) => { const n = Math.floor((t - a.t0) / every), sd = hash(i) % 997, pt = (k) => { for (let q = 0; q < 6; q++) { const x = a.b[0] + (rnd(sd + k * 7 + q * 131) - 0.5) * 2 * r, y = a.b[1] + (rnd(sd + k * 13 + q * 57 + 3) - 0.5) * 1.6 * r; if (freeAt(x, y)) return [x, y]; } return a.b; }; const p = n ? pt(n - 1) : a.b, q = pt(n), u = clamp((((t - a.t0) % every) / every) * 2.2, 0, 1); const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return freeAt(mid[0], mid[1]) ? [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] : (u < 0.5 ? p : q); };
        if (a.k === 'caca') return slow(150, 9000); if (a.k === 'ronda') return slow(60, 6000); if (a.k === 'passeia') return slow(70, 11000);
        if (a.k === 'planta' || a.k === 'colhe') { const p = slow(56, 8000); const u = ((t - a.t0) % 8000) / 8000; if (u > 0.5) o.vvw = o._sw || (o._sw = swing(o, 'hammer', hash(i) & 1 ? 1 : -1)); return p; }
        if (a.k === 'corta' || a.k === 'minera') { const face = a.k === 'corta' ? -1 : hash(i) & 1 ? 1 : -1; if (o._sk !== a.k) { o._sk = a.k; o._sw = swing(o, TOOL[a.k], face); } o.vvw = o._sw; return a.b; }
        if (a.k === 'dentro') { const s = Object.keys(W).indexOf(i) % 6, x = a.b[0] + (s - 2.5) * 38, y = a.b[1] + 14 + (s & 1) * 18; return freeAt(x, y) ? [x, y] : a.b; }
        if (a.k === 'acode') o.sit = 1; if (a.k === 'guarda' || a.k === 'caido' || a.k === 'acode') return a.b;   // em volta da mesa ou do banco, um em cada lado; o lugar é escolhido uma vez por atividade
        if (o._sit !== a.t0) { o._sit = a.t0; const n = Object.keys(W).indexOf(i), L = a.k === 'come' || a.k === 'conversa' ? [[-44, 4], [44, 4], [-26, 24], [26, 24], [0, 28]] : [[-22, 0], [22, 4], [-44, 10], [44, 12]]; o._at = a.b; for (let q = 0; q < L.length; q++) { const z = L[(n + q) % L.length], P = [a.b[0] + z[0], a.b[1] + z[1]]; if (freeAt(P[0], P[1])) { o._at = P; break; } } } return o._at;
    }
    const slide = (x, y, dx, dy, st) => { const d = Math.hypot(dx, dy) || 1; for (const t of [0, 0.7, -0.7, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), nx = x + (dx * c - dy * s) / d * st, ny = y + (dx * s + dy * c) / d * st; if (freeAt(nx, ny)) return [nx, ny]; } return freeAt(x, y) ? [x, y] : [x + dx / d * st, y + dy / d * st]; };
    function chase(i, o, a, e, job) {   // caçador atira de longe; os outros encostam e batem. O golpe em si vem do servidor (blow)
        const sd = job === 'cacador' ? 0 : (Object.keys(W).indexOf(i) % 3 - 1), ex = e.x + (e.w || 30) / 2 + sd * 30, ey = e.y + (e.h || 30) + (sd ? 6 : 0), x = o._x === undefined ? a.b[0] : o._x, y = o._y === undefined ? a.b[1] : o._y, d = Math.hypot(ex - x, ey - y), want = job === 'cacador' ? 165 : 34, T = performance.now(), face = e.x + (e.w || 30) / 2 < x ? -1 : 1, wpn = o.wpn || HOLD[job] || 'dagger', u = T - (o._sh || 0);
        if (d <= want + 30 || u < 480) o.vvw = () => ({ view: 'side', face, atk: job === 'cacador' ? (u < 420 ? 0.5 : 0.12) : u < 120 ? 0.35 : u < 330 ? 1 : 0.08, wpn }); o.wpn = wpn;
        return d > want ? slide(x, y, ex - x, ey - y, Math.min(d - want, 150 * budgetDt)) : [x, y];
    }
    function flee(o, a, e) { const x = o._x === undefined ? a.b[0] : o._x, y = o._y === undefined ? a.b[1] : o._y; return slide(x, y, x - e.x - 15, y - e.y - 15, 120 * budgetDt); }
    const sfx2 = (n, x, y) => { const d = Math.hypot(player.x - x, player.y - y); if (d < 420) try { Sfx.play(n, Math.max(0.06, 0.4 - d / 1100)); } catch (e) { } };
    let last = 0, budgetDt = 0.016, mapSeen = '', listOf = null;
    function step() {
        const T = performance.now(); budgetDt = Math.min(0.05, (T - last) / 1000 || 0); last = T; const m = here(); if (!on || !m || !m.entities || building()) { if (ents.size) clear(); return; }
        if (mapSeen !== currentMap) { mapSeen = currentMap; for (const [, o] of ents) rm(o); ents.clear(); budget = 4; } else budget = Math.min(1, budget + 0.2);
        if (m.entities !== listOf) { listOf = m.entities; const mine = new Set(ents.values()); for (let j = listOf.length - 1; j >= 0; j--) { const e = listOf[j]; if (e && e.vv && !mine.has(e)) listOf.splice(j, 1); } }   // mapa recarregado a partir de uma cópia: tira as cópias dos moradores
        const t = paused ? 0 : now(); if (!t) return;
        for (const i in N) {
            const a = N[i], show = seen(i, a); let o = ents.get(i); if (!show) { if (o) { rm(o); ents.delete(i); } continue; }
            if (!o) { o = { id: 'vv_' + i, type: 'npc', dbKey: 'vv_' + i, name: W[i].n, x: a.a[0] - 16, y: a.a[1] - 44, w: 32, h: 44, active: true, vv: i, shy: 240, _sd: (hash(i) % 100) / 100 }; Object.defineProperty(o, '_m', { value: currentMap, enumerable: false }); }
            const p = place(i, a, o, t); if (!p) continue; const fresh = !ents.has(i), far = o._x === undefined || Math.hypot(p[0] - o._x, p[1] - o._y) > 160; if (fresh || far) { o._x = p[0]; o._y = p[1]; } else { const k = Math.min(1, budgetDt * 9); const dx = p[0] - o._x, dy = p[1] - o._y, d = Math.hypot(dx, dy), mx = 190 * budgetDt, s = d > mx ? mx / d : d < 0.3 ? 1 : Math.max(k, 0); o._x += dx * s; o._y += dy * s; }   // passa de uma atividade para a outra andando, não pulando
            const lame = a.k === 'manca' ? Math.abs(Math.sin(performance.now() / 260)) * 3 : 0; o.x = o._x - 16; o.y = o._y - 44 + lame; if (fresh || m.entities.indexOf(o) < 0) { ents.set(i, o); m.entities.push(o); }
        }
        raiders(m); scene(m, t); bells(t);
    }
    /* monstros do portão: criaturas normais do jogo, com a vida decidida pelo servidor */
    function raiders(m) {
        if (!raid || raid.m !== currentMap) return; const d = npcDB[raid.sp]; if (!d) return; for (let k = 0; k < raid.n; k++) {
            const id = raid.id + k; if (m.entities.some((e) => e && e.id === id)) continue; const W0 = m.width || 800, H0 = m.height || 600, ox = raid.x < 200 ? -1 : raid.x > W0 - 200 ? 1 : 0, oy = raid.y < 200 ? -1 : raid.y > H0 - 200 ? 1 : 0, x = clamp(raid.x + ox * 34 + (oy ? (k - 1) * 50 : 0), 30, W0 - 30), y = clamp(raid.y + oy * 34 + (ox ? (k - 1) * 50 : 0), 40, H0 - 30);
            m.entities.push({ id, type: 'enemy', dbKey: raid.sp, name: d.name, x: x - (d.w || 30) / 2, y: y - (d.h || 30), w: d.w || 30, h: d.h || 30, hp: raid.hp, maxHp: raid.hp, attackCooldown: 0, active: true, wb: true, vv: 1, vvr: 1, homeX: x - 15, homeY: y - 30 });
        }
    }
    /* ---------- carroça da caravana, cachorro e gato ---------- bonecos só da tela, desenhados por paint */
    function prop(m, k, x, y, more) { let o = ents.get(k); if (!o) { o = { id: 'vv_' + k, type: 'npc', dbKey: 'vv_' + k, name: more.name, w: more.w || 30, h: more.h || 24, active: true, vvq: more.q, vv: k, shy: more.shy || 140 }; Object.defineProperty(o, '_m', { value: currentMap, enumerable: false }); o._x = x; o._y = y; }
        if (!npcDB[o.dbKey]) npcDB[o.dbKey] = { name: more.name, group: 'npc', species: 'merchant', behavior: 'npc', w: o.w, h: o.h, hp: 0, maxHit: 0, xp: 0, c1: '#7a4a9a', c2: '#e0ac7a', lootStr: '', dialog: '', shopStr: '', desc: '' }; if (!ents.has(k) || m.entities.indexOf(o) < 0) { ents.set(k, o); m.entities.push(o); } return o; }
    const unprop = (k) => { const o = ents.get(k); if (o) { rm(o); ents.delete(k); } };
    function go(o, x, y, v) { const dx = x - o._x, dy = y - o._y, d = Math.hypot(dx, dy), st = v * budgetDt; o._mv = d > 3; if (d > 700) { o._x = x; o._y = y; } else if (d > 3) { const p = d > 60 ? slide(o._x, o._y, dx, dy, Math.min(d, st)) : [o._x + dx / d * Math.min(d, st), o._y + dy / d * Math.min(d, st)]; o._ph = (o._ph || 0) + Math.hypot(p[0] - o._x, p[1] - o._y) * 0.1; if (Math.abs(dx) > 4) o._fl = dx < 0 ? -1 : 1; o._x = p[0]; o._y = p[1]; } o.x = o._x - o.w / 2; o.y = o._y - o.h; }
    let homeCat = null, catOf = null;
    function scene(m, t) {
        if (currentMap !== V) { return; } const c = cv;
        if (c && t > c[0] && t < c[3]) {   // entra, para, vai embora pelo mesmo caminho
            const A = [c[4], c[5]], B = [c[6], c[7]], p = route(A, B); if (p !== undefined) { const f = t < c[1] ? (t - c[0]) / (c[1] - c[0]) : t < c[2] ? 1 : 1 - (t - c[2]) / (c[3] - c[2]), pt = (g) => (p ? along(p, clamp(g, 0, 1)) : [A[0] + (B[0] - A[0]) * clamp(g, 0, 1), A[1] + (B[1] - A[1]) * clamp(g, 0, 1)]), q = pt(f), back = t >= c[2], len = p ? p.len : Math.hypot(A[0] - B[0], A[1] - B[1]), z = pt(f + (back ? -70 : 70) / Math.max(200, len));
                const k = prop(m, '_carro', q[0], q[1], { q: 'cart', name: 'Caravana', w: 66, h: 40 }), h = prop(m, '_merc', z[0], z[1], { name: 'Mercadora da caravana', w: 32, h: 44, shy: 240 }); if (Math.abs(q[0] - k._x) > 0.3) k._fl = q[0] < k._x ? -1 : 1; k._mv = t < c[1] || back; k._x = q[0]; k._y = q[1]; k.x = q[0] - 33; k.y = q[1] - 40; if (t < c[1] || back) { h._x = z[0]; h._y = z[1] + 6; } else { h._x = q[0] + 58; h._y = q[1] + 10; } h.x = h._x - 16; h.y = h._y - 44; }
        } else if (ents.has('_carro')) { unprop('_carro'); unprop('_merc'); }
        if (typeof Quality !== 'undefined' && Quality.level === 0) { unprop('_cao'); unprop('_gato'); return; }
        if (catOf !== m) { catOf = m; homeCat = m.entities.filter((e) => e && e.type === 'decor' && (e.kind === 'bench' || e.kind === 'well' || e.kind === 'fountain')).map((e) => [e.x + (e.w || 30) / 2 + 26, e.y + (e.h || 30) + 10]).filter((p) => freeAt(p[0], p[1])); } if (!homeCat.length) return;
        /* o cachorro anda com o aprendiz; quando há ataque corre para o portão e late */
        const boy = ents.get('nilo'), b0 = homeCat[0], R0 = raid && raid.m === currentMap ? [raid.x, raid.y] : null, dg = ents.get('_cao'), to = R0 ? [R0[0] + (R0[0] < 200 ? 130 : R0[0] > (m.width || 800) - 200 ? -130 : 0), R0[1] + (R0[1] < 200 ? 130 : R0[1] > (m.height || 600) - 200 ? -130 : 0)] : boy ? [boy._x - 34, boy._y + 8] : b0, d1 = prop(m, '_cao', to[0], to[1], { q: 'dog', name: 'Pipoca', w: 30, h: 22 });
        go(d1, to[0], to[1], R0 ? 165 : 88); if (R0 && Math.floor(t / 1700) % 2 && !d1._bk) { d1._bk = 1; d1._say = 'Au! Au!'; d1._sayT = performance.now() + 700; sfx2('bark', d1._x, d1._y); } else if (!(Math.floor(t / 1700) % 2)) d1._bk = 0;
        const n = Math.floor(t / 70000), g0 = homeCat[Math.floor(rnd(n) * homeCat.length)], g1 = prop(m, '_gato', g0[0], g0[1], { q: 'cat', name: 'Bigode', w: 26, h: 20 }); g1._zz = !g1._mv && t % 70000 > 30000; if (wet && boy) g1._zz = true; go(g1, g0[0], g0[1], 46);
    }
    function paint(g, o) {
        const T = performance.now() / 1000, x = o._x, y = o._y, sh = (r) => { g.fillStyle = 'rgba(0,0,0,.24)'; g.beginPath(); g.ellipse(x, y - 1, r, r * 0.28, 0, 0, 6.283); g.fill(); };
        if (o.vvq === 'cart') { sh(34); const f = o._fl || 1; g.save(); if (o._mv) g.translate(0, Math.round(Math.abs(Math.sin(T * 7)) * -1.4)); try { Art.drawDecor(g, { id: 'vvc', type: 'decor', kind: 'cart', x: x - 33, y: y - 44, w: 66, h: 46, active: true }, T); } catch (e) { } g.restore(); try { PetArt.mount(g, 'cav_marrom', x + f * 52, y + 2, { view: 'side', flip: f, t: T, ph: o._mv ? T * 5 : 0, mv: o._mv ? 1 : 0, stage: 0 }, null); } catch (e) { } return; }
        const dog = o.vvq === 'dog'; sh(9); try { PetArt.pet(g, dog ? 'cachorro' : 'gato', x, y, { lvl: 5, view: 'side', flip: o._fl || 1, t: T, ph: o._ph || 0, mv: o._mv ? 1 : 0, run: dog && !!raid, sleep: !!o._zz, scale: 1 }); } catch (e) { }
    }
    /* ---------- casas: luz acesa até o dono deitar ---------- */
    let darkAt = 0; const dim = new WeakMap(), off1 = new Map();
    function dark(h) {
        if (!on || currentMap !== V) return 0; const T = performance.now(); if (T - darkAt > 700) { darkAt = T; off1.clear(); const t = now(); for (const i in N) { const a = N[i]; if (a.k === 'dorme' && a.m === V && t - a.t0 > 9000) off1.set(Math.round(a.b[0]) + ',' + Math.round(a.b[1]), 1); } }
        let k = dim.get(h); if (!k) dim.set(h, k = { key: Math.round(h.x + (h.w || 30) / 2) + ',' + Math.round(h.y + (h.h || 30) + 22), v: 0, t: T, x: h.x, y: h.y }); else if (k.x !== h.x || k.y !== h.y) { dim.delete(h); return 0; } const to = off1.has(k.key) ? 1 : 0, dt = Math.min(0.1, (T - k.t) / 1000); k.t = T; k.v += clamp(to - k.v, -dt, dt); return k.v;
    }
    function lights(glow) { if (!on) return; for (const [i, o] of ents) { const a = N[i]; if (!a || o.vvq) continue; if (W[i] && W[i].job === 'guarda' && a.k !== 'caido') glow(o._x, o._y - 26, 84, 'rgba(255,170,80,0.85)', 0.5); else if (a.k === 'anda' || a.k === 'corre' || a.k === 'manca') glow(o._x, o._y - 20, 52, 'rgba(255,200,120,0.7)', 0.3); } }
    /* ---------- sino da igreja: seis da manhã, meio-dia e seis da tarde; em ataque, toca rápido ---------- */
    let lastBell = -1; const church = () => { const L = here() && here().entities; if (currentMap !== V || !L) return null; for (const e of L) if (e && e.type === 'house' && e.style === 'church') return e; return null; };
    function ring(n, gap) { const c = church(); if (!c) return; const d = Math.hypot(player.x - c.x - (c.w || 90) / 2, player.y - c.y - (c.h || 120)), v = clamp(0.5 - d / 3600, 0.08, 0.5); for (let i = 0; i < n; i++) setTimeout(() => { try { if (currentMap === V) Sfx.play('bell', v); } catch (e) { } }, i * gap * 1000); }
    function bells(t) { const f = (t / 1200000 + 0.35) % 1, h = f < 0.25 ? 0 : f < 0.5 ? 1 : f < 0.75 ? 2 : 3; if (lastBell >= 0 && h !== lastBell && h) ring(h === 2 ? 5 : 3, 1.5); lastBell = h; }
    const dropRaid = (r) => { const m = G()[r.m]; if (m && m.entities) for (let j = m.entities.length - 1; j >= 0; j--) if (m.entities[j] && m.entities[j].vvr) m.entities.splice(j, 1); };
    function draw(g) {
        const T = performance.now(); if (bits.length) { bits = bits.filter((b) => T - b.t < 420); for (const b of bits) { const q = (T - b.t) / 1000; g.fillStyle = b.c; g.fillRect(Math.round((b.x + b.vx * q) / 2) * 2, Math.round((b.y + b.vy * q + 260 * q * q) / 2) * 2, 2, 2); } }
        if (shots.length) { shots = shots.filter((s) => T - s.t < 380); for (const s of shots) { const u = (T - s.t) / 380, ex = s.e.x + (s.e.w || 30) / 2, ey = s.e.y + (s.e.h || 30) / 2, x = s.x + (ex - s.x) * u, y = s.y + (ey - s.y) * u - Math.sin(u * Math.PI) * 14, a = Math.atan2(ey - s.y, ex - s.x); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#6a4a2a'; g.fillRect(-9, -1, 16, 2); g.fillStyle = '#dfe4ea'; g.fillRect(6, -2, 4, 4); g.fillStyle = '#f2efe6'; g.fillRect(-11, -2, 4, 4); g.restore(); } }
        const low = performance.now(); for (const [i, o] of ents) {
            const a = N[i]; if (o._sayT > low) { balloon(g, o, o._say); continue; } if (!a || o.vvq) continue; const hp = al[i] ? al[i][2] : hurt[i]; if (hp !== undefined && (al[i] || hp < 60)) { const x = Math.round(o.x + 16), y = a.k === 'caido' ? Math.round(o.y + 14) : topOf(o) - 25; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x - 17, y - 1, 34, 7); g.fillStyle = '#5a1616'; g.fillRect(x - 16, y, 32, 5); g.fillStyle = hp > 50 ? '#4fc36a' : hp > 25 ? '#e0b93a' : '#e2503c'; g.fillRect(x - 16, y, Math.max(1, Math.round(32 * hp / 100)), 5); }
            if (a.k === 'caido') { const d = Math.hypot(player.x - o._x, player.y - o._y); if (d < 420) balloon(g, o, d < 150 ? 'Toque para ajudar' : 'Ajuda...', 12); continue; }
            if (a.k !== 'conversa' && a.k !== 'come') continue; const d = Math.hypot(player.x - o.x - 16, player.y - o.y - 30); if (d < 60 || d > 300) continue; const line = chat(i, a); if (line) balloon(g, o, line);
        }
    }
    /* conversa de mesa: um conta o que aconteceu na vila (veio do servidor, é verdade), outro responde */
    const TALK = ['Amanhã eu descanso. Amanhã...', 'Esse guisado está ótimo!', 'Um brinde à vila!'], BACK = ['Eu soube disso!', 'Não me diga...', 'Pois é, a gente se vira.', 'Conta mais!', 'Ainda bem que temos guardas.', 'Vi com meus próprios olhos.'];
    function chat(i, a) {
        const k = Math.floor(now() / 5600), G2 = Object.keys(N).filter((q) => N[q].m === a.m && (N[q].k === 'conversa' || N[q].k === 'come') && ents.has(q) && Math.hypot(N[q].b[0] - a.b[0], N[q].b[1] - a.b[1]) < 130), me = G2.indexOf(i), h = Math.round(a.b[0] + a.b[1]) % 7, tk = k + h; if (G2.length < 2) return tk % 4 === 0 ? (talk.length ? talk : TALK)[tk % (talk.length || TALK.length)] : '';
        if (tk % 3 === 2) return ''; const sp = Math.floor(tk / 3) % G2.length; if (tk % 3 === 0) return me === sp ? (talk.length ? talk : TALK)[Math.floor(tk / 3) % (talk.length || TALK.length)] : ''; return me === (sp + 1) % G2.length ? BACK[Math.floor(tk / 3) % BACK.length] : '';
    }
    const topOf = (o) => { try { return Math.round(o.vvq ? o.y - 6 : Art.creatureTop(o, npcDB[o.dbKey])); } catch (e) { return Math.round(o.y); } };
    function balloon(g, o, s, dy) {
        const x = Math.round(o.x + (o.w || 32) / 2), L = []; let l = ''; for (const w of String(s).split(' ')) { if ((l + ' ' + w).length > 30 && l) { L.push(l); l = w; } else l = l ? l + ' ' + w : w; } L.push(l); g.save(); g.font = 'bold 11px "Palatino Linotype", Georgia, serif'; g.textAlign = 'center';
        const w = Math.round(Math.max(...L.map((q) => g.measureText(q).width)) + 16), h = L.length * 14 + 8, y = (dy ? Math.round(o.y + dy) : topOf(o) - 28) - h; g.fillStyle = '#fff8e4'; g.strokeStyle = '#4a2c12'; g.lineWidth = 2; g.fillRect(x - w / 2, y, w, h); g.strokeRect(x - w / 2, y, w, h); g.fillStyle = '#3a2010'; L.forEach((q, k) => g.fillText(q, x, y + 14 + k * 14)); g.restore();
    }

    /* ============================ PEDIDOS ============================ */
    let busy = false; const call = async (b) => { try { return await api('/vivo', b); } catch (e) { return null; } };
    /* grava a mochila, pede, e só mexe aqui com a resposta. Sem resposta, vale o que o servidor tem (o mesmo caminho do Ferreiro) */
    async function pay(body) {
        if (busy || (window.ItemLv && ItemLv.busy())) return null; try { if ((window.Net && Net.state && Net.state().trade) || player.escrow) { say('Termine a troca antes.', '#e74c3c'); return null; } } catch (e) { } busy = true;
        try { if ((await saveDataNow(false, { wait: true, forge: 1 })) !== true) { say('Não deu para salvar agora. Tente de novo.', '#e74c3c'); return null; } const r = await call(body); if (!r || r._status >= 500) { busy = false; adminInvResync(true); say('Sem resposta da vila. Confira a mochila e tente de novo.', '#e74c3c'); return null; } if (!r.ok) { say(r.error || 'Não deu certo. Tente de novo.', '#e74c3c'); return r; } player.irev = r.irev; return r; } finally { busy = false; }
    }
    const settle = () => { try { Stats.invalidate(); } catch (e) { } updateUI(); saveDataLogic(); };

    /* ---------- lojas ---------- */
    const smithHere = () => on && currentMap === 'loja_ferreiro', barHere = () => on && (currentMap === V || /^taverna/.test(currentMap)); let cur = null, shopData = null, coinsAt = -1;
    const noSell = () => cur === 'forja' && smithHere(), arrow = (t) => (t > 0 ? '<i class="vv-up" title="O preço está subindo">▲</i>' : t < 0 ? '<i class="vv-dn" title="O preço está caindo">▼</i>' : ''), coins = () => getInvCount('Coins');
    function shopHtml(r) {
        const pr = (x) => `<b class="vv-pr">${fn(x.cost)} 🪙 ${arrow(x.tr)}</b>`; let h = '';
        if (r.s === 'forja') {
            h += `<h4 class="vv-h">Vitrine de hoje</h4><p class="vv-p">Tudo aqui foi feito na forja, com o que a vila trouxe. Acabou, só quando ele fizer outra.</p>`;
            h += r.vit.length ? r.vit.slice().sort((a, b) => a.cost - b.cost).map((v) => { const lv = window.ItemLv && ItemLv.has(v.i) ? ItemLv.row(v.i).a + v.up : 0; return `<div class="shop-item vv-it" data-tip="${esc(v.i)}" data-lv="${lv}">${Icons.html(v.i, 30)}<span class="vv-g"><b>${esc(nm(v.i))}</b><small>${lv ? 'Nível ' + lv + ' · ' : ''}por ${esc(r.by)}</small></span><button class="shop-btn" data-vv="peca" data-id="${v.id}" data-cost="${v.cost}" ${r.left < 1 || coins() < v.cost ? 'disabled' : ''}>${pr(v)}</button></div>`; }).join('') : '<p class="vv-p">A vitrine está vazia. O ferreiro precisa de ferro, carvão e couro.</p>';
            h += `<p class="vv-p vv-n">${r.left > 0 ? 'Você ainda pode levar ' + r.left + (r.left === 1 ? ' peça' : ' peças') + ' hoje.' : 'O limite de hoje acabou. Amanhã tem mais.'} O ferreiro desta vila não compra dos jogadores: para ajudar, veja o quadro de encomendas.</p><h4 class="vv-h">Sempre à venda</h4>`;
        } else {
            h += `<h4 class="vv-h">Cardápio de hoje</h4>` + r.pratos.map((p) => `<div class="shop-item vv-it${p.q ? '' : ' vv-0'}" data-tip="${esc(p.i)}">${Icons.html(p.i, 30)}<span class="vv-g"><b>${esc(nm(p.i))}</b><small>${p.q ? 'restam ' + p.q : 'em falta'}</small></span>${p.q ? `<button class="shop-btn" data-vv="prato" data-i="${esc(p.i)}" data-q="${p.q}" data-cost="${p.cost}" ${r.left < 1 || coins() < p.cost ? 'disabled' : ''}>${pr(p)}</button>` : ''}</div>`).join('');
            h += `<p class="vv-p vv-n">${r.spare < 1 ? 'A comida que sobrou é dos moradores. Leve caça ao quadro de encomendas para o cardápio voltar.' : r.left > 0 ? 'Você ainda pode levar ' + r.left + ' pratos hoje.' : 'O limite de hoje acabou. Amanhã tem mais.'}</p><h4 class="vv-h">Sempre à venda</h4>`;
        }
        return h;
    }
    function paintShop(r) { const L = $('npc-shop-list'); if (!L || !cur) return; shopData = r; let b = $('vv-shop'); if (!b) { b = document.createElement('div'); b.id = 'vv-shop'; L.parentNode.insertBefore(b, L); b.onclick = onShop; b.onmouseover = tip; b.onmouseout = () => { try { hideTooltip(); } catch (e) { } }; } b.innerHTML = shopHtml(r); coinsAt = coins(); const base = new Set(r.base); L.querySelectorAll('[data-buy]').forEach((x) => { const row = x.closest('.shop-item'); if (row) row.style.display = base.has(x.dataset.buy) ? '' : 'none'; }); }
    function tip(e) { const r = e.target.closest('[data-tip]'); if (!r || !itemDB[r.dataset.tip]) return; try { const it = Object.assign({}, itemDB[r.dataset.tip]); if (+r.dataset.lv && window.ItemLv) ItemLv.setPiece(it, +r.dataset.lv, 0, 'vitrine000'); showTooltip(it); } catch (er) { } }
    async function openLive(s) { cur = s; const old = $('vv-shop'); if (old) old.remove(); const r = await call({ a: 'loja', s }); if (cur !== s) return; if (r && r.ok) paintShop(r); else if (r && r.off) cur = null; }
    async function onShop(e) {
        const b = e.target.closest('[data-vv]'); if (!b || b.disabled || busy) return; const cost = +b.dataset.cost;
        if (b.dataset.vv === 'peca') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Levar por ' + fn(cost) + ' 🪙?'; setTimeout(() => { if (b.isConnected && !busy) paintShop(shopData); }, 3500); return; } return buy({ a: 'peca', id: +b.dataset.id, cost }); }
        const i = b.dataset.i, max = Math.min(+b.dataset.q, shopData.left, Math.floor(coins() / cost), window.Qty ? Qty.capacity(i) : 99); if (max < 1) return say('Mochila cheia ou moedas a menos.', '#e74c3c');
        if (max > 1 && window.Qty) Qty.pick({ title: 'Comprar na taverna', name: i, max, limits: [['suas moedas', Math.floor(coins() / cost)], ['no cardápio', +b.dataset.q], ['seu limite de hoje', shopData.left]], cost: (q) => q * cost, currency: 'moedas', okLabel: 'Comprar', sub: () => fn(cost) + ' cada', onOk: (q) => buy({ a: 'prato', i, q, cost: q * cost }), onCancel: () => { } }); else buy({ a: 'prato', i, q: 1, cost });
    }
    async function buy(b) {
        const r = await pay(b); if (!r) return; if (!r.ok) { if (r.re || r.max) { const q = await call({ a: 'loja', s: cur }); if (q && q.ok) paintShop(q); } return; }
        removeInvItem('Coins', r.cost); addInvItem(r.i, r.q); if (r.mk) { const it = player.inventory.slice().reverse().find((x) => x.name === r.i && !x.iid && !x.mk); if (it) { it.mk = r.mk; if (r.il) ItemLv.setPiece(it, r.il, 0, r.iid); } }
        sfx('coin'); say('Comprou ' + (r.q > 1 ? r.q + '× ' : '') + nm(r.i) + '.', '#2ecc71'); settle(); paintShop(r.shop);
    }

    /* ---------- quadro de encomendas ---------- */
    const isBoard = (o) => on && !!o && o.type === 'decor' && o.kind === 'noticeboard' && currentMap === V;
    const isOpen = () => { const b = $('custom-modal-box'), o = $('custom-modal-overlay'); return !!b && b.dataset.vv === '1' && o && o.style.display !== 'none'; };
    function modal(html, click) { openModal('<div class="vv-m">' + html + '</div>'); const b = $('custom-modal-box'); b.style.cssText = ''; b.dataset.il = ''; b.dataset.vv = '1'; b._esc = () => { b.dataset.vv = ''; closeModal(); }; b.onclick = (e) => { if (e.target.closest('[data-x]')) return b._esc(); if (click) click(e); }; }
    const dur = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; };
    function boardHtml(r) {
        const bar = (x) => `<div class="vv-bar"><i style="width:${clamp(x, 2, 100)}%;background:${x < 25 ? '#d8523c' : x < 55 ? '#e0b93a' : '#4fc36a'}"></i></div>`;
        return `<h3 class="vv-t">Quadro da Vila de Aldeburgo</h3><p class="vv-p">Fama: <b>${esc(r.tit)}</b> (${fn(r.fama)}${r.prox ? ' de ' + fn(r.prox) : ''}). Quem ajuda a vila pode comprar mais na loja e na taverna.</p>`
            + `<h4 class="vv-h">Encomendas</h4>` + (r.enc.length ? r.enc.map((e) => { const have = getInvCount(e.i), q = Math.min(have, e.max); return `<div class="vv-enc">${Icons.html(e.i, 34)}<span class="vv-g"><b>${esc(nm(e.i))}</b><small>faltam ${fn(e.q)} de ${fn(e.tot)} · você tem ${fn(have)} · acaba em ${dur(e.fim - now())}</small>${bar((1 - e.q / e.tot) * 100)}</span><button class="shop-btn" data-ent="${e.id}" data-q="${q}" data-pay="${e.pay}" ${q < 1 ? 'disabled' : ''}>${q > 0 ? 'Entregar ' + fn(q) + '<br><b class="vv-pr">+' + fn(q * e.pay) + ' 🪙</b>' : '<b class="vv-pr">' + e.pay + ' 🪙 cada</b>'}</button></div>${e.why ? '<p class="vv-p vv-n">' + esc(e.why) + '</p>' : ''}`; }).join('') : '<p class="vv-p">Nenhuma encomenda agora. A vila está dando conta.</p>')
            + `<h4 class="vv-h">Bichos na região</h4><div class="vv-eco">${r.eco.map((x) => `<div><b>${esc(x.n)}</b>${x.sp.map((s) => `<span>${esc(s[0])}${bar(s[1])}</span>`).join('')}</div>`).join('')}</div>`
            + `<h4 class="vv-h">Últimas da vila</h4><ul class="vv-log">${r.log.map((l) => `<li class="vl-${esc(l[2])}"><small>${dur(now() - l[0])}</small>${esc(l[1])}</li>`).join('')}</ul><div class="vv-bt"><button data-x="1">Fechar</button></div>`;
    }
    async function board() { modal('<p class="vv-p">Lendo o quadro...</p>'); const r = await call({ a: 'quadro' }); if (!isOpen()) return; if (!r || !r.ok) return modal('<p class="vv-p">' + esc((r && r.error) || 'Sem resposta agora. Tente de novo.') + '</p><div class="vv-bt"><button data-x="1">Fechar</button></div>'); modal(boardHtml(r), onBoard); }
    async function onBoard(e) { const b = e.target.closest('[data-ent]'); if (!b || b.disabled || busy) return; const q = +b.dataset.q; b.disabled = true; const r = await pay({ a: 'entrega', id: +b.dataset.ent, q, pay: q * +b.dataset.pay }); if (r && r.ok) { removeInvItem(r.i, r.q); addInvItem('Coins', r.pay); sfx('coin'); try { addFloatingText(player.x, player.y - 24, '+' + fn(r.pay) + ' moedas', '#f1c40f'); } catch (er) { } say('Entrega feita: ' + r.q + '× ' + nm(r.i) + '. Obrigado!', '#2ecc71'); settle(); if (isOpen()) modal(boardHtml(r.quadro), onBoard); } else if (isOpen()) board(); }

    /* ---------- o morador ---------- */
    const DOING = { anda: 'indo para o próximo lugar', corre: 'correndo para o portão', caca: 'caçando', corta: 'cortando lenha', minera: 'quebrando minério', planta: 'cuidando da plantação', colhe: 'colhendo', come: 'comendo', conversa: 'conversando com os amigos', descansa: 'descansando', passeia: 'dando uma volta', guarda: 'de guarda', ronda: 'fazendo a ronda', luta: 'lutando no portão', quadro: 'pondo encomendas no quadro', dentro: 'na loja', briga: 'lutando', caido: 'no chão, precisando de ajuda', acode: 'ajudando um amigo', manca: 'indo para a igreja, com ferimentos', passa: 'pensando no que fazer' };
    async function person(i) {
        const r = await call({ a: 'npc', i }); if (!r || !r.ok) return say((r && r.error) || 'Agora não.', '#e74c3c'); const o = ents.get(i), t = W[i];
        const line = r.humor === 'com fome' ? 'Não sobrou nada na taverna hoje...' : r.k === 'caca' ? 'Fala baixo! Tem ' + (r.det || 'bicho') + ' por perto.' : r.k === 'guarda' || r.k === 'ronda' ? 'Tudo calmo por aqui. Por enquanto.' : r.k === 'descansa' || r.k === 'conversa' ? 'Trabalhei bastante. Hoje é dia de descanso.' : r.k === 'manca' ? 'Ai... Essa foi por pouco. Preciso chegar à igreja.' : r.k === 'briga' ? 'Agora não! Cuidado!' : r.k === 'acode' ? 'Aguenta firme, já te levanto.' : r.k === 'corre' ? 'Sai da frente, sai da frente!' : r.k === 'corta' ? 'Cuidado com a árvore!' : 'Bom dia! Tenho pressa, depois a gente conversa.';
        const bar = (n, v, c) => `<div class="vv-st"><span>${n}</span><div class="vv-bar"><i style="width:${clamp(v, 2, 100)}%;background:${c}"></i></div></div>`;
        modal(`<h3 class="vv-t">${esc(r.n)}</h3><p class="vv-p"><b>${esc(r.job)}</b>, morador da vila (NPC). Agora está ${esc((DOING[r.k] || 'ocupado') + (r.k === 'caca' && r.det ? ' ' + r.det : ''))}.</p><div class="npc-dialog">"${esc(line)}"</div><div id="vv-mv"></div>${bar('Saúde', r.hp, '#4fc36a')}${bar('Comida', r.fome, '#e0b93a')}${bar('Prática', r.sk / 60 * 100, '#5aaeff')}<p class="vv-p"><span class="vv-hm">Está ${esc(r.humor)}. </span>${r.tool ? esc(r.tool[0]) + (r.tool[1] ? ' em bom estado.' : ' gasto: precisa de outro.') : ''}${r.eq ? ' Usa ' + esc(r.eq) + ', que comprou do ferreiro.' : ''}</p>${r.bag.length ? '<h4 class="vv-h">Leva na bolsa</h4><div class="vv-bag">' + r.bag.map((b) => `<span title="${esc(nm(b[0]))}">${Icons.html(b[0], 30)}<b>${fn(b[1])}</b></span>`).join('') + '</div>' : ''}<div class="vv-bt"><button data-x="1">Fechar</button></div>`); if (window.MV) MV.card('vv_' + i, $('vv-mv'));   // humor e pedidos (mv.js)
    }
    async function lift(i) { const r = await call({ a: 'ajuda', i }); if (r && r.ok) { sfx('heal'); say('Ajudou ' + r.n + ' a se levantar.' + (r.fama ? ' +' + r.fama + ' de fama na vila.' : ''), '#2ecc71'); } else say((r && r.error) || 'Agora não.', '#e74c3c'); }
    function touch(o) { if (!on || !o) return false; if (o.vvq) { if (o.vvq === 'dog') sfx('bark'); o._say = o.vvq === 'dog' ? 'Au!' : o.vvq === 'cat' ? 'Miau...' : 'Só negócio com as lojas, freguês.'; o._sayT = performance.now() + 1800; return true; } if (o.vv === '_merc') { o._say = 'Trago o que falta e levo o que sobra.'; o._sayT = performance.now() + 2600; return true; }
        if (o.type === 'npc' && o.vv) { if (N[o.vv] && N[o.vv].k === 'caido') { lift(o.vv); return true; } person(o.vv); return true; } if (isBoard(o)) { board(); return true; } return false; }

    /* ============================ LIGAÇÕES ============================ */
    window.addEventListener('load', () => setTimeout(() => {
        const os = window.openShop; if (typeof os === 'function') window.openShop = function (d) {
            cur = null; const old = $('vv-shop'); if (old) old.remove(); const s = d && online() ? (d === npcDB.smith_npc && smithHere() ? 'forja' : d === npcDB.barkeep_npc && barHere() ? 'taverna' : null) : null; if (s) cur = s; const r = os.apply(this, arguments); if (s) openLive(s); return r;
        };
        if (window.ItemLv && ItemLv.busy) { const ob = ItemLv.busy; ItemLv.busy = () => ob() || busy; }
        const ot = window.showTooltip; if (typeof ot === 'function') window.showTooltip = function (it) { ot.apply(this, arguments); try { if (it && it.mk) { const d = $('tooltip').querySelector('.tt-desc'); if (d && !$('tooltip').querySelector('.vv-mk')) d.insertAdjacentHTML('afterend', '<div class="vv-mk">Feito por: ' + esc(it.mk) + ', de Aldeburgo</div>'); } } catch (e) { } };
        document.addEventListener('modalclose', () => { const b = $('custom-modal-box'); if (b) b.dataset.vv = ''; });
        setInterval(() => { const t = $('tab-npc'); if (cur && !(t && t.classList.contains('active-tab'))) { cur = null; const b = $('vv-shop'); if (b) b.remove(); } else if (cur && shopData && !busy && coins() !== coinsAt && !document.querySelector('#vv-shop [data-sure]')) paintShop(shopData); }, 900);
        const A = window.Art; if (A && A.tickAll) { const t0 = A.tickAll; A.tickAll = function () { const r = t0.apply(this, arguments); try { if (typeof gameMaps !== 'undefined' && player) step(); } catch (e) { if (!step._e) { step._e = 1; console.error('[vila viva]', e); } } return r; }; const f0 = A.fxDraw; A.fxDraw = function (g) { try { if (on) draw(g); } catch (e) { } return f0.apply(this, arguments); }; }
    }, 0));
    const css = document.createElement('style'); css.textContent = `#custom-modal-box[data-vv="1"]{width:460px}.vv-m{text-align:left}.vv-t{margin:0 0 6px;color:#f1c40f;text-align:center}.vv-h{margin:12px 0 5px;color:#f39c12;font-size:.92rem}.vv-p{margin:4px 0;font-size:.82rem;line-height:1.4;opacity:.92}.vv-n{opacity:.75}.vv-it{gap:8px}.vv-g{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left}.vv-g small{opacity:.75;font-size:.72rem}.vv-pr{white-space:nowrap}.vv-up{color:#ff8a6a;font-style:normal;font-size:.7em}.vv-dn{color:#8fe39f;font-style:normal;font-size:.7em}.vv-0{opacity:.5}#vv-shop .shop-item{display:flex;align-items:center}
.vv-enc{display:flex;align-items:center;gap:10px;padding:8px 10px;margin:6px 0;border-radius:10px;background:rgba(0,0,0,.3);border:1px solid #5a4020}.vv-enc .vv-g{align-items:stretch}.vv-bar{height:7px;border-radius:4px;background:#0007;overflow:hidden;margin-top:3px;flex:1}.vv-bar i{display:block;height:100%}.vv-eco{display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:.78rem}.vv-eco>div{display:flex;flex-direction:column;gap:3px}.vv-eco span{display:grid;grid-template-columns:52px 1fr;align-items:center;gap:6px}.vv-log{list-style:none;margin:0;padding:0;max-height:150px;overflow:auto;font-size:.78rem}.vv-log li{padding:4px 0;border-bottom:1px solid #ffffff14}.vv-log small{display:inline-block;min-width:52px;opacity:.6}.vl-perigo{color:#ffb59a}.vl-falta,.vl-caravana{color:#ffd27a}.vl-pratica{color:#9fd0ff}
.vv-bt{display:flex;justify-content:center;margin-top:12px}.vv-bt button{min-width:140px;min-height:42px;border-radius:999px;background:#2b2118;color:#ddd;border:1px solid #6a4c22;cursor:pointer;font-family:inherit}.vv-st{display:flex;align-items:center;gap:8px;font-size:.78rem;margin:4px 0}.vv-st span{width:62px}.vv-bag{display:flex;flex-wrap:wrap;gap:8px}.vv-bag span{display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:8px;background:rgba(0,0,0,.3)}.vv-mk{margin:4px 0;font-size:.74rem;color:#6b4210;font-style:italic}html.touch .vv-eco{grid-template-columns:1fr}`; (document.head || document.documentElement).appendChild(css);
    window.Vivo = { threat, near, scent, dark, lights, paint, ask, onSync, touch, isBoard, noSell, board, person, N, W, ents, on: () => on, raid: () => raid, now, step, _: { al: () => al, hurt: () => hurt, talk: () => talk, cv: () => cv, find, route, call, grid: () => grid, bust: () => { grid = null; paths.clear(); } } };
})();
