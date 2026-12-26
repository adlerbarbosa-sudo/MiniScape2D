/* ============================================================
   MiniScape 2D - SENTAR NOS BANCOS E CADEIRAS
   Clicar (ou tocar) num assento leva o personagem até ele e o faz sentar. Andar, atacar, montar, levar dano ou clicar de novo no assento levanta.
   • Vale para toda peça dos tipos abaixo, em qualquer mapa: as que já existem, as que o Dev puser depois e a cadeira das casas (nos 4 lados).
   • Os outros jogadores recebem só "está sentado" (st = 1 no sync): o lugar exato sai da posição dele e do assento que está ali.
   • O desenho das pernas dobradas fica em pixelhum.js (o.sit = 2) e a entrada dele em pixelhook.js (extra.seat).
   Para uma peça nova virar assento, acrescente o tipo dela em KINDS.
   API: is · click · go · cancel · on · pick · pose · sort · slots · door · stand · state
   ============================================================ */
(function (root) {
    'use strict';
    /* lugares de cada peça: x = meio do lugar (fração da largura), h = altura do assento (fração da altura, a partir do chão; de costas, um pouco mais, para a cabeça aparecer por cima do encosto), f = para onde olha: 0 frente, 1 direita, 2 costas, 3 esquerda */
    const KINDS = {
        bench: () => [{ x: 0.27, h: 0.44, f: 0 }, { x: 0.73, h: 0.44, f: 0 }],
        tavtable: () => [{ x: 0.14, h: 0.36, f: 1 }, { x: 0.86, h: 0.36, f: 3 }],
        royal_chair: (o) => [{ x: 0.5, h: o.v === 2 ? 0.58 : 0.32, f: o.v === 2 ? 2 : 0 }],
        royal_sofa: () => [{ x: 0.3, h: 0.3, f: 0 }, { x: 0.7, h: 0.3, f: 0 }],
        throne: () => [{ x: 0.5, h: 0.29, f: 0 }]
    };
    const FACE = [[0, 1], [1, 0], [0, -1], [-1, 0]], HIP = 16, FEET = 8, IN = 460, OUT = 220, REACH = 120;   // HIP: altura do quadril de quem está em pé
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now(), hyp = Math.hypot;
    const here = () => (typeof gameMaps !== 'undefined' && gameMaps[currentMap]) || null, inHouse = () => currentMap === 'casa';
    const isChair = (o) => o.type === 'furniture' && o.fk === 'chair';
    const taken = (o) => o.kind === 'throne' && ((here() || {}).entities || []).some((n) => n && n.type === 'npc' && n.sit && n.active !== false && n.x < o.x + o.w && n.x + (n.w || 30) > o.x && Math.abs(n.y + (n.h || 30) - o.y - o.h) < 60);   // o trono do Rei é do Rei
    const is = (o) => !!o && o.active !== false && (isChair(o) || (o.type === 'decor' && Object.prototype.hasOwnProperty.call(KINDS, o.kind) && !taken(o)));

    /* lugar pronto para usar: (x, y) = posição do jogador sentado; lift = quanto o corpo sobe (px de arte), up = quanto os pés saem do chão, sort = profundidade */
    function place(x, foot, tall, f, sort) { const lift = clamp(Math.round((tall - HIP) / 2), 0, 3); return { x, y: foot - FEET, f, lift, up: Math.max(0, tall - HIP - lift * 2), sort }; }
    function slots(o) {
        if (isChair(o)) {
            const q = HouseFurn.shape(o), z = 23 * (root.Tilt && Tilt.on() ? 1 : 0.8), base = q.y + q.d, cx = q.x + q.w / 2;   // 23 = altura da almofada (housefurn.js)
            if (q.r === 0) return [place(cx, base + 1, 20, 0, base + 0.5)];
            if (q.r === 2) return [place(cx, q.y + q.d * 0.45, z + 5, 2, base - 0.5)];
            return [place(cx + (q.r === 1 ? 1 : -1), q.y + q.d * 0.62, z, q.r, base + 0.5)];
        }
        const w = o.w || 30, h = o.h || 30, base = o.y + h; return KINDS[o.kind](o).map((s) => place(o.x + w * s.x, base + (s.f === 2 ? -2 : 0), h * s.h, s.f, base + (s.f === 2 ? -0.5 : 0.5)));
    }
    /* o lugar que está em (x, y), se houver */
    function at(x, y) {
        const m = here(); if (!m) return null; let best = null, bd = 7;
        for (const o of m.entities || []) { if (!o || (o.type !== 'decor' && o.type !== 'furniture') || Math.abs(o.x - x) > 260 || Math.abs(o.y - y) > 260 || !is(o)) continue; for (const s of slots(o)) { const d = hyp(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } } }
        return best;
    }
    const others = () => (typeof otherPlayers !== 'undefined' ? otherPlayers : {});
    const sitter = (s) => { const P = others(); return Object.keys(P).find((u) => P[u].st && hyp(P[u].x - s.x, P[u].y - s.y) < 10) || null; };

    /* ---------- o jogador ---------- */
    let me = null, want = null;   // me: sentado (ou sentando, ou levantando); want: a caminho de um lugar
    const say = (t, c) => { try { setActionText(t, c || '#e0b84a'); } catch (e) { } };
    const on = () => !!me && !me.out;
    const cancel = () => { want = null; };
    function stop() { player.isPerformingAction = false; player.pendingAutoAction = null; player.actionToolItem = null; rangedTarget = null; }
    /* de onde sentar: o chão mais perto do lugar entre os que o jogador alcança a pé, na mesma grade do caminho (pfFind), com preferência pela frente.
       Testar só se o chão está livre não basta: um banco pode ficar atrás de um canteiro, ou a cadeira entre a mesa e a parede */
    function door(o, s) {
        const m = here(), G = pfBlockedFn(m.entities, m.width || 800, m.height || 600), C = G.cols, R = G.rows, g = G.grid, Z = PF_CELL, cell = (v, n) => clamp(Math.floor(v / Z), 0, n - 1);
        const from = cell(player.y, R) * C + cell(player.x, C), seen = new Uint8Array(C * R), Q = [from], F = FACE[s.f], L = []; seen[from] = 1;
        for (let q = 0; q < Q.length; q++) {
            const i = Q[q], cx = i % C, cy = (i / C) | 0, x = cx * Z + Z / 2, y = cy * Z + Z / 2, d = hyp(x - s.x, y - s.y);
            if (d < REACH && !g[i] && !(root.Art && Art.isWater && Art.isWater(m, x, y)) && !(inHouse() && root.World2 && !World2.inRoom(x, y))) L.push({ x, y, v: d + hyp(x - player.x, y - player.y) * 0.06 - ((x - s.x) * F[0] + (y - s.y) * F[1] > d * 0.6 ? 16 : 0) });
            if (cx > 0 && !g[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; Q.push(i - 1); } if (cx < C - 1 && !g[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; Q.push(i + 1); }
            if (cy > 0 && !g[i - C] && !seen[i - C]) { seen[i - C] = 1; Q.push(i - C); } if (cy < R - 1 && !g[i + C] && !seen[i + C]) { seen[i + C] = 1; Q.push(i + C); }
        }
        L.sort((a, b) => a.v - b.v); for (const p of L.slice(0, 6)) if (cell(p.y, R) * C + cell(p.x, C) === from || pfFind(m.entities, m.width || 800, m.height || 600, player.x, player.y, p.x, p.y)) return p;   // o caminho de verdade também respeita as pontes
        return null;
    }
    function go(o, at) {   // at: ponto do clique, para escolher o lugar num banco comprido
        if (!is(o)) return false; const p = at || player, all = slots(o), open = all.filter((s) => !sitter(s)).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y)), s = open[0];
        want = null; stop(); player.destX = player.x; player.destY = player.y;
        if (!s) { say(all.length > 1 ? 'Os lugares já estão ocupados.' : 'Esse lugar já está ocupado.', '#e67e22'); return true; }
        if (me) { const same = hyp(me.s.x - s.x, me.s.y - s.y) < 4; if (!me.out) stand(); if (!same) me.next = o; return true; }
        const d = door(o, s); if (!d) { if (hyp(player.x - s.x, player.y - s.y) < 60) sit(s); else say('Não dá para chegar até esse lugar.', '#e67e22'); return true; }
        want = { s, map: currentMap, x: d.x, y: d.y, t: now() }; player.destX = d.x; player.destY = d.y; pfKey = ''; return true;
    }
    function click(o, pos) { want = null; return is(o) ? go(o, pos) : false; }
    function sit(s) {
        want = null; if (sitter(s)) { say('Esse lugar já está ocupado.', '#e67e22'); return; }
        try { if (root.Pets) { if (Pets.isMounted()) Pets.dismount(); if (Pets.isPetMounted && Pets.isPetMounted()) Pets.dismountPet(); } } catch (e) { }
        stop(); me = { s, map: currentMap, t: now(), back: { x: player.x, y: player.y }, hp: player.stats.hp, x: player.x, y: player.y, chk: now() }; player.destX = player.x; player.destY = player.y;
        player.facing.x = FACE[s.f][0]; player.facing.y = FACE[s.f][1]; say('Você sentou. Ande ou clique de novo para levantar.');
    }
    /* voltar sentado depois de uma atualização (resume.js) */
    const info = () => (on() && me.map === currentMap ? { sx: me.s.x, sy: me.s.y, bx: me.back.x, by: me.back.y } : null);
    function again(i) { const s = at(i.sx, i.sy); if (!s || sitter(s)) return false; if (Number.isFinite(i.bx) && Number.isFinite(i.by)) { player.x = i.bx; player.y = i.by; } sit(s); if (me) me.t -= IN; return !!me; }
    function stand() {   // guarda para onde o jogador ia: a ordem continua valendo depois de levantar
        if (!me || me.out) return; const moved = hyp(player.destX - me.x, player.destY - me.y) > 2;
        me.out = now(); me.from = { x: me.x, y: me.y }; me.dest = moved ? { x: player.destX, y: player.destY, a: player.pendingAutoAction } : null;
    }
    const riding = () => { try { return !!(root.Pets && (Pets.isMounted() || (Pets.isPetMounted && Pets.isPetMounted()))); } catch (e) { return false; } };
    const pushed = () => !!(keys.w || keys.a || keys.s || keys.d || keys.arrowup || keys.arrowdown || keys.arrowleft || keys.arrowright || (root.JOY && (JOY.x || JOY.y)));
    const put = (x, y) => { player.x = me.x = x; player.y = me.y = y; player.destX = x; player.destY = y; };
    const ease = (k) => k * k * (3 - 2 * k);
    function tick() {   // antes de cada passo do jogo
        const T = now();
        if (want) {
            const w = want, d = hyp(player.x - w.x, player.y - w.y), near = hyp(player.x - w.s.x, player.y - w.s.y);
            if (w.map !== currentMap || pushed() || rangedTarget || player.isPerformingAction || player.pendingAutoAction || T - w.t > 60000) want = null;
            else if (d < 6 || (near < 60 && hyp(player.destX - player.x, player.destY - player.y) < 2)) sit(w.s);   // chegou, ou parou encostado na peça
            else if (hyp(player.destX - w.x, player.destY - w.y) > 2) want = null;   // o caminho foi interrompido longe do assento
        }
        if (!me) return;
        if (me.map !== currentMap || hyp(player.x - me.x, player.y - me.y) > 40) { me = null; return; }   // teleporte, portal ou renascer: não puxa de volta
        if (!me.out) {
            if (pushed() || hyp(player.destX - me.x, player.destY - me.y) > 2 || rangedTarget || player.isPerformingAction || player.stats.hp < me.hp || riding()) stand();
            else {
                me.hp = player.stats.hp; const k = ease(clamp((T - me.t) / (IN * 0.7), 0, 1)); put(me.back.x + (me.s.x - me.back.x) * k, me.back.y + (me.s.y - me.back.y) * k); player.facing.x = FACE[me.s.f][0]; player.facing.y = FACE[me.s.f][1];
                if (T - me.t > IN && T - me.chk > 300) {   // a peça saiu do lugar, ou dois jogadores sentaram juntos (fica um só, o mesmo nas duas telas)
                    me.chk = T; const s = at(me.s.x, me.s.y), u = sitter(me.s); if (!s) stand(); else { me.s = Object.assign(s, { x: me.s.x, y: me.s.y }); if (u && u < String(currentUser)) { stand(); say('Esse lugar já está ocupado.', '#e67e22'); } }
                }
            }
        }
        if (me && me.out) {
            const k = clamp((T - me.out) / OUT, 0, 1), e = ease(k), b = me.back; put(me.from.x + (b.x - me.from.x) * e, me.from.y + (b.y - me.from.y) * e);
            if (k >= 1) { const m = me; me = null; try { ensurePlayerFree(); } catch (e) { } if (m.next) go(m.next); else if (m.dest) { player.destX = m.dest.x; player.destY = m.dest.y; player.pendingAutoAction = m.dest.a; pfKey = ''; } }
        }
    }

    /* ---------- desenho (o próprio jogador e os outros) ---------- */
    /* lugar e fase de quem está sentado: { s, k } com k = 0 em pé, 1 sentado; null = de pé */
    function state(item) {
        const T = now(); if (item.isMain) { if (!me || me.map !== currentMap) return null; return { s: me.s, k: me.out ? 1 - clamp((T - me.out) / OUT, 0, 1) : clamp((T - me.t) / IN, 0, 1), out: !!me.out }; }
        const p = item.op; let c = p._seat;
        if (p.st) {
            if (!c || c.out || c.map !== currentMap || hyp(c.s.x - p.x, c.s.y - p.y) > 10) { const s = at(p.x, p.y); if (!s) return null; c = p._seat = { s, t: p._seen ? T : T - IN, chk: T, map: currentMap }; } else if (T - c.chk > 1000) { c.chk = T; const s = at(p.x, p.y); if (!s) { p._seat = null; return null; } c.s = s; }
            return { s: c.s, k: clamp((T - c.t) / IN, 0, 1) };
        }
        p._seen = 1;   // já foi visto de pé: a próxima vez que sentar é animada
        if (!c) return null; if (!c.out) c.out = T; const k = 1 - (T - c.out) / OUT; if (k <= 0 || c.map !== currentMap) { p._seat = null; return null; } return { s: c.s, k, out: true };
    }
    /* passos: vira para o lado certo, dobra os joelhos, senta e assenta o corpo */
    function phase(q) { const k = q.k; return k < 0.3 ? { sit: 0, sink: 0 } : k < 0.62 ? { sit: 0, sink: k < 0.46 ? 1 : 2 } : k < 0.86 && !q.out ? { sit: 1, sink: 1 } : { sit: 1, sink: 0 }; }
    function pose(item) {
        const q = state(item); if (!q) return null; const s = q.s, a = phase(q), f = FACE[s.f], eq = item.op.equipment || {};
        const seat = { view: s.f === 2 ? 'back' : s.f ? 'side' : 'front', face: s.f === 3 ? -1 : 1, sit: a.sit, sink: a.sink, lift: a.sit ? s.lift : 0, up: (a.sit ? s.up : s.up * clamp(q.k / 0.62, 0, 1)) + (item.isMain && me ? Math.sin(Math.PI * clamp(q.k / 0.7, 0, 1)) * clamp((hyp(me.back.x - s.x, me.back.y - s.y) - 24) * 0.3, 0, 14) : 0) };   // assento atrás de mesa ou canteiro: chega nele com um pulinho
        const extra = { title: item.op.title || '', emote: item.op._em || null, look: item.op.look || null, seat }, equip = { weapon: null, shield: null, body: eq.body || null, head: eq.head || null };   // sentado, guarda a arma e o escudo
        return { skip: true, draw: (c, x, y, T, name) => { if (root.PX && PX.on && PX.on()) Art.drawPlayer(c, x, y, { x: f[0], y: f[1] }, 0, equip, name, item.isMain, extra); else plain(c, x, y, f, equip, name, item, extra); } };
    }
    /* sem a arte em pixel: o corpo do desenho antigo, da cintura para cima, e as pernas dobradas por cima */
    function plain(c, x, y, f, equip, name, item, extra) {
        const s = extra.seat; y -= s.up; if (!s.sit) { Art.drawPlayer(c, x, y + s.sink, { x: f[0], y: f[1] }, 0, equip, name, item.isMain, extra); return; }
        const up = s.lift * 2 - s.sink * 2, hip = y + FEET - HIP - up, L = extra.look || {}, pants = L.pants || '#4a3a2a', box = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(a, b, w, h); };
        c.save(); c.beginPath(); c.rect(x - 90, y - 180, 180, hip + 2 - y + 180); c.clip(); try { Art.drawPlayer(c, x, y - up, { x: f[0], y: f[1] }, 0, equip, name, item.isMain, extra); } finally { c.restore(); }
        if (s.view === 'back') return; const foot = y + FEET;
        if (s.view === 'side') { const d = s.face; box(Math.min(x - 4 * d, x + 9 * d), hip, 13, 6, pants); box(d > 0 ? x + 4 : x - 9, hip + 5, 5, foot - hip - 8, pants); box(d > 0 ? x + 4 : x - 12, foot - 4, 8, 4, '#4a2d15'); return; }
        [-8, 2].forEach((a) => { box(x + a, hip, 6, 7, pants); box(x + a + 1, hip + 6, 5, foot - hip - 9, pants); box(x + a, foot - 4, 7, 4, '#4a2d15'); });
    }
    /* na fila de desenho: na frente do assento, ou atrás do encosto quando a cadeira está de costas para a câmera */
    function sort(queue) { for (const i of queue) if (i.type === 'player') { const q = state(i); if (q && (q.k > 0.3 || q.s.f === 2)) i.sortY = q.s.sort; } }

    /* câmera inclinada: a peça fica em pé, então vale o que aparece debaixo do dedo, e não o chão atrás dela */
    function pick(sx, sy) {
        const m = here(); if (!m || !root.Tilt || !Tilt.on()) return null; let best = null, bf = -1e9;
        for (const o of m.entities || []) { if (!o || o.type !== 'decor' || !KINDS[o.kind]) continue; const f = o.y + (o.h || 30); if (f <= bf) continue; const p = Tilt.proj(o.x + (o.w || 30) / 2, f), w = (o.w || 30) * p.f / 2; if (Math.abs(sx - p.x) <= w && sy <= p.y + 2 && sy >= p.y - (o.h || 30) * p.f && is(o)) { bf = f; best = o; } }
        return best;
    }

    root.addEventListener('load', () => {
        const ou = root.update; root.update = function () { try { tick(); } catch (e) { if (!tick._e) { tick._e = 1; console.error('[assento]', e); } me = null; want = null; } return ou.apply(this, arguments); };
        const oi = root.tryInteract; root.tryInteract = function (t) { if (is(t)) { go(t); return; } if (on() && t && t.type === 'enemy') stand(); return oi.apply(this, arguments); };   // Espaço ou botão Ação perto do assento
    });
    root.Seat = { info, again, is, click, go, cancel, on, pick, pose, sort, slots, door, stand, state: () => (me ? (me.out ? 'out' : 'on') : want ? 'go' : '') };
})(window);
