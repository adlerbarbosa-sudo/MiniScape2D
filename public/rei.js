/* ============================================================
   DRAGONMOOR - MISSÕES DO REI na tela: mensageiro, carta, rastros e estandarte no mapa, luta final com golpes marcados no chão, audiência e a parte do Diário.
   Quem decide é o servidor (reisrv.js): aqui se mostra o que veio no sync (rk, só quando muda) e se pedem ações (POST /api/rei).
   • A luta: criaturas com ficha própria (npcDB['rk_…'], só neste navegador e fora do mundo salvo). Quem anda com elas é o navegador que já move os bichos do mapa. Os golpes no chão saem do relógio do servidor e de uma semente, então quem assiste vê o mesmo; só fere quem foi chamado.
   • Na luta são 3 goles de cura, cada um de 30% da vida: por isso aplicar cura pergunta a gole() antes.
   Para outros módulos: Rei.quest() e Rei.target() (menu de missões), Rei.html() e Rei.click() (aba do Diário), Rei.king() (conversa com o Rei), Rei.blocks(o), Rei.gole(item).
   ============================================================ */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), fn = (n) => (window.fmtNum ? fmtNum(n) : String(n)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const GOLD = '#ffd24a', BAD = '#e74c3c', KING = 'npc_rei', say = (t, c) => { try { setActionText(t, c || GOLD); } catch (e) { } }, sound = (k) => { try { Sfx.play(k); } catch (e) { } };
    const inGame = () => { try { return typeof player !== 'undefined' && !!player && !!currentUser && $('login-overlay').style.display === 'none'; } catch (e) { return false; } }, online = () => { try { return !isOfflineMode && !!authToken; } catch (e) { return false; } };
    const banner = (a, b) => { try { RoyalFavor.banner(a, b); } catch (e) { } }, now = () => Date.now() + off, hash = (n) => { n = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d); n ^= n >>> 15; n = Math.imul(n, 0x85ebca6b); return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };
    let V = { s: '' }, off = 0, who = '', st = null, loading = false, again = false, busy = false, lastE = 0;
    const mine = () => (V.l || []).find((f) => f.u === currentUser) || null;

    /* ============================ SYNC ============================ */
    const ask = (p) => { p.rk = who === currentUser ? V.s : ''; };
    function onSync(d) {
        if (typeof d.t === 'number') { const o = d.t - Date.now(); off = Math.abs(o - off) > 1500 ? o : off + (o - off) * 0.1; }
        if (who !== currentUser) { who = currentUser; V = { s: '' }; st = null; lastE = 0; goles = {}; }
        if (!d.rk) return; const old = V; V = d.rk.s ? d.rk : { s: '' }; marks(); foes();
        if (!old.s || (old.m || 0).i !== (V.m || 0).i || old.c !== V.c || (V.e && V.e.id !== lastE)) load(); if (V.e && V.e.id !== lastE) { lastE = V.e.id; event(V.e); } try { Missoes.draw(); } catch (e) { }
    }
    async function load() { if (!online()) return; if (loading) { again = true; return; } loading = true; try { const r = await api('/rei'); if (r && r.ok) { st = r; if (window.Hub) Hub.refresh(); } } catch (e) { } loading = false; if (again) { again = false; load(); } }
    async function act(b) { if (busy) return null; busy = true; let r = null; try { r = await api('/rei', b); } catch (e) { } busy = false; if (r && r.ok) { if (r.b !== undefined) st = r; try { if (window.Hub) Hub.refresh(); } catch (e) { } return r; } say((r && r.error) || 'Sem conexão. Tente de novo.', BAD); return null; }
    const POR = { caiu: 'Você caiu.', tempo: 'O tempo acabou e ele foi embora.', fugiu: 'Você saiu de perto e ele sumiu.', sumiu: 'A conexão caiu por tempo demais.', prazo: 'O prazo da missão acabou.', desistiu: 'Você largou a missão.' };
    function event(e) {
        if (e.k === 'fama') return say('+' + e.q + ' de fama: ' + e.por + ' (' + e.c + ')', '#f3d9a0'); if (e.k === 'pista') { sound('quest'); return say('Rastro ' + e.p + ' de ' + e.n + ' encontrado.'); } if (e.k === 'carta') return;
        if (e.k === 'passo') { sound('quest'); return banner('Missão do Rei', e.x || ''); } if (e.k === 'parou') return banner('A luta foi interrompida', 'O reino parou por um instante. Volte ao estandarte: nenhuma tentativa foi gasta.');
        if (e.k === 'venceu') { sound('quest'); try { SpellFx.F.boom(player.x, player.y - 30, 90, { shake: 5 }); } catch (er) { } return banner(e.alvo + ' caiu', 'Nota ' + e.n + '. O Rei espera por você no salão do trono.'); }
        if (e.k === 'perdeu') return dica(e, 'Ele ainda está lá', e.left === 1 ? 'Resta 1 tentativa.' : 'Restam ' + e.left + ' tentativas.'); if (e.k === 'falhou') return dica(e, 'A missão acabou', 'O Rei não guarda rancor, e o que você aprendeu fica. Continue ajudando as cidades e ele escreve de novo.');
    }
    function dica(e, t, foot) { openModal('<div class="rk-paper rk-dica"><h3>' + t + '</h3><p>' + (POR[e.por] || '') + (e.falta > 0 ? ' Faltavam ' + e.falta + '% da vida dele.' : '') + '</p>' + (e.dica ? '<p class="rk-dito">“' + esc(e.dica) + '”<small>Mestre de armas da coroa</small></p>' : '') + '<p>' + foot + '</p><div class="rk-btns"><button data-rk="fecha">Fechar</button></div></div>'); box(420); }
    function box(w) { const b = $('custom-modal-box'); if (!b) return; b.dataset.social = '0'; b.dataset.hub = ''; b.style.cssText = 'width:min(94vw,' + w + 'px);padding:0;background:none;border:0;box-shadow:none'; b.onclick = (e) => { const q = e.target.closest('[data-rk]'); if (q) click(q); }; }

    /* ============================ O MENSAGEIRO ============================ chega andando, para ao lado e espera. Só quem foi chamado vê */
    let msg = null, told = 0;
    const freeLine = (x, y, m) => { try { return !Art.isWater(m, x, y) && LOS.clear(x, y, player.x, player.y - 8, m.entities) && !solidsNear({ x: x - 12, y: y - 12 }, m.entities, 24, 24).some((o) => { const h = getHitbox(o); return h && x > h.x - 12 && x < h.x + h.w + 12 && y > h.y - 6 && y < h.y + h.h + 10; }); } catch (e) { return true; } };
    function messenger() {
        const m = gameMaps[currentMap]; if (msg && (!V.c || msg.map !== currentMap)) { rm(msg); msg = null; }
        if (!V.c || !m || !m.entities) return; const t = performance.now();
        if (!msg) {
            if (told === V.c || /^(casa|fenda)/.test(currentMap) || player.stats.hp <= 0 || fighting() || modal() || !st || !st.c) return; let s = null; for (let i = 0; i < 24 && !s; i++) { const a = Math.random() * 6.283, d = 330 - i * 8, x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d * 0.7; if (x > 40 && y > 60 && x < (m.width || 800) - 40 && y < (m.height || 600) - 30 && freeLine(x, y, m)) s = [x, y]; } if (!s) return;
            npcDB.rk_msg = { name: 'Mensageiro do Rei', group: 'npc', species: 'guard', behavior: 'npc', w: 32, h: 44, hp: 0, maxHit: 0, xp: 0, c1: '#7a1f33', c2: '#e8c04a', lootStr: '', dialog: '', shopStr: '', desc: 'Traz uma carta com o selo da coroa.', nameColor: GOLD };
            msg = { id: 'rk_msg', type: 'npc', dbKey: 'rk_msg', name: 'Mensageiro do Rei', x: s[0] - 16, y: s[1] - 44, w: 32, h: 44, active: true, wb: true, rkm: 1, map: currentMap, t0: t }; m.entities.push(msg); told = V.c; sound('quest'); say('Um mensageiro do Rei procura por você.'); return;
        }
        if (m.entities.indexOf(msg) < 0) m.entities.push(msg); const fx = msg.x + 16, fy = msg.y + 44, dx = player.x - fx, dy = player.y - fy, d = Math.hypot(dx, dy), dt = Math.min(0.1, (t - (msg.lt || t)) / 1000); msg.lt = t; if (d > 62) { const v = Math.min(d - 58, (d > 260 ? 260 : 150) * dt); msg.x += dx / d * v; msg.y += dy / d * v; } else if (!msg.ok) { msg.ok = t; if (!modal() && !fighting()) letter(); }
        if (t - msg.t0 > 90000) { rm(msg); msg = null; say('O mensageiro deixou a carta no seu Diário, na aba Favor do Rei.'); }
    }
    const rm = (o) => { const m = gameMaps[o.map || currentMap]; if (m && m.entities) { const i = m.entities.indexOf(o); if (i >= 0) m.entities.splice(i, 1); } };
    const modal = () => { const o = $('custom-modal-overlay'); return !!(o && o.style.display === 'flex'); }, fighting = () => !!mine() || (gameMaps[currentMap].entities || []).some((o) => o && o.type === 'enemy' && o.active && o.aggroTarget === currentUser);

    /* ============================ A CARTA ============================ */
    const steps = (at) => '<ol class="rk-at">' + at.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ol>';
    async function letter() {
        if (!st || !st.c) await load(); const c = st && st.c; if (!c) return; sound('quest');
        openModal('<div class="rk-paper"><i class="rk-top">♛</i><h3>' + esc(c.ti) + '</h3><div class="rk-carta">' + c.tx.map((l) => '<p>' + esc(l) + '</p>').join('') + '<p class="rk-ass">Teodoro, Rei</p></div><h4>O que ele pede</h4>' + steps(c.at) + '<div class="rk-chips"><span>' + esc(c.reg) + ', nível ' + c.lv + '</span><span>' + esc(c.tipo) + '</span><span>Prazo: ' + st.prazo + ' h</span><span>' + st.tent + ' tentativas</span></div><p class="rk-nota">O alvo tem a sua medida. Vencer já rende moedas, fama e patente. Rápido e sem cair, com nota ' + st.nota + ' ou mais, o Rei pode dar um <b>Favor</b>.</p><div class="rk-btns"><button class="go" data-rk="aceita">Aceitar</button><button data-rk="fecha">Pensar mais</button><button class="no" data-rk="recusa">Recusar</button></div><i class="rk-selo"></i></div>'); box(470);
    }
    async function click(el) {
        const a = el.dataset.rk || String(el.dataset.rf || '').slice(4);
        if (a === 'fecha') return closeModal(); if (a === 'carta') return letter();
        if (a === 'aceita') { const r = await act({ a: 'aceita' }); if (r) { closeModal(); leave(); sound('accept'); banner('Missão aceita', r.m ? r.m.ti : ''); } return; }
        if (a === 'recusa') { if (!await gameConfirm('Recusar a missão? O Rei escreve de novo outro dia, com outra coisa.', { ok: 'Recusar', danger: true })) return; const r = await act({ a: 'recusa' }); if (r) { closeModal(); leave(); } return; }
        if (a === 'desiste') { if (await gameConfirm('Largar esta missão? Ela conta como não cumprida.', { ok: 'Largar', danger: true })) act({ a: 'desiste' }); return; }
        if (a === 'comeca') return begin(); if (a === 'audiencia') { const r = await act({ a: 'audiencia' }); if (r && r.fim) audience(r.fim); return; }
        if (a === 'guia') { try { closeModal(); Guia.mission('rei'); } catch (e) { } return; }
    }
    const leave = () => { if (msg) { const o = msg; o.t0 = performance.now() - 84000; o.ok = 1; } };

    /* ============================ NO MAPA ============================ rastros e estandarte: peças só da tela, para o Guiar e o minimapa acharem */
    let put = [];
    function marks() {
        put.forEach(rm); put = []; const m = V.m; if (!m || m.w || typeof gameMaps === 'undefined' || !gameMaps[m.reg]) return; const a = m.a[m.i]; if (!a || !a.xy) return;
        a.xy.forEach((q, i) => { if (a.k === 'pistas' && (a.f || []).includes(i)) return; const o = { id: 'rk_' + a.k + i, type: 'decor', kind: a.k === 'luta' ? 'rk_est' : 'rk_pista', x: q[0] - 1, y: q[1] - 1, w: 2, h: 2, active: true, wb: true, map: m.reg, n: i }; gameMaps[m.reg].entities.push(o); put.push(o); });
    }
    function drawEst(g, x, y, t) {   // estandarte da coroa fincado no chão
        g.save(); g.translate(Math.round(x), Math.round(y)); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(4, 0, 16, 5, 0, 0, 6.283); g.fill(); g.fillStyle = '#2a1808'; g.fillRect(-3, -86, 6, 86); g.fillStyle = '#8a5a2a'; g.fillRect(-1, -86, 2, 86); g.fillStyle = '#ffd24a'; g.fillRect(-5, -92, 10, 6); g.fillRect(-2, -97, 4, 5);
        for (let i = 0; i < 17; i++) { const w = Math.round(Math.sin(t * 3 + i * 0.5) * (i / 17) * 3), hh = 40 - (i > 12 ? (i - 12) * 3 : 0); g.fillStyle = i === 0 || i === 16 ? '#ffd24a' : i % 6 < 3 ? '#8a1f38' : '#7a1a30'; g.fillRect(3 + i * 2, -84 + w, 2, hh); if (i >= 5 && i <= 11) { g.fillStyle = '#ffd24a'; g.fillRect(3 + i * 2, -66 + w, 2, 8); if (i % 3 === 2) g.fillRect(3 + i * 2, -71 + w, 2, 5); } } g.restore();
    }
    function drawPista(g, x, y, t, n) {   // pegadas grandes e um brilho baixo
        g.save(); g.translate(Math.round(x), Math.round(y)); const k = 0.5 + 0.5 * Math.sin(t * 3 + n); g.strokeStyle = 'rgba(255,210,74,' + (0.35 + k * 0.45).toFixed(2) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 34 + k * 3, 17 + k * 1.5, 0, 0, 6.283); g.stroke();
        g.fillStyle = 'rgba(40,14,10,.75)'; for (const [a, b] of [[-16, 5], [0, -4], [16, 4]]) { g.fillRect(a - 4, b - 2, 8, 5); g.fillRect(a - 5, b - 6, 2, 3); g.fillRect(a - 1, b - 7, 2, 4); g.fillRect(a + 3, b - 6, 2, 3); } g.fillStyle = 'rgba(140,20,20,.8)'; g.fillRect(-7, 8, 4, 2); g.fillRect(9, -9, 3, 2); g.fillRect(6, 10, 2, 2); g.restore();
    }
    const site = () => { const m = V.m, a = m && !m.w && m.a[m.i]; return a && a.k === 'luta' && currentMap === m.reg && !mine() && Math.hypot(player.x - a.xy[0][0], player.y - a.xy[0][1]) < 140 ? m : null; };
    async function begin() { const m = site(); if (!m) return; if (await gameConfirm(m.al + ' está perto. A luta tem relógio, 3 goles de cura e acaba se você sair daqui. Pronto?', { title: 'O estandarte do Rei', ok: 'Desafiar' })) { const r = await act({ a: 'comeca' }); if (r) { sound('thunder'); goles = {}; } } }

    /* ============================ A LUTA ============================ */
    let goles = {}, cast = null, haz = [], lastN = -1, lastK = '', key = '';
    const S0 = () => { cast = null; haz = []; lastN = -1; };
    function foes() {
        const m = gameMaps[currentMap]; if (!m || !m.entities) return; const L = V.l || [], live = new Set(); if (key !== L.map((f) => f.id).join()) { key = L.map((f) => f.id).join(); S0(); }
        for (const f of L) f.on.forEach((on, i) => {
            const id = f.id + i, k = 'rk_' + id, b = npcDB[f.sp]; if (!b || on !== 1) return; live.add(id); const aj = f.aj[i], z = aj ? 0.95 : f.hp.length - f.aj.filter(Boolean).length > 1 ? 1.12 : f.b ? 1 : 1.3, nm = aj ? b.name : f.hp.length - f.aj.filter(Boolean).length > 1 ? f.al + ['', ' II', ' III'][i] : f.al, d = f.d ? f.d[i] : [0, 0];
            npcDB[k] = Object.assign({}, b, { name: nm, group: 'fera', tier: 'common', behavior: 'aggressive', range: 900, level: f.ml, hp: f.hp[i], hpBase: f.hp[i], hpLvl: 0, xp: 0, dmin: d[0], dmax: d[1], maxHit: Math.max(1, d[1]), speed: Math.max(1.45, b.speed || 1), w: Math.round((b.w || 30) * z), h: Math.round((b.h || 30) * z), lootStr: '', shopStr: '', nameColor: aj ? '' : GOLD, adm: 0 });
            let o = m.entities.find((e) => e && e.id === id); if (!o) { const a = i * 2.1 + f.s % 6, R = 150, x = f.x + Math.cos(a) * R, y = f.y + Math.sin(a) * R * 0.7, D = npcDB[k]; o = { id, type: 'enemy', dbKey: k, name: nm, x: clamp(x, 60, (m.width || 800) - 60) - D.w / 2, y: clamp(y, 70, (m.height || 600) - 40) - D.h, w: D.w, h: D.h, hp: f.hp[i], maxHp: f.hp[i], attackCooldown: 90, active: true, wb: true, rk: f.u }; o.homeX = o.x; o.homeY = o.y; m.entities.push(o); try { SpellFx.F.boom(x, y, 46, { shake: 3 }); } catch (e) { } } o.maxHp = f.hp[i]; if (f.u) o.aggroTarget = f.u;
        });
        for (let i = m.entities.length - 1; i >= 0; i--) { const o = m.entities[i]; if (o && o.rk && !live.has(o.id)) { delete npcDB[o.dbKey]; m.entities.splice(i, 1); } }
    }
    function hurt(f, raw) {
        if (!(player.stats.hp > 0) || (window.Resume && Resume.shield())) return; let d = Math.max(1, Math.round(raw * (1 - Balance.dmgReduction(playerDefRating(), f.ml)))); if (window.Stats) d = Stats.reduce(d); d = Math.min(d, player.stats.hp); player.stats.hp -= d; Fx.dmg(floatingTexts, player.x, player.y - 50, d, 'hurt'); Art.burst(player.x, player.y - 8, '#ff8a2a', 7, 1.2);
        if (player.stats.hp <= 0) { respawnAtVillage(); player.stats.hp = player.stats.maxHp; closeMenus(); } updateUI();
    }
    const push = (h) => haz.push(Object.assign({ r0: 0, dur: 0 }, h));
    /* os golpes: cada um tem uma saída, e cada jeito de lutar recebe os que mais atrapalham */
    const CAST = {
        volta: (c) => push({ x: c.x, y: c.y, r: 122, t0: c.t, delay: 950, c }), anel: (c) => push({ x: c.x, y: c.y, r: 430, r0: 96, t0: c.t, delay: 1450, c }),
        esmaga: (c) => { push({ x: c.px, y: c.py, r: 66, t0: c.t, delay: 820, c }); c.q = [[720, () => push({ x: c.tx(), y: c.ty(), r: 66, t0: now(), delay: 760, c })]]; },
        salva: (c) => { push({ x: c.px, y: c.py, r: 52, t0: c.t, delay: 700, c }); c.q = [360, 720, 1080].map((d) => [d, () => push({ x: c.tx(), y: c.ty(), r: 52, t0: now(), delay: 680, c })]); },
        linha: (c) => { const a = Math.atan2(c.py - c.y, c.px - c.x); for (let i = 1; i <= 11; i++) push({ x: c.x + Math.cos(a) * i * 46, y: c.y + Math.sin(a) * i * 46, r: 31, t0: c.t + i * 26, delay: 900, c }); },
        chuva: (c) => { for (let i = 0; i < 8; i++) { const a = hash(c.n * 31 + i * 17) * 6.283, r = i ? 50 + hash(c.n * 7 + i * 5) * 130 : 0; push({ x: c.px + Math.cos(a) * r, y: c.py + Math.sin(a) * r, r: 46, t0: c.t + i * 90, delay: 860, c }); } }
    };
    const posOf = (u) => { if (u === currentUser) return player; const q = typeof otherPlayers !== 'undefined' && otherPlayers[u]; return q ? { x: q.displayX === undefined ? q.x : q.displayX, y: q.displayY === undefined ? q.y : q.displayY } : null; };
    function fight() {
        const f = mine() || (V.l || [])[0]; if (!f || f.dc) { if (haz.length) S0(); return; } const m = gameMaps[currentMap], o = m.entities.find((e) => e && e.rk === f.u && e.active && e.hp > 0 && !f.aj[e.id - f.id]) || m.entities.find((e) => e && e.rk === f.u && e.active && e.hp > 0), t = now(), T = posOf(f.u), me = f.u === currentUser;
        for (let i = haz.length - 1; i >= 0; i--) { const h = haz[i], a = t - h.t0; if (a < h.delay) continue; if (!h.done) { h.done = 1; try { const E = SpellFx.F; if (h.r > 200) { E.wave(h.x, h.y, h.r, 'fire', { th: 5, ms: 420 }); SpellFx.shakeAt(h.x, h.y, 4, 260); } else { E.wave(h.x, h.y, h.r * 1.15, 'dust', { th: 3, ms: 300 }); E.rock(h.x, h.y, { n: h.r > 50 ? 7 : 3, sp: 110, s: 3 }); E.dust(h.x, h.y, { n: 6, sp: 90, s: 3 }); } } catch (e) { } const d = Math.hypot(player.x - h.x, player.y + 4 - h.y); if (me && !h.c.hit && d < h.r + 4 && d > h.r0 - 4) { h.c.hit = 1; hurt(f, f.big); } } if (a > h.delay + 260) haz.splice(i, 1); }
        if (cast && cast.q) for (const q of cast.q) if (!q[2] && t >= cast.t + q[0]) { q[2] = 1; if (T) q[1](); } if (cast && t - cast.t > 1700) cast = null;
        if (!o || !T || t < f.t0) return; const n = Math.floor((t - f.t0) / f.gap); if (n > lastN) { if (lastN >= 0 || n === 0) { const L = f.g; let k = L[Math.floor(hash(f.s * 13 + n * 7) * L.length)]; if (k === lastK && L.length > 1) k = L[(L.indexOf(k) + 1) % L.length]; lastK = k; const far = o.x + o.w / 2; cast = { k, n: f.s + n, t, x: far, y: o.y + o.h, px: T.x, py: T.y + 4, tx: () => (posOf(f.u) || T).x, ty: () => (posOf(f.u) || T).y + 4 }; if (n > 0) CAST[k](cast); } lastN = n; }
        if (cast && haz.length && (cast.k === 'volta' || cast.k === 'anel' || cast.k === 'linha')) { o.attackCooldown = Math.max(o.attackCooldown || 0, 20); if (isMapHost) { o.x = cast.x - o.w / 2; o.y = cast.y - o.h; } }   // parado enquanto arma o golpe
    }
    function blocks(o) { if (!o || !o.rk || o.rk === currentUser) return false; say('Este alvo é de ' + o.rk + '. O Rei chamou só uma pessoa.', '#c9b48a'); return true; }
    function gole(it) {   // na luta final: 3 goles de cura, todos iguais. Devolve true se cuidou do item
        const f = mine(); if (!f || !it || !(it.heal > 0)) return false; const n = goles[f.id] || 0; if (n >= f.curas) { say('Seus ' + f.curas + ' goles acabaram: agora é só você e ele.', BAD); return true; }
        goles[f.id] = n + 1; const h0 = player.stats.hp; player.stats.hp = Math.min(player.stats.maxHp, h0 + f.cura); try { Fx.dmg(floatingTexts, player.x, player.y - 50, player.stats.hp - h0, 'heal'); } catch (e) { } say('Gole ' + (n + 1) + ' de ' + f.curas + ': curou ' + (player.stats.hp - h0) + '.', '#8fe39f'); removeInvItem(it.name, 1); updateUI(); return true;
    }

    /* ============================ NA TELA ============================ */
    let hud = null, chip = null, hs = '';
    const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    function draw() {
        if (!hud) { hud = document.createElement('div'); hud.id = 'rk-hud'; hud.style.display = 'none'; ($('game-container') || document.body).appendChild(hud); chip = document.createElement('button'); chip.id = 'rk-chip'; chip.style.display = 'none'; chip.onclick = () => (chip._a ? chip._a() : 0); ($('game-container') || document.body).appendChild(chip); }
        const f = inGame() ? mine() : null, dev = typeof isDevBuildMode !== 'undefined' && isDevBuildMode;
        if (!f || dev) { if (hs) { hs = ''; hud.style.display = 'none'; } } else {
            const E = gameMaps[currentMap].entities.filter((o) => o && o.rk === currentUser), tot = f.hp.reduce((a, b) => a + b, 0), k = f.hp.reduce((a, h, i) => a + (f.on[i] === 2 ? 0 : f.on[i] === 1 ? Math.max(0, (E.find((o) => o.id === f.id + i) || { hp: h }).hp) : h), 0) / tot, t = now(), left = f.fim - t, wait = f.t0 - t, used = goles[f.id] || 0, longe = Math.hypot(player.x - f.x, player.y - f.y) > 620, nota = clamp(1 - (t - f.t0 - f.par) / Math.max(1, f.fim - f.t0 - f.par), 0, 1);
            const s = '<b>' + esc(f.al) + '</b><div class="rk-hp"><i style="width:' + (k * 100).toFixed(1) + '%"></i></div><div class="rk-ln"><em class="' + (left < 15000 ? 'low' : '') + '">' + (wait > 0 ? 'Prepare-se!' : mmss(left)) + '</em><span class="rk-g">' + [0, 1, 2].map((i) => '<i class="' + (i < f.curas - used ? 'on' : '') + '"></i>').join('') + '</span><span class="rk-r ' + (nota > 0.99 ? 'a' : nota > 0.5 ? 'b' : '') + '">' + (nota > 0.99 ? 'Ritmo de Favor' : 'Ritmo caindo') + '</span></div>' + (longe ? '<u>Volte para perto ou a luta acaba!</u>' : ''); if (s !== hs) { hs = s; hud.innerHTML = s; } if (hud.style.display !== 'block') hud.style.display = 'block';
        }
        const m = inGame() && !dev && online() ? site() : null, c = !m && inGame() && msg && msg.ok && V.c && Math.hypot(player.x - msg.x - 16, player.y - msg.y - 44) < 110; chip._a = m ? begin : c ? letter : null; const tx = m ? 'Desafiar ' + m.al : c ? 'Ler a carta do Rei' : ''; if (chip.textContent !== tx) chip.textContent = tx; chip.style.display = tx && !modal() ? '' : 'none';
    }
    function audience(r) {
        const w = r.w, row = (n, v, mx, d) => '<div class="rk-row"><span>' + n + '<small>' + d + '</small></span><div class="rk-hp n"><i style="width:' + v / mx * 100 + '%"></i></div><b>' + v + '<small>/' + mx + '</small></b></div>';
        openModal('<div class="rk-paper"><i class="rk-top">♛</i><h3>' + esc(r.ti) + '</h3><div class="rk-carta">' + r.tx.map((l) => '<p>“' + esc(l) + '”</p>').join('') + '</div><div class="rk-big' + (r.fv ? ' fv' : '') + '"><b>' + w.n + '</b><small>nota</small></div>' + row('Tempo da luta', w.luta, 45, w.s + ' s, o seu ritmo era ' + w.par + ' s') + row('Sem cair', w.quedas, 25, w.q ? w.q + (w.q > 1 ? ' quedas' : ' queda') : 'nenhuma queda') + row('Tempo até lá', w.caminho, 20, w.cam + ' min de estrada e caça') + row('Vida que sobrou', w.vida, 10, 'no fim da luta') + '<div class="rk-chips"><span>+' + fn(r.c) + ' moedas, pelo correio</span><span>+10 de fama</span>' + (r.pat ? '<span class="on">Nova patente: ' + esc(r.pat) + '</span>' : '') + (r.fv ? '<span class="on">1 Favor do Rei</span>' : '') + '</div><div class="rk-btns"><button class="go" data-rk="fecha">Agradecer</button></div></div>'); box(470); sound('quest'); try { if (window.Hub && Hub.claimMail) Hub.claimMail(); } catch (e) { } if (r.fv) document.addEventListener('modalclose', () => { try { RoyalFavor.refresh(); } catch (e) { } }, { once: true });
    }

    /* ============================ MENU DE MISSÕES, REI E DIÁRIO ============================ */
    function quest() {
        const m = V.m; if (!m) return []; const a = m.a[m.i] || {}, h = Math.max(0, m.fim - now()), ready = !!m.w; return [{ id: 'rei', rk: 1, title: m.ti, tag: 'Missão do Rei' + (ready ? '' : ' · ' + (h > 7200000 ? Math.floor(h / 3600000) + ' h' : Math.ceil(h / 60000) + ' min') + (m.q ? ' · tentativa ' + (m.q + 1) + ' de ' + m.tn : '')), text: ready ? 'Nota ' + m.w.n + '. Volte ao Rei, no salão do trono.' : a.x || '', cur: Math.min(a.p || 0, a.n || 0), need: ready ? 0 : a.n || 0, ready }];
    }
    function target() { const m = V.m; if (!m) return null; const a = m.a[m.i] || {}; if (m.w || a.k === 'rei') return { sig: 'rk:rei', hit: (o) => o.dbKey === KING, what: '', door: false }; if (a.k === 'caca') return { sig: 'rk:' + m.reg + a.sp, hit: (o, k) => k === m.reg && o.type === 'enemy' && o.dbKey === a.sp, what: '', door: false }; return { sig: 'rk:' + m.id + m.i + (a.p || 0), hit: (o) => typeof o.kind === 'string' && o.kind.startsWith('rk_'), what: '', door: false }; }
    function king() { if (V.m && V.m.w) return '<div class="qi">“Já me contaram. Quero ouvir de você.”</div><button class="shop-btn" data-rf="rei:audiencia">Contar como foi</button>'; if (V.c) return '<button class="shop-btn" data-rf="rei:carta">Ler a carta que ele escreveu</button>'; return V.m ? '<div class="qi">“' + esc(V.m.ti) + '. Ainda estou esperando.”</div>' : ''; }
    const quando = (t) => { const d = Math.floor((now() - t) / 86400000); return d < 1 ? 'hoje' : d === 1 ? 'ontem' : 'há ' + d + ' dias'; };
    function html() {
        if (!online()) return ''; if (!st) { load(); return ''; } if (st.off) return ''; const q = st, m = q.m, pc = Math.min(100, Math.round(q.b / q.alvo * 100)); let h = '<h4 class="rf-t">Missões do Rei</h4>';
        if (q.c) h += '<div class="rk-card on"><b>' + esc(q.c.ti) + '</b><p>O Rei escreveu para você.</p><button class="hb go" data-rf="rei:carta">Ler a carta</button></div>';
        else if (m) h += '<div class="rk-card on"><b>' + esc(m.ti) + '</b><p>' + esc(m.tx[1] || '') + '</p><ol class="rk-at">' + m.at.map((a, i) => '<li class="' + (i < m.i ? 'ok' : i === m.i ? 'cur' : '') + '">' + esc(a) + (i === m.i && m.a[i].n ? ' <b>' + m.a[i].p + '/' + m.a[i].n + '</b>' : '') + '</li>').join('') + '</ol>' + (m.w ? '' : '<button class="hb" data-rf="rei:desiste">Largar a missão</button>') + '</div>';
        else { const f = q.falta || [], t = f.includes('nivel') ? 'O Rei só nota quem já tem nível de combate ' + q.nivel + '.' : f.includes('fama') ? 'Ajude as cidades. Quando o seu nome chegar ao castelo, o Rei escreve.' : f.includes('tipos') ? 'Falta um segundo tipo de feito: o Rei quer saber quem você é, não só o que você entrega.' : f.includes('descanso') ? 'O Rei deixa você descansar. A próxima carta pode vir ' + (q.livre - now() > 7200000 ? 'em ' + Math.ceil((q.livre - now()) / 3600000) + ' h.' : 'logo.') : 'O seu nome chegou ao castelo. Um mensageiro está a caminho.'; h += '<div class="rk-card"><b>O seu nome no castelo</b><div class="hub-bar"><i style="width:' + pc + '%"></i></div><small>' + Math.min(q.b, q.alvo) + ' de ' + q.alvo + ' de fama' + (q.tipos.length ? ', por ' + q.tipos.map(esc).join(' e ').toLowerCase() : '') + '</small><p>' + t + '</p></div>'; }
        h += '<div class="rk-two"><div><h5>Conhecido em</h5>' + (q.cid.length ? q.cid.map((c) => '<div class="rk-li"><span>' + esc(c[0]) + '</span><b>' + fn(c[1]) + '</b></div>').join('') : '<small>Nenhuma cidade fala de você ainda.</small>') + '<h5>Patente</h5><div class="rk-li"><span>' + esc(q.pat.nome) + '</span><b>♛ ' + q.v + '</b></div>' + (q.pat.prox ? '<small>Mais ' + q.pat.prox.falta + ' para ' + esc(q.pat.prox.nome) + '</small>' : '') + '</div><div><h5>Notícias do reino</h5>' + (q.nov.length ? q.nov.map((n) => '<div class="rk-li n"><span>' + esc(n.x) + (n.f ? ' <i>caçar lá rende fama</i>' : '') + '</span><small>nv ' + n.lv + '</small></div>').join('') : '<small>Tudo calmo por enquanto.</small>') + '</div></div>';
        h += '<details class="rk-det"><summary>O que faz o seu nome crescer (hoje ' + q.hoje + ' de ' + q.teto + ')</summary>' + q.como.filter((c) => c[5] !== 'rei').map((c) => '<div class="rk-li"><span><b>' + esc(c[0]) + '</b> ' + esc(c[1]) + '</span><small>' + c[3] + '/' + c[4] + '</small></div>').join('') + '</details>';
        if (q.h.length) h += '<details class="rk-det"><summary>Missões passadas</summary>' + q.h.map((x) => '<div class="rk-li"><span>' + (x.ok ? '✔ ' : '✖ ') + esc(x.ti) + ' <small>' + quando(x.t) + '</small></span><b>' + (x.ok ? 'nota ' + x.n + (x.fv ? ' ♛' : '') : 'não cumprida') + '</b></div>').join('') + '</details>'; return h;
    }

    /* ============================ LIGAÇÃO ============================ */
    function css() {
        const s = document.createElement('style'); s.id = 'rk-css'; s.textContent = `
        .rk-paper{position:relative;padding:26px 26px 20px;color:#3a2412;background:radial-gradient(circle at 50% 0,#fff3cf,#ecd6a0 70%,#d8b878);border:3px solid #5a3a1a;outline:2px solid #c9a24a;border-radius:4px;box-shadow:0 10px 40px #000b;font-size:.9rem;line-height:1.45;max-height:86vh;overflow:auto;text-align:left}.rk-paper h3{margin:0 0 10px;text-align:center;font:700 1.35rem var(--serif,Georgia,serif);color:#6a1a2a}.rk-paper h4{margin:12px 0 4px;color:#6a1a2a;font-size:.86rem}.rk-top{display:block;text-align:center;font-style:normal;color:#a8741a;font-size:1.5rem;line-height:1}
        .rk-carta{font-family:var(--serif,Georgia,serif);font-size:1rem}.rk-carta p{margin:0 0 8px}.rk-ass{text-align:right;font-style:italic;color:#6a1a2a;padding-right:8px}.rk-at{margin:4px 0 8px;padding-left:22px}.rk-at li{margin:2px 0}.rk-at li.ok{opacity:.6;text-decoration:line-through}.rk-at li.cur{font-weight:700}
        .rk-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.rk-chips span{padding:3px 9px;border-radius:10px;background:#5a3a1a;color:#ffe9b8;font-size:.76rem}.rk-chips .on{background:#8a1f38;color:#ffd24a}.rk-nota{font-size:.82rem;margin:8px 0 12px}.rk-btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:10px}.rk-btns button{cursor:pointer;padding:9px 18px;border-radius:8px;border:2px solid #5a3a1a;background:#e8cf95;color:#3a2412;font:700 .86rem sans-serif}.rk-btns .go{background:linear-gradient(#a82a48,#6a1428);color:#ffe9b8;border-color:#ffd24a}.rk-btns .no{background:none;border-color:#a88a5a;font-weight:400}
        .rk-selo{position:absolute;right:16px;top:14px;width:42px;height:42px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#e0506a,#9a1a34 60%,#5a0c1c);box-shadow:0 2px 5px #0006}.rk-selo:after{content:'♛';position:absolute;inset:0;display:grid;place-items:center;color:#5a0c1c;font-style:normal;font-size:1.2rem}.rk-dito{font-style:italic;font-family:var(--serif,Georgia,serif);border-left:3px solid #a8741a;padding-left:10px}.rk-dito small{display:block;font-style:normal;opacity:.7}
        .rk-big{margin:6px auto 10px;width:92px;height:92px;border-radius:50%;display:grid;place-content:center;text-align:center;border:4px solid #a88a5a;background:#fff6dc}.rk-big b{font:700 2rem/1 var(--serif,Georgia,serif)}.rk-big.fv{border-color:#ffb02e;background:radial-gradient(#fff,#ffe08a);box-shadow:0 0 22px #ffb02e}.rk-row{display:grid;grid-template-columns:1.3fr 1fr 48px;gap:8px;align-items:center;margin:5px 0;font-size:.82rem}.rk-row small{display:block;opacity:.7;font-size:.7rem}.rk-row b{text-align:right}.rk-row b small{display:inline}
        .rk-hp{height:12px;background:#1c0a0a;border:2px solid #0c0404;outline:1px solid #c9912e;overflow:hidden}.rk-hp i{display:block;height:100%;background:linear-gradient(#ff7a3a,#a01818);transition:width .2s}.rk-hp.n{height:8px;background:#c9ae78;border:0}.rk-hp.n i{background:linear-gradient(90deg,#c9912e,#8a1f38)}
        #rk-hud{position:absolute;left:50%;top:104px;transform:translateX(-50%);z-index:59;width:min(380px,64vw);text-align:center;color:#ffe9b8;font:700 14px/1.4 var(--serif,Georgia,serif);text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none}.rk-ln{display:flex;justify-content:space-between;align-items:center;margin-top:3px;font:700 12px sans-serif}.rk-ln em{font:700 16px monospace;color:#ffd24a}.rk-ln em.low{color:#ff6a4a}.rk-g i{display:inline-block;width:11px;height:14px;margin:0 2px;border-radius:3px 3px 5px 5px;background:#2a1414;border:1px solid #8a5a3a}.rk-g .on{background:linear-gradient(#ff8a9a,#c0203a);border-color:#ffd0b0}.rk-r{min-width:92px;text-align:right;color:#c9a07a}.rk-r.a{color:#ffd24a}.rk-r.b{color:#e8c08a}#rk-hud u{display:block;color:#ff8a6a;text-decoration:none}
        #rk-chip{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);z-index:58;padding:9px 20px;border-radius:999px;border:2px solid #ffd24a;background:linear-gradient(#a82a48,#4a0f1f);color:#ffe9b8;font:700 .88rem sans-serif;cursor:pointer;box-shadow:0 3px 14px #000a;max-width:80vw}#rk-chip:hover{filter:brightness(1.2)}html:not(.touch) :is(#rk-hud,#rk-chip){zoom:var(--ui)}html.touch #rk-hud{top:46px;font-size:11px}html.touch .rk-ln{font-size:10px}html.touch #rk-chip{bottom:auto;top:92px;font-size:.74rem;padding:8px 14px}
        .rk-card{border:1px solid #6a4c22;border-radius:10px;padding:9px 11px;margin:6px 0;background:rgba(0,0,0,.25)}.rk-card.on{border-color:#ffd24a;background:linear-gradient(100deg,#4a1220,#3a1c10)}.rk-card p{margin:5px 0;font-size:.8rem;opacity:.9}.rk-card small{font-size:.74rem;opacity:.8}.rk-card .rk-at{font-size:.8rem}.rk-two{display:grid;grid-template-columns:1fr 1.5fr;gap:12px;margin:8px 0}.rk-two h5{margin:6px 0 3px;color:#e8c469;font-size:.8rem}.rk-li{display:flex;justify-content:space-between;gap:8px;font-size:.78rem;padding:3px 0;border-bottom:1px solid rgba(232,196,105,.12)}.rk-li small{opacity:.75;white-space:nowrap}.rk-li i{color:#8fe39f;font-style:normal;font-size:.72rem}.rk-det{margin:6px 0;font-size:.8rem}.rk-det summary{cursor:pointer;color:#e8c469;padding:4px 0}@media(max-width:560px){.rk-two{grid-template-columns:1fr}.rk-paper{padding:20px 16px 14px}}`; document.head.appendChild(s);
    }
    function wire() {
        css(); const F = window.SpellFx, dd = Art.drawDecor; Art.drawDecor = function (g, o, t) { if (o && typeof o.kind === 'string' && o.kind.startsWith('rk_')) { if (o.kind === 'rk_est') drawEst(g, o.x + 1, o.y + 1, performance.now() / 1000); return; } return dd.apply(this, arguments); };
        if (F) { const dg = F.drawGround; F.drawGround = function (g, V0) { dg.apply(this, arguments); if (haz.length && window.RiftArt) { g.save(); try { RiftArt.hazards(g, haz, now(), '#ffb02e'); } catch (e) { } g.restore(); } for (const o of put) if (o.kind === 'rk_pista' && o.map === currentMap) drawPista(g, o.x + 1, o.y + 1, performance.now() / 1000, o.n); }; const fr = F.frame; F.frame = function () { const r = fr.apply(this, arguments); try { if (inGame()) fight(); } catch (e) { console.error('[rei]', e); } return r; }; }
        const oi = window.tryInteract; window.tryInteract = function (t) { if (t && t.rkm) { letter(); return; } return oi.apply(this, arguments); }; const op = window.tryPickupOrInteract; window.tryPickupOrInteract = function () { if (!player.isPerformingAction && chip && chip._a && !modal()) { chip._a(); return; } return op.apply(this, arguments); };
        const or = window.respawnAtVillage; window.respawnAtVillage = function () { const f = mine(); const r = or.apply(this, arguments); if (f) { V.l = []; S0(); act({ a: 'caiu' }); } return r; };
        const sm = window.switchMap; window.switchMap = function () { const r = sm.apply(this, arguments); S0(); return r; };
        setInterval(() => { try { if (!inGame()) return; messenger(); foes(); draw(); if (put.length && gameMaps[put[0].map] && gameMaps[put[0].map].entities.indexOf(put[0]) < 0) marks(); } catch (e) { console.error('[rei]', e); } }, 100);
    }
    window.addEventListener('load', wire);
    window.Rei = { ask, onSync, quest, target, king, html, click, blocks, gole, letter, act, state: () => st, view: () => V, _: { fight: mine, haz: () => haz, goles: () => goles, dica, audience } };
})();
