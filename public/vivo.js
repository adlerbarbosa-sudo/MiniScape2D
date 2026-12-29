/* ============================================================
   DRAGONMOOR - VILA VIVA NA TELA (servidor: vivosrv.js; regras: vivosim.js; tabelas: vivodata.js)
   • O servidor manda o PLANO de cada morador (de onde, até onde, de que hora a que hora, fazendo o quê) e só quando muda. Aqui ele vira gente andando:
     a posição sai do relógio do servidor, então todo mundo vê o mesmo morador no mesmo lugar. Nada disto é salvo no mundo (marca vv).
   • Caminho: calculado uma vez por viagem, com o chão do guia (Guia._.solids: rua custa menos, casa e árvore barram) e guardado.
   • Loja do Ferreiro e taverna da vila: vitrine com estoque de verdade. Quadro de avisos: encomendas. Clique num morador: quem é e o que está fazendo.
   API: ask(pedido) · onSync(resposta) · touch(peça) · isBoard(peça) · noSell() · board() · N (planos)
   ============================================================ */
(function () {
    'use strict';
    const V = 'lumbridge', $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), fn = (n) => Number(n || 0).toLocaleString('pt-BR');
    const say = (t, c) => { try { setActionText(t, c || '#f1c40f'); } catch (e) { } }, nm = (n) => { try { return Labels.tr(n); } catch (e) { return n; } }, sfx = (n) => { try { Sfx.play(n); } catch (e) { } }, online = () => typeof isOfflineMode === 'undefined' || !isOfflineMode;
    const G = () => (typeof gameMaps !== 'undefined' && gameMaps) || {}, here = () => G()[currentMap], building = () => typeof isDevBuildMode !== 'undefined' && isDevBuildMode;
    let seq = 0, off = 0, on = false, raid = null, al = {}, paused = false; const N = {}, W = {}, ents = new Map();   // N: plano · W: quem é · ents: boneco no mapa
    const now = () => Date.now() + off, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
    const rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

    /* ============================ DO SERVIDOR ============================ */
    const ask = (p) => { p.vv = seq; };
    function onSync(d) {
        if (d.t) { const o = d.t - Date.now(); off = Math.abs(o - off) > 1500 || !off ? o : off + (o - off) * 0.1; }
        const v = d.vv; if (!v) return; if (!v.s) { if (on) { on = false; seq = 0; clear(); } return; } on = true; seq = v.s; paused = !!v.p;
        (v.w || []).forEach((w) => { W[w[0]] = { n: w[1], job: w[2], look: w[3] || (w[2] === 'guarda' ? ['guard', '#5a6a86', '#c0392b'] : 0) }; delete npcDB['vv_' + w[0]]; });
        for (const i in v.n || {}) { const a = v.n[i]; N[i] = { k: a[0], m: a[1], a: [a[2], a[3]], b: [a[4], a[5]], t0: a[6], t1: a[7], i: a[8] }; }
        al = v.al || {}; const old = raid; raid = v.r || null; if (old && (!raid || raid.id !== old.id)) dropRaid(old); if (raid && currentMap === raid.m && (!old || old.id !== raid.id)) { const t = 'Monstros no portão ' + ({ portao_o: 'oeste', portao_l: 'leste', portao_n: 'norte', portao_s: 'sul' }[raid.g] || '') + '! Os guardas estão indo.'; say(t, '#ff9d3a'); }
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
    const TOOL = { corta: 'axe', minera: 'pickaxe', planta: 'hammer', colhe: 'hammer' }, INSIDE = new Set(['dorme', 'dentro', 'cura', 'forja', 'cozinha', 'pasto']), HOLD = { cacador: 'bow', lenhador: 'axe', minerador: 'pickaxe', guarda: 'spear' };
    /* a ficha do morador só existe aqui no navegador. O mundo recarregado troca o npcDB inteiro: volta na hora */
    function card(i) { const w = W[i], k = 'vv_' + i; if (!w || !w.look) return false; if (!npcDB[k]) npcDB[k] = { name: w.n, group: 'npc', species: w.look[0], behavior: 'npc', w: 32, h: 44, hp: 0, maxHit: 0, xp: 0, c1: w.look[1], c2: w.look[2], lootStr: '', dialog: '', shopStr: '', desc: 'Morador da vila.', vv: i }; return true; }
    const seen = (i, a) => a.m === currentMap && card(i) && !(INSIDE.has(a.k) && currentMap === V) && W[i].job !== 'ferreiro' && W[i].job !== 'taverneiro' && a.k !== 'dorme';
    /* trabalho parado no lugar: a ferramenta sobe e desce; o som é baixinho e só de perto */
    function swing(o, kind, face) { const beat = kind === 'axe' ? 1.25 : kind === 'pickaxe' ? 1.4 : 1.9, sd = o._sd; return (t) => { const p = ((t + sd) / beat) % 1, a = p < 0.38 ? 0.06 + p / 0.38 * 0.28 : p < 0.5 ? 0.35 + (p - 0.38) / 0.12 * 0.65 : p < 0.66 ? 1 : 0; if (a === 1 && !o._hit) { o._hit = 1; const d = Math.hypot(player.x - o.x, player.y - o.y); if (d < 360) try { Sfx.play(kind === 'axe' ? 'chop' : kind === 'pickaxe' ? 'mine' : 'dig', Math.max(0.05, 0.3 - d / 1300)); } catch (e) { } if (d < 700) chips(o, kind, face); } else if (a !== 1) o._hit = 0; return { view: 'side', face, atk: a, wpn: kind }; }; }
    let bits = [], shots = [];
    function chips(o, kind, face) { const x = o.x + 16 + face * 24, y = o.y + 26, c = kind === 'axe' ? '#c89a5a' : kind === 'pickaxe' ? '#a8adb6' : '#7a5a34'; for (let i = 0; i < 5; i++) bits.push({ x, y, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 60, t: performance.now(), c }); if (bits.length > 80) bits.splice(0, 20); }
    function place(i, a, o, t) {   // onde o boneco está agora (pés) e o que faz com as mãos
        const f = clamp((t - a.t0) / Math.max(1, a.t1 - a.t0), 0, 1), job = W[i].job; o.vvw = null; o.wpn = HOLD[job] && a.k !== 'come' && a.k !== 'conversa' && a.k !== 'descansa' && a.k !== 'passeia' ? HOLD[job] : null; o.sit = 0;
        const tgt = al[i] && here().entities.find((e) => e && String(e.id) === String(al[i]));
        if (tgt && tgt.active !== false) return chase(i, o, a, tgt, job);
        if (a.k === 'anda' || a.k === 'corre') { const p = route(a.a, a.b); if (p === undefined) return null; return p ? along(p, f) : [a.a[0] + (a.b[0] - a.a[0]) * f, a.a[1] + (a.b[1] - a.a[1]) * f]; }
        if (a.k === 'luta' && raid) { const L = here().entities.filter((e) => e && e.vvr && e.active !== false); if (L.length) { const q = L.sort((x, y) => Math.hypot(x.x - o.x, x.y - o.y) - Math.hypot(y.x - o.x, y.y - o.y))[0]; return chase(i, o, a, q, job); } return a.b; }
        const slow = (r, every) => { const n = Math.floor((t - a.t0) / every), sd = hash(i) % 997, pt = (k) => { for (let q = 0; q < 6; q++) { const x = a.b[0] + (rnd(sd + k * 7 + q * 131) - 0.5) * 2 * r, y = a.b[1] + (rnd(sd + k * 13 + q * 57 + 3) - 0.5) * 1.6 * r; if (freeAt(x, y)) return [x, y]; } return a.b; }; const p = n ? pt(n - 1) : a.b, q = pt(n), u = clamp((((t - a.t0) % every) / every) * 2.2, 0, 1); const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return freeAt(mid[0], mid[1]) ? [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u] : (u < 0.5 ? p : q); };
        if (a.k === 'caca') return slow(150, 9000); if (a.k === 'ronda') return slow(60, 6000); if (a.k === 'passeia') return slow(70, 11000);
        if (a.k === 'planta' || a.k === 'colhe') { const p = slow(56, 8000); const u = ((t - a.t0) % 8000) / 8000; if (u > 0.5) o.vvw = o._sw || (o._sw = swing(o, 'hammer', hash(i) & 1 ? 1 : -1)); return p; }
        if (a.k === 'corta' || a.k === 'minera') { const face = a.k === 'corta' ? -1 : hash(i) & 1 ? 1 : -1; if (o._sk !== a.k) { o._sk = a.k; o._sw = swing(o, TOOL[a.k], face); } o.vvw = o._sw; return a.b; }
        if (a.k === 'dentro') { const s = Object.keys(W).indexOf(i) % 6, x = a.b[0] + (s - 2.5) * 38, y = a.b[1] + 14 + (s & 1) * 18; return freeAt(x, y) ? [x, y] : a.b; }
        if (a.k === 'guarda') return a.b;   // em volta da mesa ou do banco, um em cada lado; o lugar é escolhido uma vez por atividade
        if (o._sit !== a.t0) { o._sit = a.t0; const n = Object.keys(W).indexOf(i), L = a.k === 'come' || a.k === 'conversa' ? [[-44, 4], [44, 4], [-26, 24], [26, 24], [0, 28]] : [[-22, 0], [22, 4], [-44, 10], [44, 12]]; o._at = a.b; for (let q = 0; q < L.length; q++) { const z = L[(n + q) % L.length], P = [a.b[0] + z[0], a.b[1] + z[1]]; if (freeAt(P[0], P[1])) { o._at = P; break; } } } return o._at;
    }
    function chase(i, o, a, e, job) {   // caçador atira de longe; guarda encosta e bate
        const sd = job === 'guarda' ? (Object.keys(W).indexOf(i) % 3 - 1) : 0, ex = e.x + (e.w || 30) / 2 + sd * 30, ey = e.y + (e.h || 30) + (sd ? 6 : 0), x = o._x === undefined ? a.b[0] : o._x, y = o._y === undefined ? a.b[1] : o._y, d = Math.hypot(ex - x, ey - y), want = job === 'cacador' ? 170 : 34, st = Math.min(d > want ? d - want : 0, 150 * budgetDt); const nx = x + (ex - x) / Math.max(1, d) * st, ny = y + (ey - y) / Math.max(1, d) * st;
        const face = e.x + (e.w || 30) / 2 < x ? -1 : 1; if (d <= want + 12) { const T = performance.now(); if (job === 'cacador') { o.wpn = 'bow'; if (T - (o._sh || 0) > 1700) { o._sh = T; shots.push({ x, y: y - 24, e, t: T }); sfx2('bow', x, y); } o.vvw = () => ({ view: 'side', face, atk: T - o._sh < 420 ? 0.5 : 0.1, wpn: 'bow' }); } else { const p = ((T / 900) + o._sd) % 1; o.vvw = () => ({ view: 'side', face, atk: p < 0.35 ? p * 2.4 : p < 0.55 ? 1 : 0.1, wpn: 'spear' }); if (p < 0.06 && T - (o._sh || 0) > 500) { o._sh = T; sfx2('hit', x, y); try { addFloatingText(ex, e.y - 4, String(6 + Math.floor(Math.random() * 9)), '#ffd27a'); } catch (er) { } } } }
        return freeAt(nx, ny) || !freeAt(x, y) ? [nx, ny] : [x, y];
    }
    const sfx2 = (n, x, y) => { const d = Math.hypot(player.x - x, player.y - y); if (d < 420) try { Sfx.play(n, Math.max(0.06, 0.4 - d / 1100)); } catch (e) { } };
    let last = 0, budgetDt = 0.016, mapSeen = '';
    function step() {
        const T = performance.now(); budgetDt = Math.min(0.05, (T - last) / 1000 || 0); last = T; const m = here(); if (!on || !m || !m.entities || building()) { if (ents.size) clear(); return; }
        if (mapSeen !== currentMap) { mapSeen = currentMap; for (const [, o] of ents) rm(o); ents.clear(); budget = 4; } else budget = Math.min(1, budget + 0.2);
        const t = paused ? 0 : now(); if (!t) return;
        for (const i in N) {
            const a = N[i], show = seen(i, a); let o = ents.get(i); if (!show) { if (o) { rm(o); ents.delete(i); } continue; }
            if (!o) { o = { id: 'vv_' + i, type: 'npc', dbKey: 'vv_' + i, name: W[i].n, x: a.a[0] - 16, y: a.a[1] - 44, w: 32, h: 44, active: true, vv: i, shy: 240, _sd: (hash(i) % 100) / 100 }; Object.defineProperty(o, '_m', { value: currentMap, enumerable: false }); }
            const p = place(i, a, o, t); if (!p) continue; const fresh = !ents.has(i), far = o._x === undefined || Math.hypot(p[0] - o._x, p[1] - o._y) > 160; if (fresh || far) { o._x = p[0]; o._y = p[1]; } else { const k = Math.min(1, budgetDt * 9); const dx = p[0] - o._x, dy = p[1] - o._y, d = Math.hypot(dx, dy), mx = 190 * budgetDt, s = d > mx ? mx / d : d < 0.3 ? 1 : Math.max(k, 0); o._x += dx * s; o._y += dy * s; }   // passa de uma atividade para a outra andando, não pulando
            o.x = o._x - 16; o.y = o._y - 44; if (fresh || m.entities.indexOf(o) < 0) { ents.set(i, o); m.entities.push(o); }
        }
        raiders(m);
    }
    /* monstros do portão: criaturas normais do jogo, com a vida decidida pelo servidor */
    function raiders(m) {
        if (!raid || raid.m !== currentMap) return; const d = npcDB[raid.sp]; if (!d) return; for (let k = 0; k < raid.n; k++) {
            const id = raid.id + k; if (m.entities.some((e) => e && e.id === id)) continue; const W0 = m.width || 800, H0 = m.height || 600, ox = raid.x < 200 ? -1 : raid.x > W0 - 200 ? 1 : 0, oy = raid.y < 200 ? -1 : raid.y > H0 - 200 ? 1 : 0, x = clamp(raid.x + ox * 34 + (oy ? (k - 1) * 50 : 0), 30, W0 - 30), y = clamp(raid.y + oy * 34 + (ox ? (k - 1) * 50 : 0), 40, H0 - 30);
            m.entities.push({ id, type: 'enemy', dbKey: raid.sp, name: d.name, x: x - (d.w || 30) / 2, y: y - (d.h || 30), w: d.w || 30, h: d.h || 30, hp: raid.hp, maxHp: raid.hp, attackCooldown: 0, active: true, wb: true, vv: 1, vvr: 1, homeX: x - 15, homeY: y - 30 });
        }
    }
    const dropRaid = (r) => { const m = G()[r.m]; if (m && m.entities) for (let j = m.entities.length - 1; j >= 0; j--) if (m.entities[j] && m.entities[j].vvr) m.entities.splice(j, 1); };
    function draw(g) {
        const T = performance.now(); if (bits.length) { bits = bits.filter((b) => T - b.t < 420); for (const b of bits) { const q = (T - b.t) / 1000; g.fillStyle = b.c; g.fillRect(Math.round((b.x + b.vx * q) / 2) * 2, Math.round((b.y + b.vy * q + 260 * q * q) / 2) * 2, 2, 2); } }
        if (shots.length) { shots = shots.filter((s) => T - s.t < 380); for (const s of shots) { const u = (T - s.t) / 380, ex = s.e.x + (s.e.w || 30) / 2, ey = s.e.y + (s.e.h || 30) / 2, x = s.x + (ex - s.x) * u, y = s.y + (ey - s.y) * u - Math.sin(u * Math.PI) * 14, a = Math.atan2(ey - s.y, ex - s.x); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#6a4a2a'; g.fillRect(-9, -1, 16, 2); g.fillStyle = '#dfe4ea'; g.fillRect(6, -2, 4, 4); g.fillStyle = '#f2efe6'; g.fillRect(-11, -2, 4, 4); g.restore(); } }
        for (const [i, o] of ents) { const a = N[i]; if (!a || (a.k !== 'conversa' && a.k !== 'come')) continue; const d = Math.hypot(player.x - o.x - 16, player.y - o.y - 30); if (d < 60 || d > 300) continue; const line = chat(i, a); if (line) balloon(g, o, line); }
    }
    const TALK = ['Hoje a caça foi boa.', 'O preço do pão subiu de novo.', 'Dizem que os lobos chegaram perto do portão.', 'O ferreiro está pegando o jeito do aço.', 'Amanhã eu descanso. Amanhã...', 'Viu a encomenda nova no quadro?', 'Esse guisado está ótimo!', 'A floresta anda quieta demais.', 'Meu machado está pedindo troca.', 'Um brinde à vila!'];
    function chat(i, a) { const k = Math.floor(now() / 5200), h = hash(i) % 5; return (k + h) % 5 === 0 ? TALK[(k * 7 + h * 3) % TALK.length] : ''; }
    function balloon(g, o, s) { const x = o.x + 16, y = o.y - 34; g.save(); g.font = 'bold 11px "Palatino Linotype", Georgia, serif'; g.textAlign = 'center'; const w = g.measureText(s).width + 16; g.fillStyle = '#fff8e4'; g.strokeStyle = '#4a2c12'; g.lineWidth = 2; g.fillRect(x - w / 2, y - 11, w, 21); g.strokeRect(x - w / 2, y - 11, w, 21); g.fillStyle = '#3a2010'; g.fillText(s, x, y + 4); g.restore(); }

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
    const DOING = { anda: 'indo para o próximo lugar', corre: 'correndo para o portão', caca: 'caçando', corta: 'cortando lenha', minera: 'quebrando minério', planta: 'cuidando da plantação', colhe: 'colhendo', come: 'comendo', conversa: 'conversando com os amigos', descansa: 'descansando', passeia: 'dando uma volta', guarda: 'de guarda', ronda: 'fazendo a ronda', luta: 'lutando no portão', quadro: 'pondo encomendas no quadro', dentro: 'na loja' };
    async function person(i) {
        const r = await call({ a: 'npc', i }); if (!r || !r.ok) return say((r && r.error) || 'Agora não.', '#e74c3c'); const o = ents.get(i), t = W[i];
        const line = r.humor === 'com fome' ? 'Não sobrou nada na taverna hoje...' : r.k === 'caca' ? 'Fala baixo! Tem ' + (r.det || 'bicho') + ' por perto.' : r.k === 'guarda' || r.k === 'ronda' ? 'Tudo calmo por aqui. Por enquanto.' : r.k === 'descansa' || r.k === 'conversa' ? 'Trabalhei bastante. Hoje é dia de descanso.' : r.k === 'corta' ? 'Cuidado com a árvore!' : 'Bom dia! Tenho pressa, depois a gente conversa.';
        const bar = (n, v, c) => `<div class="vv-st"><span>${n}</span><div class="vv-bar"><i style="width:${clamp(v, 2, 100)}%;background:${c}"></i></div></div>`;
        modal(`<h3 class="vv-t">${esc(r.n)}</h3><p class="vv-p"><b>${esc(r.job)}</b>, morador da vila (NPC). Agora está ${esc((DOING[r.k] || 'ocupado') + (r.k === 'caca' && r.det ? ' ' + r.det : ''))}.</p><div class="npc-dialog">"${esc(line)}"</div>${bar('Saúde', r.hp, '#4fc36a')}${bar('Comida', r.fome, '#e0b93a')}${bar('Prática', r.sk / 60 * 100, '#5aaeff')}<p class="vv-p">Está ${esc(r.humor)}.${r.tool ? ' ' + esc(r.tool[0]) + (r.tool[1] ? ' em bom estado.' : ' gasto: precisa de outro.') : ''}${r.eq ? ' Usa ' + esc(r.eq) + ', que comprou do ferreiro.' : ''}</p>${r.bag.length ? '<h4 class="vv-h">Leva na bolsa</h4><div class="vv-bag">' + r.bag.map((b) => `<span title="${esc(nm(b[0]))}">${Icons.html(b[0], 30)}<b>${fn(b[1])}</b></span>`).join('') + '</div>' : ''}<div class="vv-bt"><button data-x="1">Fechar</button></div>`);
    }
    function touch(o) { if (!on || !o) return false; if (o.type === 'npc' && o.vv) { person(o.vv); return true; } if (isBoard(o)) { board(); return true; } return false; }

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
    window.Vivo = { ask, onSync, touch, isBoard, noSell, board, person, N, W, ents, on: () => on, raid: () => raid, now, step, _: { find, route, call, grid: () => grid, bust: () => { grid = null; paths.clear(); } } };
})();
