/* ============================================================
   MiniScape 2D - MENU DE MISSÕES (a caixa do alto da tela)
   Fechado: um botão com quantas missões a pessoa aceitou e uma linha da principal. Aberto: a lista de todas, cada uma com o progresso e o botão Guiar / Parar.
   • Junta as missões de NPC (quests.js) e as da guilda, que o servidor manda no sync só quando mudam (guildbase.js, active). Os primeiros passos (ui.js) ficam no fim da lista.
   • target(m): o que procurar no mundo por aquela missão. Derrotar: a criatura. Pronta: quem recebe (na guilda, a porta da base e, lá dentro, a recepcionista; sem base, o Mestre, na Casa dos Aventureiros).
     Entregar item: de onde ele vem, um passo de cada vez, pelas mesmas tabelas do jogo (lenha: árvore; barra: rocha, depois fornalha; peixe assado: pesca, depois fogueira).
   • O caminho é de questnav.js (qual mapa) e de guia.js (as setas). Aqui só se escolhe a missão.
   API: list() · target(m) · route(id) (para guia.js) · focus() (para questnav.js) · onSync/sig (sync) · stopped() · draw()
   ============================================================ */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const touch = () => !!(window.Mobile && Mobile.on()), mob = (k, d) => (typeof npcDB !== 'undefined' && npcDB[k] && npcDB[k].name) || d || k, item = (n) => (window.itemLabel ? itemLabel(n) : n);

    /* ============================ A LISTA ============================ */
    let G = { s: '', k: '', h: 0, l: [] };   // h: guilda sem base, entrega ao Mestre · missões da guilda aceitas hoje e não entregues, como o servidor as conta
    const guild = () => G.l.map((q) => {
        const nm = q.boss ? '' : mob(q.sp, q.nm), ready = q.p >= q.need;
        return { id: 'g:' + q.id, g: q, title: q.boss ? 'Caçada ao chefe' : 'Contrato: ' + nm, tag: 'Guilda, posto ' + q.rank + ' · até meia-noite', text: ready ? G.h ? 'Pronta! Entregue ao Mestre, na Casa dos Aventureiros.' : 'Pronta! Entregue à recepcionista, na base da guilda.' : 'Derrote ' + q.need + (q.boss ? ' chefes de qualquer lugar' : '× ' + nm), cur: Math.min(q.p, q.need), need: q.need, ready };
    });
    const npc = () => (window.Quests ? Quests.summary() : []).map((s) => {
        const q = Quests.byId(s.id) || {}, talk = !!q.obj && q.obj.type === 'talk'; return { id: s.id, q, title: s.title, tag: s.giverName, text: s.ready ? 'Pronta! Volte a ' + s.giverName + ' para entregar.' : s.text, cur: s.cur, need: talk ? 0 : s.need, ready: s.ready };
    });
    const list = () => { const L = (window.Rei ? Rei.quest() : []).concat(guild(), npc(), window.MV ? MV.list() : []); return L.filter((m) => m.ready).concat(L.filter((m) => !m.ready)); };   // as prontas primeiro
    const find = (id) => list().find((m) => m.id === id) || null;

    /* ============================ O QUE PROCURAR ============================ */
    const T = (sig, hit, what, door) => ({ sig, hit, what: what || '', door: !!door }), key = (ks, what) => T('k:' + ks.join(), (o) => ks.includes(o.dbKey), what), type = (t, what) => T('t:' + t, (o) => o.type === t, what);
    const ROCK = { rock_copper: 'a rocha de cobre', rock_tin: 'a rocha de estanho', rock_iron: 'a rocha de ferro', rock_coal: 'o veio de carvão', rock_mithril: 'o veio de mithril' };
    let idx = null, idxK = '';
    function index() {   // item -> quem deixa cair, de qual cru ele vem, quem vende. Refeito só se os catálogos mudarem
        const k = Object.keys(itemDB).length + '|' + Object.keys(npcDB).length; if (idx && idxK === k) return idx; idxK = k; idx = { loot: {}, raw: {}, shop: {} };
        Object.keys(npcDB).forEach((m) => {
            const d = npcDB[m] || {}, lv = window.Balance && Balance.mobLevelOf ? Balance.mobLevelOf(d) : d.level || 1;
            String(d.lootStr || '').split('|').forEach((p) => { const a = p.split(','), n = (a[0] || '').trim(); if (n && +a[1] >= 0.15) (idx.loot[n] = idx.loot[n] || []).push([m, lv]); });
            String(d.shopStr || '').split('|').forEach((p) => { const n = p.split(',')[0].trim(); if (n) (idx.shop[n] = idx.shop[n] || []).push(m); });
        });
        Object.keys(itemDB).forEach((n) => { const c = itemDB[n] && itemDB[n].cooksInto; if (c && !idx.raw[c]) idx.raw[c] = n; }); return idx;
    }
    function parts(L, miss, end, deep) { for (const p of L) if (getInvCount(p[0]) < p[1] * miss) return source(p[0], p[1] * miss, deep + 1); return end; }   // o primeiro ingrediente que falta; com todos na mochila, a estação
    function source(n, want, deep) {
        const miss = want - getInvCount(n); if (miss <= 0 || (deep = deep || 0) > 5) return null; const I = index(), E = window.Econ, C = window.Content, F = window.Fishing, d = itemDB[n] || {};
        if (E && Object.keys(E.TREES).some((k) => E.TREES[k].log === n)) return T('a:' + n, (o, map) => o.type === 'tree' && (E.TREES[E.treeKind(o, map)] || E.TREES.normal).log === n, 'uma árvore');
        const rk = C && Object.keys(C.ROCKS).find((k) => C.ROCKS[k].ore === n); if (rk) return type(rk, ROCK[rk] || 'a rocha');
        const fish = F && F.SPECIES.find((s) => s.raw === n); if (fish || n === 'Raw Fish') return T('f:' + n, (o, map) => o.type === 'fishing_spot' && (!fish || !!fish.z[F.zoneOf(map)]), 'o ponto de pesca');
        if (I.raw[n]) return parts([[I.raw[n], 1]], miss, T('fire', (o) => o.type === 'fire' && !(o.life < 1e5), 'a fogueira'), deep);
        if (E && E.SMELT_IN[n]) return parts(E.SMELT_IN[n], miss, type('furnace', 'a fornalha'), deep); if (E && E.BREW_IN[n]) return parts(E.BREW_IN[n], miss, type('cauldron', 'o caldeirão'), deep);
        const cr = C && Object.keys(C.CROPS).find((k) => C.CROPS[k].out === n); if (cr) { const c = C.CROPS[cr], sown = Object.values(player.farm || {}).some((p) => p && p.crop === cr); return sown || getInvCount(c.seed) > 0 || !I.shop[c.seed] ? type('farm_plot', 'o canteiro') : key(I.shop[c.seed]); }   // sem semente: quem vende
        if (d.recipe) return parts(String(d.recipe).split('|').map((p) => p.split(',')).map((p) => [p[0].trim(), +p[1] || 1]), Math.ceil(miss / (d.craftQty || 1)), { craft: 1 }, deep);
        if (I.loot[n]) { const L = I.loot[n], lo = Math.min.apply(null, L.map((q) => q[1])); return key(L.filter((q) => q[1] <= lo + 6).map((q) => q[0])); }   // as criaturas mais fracas que deixam cair
        return I.shop[n] ? key(I.shop[n]) : null;
    }
    const bosses = () => Object.keys(npcDB).filter((k) => npcDB[k] && (npcDB[k].group === 'chefe' || (window.Balance && Balance.MOBS[k] && ['boss', 'raid'].includes(Balance.MOBS[k][1]))));   // igual a isBoss do servidor (engagesrv.js), menos o Colosso, que só aparece no evento
    function target(m) {
        if (!m) return null; if (m.rk) return Rei.target();   // missão do Rei (rei.js)
        if (m.mv) return MV.target(m, { T, key, source });   // missões vivas (mv.js)
        if (m.g) {
            if (!m.ready) return m.g.boss ? key(bosses()) : key([m.g.sp]); if (G.h) return currentMap === 'aventureiros' ? T('h:m', (o) => o.type === 'npc' && o.gfn === 'adv') : T('h:p', (o) => o.type === 'house_door' && !!o.adv, '', true); const r = window.GuildBase && GuildBase.room(), k = G.k;
            return r && r.k === k ? T('r:' + k, (o) => !!o.rec) : T('b:' + k, (o) => o.type === 'house_door' && o.gk === k, '', true);
        }
        const o = m.q && m.q.obj; if (!o) return null; if (o.type === 'talk') return key([o.npc]); if (m.ready) return key([m.q.giver]); return o.type === 'kill' ? key([o.mob]) : source(o.item, o.qty);
    }

    /* ============================ QUAL ESTÁ SENDO GUIADA ============================ */
    let pick = null, quiet = false, had = null;   // pick: a última escolhida; quiet: a pessoa parou o guia, então nem a seta do minimapa aponta, até escolher outra ou aceitar uma nova
    const guided = () => (window.Guia && Guia.kind() === 'missao' ? Guia.id() : null);
    const main = (L) => { const id = guided() || pick; return L.find((m) => m.id === id) || L.find((m) => { const t = target(m); return t && t.hit; }) || L[0] || null; };
    function focus() { return quiet && !guided() ? null : main(list()); }
    function route(id) {   // para guia.js: onde está o alvo daquela missão agora (null: a missão acabou ou não tem lugar)
        const m = id ? find(id) : main(list()), t = target(m); if (!t || !t.hit) return null; const r = QuestNav.info(m, t); return r ? { id: m.id, title: m.title, to: r.here ? currentMap : r.goal, hit: t.hit, what: t.what, door: t.door, sig: m.id + t.sig } : null;
    }
    function stopped() { quiet = true; }
    function watch(L) { const ids = L.map((m) => m.id); if (had && ids.some((i) => !had.includes(i))) quiet = false; had = ids; if (pick && !ids.includes(pick)) pick = null; }

    /* ============================ SYNC ============================ */
    const sig = () => G.s;
    function onSync(d) { if (d.gm) { G = { s: String(d.gm.s || ''), k: String(d.gm.k || ''), h: d.gm.h ? 1 : 0, l: Array.isArray(d.gm.l) ? d.gm.l : [] }; draw(); } if (!synced) { synced = true; if (open === null) open = byDefault(list()); } }

    /* ============================ DESENHO ============================ */
    const KEY = 'ms_missoes'; let open = null, synced = false, who = ''; try { const v = localStorage.getItem(KEY); if (v) open = v === '1'; } catch (e) { }
    const byDefault = (L) => !touch() && !L.length && !!Tutorial.now();   // quem está começando vê os primeiros passos abertos, como sempre
    const isOpen = (L) => (open === null ? byDefault(L) : open), set = (v) => { open = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } draw(); };
    const IC = (n) => '<svg class="ic"><use href="#i-' + n + '"/></svg>', bar = (a, b) => '<div class="q-bar"><i style="width:' + Math.round(a / b * 100) + '%"></i></div>';
    function place(m, t) {   // onde é, e o botão
        if (!t) return ''; if (t.craft) return '<div class="q-foot"><span>Você já tem tudo: crie na aba Ofícios</span></div>';
        const on = guided() === m.id, r = QuestNav.info(m, t), nm = r && !r.here && gameMaps[r.goal] ? gameMaps[r.goal].name : '';
        return '<div class="q-foot"><span>' + (r ? (r.here ? 'Neste mapa' : esc(nm)) : 'Sem caminho daqui') + '</span>' + (r || on ? '<button type="button" class="q-go' + (on ? ' on' : '') + '" data-q="' + esc(m.id) + '">' + (on ? 'Parar' : 'Guiar') + '</button>' : '') + '</div>';
    }
    const card = (m) => '<div class="q-m' + (guided() === m.id ? ' on' : '') + (m.ready ? ' ok' : '') + '"><div class="q-title">' + esc(m.title) + '</div><small>' + esc(m.tag) + '</small><div class="q-hint">' + esc(m.text) + (m.need && !m.ready ? ' <b>(' + m.cur + '/' + m.need + ')</b>' : '') + '</div>' + (m.need ? bar(m.cur, m.need) : '') + place(m, target(m)) + '</div>';
    function draw() {
        const el = $('quest-tracker'); if (!el || typeof player === 'undefined' || !player || !window.Tutorial) return; if (who !== currentUser) { who = currentUser; pick = had = null; quiet = false; G = { s: '', k: '', h: 0, l: [] }; }
        const L = list(), t = Tutorial.now(), op = isOpen(L); watch(L); el.classList.toggle('min', !op); let h = '<button type="button" class="q-top" aria-expanded="' + op + '">' + IC('flag') + 'Missões' + (L.length ? ' <i class="q-n">' + L.length + '</i>' : '') + '<span class="q-x">' + (op ? 'fechar' : 'abrir') + '</span></button>';
        if (!op) { const m = L.length ? main(L) : null; h += m ? '<div class="q-line' + (guided() === m.id ? ' on' : '') + '"><span>' + esc(m.title) + '</span><b>' + (m.ready ? 'Pronta!' : m.need ? m.cur + '/' + m.need : '') + '</b></div>' : t ? '<div class="q-line"><span>' + esc(t.title) + '</span><b>' + t.n + '/' + t.of + '</b></div>' : ''; }
        else h += '<div class="q-list">' + (L.map(card).join('') || (t ? '' : '<div class="q-none">Você ainda não aceitou nenhuma missão. Fale com quem tem um <b>!</b> sobre a cabeça, ou com a recepcionista da sua guilda. Guilda sem base: fale com o Mestre, na Casa dos Aventureiros.</div>')) +
            (t ? '<div class="q-m tut"><div class="q-title">Primeiros passos ' + t.n + '/' + t.of + ': ' + esc(t.title) + '</div><div class="q-hint">' + t.hint + '</div>' + bar(t.n - 1, t.of) + '</div>' : '') + '</div>';
        if (el._h === h) return; const o = el.querySelector('.q-list'), sc = o ? o.scrollTop : 0; el._h = h; el.innerHTML = h; const n = el.querySelector('.q-list'); if (n) n.scrollTop = sc;   // só refaz se mudou: senão o botão some debaixo do clique
    }
    function click(e) {
        const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.classList.contains('q-top')) return set(!isOpen(list())); if (!b.dataset.q) return;
        const id = b.dataset.q; if (guided() !== id) { pick = id; quiet = false; } Guia.mission(id); if (touch() && guided()) set(false); else draw();   // no celular o menu sai da frente das setas
    }
    document.addEventListener('DOMContentLoaded', () => { const el = $('quest-tracker'); if (el) el.addEventListener('click', click); });
    window.refreshQuestTracker = draw; window.Missoes = { list, target, source, route, focus, onSync, sig, stopped, draw, open: () => set(true), escolhe: (id) => { pick = id; quiet = false; draw(); } };
})();
