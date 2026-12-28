/* ============================================================
   MiniScape 2D - NINFAS DA NATUREZA: altares que mudam de lugar pelas florestas e bênçãos em troca de oferendas
   • ALTARES: são 6 ninfas, cada uma numa floresta diferente. A cada 2 horas (PERIOD) todas mudam de floresta e de lugar. Uma delas está sempre na
     Floresta Sombria, perto de Aldeburgo. O sorteio sai do relógio do servidor e do mapa, então todos os jogadores veem o mesmo altar no mesmo lugar.
     Só em floresta (WOODS e nomes com floresta, bosque, selva ou mata): nunca em cidade, e longe de casa, morador, estrada, água, saída e entrada.
   • O altar não faz parte do mundo salvo: entra no mapa em que o jogador está (marca o.nf) e buildWorldCopy() (index.html) o deixa de fora.
   • BÊNÇÃO: player.buffs.ninfa = { v: número da ninfa, until }, guardada e limitada pelo servidor como os outros bônus (cleanFish em server.js).
     Uma por vez: outra ninfa troca a bênção, a mesma ninfa renova. Dura 1h30 de relógio (LASTS), também fora do jogo. Não some ao morrer.
   • Para mudar oferenda ou efeito, mexa em NYMPHS: ask = [item, quantidade]; st = atributos do stats.js; hp/mp = quanto recupera a cada 10 s; xp = % nos ofícios.
   ============================================================ */
