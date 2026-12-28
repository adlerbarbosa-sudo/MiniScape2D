/* ============================================================
   MiniScape 2D - ORAÇÕES: a perícia Oração vira força na luta
   • Oito orações por nível (tabela e regras em oracaodata.js), uma ligada por vez. As de luta acordam no primeiro golpe e dormem 5 s depois do último: a Fé só gasta lutando.
     A Luz do Caminho vale o tempo todo em que está ligada.
   • FÉ: volta rezando na frente de uma igreja (ou com um padre) e enterrando ossos. Oferecer ossos na igreja dá o dobro de XP; Ossos de Dragão enterrados enchem a Fé.
   • Lutar com uma oração ligada também dá XP de Oração.
   • Tecla Y ou o botão da vela: escolhas rápidas (1 a 8). Aba Perícias: a janela com todas.
   • O servidor confere nível, Fé máxima e a recarga do Milagre (OracaoData.clean em server.js) e só repassa aos outros a oração que o nível permite (campo pr do sync).
   • Não é a bênção das ninfas (ninfas.js), que vem de oferenda, dura 1h30 e soma com as orações. O teto de redução de dano (50%) vale para tudo junto.
   ============================================================ */
(function () {
    'use strict';
    const D = window.OracaoData; if (!D) return; const L = D.LIST, $ = (id) => document.getElementById(id), now = () => performance.now(), hyp = Math.hypot, TAU = Math.PI * 2;
    const ready = () => typeof player !== 'undefined' && !!player && !!player.stats && !!player.stats.skills && typeof currentUser !== 'undefined' && !!currentUser;
    const level = () => { const s = player.stats.skills.prayer; return s ? s.level : 1; }, max = () => D.maxFe(level());
    const say = (t, c) => { try { setActionText(t, c || '#ffe9a8'); } catch (e) { } }, pt = (v) => String(v).replace('.', ',');
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const api = () => window.SkillTree && SkillTree.api, touch = () => !!(window.Mobile && Mobile.on && Mobile.on()), tt = (n) => (window.TT ? TT(n) : n);

    /* ---------- estado ---------- */
    let wake = 0, wasOn = false, ally = false, xpBank = 0, owner = null, news = false;
    function fe() { if (!player.fe || typeof player.fe !== 'object' || typeof player.fe.v !== 'number') player.fe = { v: max(), on: 0, mi: 0, k: 0 }; return player.fe; }
    const on = () => { const i = fe().on | 0; return i && D.has(i, level()) ? i : 0; }, fighting = () => now() < wake;
    const live = () => { const i = on(); return i && fe().v > 0 && (L[i].always || fighting()) ? i : 0; };   // a oração que está valendo agora
    const song = () => ally && fighting() && live() !== 6;   // canto de alguém do grupo, por perto
    function gain(v) { const f = fe(), b = f.v; f.v = Math.min(max(), Math.max(0, f.v + v)); return f.v - b; }
    const fresh = () => { try { Stats.invalidate(); } catch (e) { } };
    function set(i) {   // liga, troca ou desliga
        if (!ready()) return false; const f = fe(), p = L[i];
        if (!p || f.on === i) { if (!f.on) return false; say(L[f.on].n + ' desligada.', '#c9bfa8'); f.on = 0; fresh(); chime(0); saveDataLogic(); paint(); return true; }
        if (!D.has(i, level())) { say(p.n + ' pede Oração ' + p.lvl + '. Você tem ' + level() + '.', '#e67e22'); return false; }
        if (f.v < 1) { say('Sem Fé. Reze na igreja ou enterre ossos.', '#e67e22'); return false; }
        f.on = i; fresh(); chime(i); say(p.n + (p.always || fighting() ? ' ligada: ' : ' pronta para a luta: ') + p.s.toLowerCase() + '.', p.col); try { Art.burst(player.x, player.y - 14, p.col, 10, 1.2); } catch (e) { } saveDataLogic(); paint(); return true;
    }

    /* ---------- luta ---------- */
    function fight() { const n = now(), slept = n >= wake; wake = n + D.WAKE_MS; if (slept) fresh(); }
    const mimicTop = () => { try { return window.Mimic ? Mimic.topLevel() : 0; } catch (e) { return 0; } };
    function boost(t, d) {   // dano a mais, sem nunca passar do maior golpe que o servidor aceita
        const i = live(), p = L[i]; let k = p && p.dmg ? p.dmg : 0; if (p && p.dark && D.isDark(t.dbKey, npcDB[t.dbKey])) { k += p.dark; if (now() - (t._holy || 0) > 260) { t._holy = now(); try { Art.burst(t.x + (t.w || 30) / 2, t.y + (t.h || 30) * 0.4, '#ffe27a', 5, 1.3); } catch (e) { } } }
        if (song()) k += L[6].dmg; if (!(k > 0)) return d; const s = player.stats.skills, v = d * (1 + k / 100), f = Math.floor(v), r = f + (Math.random() < v - f ? 1 : 0);
        const top = Math.floor(Balance.hitCap(Math.max(s.combat.level, s.ranged.level, s.magic.level), mimicTop()) * 0.9 / (Stats.critChance() > 0 ? Stats.critMul() : 1)); return Math.max(d, Math.min(r, top));
    }
    const canSave = () => { const i = on(), f = fe(); return !!(i && L[i].save) && f.v >= D.SAVE_MIN && Date.now() >= f.mi; };
    function miracle() {
        const f = fe(), p = L[7]; f.v = 0; f.mi = Date.now() + D.SAVE_CD; f.on = 0; player.stats.hp = Math.max(1, Math.round(player.stats.maxHp * p.save)); const A = api();
        try { A.S.invuln = Math.max(A.S.invuln, A.S.frame + D.SAVE_INV * A.FR); A.ring(player.x, player.y + 4, 10, 120, '#fff6d0', 34, 6); A.ring(player.x, player.y + 4, 6, 70, '#ffd24a', 26, 5); A.flash(player.x, player.y - 16, 90, '#fff6d0', 26); } catch (e) { }
        shafts.push({ t: now(), x: player.x, y: player.y, ms: 1600 }); try { addFloatingText(player.x, player.y - 66, 'Milagre!', '#fff6d0'); } catch (e) { } say('Milagre! A luz não deixou você cair.', '#fff6d0'); chime(7, 1); fresh(); saveDataLogic(); paint(); updateUI();
    }
    function sunburst() {
        const A = api(); if (!A) return; const w = player.equipment && player.equipment.weapon, sk = w && w.tool === 'magic' ? 'magic' : w && w.tool === 'ranged' ? 'ranged' : 'combat', l = A.aoe(player.x, player.y, D.SUN_R, D.SUN_MAX, true).slice(); if (!l.length) return;
        A.ring(player.x, player.y + 4, 12, D.SUN_R, '#ffd24a', 30, 5); A.flash(player.x, player.y - 16, 70, '#fff0b0', 16); l.forEach((o, i) => A.hit(o, A.sdmg(sk, L[8].sun), sk, 'none', 4 + i * 3)); try { Sfx.play('magichit', 0.6); } catch (e) { }
    }

    /* ---------- passo a passo (4 vezes por segundo) ---------- */
    let last = 0, healT = 0, manaT = 0, sunT = 0;
    function tick() {
        if (!ready() || !gameLoopStarted) return; if (owner !== player) { owner = player; wake = 0; xpBank = 0; pray = null; }
        const n = now(), dt = Math.min(1.2, last ? (n - last) / 1000 : 0); last = n; const f = fe(), lv = level(); if (f.v > max()) f.v = max();
        if (f.on && !D.has(f.on, lv)) { f.on = 0; fresh(); }
        if (lv < f.k) f.k = lv; if (lv > f.k) unlocked(f, lv);
        const a = near(); if (a !== ally) { ally = a; fresh(); }
        const i = live(), p = L[i], is = !!i; if (is !== wasOn) { wasOn = is; fresh(); }
        if (i && player.stats.hp > 0) {
            const use = Math.min(f.v, p.cost * dt); f.v -= use; if (!p.always) xpBank += use * D.FE_XP;
            if (p.heal && (healT += dt) >= 2) { const s = player.stats, h = Math.min(s.maxHp - s.hp, Math.round(s.maxHp * p.heal / 100 * healT)); healT = 0; if (h > 0) { s.hp += h; try { Fx.dmg(floatingTexts, player.x, player.y - 50, h, 'heal'); } catch (e) { } updateUI(); } }
            if (p.mana && (manaT += dt) >= 1) { const s = player.stats; if (s.mp < s.maxMp) { s.mp = Math.min(s.maxMp, s.mp + s.maxMp * p.mana / 100 * manaT); updateUI(); } manaT = 0; }
            if (p.sun && (sunT += dt) >= D.SUN_S) { sunT = 0; sunburst(); }
            if (f.v <= 0) { f.v = 0; f.on = 0; fresh(); say('A Fé acabou. Reze na igreja ou enterre ossos.', '#e67e22'); chime(0); saveDataLogic(); }
        } else { healT = manaT = 0; sunT = D.SUN_S - 1.5; }
        if (xpBank >= 14 || (xpBank > 2 && !fighting())) { const x = xpBank; xpBank = 0; addXP('prayer', x); }
        paint();
    }
    function near() {   // alguém do grupo cantando por perto
        try { const P = window.Net && Net.state().party; if (!P || !P.members) return false; return P.members.some((m) => { const o = otherPlayers[m.u]; return m.u !== currentUser && o && o.pr === 6 && o.map === netMap() && hyp(o.x - player.x, o.y - player.y) < D.ALLY_R; }); } catch (e) { return false; }
    }
    function unlocked(f, lv) {
        const first = !f.k, got = L.filter((p, i) => i && p.lvl > f.k && p.lvl <= lv); f.k = lv; if (!got.length || (first && lv < L[2].lvl)) return; news = true; const t = touch() ? 'Toque na vela.' : 'Aperte Y.';
        say(first && got.length > 1 ? 'Sua Oração ' + lv + ' já libera ' + got.length + ' orações. ' + t : 'Nova oração: ' + got[got.length - 1].n + '. ' + t, '#ffe08a'); if (!first) { try { addFloatingText(player.x, player.y - 60, got[got.length - 1].n, got[got.length - 1].col); } catch (e) { } chime(lv >= 60 ? 8 : 3); }
    }

    /* ---------- ossos ---------- */
    const bone = (n) => (Object.prototype.hasOwnProperty.call(D.BONES, n) ? D.BONES[n] : null), sumXp = () => Number((player.stats.skills.prayer || {}).xp) || 0;
    const guess = (base) => { const s = player.stats.skills.prayer, B = Balance; return Math.round(base * B.XP_RATE * B.roleXpMul(userRole) * B.earlyMul(s.level) * B.tierScale(s.level) * (player.race === 'human' ? 1.05 : 1)); };
    function bury(n) {
        const b = bone(n); if (!b || !removeInvItem(n, 1)) return false; addXP('prayer', b.xp); const g = Math.round(gain(b.all ? max() : b.fe));
        try { addFloatingText(player.x, player.y - 15, g > 0 ? 'Enterrou: +' + g + ' de Fé' : 'Enterrou', '#ffe9a8'); Art.puff(player.x, player.y + 6, '#8a6a44', b.all ? 12 : 6, 9, 0.6); Art.burst(player.x, player.y, b.all ? '#ffd24a' : '#fff2c8', b.all ? 18 : 6, b.all ? 1.6 : 1); Sfx.play('harvest'); if (b.all) { shafts.push({ t: now(), x: player.x, y: player.y, ms: 900 }); chime(3); } } catch (e) { }
        paint(); saveDataLogic(); return true;
    }
    function offer(n, q) {   // na igreja: o dobro de XP, muitos de uma vez
        const b = bone(n), h = holy(); if (!b || !h) return 0; q = Math.min(q, getInvCount(n), b.max); if (!(q > 0) || !removeInvItem(n, q)) return 0; const x0 = sumXp(), l0 = level();
        for (let i = q; i > 0; i -= 10) addXP('prayer', b.xp * D.CHURCH * Math.min(10, i));   // aos poucos: o impulso de iniciante acompanha o nível que sobe
        const x = sumXp() - x0; shafts.push({ t: now(), x: player.x, y: player.y, ms: 1100 }); chime(5); say('Ossos oferecidos: +' + fmtNum(x) + ' XP de Oração' + (level() > l0 ? ' (nível ' + level() + ')' : '') + '.', '#ffe08a'); saveDataLogic(); updateUI(); return x;
    }

    /* ---------- igreja, padre e reza ---------- */
    const isChurch = (o) => !!o && o.type === 'house' && o.style === 'church' && o.active !== false, isPriest = (o) => !!o && o.type === 'npc' && o.active !== false && !!npcDB[o.dbKey] && npcDB[o.dbKey].species === 'priest' && !/^mor_/.test(o.dbKey);
    const front = (o) => (isChurch(o) ? [o.x + (o.w || 263) / 2, o.y + (o.h || 312) + 18] : [o.x + (o.w || 30) / 2, o.y + (o.h || 46) + 14]);
    const atChurch = (o) => { const p = front(o); return Math.abs(player.x - p[0]) < 62 && player.y > p[1] - 44 && player.y < p[1] + 60; };
    function holy() { const m = gameMaps[currentMap]; if (!m || !m.entities) return null; let pr = null; for (const o of m.entities) { if (isChurch(o) && atChurch(o)) return o; if (!pr && isPriest(o) && hyp(player.x - o.x - (o.w || 30) / 2, player.y - o.y - (o.h || 46) / 2) < 95) pr = o; } return pr; }
    let goal = null, pray = null; const shafts = [];
    function approach(o) { goal = null; rangedTarget = null; player.pendingAutoAction = null; player.isPerformingAction = false; if (atChurch(o)) { open('igreja'); return; } const p = front(o); player.destX = p[0]; player.destY = p[1]; pfKey = ''; goal = { o, x: p[0], y: p[1], m: currentMap }; }
    const riding = () => { try { return !!(window.Pets && (Pets.isMounted() || (Pets.isPetMounted && Pets.isPetMounted()))); } catch (e) { return false; } };
    function kneel() {
        const h = holy(); if (!h) { say('Reze na frente de uma igreja ou perto de um padre.', '#e67e22'); return false; } if (fighting()) { say('Não dá para rezar no meio da luta.', '#e67e22'); return false; } if (fe().v >= max() - 0.05) { say('Sua Fé já está cheia.', '#ffe9a8'); return false; }
        try { if (riding()) { if (Pets.isMounted()) Pets.dismount(); if (Pets.isPetMounted && Pets.isPetMounted()) Pets.dismountPet(); } } catch (e) { }
        player.isPerformingAction = false; player.pendingAutoAction = null; rangedTarget = null; player.destX = player.x; player.destY = player.y; player.facing.x = 0; player.facing.y = -1; closeWin();
        pray = { t: now(), from: fe().v, x: player.x, y: player.y, hp: player.stats.hp, m: currentMap, ms: 4200 }; bell(0.9); say('Rezando...', '#ffe08a'); return true;
    }
    function prayStep() {
        const q = pray, k = Math.min(1, (now() - q.t) / q.ms);
        if (q.m !== currentMap || hyp(player.x - q.x, player.y - q.y) > 3 || hyp(player.destX - q.x, player.destY - q.y) > 3 || player.stats.hp < q.hp || fighting() || player.isPerformingAction) { pray = null; say('Você parou de rezar.', '#c9bfa8'); return; }
        q.hp = player.stats.hp; fe().v = Math.max(fe().v, q.from + (max() - q.from) * k); if (k >= 0.55 && !q.b) { q.b = 1; bell(0.6); }
        if (k >= 1) { pray = null; fe().v = max(); chime(8); say('Fé cheia. Vá em paz.', '#ffe08a'); try { Art.burst(player.x, player.y - 16, '#ffe08a', 20, 1.7); } catch (e) { } saveDataLogic(); paint(); }
    }
    function step() {   // a cada quadro do jogo
        if (!ready()) return; if (pray) prayStep();
        if (goal) { const g = goal; if (g.m !== currentMap || hyp(player.destX - g.x, player.destY - g.y) > 60) goal = null; else if (atChurch(g.o) && hyp(player.x - g.x, player.y - g.y) < 26) { goal = null; player.destX = player.x; player.destY = player.y; open('igreja'); } }
    }
    function nearest() {   // mapa com igreja mais perto na grade do mundo
        const m = gameMaps[currentMap] || {}, L0 = Object.keys(gameMaps).filter((k) => (gameMaps[k].entities || []).some(isChurch)); const d = (k) => { const q = gameMaps[k]; return Number.isFinite(q.gridX) && Number.isFinite(m.gridX) && q.gridX !== null && m.gridX !== null ? Math.abs(q.gridX - m.gridX) + Math.abs(q.gridY - m.gridY) : k === 'lumbridge' ? 50 : 99; };
        return L0.sort((a, b) => d(a) - d(b))[0] || 'lumbridge';
    }
    function lead() { closeWin(); const c = (gameMaps[currentMap].entities || []).filter(isChurch)[0]; if (c) { approach(c); say('Indo até a igreja.'); return; } const k = nearest(); try { Guia.start(k); say('Siga as setas até a igreja de ' + gameMaps[k].name + '.', '#7fd0ff'); } catch (e) { } }

    /* ---------- som ---------- */
    const CH = [[392, 330], [523, 659, 784], [262, 330, 392], [587, 784, 988], [440, 554, 659, 880], [523, 659, 784, 1047], [659, 784, 988, 1175], [523, 784, 1047, 1319, 1568], [523, 659, 784, 1047, 1319]];
    function chime(i, big) { try { if (!Sfx.ready()) return; CH[i].forEach((f, k) => { Sfx.tone(f, big ? 1.6 : 0.55, 'sine', big ? 0.13 : 0.085, { delay: k * (big ? 0.09 : 0.06) }); Sfx.tone(f * 2, big ? 1 : 0.35, 'triangle', big ? 0.035 : 0.02, { delay: k * (big ? 0.09 : 0.06) + 0.02 }); }); } catch (e) { } }
    function bell(v) { try { if (!Sfx.ready()) return; [[196, 2.6, 0.2], [392, 2, 0.11], [471, 1.4, 0.07], [588, 1.1, 0.05], [987, 0.5, 0.03]].forEach((b) => Sfx.tone(b[0], b[1], 'sine', b[2] * v)); } catch (e) { } }

    /* ============================ DESENHO (1 pixel da arte = 2 do mundo) ============================ */
    const PAL = [null, { l: '#ff9a2a', m: '#ffd24a', w: '#fffbe0', b: '#a8875a', c: '#f4e6c0', k: '#5a3a1a' }, { a: '#5a5a64', b: '#8f8f98', c: '#c4c2bc', d: '#4a4a54', w: '#efece4' }, { a: '#1f5a9a', b: '#3a92d8', c: '#7fd0ff', w: '#f0fbff' },
        { w: '#ffffff', s: '#aab6c8', r: '#c8321a', o: '#ff7a1a', y: '#ffd24a', g: '#e6b43a', b: '#7a4a20' }, { a: '#1f7a4a', b: '#38b46a', c: '#7fe89a', w: '#ffffff' }, { g: '#c88af0', y: '#e8c0ff', w: '#ffffff', o: '#8a4ab8' }, { y: '#ffd24a', w: '#ffffff', b: '#c4cce0' }, { y: '#ffd24a', o: '#e08a1a', w: '#fffbe0', r: '#f0a830' }];
    const GL = [null,
        '......l......|.....lml.....|.....lwl.....|....lmwml....|....lwwwl....|....mwwwm....|.....mwm.....|......k......|....bcccb....|....bcwcb....|....bcwcb....|....bcccb....|...bbbbbbb...',
        '.ddddddddddd.|.dcwcccbbbbd.|.dwcacbbbabd.|.dccccabbbbd.|.dccccbbbbad.|.dcaccbbbbbd.|.dccccbabbbd.|..dcccbbbbd..|..dcaabbbbd..|...dccbbbd...|....dcbbd....|.....dbd.....|......d......',
        '......c......|.....ccc.....|.....ccb.....|....cwcbb....|....cccbb....|...cwccbbb...|...cwcccbb...|..cwccccbbb..|..cwccccbbb..|..ccccccbba..|...cccbbba...|....bbbaa....|.............',
        '......w......|.....wws.....|..r..wws..r..|.ro..wws..or.|.roo.wws.oor.|.royowwsoyor.|.royywwsyyor.|..royggggor..|..rogggggor..|...roobooo...|.....obo.....|......b......|.....ggg.....',
        '..ccc...ccb..|.cwwcc.cccbb.|cwwcccccccbbb|cwcccwwwcbbbb|ccccwwwwwbbbb|ccccwwwwwbbba|.cccwwwwwbba.|..cccwwwbba..|...cccbbba...|....ccbba....|.....cba.....|......a......|.............',
        '......g......|.....ggg.....|....gyyyg....|...gywyyyo...|...gwyyyyo...|...gwyyyyo...|..gywyyyyoo..|..gwyyyyyyo..|..gwyyyyyyo..|.gyyyyyyyyoo.|.ooooooooooo.|.....www.....|......w......',
        '....yyyyy....|...y.....y...|....yyyyy....|.............|w....www....w|ww..wwwww..ww|www.wwwww.www|bwwwwwwwwwwwb|.bwwwwwwwwwb.|..bbwwwwwbb..|....bwwwb....|.....bwb.....|......b......',
        '......y......|..y...y...y..|...y.....y...|.....ooo.....|....owyyo....|...owwyyyo...|yy.owyyyyo.yy|...oyyyyro...|....oyyro....|.....ooo.....|...y.....y...|..y...y...y..|......y......'];
    /* faísca que sobe de cada oração */
    const MO = [null, '.y.|ywy|.y.', '.c.|cbb|.b.', '.c.|cwb|.b.', '.o.|oyo|ryr', '.c.|cwc|.c.', '.yy|.y.|yy.', '.w.|wyw|.w.', 'y.y|.w.|y.y'];
    const art = Object.create(null), PXB = () => window.PX && PX.Buf;
    function sprite(rows, P, pad) { const r = rows.split('|'), b = new PX.Buf(r[0].length + pad * 2, r.length + pad * 2); b.map(r, pad, pad, P); if (pad) b.outline(); return b.canvas(); }
    const glyph = (i) => art['g' + i] || (art['g' + i] = sprite(GL[i], PAL[i], 1)), mote = (i) => art['m' + i] || (art['m' + i] = sprite(MO[i], PAL[i], 0));
    const urls = Object.create(null); function icon(i) { if (urls[i]) return urls[i]; const c = document.createElement('canvas'); c.width = c.height = 60; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(glyph(i), 0, 0, 60, 60); return (urls[i] = c.toDataURL()); }
    const RF = 16, RW = 48, RH = 22;   // anel no chão: 16 quadros de uma volta, pintados uma vez
    function ring(i, f) {
        const k = 'r' + i + '.' + f; if (art[k]) return art[k]; const b = new PX.Buf(RW, RH), R = PX.ramp(L[i].col), w = '#fffbe8', cx = RW / 2, cy = RH / 2, n = 96;
        for (let a = 0; a < n * 2; a++) { const t = a / n / 2 * TAU, u = (a / 2 + f * 2) % 32; b.set(cx + Math.cos(t) * 21, cy + Math.sin(t) * 8.6, u < 5 ? w : u < 18 ? R[3] : R[2]); if ((a / 2 + 96 - f * 2) % 32 < 14) b.set(cx + Math.cos(t) * 17, cy + Math.sin(t) * 6.6, R[1]); }
        for (let q = 0; q < 6; q++) { const t = (q + f / RF) / 6 * TAU, x = Math.round(cx + Math.cos(t) * 21), y = Math.round(cy + Math.sin(t) * 8.6); b.set(x, y, w); b.set(x - 1, y, R[3]); b.set(x + 1, y, R[3]); b.set(x, y - 1, R[3]); b.set(x, y + 1, R[3]); }
        return (art[k] = b.canvas());
    }
    function sunArt(f) {   // sol atrás do corpo: raios que giram
        const k = 's' + f; if (art[k]) return art[k]; const b = new PX.Buf(56, 56), c = 28; for (let y = 0; y < 56; y++) for (let x = 0; x < 56; x++) { const dx = x + 0.5 - c, dy = y + 0.5 - c, d = hyp(dx, dy), a = (Math.atan2(dy, dx) / TAU + 1 + f / 8 / 12) % 1 * 12, ray = Math.abs(a % 1 - 0.5); if (d < 14 && d > 11.5) b.set(x, y, '#fff0a0'); else if (d >= 15 && d < 26 - (Math.floor(a) % 2) * 5 && ray < 0.24 - (d - 15) * 0.016) b.set(x, y, d < 19 ? '#ffe27a' : '#ffb83a'); }
        return (art[k] = b.canvas());
    }
    const R2 = (v) => Math.round(v / 2) * 2, put = (g, c, x, y, s) => g.drawImage(c, Math.round(x - c.width * s / 2), Math.round(y - c.height * s / 2), c.width * s, c.height * s);
    /* i: oração; awake: valendo agora (dormindo aparece só o anel, fraco) */
    function under(g, i, x, y, T, awake) {
        const ga = g.globalAlpha, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
        if (awake && i === 8) { g.globalAlpha = ga * (0.62 + 0.12 * Math.sin(T * 3)); put(g, sunArt(Math.floor(T * 6) % 8), x, y - 22, 2); }
        g.globalAlpha = ga * (awake ? 0.92 : 0.34); put(g, ring(i, Math.floor(T * (awake ? 9 : 3)) % RF), x, y + 8, 2); g.globalAlpha = ga; g.imageSmoothingEnabled = sm;
    }
    function over(g, i, x, y, T, awake, tall) {
        const ga = g.globalAlpha, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; const lo = typeof Quality !== 'undefined' && Quality.level === 0;
        if (awake && !lo) {
            const m = mote(i), n = i === 1 ? 5 : 7; for (let k = 0; k < n; k++) { const p = (T * 0.42 + k / n) % 1, a = k * 2.399 + Math.floor(T * 0.42 + k / n) * 1.7, r = 24 + (k % 3) * 5; g.globalAlpha = ga * Math.sin(p * Math.PI) * 0.95; put(g, m, R2(x + Math.cos(a) * r + (i === 6 ? Math.sin(T * 3 + k) * 5 : 0)), R2(y + 8 + Math.sin(a) * 9 - p * (i === 4 ? 66 : 54)), 2); }
            if (i === 2) for (let k = 0; k < 4; k++) { const a = T * 1.5 + k * TAU / 4; if (Math.sin(a) < -0.1) continue; g.globalAlpha = ga; put(g, art.chip || (art.chip = sprite('.cc.|cbbb|bbaa|.aa.', PAL[2], 1)), R2(x + Math.cos(a) * 25), R2(y - 12 + Math.sin(a) * 9), 2); }
        }
        if (awake || i === 7) { g.globalAlpha = ga * (awake ? 1 : 0.6); const by = y - tall - 24 + Math.round(Math.sin(T * 2.4)) * 2; put(g, glyph(i), x, by, awake ? 2 : 1.5); }
        g.globalAlpha = ga; g.imageSmoothingEnabled = sm;
    }
    function beam() {   // luz que desce do alto: estreita em cima, larga no chão, com a borda pontilhada e a poça de luz
        if (art.beam) return art.beam; const W = 46, H = 112, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = Math.abs(x + 0.5 - W / 2), t = y / H, half = 5 + t * 12, fy = (y - (H - 7)) / 6; let v = 0; if (y < H - 7 || (dx / 21) ** 2 + fy * fy < 1) { v = Math.max(0, 1 - dx / half) * Math.min(1, t * 1.7) * (y < H - 7 ? 1 : Math.sqrt(Math.max(0, 1 - fy * fy))); if (fy > -1) v = Math.max(v, (1 - (dx / 21) ** 2 - fy * fy) * 0.55); }
            const q = Math.min(5, Math.floor(v * 5 + (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16)); if (q > 0) { const i = (y * W + x) * 4; im.data[i] = 255; im.data[i + 1] = 214 + q * 6; im.data[i + 2] = 120 + q * 20; im.data[i + 3] = q * 24; }
        }
        g.putImageData(im, 0, 0); return (art.beam = c);
    }
    function shaft(g, x, y, a, T) {   // coluna de luz
        const ga = g.globalAlpha, gc = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.globalAlpha = ga * a * (0.86 + 0.14 * Math.sin(T * 2.6)); const c = beam(); g.drawImage(c, R2(x - c.width), R2(y + 14 - c.height * 2), c.width * 2, c.height * 2); g.imageSmoothingEnabled = sm;
        g.globalCompositeOperation = gc; g.globalAlpha = ga * a; g.fillStyle = '#fff6d0'; for (let k = 0; k < 9; k++) { const p = (T * 0.5 + k * 0.37) % 1; g.fillRect(R2(x + Math.sin(k * 5.1) * 19), R2(y + 4 - p * 150), 2, 4); } g.globalAlpha = ga;
    }
    const headOf = (o) => (o.equipment && o.equipment.head ? 60 : 56) + (o.title ? 14 : 0);
    function queue(q, VW, T) {
        if (!PXB() || !ready()) return; const add = (i, x, y, awake, tall) => { q.push({ type: 'fn', sortY: y + 7.4, fn: (g) => under(g, i, x, y, T, awake) }); q.push({ type: 'fn', sortY: y + 8.6, fn: (g) => over(g, i, x, y, T, awake, tall) }); };
        const X = renderPX || player.x, Y = renderPY || player.y, i = on(); if (i && !pray) add(i, X, Y, !!live(), headOf(player));
        if (pray) { const k = Math.min(1, (now() - pray.t) / 500) * 0.9; q.push({ type: 'fn', sortY: Y + 7.3, fn: (g) => shaft(g, X, Y, k, T) }); }
        for (let k = shafts.length - 1; k >= 0; k--) { const s = shafts[k], u = (now() - s.t) / s.ms; if (u >= 1) { shafts.splice(k, 1); continue; } q.push({ type: 'fn', sortY: s.y + 7.3, fn: (g) => shaft(g, s.x, s.y, Math.min(1, (1 - u) * 1.6), T) }); }
        if (typeof otherPlayers !== 'undefined') for (const u in otherPlayers) { const o = otherPlayers[u]; if (!o || !o.pr) continue; const x = o.displayX !== undefined ? o.displayX : o.x, y = o.displayY !== undefined ? o.displayY : o.y; if (x < VW.x - 60 || x > VW.x + VW.w + 60 || y < VW.y - 60 || y > VW.y + VW.h + 120) continue; if (o.pr === D.PRAY) q.push({ type: 'fn', sortY: y + 7.3, fn: (g) => shaft(g, x, y, 0.85, T) }); else if (L[o.pr]) add(o.pr, x, y, true, headOf(o)); }
    }
    function lights(glow) {   // env.js: quem ilumina a noite
        if (!ready()) return; const one = (i, x, y) => { if (i === 1) { glow(x, y - 14, 235, 'rgba(255,226,150,0.85)', 0.62); glow(x, y - 14, 120, 'rgba(255,240,200,0.8)', 0.3); } else if (i === D.PRAY) glow(x, y - 30, 150, 'rgba(255,226,150,0.85)', 0.7); else if (i) glow(x, y - 10, 80, 'rgba(255,220,150,0.8)', 0.34); };
        one(pray ? D.PRAY : live(), renderPX || player.x, renderPY || player.y); for (const u in otherPlayers) { const o = otherPlayers[u]; if (o && o.pr) one(o.pr, o.displayX !== undefined ? o.displayX : o.x, o.displayY !== undefined ? o.displayY : o.y); }
    }
    const KNEEL = { view: 'back', face: 1, sit: 3, sink: 4, lift: 0, up: 0 };
    function pose(item) {   // de joelhos, de frente para a igreja
        if (!(item.isMain ? pray : item.op.pr === D.PRAY)) return null; const eq = item.op.equipment || {}, eqs = { weapon: null, shield: null, body: eq.body || null, head: eq.head || null };
        return { skip: true, draw: (c, x, y, T, name) => Art.drawPlayer(c, x, y, { x: 0, y: -1 }, 0, eqs, name, item.isMain, { title: item.op.title || '', emote: item.op._em || null, look: item.op.look || null, seat: KNEEL }) };
    }

    /* ============================ TELA ============================ */
    const CSS = `#or-orb{position:relative;order:-1;flex:none;align-self:center;width:60px;height:60px;padding:0;border-radius:50%;border:3px solid var(--gold-0,#c9a24a);box-shadow:0 0 0 2px #1b1109,0 4px 12px rgba(0,0,0,.5);background:#1a1108;overflow:visible;cursor:pointer;font-family:inherit;touch-action:manipulation}
#or-orb .f{position:absolute;inset:3px;border-radius:50%;overflow:hidden;background:#24170b}#or-orb .f i{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#ffe48a,#c07a14);transition:height .25s linear}
#or-orb img{position:absolute;left:50%;top:44%;width:30px;height:30px;margin:-15px 0 0 -15px;image-rendering:pixelated;filter:drop-shadow(0 0 1px #000)}#or-orb b{position:absolute;left:50%;bottom:-7px;transform:translateX(-50%);padding:0 6px;border-radius:7px;background:#1b1109;border:1px solid var(--gold-0,#c9a24a);color:#ffe9a8;font-size:13px;line-height:17px;white-space:nowrap}
#or-orb u{position:absolute;left:-3px;top:-5px;min-width:18px;height:18px;border-radius:6px;background:#1b1109;border:1px solid var(--gold-0,#c9a24a);color:#f0e2bd;font-size:12px;line-height:17px;text-align:center;text-decoration:none}html.touch #or-orb u{display:none}
#or-orb.on{border-color:var(--c);box-shadow:0 0 0 2px #1b1109,0 0 12px var(--c)}#or-orb.sl img{opacity:.75}#or-orb.low .f i{background:linear-gradient(#ff9a6a,#b0401a)}#or-orb.new{animation:orN 1.1s ease-in-out infinite}@keyframes orN{50%{box-shadow:0 0 0 2px #1b1109,0 0 20px 5px #ffe08a}}
html.touch #or-orb{position:absolute;z-index:102;width:50px;height:50px;order:0}html.touch #or-orb img{width:26px;height:26px;margin:-13px 0 0 -13px}html.touch body.m-drawer #or-orb,html.touch body.m-drawer #or-pick{display:none!important}
#or-pick{position:absolute;z-index:140;display:none;box-sizing:border-box;padding:10px;border-radius:12px;background:linear-gradient(rgba(58,38,20,.97),rgba(24,15,8,.97));border:2px solid var(--gold-0,#c9a24a);box-shadow:0 0 0 2px #1b1109,0 8px 24px rgba(0,0,0,.6);color:#f0e2bd;font-size:15px;line-height:1.3}#or-pick.on{display:block}html:not(.touch) #or-pick{zoom:var(--ui)}
#or-pick .r{display:flex;gap:6px}#or-pick .p{position:relative;width:54px;height:54px;padding:0;border-radius:9px;border:2px solid #6a4c22;background:radial-gradient(circle at 50% 35%,#4a3420,#150d06);cursor:pointer;touch-action:manipulation;font-family:inherit}#or-pick .p img{width:36px;height:36px;image-rendering:pixelated;display:block;margin:0 auto}#or-pick .p b{position:absolute;left:3px;top:0;font-size:13px;color:#f0e2bd}html.touch #or-pick .p b{display:none}
#or-pick .p.on{border-color:var(--c);box-shadow:0 0 10px var(--c),inset 0 0 0 1px var(--c)}#or-pick .p.no{background:#1a120a}#or-pick .p.no img{filter:grayscale(1) brightness(.55)}#or-pick .p em{position:absolute;left:0;right:0;bottom:0;font-style:normal;font-size:13px;line-height:17px;color:#e8d8b0;background:rgba(0,0,0,.72);border-radius:0 0 7px 7px}#or-pick .t{min-height:40px;margin:8px 2px;max-width:478px}#or-pick .t b{color:#ffe08a}
#or-pick .a{display:flex;gap:8px}#or-pick .a button,.or-b{min-height:36px;padding:5px 14px;border-radius:8px;border:2px solid #6a4c22;background:linear-gradient(#5a3f22,#33220f);color:#f0e2bd;font:inherit;cursor:pointer;touch-action:manipulation}#or-pick .a button{flex:1}
.or-b.go{border-color:#e8c469;background:linear-gradient(#f0cf7c,#b98a2e);color:#2b1a05;font-weight:700;text-shadow:none}.or-b:disabled{opacity:.5;cursor:default}
.or-top{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.or-fe{flex:1;min-width:220px;position:relative;height:28px;border-radius:9px;border:2px solid #c9a24a;background:#1a1108;overflow:hidden}.or-fe i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#ffe48a,#c07a14)}.or-fe span{position:relative;display:block;text-align:center;font-size:15px;line-height:24px;font-weight:700;color:#fff;text-shadow:0 1px 2px #000,0 0 3px #000}
.or-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:10px}.or-c{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border:2px solid #5a4020;border-radius:10px;background:rgba(0,0,0,.28)}.or-c.on{border-color:var(--c);box-shadow:0 0 10px -2px var(--c)}.or-c>img{width:45px;height:45px;flex:none;image-rendering:pixelated}.or-c.no>img{filter:grayscale(1) brightness(.6)}.or-c>div{flex:1;min-width:0;font-size:15px;line-height:1.38}.or-c h4{margin:0 0 2px;font-size:17px;color:var(--c)}.or-c.no h4{color:#b8a98a}.or-c small{display:block;margin-top:4px;font-size:14px;color:#cbbd97}.or-c .or-b{margin-top:7px}
.or-h{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px 14px;margin-bottom:10px;border:2px solid #5a4020;border-radius:10px;background:rgba(0,0,0,.28);font-size:15px}.or-h>div:first-of-type{flex:1;min-width:190px}.or-h b{display:block;font-size:17px;color:#ffe08a}.or-h .bt{display:flex;gap:8px;flex-wrap:wrap}
#or-pn{margin-bottom:10px;font-size:15px}#or-pn h4{margin:0 0 6px}#or-pn button{color:#f0e2bd}
.npc-or{display:block;width:100%;margin:8px 0}
@media(max-height:460px){.or-g{grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:8px}.or-top{margin-bottom:8px}.or-c{padding:7px 9px}#or-pick .t{min-height:38px;margin:6px 2px}#or-pick .p{width:50px;height:50px}}`;
    let orb = null, pick = null, sel = 0, sig = '', tab = 'lista';
    const lit = () => ready() && $('game-wrapper') && $('game-wrapper').style.display !== 'none' && $('login-overlay').style.display === 'none', left = (p) => { const s = fe().v / p.cost; return s >= 90 ? Math.round(s / 60) + ' min' : Math.round(s) + ' s'; };
    function build() {
        if (orb || !$('game-container')) return; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
        orb = document.createElement('button'); orb.type = 'button'; orb.id = 'or-orb'; orb.innerHTML = '<span class="f"><i></i></span><img alt=""><b></b><u>Y</u>'; orb.addEventListener('click', () => { orb.blur(); toggle(); });
        pick = document.createElement('div'); pick.id = 'or-pick'; pick.setAttribute('role', 'dialog'); pick.setAttribute('aria-label', 'Orações'); $('game-container').appendChild(pick);
        pick.addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (!b) return; b.blur(); const k = b.dataset.o; if (k === 'w') { shut(); open('lista'); } else if (k === 'b') { const n = ['Bones', 'Dragon Bones'].find((x) => getInvCount(x) > 0); if (n) bury(n); draw(); } else { sel = +k; set(+k); draw(); } });
        pick.addEventListener('mouseover', (e) => { const b = e.target.closest('.p'); if (b && !touch() && sel !== +b.dataset.o) { sel = +b.dataset.o; text(); } });
        document.addEventListener('pointerdown', (e) => { if (picking() && !pick.contains(e.target) && !orb.contains(e.target)) shut(); }, true);
    }
    const picking = () => !!pick && pick.classList.contains('on');
    function shut() { if (pick) pick.classList.remove('on'); }
    function toggle() { if (picking()) { shut(); return; } if (!lit()) return; news = false; sel = on(); draw(); pick.classList.add('on'); place(); }
    function line(i) { const p = L[i]; if (!p) return 'Escolha uma oração. As de luta acordam no primeiro golpe e só gastam Fé enquanto você luta.'; const ok = D.has(i, level()); return '<b>' + p.n + '</b> ' + (ok ? p.fx + ' Dura ' + left(p) + (p.always ? '.' : ' de luta.') : 'Pede Oração ' + p.lvl + '. Você tem ' + level() + '.'); }
    function text() { const t = pick.querySelector('.t'); if (t) t.innerHTML = line(sel); }
    function draw() {
        const lv = level(), a = on(), nb = getInvCount('Bones'), nd = getInvCount('Dragon Bones'); if (window.Legivel && Legivel.paint) setTimeout(() => { try { Legivel.paint(pick); } catch (e) { } }, 0);
        pick.innerHTML = '<div class="r">' + L.map((p, i) => (p ? '<button type="button" class="p' + (i === a ? ' on' : '') + (D.has(i, lv) ? '' : ' no') + '" data-o="' + i + '" style="--c:' + p.col + '" aria-label="' + p.n + '"><img src="' + icon(i) + '" alt=""><b>' + i + '</b>' + (D.has(i, lv) ? '' : '<em>Nv ' + p.lvl + '</em>') + '</button>' : '')).join('') + '</div><div class="t">' + line(sel) + '</div><div class="a"><button type="button" data-o="b"' + (nb + nd ? '' : ' disabled') + '>' + (nb || !nd ? 'Enterrar osso (' + fmtNum(nb) + ')' : 'Enterrar osso de dragão (' + fmtNum(nd) + ')') + '</button><button type="button" data-o="w">Ver todas</button></div>'; if (picking()) place();
    }
    function place() {   // em cima do botão, sem sair da tela
        const g = $('game-container').getBoundingClientRect(), o = orb.getBoundingClientRect(), z = touch() ? 1 : UIWin.z(), w = pick.offsetWidth * z, x = Math.max(6, Math.min(g.width - w - 6, o.left - g.left + o.width / 2 - w / 2)); pick.style.left = x / z + 'px'; pick.style.bottom = (g.bottom - o.top + 12) / z + 'px';
    }
    function dock() {   // computador: no começo da base da HUD. Celular: à esquerda da barra rápida
        const row = document.querySelector('#hud-dock .hd-row'), h = touch() ? $('game-container') : row; if (!h) return; if (orb.parentNode !== h) h.appendChild(orb);
        if (touch()) { const q = $('qb'), g = $('game-container').getBoundingClientRect(), r = q && q.offsetWidth ? q.getBoundingClientRect() : null; const x = r ? r.left - g.left - 62 : 180; if (orb._x !== x) { orb._x = x; orb.style.left = Math.max(6, x) + 'px'; orb.style.bottom = '12px'; } }
    }
    function paint() {
        if (!orb) build(); if (!orb) return; dock(); const show = lit(); if (orb.hidden !== !show) { orb.hidden = !show; orb.style.display = show ? '' : 'none'; } if (!show) { shut(); return; }
        const f = fe(), i = on(), v = Math.ceil(f.v - 0.001), M = max(), k = [i, live() ? 1 : 0, v, M, news ? 1 : 0].join(); if (k !== sig) {
            sig = k; orb.className = (i ? 'on' : '') + (i && !live() ? ' sl' : '') + (v < M * 0.2 ? ' low' : '') + (news ? ' new' : ''); orb.style.setProperty('--c', i ? L[i].col : '#c9a24a'); orb.querySelector('.f i').style.height = (v / M * 100).toFixed(1) + '%'; const im = orb.querySelector('img'), u = icon(i || 1); if (im.src !== u) im.src = u; im.style.opacity = i ? '' : '.45'; orb.querySelector('b').textContent = v;
            orb.title = 'Fé ' + v + ' de ' + M + (i ? ' · ' + L[i].n : '') + ' (Y)'; orb.setAttribute('aria-label', 'Orações, Fé ' + v + ' de ' + M);
        }
        if (winOpen()) bars(); panel();
    }
    /* janela com todas, e a parte da igreja */
    const winOpen = () => !!$('or-win') && $('custom-modal-overlay').style.display !== 'none';
    function closeWin() { if (winOpen()) closeModal(); }
    function bars() { const b = $('or-febar'); if (!b) return; const v = Math.ceil(fe().v - 0.001), M = max(); if (b._v === v + '/' + M) return; b._v = v + '/' + M; b.firstChild.style.width = (v / M * 100) + '%'; b.lastChild.textContent = 'Fé ' + v + ' de ' + M; }
    function top() { const s = player.stats.skills.prayer, p = Balance.progress(s); return '<div class="or-top"><div class="or-fe" id="or-febar"><i></i><span></span></div><div>Oração nível <b>' + p.level + '</b>' + (p.need ? ', faltam ' + fmtNum(Math.max(0, p.next - p.total)) + ' XP para o ' + (p.level + 1) : '') + '</div></div>'; }
    function listHtml() {
        const lv = level(), a = on(), f = fe(), M = max(); return top() + '<div class="or-g">' + L.map((p, i) => { if (!p) return ''; const ok = D.has(i, lv), wait = p.save ? f.mi - Date.now() : 0, s = M / p.cost;
            return '<div class="or-c' + (i === a ? ' on' : '') + (ok ? '' : ' no') + '" style="--c:' + p.col + '"><img src="' + icon(i) + '" alt=""><div><h4>' + p.n + '</h4>' + p.fx + '<small>Nível ' + p.lvl + ' · gasta ' + pt(p.cost) + ' de Fé por segundo' + (p.always ? '' : ' lutando') + (ok ? ' · com a Fé cheia dura ' + (s >= 90 ? Math.round(s / 60) + ' min' : Math.round(s) + ' s') : '') + '</small>' + (wait > 0 ? '<small>Pode acontecer de novo em ' + Math.ceil(wait / 60000) + ' min.</small>' : '') + (ok ? '<button type="button" class="or-b' + (i === a ? '' : ' go') + '" data-or="' + i + '">' + (i === a ? 'Desligar' : a ? 'Trocar por esta' : 'Ligar') + '</button>' : '') + '</div></div>'; }).join('') + '</div>';
    }
    function churchHtml() {
        const h = holy(), full = fe().v >= max() - 0.05; if (!h) return top() + '<div class="or-h"><div><b>Longe da igreja</b>Rezando na frente de uma igreja, ou com um padre, a Fé enche. Lá os ossos também valem o dobro de XP.</div><div class="bt"><button type="button" class="or-b go" data-or="lead">Ir até uma igreja</button></div></div>' + tips();
        const rows = Object.keys(D.BONES).map((n) => { const b = D.BONES[n], q = getInvCount(n), one = guess(b.xp * D.CHURCH), m = Math.min(q, b.max); return '<div class="or-h">' + (window.Icons ? Icons.html(n, 40) : '') + '<div><b>' + esc(tt(n)) + '</b>Você tem ' + fmtNum(q) + '. Cada um dá cerca de ' + fmtNum(one) + ' XP aqui.</div><div class="bt"><button type="button" class="or-b" data-or="of" data-n="' + n + '" data-q="' + (b.all ? 1 : 10) + '"' + (q ? '' : ' disabled') + '>Oferecer ' + (b.all ? 1 : Math.min(10, q || 10)) + '</button><button type="button" class="or-b go" data-or="of" data-n="' + n + '" data-q="' + b.max + '"' + (q ? '' : ' disabled') + '>' + (q > b.max ? 'Oferecer ' + fmtNum(m) : 'Oferecer todos') + '</button></div></div>'; }).join('');
        return top() + '<div class="or-h"><div><b>' + esc(isChurch(h) ? (h.name && h.name !== 'House' ? h.name : 'Igreja') : h.name || 'Padre') + '</b>' + (full ? 'Sua Fé está cheia.' : 'Ajoelhe por alguns segundos e a Fé enche.') + '</div><div class="bt"><button type="button" class="or-b go" data-or="pray"' + (full ? ' disabled' : '') + '>Rezar</button></div></div>' + rows + tips();
    }
    const tips = () => '<p>Fora daqui, enterrar um osso dá metade do XP e devolve ' + D.BONES.Bones.fe + ' de Fé. Um Osso de Dragão enterrado enche a Fé toda. Lutar com uma oração ligada também dá XP de Oração.</p>';
    function render() { const b = $('or-body'); if (!b) return; const s = b.scrollTop; b.innerHTML = tt(tab === 'igreja' ? churchHtml() : listHtml()); b.scrollTop = s; bars(); if (window.Legivel) try { Legivel.paint(b); } catch (e) { } }
    function open(t) {
        if (!lit()) return; tab = t || 'lista'; news = false; shut(); try { releaseKeys(); } catch (e) { }
        openModal(UIWin.frame({ id: 'or-win', title: 'Orações', icon: 'sun', tabs: [['lista', 'Orações', 'sun'], ['igreja', 'Igreja', 'flag']], cur: tab, attr: 'ot', bodyId: 'or-body', body: '' })); render();
        $('or-win').addEventListener('click', (e) => {
            const n = e.target.closest('[data-ot]'); if (n) { tab = n.dataset.ot; document.querySelectorAll('#or-win [data-ot]').forEach((b) => { b.classList.toggle('on', b === n); b.setAttribute('aria-selected', b === n); }); $('or-body').scrollTop = 0; return render(); }
            const b = e.target.closest('[data-or]'); if (!b) return; const k = b.dataset.or; if (k === 'pray') kneel(); else if (k === 'lead') lead(); else if (k === 'of') { offer(b.dataset.n, +b.dataset.q); render(); } else { set(+k); render(); }
        });
    }
    function panel() {   // cartão na aba Perícias
        const t = $('tab-sk'); if (!t || !t.classList.contains('active-tab')) return; let p = $('or-pn'); if (!p) { p = document.createElement('div'); p.id = 'or-pn'; p.className = 'book-page'; p.addEventListener('click', (e) => { if (e.target.closest('button')) open('lista'); }); const s = $('sk-panel'); t.insertBefore(p, s ? s.nextSibling : t.firstChild); }
        const n = L.filter((q, i) => i && D.has(i, level())).length, k = n + '|' + Math.ceil(fe().v) + '|' + max() + '|' + on(); if (p._k === k) return; p._k = k; p.innerHTML = tt('<h4>Orações</h4><div>' + n + ' de 8 liberadas · Fé ' + Math.ceil(fe().v - 0.001) + ' de ' + max() + '</div><button type="button" class="or-b" style="width:100%;margin-top:7px">Ver orações' + (touch() ? '' : ' (Y)') + '</button>');
    }

    /* ---------- teclado e ganchos ---------- */
    window.addEventListener('keydown', (e) => {
        if (!lit() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || (e.target && e.target.isContentEditable)) return; const k = (e.key || '').toLowerCase();
        if (k === 'y') { if (UIWin.isOpen() && !winOpen()) return; if (winOpen()) closeWin(); else toggle(); e.preventDefault(); return; }
        if (!picking()) return; if (k === 'escape') { shut(); e.stopImmediatePropagation(); e.preventDefault(); } else if (/^[1-8]$/.test(k)) { sel = +k; if (set(+k)) shut(); else draw(); e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    window.addEventListener('load', () => setTimeout(() => {
        build();
        if (window.Stats) {
            Stats.addSource('oracao', () => { if (!ready()) return null; const o = {}, i = live(), a = i && L[i].st; if (a) Object.assign(o, a); if (song()) o.dr = (o.dr || 0) + L[6].st.dr; return o; });
            const ot = Stats.tick; Stats.tick = function () { const r = ot.apply(this, arguments); try { step(); } catch (e) { if (!step._e) { step._e = 1; console.error('[oração]', e); } } return r; };
            const or = Stats.reduce; Stats.reduce = function (d) { if (!ready()) return or.apply(this, arguments); if (d > 0) fight(); const v = or.apply(this, arguments); if (v > 0 && v >= player.stats.hp && player.stats.hp > 0 && canSave()) { miracle(); return 0; } return v; };
        }
        const oa = window.applyDamage; if (typeof oa === 'function') window.applyDamage = function (t, dmg, sT, mh) { if (dmg > 0 && t && t.type === 'enemy' && ready() && !(window.Pets && Pets._P && Pets._P.own)) { fight(); const d = boost(t, dmg); return oa.call(this, t, d, sT, d > dmg ? Math.max(mh || 0, d) : mh); } return oa.apply(this, arguments); };
        const oi = window.tryInteract; window.tryInteract = function (t) { if (isChurch(t)) { player.destX = player.x; player.destY = player.y; open('igreja'); return; } return oi.apply(this, arguments); };
        const os = window.openShop; if (typeof os === 'function') window.openShop = function (n) { const r = os.apply(this, arguments); try { const d = $('npc-dialog'), was = document.querySelector('.npc-or'); if (was) was.remove(); if (d && n && n.species === 'priest' && !/^mor_/.test(n.dbKey || (Object.keys(npcDB).find((k) => npcDB[k] === n)) || '')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'npc-or or-b go'; b.textContent = 'Rezar ou oferecer ossos'; b.onclick = () => open('igreja'); d.insertAdjacentElement('afterend', b); } } catch (e) { } return r; };
        if (window.Stats && Stats.tipHtml) { const oh = Stats.tipHtml; Stats.tipHtml = function (it) { let h = oh.apply(this, arguments); try { const b = it && bone(it.name); if (b) h += '<div class="tt-stat" style="color:#7a5518">Enterrar: cerca de ' + fmtNum(guess(b.xp)) + ' XP de Oração e ' + (b.all ? 'a Fé cheia' : '+' + b.fe + ' de Fé') + '. Na igreja, o dobro de XP.</div>'; } catch (e) { } return h; }; }
        setInterval(() => { try { tick(); } catch (e) { if (!tick._e) { tick._e = 1; console.error('[oração]', e); } } }, 250);
    }, 160));
    window.Oracao = { D, on, live, set, fe, level, max, fighting, bone, bury, offer, isChurch, isPriest, front, atChurch, approach, holy, kneel, praying: () => !!pray, open, toggle, picking, queue, lights, pose, icon, lead, nearest, sync: () => (ready() ? (pray ? D.PRAY : live()) : 0), _: { tick, fight, boost, miracle, canSave, sunburst, set ally(v) { ally = v; }, get ally() { return ally; }, sleep: () => { wake = 0; tick(); } } };
})();
