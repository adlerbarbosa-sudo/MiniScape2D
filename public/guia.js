/* ============================================================
   MiniScape 2D - GUIA ATÉ UM MAPA
   O jogador escolhe um lugar no mapa-múndi (tecla M), ou o da invasão, toca em Guia e segue uma trilha de setas no chão até lá.
   • Entre mapas: caminho mais curto pelas passagens de borda e pelos portais, contando a distância andada em cada mapa (route).
   • Dentro do mapa: um campo de direções (field) é feito UMA vez, da saída para o mapa todo, desviando de parede, casa, árvore e água, sem cair da
     ponte. Daí a trilha de qualquer ponto é só seguir o campo: sair dela refaz as setas na hora, sem procurar caminho de novo. Nada disso roda por quadro.
   • Missão (botão Guiar de cada uma, no menu Missões): a mesma trilha, até quem ela pede; dentro do mapa, vai ao alvo mais perto e refaz se ele andar muito.
   • Fica só no navegador de quem pediu, e só leva a lugar que o mapa-múndi já mostra. Mundos internos (innerworlds.js) nunca são destino.
   • Acaba sozinho ao chegar, no botão Parar ou, na invasão, quando ela termina. Trocou de mapa por outro caminho (morte, teleporte): refaz dali.
     Lugar sem saída a pé (a Fenda): espera, e volta a guiar quando a pessoa sair.
   • Enquanto ele está ligado, a seta da missão no minimapa e o "siga para" dela somem (questnav.js), para não haver duas setas.
   API: start(mapa, {kind, from}) · mission(id) · stop() · on() · to() · plan(mapa) -> { n, maps } ou { lock } ou null · draw (chão) · queue (marca na porta) · drawMini
   ============================================================ */
