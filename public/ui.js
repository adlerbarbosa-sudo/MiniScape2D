/* MiniScape 2D — interface: Livro de Ofícios, Guia do Aventureiro, diário de missões e dicas. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const IC = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;

    /* ================= DADOS DE ONDE CADA COISA VEM ================= */
    /* Os níveis desta tela saem de econ.js e content.js (o que o jogo cobra de verdade): mudou lá, muda aqui. */
    const rockLvl = (nt) => { const r = window.Econ && Econ.ROCKS[nt]; return r ? r.lvl : 1; }, rockPick = (nt) => { const r = window.Econ && Econ.ROCKS[nt], T = window.Econ && Econ.TOOLS.pickaxe, k = r && Object.keys(T).find((n) => T[n].tier === r.tier); return k || 'Bronze Pickaxe'; };
    const smeltOf = (bar) => (window.Content ? Content.SMELT.find((r) => r.out === bar) : null) || { lvl: 1, needs: [] };
    const NODE_DROPS = { rock_copper: ['Copper Ore'], rock_tin: ['Tin Ore'], rock_iron: ['Iron Ore'], rock_coal: ['Coal'], rock_mithril: ['Mithril Ore'], fishing_spot: ['Raw Fish', 'Sardinha Crua', 'Tilápia Crua', 'Carpa Crua', 'Bagre-do-Brejo Cru', 'Truta Crua', 'Robalo Cru', 'Piranha Crua', 'Salmão Cru', 'Atum Cru', 'Enguia Elétrica Crua', 'Peixe-Lua Cru', 'Peixe-espada Cru', 'Carpa Dourada Crua', 'Isca de Camarão'] };
    const NODE_LABEL = { tree: 'Árvore', rock_copper: 'Rocha de cobre', rock_tin: 'Rocha de estanho', rock_iron: 'Rocha de ferro', rock_coal: 'Veio de carvão', rock_mithril: 'Veio de mithril', fishing_spot: 'Ponto de pesca' };
    const NODE_HOW = { tree: 'Precisa de um <b>Machado</b> equipado (ou na mochila). Botão direito na árvore, ou chegue perto e aperte <b>Espaço</b>.', rock_copper: 'Precisa de uma <b>Picareta</b>. Botão direito na rocha, ou <b>Espaço</b> perto dela.', rock_tin: 'Precisa de uma <b>Picareta</b>.', get rock_iron() { return 'Precisa de uma <b>Picareta</b> e Mineração nível ' + rockLvl('rock_iron') + '.'; }, get rock_coal() { return 'Precisa de uma <b>' + rockPick('rock_coal') + '</b> (ou melhor) e Mineração nível ' + rockLvl('rock_coal') + '.'; }, get rock_mithril() { return 'Precisa de uma <b>' + rockPick('rock_mithril') + '</b> (ou melhor) e Mineração nível ' + rockLvl('rock_mithril') + '.'; }, fishing_spot: 'Escolha o modo ao pescar: a <b>Rede de Pesca</b> pega peixes comuns rápido, sem isca. A <b>Vara de Pesca</b> lança a linha: quando a boia afundar aperte <b>Espaço</b> (ou AÇÃO) e mantenha o cursor na zona <b>verde</b> segurando/soltando; tensão demais estoura a linha. Gasta 1 <b>isca</b> por peixe que morde (Minhoca no Pescador; ◀ ▶ troca a isca). Peixes têm raridade e tamanho; veja o <b>Diário de pesca</b> no Menu e cozinhe-os na fogueira para ganhar bônus.' };

    const smeltText = (bar) => { const r = smeltOf(bar); return r.needs.length ? 'Leve <b>' + r.needs.map((n) => n[1] + ' ' + n[0]).join(' + ') + '</b> até uma <b>Fornalha</b> e aperte <b>Espaço</b>' + (r.lvl > 1 ? ' (Ferraria nível ' + r.lvl + ')' : '') + '.' : ''; };

    function mapNameOf(id) { const m = (typeof gameMaps !== 'undefined') && gameMaps[id]; return (m && m.name) || id; }
    function mapsWith(pred) {
        const out = {}; try { Object.keys(gameMaps).forEach((mk) => { (gameMaps[mk].entities || []).forEach((o) => { if (o && pred(o)) out[mk] = (out[mk] || 0) + 1; }); }); } catch (e) {}
        return Object.keys(out);
    }
    function lootOf(name) {
        const out = [];
        Object.keys(npcDB).forEach((k) => {
            const d = npcDB[k]; if (!d || !d.lootStr) return;
            d.lootStr.split('|').forEach((p) => { const a = p.split(','); if (a[0] && a[0].trim() === name) out.push({ key: k, d, chance: parseFloat(a[1]), qty: parseInt(a[2]) || 1 }); });
        });
        return out;
    }
    function chanceWord(c) { return c >= 0.95 ? 'sempre' : c >= 0.5 ? 'frequente' : c >= 0.25 ? 'às vezes' : c >= 0.02 ? 'raro' : 'muito raro'; }
    function behChip(d) {
        const b = (typeof mobBehavior === 'function') ? mobBehavior(d) : d.behavior;
        return b === 'aggressive' ? ['red', 'agressivo'] : (b === 'passive' || b === 'skittish') ? ['grn', 'pacífico'] : ['yel', 'neutro'];
    }
    function shopsSelling(name) {
        const out = []; Object.keys(npcDB).forEach((k) => { const d = npcDB[k]; if (!d || !d.shopStr) return; d.shopStr.split('|').forEach((p) => { const a = p.split(','); if (a[0] && a[0].trim() === name) out.push({ key: k, d, cost: parseInt(a[1]) || 0 }); }); });
        return out;
    }
    function whereMob(key) { const maps = mapsWith((o) => o.dbKey === key); return maps.length ? maps.map(mapNameOf) : []; }
    function whereNpc(key) { return whereMob(key); }

    /* descreve todas as formas de obter um item (HTML) */
    function sourcesHtml(name) {
        const it = itemDB[name]; const parts = [];
        Object.keys(NODE_DROPS).forEach((nt) => {
            if (NODE_DROPS[nt].includes(name)) {
                const maps = mapsWith((o) => o.type === nt);
                parts.push(`<div class="src"><b>Coletar:</b> ${esc(NODE_LABEL[nt])}${maps.length ? ' em ' + maps.map((m) => `<span class="chip">${esc(mapNameOf(m))}</span>`).join('') : ''}<br>${TT(NODE_HOW[nt])}</div>`);
            }
        });
        if (window.Content) {
            Object.keys(Content.CROPS).forEach((k) => { const c = Content.CROPS[k]; if (c.out === name) parts.push(`<div class="src"><b>Plantar:</b> ${esc(itemDB[c.seed] ? itemDB[c.seed].name : c.seed)} num <span class="chip grn">canteiro</span> (Agricultura ${c.lvl}). Cresce em ${Math.round(c.secs / 60 * 10) / 10} min. Sementes: Fazendeiro.</div>`); });
            Content.BREW.forEach((r) => { if (r.out === name) parts.push(`<div class="src"><b>Preparar:</b> no <span class="chip yel">caldeirão</span> (Alquimia ${r.lvl}): ${r.needs.map((n) => n[1] + '× ' + esc(n[0])).join(' + ')}</div>`); });
        }
        const logs = window.Econ ? Object.keys(Econ.TREES).filter((k) => Econ.TREES[k].log === name && name !== 'Logs') : [];   // troncos melhores: cada árvore pede um nível de Lenhador
        if (logs.length) { const maps = Object.keys(gameMaps).filter((mk) => (gameMaps[mk].entities || []).some((o) => o && o.type === 'tree' && logs.includes(Econ.treeKind(o, mk)))); parts.push(`<div class="src"><b>Coletar:</b> ${logs.map((k) => esc(Econ.TREES[k].n)).join(' ou ')}${maps.length ? ' em ' + maps.map((m) => `<span class="chip">${esc(mapNameOf(m))}</span>`).join('') : ''}<br>Precisa de um <b>Machado</b> e Lenhador nível ${Econ.TREES[logs[0]].lvl}.</div>`); }
        const smt = smeltText(name); if (smt) parts.push(`<div class="src"><b>Fundir:</b> ${TT(smt)}</div>`);
        const cookedFrom = Object.keys(itemDB).filter((k) => itemDB[k].cooksInto === name);
        if (cookedFrom.length) parts.push(`<div class="src"><b>Cozinhar:</b> jogue ${cookedFrom.map((k) => `${Icons.html(k, 18)} ${esc(itemDB[k].name)}`).join(', ')} numa <b>fogueira</b> (use a <b>Tinderbox</b> com Logs para acender uma) e aperte ${TT('<b>Espaço</b>')} perto do fogo.</div>`);
        const drops = lootOf(name);
        if (drops.length) parts.push(`<div class="src"><b>Cai de monstros:</b><br>${drops.map((x) => { const w = whereMob(x.key); const bc = behChip(x.d); return `<span class="chip ${bc[0]}">${esc(x.d.name)} · ${bc[1]}</span><span class="chip">${chanceWord(x.chance)}</span>${w.length ? ' <span style="opacity:.8">em ' + w.map(esc).join(', ') + '</span>' : ''}`; }).join('<br>')}</div>`);
        const shops = shopsSelling(name);
        if (shops.length) parts.push(`<div class="src"><b>Comprar:</b> ${shops.map((s) => `${esc(s.d.name)} (${s.cost} moedas)${whereNpc(s.key).length ? ' em ' + whereNpc(s.key).map(esc).join(', ') : ''}`).join('; ')}</div>`);
        if (it && it.recipe) parts.push(`<div class="src"><b>Criar:</b> veja a receita no Livro de Ofícios.</div>`);
        if (!parts.length) parts.push(`<div class="src">Encontrado no chão do mundo ou como recompensa. Explore os mapas!</div>`);
        return parts.join('');
    }

    /* ================= LIVRO DE OFÍCIOS ================= */
    let bookTab = 'recipes', bookSel = null;
    function parseRecipe(r) { return r.split('|').map((x) => { const p = x.split(','); return { name: p[0].trim(), qty: parseInt(p[1]) || 1 }; }); }
    function ingredientTree(name, need, depth, seen) {
        const it = itemDB[name]; const have = getInvCount(name); const icon = it ? it.icon : '?';
        let html = `<div class="ing"><span class="em">${esc(icon)}</span><div style="flex:1"><div class="nm">${need}× ${esc(name)}</div>`;
        if (it && it.recipe && depth < 3 && !seen.includes(name)) {
            html += `<div class="src"><b>Fabricável</b> — ${parseRecipe(it.recipe).map((r) => `${r.qty}× ${esc(r.name)}`).join(' + ')}</div>`;
            html += `<div class="tree-indent">${parseRecipe(it.recipe).map((r) => ingredientTree(r.name, r.qty * Math.ceil(need / (it.craftQty || 1)), depth + 1, seen.concat(name))).join('')}</div>`;
        } else html += sourcesHtml(name);
        html += `</div><span class="have ${have >= need ? 'ok' : 'no'}">${have}/${need}</span></div>`;
        return html;
    }
    function canCraft(it) { return parseRecipe(it.recipe).every((r) => getInvCount(r.name) >= r.qty); }
    function bestiaryHtml() {
        const W = window.World2; if (!W) return '<div class="book-page"><p>Bestiário indisponível.</p></div>';
        const list = W.beastList(), p = W.beastProgress();
        let h = `<div class="book-page"><h3>Bestiário</h3><p>Derrote criaturas para descobri-las. Uma vitória revela o perfil e o habitat; cinco revelam o que elas carregam. <b>${p.seen}/${p.total}</b> descobertas.</p><div class="bar" style="height:8px;background:#0003;border-radius:4px;overflow:hidden;margin:4px 0 8px"><div style="height:100%;width:${p.total ? Math.round(p.seen / p.total * 100) : 0}%;background:linear-gradient(#e0b84a,#a77a1c)"></div></div>`;
        h += list.map((k) => {
            const d = npcDB[k], n = W.kills(k);
            if (n < 1) return `<div style="margin:3px 0;opacity:.55;font-family:var(--sans);font-size:.82rem">❔ <b>???</b> <span style="opacity:.8">— ainda não encontrado${d.biome ? ' (dica: ' + esc(d.biome) + ')' : ''}</span></div>`;
            const where = whereMob(k).map(esc).join(', ') || esc(d.biome || '—'); const ch = behChip(d);
            let body = `<div style="font-size:.8rem">${esc(d.desc || '')}</div><div style="font-size:.78rem;margin-top:3px">Nível <b>${d.level || '?'}</b> · Vida <b>${fmtNum(d.hp)}</b> · ${d.dmax > 0 ? 'Dano <b>' + d.dmin + '-' + d.dmax + '</b>' : '<b>Não ataca</b>'} · <span class="chip ${ch[0]}">${ch[1]}</span></div><div style="font-size:.78rem">Habitat: ${where}</div>`;
            if (n >= 5 && d.lootStr) body += `<div style="font-size:.78rem">Carrega: ${d.lootStr.split('|').map((s) => { const a = s.split(','); const it = itemDB[a[0].trim()]; return (it ? Icons.html(a[0].trim(), 18) + ' ' : '') + esc(a[0].trim()) + ' <i>(' + chanceWord(parseFloat(a[1])) + ')</i>'; }).join(', ')}</div>`;
            else if (d.lootStr) body += `<div style="font-size:.74rem;opacity:.65">Derrote mais ${5 - n} para ver o que carrega.</div>`;
            return `<details style="margin:3px 0"><summary style="cursor:pointer;font-family:var(--sans);font-size:.84rem"><b>${esc(d.name)}</b> <span style="opacity:.7">— ${n} abate${n > 1 ? 's' : ''}${d.group === 'chefe' ? ' · CHEFE' : ''}</span></summary>${body}</details>`;
        }).join('');
        return h + '</div>';
    }
    /* Livro de receitas: clicar numa receita só a SELECIONA (detalhes no topo). Quem fabrica é o botão "Criar" (ou Enter no campo de quantidade). */
    let bookQty = 1, bookMsg = null, bookSig = '';
    function bookSigNow() {
        const tab = $('tab-craft'); if (!tab || !tab.classList.contains('active-tab')) return null;   // aba fechada: não reconstrói
        let s = bookTab + '|' + bookSel + '|' + bookQty + '|' + (bookMsg ? bookMsg.t : '');
        if (bookTab === 'recipes') { s += '|' + (INV_SLOTS - player.inventory.length); Object.values(itemDB).forEach((i) => { if (i.recipe) parseRecipe(i.recipe).forEach((r) => { s += ',' + getInvCount(r.name); }); }); s += '|' + Object.values(itemDB).filter((i) => i.recipe).length; }
        else if (bookTab === 'bestiary' && window.World2) { const W = window.World2; s += '|' + W.beastList().reduce((a, k) => a + W.kills(k), 0); }
        else if (bookTab === 'index') s += '|' + Object.keys(itemDB).length;
        return s;
    }
    function paintQty() {   // atualiza só os números (sem reconstruir o painel, para não perder o foco do campo)
        const it = itemDB[bookSel], inf = it && typeof craftInfo === 'function' ? craftInfo(bookSel) : null; if (!inf) return;
        document.querySelectorAll('#craft-list .have[data-per]').forEach((el) => { const need = +el.dataset.per * bookQty, have = +el.dataset.have; el.textContent = have + '/' + need; el.className = 'have ' + (have >= need ? 'ok' : 'no'); });
        const go = document.querySelector('#craft-list .btn-craft'); if (go) { const ok = inf.max >= 1; go.disabled = !ok; go.textContent = ok ? 'Criar' + (bookQty > 1 ? ' ×' + bookQty : '') : (inf.maxMat >= bookQty ? 'Mochila cheia' : 'Faltam materiais'); }
        const out = document.querySelector('#craft-list .rc-out b'); if (out) out.textContent = (inf.per * bookQty) + '× ' + it.name;
    }
    function bookDo() {
        if (!bookSel || typeof craftItem !== 'function') return;
        const r = craftItem(bookSel, bookQty); bookMsg = { t: r.msg, ok: r.ok }; const i2 = craftInfo(bookSel); bookQty = Math.max(1, Math.min(bookQty, i2 && i2.max ? i2.max : 1)); renderCraftBook();
    }
    function renderCraftBook() {
        const box = $('craft-list'); if (!box || typeof player === 'undefined' || !player.inventory) return;
        const sig = bookSigNow(); if (sig === null || (sig === bookSig && box.firstChild)) return; bookSig = sig;
        const list = Object.values(itemDB).filter((i) => i.recipe);
        if (bookSel && (!itemDB[bookSel] || !itemDB[bookSel].recipe)) bookSel = null;
        const keepScroll = (box.querySelector('.rc-list') || {}).scrollTop || 0;
        let h = `<div class="book"><div class="book-tabs"><div class="book-tab ${bookTab === 'recipes' ? 'on' : ''}" data-bt="recipes">Receitas</div><div class="book-tab ${bookTab === 'index' ? 'on' : ''}" data-bt="index">Onde encontrar</div><div class="book-tab ${bookTab === 'bestiary' ? 'on' : ''}" data-bt="bestiary">Bestiário</div></div>`;
        if (bookTab === 'recipes') {
            const it = bookSel ? itemDB[bookSel] : null, inf = it ? craftInfo(bookSel) : null;
            if (it && inf) {
                if (bookQty > Math.max(1, inf.max)) bookQty = Math.max(1, inf.max); if (bookQty < 1) bookQty = 1;
                const ok = inf.fits(bookQty);
                h += `<div class="book-page rc-detail"><h3>${Icons.html(it.name, 26)} ${esc(it.name)}${inf.per > 1 ? ` <small>(faz ${inf.per})</small>` : ''}</h3><p>${esc(Balance.fixDesc(it.desc || ''))}</p>`;
                h += `<div class="rc-need">` + inf.reqs.map((r) => `<div class="ing"><span class="em">${Icons.html(r.n, 22)}</span><div style="flex:1" class="nm">${esc(r.n)}</div><span class="have ${r.have >= r.q * bookQty ? 'ok' : 'no'}" data-per="${r.q}" data-have="${r.have}">${r.have}/${r.q * bookQty}</span></div>`).join('') + `</div>`;
                h += `<div class="rc-out">Resultado: <b>${inf.per * bookQty}× ${esc(it.name)}</b></div>`;
                h += `<div class="rc-qty"><button type="button" class="rc-q" data-q="-1" aria-label="Menos">−</button><input id="rc-q" type="text" inputmode="numeric" maxlength="2" autocomplete="off" value="${bookQty}" aria-label="Quantidade"><button type="button" class="rc-q" data-q="1" aria-label="Mais">+</button><button type="button" class="rc-q rc-max" data-q="max">Máx</button><span class="rc-mx">máx. ${inf.max}</span></div>`;
                h += `<button type="button" class="btn-craft" data-craft="${esc(it.name)}" ${ok ? '' : 'disabled'}>${ok ? 'Criar' + (bookQty > 1 ? ' ×' + bookQty : '') : (inf.locked ? 'Nível insuficiente' : (inf.maxMat >= bookQty ? 'Mochila cheia' : 'Faltam materiais'))}</button>`;
                h += `<div class="rc-msg ${bookMsg ? (bookMsg.ok ? 'ok' : 'no') : (inf.locked ? 'no' : '')}" role="status">${bookMsg ? esc(bookMsg.t) : (inf.locked ? esc(inf.locked) : '')}</div>`;
                h += `<details class="rc-src"><summary>De onde vêm os ingredientes</summary>${inf.reqs.map((r) => ingredientTree(r.n, r.q, 0, [it.name])).join('')}</details></div>`;
            } else h += `<div class="book-page rc-detail"><h3>Receitas</h3><p>Toque numa receita para ver os ingredientes. Nada é criado ao tocar: use o botão <b>Criar</b>.</p></div>`;
            h += `<div class="rc-list">` + list.map((i) => { const c = craftInfo(i.name), okr = c && c.max >= 1; return `<div class="rc-item ${i.name === bookSel ? 'sel' : ''} ${okr ? '' : 'lack'}" data-sel="${esc(i.name)}" tabindex="0" role="button" aria-pressed="${i.name === bookSel}"><span class="em">${Icons.html(i.name, 30)}</span><div style="flex:1"><div class="nm">${esc(i.name)}</div><div class="sub">${parseRecipe(i.recipe).map((r) => r.qty + '× ' + (itemDB[r.name] ? Icons.html(r.name, 20) : esc(r.name))).join(' + ')}</div></div><span class="${okr ? 'rc-ok' : 'rc-no'}">${okr ? 'pronto' : (c && c.locked ? 'nível' : 'falta')}</span></div>`; }).join('') + `</div>`;
        } else if (bookTab === 'bestiary') {
            h += bestiaryHtml();
        } else {
            const all = Object.values(itemDB).filter((i) => i.name !== 'Coins');
            h += `<div class="book-page"><h3>Onde encontrar cada item</h3><p>Toque em uma linha para ver como conseguir. Itens fabricáveis aparecem no Livro de Receitas.</p>` +
                all.map((i) => `<details style="margin:4px 0"><summary style="cursor:pointer;font-family:var(--sans);font-size:.82rem"><b>${Icons.html(i.name, 20)} ${esc(i.name)}</b> <span style="opacity:.7">— ${esc(Balance.fixDesc(i.desc || ''))}</span></summary>${sourcesHtml(i.name)}</details>`).join('') + `</div>`;
        }
        box.innerHTML = h + '</div>';
        const rl = box.querySelector('.rc-list'); if (rl) rl.scrollTop = keepScroll;
        box.onclick = (ev) => {
            const c = ev.target.closest('[data-craft]'); if (c) { if (!c.disabled) bookDo(); return; }
            const q = ev.target.closest('[data-q]');
            if (q) { const inf = craftInfo(bookSel); if (!inf) return; const mx = Math.max(1, inf.max); bookQty = q.dataset.q === 'max' ? mx : Math.max(1, Math.min(mx, bookQty + (+q.dataset.q))); bookMsg = null; bookSig = ''; renderCraftBook(); return; }
            const s = ev.target.closest('[data-sel]');
            if (s) { if (bookSel !== s.dataset.sel) { bookSel = s.dataset.sel; bookQty = 1; bookMsg = null; } bookSig = ''; renderCraftBook(); const r = box.querySelector('.rc-item.sel'); try { if (r) r.focus({ preventScroll: true }); const d = box.querySelector('.rc-detail'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'nearest' }); } catch (e) { } return; }
            const b = ev.target.closest('[data-bt]'); if (b) { bookTab = b.dataset.bt; bookSig = ''; renderCraftBook(); }
        };
        const qi = $('rc-q');
        if (qi) { qi.oninput = () => { const v = qi.value.replace(/\D/g, ''); const inf = craftInfo(bookSel); const mx = Math.max(1, inf ? inf.max : 1); bookQty = Math.max(1, Math.min(mx, parseInt(v) || 1)); bookMsg = null; paintQty(); }; qi.onblur = () => { qi.value = String(bookQty); }; }
    }
    // Enter: fabrica só quando o foco está no campo de quantidade ou na receita selecionada (não rouba o Enter do chat); sem mexer no resto do teclado
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.repeat) return; const t = e.target; if (!t || !t.closest || !t.closest('#craft-list')) return;
        if (t.id === 'rc-q' || (t.classList.contains('rc-item') && t.dataset.sel === bookSel)) { e.preventDefault(); e.stopPropagation(); const inf = bookSel ? craftInfo(bookSel) : null; if (inf && inf.max >= 1) bookDo(); else if (bookSel) { const r = craftItem(bookSel, 1); bookMsg = { t: r.msg, ok: r.ok }; bookSig = ''; renderCraftBook(); } }
        else if (t.classList.contains('rc-item')) { e.preventDefault(); e.stopPropagation(); t.click(); }
        else e.stopPropagation();
    }, true);
    window.renderCraftBook = renderCraftBook;

    /* ================= GUIA DO AVENTUREIRO ================= */
    const GUIDE = [
        ['compass', 'Como se mover', `<ul><li><b>WASD</b> ou setas para andar; no celular, toque no chão.</li><li>Clique/toque num ponto para o herói ir sozinho até lá (ele contorna obstáculos).</li><li>Nas bordas do mapa há saídas para o mapa vizinho. A vila fica no centro; floresta a oeste, mina a leste, rio ao sul, covil ao norte.</li><li><b>Shift</b> (segurar) ou <b>R</b> faz correr: gasta energia, que volta quando você anda ou para.</li><li><b>M</b> abre o mapa do reino: escolha um lugar e toque em <b>Guia</b> para seguir as setas até lá.</li></ul>`],
        ['star', 'Habilidades (K)', `<ul><li><b>K</b> abre a árvore de Combate, Arquearia e Magia: 1 ponto a cada 2 níveis da perícia. Ativas vão para a barra (<b>Q E F G</b>).</li><li>Conjunto completo equipado libera a <b>Habilidade do Set</b> (tecla <b>Z</b>), com recarga longa.</li></ul>`],
        ['hand', 'Interagir', `<ul><li><b>Espaço</b> age no objeto mais próximo: cortar árvore, minerar, pescar, pegar item, falar com NPC, usar fornalha ou fogueira.</li><li><b>Botão direito</b> (ou segurar no celular) abre o menu com todas as ações do que está sob o cursor.</li><li>Passe o mouse sobre árvores, rochas, NPCs e monstros para ver a dica de ação embaixo da tela.</li><li><b>Mochila:</b> arraste um item para trocar de lugar, para um slot da barra rápida (<b>1–5</b>) ou para fora do painel para jogá-lo no chão (itens em pilha perguntam quanto). Botão direito num slot da barra o limpa.</li><li><b>Usar itens:</b> um clique só <b>seleciona</b> o item e mostra os botões Usar/Equipar, Jogar fora e Cancelar; clique duplo (ou toque duplo) usa direto; Esc cancela. Dá para desligar em Menu &gt; Confirmar uso de itens.</li></ul>`],
        ['sword', 'Combate', `<ul><li><b>Ctrl</b>, <b>Tab</b> ou o botão Atacar bate no inimigo mais próximo e o deixa marcado (anel vermelho): você continua só nele, mesmo que outro chegue mais perto. Para trocar, clique em outro inimigo.</li><li>O nome sobre cada criatura mostra o tipo: <b style="color:#ff6a5a">vermelho</b> = agressivo (ataca ao ver você), <b style="color:#ffd24a">amarelo</b> = neutro (só revida), <b style="color:#7be08a">verde</b> = pacífico (foge). Ao lado do nome fica o nível (Nv).</li><li>A barra de vida só aparece depois que o monstro apanha.</li><li>Se sua vida chegar a 0 você renasce na vila. Coma comida cozida para curar: na mochila, toque no item e use o botão <b>Comer</b> (ou clique duas vezes).</li><li>Armas: espada (corpo a corpo), arco + flechas (à distância) e cajado (magia: o Dardo Arcano gasta só mana, as outras gastam runas). Passe o mouse na arma para ver a faixa de dano (por exemplo, <b>Dano: 9-15</b>): ela cresce com o nível da perícia e com a qualidade da arma.</li><li>Sua perícia de combate (Combate, Arquearia ou Magia) sobe quando você <b>causa dano</b>. <b>Defesa</b> e <b>Vitalidade</b> sobem quando você <b>recebe dano</b> de monstros fortes; criaturas muito fracas rendem pouco. Esquivar, bloquear ou ser curado não dá XP.</li><li>A cada nível de <b>Vitalidade</b> você ganha +10 de vida máxima; a cada nível de <b>Magia</b>, +5 de mana. Monstros muito acima do seu nível são mortais: dá para ver o nível ao lado do nome.</li></ul>`],
        ['bag', 'Coleta e ferramentas', `<ul><li><b>Árvore</b> → Logs (precisa de Machado). <b>Rocha</b> → minério (precisa de Picareta). Árvores melhores pedem mais nível de Lenhador, e rochas melhores, mais nível de Mineração. <b>Qualquer lago ou rio</b> → peixe cru (Rede de Pesca ou Vara de Pesca; poça pequena não serve).</li><li>Machado e Picareta são vendidos pelo Ferreiro; a Rede, a Vara e as Minhocas pelo Pescador.</li><li><b>Pesca:</b> a Rede é rápida e pega peixes comuns. A Vara é mais lenta, gasta 1 isca por tentativa e pega peixes maiores e raros; selecione uma isca na mochila e use <b>Escolher isca</b> (ou clique duas vezes); escolher a mesma de novo volta ao automático. Iscas especiais vêm de baús do tesouro, peixes raros e da rede.</li><li>Recursos esgotados voltam depois de alguns segundos.</li></ul>`],
        ['book', 'Fabricar e cozinhar', () => `<ul><li><b>Fornalha:</b> Copper Ore + Tin Ore → Bronze Bar; Iron Ore → Iron Bar (Ferraria ${smeltOf('Iron Bar').lvl}).</li><li><b>Fogueira:</b> use a Tinderbox com Logs, depois aperte Espaço perto do fogo com carne ou peixe crus.</li><li>Abra a aba <b>Ofícios</b>: toque numa receita para ver ingredientes e quanto você já tem, escolha a quantidade e aperte <b>Criar</b> (tocar na lista nunca cria nada sozinho).</li></ul>`],
        ['star', 'Perícias', `<ul><li>Cada ação treina uma perícia (Lenhador, Mineração, Culinária…) e ao subir de nível você fica melhor.</li><li>A aba Perícias mostra o nível e o XP atual/próximo nível de cada uma.</li><li>Recursos e receitas melhores pedem níveis mais altos; os requisitos aparecem na dica do item.</li></ul>`],
        ['chat', 'Chat e amigos', `<ul><li><b>Enter</b> abre o chat; digite e aperte Enter para enviar — o campo continua aberto para você seguir escrevendo. <b>Esc</b> ou Enter com o campo vazio fecha.</li><li>Fechado, o chat fica pequeno e transparente no canto para não atrapalhar.</li><li>O que alguém fala aparece num balão sobre a cabeça por alguns segundos. A fala continua no chat, com data e hora.</li><li>Quem sai do jogo e entra de novo começa com o chat limpo.</li><li>Outros jogadores aparecem no mesmo mapa com o nome sobre a cabeça.</li></ul>`],
        ['chest', 'Vila, lojas e banco', () => `<ul><li>Fale com os NPCs (Espaço ou botão direito → Falar): lojas vendem ferramentas, comida e runas por moedas.</li><li>Moedas caem dos monstros. A mochila tem ${typeof INV_SLOTS === 'number' ? INV_SLOTS : 100} espaços, e o <b>Banco</b> guarda o que passar disso. É o mesmo banco em todas as cidades.</li></ul>`],
        ['flag', 'Missões de NPC', `<ul><li>NPC com <b style="color:#b07a1a">!</b> na cabeça tem missão nova; com <b style="color:#3f8a4a">?</b> você pode entregar uma missão pronta.</li><li>Fale com o NPC (botão direito → Falar) e escolha <b>Aceitar missão</b>. Ela entra no menu <b>Missões</b>, no alto da tela, com o progresso. Toque em <b>Guiar</b> para seguir as setas até lá, e de novo para parar.</li><li>Recompensas: moedas, experiência e itens. As missões do Guarda Real formam uma sequência até o dragão.</li></ul>`],
        ['star', 'Dia, noite e clima', `<ul><li>Um dia dura 20 minutos reais. À noite tudo escurece, as janelas e lampiões acendem, e monstros enxergam mais longe.</li><li>Chuva apaga fogueiras mais rápido. O selo no canto superior direito mostra hora e clima.</li><li>Ajuste música e efeitos na aba <b>Menu</b>.</li></ul>`],
        ['star', 'Aço e mithril', () => `<ul><li><b>Coal</b> e <b>Mithril Ore</b> são minerados nas minas e no covil. Ferro pede Mineração ${rockLvl('rock_iron')}. Carvão pede Mineração ${rockLvl('rock_coal')} e uma <b>${rockPick('rock_coal')}</b>; mithril pede Mineração ${rockLvl('rock_mithril')} e uma <b>${rockPick('rock_mithril')}</b>.</li><li>Na fornalha: <b>Iron Ore + 2 Coal → Steel Bar</b> (Ferraria ${smeltOf('Steel Bar').lvl}); <b>Mithril Ore + 3 Coal → Mithril Bar</b> (Ferraria ${smeltOf('Mithril Bar').lvl}).</li><li>Em Ofícios você cria espadas, escudos, armaduras e picaretas de aço e mithril, cada um com o seu nível de Artesanato.</li></ul>`],
        ['bag', 'Fazenda e alquimia', `<ul><li>Compre sementes com o <b>Fazendeiro</b> e plante nos <b>canteiros</b> (botão direito). Cada planta cresce em tempo real, mesmo com você longe. Volte e colha!</li><li>No <b>caldeirão</b> (na vila, perto da igreja) misture ervas, frascos e drops de monstros para fazer poções de cura, mana, força e guarda.</li><li>Poções de força e guarda duram 3 minutos.</li></ul>`],
        ['sun', 'Orações e Fé', () => `<ul><li><b>Y</b> (ou o botão da vela, embaixo na tela) abre as orações. Uma fica ligada por vez: ${OracaoData.LIST.filter(Boolean).map((p) => `<b>${p.n}</b> (Oração ${p.lvl}): ${p.s.toLowerCase()}`).join('; ')}.</li><li>As orações de luta acordam no primeiro golpe e gastam <b>Fé</b> só enquanto você luta. A Fé volta quando você reza na frente de uma <b>igreja</b> (ou com um padre) e quando enterra ossos.</li><li>Para subir a Oração: enterre <b>Ossos</b>, ofereça ossos na igreja (o dobro de XP) ou lute com uma oração ligada. <b>Ossos de Dragão</b> valem muito mais e enchem a Fé.</li></ul>`],
        ['spark', 'Encantamento', () => `<ul><li>Na <b>Mesa de Encantamento</b> (perto do Mago Arcano, na Floresta) melhore armas e armaduras <b>equipadas</b>: até +3 níveis, com Encantamento ${Content.ENCH.map((e) => e.lvl).join(', ').replace(/, (\d+)$/, ' e $1')}. Cada nível dá +10% de dano (armas) ou +4 de defesa.</li><li>Usa drops de monstros (Slime Ball, Spider Silk, Ectoplasm, Dragon Scale…) e moedas.</li></ul>`],
        ['flag', 'Casa e Catacumbas', `<ul><li>Uma casa é alugada: combine com a equipe do jogo, e uma <b>porta com a placa do seu nome</b> vira a sua casa. Dentro, use o botão <b>Decorar casa</b> para comprar camas, mesas, estantes, tapetes, e até <b>banco, fornalha, bigorna, caldeirão e mesa de encantamento</b>. A cama restaura vida e mana. Peças que você tira vão para o <b>estoque</b>, sem custo, e podem voltar quando quiser.</li><li><b>Receber visitas:</b> dentro de casa, abra <b>Decorar casa</b>, aba <b>Visitas</b>, e digite o nome do jogador. O convite vale até você remover o nome. O convidado entra clicando na porta com o seu nome.</li><li>Derrotar o Dragão ou o Lich libera seus <b>troféus</b> para a casa.</li><li>No Covil do Dragão há uma <b>entrada para as Catacumbas</b>: esqueletos armados, fantasmas, magos e o <b>Lich Rei Ossian</b>. Leve poções, aço e ajuda!</li><li>O <b>Bestiário</b> (aba Ofícios) registra tudo o que você já derrotou.</li></ul>`],
        ['chat', 'Online, grupo e troca', `<ul><li>O botão <b>Social</b> (canto superior direito) abre a aba <b>Online</b>, com todos os jogadores do reino: mande <b>mensagem</b>, chame para o <b>grupo</b> (até 5, com vida de todos na tela) ou, se você é o líder, para a <b>guilda</b>. Em <b>Por perto</b> você pede uma <b>troca</b> (chegue a poucos passos).</li><li><b>Mensagens</b>: a conversa fica só entre vocês dois e some depois de 12 horas. <b>Bloquear</b> corta mensagens, convites e a fala daquela pessoa no chat de todos.</li><li>Na troca, cada um escolhe o que oferece e só conclui quando os dois confirmam. Se algo falhar, os itens voltam. Itens encantados não são trocáveis.</li><li>Chat só do grupo: escreva <b>/g mensagem</b>.</li></ul>`],
        ['spark', 'Itens Mímicos', `<ul><li>Relíquias vivas (Guerreiro, Arqueiro e Mago) que <b>crescem junto de quem as veste</b>: evoluem até o nível 50 com XP própria, mudam de <b>estágio visual</b> (níveis 1, 10, 25 e 50) e de <b>aparência</b> (Violeta, Dourado, Carmesim, Gelo, Sombra, Esmeralda; Aurora e Eclipse são especiais). Equipe todas as peças do set para ganhar o bônus completo.</li><li>Tecla <b>N</b> (ou o botão Mímicos): escolha quanto do seu XP é desviado para as peças equipadas (0% a 100%, padrão 0%) e a aparência de cada peça (ou do set inteiro). São itens pessoais: não se trocam, vendem, desmancham nem jogam fora; o Banco guarda.</li></ul>`],
        ['save', 'Progresso', `<ul><li>Seu progresso é salvo automaticamente. Use “Salvar agora” no Menu para salvar na hora.</li><li>Atalhos: <b>H</b> abre este guia, <b>I</b> mochila, <b>C</b> ofícios, <b>K</b> árvore de habilidades, <b>J</b> diário, <b>L</b> Jornada, <b>M</b> mapa, <b>N</b> Mímicos, <b>P</b> pets, <b>V</b> monta e desmonta, <b>Y</b> orações, <b>U</b> esconde os painéis, <b>Enter</b> chat.</li></ul>`],
    ];
    function renderGuide() {
        const b = $('guide-body'); if (!b) return;
        b.innerHTML = `<div class="book-page"><h3>Guia do Aventureiro</h3><p>Tudo o que você precisa para começar no reino. Os primeiros passos, no menu Missões do alto da tela, ensinam na prática.</p>` +
            GUIDE.map((g) => `<h4>${IC(g[0])} ${TT(g[1])}</h4>${TT(typeof g[2] === 'function' ? g[2]() : g[2])}`).join('') + `<button class="btn-craft" onclick="resetQuestTracker()">Reiniciar os primeiros passos</button></div>`; if (window.Legivel) Legivel.paint(b);
    }

    /* ================= DIÁRIO DE MISSÕES (tutorial) ================= */
    const sk = (k) => { try { const s = player.stats.skills[k]; return s ? s.xp + (s.level - 1) * 1000 : 0; } catch (e) { return 0; } };
    const has = (n) => { try { return getInvCount(n) > 0 || Object.values(player.equipment || {}).some((e) => e && e.name === n); } catch (e) { return false; } };
    const STEPS = [
        { t: 'Ande pela vila', h: 'Use <b>WASD</b> ou as setas, ou clique no chão. Explore os arredores.', done: () => window._qMoved },
        { t: 'Consiga um Machado', h: 'Fale com o <b>Ferreiro</b> (botão direito → Falar) e compre um <b>Bronze Axe</b>. Moedas caem dos monstros e ficam pelo chão.', done: () => has('Bronze Axe') },
        { t: 'Corte uma árvore', h: 'Botão direito numa árvore → <b>Cortar</b>, ou chegue perto e aperte <b>Espaço</b>. Você ganha Logs.', done: () => sk('woodcutting') > 0 },
        { t: 'Consiga uma Picareta e minere', h: 'Compre uma <b>Bronze Pickaxe</b> e minere rochas de cobre e estanho na mina, a leste.', done: () => sk('mining') > 0 },
        { t: 'Funda uma barra', h: 'Leve Copper Ore + Tin Ore a uma <b>Fornalha</b> e aperte Espaço para fazer um Bronze Bar.', done: () => sk('smithing') > 0 },
        { t: 'Fabrique algo', h: 'Abra a aba <b>Ofícios</b> (livro), toque numa receita de arma ou armadura e aperte <b>Criar</b>.', done: () => sk('crafting') > 0 },
        { t: 'Enfrente um monstro', h: 'Na mochila, selecione uma arma e use <b>Equipar</b>; depois aperte <b>Ctrl</b> perto de um monstro. Cuidado com os de nome vermelho!', done: () => sk('combat') > 0 || sk('ranged') > 0 || sk('magic') > 0 },
        { t: 'Cozinhe uma refeição', h: 'Na mochila, selecione a <b>Tinderbox</b> e use <b>Acender fogueira</b> (precisa de Logs) para acender uma fogueira e cozinhe carne ou peixe cru.', done: () => sk('cooking') > 0 },
    ];
    let qStep = 0;
    window.Tutorial = {   // o passo de agora, ou null se já fez todos. Quem mostra é o menu de missões (missoes.js)
        now: () => { while (qStep < STEPS.length && STEPS[qStep].done()) qStep++; const s = STEPS[qStep], vp = s && window.VipPromo ? VipPromo.hint() : ''; return s ? { n: qStep + 1, of: STEPS.length, title: s.t, hint: TT(s.h) + (vp ? '<br><b>' + esc(vp) + '</b>' : '') } : null; }
    };
    window.resetQuestTracker = function () { qStep = 0; Missoes.open(); };
    ['keydown', 'mousedown', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { if (ev !== 'keydown') return; }, { passive: true }));
    setInterval(() => {
        try {
            if ($('login-overlay').style.display !== 'none' || typeof player === 'undefined') return;
            if (!window._qStart) window._qStart = { x: player.x, y: player.y };
            if (!window._qMoved && Math.hypot(player.x - window._qStart.x, player.y - window._qStart.y) > 60) window._qMoved = true;
            Missoes.draw();
            const kh = $('key-hints'); if (kh && !kh.dataset.t) { kh.dataset.t = Date.now(); } if (kh && Date.now() - kh.dataset.t > 45000) kh.classList.add('hide');
            if (!$('tab-guide').dataset.r) { renderGuide(); $('tab-guide').dataset.r = 1; }
        } catch (e) {}
    }, 700);

    /* ================= DICA DE AÇÃO SOB O CURSOR ================= */
    function hintFor(o) {
        if (!o || o.active === false) return null;
        if (o.type === 'tree') return ['Árvore', 'Botão direito: cortar (precisa de machado)'];
        if (typeof o.type === 'string' && o.type.startsWith('rock_')) return [NODE_LABEL[o.type] || 'Rocha', 'Botão direito: minerar (precisa de picareta)'];
        if (o.type === 'fishing_spot') return ['Cardume', 'Clique para pescar (Rede ou Vara de Pesca)'];
        if (o.type === 'house_door' && (o.gb || o.adv)) return [o.adv ? 'Casa dos Aventureiros' : o.gk ? 'Base da guilda ' + ((window.GuildBase && GuildBase.gname(o.gk)) || o.guild) : 'Base sem guilda', o.gb ? 'Só os membros entram' : 'Crie a sua guilda ou, sem base, doe e pegue a missão do dia', 'Clique ou Espaço: entrar'];
        if (o.type === 'house_door') return [o.owner ? 'Casa de ' + o.owner : 'Casa sem dono', (window.HouseRent && o.owner && String(o.owner).toLowerCase() === String(currentUser).toLowerCase() && HouseRent.status()) || 'Clique ou Espaço: entrar'];
        if (window.Seat && Seat.is(o)) return [o.name || 'Banco', 'Clique para sentar'];
        if (o.type === 'furniture') return [o.name || 'Móvel', o.fk === 'bed' ? 'Botão direito: descansar' : o.fk === 'chest' ? 'Clique ou Espaço: abrir (só o dono)' : (window.World2 && World2.TRAIN && World2.TRAIN[o.fk] ? 'Botão direito: treinar' : 'Peça da casa')];
        if (o.type === 'farm_plot') return ['Canteiro', 'Botão direito: plantar ou colher'];
        if (o.type === 'cauldron') return ['Caldeirão de Alquimia', 'Botão direito: preparar poções'];
        if (o.type === 'enchant_table') return ['Mesa de Encantamento', 'Botão direito: encantar equipamento'];
        if (o.type === 'furnace') return ['Fornalha', 'Botão direito: fundir (aço: Iron Ore + 2 Coal)'];
        if (o.type === 'anvil') return ['Bigorna', 'Estação de ferreiro'];
        if (o.type === 'bank') return ['Banco', 'Botão direito: abrir banco'];
        if (o.type === 'fire') return ['Fogueira', 'Espaço: cozinhar carne ou peixe crus'];
        if (o.type === 'portal') return [o.name || 'Portal', 'Clique para entrar, ou chegue perto e aperte Espaço'];
        if (o.type === 'ground_item') return [(typeof o.item === 'string' ? o.item : (o.item && o.item.name)) || 'Item', (o.il ? 'Nível ' + o.il + ' · ' : '') + (window.Rarity ? Rarity.name(window.ItemLv ? ItemLv.face(o) : o.item) + ' · ' : '') + 'Espaço: pegar'];
        if (o.type === 'enemy') { const d = npcDB[o.dbKey] || {}; const bc = behChip(d); return [`${o.name || d.name} (${bc[1]})`, 'Ctrl: atacar']; }
        if (o.type === 'npc') return [o.name, 'Botão direito: falar'];
        if (window.Oracao && Oracao.isChurch(o)) return [o.name && o.name !== 'House' ? o.name : 'Igreja', 'Clique para rezar ou oferecer ossos'];
        return null;
    }
    document.addEventListener('mousemove', (e) => {
        const h = $('hover-hint'); if (!h) return;
        try {
            if ($('login-overlay').style.display !== 'none' || e.target !== $('gameCanvas') || isDevBuildMode) { $('gameCanvas').style.cursor = 'default'; h.classList.remove('show'); return; }
            const m = gameMaps[currentMap]; if (!m) return; const x = lastWorldX, y = lastWorldY; let best = null;
            for (const o of m.entities || []) {
                if (!o || o.active === false || o.type === 'paint') continue;
                const w = o.w || 30, hh = o.h || 30; if (x >= o.x && x <= o.x + w && y >= o.y && y <= o.y + hh) { const hf = hintFor(o); if (hf) { best = hf; if (o.type === 'enemy' || o.type === 'npc') break; } }
            }
            if (!best && window.Fishing) best = Fishing.waterHint(x, y);
            if (best) { h.innerHTML = `${esc(best[0])}<small>${esc(best[1])}</small>`; h.classList.add('show'); $('gameCanvas').style.cursor = 'pointer'; } else { h.classList.remove('show'); $('gameCanvas').style.cursor = 'default'; }
        } catch (er) {}
    });

    /* atalhos: H guia, I mochila, C ofícios */
    document.addEventListener('keydown', (e) => {
        if ($('login-overlay').style.display !== 'none') return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'h') { openTab('guide'); } else if (k === 'i') { openTab('inv'); } else if (k === 'c') { openTab('craft'); }
    });
})();
