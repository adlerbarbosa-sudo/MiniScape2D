/* ============================================================
   DRAGONMOOR - MERCENÁRIOS NA TELA (servidor: mercsrv.js; tabelas: mercdata.js)
   • O servidor não manda posição: diz quem está com quem, a saúde e cada golpe. Aqui o mercenário anda na trilha de quem o contratou,
     então passa por onde a pessoa passou e não fica preso. Na luta ele encosta no monstro, e depois volta para a trilha.
   • São bonecos só da tela (marca vv: sem colisão, fora do mundo salvo, não roubam clique).
   • threat(bicho): se um mercenário segura este monstro, ele ataca o mercenário e não o jogador.
   • Três contratos: chefe, caça ao item e ajuda livre. Fora do que foi contratado eles seguram o monstro e curam, sem bater (bate()).
   • Caça ao item: o item que cai fica guardado para quem contratou (marca mq); um deles vai até lá e põe na mochila por DropSync.pick, o mesmo caminho de sempre (loot, busca).
   • Casa dos Aventureiros: os que estão livres ficam no salão; clicar num deles ou no balcão abre o painel de contratação.
   unit/walk/paint servem também para a escolta das caravanas (carv.js).
   API: ask(pedido) · onSync(resposta) · loot(chão, desde, mapa) · quarry(item) · touch(peça) · skip(peça) · threat(bicho) · paint(ctx, peça) · open(quem) · n()
   ============================================================ */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), fn = (n) => Number(n || 0).toLocaleString('pt-BR');
    const tr = (n) => { try { return Labels.tr(n); } catch (e) { return n; } }, say = (t, c) => { try { setActionText(t, c || '#f1c40f'); } catch (e) { } }, sfx = (n, v) => { try { Sfx.play(n, v); } catch (e) { } }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
    const maps = () => (typeof gameMaps !== 'undefined' && gameMaps) || {}, here = () => maps()[currentMap], building = () => typeof isDevBuildMode !== 'undefined' && isDevBuildMode, coins = () => getInvCount('Coins'), touchUI = () => !!(window.Mobile && Mobile.on());
    const HALL = 'aventureiros', FORA = /^(casa|guilda|fenda|castelo|loja_|base_|taverna)/;   // ali eles esperam do lado de fora
    /* igual a mercdata.js (tests/merc.js confere) */
    const GEAR = {
        espadachim: [['Iron Sword', null, 'Leather Body', null], ['Steel Sword', null, 'Steel Body', 'Steel Helmet'], ['Mithril Sword', null, 'Mithril Body', 'Mithril Helmet']],
        escudeiro: [['Iron Sword', 'Wooden Shield', 'Iron Body', 'Iron Helmet'], ['Steel Sword', 'Steel Shield', 'Steel Body', 'Steel Helmet'], ['Mithril Sword', 'Dragonscale Shield', 'Mithril Body', 'Mithril Helmet']],
        arqueiro: [['Shortbow', null, 'Leather Body', 'Leather Hood'], ['Longbow', null, 'Studded Body', 'Studded Hood'], ['Elven Bow', null, 'Ranger Body', 'Ranger Hood']],
        curandeiro: [['Staff', null, 'Apprentice Robe', null], ['Water Staff', null, 'Adept Robe', null], ['Mystic Staff', null, 'Mystic Robe', null]]
    };
    const KIND = { espadachim: 'Espadachim', escudeiro: 'Escudeiro', arqueiro: 'Arqueiro', curandeiro: 'Curandeiro' }, RANK = ['Recruta', 'Veterano', 'Elite'];
    let seq = 0, on = false, eu = 0, others = {}, sala = [], hp = {}, hold = {}, fimAt = 0, dt = 0.016, last = 0, mapSeen = '', seenEu = '';
    const U = new Map(), trails = new Map(); let shots = [], bits = [];   // U: id -> boneco na tela · trails: conta -> por onde andou

    /* ============================ DO SERVIDOR ============================ */
    let askMap = ''; const ask = (p) => { if (askMap !== p.map) { askMap = p.map; seq = 0; } p.mk = seq; };   // mapa novo: pede tudo
    function onSync(d) {
        const v = d.mk; if (!v) return; if (!v.s) { on = false; seq = 0; eu = 0; others = {}; sala = []; hud(); return; } on = true; seq = v.s;
        if (v.eu !== undefined) mine(v.eu); if (v.p) { others = v.t ? v.p : Object.assign({}, others, v.p); for (const w in others) if (!others[w]) delete others[w]; } if (v.sala) sala = v.sala; else if (v.t) sala = []; if (v.h) hp = v.t ? v.h : Object.assign({}, hp, v.h); if (v.f) hold = v.t ? v.f : Object.assign({}, hold, v.f); if (v.g) v.g.forEach((e, k) => setTimeout(blow, k * 110, e)); hud();
    }
    function mine(v) {
        const was = eu; eu = v || 0; if (eu) eu.at = performance.now(); if (eu && eu.fim && (!was || !was.fim || was.id !== eu.id)) { const c = eu; setTimeout(() => finish(c), c.fim[0] === 'alvo' && c.item ? 2100 : c.fim[0] === 'alvo' && c.alvo && (npcDB[c.alvo[0]] || {}).w >= 56 ? 1200 : 0); }   // bicho grande: o aviso espera o corpo cair; item: espera alguém buscar
        if (eu && !eu.fim && was && was.id === eu.id && eu.alvo && was.alvo && eu.alvo[2] > was.alvo[2] && eu.alvo[3] > 1) say('Contrato: ' + eu.alvo[1] + ' ' + eu.alvo[2] + ' de ' + eu.alvo[3], '#ffd27a');
    }

    /* ============================ BONECO ============================ usado também pela escolta das caravanas */
    function unit(c, who) { return { id: c[0], n: c[1], k: c[2], r: c[3], lv: c[4], look: c[5], who, x: undefined, y: 0, fx: 0, fy: 1, s: 0, free: false, sd: hash(c[0]) % 97, eq: null, a: 1 }; }
    const equip = (u) => { if (u.eq) return u.eq; if (typeof itemDB === 'undefined' || !itemDB) return {}; const g = GEAR[u.k][u.r] || GEAR[u.k][0], q = (n) => (n && itemDB[n]) || null; return (u.eq = { weapon: q(g[0]), shield: q(g[1]), body: q(g[2]), head: q(g[3]) }); };
    function ground() { const V = window.Vivo && Vivo._, m = here(); if (!V || !V.ground || !m) return null; try { return V.ground(m); } catch (e) { return null; } }
    function freeAt(x, y) { const S = ground(), m = here(); if (x < 16 || y < 30 || (m && (x > (m.width || 800) - 16 || y > (m.height || 600) - 10))) return false; if (!S) return true; return !S.g[Math.floor(y / 16) * S.C + Math.floor(x / 16)] && !(window.Art && Art.isWater && Art.isWater(m, x, y + 4)); }
    function slide(x, y, dx, dy, st) { const d = Math.hypot(dx, dy) || 1; for (const t of [0, 0.7, -0.7, 1.4, -1.4]) { const c = Math.cos(t), s = Math.sin(t), nx = x + (dx * c - dy * s) / d * st, ny = y + (dx * s + dy * c) / d * st; if (freeAt(nx, ny)) return [nx, ny]; } return [x + dx / d * st, y + dy / d * st]; }
    function face(u, dx, dy) { if (Math.abs(dx) + Math.abs(dy) < 0.05) return; if (Math.abs(dx) > Math.abs(dy) * 0.8) { u.fx = dx < 0 ? -1 : 1; u.fy = 0; } else { u.fx = 0; u.fy = dy < 0 ? -1 : 1; } }
    function walk(u, x, y, v) { const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy); if (d < 1.5) { u.x = x; u.y = y; return true; } const st = Math.min(d, v * dt), p = d > 40 ? slide(u.x, u.y, dx, dy, st) : [u.x + dx / d * st, u.y + dy / d * st]; face(u, p[0] - u.x, p[1] - u.y); u.x = p[0]; u.y = p[1]; return d <= st + 1.5; }

    /* ============================ TRILHA DE QUEM CONTRATOU ============================ */
    const bodyOf = (u) => { if (u === currentUser) return { x: player.x, y: player.y }; const p = typeof otherPlayers !== 'undefined' && otherPlayers[u]; return p ? { x: p.displayX !== undefined ? p.displayX : p.x, y: p.displayY !== undefined ? p.displayY : p.y } : null; };
    function trail(u) {
        const b = bodyOf(u); if (!b) return null; let t = trails.get(u); if (t && t.m !== currentMap) t = null; if (!t) { t = { m: currentMap, who: u, p: [[b.x, b.y, 0]], b, still: 0 }; trails.set(u, t); } if (t.q === last) return t; t.q = last;   // uma vez por quadro: quem leva carga sem mercenário também deixa rastro (carv.js)
        const L = t.p, l = L[L.length - 1], d = Math.hypot(b.x - l[0], b.y - l[1]); if (d > 420) { t.p = [[b.x, b.y, l[2] + 1000]]; t.jump = (t.jump || 0) + 1; } else if (d > 7) { L.push([b.x, b.y, l[2] + d]); if (L.length > 150) L.shift(); }
        t.still = Math.hypot(b.x - t.b.x, b.y - t.b.y) > 0.5 ? 0 : t.still + dt; t.b = b; return t;
    }
    function at(t, s) { const L = t.p; if (s <= L[0][2]) return L[0]; for (let i = L.length - 1; i > 0; i--) if (L[i - 1][2] <= s) { const a = L[i - 1], b = L[i], f = clamp((s - a[2]) / Math.max(0.01, b[2] - a[2]), 0, 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, s, b[0] - a[0], b[1] - a[1]]; } return L[0]; }
    const FAN = [[-46, 8], [46, 10], [-26, 42], [28, 44]];
    /* lugar de cada um atrás de quem contratou: dois a dois, na trilha. Trilha curta (acabou de chegar): em volta da pessoa */
    function post(t, k, n) {
        const cart = !!(window.Carv && Carv.has(t.who)), end = t.p[t.p.length - 1][2], back = cart ? 70 + Math.floor(k / 2) * 78 : 44 + Math.floor(k / 2) * 40, L = end - t.p[0][2]; if (L < back + 6) { const o = FAN[k % 4], x = t.b.x + o[0], y = t.b.y + 8 + o[1]; if (freeAt(x, y)) return [x, y]; for (const f of [[1, -1], [0.6, 0.6], [1.4, 0]]) { const a = t.b.x + o[0] * f[0], b = t.b.y + 8 + o[1] * f[1]; if (freeAt(a, b)) return [a, b]; } return [t.b.x + o[0] * 0.5, t.b.y + 8 + o[1] * 0.5]; }
        const q = at(t, end - back), side = cart ? (k % 2 ? 1 : -1) * 46 : n < 2 ? 0 : (k % 2 ? 1 : -1) * 25, d = Math.hypot(q[3] || 0, q[4] || 0) || 1, x = q[0] - (q[4] || 0) / d * side, y = q[1] + 8 + (q[3] || 0) / d * side; if (!side || freeAt(x, y)) return [x, y]; const z = at(t, end - back - (k % 2) * 30); return [z[0], z[1] + 8];
    }
    const mobBy = (id) => { const L = here() && here().entities; if (L) for (const e of L) if (e && e.type === 'enemy' && String(e.id) === String(id)) return e; return null; };
    /* luta como um jogador: chega, planta os pés e troca golpes; quem atira abre distância (duelo.js). Volta 1 quando está em posição */
    const LONGE = { arqueiro: 140, curandeiro: 120 }, duel = (u, e) => Duelo.anda(u, e, { longe: LONGE[u.k] || 0, recua: u.k === 'espadachim', solta: freeAt, vai: (x, y, v) => walk(u, x, y, v) });
    const HOLA = ['Vamos nessa!', 'Pode contar comigo.', 'Aonde vamos?', 'Bora trabalhar.'], TCHAU = ['Foi um prazer!', 'Até a próxima!', 'Contrato cumprido. Tchau!', 'Se precisar, estou na guilda.'], MAL = ['Fica para a próxima.', 'Preciso ir. Boa sorte!'], PAPO = ['Está quieto demais...', 'Que caminho a gente pega?', 'Minha bota precisa de outra sola.', 'Já trabalhei com gente pior.', 'Se aparecer dragão, eu cobro mais. Brincadeira.', 'Ouviu isso?', 'Guardei um pão para depois.'];
    const speak = (u, s, ms) => { u.say = s; u.sayT = performance.now() + (ms || 2600); };

    const sheet = () => { if (!npcDB.vv_mr) npcDB.vv_mr = { name: 'Mercenário', group: 'npc', species: 'guard', behavior: 'npc', w: 32, h: 44, hp: 0, maxHit: 0, xp: 0, c1: '#5a6a86', c2: '#c0392b', lootStr: '', dialog: '', shopStr: '', desc: 'Mercenário da guilda.', showName: false }; };
    function ent(m, u, extra) {
        let o = u.o; sheet();
        if (!o) { o = u.o = Object.assign({ id: 'vv_mr_' + u.id, type: 'npc', dbKey: 'vv_mr', name: u.n, w: 32, h: 46, active: true, vv: 'mr_' + u.id }, extra); Object.defineProperty(o, 'mr', { value: u, enumerable: false }); }
        o.x = u.x - 16; o.y = u.y - 46; if (m.entities.indexOf(o) < 0) m.entities.push(o); u.mp = currentMap; return o;
    }
    const drop = (u) => { if (u.o) for (const k of [u.mp, currentMap]) { const L = maps()[k] && maps()[k].entities, j = L ? L.indexOf(u.o) : -1; if (j >= 0) L.splice(j, 1); } };
    let listOf = null; function tidy(m) { if (m.entities === listOf) return; listOf = m.entities; for (let j = listOf.length - 1; j >= 0; j--) { const e = listOf[j]; if (e && typeof e.vv === 'string' && ((e.vv.startsWith('mr_') && !e.mr) || (e.vv.startsWith('cv_') && !e.cv))) listOf.splice(j, 1); } }   // mapa recarregado a partir de uma cópia: tira as cópias dos bonecos

    /* este monstro está no meu contrato? (igual a serve(), em mercsrv.js) */
    const bate = (e) => !eu || !eu.t || eu.t === 'carga' || !!e.rk || (eu.t === 'livre' ? (npcDB[e.dbKey] || {}).group !== 'chefe' : eu.t === 'item' ? (eu.de || []).some((q) => q[0] === e.dbKey) : !!eu.alvo && eu.alvo[0] === e.dbKey);
    /* um boneco que anda e luta. post0: onde ele fica quando não há luta */
    function act(u, p, k, follow) {
        const T = performance.now(), down = hp[u.id] === 0; u.hp = hp[u.id] === undefined ? 100 : hp[u.id]; if (u.x === undefined || Math.hypot(p[0] - u.x, p[1] - u.y) > 760) { u.x = p[0]; u.y = p[1]; u.in = T; }
        if (down) { if (!u.down) { u.down = T; sfx2('hurt', u); } return; } u.down = 0;
        let e = null; if (u.foe && T - u.ft < 3400) e = mobBy(u.foe); if (!e || e.active === false) { e = null; for (const q in hold) if (hold[q] === u.id) { e = mobBy(q); if (e && e.active === false) e = null; if (e) break; } } if (!e && follow && follow.me && eu.luta) { const q = (typeof focusTarget !== 'undefined' && focusTarget) || null; if (q && q.type === 'enemy' && q.active && bate(q) && q.hp < q.maxHp && Math.hypot(q.x - player.x, q.y - player.y) < 360) e = q; }
        if (e) { u.free = true; if (duel(u, e) || T - (u.sh || 0) < Duelo.GOLPE) face(u, e.x + (e.w || 30) / 2 - u.x, 0); u.war = T; if (u.du && u.du.st === 1 && (u.hit === String(e.id) || (follow && follow.me && bate(e))) && e.hp < e.maxHp && T - Math.max(u.sh || 0, u.du.ini || 0) > 3000 + (u.sd % 5) * 160) strike(u, e, 0); return; } u.du = null;   // já deu a parte dele: segue lutando, sem tirar vida. Monstro fora do contrato: só segura
        const d = Math.hypot(p[0] - u.x, p[1] - u.y), v = clamp(d * 2.7, 96, 900); if (d > 3) { const x0 = u.x, y0 = u.y; walk(u, p[0], p[1], v); u.st = d > 60 && Math.hypot(u.x - x0, u.y - y0) < v * dt * 0.35 ? (u.st || 0) + dt : 0; if (u.st > 1.2) { u.x = p[0]; u.y = p[1]; u.st = 0; puff(u.x, u.y - 14); } }
        else if (follow && follow.still > 1.5) face(u, follow.b.x - u.x, (follow.b.y - u.y) * 0.4);
    }

    /* ============================ CAÇA AO ITEM ============================ Q: o item que caiu e ainda está no chão, guardado para mim */
    let Q = null, achei = 0; const quarry = (o) => { if (o && !(Q && Q.o === o)) Q = { o, m: currentMap, t: performance.now(), n: 0, u: '', got: 0 }; };
    /* o que acabou de cair do monstro que eu derrotei (index.html, dropLootNow). Equipamento quem vê é o servidor: chega pelo sync já com a marca */
    function loot(cur, n0, map) {
        if (!eu || eu.fim || eu.t !== 'item' || eu.id === achei || !cur || FORA.test(map)) return; const o = cur.slice(n0).find((q) => q && q.type === 'ground_item' && q.item === eu.item); if (!o) return; achei = eu.id; o.mq = 1; o.life = 18000;   // o primeiro é o do contrato; outro que caia em seguida é queda comum
        if (map !== currentMap) DropSync.pick(o); else quarry(o); tell(o.item, 0);
    }
    async function tell(i, n) { const r = await call({ a: 'achou', item: i }); if (r && r.ok) { if (r.eu) mine(r.eu); hud(); } else if (n < 4 && eu && !eu.fim && eu.item === i) setTimeout(tell, 2000, i, n + 1); }
    function busca(u, T) {   // um deles vai até o item. Volta true enquanto vai
        if (!Q || Q.got || Q.m !== currentMap || u.down) return false; if (!Q.u) { let b = null; for (const w of U.values()) if (w.who === currentUser && !w.down && w.x !== undefined && (!b || Math.hypot(w.x - Q.o.x, w.y - Q.o.y) < Math.hypot(b.x - Q.o.x, b.y - Q.o.y))) b = w; if (b) Q.u = b.id; } if (Q.u !== u.id) return false;
        if (!walk(u, Q.o.x + 10, Q.o.y + 14, 340) && T - Q.t < 1800) return true; Q.got = T; u.achou = 1; const ok = invSpaceFor(Q.o.item, Q.o.qty); speak(u, ok ? 'Achei! Está na sua mochila.' : 'Achei! Mas a sua mochila está cheia.', 3200); Q.n = 0; return true;
    }
    function guarda(T) {   // põe na mochila; cheia, tenta de novo enquanto o item estiver no chão
        if (!Q) return; const o = Q.o, L = here() && here().entities; if (Q.m !== currentMap || !o.active || !L || L.indexOf(o) < 0) { Q = null; return; } if (T < Q.n || (!Q.got && T - Q.t < 2400)) return; Q.n = T + 1200;
        if (invSpaceFor(o.item, o.qty)) { DropSync.pick(o); return; } if (!Q.cheia) { Q.cheia = 1; say('Mochila cheia! ' + tr(o.item) + ' está no chão, guardado para você por 5 minutos.', '#e74c3c'); }
    }

    /* ============================ A CADA QUADRO ============================ */
    /* salão da guilda: cada um dos livres no seu canto */
    const SPOT = [[250, 800, 1], [342, 232, 0], [842, 232, 0], [452, 604, 1], [752, 604, -1], [234, 470, 0], [968, 470, 0], [452, 716, 1], [748, 716, -1], [206, 220, 0], [1006, 220, 0], [420, 890, 1], [780, 890, -1], [600, 560, 0]];
    let desk = null;
    function step() {
        const T = performance.now(); dt = Math.min(0.05, (T - last) / 1000 || 0); last = T; const m = here(); if (!m || !m.entities || typeof npcDB === 'undefined') return; if (mapSeen !== currentMap) { for (const u of U.values()) drop(u); if (desk) drop(desk); mapSeen = currentMap; U.clear(); trails.clear(); shots = []; quarry(m.entities.find((o) => o && o.mq && o.active !== false)); } tidy(m);
        if (!on || building()) { if (U.size) { for (const u of U.values()) drop(u); U.clear(); } if (desk) { drop(desk); desk = null; } return; }
        const live = new Set(), group = (who, L, bye, isMe) => {
            const t = trail(who); if (!t) return; t.me = isMe; L.forEach((c, k) => {
                let u = U.get(c[0]); if (!u || u.who !== who) { if (u) drop(u); const b = u && u.x !== undefined ? u : null; u = unit(c, who); if (b) { u.x = b.x; u.y = b.y; } U.set(c[0], u); if (isMe && T - (eu.at || 0) < 4000 && !seenEu.includes('|' + eu.id + '|')) { setTimeout(speak, 400 + k * 900, u, HOLA[(u.sd + k) % HOLA.length]); } } live.add(c[0]);
                if (t.jump !== u.jump) { if (u.jump !== undefined) { const p = post(t, k, L.length); u.x = p[0]; u.y = p[1]; puff(u.x, u.y - 14); } u.jump = t.jump; }
                if (isMe && busca(u, T)) { u.a = 1; return; }
                if (bye) { if (!u.bye) { u.bye = T; if (!u.achou) setTimeout(speak, k * 1400, u, isMe && eu.fim && eu.fim[0] !== 'alvo' && !(eu.t === 'livre' && eu.fim[0] === 'tempo') ? MAL[k % 2] : TCHAU[(u.sd + k) % 4], 2200); } if (T - u.bye < 2600) { act(u, post(t, k, L.length), k, t); return; } if (u.go === undefined) u.go = Math.max(t.p[0][2], t.p[t.p.length - 1][2] - 60 - k * 20); u.go -= 105 * dt; const q = at(t, u.go), far = u.go <= t.p[0][2]; if (far) { const w = m.width || 800, sx = u.x < w / 2 ? -1 : 1; walk(u, u.x + sx * 60, u.y, 100); } else walk(u, q[0], q[1] + 8 + (k % 2 ? 9 : -9), 150); u.a = clamp(1 - (T - u.bye - 4800) / 2200, 0, 1); return; }
                act(u, post(t, k, L.length), k, t); if (isMe && t.still > 14 && !eu.luta && !(u.sayT > T) && Math.random() < dt / 26) speak(u, PAPO[Math.floor(Math.random() * PAPO.length)], 3000);
            });
        };
        guarda(T); const out = FORA.test(currentMap); if (eu && !out) { group(currentUser, eu.m, !!eu.fim, true); if (!seenEu.includes('|' + eu.id + '|')) seenEu = (seenEu + '|' + eu.id + '|').slice(-120); }
        if (!out) { let room = touchUI() ? 10 : 24; const L = Object.keys(others).map((w) => [w, bodyOf(w)]).filter((q) => q[1]).map((q) => [q[0], Math.hypot(q[1].x - player.x, q[1].y - player.y)]).sort((a, b) => a[1] - b[1]); for (const [w, d] of L) { if (room < 1 || d > 1100) break; const c = others[w].filter(Array.isArray); room -= c.length; group(w, c, others[w].length > c.length, false); } }
        if (currentMap === HALL) {
            sala.forEach((c) => { if (live.has(c[0])) return; const i = hash(c[0]) % SPOT.length; let k = i; for (let q = 0; q < SPOT.length && [...U.values()].some((o) => o.spot === k && o.id !== c[0]); q++) k = (k + 1) % SPOT.length; let u = U.get(c[0]); if (!u) { u = unit(c, ''); U.set(c[0], u); } if (u.spot === undefined || u.who) { u.spot = k; u.who = ''; u.bye = 0; u.a = 1; u.go = undefined; } const s = SPOT[u.spot]; if (u.x === undefined) { u.x = s[0]; u.y = s[1]; } live.add(c[0]); if (walk(u, s[0], s[1], 90)) { u.fx = s[2]; u.fy = s[2] ? 0 : 1; } if (Math.hypot(player.x - u.x, player.y - u.y) < 120 && !(u.sayT > T) && !(u.hi > T)) { u.hi = T + 45000; speak(u, ['Procurando ajuda?', 'Tenho a tarde livre.', 'Precisa de alguém forte?', 'Contrato? Fale no balcão ou comigo mesmo.'][u.sd % 4]); } });
            if (!desk) { desk = unit(['_balcao', 'Berenice Contratos', 'escudeiro', 0, 1, { sex: 'f', race: 'human', hairStyle: 4, hair: '#6a2a1a', skin: '#e0ac7a', shirt: '#7a2a2a' }], ''); desk.eq = { weapon: null, shield: null, body: null, head: null }; desk.x = 752; desk.y = 424; desk.desk = 1; } ent(m, desk);
        } else if (desk) { drop(desk); desk = null; }
        for (const [id, u] of U) { if (!live.has(id)) { drop(u); U.delete(id); continue; } if (u.x === undefined) continue; if (u.a <= 0) drop(u); else ent(m, u); }
    }

    /* ============================ GOLPES ============================ [mercenário, monstro, dano nele (-1 errou), dano no mercenário (-1 desviou), cura, fala] */
    const float = (x, y, t, c) => { if (Math.hypot(player.x - x, player.y - y) < 900) try { addFloatingText(x, y, t, c); } catch (e) { } }, sfx2 = (n, u) => { const d = Math.hypot(player.x - u.x, player.y - u.y); if (d < 460) sfx(n, Math.max(0.05, 0.34 - d / 1500)); }, burst = (x, y, c, n) => { try { Art.burst(x, y, c, n, 1); } catch (e) { } }, puff = (x, y) => burst(x, y, '#d8d2c4', 7);
    function strike(u, e, x) {   // o golpe de um boneco num monstro, com a flecha ou a magia
        const T = performance.now(), far = u.k === 'arqueiro' || u.k === 'curandeiro', cx = e.x + (e.w || 30) / 2, cy = e.y + (e.h || 30) * 0.5; u.sh = T; u.foe = String(e.id); u.ft = T; if (x) u.hit = u.foe; face(u, cx - u.x, 0); if (far) { shots.push({ x: u.x + u.fx * 14, y: u.y - 26, e, t: T + 130, m: u.k === 'curandeiro' ? 1 : 0 }); sfx2(u.k === 'arqueiro' ? 'bow' : 'magic', u); }
        setTimeout(() => { if (x === 0) { sfx2('hit', u); burst(cx, cy, '#c33', 3); } else if (x > 0) { float(e.x + (e.w || 30) / 2 + (u.sd % 21 - 10), e.y - 6, String(x), '#ffd27a'); sfx2('hit', u); burst(e.x + (e.w || 30) / 2, e.y + (e.h || 30) / 2, '#c33', 4); } else if (x < 0) float(e.x + (e.w || 30) / 2, e.y - 6, 'errou', '#cfd6df'); }, far ? 460 : Duelo.IMPACTO);
    }
    function blow(e) {
        const u = U.get(e[0]); if (!u || u.x === undefined) return; const m = e[1] ? mobBy(e[1]) : null; if (e[2] && m) strike(u, m, e[2]);
        if (e[3]) { if (m) m.attackCooldown = 112; setTimeout(() => { if (e[3] > 0) { u.ow = performance.now(); float(u.x, u.y - 56, '-' + e[3], '#ff8a6a'); sfx2('hurt', u); burst(u.x, u.y - 22, '#d33', 5); } else float(u.x, u.y - 56, u.k === 'escudeiro' ? 'bloqueou' : 'desviou', '#bfe6ff'); }, 160); }
        if (e[4] || (!e[1] && !e[2] && !e[3] && !e[5])) heal(u, e[4]); if (e[5]) speak(u, e[5]);
    }
    function heal(u, v) { u.sh = performance.now(); u.mg = performance.now(); sfx2('heal', u); burst(u.x, u.y - 30, '#8fe39f', 8); if (!(v > 0) || !eu || !eu.m.some((c) => c[0] === u.id)) return; const a = Math.min(v, Math.max(0, player.stats.maxHp - player.stats.hp)); if (a < 1 || !(player.stats.hp > 0)) return; player.stats.hp += a; float(player.x, player.y - 60, '+' + a, '#8fe39f'); burst(player.x, player.y - 20, '#8fe39f', 9); try { updateUI(); } catch (e) { } }
    /* quem o monstro ataca agora. Volta null quando é o jogador */
    function threat(o) { const i = hold[o.id]; if (!i) return null; const u = U.get(i); return !u || u.x === undefined || u.down ? null : Duelo.mira(o, u.x, u.y, i); }

    /* ============================ DESENHO ============================ */
    const topY = (u) => u.y - (equip(u).head ? 60 : 56);
    function balloon(g, x, y, s) {
        const L = []; let l = ''; for (const w of String(s).split(' ')) { if ((l + ' ' + w).length > 28 && l) { L.push(l); l = w; } else l = l ? l + ' ' + w : w; } L.push(l); g.save(); g.font = 'bold 11px "Palatino Linotype", Georgia, serif'; g.textAlign = 'center'; x = Math.round(x);
        const w = Math.round(Math.max(...L.map((q) => g.measureText(q).width)) + 16), h = L.length * 14 + 8, y0 = Math.round(y) - h; g.fillStyle = '#fff8e4'; g.strokeStyle = '#4a2c12'; g.lineWidth = 2; g.fillRect(x - w / 2, y0, w, h); g.strokeRect(x - w / 2, y0, w, h); g.fillStyle = '#3a2010'; L.forEach((q, k) => g.fillText(q, x, y0 + 14 + k * 14)); g.restore();
    }
    const curto = (n) => { const w = n.split(' '); return /^(Irm|Seu|Dona|Mestre|Velh|Frei)/.test(w[0]) && w[1] ? w[0] + ' ' + w[1] : w[0]; };   // andando em grupo, só o primeiro nome: os quatro cabem lado a lado
    function person(g, u, title, near) {   // o boneco com o nome, a vida e a fala
        const T = performance.now(), d = Math.hypot(player.x - u.x, player.y + 8 - u.y), a = T - (u.sh || 0), anim = Duelo.gesto(u.sh, T), key = (u.who ? curto(u.n) : u.n) + '\u200b'; if (u.a < 1) { g.save(); g.globalAlpha *= Math.max(0, u.a); }
        if (u.down) { g.save(); g.translate(Math.round(u.x), Math.round(u.y)); g.rotate(-Math.PI / 2); try { Art.drawLook(g, 6, 14, u.look, 'side', { equip: Object.assign({}, equip(u), { weapon: null, shield: null }) }); } catch (e) { } g.restore(); tag(g, u.x, u.y - 30, u.n, '#ffb59a', d < 420 ? 'caiu! Chegue perto e ajude' : ''); }
        else {
            const w = window.Art && Art.isWater && Art.isWater(here(), u.x, u.y - 4), go = () => { const show = d < (near || 230); Art.drawPlayer(g, u.x, u.y - 8, { x: u.fx, y: u.fy }, anim, equip(u), key, false, { look: u.look, title: show ? title : '' }); }; try { if (d >= (near || 230)) quiet(g, go); else if (w) Art.drawSubmerged(g, u.x, u.y - 8, 26, 50, 0.4, T / 1000, go); else go(); } catch (e) { if (!person._e) { person._e = 1; console.error('[mercenários]', e); } }
            if (u.hp < 100 && (T - (u.war || 0) < 6000 || u.hp < 60)) { const y = topY(u) - (d < (near || 230) ? 20 : 2), x = Math.round(u.x) - 17; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x - 1, y - 1, 36, 6); g.fillStyle = u.hp > 50 ? '#4fc36a' : u.hp > 25 ? '#e0b93a' : '#d8523c'; g.fillRect(x, y, 34 * u.hp / 100, 4); }
            if (T - (u.mg || 0) < 600) { const f = (T - u.mg) / 600; g.strokeStyle = 'rgba(143,227,159,' + (1 - f) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(u.x, u.y, 10 + f * 26, 4 + f * 9, 0, 0, 6.283); g.stroke(); }
        }
        if (u.say && u.sayT > T) balloon(g, u.x, u.down ? u.y - 46 : topY(u) - 24, u.say); if (u.a < 1) g.restore();
    }
    const quiet = (g, f) => { const s = g.strokeText, t = g.fillText; g.strokeText = g.fillText = () => { }; try { f(); } finally { delete g.strokeText; delete g.fillText; if (g.fillText !== t) { g.strokeText = s; g.fillText = t; } } };   // de longe, sem nome
    function tag(g, x, y, n, c, sub) { g.save(); g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.font = 'bold 11px Arial'; g.fillStyle = c; g.strokeText(n, x, y); g.fillText(n, x, y); if (sub) { g.font = 'italic 10px Georgia, serif'; g.strokeText(sub, x, y - 13); g.fillStyle = '#ffd27a'; g.fillText(sub, x, y - 13); } g.restore(); }
    const paint = (g, o) => { const u = o.mr; if (u.desk) return person(g, u, 'Contratos de mercenários (NPC)', 300); person(g, u, u.title || (u.who === currentUser ? 'NPC' : u.who ? 'Mercenário (NPC)' : RANK[u.r] + ', ' + KIND[u.k].toLowerCase() + ' (NPC)'), u.near || (u.who === currentUser ? 260 : 120)); };
    function draw(g) {
        const T = performance.now(); if (!shots.length) return; shots = shots.filter((s) => T - s.t < 340); for (const s of shots) { if (T < s.t) continue; const f = (T - s.t) / 340, ex = s.e.x + (s.e.w || 30) / 2, ey = s.e.y + (s.e.h || 30) / 2, x = s.x + (ex - s.x) * f, y = s.y + (ey - s.y) * f - Math.sin(f * Math.PI) * 12; g.save(); g.translate(Math.round(x), Math.round(y)); if (s.m) { g.fillStyle = '#8fd8ff'; g.fillRect(-4, -4, 8, 8); g.fillStyle = '#eafaff'; g.fillRect(-2, -2, 4, 4); } else { g.rotate(Math.atan2(ey - s.y, ex - s.x)); g.fillStyle = '#6a4522'; g.fillRect(-12, -1, 18, 2); g.fillStyle = '#d8dde4'; g.fillRect(6, -2, 5, 4); g.fillStyle = '#e8e2d2'; g.fillRect(-14, -3, 4, 6); } g.restore(); }
    }

    /* ============================ PEDIDOS ============================ a mochila é gravada antes, e só muda aqui com a resposta */
    let busy = false; const call = async (b, p) => { try { return await api(p || '/merc', b); } catch (e) { return null; } };
    async function pay(b, p) {
        if (busy || (window.ItemLv && ItemLv.busy())) return null; try { if ((window.Net && Net.state && Net.state().trade) || player.escrow) { say('Termine a troca antes.', '#e74c3c'); return null; } } catch (e) { } busy = true;
        try { if ((await saveDataNow(false, { wait: true, forge: 1 })) !== true) { say('Não deu para salvar agora. Tente de novo.', '#e74c3c'); return null; } const r = await call(b, p); if (!r || r._status >= 500) { busy = false; adminInvResync(true); say('Sem resposta. Confira a mochila e tente de novo.', '#e74c3c'); return null; } if (!r.ok) { say(r.error || 'Não deu certo. Tente de novo.', '#e74c3c'); return r; } player.irev = r.irev; return r; } finally { busy = false; }
    }
    const settle = () => { try { Stats.invalidate(); } catch (e) { } updateUI(); saveDataLogic(); };
    const isOpen = (k) => { const b = $('custom-modal-box'), o = $('custom-modal-overlay'); return !!b && b.dataset.mr === k && o && o.style.display !== 'none'; };
    function modal(k, html, click) { openModal('<div class="mr-m">' + html + '</div>'); const b = $('custom-modal-box'); b.style.cssText = ''; b.dataset.il = ''; b.dataset.vv = ''; b.dataset.mr = k; b._esc = () => { b.dataset.mr = ''; closeModal(); }; b.onclick = (e) => { if (e.target.closest('[data-x]')) return b._esc(); if (click) click(e); }; faces(b); }
    /* retrato: o próprio boneco, num quadro */
    function faces(box) { box.querySelectorAll('canvas[data-c]').forEach((c) => { try { const q = JSON.parse(c.dataset.c), g = c.getContext('2d'), u = unit(q, ''); if (c.dataset.bare) u.eq = { weapon: null, shield: null, body: null, head: null }; g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height); const hd = c.dataset.head; Art.drawLook(g, c.width / 2, hd ? c.height * 1.55 : c.height - 8, u.look, 'front', { equip: equip(u), scale: hd ? c.width / 26 : (c.height - 12) / 62, t: 1 }); if (c.dataset.dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,14,8,.55)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; } } catch (e) { } }); }
    const pic = (c, w, h, x) => `<canvas width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px" data-c="${esc(JSON.stringify(c))}" ${x || ''}></canvas>`;

    /* ---------- painel de contratação ---------- */
    let H = null, pickd = [], tipo = '', alvo = null, item = null, price = null, filt = '', tab = 0, pn = 0;
    const ST = { livre: '', contrato: 'num contrato', caido: 'num contrato', estrada: 'na estrada', ferido: 'se tratando', folga: 'de folga' };
    async function open(who) {
        if (!on) return say('A guilda não está fazendo contratos agora.', '#e74c3c'); if (eu && !eu.fim) return contract(); modal('casa', '<p class="mr-p">Abrindo o livro de contratos...</p>'); const r = await call({ a: 'casa' }); if (!isOpen('casa')) return; if (!r || !r.ok) return modal('casa', '<p class="mr-p">' + esc((r && r.error) || 'Sem resposta agora. Tente de novo.') + '</p><div class="mr-bt"><button data-x="1">Fechar</button></div>');
        H = r; pickd = who && r.gente.some((g) => g.c[0] === who && g.st === 'livre' && r.lv >= g.pede) ? [who] : []; const M = missions(); if (alvo && !r.alvos.some((a) => a.sp === alvo)) alvo = null; if (item && !r.itens.some((a) => a.n === item)) item = null; if (M.length) { tipo = 'chefe'; alvo = M[0]; } price = null; filt = ''; tab = 0; house(); quote();
    }
    /* chefe que uma missão aceita pede para derrotar vem primeiro */
    function missions() { const L = []; try { for (const m of Missoes.list()) { const sp = m.g && !m.g.boss ? m.g.sp : m.q && m.q.obj && m.q.obj.type === 'kill' ? m.q.obj.mob : null; if (sp && !m.ready && H.alvos.some((a) => a.sp === sp) && !L.includes(sp)) L.push(sp); } } catch (e) { } return L; }
    const caso = () => H && H.itens.find((a) => a.n === item), target = () => H && (tipo === 'livre' ? { n: 'qualquer monstro comum' } : tipo === 'item' ? caso() && { n: tr(item) } : tipo === 'chefe' ? H.alvos.find((a) => a.sp === alvo) : null), room = () => H.max[tipo === 'chefe' ? 1 : 0];
    const vez = () => (tipo === 'livre' ? H.livre[1] : tipo === 'item' && caso() ? caso().f : 1), extra = () => ((tipo === 'item' ? caso() : tipo === 'chefe' ? target() : null) || {}).c || 0, cada = (v) => Math.round((v + extra()) * vez()), umEm = (p) => '1 em ' + fn(Math.max(2, Math.round(1 / p)));
    async function quote() { const n = ++pn; price = null; foot(); if (!pickd.length || !target()) return; const r = await call({ a: 'preco', t: tipo, m: pickd, sp: alvo, item }); if (n !== pn || !isOpen('casa')) return; price = r || { error: 'Sem resposta agora.' }; foot(); }
    const has = (f, ...t) => !f || t.some((x) => String(x).toLowerCase().includes(f));
    function targetsHtml() {
        const M = missions(), f = filt.trim().toLowerCase(), row = (a, tg) => `<button class="mr-al${a.sp === alvo ? ' on' : ''}" data-al="${esc(a.sp)}"><b>${esc(a.n)}</b><small>Nível ${a.lv}${tg ? ' · ' + tg : ''}</small><em>${esc(a.m.slice(0, 2).join(', '))}</em></button>`, L = H.alvos.filter((a) => has(f, a.n, ...a.m)), mi = L.filter((a) => M.includes(a.sp)), ch = L.filter((a) => !M.includes(a.sp));
        const sec = (t, q, tg) => (q.length ? `<h4 class="mr-h">${t}</h4><div class="mr-als">${q.map((a) => row(a, tg)).join('')}</div>` : ''); return sec('Das suas missões', mi, 'missão') + sec('Chefes e dragões', ch) || '<p class="mr-p">Ninguém conhece esse chefe.</p>';
    }
    function itemsHtml() {
        const f = filt.trim().toLowerCase(), far = (a) => Math.abs(a.de[0].lv - H.lv), L = H.itens.filter((a) => has(f, a.n, tr(a.n), ...a.de.map((q) => q.n), ...a.de.flatMap((q) => q.m))).sort((a, b) => far(a) - far(b));
        return L.length ? `<div class="mr-its">${L.map((a) => `<button class="mr-it${a.n === item ? ' on' : ''}" data-it="${esc(a.n)}">${Icons.html(a.n, 34)}<span><b>${esc(tr(a.n))}</b><small>cai ${umEm(a.p)}</small><em>${esc(a.de.slice(0, 2).map((q) => q.n + ' (nv ' + q.lv + ')').join(', '))}${a.de.length + a.mais > 2 ? ' e mais ' + (a.de.length + a.mais - 2) : ''}</em></span></button>`).join('')}</div>` : '<p class="mr-p">Nenhum monstro solta isso, ou a guilda não caça esse item. Pets e montarias ficam de fora.</p>';
    }
    const TIPOS = [['chefe', 'Chefe', () => 'Até ' + H.max[1] + ', até o chefe cair'], ['item', 'Caça ao item', () => 'Até ' + H.max[0] + ', até o item cair'], ['livre', 'Ajuda livre', () => 'Até ' + H.max[0] + ', por ' + H.livre[0] + ' min']];
    const quem = (id) => (id.startsWith('r:') ? 'recruta ' + KIND[id.slice(2)].toLowerCase() : (H.gente.find((g) => g.c[0] === id) || { c: [0, id] }).c[1]), junta = (L) => (L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' : '') + L[L.length - 1];
    /* repetir o último contrato: um toque */
    function repHtml() { const q = H.ult; if (!q) return ''; const lack = coins() < q.preco, n = {}; q.m.map(quem).forEach((x) => { n[x] = (n[x] || 0) + 1; }); return `<div class="mr-rep"><span><small>Seu último contrato</small><b>${esc(q.t === 'livre' ? 'Ajuda livre' : q.t === 'item' ? 'Caça: ' + tr(q.item) : q.n)}</b><em>${esc(junta(Object.keys(n).map((x) => (n[x] > 1 ? n[x] + ' × ' : '') + x)))}${q.troca.length ? '. ' + esc(junta(q.troca)) + (q.troca.length > 1 ? ' não estão livres: vão recrutas.' : ' não está livre: vai um recruta.') : ''}</em></span><button data-rep="1" ${lack || busy ? 'disabled' : ''}>${lack ? 'Faltam ' + fn(q.preco - coins()) : 'Repetir por ' + fn(q.preco)} 🪙</button></div>`; }
    function serviceHtml() {
        return repHtml() + `<div class="mr-tys">${TIPOS.map((t) => `<button data-ty="${t[0]}" class="${tipo === t[0] ? 'on' : ''}"><b>${t[1]}</b><small>${t[2]()}</small></button>`).join('')}</div>`
            + (tipo === 'livre' ? `<p class="mr-p mr-c">Eles batem com você em qualquer monstro comum, por <b>${H.livre[0]} minutos</b> de jogo. Chefe não entra: neles, só defendem. Custa mais e não devolve nada.</p>` : !tipo ? '<p class="mr-p mr-c">Escolha o serviço. Fora do que foi contratado, eles seguram os monstros e curam você, mas não batem.</p>' : `<input id="mr-f" class="mr-in" placeholder="${tipo === 'item' ? 'Procurar item, criatura ou lugar' : 'Procurar chefe ou lugar'}" value="${esc(filt)}"><div id="mr-al">${tipo === 'item' ? itemsHtml() : targetsHtml()}</div>`);
    }
    function peopleHtml() {
        const full = pickd.length >= room(), who = (g) => { const id = g.c[0], onn = pickd.includes(id), no = g.st !== 'livre' ? ST[g.st] + (g.resta ? ', volta em ' + dur(g.resta) : '') : H.lv < g.pede ? 'pede nível de combate ' + g.pede : ''; return `<button class="mr-g${onn ? ' on' : ''}" data-g="${esc(id)}" ${no || (full && !onn) ? 'disabled' : ''}>${pic(g.c, 58, 74, no ? 'data-dark="1"' : '')}<span><b>${esc(g.c[1])}</b><small>${KIND[g.c[2]]} · ${RANK[g.c[3]]} · nível ${g.c[4]}</small><i>${esc(no || H.tipos[g.c[2]].d)}</i><em>${no ? '' : fn(cada(g.preco)) + ' 🪙'}${g.ami ? ' · ' + g.ami + (g.ami > 1 ? ' trabalhos' : ' trabalho') + ' com você' : ''}</em></span></button>`; };
        const G = H.gente.slice().sort((a, b) => (a.st !== 'livre') - (b.st !== 'livre') || (H.lv < a.pede) - (H.lv < b.pede) || b.c[3] - a.c[3] || a.preco - b.preco);
        return `<h4 class="mr-h">Da casa</h4><div class="mr-gs">${G.map(who).join('')}</div><h4 class="mr-h">Recrutas</h4><p class="mr-p mr-n">Sempre há recruta: nível 14, mais barato, sem fama.</p><div class="mr-rs">${H.recruta.map((r) => { const id = 'r:' + r.k, n = pickd.filter((x) => x === id).length; return `<div class="mr-r${n ? ' on' : ''}"><span><b>${KIND[r.k]}</b><small>${esc(H.tipos[r.k].d)}</small><em>${fn(cada(r.preco))} 🪙</em></span><button data-m="${id}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button data-p="${id}" ${full ? 'disabled' : ''}>+</button></div>`; }).join('')}</div>`;
    }
    const dur = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; };
    function house() {
        const t = target(), top = document.querySelector('.mr-body'), y = top && +top.dataset.t === tab ? top.scrollTop : 0;
        modal('casa', `<h3 class="mr-t">Contratar mercenários</h3><div class="mr-tabs"><button data-tab="0" class="${tab ? '' : 'on'}">1. O serviço${t ? ': <b>' + esc(tipo === 'livre' ? 'ajuda livre' : t.n) + '</b>' : ''}</button><button data-tab="1" class="${tab ? 'on' : ''}" ${t ? '' : 'disabled'}>2. Quem vai <b>${pickd.length}/${room()}</b></button></div><div class="mr-body" data-t="${tab}">${tab ? peopleHtml() : serviceHtml()}</div><div id="mr-foot"></div>`, onHouse);
        const b = document.querySelector('.mr-body'); if (b) b.scrollTop = y; const f = $('mr-f'); if (f) f.oninput = () => { filt = f.value; $('mr-al').innerHTML = tipo === 'item' ? itemsHtml() : targetsHtml(); }; foot();
    }
    /* o que cada contrato faz, numa frase */
    function terms() {
        const m = Math.round(price.min), p = Math.round(price.parte * 100), I = caso(), so = 'O golpe final, o loot e a missão são seus.';
        if (tipo === 'livre') return `Lutam com você por <b>${m} min</b> de jogo e tiram até <b>${p}%</b> da vida de cada monstro comum. ${so} Não devolve nada.`;
        if (tipo === 'item') return `Vão com você por até <b>${m} min</b> de jogo e batem só em quem solta <b>${esc(tr(item))}</b>: ${esc(I.de.map((q) => q.n).join(', '))}${I.mais ? ' e mais ' + I.mais : ''}. Quando cair, põem na sua mochila e vão embora. O contrato não muda a chance de cair, e se o tempo acabar antes, acaba sem o item.${I.p <= 0.03 ? ` É peça rara (<b>${umEm(I.p)}</b>): o mais provável é um contrato só não bastar.` : ''}`;
        return `Vão com você por até <b>${m} min</b> de jogo e tiram até <b>${p}%</b> da vida do chefe. No caminho, só defendem você. ${so}${price.premio ? ' Se ele não cair, <b>' + fn(price.premio) + ' 🪙</b> voltam.' : ''}`;
    }
    function foot() {
        const F = $('mr-foot'); if (!F || !H) return; const t = target(), ok = price && price.ok, n = pickd.length, lack = ok && coins() < price.preco;
        F.innerHTML = `<p class="mr-p">${!t ? (tipo === 'item' ? 'Escolha o item. Pets e montarias ficam de fora.' : tipo ? 'Escolha o chefe que você vai enfrentar.' : '') : !n ? 'Escolha quem vai com você: até ' + room() + '.' : price && price.error ? '<span class="mr-e">' + esc(price.error) + '</span>' : ok ? terms() : 'Fazendo as contas...'}</p>`
            + `<div class="mr-bt"><button data-x="1">Fechar</button>${tab ? `<button class="go" data-go="1" ${ok && !lack && !busy ? '' : 'disabled'}>${ok ? (lack ? 'Faltam ' + fn(price.preco - coins()) + ' 🪙' : 'Contratar por ' + fn(price.preco) + ' 🪙') : 'Contratar'}</button>` : `<button class="go" data-tab="1" ${t ? '' : 'disabled'}>Escolher quem vai</button>`}</div>`;
    }
    async function sign(b, el) {   // assina um contrato (novo ou repetido)
        el.disabled = true; el.textContent = 'Assinando...'; const r = await pay(Object.assign({ a: 'contrata' }, b));
        if (r && r.ok) { removeInvItem('Coins', r.preco); settle(); sfx('coin'); if (isOpen('casa')) $('custom-modal-box')._esc(); mine(r.eu); hud(); say('Contrato assinado. Eles vão atrás de você.', '#2ecc71'); pickd = []; return; }
        if (!isOpen('casa')) return; if (r && r.re) { const h = await call({ a: 'casa' }); if (h && h.ok) { H = h; pickd = pickd.filter((x) => x.startsWith('r:') || H.gente.some((g) => g.c[0] === x && g.st === 'livre')); } } house(); quote();
    }
    async function onHouse(e) {
        const q = e.target.closest('button'); if (!q || q.disabled || busy) return; const d = q.dataset, vai = () => { tab = 1; while (pickd.length > room()) pickd.pop(); house(); return quote(); }; if (d.tab) { tab = +d.tab; return house(); }
        if (d.ty) { if (tipo !== d.ty) filt = ''; tipo = d.ty; while (pickd.length > room()) pickd.pop(); house(); return quote(); } if (d.al) { alvo = d.al; return vai(); } if (d.it) { item = d.it; return vai(); }
        if (d.g) { const i = pickd.indexOf(d.g); if (i >= 0) pickd.splice(i, 1); else pickd.push(d.g); house(); return quote(); } if (d.p) { pickd.push(d.p); house(); return quote(); } if (d.m) { pickd.splice(pickd.indexOf(d.m), 1); house(); return quote(); }
        if (d.rep && H.ult) { const u = H.ult; return sign({ t: u.t, sp: u.sp, item: u.item, m: u.m, preco: u.preco }, q); }
        if (d.go && price && price.ok) return sign({ t: tipo, m: pickd, sp: alvo, item, preco: price.preco }, q);
    }

    /* ---------- contrato em andamento ---------- */
    const left = () => (eu ? Math.max(0, eu.resta - (eu.t !== 'carga' && !eu.fim ? performance.now() - eu.at : 0)) : 0), nome = (c) => (c.t === 'livre' ? 'Ajuda livre' : c.item ? tr(c.item) : c.alvo ? c.alvo[1] : 'Carga');
    function contract() {
        if (!eu || eu.fim) return; const a = eu.alvo, t = eu.t, x = eu.est, lack = x && coins() < x[1], L = (eu.de || []).map((q) => q[1]);
        const txt = t === 'carga' ? 'Eles vão com você até a entrega da carga.' : (t === 'livre' ? 'Batem com você em qualquer monstro comum. ' : t === 'item' ? 'Batem só em quem solta esse item: <b>' + esc(L.slice(0, 4).join(', ')) + (L.length > 4 ? ' e mais ' + (L.length - 4) : '') + '</b>. Quando ele cair, põem na sua mochila e vão embora. ' : a[3] > 1 ? 'Derrubados: <b>' + a[2] + ' de ' + a[3] + '</b>. ' : 'Quando ele cair, o contrato acaba e eles voltam para a guilda. ') + 'Restam <b>' + dur(left()) + '</b> de jogo.';
        modal('contrato', `<h3 class="mr-t">${t === 'carga' ? 'Escolta da sua carga' : (t === 'item' ? 'Caça: ' : t === 'livre' ? '' : 'Contrato: ') + esc(nome(eu))}</h3><p class="mr-p">${txt}</p><div class="mr-gs">${eu.m.map((c) => { const h = hp[c[0]] === undefined ? 100 : hp[c[0]]; return `<div class="mr-g">${pic(c, 58, 74)}<span><b>${esc(c[1])}</b><small>${KIND[c[2]]} · ${RANK[c[3]]} · nível ${c[4]}</small><i>${h ? '' : 'No chão. Chegue perto e clique para ajudar.'}</i><div class="mr-hp"><u style="width:${Math.max(2, h)}%"></u></div></span></div>`; }).join('')}</div>`
            + (t === 'carga' ? '' : `<button class="mr-ex" data-ex="1" ${x && !lack && !busy ? '' : 'disabled'}><b>${x ? 'Mais ' + x[0] + ' min por ' + fn(x[1]) + ' 🪙' : 'Tempo no máximo'}</b><small>${x ? (lack ? 'Faltam ' + fn(x[1] - coins()) + ' moedas' : 'Dá para estender ' + (x[2] > 1 ? 'mais ' + x[2] + ' vezes' : 'mais 1 vez')) : 'Este contrato já foi estendido todas as vezes.'}</small></button><p class="mr-p mr-n">${t === 'livre' ? 'Em chefe, só defendem você. Cancelar não devolve nada.' : 'Nos outros monstros, só seguram e curam. Cancelar logo no começo devolve quase tudo; depois, metade do tempo que falta' + (t === 'item' ? '.' : ' e o prêmio.')}</p>`)
            + `<div class="mr-bt">${t === 'carga' ? '' : '<button data-cx="1">Cancelar contrato</button>'}<button class="go" data-x="1">Continuar</button></div>`, async (e) => {
            const ex = e.target.closest('[data-ex]'); if (ex && !ex.disabled && !busy && eu && eu.est) { ex.disabled = true; const r = await pay({ a: 'estende', preco: eu.est[1] }); if (r && r.ok) { removeInvItem('Coins', r.preco); settle(); sfx('coin'); mine(r.eu); hud(); say('Contrato estendido: restam ' + dur(left()) + '.', '#2ecc71'); } if (isOpen('contrato')) { if (eu && !eu.fim) contract(); else $('custom-modal-box')._esc(); } return; }
            const b = e.target.closest('[data-cx]'); if (!b || busy) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Cancelar mesmo?'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Cancelar contrato'; } }, 3500); return; } b.disabled = true; const r = await call({ a: 'cancela' }); if (r && r.ok) { $('custom-modal-box')._esc(); if (r.eu) mine(r.eu); hud(); } else say((r && r.error) || 'Sem resposta agora.', '#e74c3c');
        });
    }
    function finish(c) {   // o contrato acabou: um aviso no alto, sem tapar a tela
        const [how, volta, why, names] = c.fim, good = how === 'alvo', gc = $('game-container'); if (!gc) return; const old = $('mr-fim'); if (old) old.remove(); const d = document.createElement('div'); d.id = 'mr-fim'; d.className = good ? 'ok' : ''; const who = names.length ? names.slice(0, -1).join(', ') + (names.length > 1 ? ' e ' : '') + names[names.length - 1] : '';
        const vao = esc(who) + (names.length > 1 ? ' voltam' : ' volta') + ' para a guilda.', chao = c.item && Q && Q.o.item === c.item && Q.o.active, fimLivre = c.t === 'livre' && how === 'tempo';
        const txt = good && c.item ? '<b class="mr-ii">' + Icons.html(c.item, 30) + '</b>' + esc(tr(c.item)) + (chao ? ' está no chão, guardado para você. Abra espaço na mochila. ' : ' está na sua mochila. ') + vao : good ? (c.alvo ? esc(c.alvo[1]) + (c.alvo[3] > 1 ? ' × ' + c.alvo[3] + ' derrotados. ' : ' foi derrotado. ') : 'A carga chegou. ') + vao : fimLivre ? 'O tempo combinado acabou. ' + vao : esc(why[0].toUpperCase() + why.slice(1)) + '.' + (c.item && how === 'tempo' ? ' ' + esc(tr(c.item)) + ' não caiu desta vez.' : '') + (who ? ' ' + esc(who) + (names.length > 1 ? ' vão embora.' : ' vai embora.') : '');
        d.innerHTML = `<b>${good && c.item ? 'Item encontrado!' : good ? 'Contrato cumprido!' : fimLivre ? 'Ajuda encerrada' : 'Fim do contrato'}</b><span>${txt}</span>${volta ? '<small>' + fn(volta) + ' 🪙 voltaram para você pelo correio.</small>' : ''}<div>${c.m.map((q) => pic(q, 40, 46, 'data-head="1"')).join('')}</div>`; gc.appendChild(d); faces(d); sfx(good ? 'quest' : 'door'); clearTimeout(fimAt); fimAt = setTimeout(() => d.remove(), 8500);
    }

    /* ---------- grupo na tela: rosto, vida e quanto falta ---------- */
    let hudS = '';
    function hud() {
        let b = $('mr-hud'); if (!eu || eu.fim || !on) { if (b) { b.remove(); hudS = ''; } return; } const gc = $('game-container'); if (!gc) return; if (!b) { b = document.createElement('div'); b.id = 'mr-hud'; b.onclick = () => contract(); gc.appendChild(b); hudS = ''; }
        const note = touchUI() && $('m-note'); if (note && b.parentNode !== note) note.appendChild(b); if (!note) { const q = $('quest-tracker'), t = q && q.offsetHeight ? q.offsetTop + q.offsetHeight + 8 : 130; if (b._t !== t) { b._t = t; b.style.top = t + 'px'; } }
        const a = eu.alvo, k = JSON.stringify([eu.id, eu.m.map((c) => [c[0], c[4]])]), out = FORA.test(currentMap), carga = eu.t === 'carga', fica = left(), txt = carga ? 'Escolta da carga' : (eu.item ? 'Caça: ' : '') + esc(nome(eu)) + (a && a[3] > 1 ? ' <b>' + a[2] + '/' + a[3] + '</b>' : '') + ' · ' + dur(fica); b.classList.toggle('pouco', !carga && fica < 120000); avisa(fica); if (hudS !== k) { hudS = k; b.innerHTML = '<div class="mr-hs">' + eu.m.map((c) => `<span data-u="${esc(c[0])}" title="${esc(c[1])}">${pic(c, 34, 34, 'data-head="1"')}<i><u></u></i></span>`).join('') + '</div><small></small>'; faces(b); }
        b.querySelector('small').innerHTML = out ? 'Esperam lá fora' : txt; b.querySelectorAll('[data-u]').forEach((s) => { const h = hp[s.dataset.u] === undefined ? 100 : hp[s.dataset.u]; s.className = h ? '' : 'down'; const u = s.querySelector('u'); u.style.width = Math.max(h ? 4 : 0, h) + '%'; u.style.background = h > 50 ? '#4fc36a' : h > 25 ? '#e0b93a' : '#d8523c'; });
    }

    /* faltando 2 minutos: um deles pergunta, uma vez por prazo */
    let avisado = ''; function avisa(ms) { if (eu.t === 'carga' || ms > 120000 || ms < 5000) return; const k = eu.id + '|' + (eu.est ? eu.est[2] : 0); if (avisado === k) return; avisado = k; if (!eu.est) return; say('O contrato acaba em 2 minutos. Toque nos retratos para estender.', '#ffd27a'); const u = [...U.values()].find((q) => q.who === currentUser && !q.down); if (u) speak(u, 'Está acabando o meu tempo. Fico mais um pouco?', 4200); }

    /* ---------- clique num mercenário ---------- */
    async function who(u) {
        if (u.desk) return open(); if (u.down) { const r = await call({ a: 'levanta', i: u.id }); if (r && r.ok) { sfx('heal'); say('Ajudou ' + r.n + ' a se levantar.', '#2ecc71'); } else say((r && r.error) || 'Agora não.', '#e74c3c'); return; }
        if (!u.who && currentMap === HALL) return open(u.id); const r = await call({ a: 'quem', i: u.id }); if (!r || !r.ok) return say((r && r.error) || 'Agora não.', '#e74c3c');
        modal('quem', `<div class="mr-g big">${pic(r.c, 84, 106)}<span><b>${esc(r.c[1])}</b><small>${esc(r.tipo)} · ${esc(r.posto)} · nível ${r.c[4]} · mercenário (NPC)</small><i>${esc(r.d)}</i><div class="mr-hp"><u style="width:${Math.max(2, r.hp)}%"></u></div><em>${r.feitos ? fn(r.feitos) + (r.feitos > 1 ? ' contratos cumpridos' : ' contrato cumprido') : 'Ainda sem contratos cumpridos'}${r.ami ? ' · ' + r.ami + ' com você' : ''}</em></span></div><div class="npc-dialog">"${esc(r.fala)}"</div><div class="mr-bt">${u.who === currentUser ? '<button data-ct="1">Ver contrato</button>' : ''}<button data-x="1">Fechar</button></div>`, (e) => { if (e.target.closest('[data-ct]')) contract(); });
    }
    const touch = (o) => { if (!o || !o.mr || o.mr.cv) return false; who(o.mr); return true; }, skip = (o) => !!(o && o.mr && (o.mr.pass || (o.mr.who && !o.mr.down)));   // Espaço não abre a ficha de quem só está passando com você

    window.addEventListener('load', () => setTimeout(() => {
        const A = window.Art; if (A && A.tickAll) { const t0 = A.tickAll; A.tickAll = function () { const r = t0.apply(this, arguments); try { if (typeof gameMaps !== 'undefined' && player) step(); } catch (e) { if (!step._e) { step._e = 1; console.error('[mercenários]', e); } } return r; }; const f0 = A.fxDraw; A.fxDraw = function (g) { try { draw(g); } catch (e) { } return f0.apply(this, arguments); }; }
        if (window.ItemLv && ItemLv.busy) { const ob = ItemLv.busy; ItemLv.busy = () => ob() || busy; } document.addEventListener('modalclose', () => { const b = $('custom-modal-box'); if (b) b.dataset.mr = ''; }); setInterval(() => { try { hud(); } catch (e) { } }, 1000);
    }, 0));
    const css = document.createElement('style'); css.textContent = `#custom-modal-box[data-mr="casa"],#custom-modal-box[data-mr="cargas"]{width:640px;max-width:96vw}#custom-modal-box[data-mr="contrato"],#custom-modal-box[data-mr="quem"],#custom-modal-box[data-mr="banca"]{width:460px;max-width:96vw}.mr-m{text-align:left}.mr-t{margin:0 0 8px;color:#f1c40f;text-align:center}.mr-h{margin:10px 0 5px;color:#f39c12;font-size:.9rem}.mr-p{margin:5px 0;font-size:.82rem;line-height:1.45}.mr-n{opacity:.75}.mr-e{color:#ff9a8a}
.mr-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px}.mr-tabs button{min-height:38px;border-radius:9px;border:1px solid #6a4c22;background:#1c140c;color:#cbb995;font:inherit;font-size:.84rem;cursor:pointer}.mr-tabs button:disabled{opacity:.5;cursor:default}.mr-tabs .on{background:#4a3414;color:#ffe9b0;border-color:#d8a634}.mr-body{height:min(46vh,400px);overflow:auto;margin:8px 0;padding-right:4px}.mr-in{width:100%;box-sizing:border-box;min-height:36px;padding:4px 10px;border-radius:8px;border:1px solid #6a4c22;background:#120c07;color:#eee;font:inherit;font-size:.85rem}
.mr-als{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.mr-al{display:flex;flex-direction:column;gap:1px;text-align:left;padding:7px 9px;border-radius:9px;border:1px solid #5a4020;background:rgba(0,0,0,.3);color:#eee;font:inherit;cursor:pointer;min-width:0}.mr-al b{font-size:.84rem}.mr-al small{font-size:.72rem;color:#ffd27a}.mr-al em{font-style:normal;font-size:.7rem;opacity:.65;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mr-al.on,.mr-g.on,.mr-r.on{border-color:#f1c40f;background:#4a341488;box-shadow:0 0 0 1px #f1c40f inset}.mr-al:hover,button.mr-g:not(:disabled):hover{filter:brightness(1.2)}
.mr-tys{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:8px}.mr-tys button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 6px;border-radius:10px;border:1px solid #6a4c22;background:#1c140c;color:#eadbb8;font:inherit;cursor:pointer}.mr-tys b{font-size:.92rem;color:#ffe9b0}.mr-tys small{font-size:.72rem;opacity:.8}.mr-tys .on{background:#4a3414;border-color:#f1c40f;box-shadow:0 0 0 1px #f1c40f inset}.mr-tys button:hover{filter:brightness(1.2)}.mr-c{text-align:center;padding:8px 12px}
.mr-rep{display:flex;align-items:center;gap:10px;margin-bottom:9px;padding:7px 10px;border-radius:10px;border:1px solid #4c8a54;background:#1c3a2266}.mr-rep>span{flex:1;min-width:0;display:flex;flex-direction:column}.mr-rep small{font-size:.7rem;opacity:.75}.mr-rep b{font-size:.88rem;color:#ffe9b0}.mr-rep em{font-style:normal;font-size:.74rem;opacity:.8}.mr-rep button{flex:none;min-height:38px;padding:0 14px;border-radius:999px;border:1px solid #8fe39f;background:linear-gradient(#3f8a4a,#22562d);color:#fff;font:inherit;font-size:.82rem;cursor:pointer}.mr-rep button:disabled,.mr-ex:disabled{opacity:.5;cursor:default}
.mr-its{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px}.mr-it{display:flex;align-items:center;gap:9px;text-align:left;padding:6px 9px;border-radius:9px;border:1px solid #5a4020;background:rgba(0,0,0,.3);color:#eee;font:inherit;cursor:pointer;min-width:0}.mr-it img{flex:none;image-rendering:pixelated}.mr-it>span{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px}.mr-it b{font-size:.84rem;color:#ffe9b0}.mr-it small{font-size:.72rem;color:#ffd27a}.mr-it em{font-style:normal;font-size:.7rem;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mr-it.on{border-color:#f1c40f;background:#4a341488;box-shadow:0 0 0 1px #f1c40f inset}.mr-it:hover{filter:brightness(1.2)}
.mr-ex{display:flex;flex-direction:column;align-items:center;gap:1px;width:100%;margin-top:9px;padding:8px;border-radius:10px;border:1px solid #d8a634;background:#4a3414;color:#ffe9b0;font:inherit;cursor:pointer}.mr-ex b{font-size:.88rem}.mr-ex small{font-size:.72rem;opacity:.8}#mr-hud.pouco{border-color:#e0782a}#mr-hud.pouco small{color:#ffb26a}#mr-fim .mr-ii{display:block;height:34px}
.mr-gs{display:grid;grid-template-columns:1fr 1fr;gap:7px}.mr-g{display:flex;gap:9px;align-items:center;text-align:left;padding:6px 8px;border-radius:10px;border:1px solid #5a4020;background:rgba(0,0,0,.3);color:#eee;font:inherit;min-width:0}button.mr-g{cursor:pointer}button.mr-g:disabled{cursor:default;opacity:.62}.mr-g canvas{flex:none;image-rendering:pixelated;border-radius:7px;background:linear-gradient(#3a2a18,#1a1109)}.mr-g>span{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px}.mr-g b{font-size:.86rem;color:#ffe9b0}.mr-g small{font-size:.71rem;opacity:.85}.mr-g i{font-style:normal;font-size:.72rem;opacity:.7;line-height:1.25}.mr-g em{font-style:normal;font-size:.76rem;color:#ffd27a}.mr-g.big{border:0;background:none}
.mr-rs{display:grid;grid-template-columns:1fr 1fr;gap:7px}.mr-r{display:flex;align-items:center;gap:6px;padding:6px 9px;border-radius:10px;border:1px solid #5a4020;background:rgba(0,0,0,.3)}.mr-r>span{flex:1;min-width:0;display:flex;flex-direction:column}.mr-r small{font-size:.7rem;opacity:.7}.mr-r em{font-style:normal;font-size:.76rem;color:#ffd27a}.mr-r button{width:34px;height:34px;border-radius:8px;border:1px solid #6a4c22;background:#2b2118;color:#ffe9b0;font-size:1.1rem;cursor:pointer}.mr-r button:disabled{opacity:.35}
.mr-bt{display:flex;justify-content:center;gap:10px;margin-top:10px}.mr-bt button{min-width:130px;min-height:42px;padding:0 16px;border-radius:999px;background:#2b2118;color:#ddd;border:1px solid #6a4c22;cursor:pointer;font:inherit;font-size:.86rem}.mr-bt .go{background:linear-gradient(#3f8a4a,#22562d);color:#fff;border-color:#8fe39f}.mr-bt button:disabled{opacity:.45;cursor:default}.mr-hp{height:7px;border-radius:4px;background:#0008;overflow:hidden;margin:3px 0}.mr-hp u{display:block;height:100%;background:#4fc36a}
#mr-hud{position:absolute;left:14px;z-index:39;padding:5px 7px 4px;border-radius:10px;border:2px solid #6a4c22;background:linear-gradient(#2c1f12e8,#150d07e8);color:#ffe9c9;cursor:pointer;box-shadow:0 2px 8px #0008}#mr-hud:hover{border-color:#d8a634}#mr-hud .mr-hs{display:flex;gap:5px}#mr-hud span{display:block;width:34px}#mr-hud canvas{display:block;image-rendering:pixelated;border-radius:6px;background:#3a2a18}#mr-hud .down canvas{filter:grayscale(1) brightness(.6)}#mr-hud i{display:block;height:5px;margin-top:2px;border-radius:3px;background:#000a;overflow:hidden}#mr-hud u{display:block;height:100%}#mr-hud small{display:block;margin-top:3px;font:600 .7rem sans-serif;white-space:nowrap}
#mr-fim{position:absolute;left:50%;top:84px;transform:translateX(-50%);z-index:60;width:max-content;max-width:min(420px,86%);box-sizing:border-box;text-align:center;padding:10px 20px 12px;border-radius:14px;border:2px solid #9a8a6a;background:linear-gradient(#3a2c1af2,#1a120af2);color:#f4e6c8;box-shadow:0 6px 24px #000b;pointer-events:none;animation:mrIn .35s ease-out}#mr-fim.ok{border-color:#f1c40f}#mr-fim b{display:block;font-size:1.1rem;color:#f1c40f}#mr-fim span{display:block;font-size:.84rem;margin-top:3px;line-height:1.4}#mr-fim small{display:block;margin-top:3px;color:#8fe39f}#mr-fim div{display:flex;justify-content:center;gap:8px;margin-top:7px}#mr-fim canvas{image-rendering:pixelated;border-radius:8px;background:#3a2a18}@keyframes mrIn{from{opacity:0;transform:translate(-50%,-14px)}}
html:not(.touch) :is(#mr-hud,#mr-fim){zoom:var(--ui)}html.touch #mr-hud{order:4;pointer-events:auto;padding:2px 6px;border-width:1px;display:flex;align-items:center;gap:6px}html.touch #mr-hud canvas{width:22px!important;height:22px!important}html.touch #mr-hud span{width:22px}html.touch #mr-hud small{margin:0;font-size:.58rem}html.touch #mr-fim{top:40px;padding:6px 14px}html.touch .mr-als,html.touch .mr-gs,html.touch .mr-rs,html.touch .mr-its{grid-template-columns:1fr}html.touch .mr-tys button{padding:6px 4px}html.touch .mr-tys b{font-size:.82rem}html.touch .mr-body{height:min(37vh,340px);margin:5px 0}html.touch .mr-body[data-t="0"]{height:min(45vh,340px)}html.touch #mr-foot .mr-p{font-size:.74rem;line-height:1.3;margin:3px 0}html.touch #mr-foot .mr-bt{margin-top:6px}@media(max-width:640px){.mr-als{grid-template-columns:1fr 1fr}.mr-gs,.mr-rs,.mr-its{grid-template-columns:1fr}}`; (document.head || document.documentElement).appendChild(css);
    window.Merc = { ask, onSync, loot, quarry, touch, skip, threat, paint, open, contract, unit, act, walk, face, speak, person, strike, duel, ent, drop, freeAt, slide, faces, pic, modal, isOpen, pay, call, settle, balloon, tag, quiet, puff, dur, sheet, trail, at, KIND, RANK, GEAR, n: () => U.size + (desk ? 1 : 0), eu: () => eu, on: () => on, dt: () => dt, H: () => H, _: { U, trails, hold: () => hold, hp: () => hp, sala: () => sala, others: () => others, blow, finish, Q: () => Q, bate } };
})();