(function () {
    'use strict';
    const Z = 16, GAP = 46, SHOW = 15, OFF = 120, INF = 1e9;   // célula do campo; distância entre setas; setas à vista; quanto pode se afastar da trilha
    const $ = (id) => document.getElementById(id), G = () => (typeof gameMaps !== 'undefined' && gameMaps) || {}, nameOf = (k) => (G()[k] && G()[k].name) || k;
    const say = (t, c) => { try { setActionText(t, c || '#8fe9ff'); } catch (e) { } }, isAdm = () => typeof userRole !== 'undefined' && userRole === 'admin';
    const inGame = () => { try { return !!player && !!currentUser && $('login-overlay').style.display === 'none'; } catch (e) { return false; } };
    let go = null, leg = null, ban = new Set(), who = '';   // go: { to, kind, from }; leg: o trecho deste mapa; ban: saídas a que não se chega a pé

    /* ============================ ENTRE MAPAS ============================ */
    const locked = (o) => !!(o && o.royal && !isAdm() && !(window.Vault && Vault.canEnter(o.royal, o)));   // porão do castelo: só com favor do Rei
    function exits(k) {   // saídas a pé do mapa k: { id, to, x, y, ax, ay (onde se chega), o (portal) ou e (borda), lock }
        const M = G(), m = M[k]; if (!m) return []; const W = m.width || 800, H = m.height || 600, out = [];
        (m.entities || []).forEach((o) => {
            if (!o || o.type !== 'portal' || o.active === false) return; let to = o.destMap, ax = +o.destX || 0, ay = +o.destY || 0;
            if (o.gout) { const g = player.gat; if (g && M[g.m]) { to = g.m; ax = g.x; ay = g.y; } }   // base da guilda e Casa dos Aventureiros: volta para a porta por onde entrou
            if (M[to] && to !== k) out.push({ id: k + '|p' + o.id, to, x: o.x + (o.w || 40) / 2, y: o.y + (o.h || 40) / 2, ax, ay, o, lock: locked(o) });
        });
        const E = Array.isArray(m.edges) ? m.edges : out.length ? [] : gridEdges(k, m);
        E.forEach((e) => {
            const d = e && M[e.to]; if (!d || e.to === k) return; const c = (e.a + e.b) / 2, t = (e.ta + e.tb) / 2, w = d.width || 800, h = d.height || 600, side = (q, l, A, B) => (q === 'w' ? [0, l] : q === 'e' ? [A, l] : q === 'n' ? [l, 0] : [l, B]), p = side(e.d, c, W, H), a = side(e.td, t, w, h);
            out.push({ id: k + '|b' + (e.id || e.d + e.to), to: e.to, x: p[0], y: p[1], ax: a[0], ay: a[1], e });
        });
        return out;
    }
    function gridEdges(k, m) {   // mapa antigo ou feito no Dev sem passagens marcadas: vale a grade, como em index.html (attemptGridTransition)
        if (m.gridX == null || m.gridY == null) return []; const M = G(), W = m.width || 800, H = m.height || 600, out = [];
        [['w', -1, 0, 'e', H], ['e', 1, 0, 'w', H], ['n', 0, -1, 's', W], ['s', 0, 1, 'n', W]].forEach((q) => { const to = Object.keys(M).find((j) => M[j] && M[j].gridX === m.gridX + q[1] && M[j].gridY === m.gridY + q[2]); if (to) { const L = q[1] ? M[to].height || 600 : M[to].width || 800; out.push({ d: q[0], a: 20, b: q[4] - 20, to, td: q[3], ta: 20, tb: L - 20 }); } });
        return out;
    }
    function route(from, to, x, y, pass) {   // a saída a tomar agora e os mapas do caminho. pass: ignora porta trancada (para dizer que é ela que impede)
        const Q = [], done = new Set(), add = (d, k, x0, y0, prev) => exits(k).forEach((ex) => { if (!done.has(ex.id) && !ban.has(ex.id) && (pass || !ex.lock)) Q.push({ d: d + Math.hypot(ex.x - x0, ex.y - y0), ex, prev }); });
        add(0, from, x, y, null);
        while (Q.length) {
            let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i].d < Q[b].d) b = i; const q = Q[b]; Q[b] = Q[Q.length - 1]; Q.pop(); if (done.has(q.ex.id)) continue; done.add(q.ex.id);
            if (q.ex.to === to) { const maps = []; let c = q; for (; ; c = c.prev) { maps.unshift(c.ex.to); if (!c.prev) break; } return { ex: c.ex, maps, n: maps.length }; }
            add(q.d + 80, q.ex.to, q.ex.ax, q.ex.ay, q);
        }
        return null;
    }
    const goal = (id) => !!(G()[id] && G()[id].entities) && !(window.Inner && Inner.is(id));
    function plan(id) { if (!goal(id) || id === currentMap) return null; const r = route(currentMap, id, player.x, player.y); if (r) return r; return route(currentMap, id, player.x, player.y, true) ? { lock: true } : null; }

    /* ============================ DENTRO DO MAPA ============================ */
    /* o que barra quem anda, igual ao caminho do clique (pfBlockedFn), mas sempre a pé: voando, a trilha não pode passar por cima das árvores.
       Árvore cortada continua contando: a trilha não muda a cada machadada */
    const SKIP = new Set(['ground_item', 'fishing_spot', 'farm_plot', 'rift_gate', 'rift_next', 'portal', 'house_door', 'fire', 'paint', 'enemy']);
    function solids(m) {
        const C = Math.ceil((m.width || 800) / Z), R = Math.ceil((m.height || 600) / Z), g = new Uint8Array(C * R), v = new Uint8Array(C * R).fill(3), pad = 11, near = []; let sum = 0;
        const area = (o, up, f) => { const x1 = Math.min(C, Math.round((o.x + (o.w || 40)) / Z)), y1 = Math.min(R, Math.round((o.y + (o.h || 40)) / Z)); for (let y = Math.max(0, Math.round((o.y - up) / Z)); y < y1; y++) for (let x = Math.max(0, Math.round(o.x / Z)); x < x1; x++) v[y * C + x] = f(v[y * C + x]); };   // v: o quanto custa a mais passar ali
        for (const o of m.entities || []) {
            if (o && o.type === 'paint' && o.color !== '#27ae60' && o.color !== '#3498db') area(o, 0, () => 0);   // estrada, rua e piso: a trilha prefere
            if (!o || !o.type || SKIP.has(o.type) || (o.active === false && o.type !== 'tree' && !String(o.type).startsWith('rock'))) continue; const h = getHitbox(o); if (!h) continue;
            const npc = o.type === 'npc'; if (!npc) sum = (sum + h.x * 3 + h.y * 7 + h.w + h.h) % 1e9;
            const x0 = Math.max(0, Math.floor((h.x - pad) / Z)), x1 = Math.min(C - 1, Math.floor((h.x + h.w + pad) / Z)), y0 = Math.max(0, Math.floor((h.y - pad) / Z)), y1 = Math.min(R - 1, Math.floor((h.y + h.h + pad) / Z));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (npc) near.push(y * C + x); else g[y * C + x] = 1;   // morador anda: a trilha desvia dele, mas ele não fecha uma passagem
        }
        for (const o of m.entities || []) if (o && o.type === 'house') area(o, 90, (k) => k + 14); else if (o && o.type === 'tree') area(o, 0, (k) => Math.min(20, k + 5));   // atrás de casa e de copa de árvore as setas ficariam escondidas
        for (const i of near) v[i] = 60; return { C, R, g, v, sum };
    }
    const FEET = [[0, 0], [-9, 0], [9, 0], [0, -6], [0, 12]];   // os mesmos de Art.leavesDeck (artworld.js); tests/guia.js confere
    const mid = (v) => v * Z + Z / 2;
    function seeds(m, S, ex, slack) {   // células em que o trecho termina: a abertura da borda, ou o chão na frente da porta
        const out = [], W = m.width || 800, H = m.height || 600;
        if (ex.e) {
            const e = ex.e, hz = e.d === 'w' || e.d === 'e', n = hz ? S.R : S.C, c = (e.a + e.b) / 2, k = e.d === 'w' || e.d === 'n' ? 0 : (hz ? S.C : S.R) - 1;
            for (let i = 0; i < n; i++) if (mid(i) >= e.a && mid(i) <= e.b) { const q = hz ? i * S.C + k : k * S.C + i; if (!S.g[q]) out.push([q, Math.round(Math.abs(mid(i) - c) * 2)]); }   // no meio da abertura, não raspando no lado
            return out;
        }
        const o = ex.o, x = o.x + (o.w || 40) / 2; let y = o.y + (o.h || 40) / 2;
        const h = (m.entities || []).find((q) => q && q.active && q.type === 'house' && x > q.x && x < q.x + q.w && o.y + (o.h || 30) > q.y + q.h * 0.5 && o.y < q.y + q.h + 20); if (h) y = Math.max(o.y + (o.h || 30), h.y + h.h) + 16;   // mesma conta de headTo (index.html)
        const cx = Math.floor(x / Z), cy = Math.floor(Math.min(H - 1, y) / Z), L = []; let best = INF;
        for (let j = cy - 14; j <= cy + 14; j++) for (let i = cx - 14; i <= cx + 14; i++) { if (i < 0 || j < 0 || i >= S.C || j >= S.R || S.g[j * S.C + i]) continue; const d = Math.hypot(mid(i) - x, mid(j) - y) / Z; L.push([j * S.C + i, d]); if (d < best) best = d; }
        L.forEach((q) => { if (q[1] <= best + slack) out.push([q[0], Math.round((q[1] - best) * 12)]); }); return out;
    }
    function field(m, S, seed) {   // de cada célula, qual é a próxima até a saída (busca de trás para a frente, com custos inteiros em baldes)
        const { C, R, g, v } = S, N = C * R, cost = new Uint8Array(N), next = new Int32Array(N).fill(-1), D = new Int32Array(N).fill(INF), wg = window.Art && Art.waterGrid ? Art.waterGrid(m) : null, wet = !!(wg && wg.any), deck = wet && Art.hasDeck(m), dk = new Uint8Array(N), ft = new Uint8Array(N);
        const W = (x, y) => { const a = Math.floor(x / 10), b = Math.floor(y / 10); return a >= 0 && b >= 0 && a < wg.cols && b < wg.rows && wg.g[b * wg.cols + a] === 1; };   // Art.isWater sem as conferências dele: aqui são dezenas de milhares de consultas
        for (let i = 0; i < N; i++) {
            if (g[i]) continue; const x = i % C, y = (i / C) | 0; let c = 10 + v[i];
            if ((x && g[i - 1]) || (x < C - 1 && g[i + 1]) || (y && g[i - C]) || (y < R - 1 && g[i + C])) c += 8;   // não raspa na parede
            if (wet) { const a = mid(x), b = mid(y); if (W(a, b + 4)) c += 90; else if (W(a - 9, b) || W(a + 9, b) || W(a, b + 12) || W(a, b - 8)) c += 14; if (deck) { if (Art.isDeck(m, a, b)) dk[i] = 1; for (let f = 0; f < 5; f++) if (W(a + FEET[f][0], b + FEET[f][1])) ft[i] |= 1 << f; } }   // água só quando não há outro jeito
            cost[i] = c;
        }
        const fall = (a, b) => dk[a] === 1 && (ft[b] & ~ft[a]) !== 0;   // a regra de Art.leavesDeck, com os pés de cada célula já olhados
        const BK = 512, B = Array.from({ length: BK }, () => []); let left = 0, at = 0;
        const put = (i, d, n) => { if (d >= D[i]) return; D[i] = d; next[i] = n; B[d % BK].push(i, d); left++; };
        seed.forEach((s) => put(s[0], Math.min(s[1], BK - 1), s[0]));
        while (left > 0) {
            const b = B[at % BK]; if (!b.length) { at++; continue; } const d = b.pop(), i = b.pop(); left--; if (d !== D[i]) continue;
            const x = i % C, y = (i / C) | 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= C || ny >= R) continue; const j = ny * C + nx; if (g[j]) continue;
                const p = y * C + nx, q = ny * C + x; if (dx && dy && (g[p] || g[q])) continue;   // não corta quina
                if (deck && (fall(j, i) || (dx && dy && (fall(j, p) || fall(j, q) || fall(p, i) || fall(q, i))))) continue;   // nem cai da ponte
                put(j, d + ((dx && dy ? 14 : 10) * cost[j] / 10 | 0), i);
            }
        }
        return { D, next, deck, wet };
    }
    function cellNear(S, F, x, y) {   // a célula de onde a trilha sai: a do jogador, ou a livre mais perto dela
        const cx = Math.max(0, Math.min(S.C - 1, Math.floor(x / Z))), cy = Math.max(0, Math.min(S.R - 1, Math.floor(y / Z))); if (F.D[cy * S.C + cx] < INF) return cy * S.C + cx;
        let best = -1, bd = 7 * 7; for (let j = cy - 6; j <= cy + 6; j++) for (let i = cx - 6; i <= cx + 6; i++) { if (i < 0 || j < 0 || i >= S.C || j >= S.R) continue; const d = (i - cx) * (i - cx) + (j - cy) * (j - cy); if (d < bd && F.D[j * S.C + i] < INF) { bd = d; best = j * S.C + i; } } return best;
    }
    function trace(L, x, y) {   // monta a trilha do ponto até a saída: pontos alisados e as setas, contadas a partir do fim (assim elas não escorregam quando a trilha é refeita)
        const { S, F, m } = L; let i = cellNear(S, F, x, y); if (i < 0) return false; const C = S.C, raw = [];
        for (let k = 0; k < 4000; k++) { raw.push([mid(i % C), mid((i / C) | 0)]); if (F.next[i] === i) break; i = F.next[i]; }
        const P = raw.map((p, k) => {
            if (!k || k === raw.length - 1 || (F.deck && Art.isDeck(m, p[0], p[1]))) return p; let sx = 0, sy = 0, n = 0; const r = Math.min(3, k, raw.length - 1 - k);
            for (let j = k - r; j <= k + r; j++) { sx += raw[j][0]; sy += raw[j][1]; n++; } sx /= n; sy /= n;
            return S.g[Math.floor(sy / Z) * C + Math.floor(sx / Z)] || (F.wet && Art.isWater(m, sx, sy + 4) && !Art.isWater(m, p[0], p[1] + 4)) ? p : [sx, sy];
        });
        const n = P.length, s = new Float32Array(n); for (let k = n - 2; k >= 0; k--) s[k] = s[k + 1] + Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]);   // s: quanto falta até a saída
        const pt = (q) => { if (n < 2 || q <= 0) return P[n - 1]; if (q >= s[0]) return P[0]; let a = 0, b = n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (s[c] >= q) a = c; else b = c; } const t = (s[a] - q) / Math.max(0.001, s[a] - s[b]); return [P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t]; };
        const A = []; for (let q = L.ex.e ? 10 : 22; q < s[0]; q += GAP) { const p = pt(q), a = pt(q + 16), b = pt(q - 16); A.push({ x: p[0], y: p[1], s: q, k: A.length, a: dirOf(b[0] - a[0], b[1] - a[1], L.ex) }); }
        L.P = P; L.s = s; L.A = A; L.i = 0; L.left = s[0]; L.far = 0; return true;
    }
    const DIRS = 24, dirOf = (dx, dy, ex) => { if (Math.abs(dx) + Math.abs(dy) < 0.5) { const d = ex.e ? ex.e.d : 'n'; dx = d === 'e' ? 1 : d === 'w' ? -1 : 0; dy = d === 's' ? 1 : d === 'n' ? -1 : 0; } return ((Math.round(Math.atan2(dy, dx) / 6.28319 * DIRS) % DIRS) + DIRS) % DIRS; };
    function where(L, x, y) {   // ponto da trilha mais perto do jogador
        const P = L.P; let b = 0, bd = INF; for (let k = 0; k < P.length; k++) { const d = Math.hypot(P[k][0] - x, P[k][1] - y) + Math.abs(k - L.i) * 0.4; if (d < bd) { bd = d; b = k; } }
        L.i = b; L.left = L.s[b]; return Math.hypot(P[b][0] - x, P[b][1] - y);
    }
    function enter() {   // novo trecho: chamado ao começar, ao trocar de mapa e se algo sólido mudou de lugar
        const t0 = leg && leg.map === currentMap ? leg.t : performance.now(); leg = null; const k = currentMap, m = G()[k]; if (!go || !m) return false; const S = solids(m);
        if (go.kind === 'missao' && k === go.to) {   // no mapa do alvo: até o morador, ou até a criatura mais perto
            const near = (m.entities || []).filter((o) => o && o.active !== false && go.hit(o, k)).map((o) => [Math.hypot(o.x - player.x, o.y - player.y), o]).sort((a, b) => a[0] - b[0]);
            for (const q of near.slice(0, 4)) { const ex = { id: 'alvo', to: k, o: q[1], aim: q[1], x0: q[1].x, y0: q[1].y }, L = { map: k, m, S, ex, r: { n: 0, maps: [] }, F: field(m, S, seeds(m, S, ex, 2)) }; if (trace(L, player.x, player.y)) { L.t = t0; leg = L; return true; } } return false;
        }
        for (let tries = 0; tries < 8; tries++) {
            const r = route(k, go.to, player.x, player.y); if (!r) return false;
            for (const slack of r.ex.e ? [0] : [1.2, 5, 14]) { const L = { map: k, m, S, ex: r.ex, r, F: field(m, S, seeds(m, S, r.ex, slack)) }; if (trace(L, player.x, player.y)) { L.t = t0; leg = L; return true; } }
            ban.add(r.ex.id);   // existe, mas não dá para chegar nela andando daqui: tenta por outra
        }
        return false;
    }

    /* ============================ LIGAR E DESLIGAR ============================ */
    const invNow = () => { const v = window.Invasao && Invasao.live ? Invasao.live() : null; return v && go && v.from === go.from && v.map === go.to ? v : null; };
    function start(id, o) {
        o = o || {}; if (!inGame() || !goal(id)) return false; if (id === currentMap) { say('Você já está em ' + nameOf(id) + '.'); return false; }
        const was = go; ban = new Set(); go = { to: id, kind: o.kind || 'mapa', from: o.from || 0 }; who = currentUser; if (enter()) { last = 0; tick(); if (!go) return false; say('Siga as setas até ' + nameOf(id) + '.', TONE[go.kind][1]); return true; }
        const p = plan(id); go = was; ban = new Set(); if (go) enter();
        say(p && p.lock ? 'Os guardas não deixam você entrar em ' + nameOf(id) + ' ainda. É preciso um favor do Rei.' : isOut() ? 'Não achei caminho a pé até ' + nameOf(id) + '.' : 'Daqui de dentro o guia não acha a saída. Saia e tente de novo.', '#e67e22'); return false;
    }
    /* a missão que a pessoa escolheu no menu (missoes.js): segue o alvo dela mesmo que ele mude de mapa (derrotou tudo: volta para quem deu a missão). Chamar de novo na mesma desliga */
    const quest = (id) => (window.Missoes ? Missoes.route(id) : null);
    function mission(id) {
        if (go && go.kind === 'missao' && (!id || go.id === id)) return stop('Guia desligado.', true); const q = quest(id), was = go; if (!inGame()) return; if (!q) return say('Não achei caminho a pé até o alvo da missão.', '#e67e22');
        go = Object.assign({ kind: 'missao', from: 0 }, q); ban = new Set(); who = currentUser; last = performance.now();
        if (enter() || gone()) { hud(); return say(leg ? 'Siga as setas da missão.' : 'O alvo da missão ainda não voltou. Espere um pouco.', TONE.missao[1]); }
        const p = plan(q.to); go = was; ban = new Set(); if (go) enter(); say(p && p.lock ? 'Os guardas não deixam você entrar em ' + nameOf(q.to) + ' ainda. É preciso um favor do Rei.' : isOut() ? 'Não achei caminho a pé até o alvo da missão.' : 'Daqui de dentro o guia não acha a saída. Saia e tente de novo.', '#e67e22');
    }
    const gone = () => go.kind === 'missao' && currentMap === go.to && !(G()[currentMap].entities || []).some((o) => o && o.active !== false && go.hit(o, currentMap));   // já derrotaram todos daqui: espera um voltar
    function chase() {   // true: o guia da missão acabou
        const q = quest(go.id); if (!q) { stop(); return true; } if (q.sig !== go.sig || q.to !== go.to) { Object.assign(go, q); leg = null; last = 0; return false; }
        const a = leg && leg.ex.aim; if (!a) return false; if (go.door) return false;   // a base da guilda ou a Casa dos Aventureiros: só acaba lá dentro, com quem recebe a missão
        if (Math.hypot(a.x + (a.w || 30) / 2 - player.x, a.y + (a.h || 30) / 2 - player.y) < 80 || (a.type !== 'enemy' && leg.left < 20)) { stop(go.what || !a.name ? 'Você chegou!' : 'Você chegou: ' + a.name + '.'); return true; }
        if (a.active === false || (Math.hypot(a.x - leg.ex.x0, a.y - leg.ex.y0) > 120 && performance.now() - last > 1000)) { last = performance.now(); enter(); } return false;
    }
    const isOut = () => exits(currentMap).length > 0;
    function stop(msg, user) { if (!go) return; if (user && go.kind === 'missao' && window.Missoes) Missoes.stopped(); go = null; leg = null; ban = new Set(); hud(); if (msg) say(msg); try { if (window.refreshQuestTracker) refreshQuestTracker(); } catch (e) { } }
    let last = 0, solidT = 0;
    function tick() {
        if (!go) return hud(); if (!inGame() || who !== currentUser) return stop();
        if (go.kind === 'inv' && !invNow()) return stop('A invasão acabou, e o guia também.');
        if (go.kind === 'missao') { if (chase()) return; } else if (currentMap === go.to) { const n = nameOf(go.to), inv = go.kind === 'inv'; try { Sfx.play('accept'); } catch (e) { } return stop(inv ? 'Você chegou na invasão, em ' + n + '.' : 'Você chegou em ' + n + '.'); }
        const now = performance.now();
        if (!leg || leg.m !== G()[currentMap]) { if (leg || now - last > 1000) { last = solidT = now; if (leg && leg.map === currentMap) ban = new Set(); enter(); } }   // trocou de mapa, ou o mundo foi recarregado; sem caminho daqui, tenta uma vez por segundo
        else if (now - solidT > 4000) { solidT = now; if (solids(leg.m).sum !== leg.S.sum) enter(); }   // o Dev mexeu no mapa: confere de vez em quando, e só refaz se mudou
        if (leg) { if (where(leg, player.x, player.y) > OFF) { if (++leg.far > 2 && !trace(leg, player.x, player.y)) enter(); } else leg.far = 0; }
        hud();
    }

    /* ============================ DESENHO ============================
       Setas de pixel (1 pixel da arte = 2 do mundo), pintadas uma vez por direção e tom e guardadas. */
    const TONE = { mapa: ['#08222e', '#5fdcff', '#d8f8ff', '#2a93bd'], inv: ['#3a1004', '#ff9a3a', '#ffe3a0', '#c8501a'], missao: ['#3a2604', '#ffd54a', '#fff6c8', '#c8921a'] };   // contorno, cor, brilho, sombra
    const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }, still = calm(), art = {}, SZ = 21;
    function arrow(kind, a, lit) {
        const key = kind + a + lit; if (art[key]) return art[key]; const c = document.createElement('canvas'); c.width = c.height = SZ; const g = c.getContext('2d'), T = TONE[kind], t = a / DIRS * 6.28319, cs = Math.cos(t), sn = Math.sin(t), h = (SZ - 1) / 2;
        const has = (x, y) => { const u = x * cs + y * sn, v = Math.abs(-x * sn + y * cs), tip = 7 - v * 0.95, tail = -2.6 - v * 0.6; return v < 7.6 && u <= tip && u >= Math.max(tail, -7); };   // ponta larga com entalhe atrás
        for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
            const X = x - h, Y = y - h; let col = null;
            if (has(X, Y)) { const u = X * cs + Y * sn, v = Math.abs(-X * sn + Y * cs); col = u > 5.2 - v * 0.95 ? (lit ? '#ffffff' : T[2]) : u < -0.6 - v * 0.7 ? T[3] : lit ? T[2] : T[1]; }
            else if (has(X - 1, Y) || has(X + 1, Y) || has(X, Y - 1) || has(X, Y + 1)) col = T[0];
            if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
        }
        return (art[key] = c);
    }
    function draw(g, VW, T) {   // no chão, junto com as marcas das magias (index.html)
        if (!leg || leg.map !== currentMap) return; const L = leg, x = renderPX || player.x, y = renderPY || player.y, P = L.P; let i = L.i;
        for (; i < P.length - 1 && Math.hypot(P[i + 1][0] - x, P[i + 1][1] - y) <= Math.hypot(P[i][0] - x, P[i][1] - y);) i++;   // anda junto com o jogador entre um tick e outro
        const left = L.s[i], born = Math.min(1, (performance.now() - L.t) / 350), top = left - 24, n0 = L.A.length ? Math.min(L.A.length - 1, Math.floor((top - L.A[0].s) / GAP)) : -1, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        for (let k = n0, c = 0; k >= 0 && c < SHOW; k--) {   // da mais perto do jogador para a frente
            const q = L.A[k], near = Math.min(1, (top - q.s) / 30), a = born * near * Math.min(1, (SHOW - c) / 5); c++; if (a <= 0.02 || q.x < VW.x - 30 || q.x > VW.x + VW.w + 30 || q.y < VW.y - 30 || q.y > VW.y + VW.h + 30) continue;
            const w = still ? 1 : ((T * 1.1 + q.k / 6) % 1 + 1) % 1, lit = w < 0.2, d = lit ? 2 : 0, t = q.a / DIRS * 6.28319; g.globalAlpha = a * (lit ? 1 : 0.9);
            g.drawImage(arrow(go.kind, q.a, lit ? 1 : 0), Math.round(q.x + Math.cos(t) * d) - SZ, Math.round(q.y + Math.sin(t) * d) - SZ, SZ * 2, SZ * 2);
        }
        g.globalAlpha = 1; g.imageSmoothingEnabled = sm;
    }
    function pin(kind) {   // a marca que balança em cima da porta em que se entra
        const key = 'pin' + kind; if (art[key]) return art[key]; const c = document.createElement('canvas'); c.width = 15; c.height = 16; const g = c.getContext('2d'), T = TONE[kind], rows = [3, 3, 3, 3, 3, 6, 5, 4, 3, 2, 1, 0], has = (x, y) => y >= 0 && y < rows.length && Math.abs(x) <= rows[y];
        for (let y = -1; y < 14; y++) for (let x = -7; x <= 7; x++) { const col = has(x, y) ? (x <= -rows[y] + 1 || y === 0 ? T[2] : x >= rows[y] - 1 ? T[3] : T[1]) : has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1) ? T[0] : null; if (col) { g.fillStyle = col; g.fillRect(x + 7, y + 1, 1, 1); } }
        return (art[key] = c);
    }
    function queue(Q, VW, T) {
        if (!leg || leg.map !== currentMap || !leg.ex.o) return; const o = leg.ex.o, x = o.x + (o.w || 40) / 2; if (x < VW.x - 60 || x > VW.x + VW.w + 60 || o.y > VW.y + VW.h + 60 || o.y + o.h < VW.y - 60) return;
        const kind = go.kind; Q.push({ type: 'fn', px: x, py: o.y + (o.h || 40), sortY: o.y + (o.h || 40) + 30, fn: (g) => { const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(pin(kind), Math.round(x) - 15, Math.round(o.y - (leg && leg.ex.aim ? 62 : 40) + (still ? 0 : Math.sin(T * 4) * 4)), 30, 32); g.imageSmoothingEnabled = sm; } });
    }
    function drawMini(g, sx, sy) {   // minimapa: a trilha pontilhada e a saída piscando
        if (!leg || leg.map !== currentMap) return; const L = leg, big = window.Mobile && Mobile.on() ? 1.6 : 1, c = TONE[go.kind][1]; g.save(); g.fillStyle = '#0a0a12'; const dot = (x, y, r) => g.fillRect(Math.round(x * sx - r / 2), Math.round(y * sy - r / 2), Math.ceil(r), Math.ceil(r)), A = L.A.filter((q, k) => q.s < L.left && k % 2 === 0);
        A.forEach((q) => dot(q.x, q.y, 3.4 * big)); g.fillStyle = c; A.forEach((q) => dot(q.x, q.y, 2 * big));
        const e = L.P[L.P.length - 1]; g.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 160); g.fillStyle = '#fff'; dot(e[0], e[1], 5 * big); g.fillStyle = c; dot(e[0], e[1], 3.4 * big); g.restore();
    }

    /* ============================ PLACA DO GUIA ============================ */
    let box = null, shown = '';
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function step() {   // o que fazer agora, em uma linha
        if (!leg) return gone() ? 'Espere o alvo voltar' : isOut() ? 'Procurando o caminho' : 'Saia daqui para o guia continuar'; const n = leg.r.n, o = leg.ex.o, more = n > 1 ? ', faltam ' + n + ' mapas' : ''; if (leg.ex.aim) return go.door ? (o.adv ? 'Entre na Casa dos Aventureiros' : 'Entre na base da sua guilda') : 'Vá até ' + (go.what || leg.ex.aim.name || 'o alvo');
        return (o ? (/^(exit|up)$/.test(o.look || '') || (window.Inner && Inner.is(currentMap)) ? 'Saia para ' : 'Entre em ') + nameOf(leg.ex.to) : 'Siga para ' + nameOf(leg.ex.to)) + (leg.ex.to === go.to ? '' : more);
    }
    function hud() {
        if (!go) { if (box) box.style.display = 'none'; shown = ''; return; }
        if (!box) {
            const gc = $('game-container'); if (!gc) return; css(); box = document.createElement('div'); box.id = 'guia-hud'; box.innerHTML = '<div class="gu-t"></div><button type="button">Parar</button>'; box.querySelector('button').onclick = (e) => { e.currentTarget.blur(); stop('Guia desligado.', true); }; gc.appendChild(box);
        }
        const note = window.Mobile && Mobile.on() && $('m-note'); if (note && box.parentNode !== note) note.appendChild(box);
        const h = '<b>' + (go.kind === 'inv' ? 'Invasão em ' : go.kind === 'missao' ? (go.id.startsWith('g:') ? '' : 'Missão: ') : 'Guia: ') + esc(go.title || nameOf(go.to)) + '</b><small>' + esc(step()) + '</small>'; if (h !== shown) { shown = h; box.firstChild.innerHTML = h; } box.dataset.k = go.kind; box.style.display = '';
        if (!note) { const v = $('inv-hud'), t = v && v.offsetHeight ? v.offsetTop + v.offsetHeight + 6 : 132; if (box._t !== t) { box._t = t; box.style.top = t + 'px'; } }
    }
    function css() {
        if ($('guia-css')) return; const s = document.createElement('style'); s.id = 'guia-css'; s.textContent = `
        #guia-hud{--g:#5fdcff;position:absolute;left:50%;transform:translateX(-50%);z-index:41;display:flex;align-items:center;gap:10px;padding:4px 5px 4px 12px;border-radius:10px;font:600 .78rem sans-serif;color:#eaf8ff;background:linear-gradient(#143646ee,#0a1c26ee);border:2px solid var(--g);box-shadow:0 2px 8px #0009;pointer-events:none;white-space:nowrap}
        #guia-hud[data-k=inv]{--g:#e67e22;color:#ffe9c9;background:linear-gradient(#5a2a14ee,#2c1209ee)}#guia-hud[data-k=missao]{--g:#d8a634;color:#fff3cf;background:linear-gradient(#4a3814ee,#241a08ee)}
        #guia-hud .gu-t{min-width:0;line-height:1.3}#guia-hud b,#guia-hud small{display:block;overflow:hidden;text-overflow:ellipsis}#guia-hud small{font-size:.7rem;font-weight:400;opacity:.9}
        #guia-hud button,#inv-hud button{position:relative;flex:none;pointer-events:auto;cursor:pointer;min-height:26px;padding:2px 11px;border-radius:7px;border:1px solid #fff6;background:#0006;color:inherit;font:700 .72rem sans-serif}#guia-hud button:hover,#inv-hud button:hover{filter:brightness(1.3)}
        #inv-hud button{border-color:#ffc98a;background:linear-gradient(#e67e22,#a84a10);color:#fff}#inv-hud button::after,#guia-hud button::after{content:'';position:absolute;inset:-8px}
        html:not(.touch) #guia-hud{zoom:var(--ui)}html.touch #guia-hud{order:3;gap:6px;padding:1px 3px 1px 8px;border-width:1px;font-size:.62rem}html.touch #guia-hud small{font-size:.58rem}html.touch :is(#guia-hud,#inv-hud) button{font-size:.62rem;padding:2px 9px}
        .wm-lines line.on{stroke:#5fdcff;stroke-width:4;stroke-dasharray:none}.wm-tile.inv{border-color:#ff9a3a;box-shadow:0 0 9px #ff9a3acc}.wm-tile.to{border-color:#5fdcff;box-shadow:0 0 9px #5fdcffcc}.wm-tile.via{border-color:#3a9ab8}.wm-inv{position:absolute;left:0;top:0;padding:0 4px;background:#c8501a;color:#fff;font:700 8px/12px sans-serif;border-radius:0 0 5px 0}.gu-b{flex:none;align-self:flex-start;min-height:34px;padding:6px 18px;font-size:.84rem}`; document.head.appendChild(s);
    }

    /* ============================ MAPA-MÚNDI (hub.js) ============================ */
    function button(id) {   // o que aparece ao lado do lugar escolhido
        if (!goal(id) || (window.Inner && Inner.is(currentMap) ? Inner.outside(currentMap) === id : id === currentMap)) return ''; if (go && go.to === id) return '<button class="hb gu-b" data-gu="">Parar guia</button>';
        const p = plan(id); return p && !p.lock ? '<button class="hb go gu-b" data-gu="' + esc(id) + '">Guia</button>' : '<button class="hb gu-b" disabled>' + (p ? 'Fechado para você' : 'Sem caminho a pé') + '</button>';
    }
    const line = (a, b) => { if (!leg) return false; const L = [currentMap].concat(leg.r.maps), i = L.indexOf(a), j = L.indexOf(b); return i >= 0 && j >= 0 && Math.abs(i - j) === 1; };
    const via = (id) => !!leg && leg.r.maps.includes(id);
    const raid = () => { const v = window.Invasao && Invasao.live ? Invasao.live() : null; return v ? v.map : null; };

    css(); setInterval(() => { try { tick(); } catch (e) { if (!tick._e) { tick._e = 1; console.error('[guia]', e); } } }, 150);
    window.Guia = { mission, start, stop, on: () => !!go, to: () => (go ? go.to : null), id: () => (go && go.id) || null, kind: () => (go ? go.kind : null), plan, button, line, via, raid, draw, queue, drawMini, _: { exits, route, solids, seeds, field, trace, cellNear, leg: () => leg, tick } };
})();
