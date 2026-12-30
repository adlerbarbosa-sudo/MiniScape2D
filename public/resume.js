/* MiniScape 2D — voltar ao jogo depois de uma atualização ou queda do servidor (par de resumesrv.js).
   O servidor avisa que vai fechar (closing) → o jogo entrega os últimos golpes, salva com a ação em andamento (player.act), para e mostra o aviso → pergunta ao servidor, com espera
   crescente e sorteada, se já voltou → mesma versão do jogo: continua de onde parou, sem recarregar; versão nova: recarrega a página e entra sozinho com o código de volta.
   Queda sem aviso: o mesmo caminho, depois de 4 s sem resposta; o que está nesta página é salvo assim que o servidor volta.
   O código de volta fica só nesta aba (sessionStorage), vale uma vez e nunca é a senha. Sair, ser desconectado ou entrar em outro lugar apaga. */
(function () {
    'use strict';
    const KEY = 'ms_volta', AWAY = 15 * 60000, SHIELD = 5000, FR = 60, $ = (id) => document.getElementById(id), sleepers = new Set();
    let phase = '', forcing = false, saved = false, leaving = false, code = null, boot = '', nextTry = 0, fail0 = 0, fails = 0, crowd = 1, shieldTo = 0, stopAt = 0, touched = 0, newVer = 0;
    const reopen = () => { if (window.MS_HOME) location.replace('index.html'); else location.reload(); };   // no pacote do itch.io (itchpack.js), quem sabe se saiu versão nova é a página de abertura
    const now = () => Date.now(), playing = () => { try { return !!currentUser && !isOfflineMode && !_sessionDead && !!authToken; } catch (e) { return false; } }, rift = () => { try { return !!(window.Fendas && Fendas.active()); } catch (e) { return false; } };
    /* espera que acorda antes se a pessoa voltar para a aba ou a internet voltar */
    const sleep = (ms) => new Promise((ok) => { const f = () => { clearTimeout(t); sleepers.delete(f); ok(); }, t = setTimeout(f, ms); sleepers.add(f); }), wake = () => { [...sleepers].forEach((f) => f()); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); }); window.addEventListener('online', wake);

    /* ---------- parado: o mundo e o teclado esperam ---------- */
    const frozen = () => phase === 'hold' || phase === 'wait';
    ['keydown', 'keypress', 'keyup', 'mousedown', 'touchstart', 'pointerdown', 'wheel', 'contextmenu'].forEach((ev) => window.addEventListener(ev, (e) => {
        if (e.isTrusted) touched = now(); if (!frozen()) return; if (cover && cover.contains(e.target)) return; e.stopImmediatePropagation(); if (e.cancelable && ev !== 'keyup') e.preventDefault();
    }, { capture: true, passive: false }));

    /* ---------- código de volta (só nesta aba) ---------- */
    const read = () => { try { const o = JSON.parse(sessionStorage.getItem(KEY) || 'null'); return o && typeof o.c === 'string' ? o : null; } catch (e) { return null; } };
    const write = (o) => { try { if (o) sessionStorage.setItem(KEY, JSON.stringify(o)); else sessionStorage.removeItem(KEY); } catch (e) { } };
    function alive(q) { if (!code) return; code.a = now(); code.q = q || 0; write(code); }
    function forget() { code = null; write(null); }
    setInterval(() => { if (code && playing()) alive(0); }, 10000);
    /* aba duplicada leva uma cópia do código: quem já está jogando responde, e a cópia pede a senha como sempre */
    let chan = null; try { chan = new BroadcastChannel(KEY); chan.onmessage = (e) => { const m = e.data || {}; if (m.ask && code && m.ask === code.i && playing()) chan.postMessage({ here: m.ask }); }; } catch (e) { }
    const twin = (id) => new Promise((ok) => { let c; try { c = new BroadcastChannel(KEY); } catch (e) { return ok(false); } const end = (v) => { try { c.close(); } catch (e) { } ok(v); }; c.onmessage = (e) => { if (e.data && e.data.here === id) end(true); }; c.postMessage({ ask: id }); setTimeout(() => end(false), 350); });

    /* ---------- aviso na tela ---------- */
    let cover = null;
    function show(title, text, btn) {
        if (!cover) {
            cover = document.createElement('div'); cover.id = 'volta'; cover.setAttribute('role', 'alertdialog'); cover.setAttribute('aria-live', 'polite'); cover.style.cssText = 'position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;background:rgba(10,6,2,.62)';
            cover.innerHTML = '<style>#volta .vb{box-sizing:border-box;width:min(400px,calc(100vw - 32px));padding:22px 24px;text-align:center;background:#2a1c0d;border:3px solid #c9a24a;border-radius:10px;color:#f0e2bd;font-family:serif;box-shadow:0 8px 40px #000}#volta h3{margin:0 0 10px;color:#f1c40f;font-size:1.25rem}#volta p{margin:0;line-height:1.45}#volta .vd{display:flex;justify-content:center;gap:8px;margin:16px 0 2px}#volta .vd i{width:10px;height:10px;background:#c9a24a;border-radius:2px;animation:vd 1.2s infinite}#volta .vd i:nth-child(2){animation-delay:.2s}#volta .vd i:nth-child(3){animation-delay:.4s}@keyframes vd{0%,60%,100%{opacity:.25;transform:none}30%{opacity:1;transform:translateY(-5px)}}@media(prefers-reduced-motion:reduce){#volta .vd i{animation:none}}#volta button{margin-top:14px;min-height:40px;padding:8px 20px;font:700 .95rem serif;color:#f0e2bd;background:linear-gradient(#5a3d1e,#3a2410);border:2px solid #c9a24a;border-radius:8px;cursor:pointer}</style><div class="vb"><h3></h3><p></p><div class="vd"><i></i><i></i><i></i></div><button type="button" hidden></button></div>';
            (document.body || document.documentElement).appendChild(cover);
        }
        cover.querySelector('h3').textContent = title; cover.querySelector('p').textContent = text; const b = cover.querySelector('button'); b.hidden = !btn; if (btn) { b.textContent = btn[0]; b.onclick = btn[1]; }
    }
    function hide() { if (cover) { cover.remove(); cover = null; } }
    { const o = read(); if (o && now() - (o.a || 0) < AWAY) { document.documentElement.classList.add('voltando'); show('Voltando ao jogo', 'Entrando no mesmo lugar em que você estava.'); } }   // desde o primeiro instante da página: nem a tela de senha nem um vazio
    let bar = null, barT = 0;
    function note(head, text, bad) {   // faixa curta no alto, some sozinha
        clearTimeout(barT); if (bar) bar.remove(); bar = document.createElement('div'); bar.id = 'volta-nota'; bar.setAttribute('role', 'status');
        bar.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:9000;box-sizing:border-box;max-width:min(440px,calc(100vw - 24px));padding:9px 18px;text-align:center;pointer-events:none;background:rgba(42,28,13,.95);border:2px solid ' + (bad ? '#d98a3a' : '#c9a24a') + ';border-radius:9px;color:#f0e2bd;font:15px/1.4 serif;box-shadow:0 4px 18px #0009;transition:opacity .5s';
        const b = document.createElement('b'); b.style.color = '#f1c40f'; b.textContent = head; bar.appendChild(b); if (text) { bar.appendChild(document.createElement('br')); bar.appendChild(document.createTextNode(text)); }
        document.body.appendChild(bar); const me = bar; barT = setTimeout(() => { me.style.opacity = '0'; setTimeout(() => me.remove(), 600); }, bad ? 12000 : 7000);
    }

    /* ---------- a ação em andamento: vai junto em cada save, para combinar com a mochila e a posição do mesmo instante ---------- */
    const mid = (o) => ({ sx: Math.round(o.x + (o.w || 30) / 2), sy: Math.round(o.y + (o.h || 30) / 2) });
    function doing() {
        const T = window.World2 && World2.trainInfo && World2.trainInfo(); if (T) return Object.assign({ k: 'train' }, T);
        const s = window.Seat && Seat.info && Seat.info(); if (s) return Object.assign({ k: 'seat' }, s);
        const f = window.Fishing && Fishing.info && Fishing.info(); if (f) return Object.assign({ k: 'fish' }, f);
        const o = player.actionTarget; if (player.isPerformingAction && o) { const k = { chop: 'gather', mine: 'gather', smelt: 'smelt', cook: 'cook' }[player.actionType]; if (k) return Object.assign({ k, id: o.id, ty: o.type }, mid(o)); }
        if (rangedTarget && rangedTarget.id != null) return { k: 'fight', id: rangedTarget.id, r: 1 };
        const p = player.pendingAutoAction; if (p && p.id != null) return p.type === 'enemy' ? { k: 'fight', id: p.id, go: 1 } : Object.assign({ k: 'go', id: p.id, ty: p.type }, mid(p));
        if (Math.hypot(player.destX - player.x, player.destY - player.y) > 12) return { k: 'walk', sx: Math.round(player.destX), sy: Math.round(player.destY) };
        return null;
    }
    function capture() {
        const m = gameMaps[currentMap], a = { t: now(), m: currentMap }, d = doing(); if (d) a.a = d; if (focusTarget && focusTarget.id != null) a.f = focusTarget.id; if (window._qMoved) a.q = 1;   // diário: "Ande pela vila" já feito
        try { if (Pets.isMounted()) a.mt = 'mount'; else if (Pets.isPetMounted()) a.mt = 'pet'; } catch (e) { }
        try { if (World2.decorOpen()) a.ui = 'decor'; else if (window.Bank && Bank.isOpen()) a.ui = Bank.where() === 'chest' ? 'chest' : 'bank'; } catch (e) { }
        if (m && m.entities) {
            const fire = m.entities.filter((o) => o && DropSync.lit(o) && o.active !== false && !o.sh && !o.sid && o.life > 30).slice(0, 5).map((o) => ({ x: Math.round(o.x), y: Math.round(o.y), l: Math.round(o.life) })); if (fire.length) a.fire = fire;
            const gi = m.entities.filter((o) => o && o.type === 'ground_item' && o.active !== false && !o.wi && !o.sh && !o.sid && typeof o.item === 'string').slice(0, 30).map((o) => ({ i: o.item, q: Math.max(1, Math.floor(o.qty || 1)), x: Math.round(o.x), y: Math.round(o.y), l: Math.round(o.life || 3000), s: DropSync.mark(o), il: o.il, rd: o.rd, iid: o.iid })); if (gi.length) a.gi = gi;   // só os que o servidor não conhece (dentro de casa, ou recém-caídos)
        }
        try { const S = SkillTree.api.S; if (S.pl === player) { const bf = S.buffs.filter((b) => b.until > S.frame).map((b) => ({ id: b.id, left: b.until - S.frame, max: b.max, dmg: b.dmg, st: b.st || undefined, name: b.name, col: b.col, ic: b.ic })); if (bf.length) a.bf = bf; if (S.barrier && S.barrier.hp > 0 && S.barrier.until > S.frame) a.br = { hp: S.barrier.hp, max: S.barrier.max, left: S.barrier.until - S.frame, col: S.barrier.col }; } } catch (e) { }
        return a;
    }
    function stamp(pd) { try { pd.act = rift() ? undefined : capture(); } catch (e) { pd.act = undefined; } return pd; }

    /* ---------- voltar para a mesma ação ---------- */
    const NAME = { train: 'o treino', seat: 'o descanso', fish: 'a pesca', gather: 'a coleta', smelt: 'a fundição', cook: 'o cozimento', fight: 'a luta', go: 'o caminho', walk: 'o caminho' };
    const find = (a) => { const l = (gameMaps[currentMap] || {}).entities || []; return l.find((o) => o && o.id != null && String(o.id) === String(a.id) && (!a.ty || o.type === a.ty)) || (a.ty && a.sx !== undefined ? l.find((o) => o && o.type === a.ty && Math.hypot(o.x + (o.w || 30) / 2 - a.sx, o.y + (o.h || 30) / 2 - a.sy) < 12) : null) || null; };
    async function until(fn, ms) { const t = now(); for (; ;) { let r = null; try { r = fn(); } catch (e) { } if (r) return r; if (now() - t > ms) return null; await new Promise((q) => setTimeout(q, 200)); } }
    const gym = () => currentMap === 'casa' || currentMap === 'base_guilda';
    async function act1(a, t0) {   // null = voltou; texto = por que não deu
        const mine = () => touched > t0, map = currentMap; let said = ''; const os = window.setActionText;
        const listen = (fn) => { window.setActionText = function (t) { said = String(t); return os.apply(this, arguments); }; try { return fn(); } finally { window.setActionText = os; } };
        if (a.k === 'train') {
            if (!(await until(() => mine() || !gym() || (World2.roomReady() && World2.trainAgain(a)), 15000))) return 'O móvel não está mais na sala.';
            return mine() ? '' : !gym() ? 'Você não pode mais ficar aqui.' : null;
        }
        if (a.k === 'seat') { if (map === 'casa') await until(() => mine() || currentMap !== map || World2.roomReady(), 10000); if (mine()) return ''; return currentMap === map && Seat.again(a) ? null : 'O assento está ocupado ou mudou de lugar.'; }
        if (a.k === 'fish') { const sp = a.w ? null : await until(() => find({ id: a.id, ty: 'fishing_spot', sx: a.sx, sy: a.sy }), 4000); if (mine()) return ''; return listen(() => Fishing.again(a, sp)) && Fishing.busy() ? null : said || 'O ponto de pesca mudou de lugar.'; }
        if (a.k === 'walk') { player.destX = a.sx; player.destY = a.sy; pfKey = ''; return null; }
        const o = await until(() => find(a), 6000); if (mine()) return ''; const foe = a.k === 'fight';
        if (!o) return foe ? 'O monstro não está mais aqui.' : a.k === 'cook' ? 'O fogo apagou.' : 'O lugar mudou.';
        if (o.active === false && !foe) await until(() => mine() || o.active !== false, 15000); if (mine()) return '';
        if (foe) { if (!o.active || !(o.hp > 0)) return 'O monstro já tinha caído.'; if (a.r && !rangedWeapon()) return ''; shieldTo = Math.min(shieldTo, performance.now() + 1500); setPendingAction(o); return null; }
        if (a.k === 'go') { setPendingAction(o); return null; }
        const d = Math.hypot(o.x + (o.w || 30) / 2 - player.x, o.y + (o.h || 30) / 2 - player.y); if (d > 170) { setPendingAction(o); return null; }
        listen(() => tryInteract(o)); return player.isPerformingAction && player.actionTarget === o ? null : said || 'Não deu para continuar.';
    }
    /* depois de entrar pelo código: arruma o que a página perdeu ao recarregar e retoma a ação */
    async function after(data, a, pos) {
        const t0 = now(); shieldTo = performance.now() + SHIELD; try { Idle.quiet(); } catch (e) { }
        await until(() => gameLoopStarted && !window._worldHold && $('login-overlay').style.display === 'none', 30000); const m = gameMaps[currentMap], same = !a || !a.m || a.m === currentMap;
        if (!(player.stats.hp > 0)) { respawnAtVillage(); player.stats.hp = player.stats.maxHp; }   // caiu no mesmo instante: a regra de sempre
        else if (same && !(touched > t0)) { player.x = player.destX = pos.x; player.y = player.destY = pos.y; if (!a || !a.a || (a.a.k !== 'train' && a.a.k !== 'seat')) { try { ensurePlayerFree(); } catch (e) { } } }
        try { if (m && data.mobs) (m.entities || []).forEach((o) => { const p = o && o.type === 'enemy' && data.mobs[o.id]; if (p) { if (o.homeX === undefined) { o.homeX = o.x; o.homeY = o.y; } o.x = p.x; o.y = p.y; } }); } catch (e) { }
        try { DropSync.adopt(data.mine); } catch (e) { }
        if (a && a.q) window._qMoved = true;
        let why = ''; const act = a && a.a, off = a ? Math.max(0, Math.min(10 * 60000, now() - a.t)) : 0;
        if (a && same) {
            (a.gi || []).forEach((g) => { if (itemDB[g.i] && !(g.s && m.entities.some((o) => o && (o.sid === g.s || o.bk === g.s)))) m.entities.push({ id: newEntId(), type: 'ground_item', item: g.i, qty: g.q, x: g.x, y: g.y, w: 20, h: 20, active: true, np: 1, bk: g.s, life: g.l, il: g.il, rd: g.rd, iid: g.iid }); });
            (a.fire || []).forEach((f) => DropSync.fireAt(m, f) || m.entities.push({ id: newEntId(), type: 'fire', name: 'Fire', x: f.x, y: f.y, w: 30, h: 30, active: true, life: Math.max(240, f.l) }));
            for (const k of Object.keys(player.buffs || {})) if (player.buffs[k] && player.buffs[k].until > a.t) player.buffs[k].until += off;   // poções e bênçãos não gastam o tempo da atualização
            try { SkillTree.ensure(); const S = SkillTree.api.S; (a.bf || []).forEach((b) => { SkillTree.api.addBuff(b.id, b.left / FR, b); const q = S.buffs.find((x) => x.id === b.id); if (q && b.max) q.max = b.max; }); if (a.br) { SkillTree.api.setBarrier(a.br.max, a.br.left / FR, a.br.col); S.barrier.hp = a.br.hp; } } catch (e) { }
            try { if (a.mt === 'mount') Pets.mount(); else if (a.mt === 'pet') Pets.mountPet(); } catch (e) { }
            if (a.f !== undefined) { const o = find({ id: a.f }); if (o) setFocus(o); }
            try { if (act) why = await act1(act, t0); } catch (e) { console.error('[volta]', e); why = 'Não deu para continuar.'; }
            try { if (a.ui && !(touched > t0)) { if (a.ui === 'decor') { if (await until(() => World2.roomReady(), 5000)) World2.openDecor(); } else if (window.Bank) Bank.open(a.ui === 'chest' ? 'chest' : undefined); } } catch (e) { }
        } else if (act) why = 'O lugar em que você estava mudou.';
        if (act && why) note('Você voltou, mas ' + NAME[act.k] + ' parou.', why, true); else note('O jogo foi atualizado.', act && why === null && act.k !== 'walk' && act.k !== 'go' ? 'Você voltou para o mesmo lugar e continua o que estava fazendo.' : 'Você voltou para o mesmo lugar.');
        try { saveDataLogic(); } catch (e) { }
    }

    /* o mundo foi trocado com o jogo aberto (o Admin salvou logo depois da volta, por exemplo): o alvo da ação passa a ser o mesmo objeto do mapa novo, e ela não para */
    function relink() {
        const l = (gameMaps[currentMap] || {}).entities || [], to = (o) => { if (!o || o.id == null || l.indexOf(o) >= 0) return o; const n = l.find((e) => e && e.type === o.type && String(e.id) === String(o.id)); if (!n) return o; n.active = o.active; ['hp', 'maxHp', '_rd', '_dpub'].concat(o.type === 'enemy' ? ['x', 'y', 'homeX', 'homeY', 'aggroTarget'] : []).forEach((k) => { if (o[k] !== undefined) n[k] = o[k]; }); return n; };
        try { rangedTarget = to(rangedTarget); focusTarget = to(focusTarget); player.actionTarget = to(player.actionTarget); player.pendingAutoAction = to(player.pendingAutoAction); if (currentMap === 'casa') World2.refreshHouse(); } catch (e) { }
    }

    /* ---------- o servidor vai fechar, ou parou de responder ---------- */
    const pending = () => pendingCombatLogs.length > 0 || pendingLoot.length > 0 || DropSync.waiting();
    async function deliver() {   // últimos golpes e o que caiu deles
        for (let i = 0; i < 6 && !rift() && pending(); i++) { forcing = true; try { for (let k = 0; isSyncing && k < 100; k++) await new Promise((q) => setTimeout(q, 20)); await syncMultiplayer(); } catch (e) { break; } finally { forcing = false; } }
    }
    const TXT = { up: ['O jogo está sendo atualizado', 'Seu progresso está salvo. Deixe esta página aberta: você volta sozinho para o mesmo lugar.'], lost: ['Sem conexão com o jogo', 'Tentando voltar. Deixe esta página aberta: você continua do mesmo lugar.'], long: 'Está demorando mais que o normal. Pode deixar aberto, você volta sozinho.' };
    async function stop(kind) {
        if (phase || !playing()) return; phase = 'settle'; saved = false; stopAt = now();
        if (kind === 'up') {
            if (!document.hidden) { const t = now(); while (now() - t < 900 && (projectiles.length || (window.Fishing && Fishing.landing()))) await new Promise((q) => setTimeout(q, 40)); }   // flecha no ar e peixe saindo da água terminam antes
            if (!playing()) { phase = ''; return; }
        }
        try { World2.dropHeld(); } catch (e) { } phase = 'hold'; try { releaseKeys(); } catch (e) { } show(TXT[kind][0], TXT[kind][1]);
        if (kind === 'up') { await deliver(); saved = await finalSave(); }
        phase = 'wait'; await comeBack(kind);
    }
    async function finalSave() { try { return (await saveDataNow(false, { wait: true, final: true })) === true; } catch (e) { return false; } }
    async function probe() { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000); try { const r = await fetch((window.MS_HOME || '') + '/healthz', { cache: 'no-store', signal: c.signal }); if (!r.ok) return null; const h = await r.json(); return h && h.ok && h.boot ? h : null; } catch (e) { return null; } finally { clearTimeout(t); } }
    const pause = (n) => Math.min(10000, 900 * Math.pow(1.45, n)) * (0.7 + Math.random() * 0.6);   // 0,9 s, 1,3 s, 1,9 s... até ~10 s, cada um num ritmo
    const spread = (n) => Math.random() * Math.min(15000, 300 + (n | 0) * 60);                        // a multidão não chega toda no mesmo instante: ~6 s para 100 jogadores
    async function comeBack(kind) {
        let h = null;
        for (let n = 0; ; n++) {
            await sleep(pause(n)); if (!playing()) { phase = ''; hide(); return; } if (now() - stopAt > 180000) show(TXT[kind][0], TXT.long);
            h = await probe(); if (h && !(h.closing && h.boot === boot) && (h.boot !== boot || kind === 'lost' || now() - stopAt > 30000)) break;
        }
        const again = h.boot !== boot; if (again) { await sleep(spread(Math.max(crowd, h.n | 0))); }
        for (let i = 0; !saved && again && i < 5 && playing(); i++) { saved = await finalSave(); if (saved || (window.saveStatus && saveStatus().why === 'LOCKED')) break; await sleep(pause(i + 1)); }   // queda sem aviso: o que vale é o que está nesta página
        if (!playing()) { phase = ''; hide(); return; }
        boot = h.boot; if (window.__BUILD && h.ver !== window.__BUILD && !rift() && (saved || !again)) { if (!saved) saved = await finalSave(); return reload(); }
        release(again);
    }
    function release(again) {   // mesma versão do jogo: a página continua, nada foi perdido nela
        const off = Math.min(10 * 60000, now() - stopAt); for (const k of Object.keys(player.buffs || {})) if (player.buffs[k] && player.buffs[k].until > stopAt) player.buffs[k].until += off;
        try { if (again) DropSync.restarted(); lastEqStr = ''; lastLookStr = ''; _mpFull = true; releaseKeys(); } catch (e) { }
        shieldTo = performance.now() + SHIELD; phase = ''; fail0 = fails = 0; nextTry = 0; hide(); if (again) note('O jogo foi atualizado.', 'Você continua de onde parou.'); else note('A conexão voltou.', ''); try { saveDataLogic(); } catch (e) { }
    }
    /* a mesma versão nova não faz a página recarregar sem parar: duas vezes em 5 minutos e chega */
    const TRY = 'ms_nova'; function may(v) { try { const o = JSON.parse(sessionStorage.getItem(TRY) || 'null'), same = !!o && o.v === v && now() - o.t < 300000, n = same ? o.n + 1 : 1; if (n > 2) return false; sessionStorage.setItem(TRY, JSON.stringify({ v, n, t: same ? o.t : now() })); return true; } catch (e) { return true; } }
    function reload() { leaving = true; if (code) { code.w = window.__BUILD; alive(0); } show('Tudo pronto', 'Voltando para o jogo...'); reopen(); }
    function closing(n) { crowd = Math.max(1, n | 0); stop('up'); }

    /* o jogo já está em versão nova e esta página não (ex.: ficou dormindo durante a atualização): recarrega numa hora calma e volta sozinho */
    const busy = () => { try { return rift() || !!rangedTarget || pendingCombatLogs.length > 0 || !!(Net.state() && Net.state().trade) || ((gameMaps[currentMap] || {}).entities || []).some((o) => o && o.type === 'enemy' && o.active && o.aggroTarget === currentUser) || !!(window.Fishing && Fishing.state() && /bite|fight|reel/.test(Fishing.state().phase)); } catch (e) { return false; } };
    /* escrevendo (chat, formulário do Dev) ou com uma janela de edição aberta */
    let keyAt = 0; ['keydown', 'beforeinput', 'paste'].forEach((ev) => window.addEventListener(ev, (e) => { if (e.isTrusted) keyAt = now(); }, true));
    const writing = () => { const a = document.activeElement, m = $('custom-modal-overlay'); return (!!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !/^(range|checkbox|radio|button)$/.test(a.type) && !!a.value && now() - keyAt < 60000) || (!!m && m.style.display === 'flex' && now() - Math.max(keyAt, touched) < 60000); };
    async function versionChanged(v) {
        if (newVer || (v && !may(v))) return; newVer = now(); try { setActionText('Nova versão do jogo no ar. A página recarrega em instantes e você volta para o mesmo lugar.', '#e8c469'); } catch (e) { }
        await sleep(6000 + Math.random() * 8000); let told = false;
        for (let n = 0; playing() && !phase; ) {
            if ((busy() && (rift() || now() - newVer < 120000)) || (writing() && now() - newVer < 300000)) { await sleep(2000); continue; }
            let kept = false; try { kept = (await saveDataNow(false, { wait: true })) === true; } catch (e) { }   // salva com o jogo andando: só para quando dá para guardar tudo
            if (kept || !playing() || phase) break;
            if (++n >= 2 && !told) { told = true; note('Tem versão nova do jogo.', 'O seu progresso ainda não foi salvo, então a página espera salvar antes de recarregar.', true); }
            await sleep(Math.min(30000, 3000 * n) * (0.8 + Math.random() * 0.4));
        }
        if (phase || !playing()) { newVer = 0; return; } phase = 'hold'; stopAt = now(); try { World2.dropHeld(); releaseKeys(); } catch (e) { } show('Nova versão do jogo', 'Salvando e voltando para o mesmo lugar...');
        await deliver(); saved = await finalSave(); if (saved) return reload(); phase = ''; hide(); newVer = 0;
    }

    /* fora do jogo (tela de entrada) não há sync: a página pergunta sozinha se saiu versão nova. De tempos em tempos, e logo que a pessoa volta para a aba.
       Ninguém mexendo: recarrega. Com nome ou senha digitados, ou uma janela aberta, não recarrega: avisa, e a versão nova entra junto com a pessoa (update). */
    let newer = '', lookAt = now() + 30000, looking = false; const fields = () => [$('auth-user'), $('auth-pass')].filter(Boolean); let typed = false;
    const door = () => { const o = $('login-overlay'); try { return !!o && o.style.display !== 'none' && !currentUser && !leaving && !code && location.protocol !== 'file:'; } catch (e) { return false; } };
    ['keydown', 'beforeinput', 'paste'].forEach((ev) => window.addEventListener(ev, (e) => { if (e.isTrusted && fields().indexOf(e.target) >= 0) typed = true; }, true));   // preenchido pelo navegador não conta: ele preenche de novo
    const quiet = () => {
        if (typed && !fields().some((f) => f.value)) typed = false; const a = document.activeElement;
        if (typed || read() || (window.Chargen && Chargen.isOpen()) || (window.Account && Account.isOpen()) || window._newChar || (typeof _loginBusy !== 'undefined' && _loginBusy)) return false;
        return document.hidden || now() - touched > (a && /^(INPUT|BUTTON)$/.test(a.tagName) ? 20000 : 4000);
    };
    async function look() {
        if (looking || !door()) return; looking = true; lookAt = now() + (document.hidden ? 180000 : 40000) * (0.8 + Math.random() * 0.5);
        try { const h = await probe(); if (h && !h.closing && window.__BUILD && h.ver) newer = h.ver !== window.__BUILD ? h.ver : ''; } finally { looking = false; }
        settle();
    }
    function settle() {
        if (!newer || !door()) return; const m = $('login-msg');
        if (quiet()) { const v = newer; newer = ''; if (may(v)) { leaving = true; reopen(); } return; }
        if (m && !m.innerText) m.innerText = 'Saiu versão nova do jogo. Ela abre assim que você entrar.';
    }
    setInterval(() => { if (!door()) return; if (now() >= lookAt) look(); else settle(); }, 3000);
    const soon = () => { if (!document.hidden && now() - (lookAt - 40000) > 5000) setTimeout(look, Math.random() * 1200); }; document.addEventListener('visibilitychange', soon); window.addEventListener('pageshow', (e) => { if (e.persisted) soon(); }); window.addEventListener('online', soon);
    /* entrou com a senha numa página antiga: em vez de jogar nela, recarrega e volta com o código, já na versão nova */
    function update(data) {
        if (!data || !data.back || !data.ver || !window.__BUILD || data.ver === window.__BUILD || window._newChar || document.documentElement.classList.contains('voltando') || !may(data.ver)) return false;
        entered(data); const k = read(); if (!k || k.c !== data.back) return false;
        leaving = true; show('Abrindo a versão nova', 'Entrando como ' + data.username + '...'); reopen(); return true;
    }

    /* o sync conta aqui o que aconteceu com cada pedido */
    function ok(data) { fail0 = fails = 0; nextTry = 0; if (data.boot) { if (boot && data.boot !== boot && !phase) { try { DropSync.restarted(); } catch (e) { } } boot = data.boot; } if (data.cl) closing(1); }
    function failed() { const t = now(); if (!fail0) fail0 = t; fails++; nextTry = t + Math.min(1500, 250 * fails) * (0.7 + Math.random() * 0.6); if (t - fail0 > 4000 && fails >= 3 && !rift()) stop('lost'); }
    const hold = () => !forcing && (frozen() || now() < nextTry);

    /* ---------- entrar ---------- */
    function entered(data) { if (data.back) { code = { c: data.back, u: currentUser || data.username, i: (code && code.i) || Math.random().toString(36).slice(2), a: now(), q: 0 }; write(code); } boot = data.boot || ''; }
    async function start() {   // ao abrir a página: devolve true se entrou (ou está entrando) sozinho
        const s = read(); if (!s || location.protocol === 'file:') return false;
        const pass = (msg) => { forget(); hide(); document.documentElement.classList.remove('voltando'); const m = $('login-msg'); if (m) m.innerText = msg; try { $('auth-pass').focus(); } catch (e) { } return false; };
        if (now() - (s.a || 0) > AWAY && !document.wasDiscarded) return pass('Digite a senha para entrar.');   // aba fechada e reaberta muito depois
        let quit = false; const T = ['Voltando ao jogo', 'Entrando como ' + s.u + ', no mesmo lugar em que você estava.', ['Entrar com a senha', () => { quit = true; wake(); }]]; show(...T);
        if (await twin(s.i)) return pass('Este aventureiro já está jogando em outra aba.');
        const wc = await WorldCache.get(), wok = !!(wc && typeof wc.tag === 'string' && wc.worldData);
        for (let n = 0; !quit; n++) {
            let d = null; try { d = await api('/resume', { code: s.c, q: s.q || 0, wtag: wok ? wc.tag : undefined }); } catch (e) { }
            if (quit) break;
            if (d && d.success) {
                if (d.cached && wok) { d.worldData = wc.worldData; d.itemDB = wc.itemDB; d.npcDB = wc.npcDB; } code = { i: s.i }; const pd = d.playerData || {}, a = pd.act, pos = { x: pd.x, y: pd.y };
                shieldTo = performance.now() + SHIELD; enterGame(d); hide(); document.documentElement.classList.remove('voltando'); if (Number.isFinite(pos.x) && Number.isFinite(pos.y)) after(d, a, pos); return true;
            }
            if (d && d._status === 409) return pass(d.error);
            if (d && d._status === 401) return pass(d.code === 'REPLACED' ? 'Sua conta entrou em outro lugar. Digite a senha para jogar aqui.' : 'Digite a senha para entrar de novo.');
            if (n === 8) show(T[0], 'O jogo ainda está voltando. Pode deixar aberto.', T[2]); await sleep(pause(n));
        }
        return pass('Digite a senha para entrar.');
    }

    window.Resume = { relink, frozen, hold, forcing: () => forcing, stamp, closing, ok, failed, versionChanged, update, entered, forget, start, leaving: () => leaving || frozen(), leave: (q) => alive(q), shield: () => performance.now() < shieldTo, hit: () => { shieldTo = 0; }, phase: () => phase, _capture: capture };
})();