(function () {
    'use strict';
    const A = window.NinfaArt, C = window.CATALOG; if (!A || !C || !window.Art) return;
    const $ = (id) => document.getElementById(id), PERIOD = 2 * 3600000, LASTS = 90 * 60000, KIND = 'ninfa_altar', AW = 112, AH = 132, ID0 = 434300;
    const NYMPHS = [null,
        { n: 'Nerina', t: 'Náiade das águas', ask: ['Mana Blossom', 5], mp: 8, st: { cdr: 6 }, bless: 'Bênção da Nascente', fx: ['+8 de mana a cada 10 s', '6% menos recarga nas habilidades'],
            say: ['Ouviu a água te chamar pelo nome? Era eu.', 'Toda fonte guarda um segredo. O meu, eu troco por flores.', 'Chegue mais perto. A água nunca conta duas vezes a mesma história.'],
            lore: 'Quando o sol de Solaris se apagou, os rios correram no escuro por muitos anos. Nerina cantou para eles não esquecerem o caminho do mar.' },
        { n: 'Silvana', t: 'Dríade das árvores', ask: ['Logs', 15], xp: 10, bless: 'Bênção da Raiz', fx: ['+10% de XP em todos os ofícios'],
            say: ['As árvores me avisaram que você vinha. Elas falam muito de você.', 'Traga a lenha que caiu. O que a mata já soltou, eu transformo.', 'Toque o tronco. Sente? É o coração da floresta, e hoje ele bateu mais forte.'],
            lore: 'Silvana nasceu com a primeira árvore, antes dos reis. Ela lembra do nome de cada lenhador que pediu licença antes de cortar.' },
        { n: 'Flora', t: 'Antusa das flores', ask: ['Healing Herb', 8], hp: 20, st: { dr: 3 }, bless: 'Bênção do Jardim', fx: ['+20 de vida a cada 10 s', '3% menos dano sofrido'],
            say: ['Siga as pétalas. Elas só caem para quem eu deixo me achar.', 'Você cheira a estrada e a batalha. Eu tenho um remédio para os dois.', 'Psiu. Se ficar em silêncio, dá para ouvir as flores abrindo.'],
            lore: 'Onde o Abismo toca o chão, nada cresce. Flora anda atrás dele plantando, e por isso nunca fica no mesmo lugar.' },
        { n: 'Brisa', t: 'Aura dos ventos', ask: ['Feather', 15], st: { moveSpd: 10, atkSpd: 4 }, bless: 'Bênção do Vento', fx: ['+10% de velocidade de movimento', '+4% de velocidade de ataque'],
            say: ['Quase não me pega! Mais um instante e eu já era folha voando.', 'Me dê penas, e eu te ensino o que os pássaros não contam.', 'Fui eu quem trouxe você até aqui. Achou que era só o vento?'],
            lore: 'Brisa carregou o último canto dos dragões por cima das montanhas. Às vezes, à noite, ela ainda assobia um pedaço.' },
        { n: 'Petra', t: 'Oréade das pedras', ask: ['Copper Ore', 10], st: { dr: 7 }, bless: 'Bênção da Montanha', fx: ['7% menos dano sofrido'],
            say: ['Pise devagar. Esta pedra dorme há mil anos, e eu também dormia.', 'O musgo só cresce onde há paciência. Você tem paciência, viajante?', 'Devolva à terra um pouco do que tiraram dela, e ela segura os golpes por você.'],
            lore: 'Os altares são mais velhos que o reino. Petra os deixou crescer para as irmãs terem onde descansar, e o musgo esconde o caminho de quem tem pressa.' },
        { n: 'Selene', t: 'Lâmpade do luar', ask: ['Spider Silk', 6], st: { luck: 12, crit: 3 }, bless: 'Bênção do Luar', fx: ['+12% de sorte nos drops', '+3% de chance de crítico'],
            say: ['Os vaga-lumes te trouxeram. Eles só obedecem a mim.', 'Me traga fios de seda, e eu costuro um pouco de sorte na sua sombra.', 'Nem toda escuridão é o Abismo. A minha tem estrelas.'],
            lore: 'Na noite do Primeiro Eclipse, Selene acendeu os vaga-lumes um a um, para os viajantes não se perderem. Eles nunca mais se apagaram.' }
    ];
    /* ---------- quem está onde ---------- */
    const WOODS = ['floresta', 'trilha_elfica', 'silvaluz', 'clareira_fadas', 'mangue', 'selva_jade', 'bosque_morto', 'floresta_cogumelos', 'floresta_murcha'], ROAD = { '#5c4033': 1, '#4a3e34': 1, '#7f8c8d': 1 };
    const isWood = (id, m) => !!m && !m.indoor && !/^casa/.test(id) && (WOODS.includes(id) || /floresta|bosque|selva|\bmata\b/i.test(m.name || ''));
    const now = () => (window.Invasao ? Invasao.now() : Date.now()) + shift; let shift = 0;
    const slotAt = (t) => Math.floor((t === undefined ? now() : t) / PERIOD), leftMs = () => PERIOD - now() % PERIOD;
    const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const shuffle = (l, r) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    function where(slot) {   // { mapa: número da ninfa }
        const r = rng(slot * 7919 + 17), woods = Object.keys(gameMaps).filter((k) => isWood(k, gameMaps[k])).sort(), who = shuffle([1, 2, 3, 4, 5, 6], r), rest = shuffle(woods.filter((k) => k !== 'floresta'), r), out = {};
        (woods.includes('floresta') ? ['floresta'] : []).concat(rest).slice(0, 6).forEach((k, i) => { out[k] = who[i]; }); return out;
    }
    /* lugar do altar no mapa: só olha o que não se mexe, para dar o mesmo resultado em todos os navegadores */
    const MOVES = { enemy: 1, npc: 1, ground_item: 1, fire: 1, paint: 1, fishing_spot: 1 };
    function solidBox(o) {
        const w = o.w || 30, h = o.h || 30; if (o.type === 'decor' || o.type === 'house') return Art.hitboxFor(o);
        if (o.type === 'tree') { const tw = Math.max(16, w * 0.24), th = Math.max(12, h * 0.17); return { x: o.x + (w - tw) / 2, y: o.y + h - th, w: tw, h: th }; } return { x: o.x, y: o.y + h * 0.35, w, h: h * 0.65 };
    }
    function spot(id, m, slot) {
        const MW = m.width || 800, MH = m.height || 600, E = (m.entities || []).filter((o) => o && o.type && !o.nf), CELL = 20, cols = Math.ceil(MW / CELL), rows = Math.ceil(MH / CELL), wall = new Uint8Array(cols * rows);
        const solids = E.filter((o) => !MOVES[o.type] && o.type !== 'portal' && o.type !== 'house_door' && o.type !== 'farm_plot').map(solidBox).filter(Boolean);
        solids.forEach((b) => { for (let y = Math.max(0, Math.floor((b.y - 10) / CELL)); y <= Math.min(rows - 1, Math.floor((b.y + b.h + 10) / CELL)); y++) for (let x = Math.max(0, Math.floor((b.x - 10) / CELL)); x <= Math.min(cols - 1, Math.floor((b.x + b.w + 10) / CELL)); x++) wall[y * cols + x] = 1; });
        const keep = [], away = (x, y, d) => keep.push([x, y, d]);   // de onde ficar longe
        E.forEach((o) => { const x = o.x + (o.w || 30) / 2, y = o.y + (o.h || 30) / 2; if (o.type === 'house' || o.type === 'bank') away(x, y, 300); else if (o.type === 'npc') away(o.homeX || x, o.homeY || y, 240); else if (o.type === 'portal' || o.type === 'house_door') { away(x, y, 220); away(x, y + 130, 200); } });   // a segunda conta é o chão da frente da porta: o altar é alto e tapava a entrada
        if (m.spawn) away(m.spawn.x, m.spawn.y, 260); (m.edges || []).forEach((e) => { const k = (e.a + e.b) / 2; away(e.d === 'w' ? 0 : e.d === 'e' ? MW : k, e.d === 'n' ? 0 : e.d === 's' ? MH : k, 280); });
        const low = E.filter((o) => o.type === 'decor' && !Art.hitboxFor(o)).map((o) => ({ x: o.x, y: o.y, w: o.w || 30, h: o.h || 30 }));   // flor, cogumelo, osso: não ficam embaixo do altar
        const roads = E.filter((o) => o.type === 'paint' && ROAD[o.color]), trees = E.filter((o) => o.type === 'tree');
        /* chão que se alcança a pé, a partir de uma entrada do mapa */
        const seen = new Uint8Array(cols * rows), Q = [], push = (x, y) => { if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) return; const i = y * cols + x; if (!seen[i] && !wall[i]) { seen[i] = 1; Q.push(i); } };
        const seeds = (m.edges || []).map((e) => { const k = (e.a + e.b) / 2; return [e.d === 'w' ? 50 : e.d === 'e' ? MW - 50 : k, e.d === 'n' ? 50 : e.d === 's' ? MH - 50 : k]; }); if (m.spawn) seeds.push([m.spawn.x, m.spawn.y]); if (!seeds.length) seeds.push([MW / 2, MH / 2]);
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) push(Math.floor(seeds[0][0] / CELL) + dx, Math.floor(seeds[0][1] / CELL) + dy);
        for (let i = 0; i < Q.length; i++) { const x = Q[i] % cols, y = (Q[i] - x) / cols; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
        const r = rng([...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, slot * 131 + 7));
        for (let go = 0; go < 6; go++) for (let n = 0, pass = Math.min(go, 2); n < 700; n++) {   // cada passada pede um pouco menos de espaço; as três últimas só insistem, para mata fechada
            const cx = 170 + r() * (MW - 340), by = 230 + r() * (MH - 400), g = [18, 10, 4][pass], x0 = cx - AW / 2 - g, x1 = cx + AW / 2 + g, y0 = by - 40 - g, y1 = by + 34 + g;
            if (keep.some((k) => Math.hypot(cx - k[0], by - k[1]) < k[2] * [1, 0.85, 0.7][pass]) || solids.some((b) => x0 < b.x + b.w && x1 > b.x && y0 < b.y + b.h && y1 > b.y) || roads.some((b) => x0 < b.x + b.w && x1 > b.x && y0 < b.y + b.h && y1 > b.y)) continue;
            if (pass < 2 && low.some((b) => cx - 58 < b.x + b.w && cx + 58 > b.x && by - 126 < b.y + b.h && by + 6 > b.y)) continue;
            let wet = false; for (let x = x0 - 10; x <= x1 + 10 && !wet; x += 14) for (let y = y0; y <= y1 + 10 && !wet; y += 14) wet = Art.isWater(m, x, y); if (wet) continue;
            if (!seen[Math.floor((by + 24) / CELL) * cols + Math.floor(cx / CELL)]) continue;
            if (trees.filter((o) => Math.hypot(o.x + (o.w || 30) / 2 - cx, o.y + (o.h || 30) - by) < 280).length < 3 - pass) continue;   // no meio das árvores
            if (trees.some((o) => { const f = o.y + (o.h || 30); const e = [74, 60, 40][pass]; return f > by - 6 && o.y - 34 < by && o.x < cx + e && o.x + (o.w || 30) > cx - e; })) continue;   // sem copa tapando a ninfa
            return { x: Math.round(cx - AW / 2), y: Math.round(by - AH) };
        }
        return null;
    }

    /* ---------- altar no mapa ---------- */
    C.DECOR[KIND] = { name: 'Altar da Ninfa', w: AW, h: AH, solid: true, foot: [0.04, 0.8, 0.96, 0.98], light: [0.42, 150], own: A.draw }; Art.D[KIND] = (g, t) => A.paint(g, AW / 2, AH - 4, 1, t || 0, 2);
    const ready = () => typeof gameMaps !== 'undefined' && typeof player !== 'undefined' && !!player && !!player.stats && !!currentUser;
    const is = (o) => !!o && o.type === 'decor' && o.kind === KIND;
    let memo = { k: '', o: null }, cur = null, curMap = '', told = '';
    function place() {
        const m = gameMaps[currentMap], slot = slotAt(), key = currentMap + '|' + slot + '|' + (m && m.entities ? m.entities.filter((o) => o && !o.nf && !MOVES[o.type]).length : 0);
        if (curMap !== currentMap) { const p = gameMaps[curMap]; if (p && p.entities) for (let i = p.entities.length - 1; i >= 0; i--) if (p.entities[i] && p.entities[i].nf) p.entities.splice(i, 1); curMap = currentMap; }
        if (!m || !m.entities) { cur = null; return; }
        if (memo.k !== key) {
            const v = isWood(currentMap, m) ? where(slot)[currentMap] : 0, s = v ? spot(currentMap, m, slot) : null;
            memo = { k: key, o: s ? { id: ID0 + v, type: 'decor', kind: KIND, name: 'Altar de ' + NYMPHS[v].n, v, x: s.x, y: s.y, w: AW, h: AH, active: true, nf: slot, ground: m.color, mm: 'rgba(0,0,0,0)' } : null };
        }
        if (cur !== memo.o || (memo.o && m.entities.indexOf(memo.o) < 0)) {   // sorteio novo, ou o mapa veio de novo do servidor
            for (let i = m.entities.length - 1; i >= 0; i--) if (m.entities[i] && m.entities[i].nf) m.entities.splice(i, 1);
            cur = memo.o; if (cur) { m.entities.push(cur); try { ensurePlayerFree(); } catch (e) { } }
        }
        if (cur && told !== currentMap + slot) { told = currentMap + slot; const v = cur.v; setTimeout(() => { if (cur && cur.v === v) say('Um canto suave vem de dentro da mata. Há uma ninfa por perto...', A.COL[v]); }, 3500); }
    }
    const base = (o) => [o.x + AW / 2, o.y + AH], dist = () => { const b = base(cur); return Math.hypot(player.x - b[0], player.y - b[1]); };
    const say = (t, c) => { try { setActionText(t, c || '#d8f0c0'); } catch (e) { } };

    /* ---------- bênção ---------- */
    const active = () => { const b = typeof player !== 'undefined' && player && player.buffs && player.buffs.ninfa; return b && NYMPHS[b.v] && b.until > Date.now() ? b : null; };
    const mins = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min'; };
    const xpMul = (sk) => { const b = active(), n = b && NYMPHS[b.v]; return n && n.xp && !Balance.isCombatSkill(sk) ? 1 + n.xp / 100 : 1; };
    let acc = 0, burst = 0, burstV = 0;
    function regen() {   // a cada 10 s
        const b = active(), n = b && NYMPHS[b.v], s = player.stats; if (!n || !(s.hp > 0)) return; let ch = false;
        if (n.hp && s.hp < s.maxHp) { const h = Math.min(n.hp, s.maxHp - s.hp); s.hp += h; ch = true; try { Fx.dmg(floatingTexts, player.x, player.y - 50, h, 'heal'); } catch (e) { } }
        if (n.mp && s.mp < s.maxMp) { s.mp = Math.min(s.maxMp, s.mp + n.mp); ch = true; } if (ch) updateUI();
    }
    function offer(v) {
        const n = NYMPHS[v]; if (!n || !cur || cur.v !== v || dist() > 200) { say('O altar já não está aqui.', '#e67e22'); close(); return false; }
        if (!removeInvItem(n.ask[0], n.ask[1])) { say('Falta a oferenda.', '#e74c3c'); return false; }
        if (!player.buffs) player.buffs = {}; player.buffs.ninfa = { v, until: Date.now() + LASTS }; try { Stats.invalidate(); } catch (e) { }
        burst = performance.now(); burstV = v; song(v, 1, true); say(n.bless + ' por ' + mins(LASTS) + '!', A.COL[v]); try { addFloatingText(player.x, player.y - 44, n.bless, A.COL[v]); } catch (e) { }
        updateUI(); try { Fishing.renderBuffs(true); } catch (e) { } saveDataLogic(); close(); return true;
    }

    /* ---------- canto: cada ninfa tem a sua melodia, mais forte de perto ---------- */
    const TUNE = [null, [0, 4, 7, 9, 7, 4], [0, 2, 4, 7, 4, 0], [4, 7, 9, 12, 9, 7], [12, 9, 7, 9, 4, 7], [0, 7, 4, 2, 0, -3], [9, 7, 4, 0, 4, 2]];
    function song(v, vol, joy) {
        const s = window.Sfx; if (!s || !s.ready || !s.ready()) return; try { TUNE[v].forEach((k, i) => { const f = 440 * Math.pow(2, (k + (joy ? 5 : 0)) / 12), d = i * (joy ? 0.13 : 0.36); s.tone(f, joy ? 0.5 : 0.75, 'sine', 0.10 * vol, { delay: d }); s.tone(f * 2, joy ? 0.4 : 0.6, 'sine', 0.028 * vol, { delay: d + 0.03 }); }); } catch (e) { }
    }

    /* ---------- vaga-lumes que mostram o caminho e o brilho da bênção ---------- */
    function queue(q, VW, T) {
        if (cur && curMap === currentMap && !isDevBuildMode) {
            const b = base(cur), dx = b[0] - player.x, dy = b[1] - 20 - player.y, d = Math.hypot(dx, dy), far = Math.min(1, Math.max(0, (d - 130) / 90)) * Math.min(1, Math.max(0, (1000 - d) / 200));
            if (far > 0) for (let i = 0; i < 6; i++) {
                const p = (T * 0.16 + i / 6) % 1, l = 34 + p * Math.min(210, d - 90), w = Math.sin(T * 1.6 + i * 2.1) * 16, x = player.x + dx / d * l - dy / d * w, y = player.y + dy / d * l + dx / d * w * 0.6, a = far * Math.sin(p * Math.PI) * (0.65 + 0.35 * Math.sin(T * 6 + i));
                q.push({ type: 'fn', sortY: y, fn: (g) => { const X = Math.round(x / 2) * 2, Y = Math.round((y - 26 + Math.sin(T * 2 + i) * 6) / 2) * 2, ga = g.globalAlpha; g.fillStyle = A.COL[cur ? cur.v : 1]; g.globalAlpha = ga * a * 0.28; g.fillRect(X - 4, Y - 2, 10, 6); g.fillRect(X - 2, Y - 4, 6, 10); g.globalAlpha = ga * a; g.fillStyle = '#fffbe0'; g.fillRect(X, Y, 2, 2); g.globalAlpha = ga; } });
            }
        }
        const u = (performance.now() - burst) / 1800; if (burst && u < 1) q.push({ type: 'fn', sortY: player.y + 30, fn: (g) => {
            const ga = g.globalAlpha, P = A.N[burstV].wing; for (let i = 0; i < 34; i++) { const p = Math.min(1, u * 1.3 - (i % 5) * 0.06); if (p <= 0) continue; const an = i * 2.4 + u * 7, r = 30 * (1 - p * 0.5) + (i % 3) * 5, x = Math.round((player.x + Math.cos(an) * r) / 2) * 2, y = Math.round((player.y + 22 - p * 86 + Math.sin(an) * 7) / 2) * 2; g.globalAlpha = ga * (1 - p); g.fillStyle = i % 4 ? P[i % 3] : '#ffffff'; g.fillRect(x, y, 4, 2); g.fillRect(x, y + 2, 2, 2); } g.globalAlpha = ga;
        } });
    }

    /* ---------- conversa no altar ---------- */
    let ov = null, goal = null, shown = 0, line = '';
    const CSS = `#nf-ov{position:fixed;inset:0;z-index:100050;display:none;align-items:center;justify-content:center;background:rgba(6,16,10,.6);padding:12px;box-sizing:border-box}#nf-ov.on{display:flex}
#nf-win{--c:#a8f07a;width:min(680px,100%);max-height:100%;overflow:auto;box-sizing:border-box;background:linear-gradient(#1f3326,#12201a);border:3px solid #5c7a4a;box-shadow:0 0 0 2px #0a120c,0 0 44px -8px var(--c);color:#e8f0dc;font-size:15px;line-height:1.45;display:grid;grid-template-columns:240px 1fr}
#nf-win .pv{position:relative;background:radial-gradient(circle at 50% 45%,#35583e,#0f1c15 78%);border-right:2px solid #3c5236;min-height:310px}#nf-win canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
#nf-win .tx{padding:16px 18px;display:flex;flex-direction:column;gap:10px}#nf-win h3{margin:0;padding-right:34px;font-size:22px;line-height:1.15;color:var(--c)}#nf-win h3 small{display:block;margin-top:3px;font-size:14px;color:#b8c8a8;font-weight:normal}
#nf-win p{margin:0}#nf-win .q{font-style:italic;color:#fbf6dc}#nf-win .lo{font-size:14px;color:#b4c4a6}#nf-win .bx{border:2px solid #3c5236;background:rgba(0,0,0,.25);padding:9px 11px;display:flex;gap:10px;align-items:center}#nf-win .bx b{display:block;color:#fbf6dc}#nf-win .bx .no{color:#ff9a88}#nf-win .bx .yes{color:#a8e88a}
#nf-win .bx i{width:36px;height:36px;flex:none;display:flex;align-items:center;justify-content:center;color:var(--c)}#nf-win .bx i svg{width:30px;height:30px}#nf-win .nt{font-size:14px;color:#ffd88a}#nf-win .bt{display:flex;gap:10px;flex-wrap:wrap;margin-top:auto}
#nf-win button{font:inherit;cursor:pointer;padding:10px 16px;border:2px solid #5c7a4a;background:#22382a;color:#e8f0dc}#nf-win .go{flex:1;border-color:var(--c);background:#3a6a34;color:#fff;font-weight:bold}#nf-win .go:disabled{opacity:.5;cursor:default}#nf-win .x{position:absolute;top:8px;right:8px;width:34px;height:34px;padding:0;font-size:20px;line-height:1}#nf-box{position:relative;width:min(680px,100%);max-height:100%;display:flex}
@media(max-width:620px){#nf-win{grid-template-columns:1fr}#nf-win .pv{min-height:0;height:190px;border-right:0;border-bottom:2px solid #3c5236}}
@media(max-height:430px){#nf-win{grid-template-columns:170px 1fr;font-size:14px}#nf-win .pv{height:auto;min-height:200px;border-right:2px solid #3c5236;border-bottom:0}#nf-win .tx{padding:8px 12px;display:grid;grid-template-columns:1fr 1fr;align-content:start;gap:6px 8px}#nf-win .tx>*{grid-column:1/-1}#nf-win .tx>.bx{grid-column:auto;padding:6px 8px;line-height:1.3}#nf-win .lo{display:none}#nf-win .bt button{padding:7px 14px}}`;
    const FAIRY = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="COL" opacity=".75" d="M1 2h3v1h1v1h1v4H4V7H2V5H1zM15 2h-3v1h-1v1h-1v4h2V7h2V5h1zM3 9h3v3H4v-1H3zM13 9h-3v3h2v-1h1z"/><path fill="#fff" d="M7 2h2v3H7zM7 6h2v3h1v3h1v2H5v-2h1V9h1z"/></svg>', icon = (v) => FAIRY.replace('COL', A.COL[v]);
    function build() {
        if (ov) return; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); ov = document.createElement('div'); ov.id = 'nf-ov'; document.body.appendChild(ov);
        ov.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (e.target === ov || (b && b.dataset.n === 'x')) close(); else if (b && b.dataset.n === 'go') offer(shown); });
        ov.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); });
    }
    const isOpen = () => !!ov && ov.classList.contains('on');
    function close() { goal = null; if (!isOpen()) return; ov.classList.remove('on'); shown = 0; }
    function render() {
        const v = shown, n = NYMPHS[v], have = getInvCount(n.ask[0]), ok = have >= n.ask[1], b = active(), item = (k) => (window.TT ? TT(k) : k);
        ov.innerHTML = '<div id="nf-box"><div id="nf-win" role="dialog" aria-label="' + n.n + '" style="--c:' + A.COL[v] + '"><div class="pv"><canvas id="nf-cv"></canvas></div><div class="tx"><h3>' + n.n + '<small>' + n.t + '</small></h3><p class="q">"' + line + '"</p><p class="lo">' + n.lore + '</p>' +
            '<div class="bx"><i>' + (window.Icons ? Icons.html(n.ask[0], 34) : '') + '</i><div>Ela pede<b>' + n.ask[1] + '× ' + item(n.ask[0]) + '</b><span class="' + (ok ? 'yes' : 'no') + '">Você tem ' + have + '</span></div></div>' +
            '<div class="bx"><i>' + icon(v) + '</i><div>Em troca, por ' + mins(LASTS) + '<b>' + n.bless + '</b>' + n.fx.join('<br>') + '</div></div>' +
            (b ? '<p class="nt">' + (b.v === v ? 'Você já tem esta bênção (faltam ' + mins(b.until - Date.now()) + '). Uma nova oferenda renova o tempo.' : 'Só dá para ter uma bênção. Esta entra no lugar da ' + NYMPHS[b.v].bless + ' (faltam ' + mins(b.until - Date.now()) + ').') + '</p>' : '') +
            '<div class="bt"><button type="button" class="go" data-n="go"' + (ok ? '' : ' disabled') + '>' + (!ok ? 'Falta a oferenda' : b && b.v !== v ? 'Oferecer e trocar a bênção' : 'Fazer a oferenda') + '</button><button type="button" data-n="x">Voltar</button></div></div></div><button type="button" class="x" data-n="x" aria-label="Fechar">×</button></div>';
        ov.querySelector('.x').style.cssText = 'position:absolute;top:8px;right:8px;width:34px;height:34px;padding:0;font-size:20px;border:2px solid #5c7a4a;background:#22382a;color:#e8f0dc;cursor:pointer';
    }
    function loop() { if (!isOpen()) return; requestAnimationFrame(loop); const c = $('nf-cv'); if (!c) return; const w = c.clientWidth * 2, h = c.clientHeight * 2; if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } A.portrait(c, shown, performance.now() / 1000); }
    function open(o) {
        if (!is(o) || !NYMPHS[o.v]) return; build(); goal = null; if (isOpen()) return; player.destX = player.x; player.destY = player.y; player.pendingAutoAction = null; shown = o.v; const S = NYMPHS[o.v].say; line = S[Math.floor(Math.random() * S.length)];
        render(); ov.classList.add('on'); song(o.v, 0.9); loop(); const b = ov.querySelector('.go:not(:disabled)') || ov.querySelector('.x'); if (b) b.focus({ preventScroll: true });
    }
    const front = (o) => [o.x + AW / 2, o.y + AH + 22];
    function approach(o) { const p = front(o); try { rangedTarget = null; } catch (e) { } if (Math.hypot(player.x - p[0], player.y - p[1]) < 90) { open(o); return; } goal = o; player.pendingAutoAction = null; player.isPerformingAction = false; player.destX = p[0]; player.destY = p[1]; }

    /* ---------- laço e ganchos ---------- */
    let sung = 0, tenth = 0, warned = 0;
    function tick() {
        if (!ready()) return; place();
        if (cur) {
            const d = dist(); cur.mm = d < 650 ? A.COL[cur.v] : 'rgba(0,0,0,0)';   // o minimapa só mostra o altar quando o canto já está perto
            if (d < 900 && !isOpen() && performance.now() - sung > 13000) { sung = performance.now(); song(cur.v, Math.pow(1 - d / 950, 1.6) * 0.8); }
            if (isOpen() && d > 230) close();
        } else if (isOpen()) close();
        if (++tenth >= 10) { tenth = 0; regen(); }
        const b = player.buffs && player.buffs.ninfa; if (b && b.until > Date.now() && b.until - Date.now() < 300000 && warned !== b.until) { warned = b.until; say('Sua bênção acaba em 5 minutos.', '#ffd88a'); }
    }
    setInterval(() => { try { tick(); } catch (e) { if (!tick._e) { tick._e = 1; console.error('[ninfas]', e); } } }, 1000);
    window.addEventListener('load', () => setTimeout(() => {
        if (window.Stats) { Stats.addSource('ninfa', () => { const b = active(); return b ? NYMPHS[b.v].st || null : null; }); const ot = Stats.tick; Stats.tick = function () { const r = ot.apply(this, arguments); if (goal && ready()) { const p = front(goal); if (goal !== cur || (Math.hypot(player.destX - p[0], player.destY - p[1]) > 60 && Math.hypot(player.x - player.destX, player.y - player.destY) > 4)) goal = null; else if (Math.hypot(player.x - p[0], player.y - p[1]) < 60) open(goal); } return r; }; }
        const oi = window.tryInteract; window.tryInteract = function (t) { if (is(t)) { open(t); return; } return oi.apply(this, arguments); };
    }, 80));
    window.Ninfas = { is, approach, open, close, isOpen, offer, active, xpMul, queue, icon, NYMPHS, LASTS, PERIOD, where, spot, slotAt, leftMs, isWood, now, label: (b) => (NYMPHS[b.v] || {}).bless || 'Bênção', altar: () => cur, _shift: (ms) => { shift = ms; tick(); }, _tick: tick };
})();
