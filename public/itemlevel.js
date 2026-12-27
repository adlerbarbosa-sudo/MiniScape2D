/* Dragonmoor — NÍVEL E RARIDADE DO ITEM (teste: só espadas).
   Nível do item é outra coisa que o nível para equipar: a Espada de Ferro pede Combate 10 a vida toda, mas a peça vai do nível 10 ao 25, e o dano acompanha.
   Raridade: a mesma espada pode ser Comum, Rara, Épica ou Lendária, e cada uma soma uma porcentagem ao poder da peça.
   Fonte única: navegador (window.ItemLv) e servidor (require('./public/itemlevel.js')). A primeira parte são só contas; a segunda, no fim, é a janela e o jogo.

   Na peça da mochila:  il = nível (só existe quando passou do inicial) · rd = raridade 1 a 3 (sem rd = Comum) · iid = marca dada pelo servidor.
   Peça sem marca é Comum, no nível inicial, e igual às de sempre. Quem manda é o servidor (itemlevelsrv.js): `il` e `rd` sem a marca não valem nada.
   Para um item novo entrar no sistema basta uma linha em T. */
(function (root, factory) {
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m; else { root.ItemLv = m; m._client(root); }
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';
    /* a = nível inicial (o mesmo que o jogo pede para equipar) · b = teto · g = poder que ganha do inicial ao teto · mat = material por nível (dobra na segunda metade do caminho)
       O teto passa um pouco do começo da espada seguinte, mas o poder nunca alcança o dela. pool = pode cair de qualquer monstro do nível (as outras continuam só onde já caíam) */
    const T = {
        'Bronze Sword': { a: 1, b: 15, g: 2.5, mat: [['Bronze Bar', 1]], pool: 1 },
        'Iron Sword': { a: 10, b: 25, g: 2.5, mat: [['Iron Bar', 1]], pool: 1 },
        'Steel Sword': { a: 20, b: 40, g: 3.5, mat: [['Steel Bar', 1]], pool: 1 },
        'Gold Sword': { a: 25, b: 40, g: 3, mat: [['Gold Bar', 1]], pool: 0.35 },
        'Mithril Sword': { a: 40, b: 60, g: 2.5, mat: [['Mithril Bar', 1]], pool: 1 },
        'Bone Blade': { a: 60, b: 75, g: 1.5, mat: [['Bones', 8], ['Ectoplasm', 1]] },
        'Dragonscale Sword': { a: 75, b: 99, g: 3, mat: [['Dragon Scale', 1]] }
    };
    const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), r2 = (v) => Math.round(v * 100) / 100;
    const row = (it) => { const n = typeof it === 'string' ? it : it && it.name; return typeof n === 'string' && own(T, n) ? T[n] : null; };
    const has = (it) => !!row(it);
    const clampLv = (name, l) => { const t = row(name); l = Math.floor(Number(l)); return !t ? 0 : Number.isFinite(l) ? Math.max(t.a, Math.min(t.b, l)) : t.a; };
    const levelOf = (it) => (has(it) ? clampLv(it.name, it.il) : 0);
    const raised = (it) => { const t = row(it); return !!t && levelOf(it) > t.a; };
    /* poder a mais (bonusDmg) que o nível dá, sobre o da peça no nível inicial */
    const gain = (name, l) => { const t = row(name); return t ? r2(t.g * (clampLv(name, l) - t.a) / (t.b - t.a)) : 0; };
    const stepMul = (t, l) => (l - t.a < (t.b - t.a) / 2 ? 1 : 2);
    const stepCoins = (l) => Math.max(5, Math.round(1.6 * Math.pow(l, 1.6) / 5) * 5);
    /* custo para levar a peça do nível `from` ao `to`: { coins, mats: [[nome, qtd]] } */
    function cost(name, from, to) {
        const t = row(name), acc = {}; let coins = 0; if (!t) return null; from = clampLv(name, from); to = clampLv(name, to);
        for (let l = from; l < to; l++) { coins += stepCoins(l); t.mat.forEach((m) => { acc[m[0]] = (acc[m[0]] || 0) + m[1] * stepMul(t, l); }); }
        return { coins, mats: Object.keys(acc).map((k) => [k, acc[k]]) };
    }
    /* ---------- raridade ---------- */
    /* p = quanto a mais a espada bate, em % do dano dela (base + nível, antes do encantamento e da reforja). c = cor no jogo · t = cor sobre o pergaminho das dicas · g = brilho no chão (Rarity.COLORS) */
    const RAR = [{ n: 'Comum', p: 0, c: '#e8e4d8', t: '#6b4210', g: 0 }, { n: 'Raro', p: 4, c: '#5aaeff', t: '#1c5fa8', g: 2 }, { n: 'Épico', p: 7, c: '#c07aff', t: '#7a2fc0', g: 3 }, { n: 'Lendário', p: 10, c: '#ffb02e', t: '#a85a00', g: 4 }];
    const ROLL = [60, 20, 15, 5];        // roleta do Ferreiro, em %: vale o que sair, para cima ou para baixo
    const DROP = [72, 20, 7, 1];         // espada que cai de monstro, em %
    const GEM = 'Gema de Raridade', GEM_PRICE = 10000, GEM_MAX = 999, GEM_DROP = { chefe: 1 / 150, elite: 1 / 2000, common: 1 / 5000 };
    const rdOf = (it) => (has(it) && it.rd > 0 ? Math.min(3, Math.floor(it.rd)) : 0), mul = (rd) => 1 + RAR[rd].p / 100, W = 20;   // W = 1 / Balance.RATING_W: o golpe é 1 + poder/20, então p% de dano são p% de (20 + poder)
    const spin = (tab, rnd) => { let w = (rnd || Math.random)() * tab.reduce((a, b) => a + b, 0); for (let i = 0; i < tab.length; i++) if ((w -= tab[i]) < 0) return i; return 0; };

    /* o que não vem do nível nem da raridade: encantamento (+2 por nível) e atributo de dano da reforja */
    const extra = (it) => 2 * Math.max(0, it.ench | 0) + (Array.isArray(it.aff) ? it.aff : []).reduce((a, x) => (Array.isArray(x) && x[0] === 'bonusDmg' && Number.isFinite(x[1]) ? a + x[1] : a), 0);
    const baseOf = (it) => Math.round((((Number(it.bonusDmg) || 0) - extra(it) + W) / mul(rdOf(it)) - W - gain(it.name, levelOf(it))) * 10) / 10;
    const power = (base, name, l, rd) => r2((W + base + gain(name, l)) * mul(rd) - W);
    /* muda nível e raridade da peça refazendo só a parte do dano que vem deles (encantamento e reforja ficam como estão) */
    function setPiece(it, l, rd, iid) {
        const t = row(it); if (!t) return it; const base = baseOf(it), x = extra(it); l = clampLv(it.name, l); rd = Math.max(0, Math.min(3, rd | 0));
        it.bonusDmg = r2(power(base, it.name, l, rd) + x);
        if (l > t.a) it.il = l; else delete it.il; if (rd) it.rd = rd; else delete it.rd; if (iid && (it.il || it.rd)) it.iid = iid; else delete it.iid; return it;
    }
    const setLevel = (it, l, iid) => setPiece(it, l, rdOf(it), iid || it.iid);

    /* ---------- queda ---------- */
    /* nível da peça que cai de um monstro de nível L: o dele ou até 5 abaixo, dentro da faixa da peça */
    function dropLevel(name, L, rnd) { const t = row(name); if (!t) return 0; const hi = Math.max(t.a, Math.min(t.b, Math.floor(L) || 1)), lo = Math.max(t.a, hi - 5); return lo + Math.floor((rnd || Math.random)() * (hi - lo + 1)); }
    const CHANCE = { chefe: 1 / 25, elite: 1 / 200, common: 1 / 600, light: 1 / 1200, trash: 1 / 1200 };
    /* chance de um monstro qualquer soltar uma espada do nível dele. Bicho de recurso não solta; quem já tinha espada na lista de queda fica com a chance que tinha */
    const dropsAny = (def) => !!def && def.hp > 0 && def.group !== 'recurso' && def.group !== 'npc' && !!def.lootStr;
    function dropChance(def) {
        if (!dropsAny(def)) return 0;
        if (String(def.lootStr).split('|').some((p) => has(p.split(',')[0].trim()))) return 0;
        if (def.group === 'chefe') return CHANCE.chefe; return def.tier === 'critter' ? 0 : CHANCE[def.tier] || CHANCE.common;
    }
    function dropPick(L, rnd) {   // qual espada: das que servem para o nível L; acima de todas, a mais alta
        rnd = rnd || Math.random; const P = Object.keys(T).filter((n) => T[n].pool && T[n].a <= L); if (!P.length) return null;
        let fit = P.filter((n) => T[n].b >= L); if (!fit.length) { const top = Math.max(...P.map((n) => T[n].b)); fit = P.filter((n) => T[n].b === top); }
        let w = rnd() * fit.reduce((a, n) => a + T[n].pool, 0); for (const n of fit) if ((w -= T[n].pool) < 0) return n; return fit[fit.length - 1];
    }

    const gemChance = (def) => (!dropsAny(def) ? 0 : def.group === 'chefe' ? GEM_DROP.chefe : def.tier === 'critter' || def.tier === 'light' || def.tier === 'trash' ? 0 : GEM_DROP[def.tier] || GEM_DROP.common);
    /* todas as espadas que um monstro solta nesta morte: [{ item, il, rd }]. luck = multiplicador de sorte de quem matou */
    function loot(def, L, luck, rnd) {
        rnd = rnd || Math.random; luck = luck > 0 ? luck : 1; const out = [], add = (n) => { const il = dropLevel(n, L, rnd), rd = spin(DROP, rnd); out.push({ item: n, il: il > T[n].a ? il : undefined, rd: rd || undefined }); }; if (!def || !def.lootStr) return out;
        String(def.lootStr).split('|').forEach((p) => { const q = p.split(','), n = q[0].trim(); if (q.length >= 3 && has(n) && rnd() <= parseFloat(q[1]) * luck) add(n); });
        if (rnd() < dropChance(def) * luck) { const n = dropPick(L, rnd); if (n) add(n); } return out;
    }

    const API = { T, has, row, levelOf, raised, gain, cost, setLevel, setPiece, rdOf, extra, baseOf, power, RAR, ROLL, DROP, GEM, GEM_PRICE, GEM_MAX, GEM_DROP, spin, clampLv, dropLevel, dropChance, dropPick, CHANCE, gemChance, loot, r2 };

    /* ======================================================================== JOGO (só no navegador) ======================================================================== */
    API._client = function (window) {
        const $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const say = (t, c) => { try { setActionText(t, c || '#e74c3c'); } catch (e) { } }, nm = (n) => (window.itemLabel ? itemLabel(n) : n), fn = (n) => (window.fmtNum ? fmtNum(n) : String(n)), later = (ms) => new Promise((ok) => setTimeout(ok, ms));
        const offline = () => (typeof isOfflineMode !== 'undefined' && isOfflineMode) || location.protocol === 'file:';
        const isSmith = (d) => !!d && (d.species === 'smith' || d.name === 'Ferreiro');
        const S = { el: null, item: null, to: 0, busy: false, msg: '', good: false, tab: 'nv', gems: 0, sure: false, spin: false };
        const plur = (n, a, b) => fn(n) + ' ' + (n === 1 ? a : b);

        /* ---------- queda e peça ---------- */
        API.offline = offline;
        API.lootOffline = (def, luck) => (offline() ? loot(def, Balance.mobLevelOf(def), luck) : []);   // jogando com o servidor quem sorteia é ele (itemlevelsrv.js)
        API.stamp = (it, o) => { if (has(it) && (o.il || o.rd) && (o.iid || offline())) { setPiece(it, o.il || 0, o.rd || 0, o.iid || 'offline0'); if (!o.iid) delete it.iid; updateUI(); } };
        API.toBank = (o) => { if (!has(o.item) || !(o.il || o.rd) || !o.iid || !player.bank || player.bank.length >= Bank.cap()) return false; const it = Object.assign({}, itemDB[o.item], { qty: 1 }); setPiece(it, o.il || 0, o.rd || 0, o.iid); player.bank.push(it); say('Mochila cheia: a espada foi para o banco.', '#ffd27a'); updateUI(); saveDataLogic(); return true; };
        /* o item do chão do jeito que Rarity entende: com a raridade dele, quando tem */
        API.face = (o) => (o && has(o.item) ? { name: o.item, rd: o.rd } : o && o.item);
        API.label = (o) => nm(o.item) + (has(o.item) ? ' · ' + RAR[rdOf({ name: o.item, rd: o.rd })].n + (o.il ? ', nível ' + o.il : '') : '');
        API.ring = (it) => (has(it) ? '' : it && it.rar && window.Reforja && Reforja.RAR[it.rar] ? Reforja.RAR[it.rar].c : '');
        /* número do nível e moldura da raridade em cima do ícone (mochila, equipamento, banco) */
        API.tag = (it) => (has(it) ? (rdOf(it) ? '<i class="il-rg" style="--c:' + RAR[rdOf(it)].c + '"></i>' : '') + '<span class="il-lv">' + levelOf(it) + '</span>' : '');
        API.onSync = (d) => { const n = d.ilg | 0; if (n > S.gems && API._in && !S.busy) { const g = n - S.gems; try { addFloatingText(player.x, player.y - 34, '+' + g + ' Gema de Raridade', '#ffb02e'); } catch (e) { } say('Você ganhou ' + (g === 1 ? 'uma Gema de Raridade!' : g + ' Gemas de Raridade!') + ' O Ferreiro guarda para você.', '#ffb02e'); } if (!S.busy) { const ch = n !== S.gems; S.gems = n; if (ch && isOpen() && S.tab === 'rar') draw(); } API._in = 1; };

        /* a gema: um diamante de 16 x 16, com uma cor de raridade em cada face */
        let gemUrl = ''; function gemImg(px) {
            if (!gemUrl) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), P = ['................', '................', '...oooooooooo...', '..owwaaaabbbbo..', '.owwaaaaabbbbbo.', 'owwaaaaaabbbbbbo', 'ooooooooooooooooo', '.oaaaaccccddddo.', '..oaaaccccdddo..', '...oaaccccddo...', '....oaaccddo....', '.....oaccdo.....', '......occo......', '.......oo.......', '................', '................'], K = { o: '#2a1408', w: '#ffffff', a: '#5aaeff', b: '#c07aff', c: '#ffb02e', d: '#ff7a5a' }; P.forEach((r, y) => [...r].slice(0, 16).forEach((k, x) => { if (K[k]) { g.fillStyle = K[k]; g.fillRect(x * 8, y * 8, 8, 8); } })); gemUrl = c.toDataURL(); }
            return '<img alt="" draggable="false" src="' + gemUrl + '" style="width:' + px + 'px;height:' + px + 'px;image-rendering:pixelated;vertical-align:middle">';
        }

        /* ---------- pedidos ao Ferreiro ---------- */
        const pieces = () => { const out = [], add = (it, where, i) => { if (has(it)) out.push({ it, where, i }); }; if (typeof player === 'undefined' || !player) return out; add(player.equipment && player.equipment.weapon, 'eq', 'weapon'); (player.inventory || []).forEach((it, i) => add(it, 'inv', i)); return out; };
        const spotOf = (it) => pieces().find((p) => p.it === it) || null;
        const afford = (c) => getInvCount('Coins') >= c.coins && c.mats.every((m) => getInvCount(m[0]) >= m[1]);
        function reach(it) { const l = levelOf(it), t = row(it); let to = l; while (to < t.b && afford(cost(it.name, l, to + 1))) to++; return to; }
        API.busy = () => S.busy;
        const no = (m) => { S.msg = m; S.good = false; draw(); return false; };
        const snd = (a, b) => { try { if (window.Sfx) { if (Sfx.def && Sfx.def[a]) Sfx.play(a); if (b) setTimeout(() => Sfx.play(b), 160); } } catch (e) { } }, pop = (t, c) => { try { addFloatingText(player.x, player.y - 22, t, c); } catch (e) { } };
        const free = () => { try { return !((window.Net && Net.state && Net.state().trade) || player.escrow); } catch (e) { return true; } };
        /* grava a mochila, pede ao servidor (ele cobra e muda a peça no que está gravado) e só então mexe aqui. busy segura os saves no meio do caminho */
        async function ask(it, body, wait) {
            if (!free()) return no('Termine a troca antes.'); S.busy = true; S.msg = wait; S.good = true; S.sure = false; draw();
            try {
                if ((await saveDataNow(false, { wait: true, forge: 1 })) !== true) return no('Não deu para salvar agora. Tente de novo.');
                if (it) { const q = spotOf(it); if (!q) return no('A espada saiu do lugar. Tente de novo.'); Object.assign(body, { w: q.where, i: q.i, name: it.name, il: levelOf(it), rd: rdOf(it) }); }
                let r = null; try { r = await api('/forge', body); } catch (e) { }
                if (!r || r._status >= 500) { S.busy = false; adminInvResync(true); return no('Sem resposta do Ferreiro. Confira a espada e tente de novo.'); }   // pode ter valido: recarrega o que o servidor tem
                if (!r.ok) return no(r.error || 'Não deu certo. Tente de novo.'); player.irev = r.irev; return r;
            } finally { S.busy = false; }
        }
        const settle = () => { try { Stats.invalidate(); } catch (e) { } updateUI(); saveDataLogic(); };
        async function up(it, to) {
            if (S.busy || !spotOf(it)) return false; const from = levelOf(it); to = clampLv(it.name, to); if (to <= from) return false; const c = cost(it.name, from, to); if (!afford(c)) return no('Faltam materiais ou moedas.');
            const r = offline() ? { rd: rdOf(it) } : await ask(it, { a: 'up', to }, 'Martelando...'); if (!r) return false;
            c.mats.forEach((m) => removeInvItem(m[0], m[1])); removeInvItem('Coins', c.coins); setPiece(it, to, r.rd, r.iid); S.msg = nm(it.name) + ' agora é nível ' + to + '.'; S.good = true; snd('anvil', 'enchant'); pop('Nível ' + to, '#ffd27a'); settle(); draw(); return true;
        }
        async function buy(q) {
            if (S.busy) return false; if (getInvCount('Coins') < q * GEM_PRICE) return no('Faltam moedas para ' + (q === 1 ? 'a gema.' : q + ' gemas.'));
            const r = offline() ? { gems: S.gems + q } : await ask(null, { a: 'gem', q }, 'Contando as moedas...'); if (!r) return false; removeInvItem('Coins', q * GEM_PRICE); S.gems = r.gems; S.msg = q === 1 ? 'Gema comprada.' : q + ' gemas compradas.'; S.good = true; snd('coin'); settle(); draw(); return true;
        }
        async function roll(it) {
            if (S.busy || !spotOf(it)) return false; const was = rdOf(it); if (was >= 3) return no('Essa espada já é Lendária.'); if (S.gems < 1) return no('Você não tem Gema de Raridade.');
            const r = offline() ? { rd: spin(ROLL), gems: S.gems - 1 } : await ask(it, { a: 'rar' }, 'Girando...'); if (!r) return false;
            S.gems = r.gems; setPiece(it, levelOf(it), r.rd, r.iid); settle();   // já vale: a roleta na tela só mostra o que saiu
            S.msg = ''; S.spin = true; S.from = was; draw(); await wheel(r.rd); S.spin = false;
            const R = RAR[r.rd].n; S.good = r.rd >= was; S.msg = r.rd > was ? 'Saiu ' + R + '! A espada subiu de raridade.' : r.rd === was ? 'Saiu ' + R + '. A espada continua como estava.' : 'Saiu ' + R + '. A espada perdeu raridade.'; if (r.rd > was) { snd('enchant'); pop(R + '!', RAR[r.rd].c); } draw(); return true;
        }
        async function wheel(rd) {
            const b = $('il-reel'); if (!b || !isOpen()) return; const N = 38, K = 33, W = 58, cells = []; for (let i = 0; i < N; i++) cells.push(i === K ? rd : spin(ROLL));
            b.innerHTML = '<div class="il-strip">' + cells.map((c) => '<i style="--c:' + RAR[c].c + '">' + (S.item ? Icons.html(S.item.name, 30) : '') + '<b>' + RAR[c].n + '</b></i>').join('') + '</div><u></u>';
            b.scrollIntoView({ block: 'center' }); const s = b.firstChild, x = K * W + W / 2 - b.clientWidth / 2 + (Math.random() * 30 - 15), calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
            s.getBoundingClientRect(); s.style.transition = 'transform ' + (calm ? 0.2 : 3.2) + 's cubic-bezier(.12,.72,.14,1)'; s.style.transform = 'translateX(' + -x + 'px)'; await later(calm ? 400 : 3500);
        }
        API.up = up; API.roll = roll; API.buy = buy; API.state = S;

        /* ---------- janela ---------- */
        const as = (it, l, rd) => setPiece(Object.assign({}, it), l, rd), range = (it, l, rd) => { const r = playerRange('melee', as(it, l, rd)); return r.lo + ' a ' + r.hi; };
        const pct = (it, l, rd) => '+' + Math.round(Balance.RATING_W * 100 * as(it, l, rd).bonusDmg) + '%';
        const bar = (t, l, to) => { let h = ''; for (let i = t.a; i <= t.b; i++) h += '<i class="' + (i <= l ? 'on' : i <= to ? 'nx' : '') + '"></i>'; return '<div class="il-bar">' + h + '</div>'; };
        const rname = (rd) => '<span style="color:' + RAR[rd].c + '">' + RAR[rd].n + '</span>', line = (n, a, b) => '<div class="il-rw"><span>' + n + '</span><b>' + a + '</b><em>' + (b === '' ? '' : '▸') + '</em><b class="up">' + b + '</b></div>';
        const foot = (go) => '</div><div class="il-ms' + (S.good ? ' good' : '') + '">' + esc(S.msg) + '</div><div class="il-bt"><button type="button" class="il-no" data-il="x">Fechar</button>' + go + '</div>';
        function lvHtml(it) {
            const t = row(it), l = levelOf(it), rd = rdOf(it), top = l >= t.b, far = reach(it); if (S.to <= l || S.to > t.b) S.to = Math.min(t.b, l + 1); const to = top ? l : S.to, c = cost(it.name, l, to);
            let h = '<div class="il-nv"><span>Nível ' + t.a + '</span>' + bar(t, l, to) + '<span>' + t.b + '</span></div>' + line('Nível do item', l, top ? '' : to) + line('Seu dano', range(it, l, rd), top ? '' : range(it, to, rd)) + line('Força', pct(it, l, rd), top ? '' : pct(it, to, rd));
            if (top) h += '<p class="il-ok">Esta espada chegou ao teto dela.</p>';
            else {
                const need = (n, q) => { const v = getInvCount(n); return '<span class="il-mt' + (v >= q ? '' : ' no') + '">' + Icons.html(n, 22) + '<b>' + fn(q) + (n === 'Coins' ? '' : '×') + '</b> ' + esc(nm(n)) + ' <small>tem ' + fn(v) + '</small></span>'; };
                h += '<div class="il-cs">' + c.mats.map((m) => need(m[0], m[1])).join('') + need('Coins', c.coins) + '</div>';
                h += '<div class="il-st"><button type="button" data-il="-"' + (to <= l + 1 ? ' disabled' : '') + '>−</button><span>até o nível <b>' + to + '</b></span><button type="button" data-il="+"' + (to >= t.b ? ' disabled' : '') + '>+</button><button type="button" class="wd" data-il="m"' + (far <= l ? ' disabled' : '') + '>o que der</button></div>';
            }
            return h + foot(top ? '' : '<button type="button" class="btn-craft" data-il="go"' + (S.busy || !afford(c) ? ' disabled' : '') + '>Melhorar</button>');
        }
        function rarHtml(it) {
            const l = levelOf(it), rd = S.spin ? S.from : rdOf(it), top = rd >= 3, coins = getInvCount('Coins');
            let h = '<div id="il-reel" class="il-reel">' + '<div class="il-strip still">' + [0, 1, 2, 3].map((r) => '<i style="--c:' + RAR[r].c + '">' + Icons.html(it.name, 30) + '<b>' + RAR[r].n + '</b></i>').join('') + '</div></div>';
            h += '<div class="il-tb"><div class="hd"><span>Pode sair</span><span>Chance</span><span>Dano</span><span>Seu dano</span></div>' + RAR.map((R, r) => '<div class="' + (r === rd ? 'me' : '') + '"><span style="color:' + R.c + '">' + R.n + (r === rd ? ' <small>agora</small>' : '') + '</span><b>' + ROLL[r] + '%</b><b>' + (R.p ? '+' + R.p + '%' : 'normal') + '</b><b>' + range(it, l, r) + '</b></div>').join('') + '</div>';
            if (top) h += '<p class="il-ok">Esta espada já é Lendária. Não tem o que melhorar aqui.</p>';
            else {
                const bad = ROLL.slice(0, rd).reduce((a, b) => a + b, 0), good = ROLL.slice(rd + 1).reduce((a, b) => a + b, 0);
                h += '<p class="il-wn">' + (rd ? '<b>A espada pode perder raridade.</b><br>' + good + '% sobe, ' + ROLL[rd] + '% fica igual, ' + bad + '% cai. Caindo para Comum, seu dano passa de ' + range(it, l, rd) + ' para ' + range(it, l, 0) + '.' : '<b>Vale o que sair.</b><br>Hoje ela é Comum, então não tem o que perder.') + '<br>O nível e o encantamento não mudam.</p>';
                h += '<div class="il-gm"><span>' + gemImg(26) + ' Você tem <b>' + plur(S.gems, 'gema', 'gemas') + '</b></span><button type="button" data-il="b1"' + (S.busy || S.spin || coins < GEM_PRICE ? ' disabled' : '') + '>Comprar 1<small>' + fn(GEM_PRICE) + ' moedas</small></button><button type="button" data-il="b5"' + (S.busy || S.spin || coins < 5 * GEM_PRICE ? ' disabled' : '') + '>Comprar 5<small>' + fn(5 * GEM_PRICE) + ' moedas</small></button></div>';
            }
            return h + foot(top ? '' : '<button type="button" class="btn-craft" data-il="spin"' + (S.busy || S.spin || S.gems < 1 ? ' disabled' : '') + '>' + (S.sure ? 'Girar mesmo assim' : 'Girar com 1 gema') + '</button>');
        }
        function html() {
            const P = pieces(); let h = '<h3 class="il-h">Ferreiro</h3><div class="il-tabs">' + [['nv', 'Nível'], ['rar', 'Raridade'], ['en', 'Encantar']].map((t) => '<button type="button" class="' + (S.tab === t[0] ? 'on' : '') + '" data-iltab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
            if (!P.length) return h + '<p class="il-p">Traga uma espada na mão ou na mochila e eu dou um jeito nela.</p><div class="il-bt"><button type="button" class="il-no" data-il="x">Fechar</button></div>';
            if (!P.some((p) => p.it === S.item)) { S.item = P[0].it; S.to = 0; S.sure = false; }
            h += '<div class="il-ls">' + P.map((p, i) => { const r = S.spin && p.it === S.item ? S.from : rdOf(p.it); return '<button type="button" class="il-pc' + (p.it === S.item ? ' on' : '') + '" data-ils="' + i + '">' + Icons.html(p.it.name, 34) + '<b>' + esc(nm(p.it.name)) + '</b><small><span style="color:' + RAR[r].c + '">' + RAR[r].n + '</span>, nível ' + levelOf(p.it) + (p.where === 'eq' ? ', na mão' : '') + '</small></button>'; }).join('') + '</div>';
            const it = S.item, rq = window.Stats && Stats.reqOf(it), rd = S.spin ? S.from : rdOf(it);
            h += '<div class="il-cd"><div class="il-tp">' + Icons.html(it.name, 44) + '<div><b>' + esc(nm(it.name)) + (it.ench ? ' <span class="il-en">+' + it.ench + '</span>' : '') + '</b><small>' + rname(rd) + ' · equipa com Combate ' + ((rq && rq.lvl) || 1) + '</small></div></div>';
            return h + (S.tab === 'rar' ? rarHtml(it) : lvHtml(it));
        }
        const isOpen = () => { const b = $('custom-modal-box'), o = $('custom-modal-overlay'); return !!b && b.dataset.il === '1' && o && o.style.display !== 'none'; };
        function draw() { const b = $('custom-modal-box'); if (!isOpen()) return; if (S.spin && b.querySelector('.il-strip:not(.still)')) return; const st = b.querySelector('.il-ls'), sc = st ? [st.scrollTop, st.scrollLeft] : [0, 0], sb = b.scrollTop; b.innerHTML = html(); const s2 = b.querySelector('.il-ls'); if (s2) { s2.scrollTop = sc[0]; s2.scrollLeft = sc[1]; } b.scrollTop = sb; }
        async function info() { if (offline()) return; try { const r = await api('/forge', { a: 'info' }); if (r && r.ok && !S.busy && !S.spin) { S.gems = r.gems; draw(); } } catch (e) { } }
        function open(it, tab) {
            S.item = it || null; S.to = 0; S.msg = ''; S.sure = false; S.tab = tab || 'nv'; try { hideTooltip(); } catch (e) { } openModal('<div></div>'); const b = $('custom-modal-box'); b.style.cssText = ''; b.dataset.il = '1'; b._esc = close;
            b.onclick = (e) => {
                const p = e.target.closest('[data-ils]'), a = e.target.closest('[data-il]'), g = e.target.closest('[data-iltab]'); if (a && a.dataset.il === 'x') return close(); if (S.busy || S.spin) return;
                if (g) { if (g.dataset.iltab === 'en') { b.dataset.il = ''; b.onclick = null; Content.openEnchant(); return; } S.tab = g.dataset.iltab; S.msg = ''; S.sure = false; draw(); return; }
                if (p) { const q = pieces()[+p.dataset.ils]; if (q) { S.item = q.it; S.to = 0; S.msg = ''; S.sure = false; draw(); } return; } if (!a || a.disabled || !S.item) return; const k = a.dataset.il; if (k !== 'spin') S.sure = false;
                if (k === '-') { S.to--; S.msg = ''; draw(); } else if (k === '+') { S.to++; S.msg = ''; draw(); } else if (k === 'm') { S.to = reach(S.item); S.msg = ''; draw(); } else if (k === 'go') up(S.item, S.to); else if (k === 'b1') buy(1); else if (k === 'b5') buy(5);
                else if (k === 'spin') { if (rdOf(S.item) && !S.sure) { S.sure = true; S.good = false; S.msg = 'A raridade de hoje, ' + RAR[rdOf(S.item)].n + ', pode cair. Quer girar mesmo assim?'; draw(); } else roll(S.item); }
            }; draw(); info();
        }
        function close() { const b = $('custom-modal-box'); if (b) b.dataset.il = ''; try { closeModal(); } catch (e) { } }
        API.open = open; API.close = close; API.isOpen = isOpen;

        /* ---------- ligações: loja do Ferreiro e dica do item ---------- */
        const TXT = { 'Bronze Sword': ['Espada.', 'A primeira espada de todo aventureiro. Leve e fácil de consertar.'], 'Iron Sword': ['Espada de ferro.', 'Ferro batido, firme na mão. Aguenta bem as primeiras caçadas.'], 'Steel Sword': ['Espada de aço.', 'Aço temperado. Corta fundo e quase não perde o fio.'], 'Gold Sword': ['Espada de ouro, afiada e vistosa.', 'Mais bonita do que forte, mas chama atenção em qualquer salão.'], 'Mithril Sword': ['Leve e afiada como poucas.', 'Leve como uma pluma e afiada como poucas.'], 'Bone Blade': ['Lâmina de osso das Catacumbas. Corta a armadura como papel.', 'Osso das Catacumbas, afiado até cortar armadura como papel.'], 'Dragonscale Sword': ['Lâmina rubra forjada com escamas.', 'Lâmina vermelha forjada com escamas de dragão.'] };   // só troca o texto que veio com o jogo; o que o Admin escreveu fica
        function wire() {
            document.addEventListener('modalclose', () => { const b = $('custom-modal-box'); if (b) b.dataset.il = ''; });
            const os = window.openShop; if (typeof os === 'function') window.openShop = function (d) {
                const r = os.apply(this, arguments);
                try { const L = $('npc-shop-list'), old = $('il-smith'); if (old) old.remove(); if (isSmith(d) && L) { const q = document.createElement('button'); q.type = 'button'; q.id = 'il-smith'; q.innerHTML = Icons.html('Iron Sword', 30) + '<span><b>Melhorar espada</b><small>Nível, raridade e encantamento</small></span>'; q.onclick = () => open(); L.parentNode.insertBefore(q, L); } } catch (e) { console.error(e); }
                return r;
            };
            /* a dica é um pergaminho claro: cor clara de texto (feita para fundo escuro) vira a mesma cor em tom escuro, para dar para ler */
            const ink = (tip) => tip.querySelectorAll('[style*="color"]').forEach((e) => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(e).color); if (!m) return; let [r, g, b] = [+m[1], +m[2], +m[3]]; const y = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; let k = 0; while (0.2126 * y(r) + 0.7152 * y(g) + 0.0722 * y(b) > 0.085 && k++ < 30) { r *= 0.9; g *= 0.9; b *= 0.9; } if (k) e.style.color = 'rgb(' + [r, g, b].map(Math.round) + ')'; });
            const ot = window.showTooltip; if (typeof ot === 'function') window.showTooltip = function (it) {
                ot.apply(this, arguments); queueMicrotask(() => { try { ink($('tooltip')); } catch (e) { } });
                try {
                    const t = row(it); if (!t) return; const tip = $('tooltip'), d = tip.querySelector('.tt-desc'), h = tip.querySelector('.tt-title'), R = RAR[rdOf(it)], x = TXT[it.name]; if (h) h.style.color = R.t; if (!d) return;
                    if (x && (it.desc || '') === x[0]) d.textContent = x[1]; d.insertAdjacentHTML('beforebegin', '<div class="tt-il"><b style="color:' + R.t + '">' + R.n + '</b><span>Nível do item <b>' + levelOf(it) + '</b> <small>(vai até ' + t.b + ')</small></span></div>'); placeTip();
                } catch (e) { }
            };
        }
        window.addEventListener('load', () => setTimeout(wire, 0));
        const css = document.createElement('style'); css.textContent =
            '.tt-il{margin:4px 0;padding:3px 7px;border-radius:6px;background:rgba(107,66,16,.14);color:#6b4210;display:flex;justify-content:space-between;gap:10px;align-items:baseline;font-size:.76rem}.tt-il small{opacity:.8}' +
            '.il-rg{position:absolute;inset:2px;border:2px solid var(--c);pointer-events:none;background:radial-gradient(color-mix(in srgb,var(--c) 26%,transparent),transparent 75%)}.equip-slot-box .il-rg{inset:0}.il-lv{position:absolute;right:3px;bottom:2px;color:#ffe2a0;font-weight:700;font-size:.62rem;line-height:1;text-shadow:0 1px 1px #000,0 0 2px #000;font-family:var(--sans);pointer-events:none}.equip-slot-box .il-lv{right:6px;bottom:5px}' +
            '#il-smith{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 10px;padding:9px 12px;text-align:left;cursor:pointer;font-family:inherit;color:#f4e3b0;background:linear-gradient(#4a3018,#2a1a0c);border:1px solid #e8c469;border-radius:12px}#il-smith:hover{filter:brightness(1.15)}#il-smith span{display:flex;flex-direction:column;gap:2px}#il-smith small{color:#cdb98a;font-size:.72rem}' +
            '.il-h{margin:0 0 8px;color:#f1c40f}.il-p{margin:6px 0 12px}#custom-modal-box[data-il="1"]{width:380px}#custom-modal-box[data-il="1"]>*{flex:none}.il-tabs{display:flex;gap:6px;margin-bottom:10px}.il-tabs button{flex:1;min-height:38px;cursor:pointer;font-family:inherit;font-size:.84rem;color:#cdb98a;background:#24180e;border:1px solid #5a4020;border-radius:9px}.il-tabs button.on{color:#ffe9b0;background:#4a3018;border-color:#e8c469}' +
            '.il-ls{display:flex;gap:6px;flex-wrap:wrap;max-height:190px;overflow:auto;margin-bottom:10px}.il-pc{display:flex;flex-direction:column;align-items:center;gap:2px;width:calc((100% - 12px)/3);min-width:78px;box-sizing:border-box;padding:7px 3px;cursor:pointer;font-family:inherit;color:#e9dcc0;background:rgba(0,0,0,.3);border:1px solid #5a4020;border-radius:10px}html.touch .il-ls{flex-wrap:nowrap}html.touch .il-pc{flex:none;width:112px}.il-pc b{font-size:.74rem;font-weight:600;line-height:1.15;text-align:center}.il-pc small{font-size:.68rem;color:#cdb98a;text-align:center}.il-pc.on{border-color:#f1c40f;background:rgba(241,196,15,.14)}' +
            '.il-cd{background:rgba(0,0,0,.3);border:1px solid #5a4020;border-radius:12px;padding:10px 12px}.il-tp{display:flex;gap:10px;align-items:center;margin-bottom:8px}.il-tp div{display:flex;flex-direction:column;gap:2px;text-align:left}.il-tp small{color:#cdb98a;font-size:.74rem}.il-en{color:#c9a6ff}' +
            '.il-nv{display:flex;align-items:center;gap:8px;font-size:.74rem;color:#cdb98a;margin-bottom:8px;white-space:nowrap}.il-bar{flex:1;display:flex;gap:2px}.il-bar i{flex:1;height:10px;background:#1a110a;border:1px solid #000}.il-bar i.on{background:#d99a1e}.il-bar i.nx{background:#6fbf6a}' +
            '.il-rw{display:grid;grid-template-columns:1.3fr 1fr 18px 1fr;gap:6px;padding:3px 0;font-size:.86rem;text-align:left;align-items:center}.il-rw span{color:#cdb98a}.il-rw em{font-style:normal;color:#8a7650}.il-rw .up{color:#8fe39f}.il-cs{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}.il-mt{display:flex;align-items:center;gap:5px;font-size:.78rem;padding:4px 9px;border-radius:9px;background:rgba(0,0,0,.35);color:#d9f0d2}.il-mt small{opacity:.7}.il-mt.no{color:#ff9a8a}' +
            '.il-st{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:10px;font-size:.84rem}.il-st button{min-width:38px;min-height:36px;padding:0 10px;border-radius:9px;background:#3a291a;color:#e8c469;border:1px solid #6a4c22;cursor:pointer;font-family:inherit;font-size:.95rem}.il-st button.wd{font-size:.78rem}.il-st button:disabled{opacity:.4;cursor:default}' +
            '.il-reel{position:relative;height:66px;overflow:hidden;background:#140c06;border:1px solid #5a4020;border-radius:8px;margin-bottom:8px}.il-strip{display:flex;width:max-content}.il-strip.still{width:auto;justify-content:center}.il-strip i{flex:none;width:58px;height:66px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-style:normal;background:linear-gradient(transparent 55%,color-mix(in srgb,var(--c) 32%,transparent));border-right:1px solid #000;border-bottom:3px solid var(--c)}.il-strip b{font-size:.62rem;font-weight:600;color:var(--c)}.il-reel u{position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-1px;background:#fff3c8;box-shadow:0 0 0 1px #000}' +
            '.il-tb{font-size:.82rem}.il-tb>div{display:grid;grid-template-columns:1.6fr .75fr .75fr 1.1fr;gap:6px;padding:4px 7px;text-align:left;border-radius:6px}.il-tb b{text-align:right;font-weight:600}.il-tb .hd{color:#cdb98a;font-size:.7rem;padding-bottom:1px}.il-tb .hd span+span{text-align:right}.il-tb .me{background:rgba(241,196,15,.13)}.il-tb small{color:#cdb98a;font-size:.66rem;margin-left:4px}' +
            '.il-wn{margin:8px 0;padding:7px 9px;border-radius:8px;background:rgba(200,90,40,.16);color:#f0d4bc;font-size:.78rem;line-height:1.4;text-align:left}.il-wn b{color:#ffb59a}.il-gm{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.8rem}.il-gm span{flex:1 0 100%;text-align:left}.il-gm button{flex:1;min-height:40px;padding:3px 10px;cursor:pointer;font-family:inherit;font-size:.78rem;color:#e8c469;background:#3a291a;border:1px solid #6a4c22;border-radius:9px;display:flex;flex-direction:column;align-items:center}.il-gm button small{color:#cdb98a;font-size:.64rem}.il-gm button:disabled{opacity:.45;cursor:default}' +
            '.il-ok{margin:8px 0 0;color:#8fe39f;font-size:.84rem}.il-ms{min-height:1.3em;margin:8px 0 4px;font-size:.82rem;color:#ff9a8a;text-align:center}.il-ms.good{color:#ffd27a}.il-bt{display:flex;gap:8px}.il-no{flex:1;padding:9px;border-radius:999px;background:#2b2118;color:#ddd;border:1px solid #6a4c22;cursor:pointer;min-height:44px;font-family:inherit}.il-bt .btn-craft{flex:1.6;margin-top:0;min-height:44px}';
        (document.head || document.documentElement).appendChild(css);
    };
    return API;
});
