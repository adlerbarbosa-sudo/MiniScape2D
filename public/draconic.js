/* MiniScape 2D — raça draconiana: o altar (peça dragon_altar do porão do castelo), a ascensão, os efeitos dos itens para a raça e os poderes finais.
   - ASCENSÃO: o servidor faz tudo (dracosrv.js, POST /api/ascend): perícias voltam ao nível 1, as árvores comuns somem, o equipamento vai para o banco. Aqui ficam o aviso, a confirmação (marcar "entendo" e segurar o botão) e a cena.
   - player.draco = { c: cor das escamas } vem do servidor. A aparência é a mesma pessoa com chifres, asas, cauda e escamas (look.dr, desenhado em pixelhum.js).
   - ITENS: podem ser equipados normalmente. Cada peça ganha um efeito dracônico (material e posição definem qual); com 3 peças do mesmo conjunto (ou as 2, se ele só tem 2: Gear.need), o bônus comum do conjunto é trocado por +50% nesses efeitos.
   - Magias e desenhos dos efeitos: dracoskills.js. Árvore: skillnodes.js (TREES.dragon).
   Precisa carregar antes de castles.js (o porão procura CATALOG.DECOR.dragon_altar). */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), TAU = Math.PI * 2, rnd = Math.random;
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fnum = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
    const on = () => typeof player !== 'undefined' && !!player && !!player.draco, col = () => (on() && player.draco.c) || '#ff7a2a';
    const say = (t, c) => { try { setActionText(t, c || '#ffb45a'); } catch (e) { } };
    const SCALES = [['#d0342c', 'Rubi'], ['#2fae6a', 'Jade'], ['#3a78d8', 'Safira'], ['#e0a82a', 'Ouro'], ['#5a5f70', 'Ônix'], ['#9a4ad0', 'Ametista']];

    /* ============================ ALTAR (decoração) ============================ */
    (function () {
        const A = window.Art, C = window.CATALOG; if (!A || !A.D || !C) return; const { ell, poly, rrect, lg, shade, OUT } = A, sin = Math.sin;
        const fire = (g, x, y, t, k, s) => { const q = sin(t * 7 + k) * 1.4 * s; ell(g, x, y - 5 * s, 9 * s, 11 * s, 'rgba(255,120,30,0.20)'); g.beginPath(); g.moveTo(x - 4.6 * s, y); g.quadraticCurveTo(x - 5 * s, y - 8 * s, x + q, y - 16 * s - q); g.quadraticCurveTo(x + 5.6 * s, y - 8 * s, x + 4.6 * s, y); g.closePath(); g.fillStyle = '#f2701d'; g.fill(); ell(g, x + q * 0.3, y - 4.4 * s, 2.6 * s, 5 * s, '#ffd23a', null); ell(g, x, y - 2.6 * s, 1.4 * s, 2.6 * s, '#fffbe0', null); };
        const horn = (g, s) => { g.beginPath(); g.moveTo(75 + s * 34, 96); g.bezierCurveTo(75 + s * 66, 82, 75 + s * 64, 34, 75 + s * 26, 8); g.bezierCurveTo(75 + s * 46, 36, 75 + s * 44, 66, 75 + s * 18, 86); g.closePath(); g.fillStyle = lg(g, 75, 8, 75, 96, [[0, '#f6e8c6'], [0.5, '#cdb488'], [1, '#6f5640']]); g.fill(); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgba(70,46,30,0.55)'; g.lineWidth = 1.6; [[52, 44], [54, 56], [50, 70]].forEach(([dx, y]) => { g.beginPath(); g.moveTo(75 + s * dx, y); g.lineTo(75 + s * (dx - 12), y + 5); g.stroke(); }); };
        const altar = (g, t) => {
            ell(g, 75, 116, 73, 13, 'rgba(0,0,0,0.30)'); rrect(g, 6, 104, 138, 20, 5, lg(g, 0, 104, 0, 124, [[0, '#5e5666'], [1, '#322c3a']]), OUT, 2); rrect(g, 18, 92, 114, 17, 4, lg(g, 0, 92, 0, 109, [[0, '#756c7e'], [1, '#443c4e']]), OUT, 2);
            const lit = 0.55 + 0.45 * sin(t * 2.4); g.fillStyle = 'rgba(255,' + Math.round(110 + lit * 70) + ',40,' + (0.55 + lit * 0.4) + ')'; for (let i = 0; i < 6; i++) { const x = 25 + i * 18; g.fillRect(x, 112, 9, 2.4); g.fillRect(x + (i % 2 ? 0 : 6.6), 108.6, 2.4, 8); }   // runas acesas
            horn(g, -1); horn(g, 1);
            poly(g, [52, 94, 58, 70, 68, 62, 82, 62, 92, 70, 98, 94, 86, 100, 64, 100], lg(g, 0, 62, 0, 100, [[0, '#d8c8a4'], [1, '#8f7a58']]), OUT, 2);   // caveira de dragão
            poly(g, [57, 78, 68, 82, 66, 88, 59, 87], '#1c0f12', OUT, 1); poly(g, [93, 78, 82, 82, 84, 88, 91, 87], '#1c0f12', OUT, 1); ell(g, 63.5, 84, 2.2 + lit * 0.6, 2, '#ffb52e', null); ell(g, 86.5, 84, 2.2 + lit * 0.6, 2, '#ffb52e', null);
            ell(g, 71, 92, 1.5, 2.2, '#3a2820', null); ell(g, 79, 92, 1.5, 2.2, '#3a2820', null); for (let i = 0; i < 5; i++) poly(g, [60 + i * 6.6, 99, 64 + i * 6.6, 99, 62 + i * 6.6, 105], '#fff4d8', OUT, 0.8);
            const by = 40 + sin(t * 1.7) * 3, p = 1 + 0.08 * sin(t * 5); ell(g, 75, by, 25 * p, 25 * p, 'rgba(255,90,30,0.13)', null); ell(g, 75, by, 18 * p, 18 * p, 'rgba(255,130,40,0.22)', null);   // coração de dragão
            g.beginPath(); g.moveTo(75, by + 14); g.bezierCurveTo(58, by + 3, 60, by - 12, 70, by - 11); g.quadraticCurveTo(75, by - 10, 75, by - 6); g.quadraticCurveTo(76, by - 13, 82, by - 11); g.bezierCurveTo(92, by - 8, 91, by + 4, 75, by + 14); g.closePath(); g.fillStyle = lg(g, 60, by - 12, 88, by + 14, [[0, '#ffcf5a'], [0.45, '#e8481e'], [1, '#7a1420']]); g.fill(); g.strokeStyle = OUT; g.lineWidth = 2; g.stroke();
            g.strokeStyle = '#ffe680'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(70, by - 4); g.lineTo(74, by + 1); g.lineTo(71, by + 6); g.moveTo(80, by - 5); g.lineTo(78, by + 2); g.lineTo(82, by + 5); g.stroke();
            [[14, 0], [136, 2]].forEach(([x, k]) => { rrect(g, x - 5, 86, 10, 22, 2, shade('#5e5666', -0.1), OUT, 1.6); poly(g, [x - 10, 78, x + 10, 78, x + 7, 88, x - 7, 88], '#8a6a3a', OUT, 1.6); fire(g, x, 80, t, k, 1); });
        };
        C.DECOR.dragon_altar = { name: 'Altar do Sangue Antigo', w: 150, h: 130, solid: true, foot: [0.05, 0.72, 0.95, 0.96], light: [0.32, 170] }; A.D.dragon_altar = altar; altar._live = true;
        if (window.PX && PX.liveDecor) PX.liveDecor('dragon_altar', 2.6, 12); else (window._townLive = window._townLive || []).push(['dragon_altar', 2.6, 12]);
    })();
    const isAltar = (o) => !!o && o.type === 'decor' && (o.ascend === 1 || o.kind === 'dragon_altar');
    const front = (o) => [o.x + (o.w || 150) / 2, o.y + (o.h || 130) + 22]; let goal = null;
    function approach(o) { const p = front(o); try { rangedTarget = null; } catch (e) { } if (Math.hypot(player.x - p[0], player.y - p[1]) < 95) { openAltar(); return; } goal = o; player.pendingAutoAction = null; player.isPerformingAction = false; player.destX = p[0]; player.destY = p[1]; }

    /* ============================ EFEITOS DOS ITENS ============================ */
    /* v = valor por nível de poder da peça (1 a 5) */
    const EFF = {
        hpRegen: [[6, 10, 16, 24, 34], '+{v} de vida a cada 10 s'], mpRegen: [[3, 5, 8, 11, 15], '+{v} de mana a cada 10 s'], dr: [[1, 1.5, 2, 2.5, 3], '{v}% a menos de dano sofrido'], crit: [[1, 2, 3, 4, 5], '+{v}% de chance de crítico'],
        critDmg: [[4, 6, 9, 12, 15], '+{v}% de dano crítico'], thorns: [[6, 9, 13, 17, 22], 'devolve {v}% do dano a quem bate em você'], luck: [[3, 5, 7, 9, 12], '+{v}% de sorte nos drops'], moveSpd: [[1, 2, 3, 4, 5], '+{v}% de velocidade'],
        atkSpd: [[1, 2, 3, 4, 5], '+{v}% de velocidade de ataque'], brt: [[3, 5, 8, 11, 15], '+{v}% de dano de fogo dracônico'], lifesteal: [[0.5, 1, 1.5, 2, 2.5], '{v}% de roubo de vida'], mpc: [[2, 3, 4, 5, 7], 'habilidades custam {v}% menos mana'],
        cdr: [[1, 2, 3, 4, 5], '-{v}% de recarga'], burn: [[6, 9, 12, 16, 20], 'golpes queimam: {v}% do dano em 3 s'], spellDmg: [[1, 2, 3, 4, 6], '+{v} de dano mágico']
    };
    const MAT = { bronze: ['hpRegen', 'Bronze Morno'], iron: ['dr', 'Ferro Vivo'], steel: ['thorns', 'Aço Espinhoso'], gold: ['luck', 'Cobiça'], mithril: ['atkSpd', 'Mithril Leve'], dragonscale: ['brt', 'Escama Irmã'], leather: ['moveSpd', 'Couro Curtido em Brasa'], studded: ['crit', 'Rebites Quentes'], wolf: ['critDmg', 'Instinto do Lobo'], ranger: ['crit', 'Olho da Mata'], dragonhide: ['lifesteal', 'Pele Irmã'], apprentice: ['mpRegen', 'Fio de Mana'], adept: ['mpc', 'Trama Antiga'], mystic: ['mpc', 'Véu de Eras'], arcane: ['cdr', 'Tempo Dobrado'] };
    const NAMED = [[/kharzul/i, 'brt', 'Eco de Kharzul', 2], [/hrimgar/i, 'burn', 'Gelo que Queima', 2], [/sahr-kal/i, 'spellDmg', 'Sol Engolido', 2], [/silvaluz/i, 'atkSpd', 'Vento da Mata', 2], [/baldur/i, 'thorns', 'Cento e Doze Marcas', 2], [/zarthul/i, 'brt', 'Páginas em Chamas', 2], [/eclipse/i, 'lifesteal', 'Fome do Eclipse', 2], [/estrelas/i, 'mpc', 'Mapa dos Céus', 2], [/serpente/i, 'crit', 'Prima Distante', 2], [/fundador/i, 'luck', 'Ferro que Virou Ouro', 2], [/mímic|mimic/i, 'critDmg', 'Fome Mímica', 1.2], [/swift|velocidade/i, 'moveSpd', 'Vento nas Asas'], [/fury|fúria/i, 'critDmg', 'Raiva Antiga'], [/vigor/i, 'hpRegen', 'Sangue que Ferve'], [/focus|foco/i, 'mpc', 'Mente Fria'], [/blood|sangue/i, 'lifesteal', 'Sede'], [/haste|pressa/i, 'atkSpd', 'Garra Veloz'], [/ward|proteção/i, 'dr', 'Couraça Rúnica'], [/time|tempo/i, 'cdr', 'Areia de Dragão'], [/soul|alma/i, 'mpRegen', 'Alma Acesa'], [/gold|ouro|aldric/i, 'luck', 'Cobiça']];
    const SLOT = { head: ['spellDmg', 'Coroa de Chifres'], body: ['dr', 'Peito de Escamas'], weapon: ['burn', 'Fio em Brasa'], shield: ['thorns', 'Espinhos'], amulet: ['mpRegen', 'Coração Aceso'], ring: ['crit', 'Olho de Fenda'], ammo: ['burn', 'Ponta em Brasa'] };
    const slotOf = (it) => { const d = (typeof itemDB !== 'undefined' && itemDB[it.name]) || {}; const s = it.slot || d.slot || (it.tool || d.tool ? 'weapon' : null); return SLOT[s] ? s : null; };
    const setOf = (it) => { try { return (window.Gear && Gear.setOf(it)) || it.set || null; } catch (e) { return null; } };
    function power(it) {   // 1 a 5: pelo nível pedido e pela força da peça
        let L = 1; try { const r = window.Stats && Stats.reqOf(it); if (r) L = r.lvl; } catch (e) { } const b = Math.max(it.bonusDmg || 0, (it.defBonus || 0) * 1.4);
        return Math.max(L >= 40 ? 5 : L >= 30 ? 4 : L >= 20 ? 3 : L >= 10 ? 2 : 1, b >= 14 ? 5 : b >= 10 ? 4 : b >= 7 ? 3 : b >= 4 ? 2 : 1);
    }
    /* lista de [atributo, valor, nome do efeito] de uma peça */
    function passives(it, slot) {
        if (!it || !it.name) return []; slot = slot || slotOf(it); if (!slot) return []; const p = power(it) - 1, out = [], add = (k, n, m) => out.push([k, Math.round(EFF[k][0][p] * (m || 1) * 10) / 10, n]);
        const nm = NAMED.find((q) => q[0].test(it.name)), s = setOf(it), m = MAT[s]; if (nm && (slot === 'amulet' || slot === 'ring' || nm[3])) add(nm[1], nm[2], nm[3]); else if (m) add(m[0], m[1]); else add(SLOT[slot][0], SLOT[slot][1]);
        if (slot === 'weapon' && out[0][0] !== 'burn') add('burn', SLOT.weapon[1]);
        return out;
    }
    let ipC = null, ipT = 0;
    function itemBonus() {   // soma dos efeitos dracônicos equipados
        const n = performance.now(); if (ipC && n - ipT < 120) return ipC; const o = {}; ipC = o; ipT = n; if (!on() || !player.equipment) return o;
        const eq = player.equipment, cnt = {}; for (const s of ['head', 'body', 'weapon', 'shield']) { const k = eq[s] && setOf(eq[s]); if (k) cnt[k] = (cnt[k] || 0) + 1; }
        for (const s of Object.keys(SLOT)) { const it = eq[s]; if (!it) continue; const mul = cnt[setOf(it)] >= (window.Gear ? Gear.need(setOf(it)) : 3) ? 1.5 : 1; for (const [k, v] of passives(it, s)) o[k] = (o[k] || 0) + v * mul; }
        return o;
    }
    const own = (k) => { const S = window.SkillTree && SkillTree.api.S; return (itemBonus()[k] || 0) + ((S && S[k]) || 0); };   // item + árvore
    const fireMul = () => 1 + own('brt') / 100;
    let wise = 0;   // Olho do Sábio: até este quadro as magias custam metade
    const manaMul = () => { const S = SkillTree.api.S; return (1 - Math.min(60, own('mpc')) / 100) * (wise > S.frame ? 0.5 : 1); };
    /* garras: de mãos vazias valem uma arma comum do nível, e melhoram com o nó Garras Vivas */
    const claw = () => { if (!on() || (player.equipment && player.equipment.weapon)) return 0; const L = player.stats.skills.combat.level; return Balance.typRating(L) * (0.85 + 0.05 * (window.SkillTree ? SkillTree.rankOf('d_garras') : 0)); };

    function tip(it) {
        const slot = slotOf(it); if (!slot) return ''; const l = passives(it, slot); if (!l.length) return '';
        return '<div class="tt-stat" style="color:#ff9a4a;margin-top:3px">Efeito dracônico</div>' + l.map(([k, v, n]) => '<div class="tt-stat" style="color:#ffc07a">' + esc(n) + ': ' + esc(EFF[k][1].replace('{v}', fnum(v))) + '</div>').join('') + (MAT[setOf(it)] ? '<div class="tt-stat" style="color:#c89a6a">' + (window.Gear ? Gear.need(setOf(it)) : 3) + ' peças do conjunto: efeitos dracônicos 50% maiores</div>' : '');
    }

    /* ============================ QUEIMADURA ============================ */
    const burns = [];
    function burn(t, total, sk) {   // dano de fogo ao longo de 3 s (renova se já estiver queimando com menos força)
        if (!t || !(total >= 1)) return; const b = burns.find((x) => x.t === t), S = SkillTree.api.S, tick = Math.max(1, Math.round(total / 3)); if (b) { b.left = 3; b.d = Math.max(b.d, tick); b.sk = sk; return; }
        if (burns.length < 12) burns.push({ t, left: 3, d: tick, sk, next: S.frame + 60 });
    }

    /* ============================ PODERES FINAIS (capstones) ============================ */
    const FIST_MP = 4;
    function capPre(t, w, st, pj, spellMp) {   // mesmo contrato de capPre em skilltree.js
        const A = SkillTree.api, half = (id, v) => (A.prOn(id) ? Math.max(1, Math.round(v / 2)) : v);
        if (w && w.tool === 'magic' && A.capOn('d_eras_cap')) {
            let sp = null; try { sp = spellbookDB.find((x) => x.id === player.activeSpell); } catch (e) { } if (!sp || sp.basic || player.stats.skills.magic.level < sp.lvl) return undefined;
            const cost = half('d_eras_cap', Math.max(2, Math.round(spellMp(sp) * 0.6 * manaMul()))), req = sp.req || {};
            if (st.mp >= cost) { const n = pj(); A.S.noRune = req; return () => { A.S.noRune = null; if (pj() > n) { A.mana(-cost); const l = A.aoe(A.ex(t), A.ey(t), 120, 6, false).filter((o) => o !== t); if (l[0]) { const d = A.sdmg('magic', 0.45 * (A.prOn('d_eras_cap') ? 2 : 1)); const p = A.shoot({ col: col(), r: 4, sp: 7, tgt: l[0], maxDist: 600, life: 100, walls: true }); p.onHit = (q, o) => { A.hit(o, d, 'magic', '', 0); play('d_faisca', { x: A.ex(o), y: A.ey(o), c: col() }); }; } } }; }
            if (Object.keys(req).every((k) => getInvCount(k) >= req[k])) A.noteOnce('ec', 'Sem mana: usando as runas.'); return undefined;
        }
        if ((!w || (w.tool !== 'ranged' && w.tool !== 'magic')) && A.capOn('d_chama_cap')) {
            const c = half('d_chama_cap', FIST_MP); if (st.mp < c) { A.noteOnce('cc', 'Sem mana: os punhos esfriaram.'); return undefined; }
            return () => { if (!(player.attackCooldown > 0) || player.stats.mp < c) return; A.mana(-c); const x = A.ex(t), y = A.ey(t), d = A.sdmg('combat', 0.35 * fireMul() * (A.prOn('d_chama_cap') ? 2 : 1)); play('d_punho', { x, y, c: col(), net: true }); const l = A.aoe(x, y, 58, 4, false).slice(); for (let i = 0; i < l.length; i++) { A.hit(l[i], d, 'combat', 'none', 2 + i); burn(l[i], d * 0.6, 'combat'); } };
        }
        return undefined;
    }
    function capLines(id) {
        const pr = window.SkillTree && SkillTree.prOn(id);
        return id === 'd_chama_cap' ? ['Ligado: cada golpe corpo a corpo explode em fogo (×0,35 do dano) em até 4 inimigos perto do alvo e os deixa queimando.', 'Funciona com as garras e com armas corpo a corpo.', 'Custo: ' + (pr ? FIST_MP / 2 : FIST_MP) + ' de mana por golpe. Sem mana, os punhos esfriam e você luta normalmente.']
            : ['Ligado: as magias com runas deixam de gastá-las e uma faísca salta para um segundo inimigo (×0,45 do dano).', 'Custo: 2 a 7 de mana por magia, conforme a magia.', 'Com pouca mana, volta a usar runas; sem runas, usa o Dardo Arcano.'];
    }
    const play = (n, o) => { try { if (window.SpellFx) SpellFx.play(n, o); } catch (e) { } };

    /* ============================ FORMA DE DRAGÃO (desenho) ============================ */
    const forms = Object.create(null), wk = Object.create(null);   // nome -> até quando (outros jogadores)
    function setForm(name, ms, c) { forms[name] = { until: performance.now() + ms, c }; }
    const formOf = (item) => { if (item.isMain) { const S = window.SkillTree && SkillTree.api.S, b = S && S.pl === player && S.buffs.find((x) => x.id === 'd_forma' && x.until > S.frame); return b ? { c: col() } : null; } const f = forms[item.name]; return f && f.until > performance.now() ? f : null; };
    function drawForm(ctx, item, T) {   // devolve true quando desenhou o dragão no lugar do personagem
        const f = formOf(item); if (!f || !window.PX || !PX.Mob) return false; const k = item.name, q = wk[k] || (wk[k] = { x: item.px, y: item.py, w: 0, face: 1 }), dx = item.px - q.x, dy = item.py - q.y, sp = Math.hypot(dx, dy); q.x = item.px; q.y = item.py; if (Math.abs(dx) > 0.1) q.face = dx > 0 ? 1 : -1; else if (item.op.facing && item.op.facing.x) q.face = item.op.facing.x; { const a = aims[item.isMain ? '' : k]; if (a && a.until > performance.now()) q.face = a.f; } if (sp < 60) q.w += sp * 0.09;
        if (PX.DragonForm) return drawNew(ctx, item, T, f, q, sp);   // o desenho antigo fica só de reserva
        const an = item.op.actionAnim | 0, fr = PX.Mob.frame('dragon', { view: 'side', w: sp > 0.1 ? Math.floor(q.w) : -1, run: sp > 3, act: an > 0 ? Math.max(1, Math.min(10, Math.round((15 - an) / 1.5))) : 0, c1: f.c, c2: '#f2d9a0', t: T }); if (!fr) return false; const U = 1.5, x = item.px, y = item.py + 6;
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y, 40, 11, 0, 0, TAU); ctx.fill(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(q.face < 0 ? -U : U, U); ctx.drawImage(fr.cv, -fr.fx, -fr.fy); ctx.restore();
        ctx.save(); ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.fillStyle = '#ffb45a'; ctx.strokeText(item.name, x, y - 84); ctx.fillText(item.name, x, y - 84); ctx.restore(); return true;
    }

    /* o Ancião de dragonforms.js: 1 pixel da arte = 2 do mundo. No chão a passada anda junto com o terreno; correndo ele dá uma corridinha, pula, abre as asas e voa até ficar parado um bom tempo (PX.DragonAir) */
    const FORMA = 'anciao', breath = Object.create(null), WALK_PX = 44, RUN_PX = 104, BREATH_MS = 1050;
    const riding = (name) => { try { return !!window.Pets && (name ? !!Pets.mountOf({ name, isMain: false }) : Pets.isMounted() || Pets.isPetMounted()); } catch (e) { return false; } };
    const inForm = (name) => { if (!window.PX || !PX.DragonForm) return false; if (name) { const f = forms[name]; return !!f && f.until > performance.now() && !riding(name); } return !!formOf({ isMain: true }) && !riding(); };
    const skyOf = (key) => { const q = wk[key]; return q && q.sky && performance.now() - (q.sky.t || 0) < 400 ? q.sky : null; };
    const skyNet = () => { const s = inForm() && skyOf(mainKey); return s ? s.net | 0 : 0; };   // vai para os outros jogadores junto com a posição
    /* A BOCA: tudo o que se lança na forma de dragão sai daqui, com a boca aberta. Só o desenho: mira, alcance, tempo e dano seguem o personagem, como sempre.
       name = null para o próprio jogador, ou o nome de outro. O ponto vem do quadro que está na tela (dragonforms.js, mouth), então vale parado, andando e voando. */
    const OPEN_MS = 35, SPIT_MS = 340, spits = Object.create(null), aims = Object.create(null);
    const aim = (k, dx, ms) => { if (Math.abs(dx) > 6) aims[k] = { f: dx < 0 ? -1 : 1, until: performance.now() + ms }; };   // olha para o alvo enquanto ataca, mesmo andando para o outro lado
    function breathe(name, dx) { const k = name || ''; breath[k] = performance.now(); aim(k, dx, BREATH_MS); }   // sopro: puxa o ar e solta
    function spit(name, dx, ms) { const k = name || ''; spits[k] = { t: performance.now(), ms: ms || SPIT_MS }; aim(k, dx, ms || SPIT_MS); }   // cuspe: a boca abre na hora
    const posOf = (name) => { if (!name) return [(typeof renderPX === 'number' && renderPX) || player.x, (typeof renderPY === 'number' && renderPY) || player.y]; const p = typeof otherPlayers !== 'undefined' && otherPlayers[name]; return p ? [p.displayX !== undefined ? p.displayX : p.x, p.displayY !== undefined ? p.displayY : p.y] : null; };
    const place = (face, alt, mo) => [(face < 0 ? -2 : 2) * mo[0], 8 - alt + 2 * mo[1]];
    function openMouth(k, q) {   // acabou de cuspir e a tela ainda mostra a boca fechada: usa o quadro de boca aberta que vem agora
        const st = spits[k], now = performance.now(); if (!st || !q || !q.sky || q.open >= st.t || now - st.t > 150 || (breath[k] && now - breath[k] < 800)) return null; const a = aims[k], s = q.sky, air = s.ph === 'air';
        const fr = s.ph === 'air' || s.ph === 'ground' ? PX.DragonForm.frame(FORMA, { mode: air ? 'airatk' : 'atk', f: air ? q.mf : 0.6, r: air ? q.mr : 0, a: 1, c1: q.c1 }) : null; return fr && fr.mouth ? place(a && a.until > now ? a.f : q.face, q.alt, fr.mouth) : null;
    }
    function mouthAt(name) {   // boca agora, no mundo
        const p = posOf(name), q = wk[name || mainKey]; if (!p) return null; const m = openMouth(name || '', q) || (q && q.mouth && performance.now() - q.mT < 300 ? q.mouth : [(q && q.face < 0 ? -1 : 1) * 112, -70]); let x = p[0] + m[0], y = p[1] + m[1];
        if (name && window.Tilt && Tilt.on()) {   // câmera inclinada: os efeitos são desenhados na profundidade de quem joga, e o dragão do outro jogador na dele
            const S = Tilt.S, me = posOf(null)[1], a = Tilt.proj(S.cx - S.off.x, p[1]), b = Tilt.proj(S.cx - S.off.x, me), k = a.f / b.f, c = S.cx - S.off.x; x = c + (x - c) * k; y = me + (a.y + (y - p[1]) * a.f - b.y) / b.f;
        }
        return { x, y };
    }
    /* projétil lançado na forma: guarda de quem é a boca (p.dg). fly(p, ...) diz onde desenhar: nasce na boca e encontra o caminho de verdade no alvo. null = a boca ainda está abrindo */
    const hue = (name) => (name && forms[name] && forms[name].c) || col();   // cor das escamas de quem lançou
    function launch(name, tx, ty, blend) {
        if (!inForm(name)) return null; const p = posOf(name); spit(name, p ? tx - p[0] : 0); if (p && !blend && Math.hypot(tx - p[0], ty - p[1]) < 95) Draco.near(name, tx, ty);   // alvo colado: o tiro acerta antes de a boca abrir, então uma labareda curta liga a boca ao alvo
        return { n: name || null, t: performance.now(), b: blend || 0, m: 0, x0: 0, y0: 0, ox: 0, oy: 0, u: 0, a: 0, q: { x: 0, y: 0, a: 0 } }; }
    function fly(p, tx, ty, near, vx, vy) {   // tx, ty: alvo (near = a que distância dele o acerto conta). Tiro reto: sem alvo, com a direção vx, vy
        const g = p.dg; if (!g.m) { if (performance.now() - g.t < OPEN_MS) return null; const m = mouthAt(g.n) || p; g.m = 1; g.x0 = p.x; g.y0 = p.y; g.ox = m.x - p.x; g.oy = m.y - p.y; if (window.SpellFx) SpellFx.F.fire(m.x, m.y, { n: 4, r: 5, s: 2.6, c: hue(g.n) }); }
        const run = Math.hypot(p.x - g.x0, p.y - g.y0), to = tx !== undefined, b = g.b || 160, left = to ? Math.max(0, Math.hypot(tx - p.x, ty - p.y) - (near || 0)) : Math.max(0, b - run); g.u = Math.max(g.u, run + left > 0 ? run / (run + left) : 1);
        const k = 1 - g.u, r = g.q; r.x = p.x + g.ox * k; r.y = p.y + g.oy * k; if (to) { if (Math.hypot(tx - r.x, ty - r.y) > 8) g.a = Math.atan2(ty - r.y, tx - r.x); } else { const v = Math.hypot(vx, vy) || 1; g.a = Math.atan2(vy / v - (k > 0 ? g.oy / b : 0), vx / v - (k > 0 ? g.ox / b : 0)); } r.a = g.a; return r;
    }
    function reach(x, y, a, L) {   // tiro reto: distância até o primeiro inimigo na linha, para o desenho já estar no caminho certo quando acertar
        let b = Math.min(160, L || 160); try { const A = SkillTree.api, c = Math.cos(a), s = Math.sin(a); for (const o of A.enemies()) { if (!A.alive(o)) continue; const dx = A.ex(o) - x, dy = A.ey(o) - y, d = dx * c + dy * s; if (d > 0 && d < b && Math.abs(dy * c - dx * s) < A.er(o) + 14) b = d; } } catch (e) { } return Math.max(40, b);
    }
    let mainKey = '';
    function drawNew(ctx, item, T, f, q, sp) {
        const now = performance.now(), k = item.isMain ? '' : item.name, an = item.op.actionAnim | 0, b0 = now - (breath[k] || -1e9), st = spits[k], sb = st ? now - st.t : 1e9, sg = !!st && sb < st.ms && !(b0 < 800), b = sg ? 1e9 : b0, R = window.Pets && Pets._P && Pets._P.others[item.name], A = PX.DragonAir, x = Math.round(item.px), y = Math.round(item.py + 8), U = 2; if (item.isMain) mainKey = item.name;
        if (sp > 0.1 && sp < 60) q.mvT = now; const mv = now - (q.mvT || -1e9) < 130, run = item.isMain ? !!(window.Stats && Stats.running) : !!(R && R.rn) || sp > 4.6;   // telas rápidas desenham quadros sem passo no meio: não pode piscar para parado
        if (!q.sky || now - (q.sky.t || 0) > 400) q.sky = { }; const S = q.sky, dt = S.t ? Math.min(0.1, (now - S.t) / 1000) : 0, act = b < BREATH_MS || sg || an > 0; if (sp < 60) q.d = (q.d || 0) + Math.min(sp / (run ? RUN_PX : WALK_PX), dt * (run ? 3 : 2.6));   // quem acabou de se transformar começa no chão
        A.step(S, { mv, run, act, air: item.isMain ? undefined : (R && R.fl) | 0, flap: [0.7, 0.9, 1.2] });
        if (S.ev) { if (S.ev !== 'land' && window.Art && Art.puff) { const n = S.ev === 'jump' ? 9 : 7; for (const s of [-1, 0, 1]) Art.puff(x + s * 26, y - 2, 'rgba(205,195,170,', n, 6, 0.6); } S.ev = null; }
        const fa = b < BREATH_MS ? (b < 170 ? 0.3 + b / 170 * 0.2 : b < 850 ? 0.5 + (b - 170) / 680 * 0.29 : 0.8 + (b - 850) / 200 * 0.19) : sg ? (sb < 28 ? 0.45 : sb < st.ms - 110 ? 0.5 + 0.29 * (sb - 28) / (st.ms - 138) : 0.8 + 0.19 * (sb - st.ms + 110) / 110) : Math.max(0, 15 - an) / 15.01, m = A.mode(S, { mv, run, d: q.d, t: T });
        if (act && S.ph === 'ground') { m.mode = 'atk'; m.f = fa; } else if (act && S.ph === 'air') { m.mode = 'airatk'; m.a = fa < 0.35 ? -fa / 0.35 : fa < 0.5 ? -1 + 2 * (fa - 0.35) / 0.15 : fa < 0.8 ? 1 : (1 - fa) / 0.2; } else if (m.mode === 'run') m.mode = 'gal';
        const fr = PX.DragonForm.frame(FORMA, { mode: m.mode, f: m.f, r: m.r, a: m.a, c1: f.c }), alt = Math.round((S.alt || 0) / U) * U, sh = act && fa >= 0.5 && fa < 0.8; q.mouth = place(q.face, alt, fr.mouth || [60, -39]); q.mT = now; q.alt = alt; q.mf = m.f; q.mr = m.r; q.c1 = f.c; if (sh) q.open = now; const w = 58 - 12 * alt / A.AIR.ALT;
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = 'rgba(0,0,0,.30)'; ctx.beginPath(); ctx.ellipse(x, y - 1, w, w * 0.225, 0, 0, TAU); ctx.fill(); ctx.translate(x, y - alt); ctx.scale(q.face < 0 ? -U : U, U); ctx.drawImage(fr.cv, -fr.fx, -fr.fy); ctx.restore();
        ctx.save(); ctx.font = 'bold 12px Arial'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.fillStyle = '#ffb45a'; ctx.strokeText(item.name, x, y + 22); ctx.fillText(item.name, x, y + 22); ctx.restore(); if (window.Fala) Fala.mark(ctx, item.name, x + (q.face < 0 ? -62 : 62), y - alt - 180); return true;
    }

    /* salto: o boneco sai do chão por alguns instantes (nome null = o próprio jogador) */
    const leaps = Object.create(null);
    function leap(name, ms, h) { leaps[name === null || name === undefined ? '' : name] = { t: performance.now(), ms, h: h || 70 }; }
    function wrap(ctx, item, T, body) {   // chamado pelo desenho do jogador em index.html
        if (drawForm(ctx, item, T)) return; const k = item.isMain ? '' : item.name, l = leaps[k]; if (!l) return body(); const u = (performance.now() - l.t) / l.ms; if (u >= 1) { delete leaps[k]; return body(); }
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(item.px, item.py + 4, 13, 5, 0, 0, TAU); ctx.fill(); ctx.translate(0, -Math.round(Math.sin(u * Math.PI) * l.h)); try { body(); } finally { ctx.restore(); }
    }

    /* ============================ JANELA DO ALTAR ============================ */
    let ov = null, pick = SCALES[0][0], view = 0, hold = 0, holdT = 0, raf = 0, sending = false, vault = null;
    const CSS = `#dc-ov{position:fixed;inset:0;z-index:100050;display:none;align-items:center;justify-content:center;background:rgba(10,4,6,.78);padding:12px;box-sizing:border-box;font-variant-ligatures:none}#dc-ov.on{display:flex}
#dc-win{width:min(900px,100%);max-height:100%;overflow:auto;background:linear-gradient(#2b1a14,#1a0f0d);border:3px solid #8a4a26;box-shadow:0 0 0 2px #120806,0 18px 60px rgba(0,0,0,.7);color:#f0dcc0;font-size:14px;line-height:1.45}
#dc-win h3{margin:0;font-size:20px;color:#ffc07a}#dc-win .hd{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:2px solid #5a2e1a;background:#351d14}#dc-win .hd div{flex:1}#dc-win .hd small{color:#c8a585;font-size:13px}#dc-win .x{background:none;border:2px solid #6a3a22;color:#f0dcc0;width:34px;height:34px;font-size:20px;cursor:pointer}
#dc-win .bd{display:grid;grid-template-columns:250px 1fr;gap:16px;padding:16px}#dc-win .pv{background:radial-gradient(#5a2c1c,#1d0f0c 75%);border:2px solid #6a3a22;height:230px;position:relative}#dc-win canvas{width:100%;height:100%;display:block;image-rendering:pixelated}
#dc-win .sw{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}#dc-win .sw button{display:flex;align-items:center;gap:6px;padding:6px;background:#2b1a14;border:2px solid #5a3422;color:#f0dcc0;font-size:13px;cursor:pointer}#dc-win .sw button.on{border-color:#ffc07a;background:#4a2818}#dc-win .sw i{width:16px;height:16px;flex:none;border:1px solid #120806}
#dc-win .cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}#dc-win .bx{border:2px solid #5a3422;background:#22130f;padding:10px 12px}#dc-win .bx h4{margin:0 0 6px;font-size:15px}#dc-win .bx ul{margin:0;padding-left:18px}#dc-win .bx li{margin:3px 0}#dc-win .lose{border-color:#8a2e26}#dc-win .lose h4{color:#ff8a78}#dc-win .keep h4{color:#9fd88a}#dc-win .gain{margin-top:12px;border-color:#a8641e}#dc-win .gain h4{color:#ffc07a}
#dc-win .paths{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#dc-win .paths div{display:flex;flex-direction:column;gap:3px}#dc-win .paths img{width:36px;height:36px;image-rendering:pixelated}#dc-win .paths b{color:#ffdca8}
#dc-win .ft{padding:12px 16px 16px;border-top:2px solid #5a2e1a;display:flex;flex-wrap:wrap;gap:12px;align-items:center}#dc-win .ft label{flex:1 1 320px;display:flex;gap:10px;align-items:flex-start;cursor:pointer}#dc-win .ft input{width:20px;height:20px;flex:none;margin:0}#dc-win .bt{padding:11px 16px;border:2px solid #6a3a22;background:#3a2218;color:#f0dcc0;font-size:14px;cursor:pointer}
#dc-go{position:relative;overflow:hidden;min-width:230px;padding:11px 16px;border:2px solid #ffb45a;background:#7a2416;color:#fff2dc;font-size:15px;font-weight:bold;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}#dc-go span{position:relative;z-index:1}#dc-go::before{content:'';position:absolute;inset:0;background:#e8701e;transform:scaleX(var(--p,0));transform-origin:left}#dc-go:disabled{opacity:.45;cursor:not-allowed}
#dc-win .er{flex-basis:100%;color:#ff9a88;margin:0}#dc-flash{position:fixed;inset:0;z-index:100060;pointer-events:none;background:#fff3d0;opacity:0}
@media(max-width:760px){#dc-win .bd{grid-template-columns:1fr}#dc-win .cols,#dc-win .paths{grid-template-columns:1fr}#dc-win .pv{height:170px}}`;
    function build() {
        if (ov) return; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); ov = document.createElement('div'); ov.id = 'dc-ov'; document.body.appendChild(ov); const fl = document.createElement('div'); fl.id = 'dc-flash'; document.body.appendChild(fl);
        ov.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (e.target === ov || (b && b.dataset.d === 'x')) return closeAltar(); if (!b) return; if (b.dataset.d === 'c') { pick = b.dataset.c; render(); } else if (b.dataset.d === 'tree') { closeAltar(); SkillTree.open('dragon'); } else if (b.dataset.d === 'undo') undo(); });
        ov.addEventListener('change', (e) => { if (e.target.id === 'dc-ok') $('dc-go').disabled = !e.target.checked || sending; });
        ov.addEventListener('pointerdown', (e) => { const b = e.target.closest('#dc-go'); if (b && !b.disabled) { e.preventDefault(); hold = performance.now(); } }); for (const n of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(n, () => { hold = 0; });
        ov.addEventListener('keydown', (e) => { if (e.target.id === 'dc-go' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat && !e.target.disabled) hold = performance.now(); } e.stopPropagation(); if (e.key === 'Escape') closeAltar(); }); ov.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') hold = 0; });
    }
    const HOLD = 2500;
    function loop() {
        if (!ov || !ov.classList.contains('on')) { raf = 0; return; } raf = requestAnimationFrame(loop); const c = $('dc-cv'), t = performance.now();
        if (c) { const w = c.clientWidth * 2, h = c.clientHeight * 2; if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false; const s = Math.max(2, Math.floor(Math.min(c.width / 100, c.height / 66))) , L = Object.assign({}, player.look || Art.defaultLook(), { dr: pick }), v = ['front', 'side', 'back', 'side'][Math.floor(t / 1600) % 4]; try { Art.drawLook(g, Math.round(c.width / 2), Math.round(c.height * 0.88), L, v, { scale: s, mv: 1, ph: t / 260, flip: Math.floor(t / 1600) % 4 === 3 }); } catch (e) { } }
        const b = $('dc-go'); if (b) { const p = hold ? Math.min(1, (t - hold) / HOLD) : 0; b.style.setProperty('--p', p); if (p >= 1 && !sending) { hold = 0; ascend(); } }
    }
    function lostHtml() {
        const s = player.stats.skills, names = { combat: 'Combate', ranged: 'Arquearia', magic: 'Magia', defence: 'Defesa', hp: 'Vitalidade' }, tot = Object.keys(s).reduce((a, k) => a + (s[k].level || 1), 0), sp = SkillNodes.TREE_IDS.reduce((a, t) => a + SkillNodes.spentOf((player.skillTree && player.skillTree.pts && player.skillTree.pts[t]) || {}), 0);
        return '<li><b>Todas as perícias voltam ao nível 1</b>, de combate e de ofício. Sua soma hoje é ' + tot + '.</li><li>' + Object.keys(names).filter((k) => s[k]).map((k) => names[k] + ' ' + s[k].level).join(', ') + ': tudo vira 1.</li><li>As árvores de <b>Guerreiro, Arqueiro e Mago</b>, para sempre' + (sp ? ' (' + sp + (sp === 1 ? ' ponto gasto)' : ' pontos gastos)') : '') + '.</li>';
    }
    function render(err) {
        const T = SkillNodes.TREES.dragon, adm = typeof userRole !== 'undefined' && userRole === 'admin', done = on(), keep = $('dc-ok') && $('dc-ok').checked, icon = (k) => '<img src="' + Icons.skillUrl(k) + '" alt="">';
        const head = '<div class="hd">' + icon('dragon').replace('<img', '<img style="width:44px;height:44px;image-rendering:pixelated"') + '<div><h3>' + (done ? 'O sangue antigo reconhece você' : 'Altar do Sangue Antigo') + '</h3><small>' + (done ? 'Você já é um draconiano.' : 'Um coração de dragão ainda bate aqui. Ele pode bater no seu lugar.') + '</small></div><button type="button" class="x" data-d="x" aria-label="Fechar">×</button></div>';
        const paths = '<div class="paths"><div>' + icon('claw') + '<b>' + T.branches[0] + '</b>Pugilista. Luta de mãos vazias com garras que crescem com você, avança pelo ar e cai como meteoro.</div><div>' + icon('breath') + '<b>' + T.branches[1] + '</b>Com qualquer arma: sopro de fogo, escamas, rugido e, no fim, a forma de dragão.</div><div>' + icon('dragoneye') + '<b>' + T.branches[2] + '</b>Mago de magias antigas que gasta bem menos mana e chama meteoros.</div></div>';
        let h = head + '<div class="bd"><div><div class="pv"><canvas id="dc-cv"></canvas></div>' + (done ? '' : '<div class="sw">' + SCALES.map((s) => '<button type="button" data-d="c" data-c="' + s[0] + '" class="' + (s[0] === pick ? 'on' : '') + '"><i style="background:' + s[0] + '"></i>' + s[1] + '</button>').join('') + '</div><p style="margin:8px 0 0;color:#c8a585;font-size:13px">Você continua com seu rosto, cabelo e roupas. A cor também pinta o seu fogo.</p>') + '</div><div>';
        if (!done) h += '<div class="cols"><div class="bx lose"><h4>O que você perde</h4><ul>' + lostHtml() + '</ul></div><div class="bx keep"><h4>O que fica com você</h4><ul><li>Itens, moedas e banco. O que estiver equipado vai para o banco.</li><li>Missões, favores do rei e acesso ao porão.</li><li>Pets, montarias, casa e estrelas de Prestígio.</li></ul></div></div>';
        h += '<div class="bx gain"><h4>' + (done ? 'Seus caminhos' : 'O que você ganha: a Árvore Draconiana') + '</h4>' + paths + '<p style="margin:10px 0 0">Você equipa os mesmos itens, mas cada um ganha um <b>efeito dracônico</b> diferente. Veja na dica do item.</p></div></div></div>';
        if (done) h += '<div class="ft"><button type="button" class="bt" data-d="tree">Abrir a Árvore Draconiana</button>' + (adm ? '<button type="button" class="bt" data-d="undo">Admin: voltar ao que era antes</button>' : '') + '<p class="er">' + esc(err || '') + '</p></div>';
        else h += '<div class="ft"><label><input type="checkbox" id="dc-ok"' + (keep ? ' checked' : '') + '><span>Entendo que meu personagem <b>volta ao nível 1</b> e que <b>não dá para desfazer</b>.</span></label><button type="button" class="bt" data-d="x">Agora não</button><button type="button" id="dc-go"' + (keep && !sending ? '' : ' disabled') + '><span>' + (sending ? 'O coração desperta...' : 'Segure para ascender') + '</span></button><p class="er" role="alert">' + esc(err || '') + '</p></div>';
        ov.innerHTML = '<div id="dc-win" role="dialog" aria-modal="true" aria-label="Altar do Sangue Antigo">' + h + '</div>'; if (done) pick = col();
    }
    function openAltar() {
        goal = null; if (typeof isOfflineMode !== 'undefined' && isOfflineMode) return say('O altar só responde com o jogo conectado.');
        const adm = typeof userRole !== 'undefined' && userRole === 'admin'; if (!on() && !adm && !(window.RoyalFavor && RoyalFavor.hasVault && RoyalFavor.hasVault())) return say('O altar não responde. Só quem recebeu o favor do rei pode ascender.');
        build(); sending = false; try { releaseKeys(); } catch (e) { } if (on()) pick = col(); render(); ov.classList.add('on'); player.destX = player.x; player.destY = player.y; if (!raf) raf = requestAnimationFrame(loop); try { Sfx.play('enchant'); } catch (e) { }
    }
    function closeAltar() { if (sending) return; hold = 0; if (ov) { ov.classList.remove('on'); ov.innerHTML = ''; } }
    const isOpen = () => !!ov && ov.classList.contains('on');

    /* ============================ ASCENDER ============================ */
    let working = false;
    async function ascend() {
        if (sending) return; sending = true; working = true; render(); let r = null;
        try { await saveDataLogic(true); r = await api('/ascend', { c: pick }); } catch (e) { r = null; }
        if (!r || !r.ok) { sending = working = false; render((r && r.error) || 'O altar não respondeu. Seu personagem não mudou; tente de novo.'); return; }
        sending = false; closeAltar(); scene(r.playerData);
    }
    async function undo() {
        if (sending) return; sending = true; working = true; let r = null; try { await saveDataLogic(true); r = await api('/ascend/undo', {}); } catch (e) { }
        sending = working = false; if (!r || !r.ok) { render((r && r.error) || 'Não deu certo. Tente de novo.'); return; } closeAltar(); apply(r.playerData); say('Você voltou à sua raça anterior.', '#9fd88a');
    }
    function scene(pd) {   // a cena: chamas sobem, o clarão troca o personagem e o rugido encerra
        const c = pick, x = player.x, y = player.y, f = $('dc-flash'), lock = setInterval(() => { player.destX = player.x; player.destY = player.y; }, 50); play('d_ascend', { x, y, c, net: true }); try { Sfx.play('fire'); } catch (e) { }
        setTimeout(() => { f.style.transition = 'opacity .35s'; f.style.opacity = '0.92'; try { Sfx.play('thunder'); } catch (e) { } }, 1900);
        setTimeout(() => { try { apply(pd); } catch (e) { console.error('draconic', e); location.reload(); } working = false; }, 2320);
        setTimeout(() => { f.style.transition = 'opacity 1.1s'; f.style.opacity = '0'; clearInterval(lock); play('d_rugido', { x: player.x, y: player.y, r: 170, c, net: true }); sound('rugido'); say('Você é um draconiano. Seu caminho recomeça do nível 1.', '#ffb45a'); }, 2500);
        setTimeout(() => { if (on()) SkillTree.open('dragon'); }, 4600);
    }
    function adopt(sp) {   // marca, raça e aparência vindas do servidor
        if (!sp) return; const was = on(); if (sp.draco) player.draco = sp.draco; else delete player.draco; if (sp.race) player.race = sp.race; if (sp.look) player.look = Art.cleanLook(sp.look) || player.look;
        if (was !== on()) { player.stats = sp.stats; player.skillTree = sp.skillTree; player.activeSpell = sp.activeSpell || player.activeSpell; SkillTree.reload(); }
    }
    function apply(sp) {
        player.inventory = sp.inventory || []; player.bank = sp.bank || []; player.chest = sp.chest || []; player.equipment = Object.assign({ head: null, body: null, weapon: null, shield: null, ammo: null, amulet: null, ring: null }, sp.equipment); player.irev = sp.irev | 0; adopt(sp); ipC = null;
        try { mergeStacks(player.inventory); mergeStacks(player.bank); mergeStacks(player.chest); Stats.invalidate(); } catch (e) { } updateUI(); try { if (window.Bank && Bank.isOpen()) Bank.render(); } catch (e) { } saveDataLogic(true);
    }

    /* ============================ SONS ============================ */
    function sound(n) {
        const s = window.Sfx; if (!s) return; if (!s.def.d_rugido) Object.assign(s.def, {
            d_rugido: () => { s.noise(1.3, 'lowpass', 900, 3, 0.5, { sweepTo: 160 }); s.tone(150, 1.1, 'sawtooth', 0.22, { to: 48 }); s.tone(97, 1.3, 'square', 0.12, { to: 38, delay: 0.05 }); },
            d_sopro: () => { s.noise(0.95, 'bandpass', 420, 0.8, 0.42, { sweepTo: 1500 }); s.noise(0.8, 'lowpass', 300, 1, 0.3, { sweepTo: 120 }); }, d_garra: () => { s.noise(0.09, 'highpass', 2600, 1, 0.24, { sweepTo: 900 }); s.tone(320, 0.07, 'sawtooth', 0.07, { to: 120 }); },
            d_queda: () => { s.tone(120, 0.5, 'sine', 0.5, { to: 30 }); s.noise(0.55, 'lowpass', 700, 1, 0.5, { sweepTo: 90 }); }, d_asa: () => { s.noise(0.28, 'bandpass', 300, 1.2, 0.35, { sweepTo: 900 }); }
        }); s.play('d_' + n);
    }

    /* ============================ GANCHOS ============================ */
    let hpAcc = 0, mpAcc = 0;
    function tick() {
        if (typeof player === 'undefined' || !player || !player.stats) return; const A = SkillTree.api, S = A.S;
        if (goal) { const p = front(goal); if (Math.hypot(player.destX - p[0], player.destY - p[1]) > 60 && Math.hypot(player.x - player.destX, player.y - player.destY) > 4) goal = null; else if (Math.hypot(player.x - p[0], player.y - p[1]) < 70) openAltar(); }
        if (!on() || S.pl !== player) return;
        for (let i = burns.length - 1; i >= 0; i--) { const b = burns[i]; if (!A.alive(b.t)) { burns.splice(i, 1); continue; } if (S.frame % 9 === 0 && window.SpellFx) SpellFx.F.fire(A.ex(b.t), b.t.y + (b.t.h || 30) * 0.8, { n: 1, r: 9, s: 2, c: col() }); if (S.frame >= b.next) { b.next = S.frame + 60; A.hit(b.t, b.d, b.sk, 'none', 0); if (--b.left <= 0) burns.splice(i, 1); } }
        if (S.frame % 60 === 0 && player.stats.hp > 0) { const o = itemBonus(); hpAcc += (o.hpRegen || 0) / 10; mpAcc += (o.mpRegen || 0) / 10 + (wise > S.frame ? player.stats.maxMp * 0.05 : 0); if (hpAcc >= 1 && player.stats.hp < player.stats.maxHp) A.heal(Math.floor(hpAcc)); if (mpAcc >= 1) A.mana(Math.floor(mpAcc)); hpAcc %= 1; mpAcc %= 1; }
    }
    function wire() {
        if (!window.Stats || !window.SkillTree) return; const A = SkillTree.api;
        Stats.addSource('draconic', () => (on() ? itemBonus() : null));
        const ot = Stats.tick; Stats.tick = function () { const r = ot.apply(this, arguments); try { tick(); } catch (e) { console.error('draconic', e); } return r; };
        const oh = Stats.tipHtml; Stats.tipHtml = function (it) { let h = oh.apply(this, arguments); try { if (on() && it) h += tip(it); } catch (e) { } return h; };
        const or = Stats.reduce; Stats.reduce = function (d) { const v = or.apply(this, arguments); try { const th = on() && d > 0 ? itemBonus().thorns : 0; if (th) { const o = A.aoe(player.x, player.y, 70, 1, false)[0]; if (o) A.hit(o, Math.max(1, d * th / 100), 'combat', 'none', 1); } } catch (e) { } return v; };
        const oa = window.applyDamage; window.applyDamage = function (t, dmg, sT) { const r = oa.apply(this, arguments); try { if (on() && dmg > 0 && !A.S.inSkill) { const b = itemBonus().burn; if (b && A.alive(t)) burn(t, dmg * b / 100, sT); } } catch (e) { } return r; };
        const oi = window.tryInteract; window.tryInteract = function (t) {
            if (isAltar(t)) { openAltar(); return; } const foe = on() && t && t.type === 'enemy' && !(player.attackCooldown > 0) && inForm(), w = foe && player.equipment && player.equipment.weapon, hand = foe && !(w && (w.tool === 'magic' || w.tool === 'ranged')), r = oi.apply(this, arguments);
            if (hand && player.attackCooldown > 0) play('d_bafo', { x: player.x, y: player.y, tx: A.ex(t), ty: A.ey(t), c: col(), net: true }); return r;   // golpe corpo a corpo na forma de dragão: uma labareda curta da boca até o alvo
        };
    }
    window.addEventListener('load', () => setTimeout(wire, 80));
    window.Draco = { on, col, claw, manaMul, fireMul, own, burn, capPre, capLines, adopt, apply, inForm, riding, breathe, spit, mouthAt, hue, launch, fly, reach, OPEN_MS, skyNet, _wk: () => skyOf(mainKey), isAltar, approach, openAltar, closeAltar, isOpen, busy: () => working, passives, itemBonus, tip, setForm, wrap, leap, sound, setWise: (f) => { wise = f; }, isWise: () => wise > SkillTree.api.S.frame, SCALES, _ascend: ascend, _pick: (c) => { pick = c; } };
})();
