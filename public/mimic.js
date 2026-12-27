/* MiniScape 2D — Itens Mímicos: equipamentos vivos que evoluem com o personagem.
   Três sets (Guerreiro 6 peças, Arqueiro 5, Mago 5): capacete/capuz/chapéu, armadura/gibão/manto, arma, escudo (só guerreiro), anel e amuleto.
   - Cada peça tem estado próprio em player.mimic[nome] = { lvl 1..50, xp, skin? } (uma peça de cada nome por conta). Os atributos escalam com o nível e entram em
     Stats.addSource('mimic', ...) enquanto a peça estiver equipada; defesa e dano base são gravados no próprio item (defBonus / bonusDmg) para o resto do jogo.
   - XP desviado: player.mimicPct (0..100, padrão 0). De todo XP ganho em qualquer perícia, X% vai para os Mímicos equipados (divididos igualmente entre as peças abaixo do
     nível 50) e o jogador fica com (100-X)%. Restos de arredondamento se acumulam (nada se perde nem se duplica).
   - Set: parcial (2+ peças) dá o bônus base × peças/total; completo dá o bônus cheio + marcos (nível médio 10/25/50). Escala com o nível médio das peças.
   - Ligados à conta: não vão ao mercado/troca (cliente e servidor), não se desmancham, não se encantam nem se jogam fora; o banco aceita.
   - EXCLUSIVOS DO ADMIN: sem drops e sem receita. Só chegam por presente (DEV > Presentes) ou recompensa de Missão Especial, sempre pelo correio.
   - Aparência: 4 estágios visuais por nível da peça (1, 10, 25, 50) e skins (Violeta, Dourado, Carmesim, Gelo, Sombra, Esmeralda por nível; Aurora e Eclipse só por presente).
     A escolha fica em player.mimic[nome].skin (o servidor valida) e é vista pelos outros jogadores.
   API: Mimic.setPct(n) · Mimic.addXp(nome, n) · Mimic.setSkin(nome, skin) · Mimic.setSkinAll(classe, skin) · Mimic.bonus() · Mimic.state() · Mimic.open()/close() (tecla N) · Mimic.PIECES */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const rnd = () => Math.random();
    const MAXLVL = 50, XP_BASE = 50, XP_GROW = 1.11;
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const say = (t, c) => { try { setActionText(t, c || '#c58bff'); } catch (e) { } };
    const sfx = (n) => { try { window.Sfx && Sfx.play(n); } catch (e) { } };
    const sr = (v) => { const f = Math.floor(v); return f + (rnd() < v - f ? 1 : 0); };
    const r1 = (v) => Math.round(v * 10) / 10;
    const fnum = (v) => String(r1(v)).replace('.', ',');
    const clampI = (v, a, b, d) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
    const gameOn = () => typeof player !== 'undefined' && player && player.stats && player.equipment && $('game-wrapper') && $('game-wrapper').style.display !== 'none';
    const need = (l) => Math.round(XP_BASE * Math.pow(XP_GROW, l - 1));

    /* ============================ DADOS ============================ */
    const CLS = {
        guerreiro: { name: 'Mímico do Guerreiro', short: 'Guerreiro', skill: 'combat', col: '#7a44b8', gold: '#e8b93c', ico: '⚔️' },
        arqueiro: { name: 'Mímico do Arqueiro', short: 'Arqueiro', skill: 'ranged', col: '#9a4aa8', gold: '#e8b93c', ico: '🏹' },
        mago: { name: 'Mímico do Mago', short: 'Mago', skill: 'magic', col: '#5d5fd6', gold: '#f0d060', ico: '🪄' }
    };
    const CLS_IDS = Object.keys(CLS);
    const SLOTS = ['head', 'body', 'weapon', 'shield', 'amulet', 'ring'];
    // st: atributo -> [no nível 1, no nível 50]
    const P = (cls, n, slot, icon, desc, st, extra) => Object.assign({ cls, n, slot, icon, desc, st }, extra || {});
    const LIST = [
        P('guerreiro', 'Elmo Mímico do Guerreiro', 'head', '⛑️', 'Um elmo que pisca quando ninguém olha.', { defBonus: [2, 26], dr: [0.5, 10], cdr: [0.5, 4] }, { hat: 'helmet', w: 2.0 }),
        P('guerreiro', 'Peitoral Mímico do Guerreiro', 'body', '🦺', 'Armadura viva: range os dentes a cada golpe que você recebe.', { defBonus: [4, 40], dr: [1, 16.5] }, { w: 6.0 }),
        P('guerreiro', 'Espada Mímica do Guerreiro', 'weapon', '🗡️', 'Lâmina faminta: quanto mais você luta, mais afiada ela fica.', { bonusDmg: [5, 50], crit: [1, 15], critDmg: [0, 65] }, { w: 2.4 }),   // no 50 passa de qualquer arma comum no máximo (nível, Lendária, +3 e reforja perfeita): a mais forte é o Machado do Abismo
        P('guerreiro', 'Escudo Mímico do Guerreiro', 'shield', '🛡️', 'Um escudo com um olho no meio que vigia o seu flanco.', { defBonus: [3, 28], dr: [0.5, 16.5] }, { w: 3.2 }),
        P('guerreiro', 'Anel Mímico do Guerreiro', 'ring', '💍', 'Anel de dentes miúdos: morde o inimigo e cura o dono.', { crit: [1, 9], critDmg: [0, 28], lifesteal: [0.5, 4], dr: [0, 2], cdr: [1, 5] }, { w: 0.1 }),
        P('guerreiro', 'Amuleto Mímico do Guerreiro', 'amulet', '📿', 'Amuleto que ronrona quando você está em perigo.', { dr: [1, 6], atkSpd: [1, 10], crit: [0, 9], critDmg: [0, 40], cdr: [1, 6] }, { w: 0.2 }),
        P('arqueiro', 'Capuz Mímico do Arqueiro', 'head', '🧢', 'Capuz de sombras com dois olhinhos dourados lá no fundo.', { defBonus: [2, 18], dr: [0, 8.5], crit: [1, 5], cdr: [0.5, 4] }, { hat: 'hood', w: 0.8 }),
        P('arqueiro', 'Gibão Mímico do Arqueiro', 'body', '🥋', 'Gibão que se ajusta ao corpo e deixa o passo leve.', { defBonus: [3, 29], dr: [0, 13.5], moveSpd: [1, 6] }, { w: 3.0 }),
        P('arqueiro', 'Arco Mímico do Arqueiro', 'weapon', '🏹', 'Arco que sussurra o alvo certo antes de você soltar a corda.', { bonusDmg: [4, 47], atkSpd: [1, 8], crit: [1, 12], critDmg: [0, 40] }, { tool: 'ranged', w: 1.3 }),
        P('arqueiro', 'Anel Mímico do Arqueiro', 'ring', '💍', 'Anel guloso: às vezes come a flecha antes de ela sair da aljava.', { crit: [1, 10], critDmg: [0, 28], save: [2, 12], atkSpd: [0, 4], cdr: [1, 5] }, { w: 0.1 }),
        P('arqueiro', 'Amuleto Mímico do Arqueiro', 'amulet', '📿', 'Amuleto de olho vivo para tesouros e golpes certeiros.', { luck: [2, 12], crit: [0, 9], critDmg: [5, 48], atkSpd: [0, 10], cdr: [1, 6] }, { w: 0.2 }),
        P('mago', 'Chapéu Mímico do Mago', 'head', '🎩', 'Chapéu pontudo que murmura feitiços (e pede biscoitos).', { defBonus: [1, 15], dr: [0, 5.5], spellDmg: [0, 4], save: [2, 8], cdr: [0.5, 4] }, { hat: 'wizard', w: 0.5 }),
        P('mago', 'Manto Mímico do Mago', 'body', '👘', 'Manto que abre uma boca discreta no forro quando há magia por perto.', { defBonus: [2, 21], spellDmg: [1, 6], dr: [0.5, 8.5] }, { robe: true, w: 1.3 }),
        P('mago', 'Cajado Mímico do Mago', 'weapon', '🦯', 'Cajado com uma gema que pisca como um olho curioso.', { bonusDmg: [4, 50], spellDmg: [1, 16], atkSpd: [1, 6], crit: [0, 10], critDmg: [0, 40] }, { tool: 'magic', gem: '#ffd34a', w: 1.7 }),
        P('mago', 'Anel Mímico do Mago', 'ring', '💍', 'Anel que guarda runas na boca e as devolve quando você precisa.', { save: [2, 12], spellDmg: [0, 10], crit: [0, 8], critDmg: [0, 28], cdr: [1, 5] }, { w: 0.1 }),
        P('mago', 'Amuleto Mímico do Mago', 'amulet', '📿', 'Amuleto de sorte com um sorriso de dentes pequenos.', { luck: [2, 10], spellDmg: [0, 10], crit: [1, 9], critDmg: [0, 48], dr: [0, 3], cdr: [1, 6] }, { w: 0.2 })
    ];
    const PIECES = Object.create(null); LIST.forEach((p) => { PIECES[p.n] = p; });
    const BOX_OLD = 'Caixa Mímica';   // descontinuada
    /* ---------- aparências (skins) e estágios visuais ---------- */
    // lvl: nível da PEÇA que libera (0 = só por presente do admin) · a/b: cores do brilho e do destaque (r,g,b) · col: cor da peça (null = cor da classe) · acc/eye: cores de detalhe · fx: partículas do tema · rb: arco-íris
    const SK = {
        violeta: { n: 'Violeta', lvl: 1, a: '190,120,255', b: '255,215,110', col: null, acc: '#e8b93c', eye: '#fff1a8', fx: 'spark', d: 'O padrão: aura violeta e faíscas douradas.' },
        dourado: { n: 'Dourado', lvl: 10, a: '255,205,90', b: '255,246,190', col: '#d9a526', acc: '#fff0a0', eye: '#fff6c8', fx: 'star', d: 'Brilho de ouro e estrelinhas.' },
        carmesim: { n: 'Carmesim', lvl: 20, a: '240,64,72', b: '255,170,70', col: '#b8202e', acc: '#ffb347', eye: '#ffe0a0', fx: 'ember', d: 'Brasas e chamas vivas.' },
        gelo: { n: 'Gelo', lvl: 30, a: '120,200,255', b: '230,246,255', col: '#4a90c8', acc: '#e8fbff', eye: '#e8fbff', fx: 'snow', d: 'Cristais e flocos de neve.' },
        sombra: { n: 'Sombra', lvl: 40, a: '120,70,190', b: '210,120,255', col: '#3a2358', acc: '#c58bff', eye: '#ff7af0', fx: 'wisp', d: 'Fumaça escura e olhos magenta.' },
        esmeralda: { n: 'Esmeralda', lvl: 50, a: '70,220,140', b: '200,255,170', col: '#1f9a62', acc: '#c8ffb0', eye: '#eaffd0', fx: 'leaf', d: 'Folhas e brilho de floresta.' },
        aurora: { n: 'Aurora', lvl: 0, a: '255,160,255', b: '160,255,220', col: '#c060e0', acc: '#ffffff', eye: '#ffffff', fx: 'prism', rb: 1, d: 'Aparência especial: cores que mudam como uma aurora.' },
        eclipse: { n: 'Eclipse', lvl: 0, a: '255,190,60', b: '255,230,150', col: '#241a38', acc: '#ffd34a', eye: '#ffd34a', fx: 'ring', d: 'Aparência especial: corpo negro com coroa solar.' }
    };
    const SKIN_IDS = Object.keys(SK);
    const SPECIAL = { aurora: 'Aparência Mímica Aurora', eclipse: 'Aparência Mímica Eclipse' };   // item de presente que libera a aparência
    const stageOf = (l) => (l >= 50 ? 3 : l >= 25 ? 2 : l >= 10 ? 1 : 0);
    const STAGE_NAME = ['Despertar', 'Desperto', 'Ancestral', 'Lendário'];
    const STAGE_DESC = ['aura sutil, olhos e dentes', '+ brilho forte, olhos extras e runas no corpo', '+ runas orbitando, terceiro olho, dentes maiores e partículas do tema', '+ halo, asas etéreas e aura intensa'];
    const STAGE_LVL = [1, 10, 25, 50];
    const SET_N = {}; CLS_IDS.forEach((c) => { SET_N[c] = LIST.filter((p) => p.cls === c).length; });
    const SKEYS = ['crit', 'critDmg', 'moveSpd', 'atkSpd', 'lifesteal', 'luck', 'dr', 'spellDmg', 'save', 'cdr'];   // chaves do Stats
    const LBL = { defBonus: 'Defesa', bonusDmg: 'Dano', crit: 'Crítico', critDmg: 'Dano crítico', moveSpd: 'Vel. de movimento', atkSpd: 'Vel. de ataque', lifesteal: 'Roubo de vida', luck: 'Sorte', dr: 'Redução de dano', spellDmg: 'Dano mágico', save: 'Poupar munição/runas', cdr: 'Recarga', dmgPct: 'Dano', mregen: 'Regen. de mana' };
    const FMT = { defBonus: (v) => '+' + Math.round(v * (window.Balance ? Balance.ARMOR_W : 1)), bonusDmg: (v) => '+' + Math.round(v * (window.Balance ? Balance.RATING_W * 100 : 1)) + '%', crit: (v) => fnum(v) + '%', critDmg: (v) => '+' + fnum(v) + '%', moveSpd: (v) => '+' + fnum(v) + '%', atkSpd: (v) => '+' + fnum(v) + '%', lifesteal: (v) => fnum(v) + '%', luck: (v) => '+' + fnum(v) + '%', dr: (v) => fnum(v) + '%', spellDmg: (v) => '+' + fnum(v), cdr: (v) => '-' + fnum(v) + '%', save: (v) => fnum(v) + '%', dmgPct: (v) => '+' + fnum(v) + '%', mregen: (v) => '+' + fnum(v) + '%' };
    const ORDER = ['defBonus', 'bonusDmg', 'dmgPct', 'crit', 'critDmg', 'moveSpd', 'atkSpd', 'lifesteal', 'luck', 'dr', 'spellDmg', 'save', 'cdr', 'mregen'];
    const KEYLBL = (cls, k) => (k === 'dmgPct' ? (cls === 'mago' ? 'Dano mágico' : cls === 'arqueiro' ? 'Dano à distância' : 'Dano corpo a corpo') : LBL[k]);
    // bônus de set: base (escala com o nível médio) + marcos fixos (nível médio 10/25/50)
    const SETB = {
        guerreiro: { base: { dmgPct: 10, dr: 5 }, ms: [[10, { lifesteal: 2 }], [25, { critDmg: 20, dr: 3 }], [50, { dmgPct: 10, crit: 5 }]] },
        arqueiro: { base: { crit: 12, save: 15 }, ms: [[10, { moveSpd: 5 }], [25, { critDmg: 25, atkSpd: 5 }], [50, { dmgPct: 8, crit: 6 }]] },
        mago: { base: { dmgPct: 12, mregen: 8 }, ms: [[10, { spellDmg: 2 }], [25, { save: 10, crit: 4 }], [50, { dmgPct: 8, spellDmg: 3 }]] }
    };
    const cfg = { adminOnly: true };   // sem drops e sem receita: só presente do admin / missão especial

    /* ---------- atributos por nível ---------- */
    const curve = (l) => Math.pow((Math.max(1, Math.min(MAXLVL, l)) - 1) / (MAXLVL - 1), 0.85);
    function statsAt(p, l) {
        const o = {}, f = curve(l);
        for (const k of Object.keys(p.st)) { const a = p.st[k][0], b = p.st[k][1], v = a + (b - a) * f; o[k] = (k === 'defBonus' || k === 'bonusDmg') ? Math.round(v) : r1(v); }
        return o;
    }
    function statLine(o, cls, only) {
        return ORDER.filter((k) => o[k] > 0 && (!only || only(k))).map((k) => KEYLBL(cls, k) + ' ' + FMT[k](o[k])).join(' · ');
    }

    /* ============================ ESTADO ============================ */
    const S = { ref: null, acc: 0, rot: 0, ui: { open: false, tab: null }, lastSig: '', ftxt: 0, fsum: 0, mAcc: 0, syncSig: '', saveT: 0 };
    function ensure() {
        if (!gameOn()) return false;
        if (S.ref !== player) { S.ref = player; S.acc = 0; S.rot = 0; S.syncSig = ''; }
        if (!player.mimic || typeof player.mimic !== 'object' || Array.isArray(player.mimic)) player.mimic = {};
        for (const k of Object.keys(player.mimic)) {
            const v = player.mimic[k]; if (!PIECES[k] || !v || typeof v !== 'object') { delete player.mimic[k]; continue; }
            v.lvl = clampI(v.lvl, 1, MAXLVL, 1); v.xp = v.lvl >= MAXLVL ? 0 : clampI(v.xp, 0, 1e7, 0);
        }
        if (!Array.isArray(player.mimicSkins)) player.mimicSkins = [];
        player.mimicSkins = player.mimicSkins.filter((s, i, a) => SPECIAL[s] && a.indexOf(s) === i);
        for (const k of Object.keys(player.mimic)) { const v = player.mimic[k]; if (v.skin !== undefined && !(typeof v.skin === 'string' && v.skin !== 'violeta' && SK[v.skin] && skinUnlocked(v.skin, v.lvl))) delete v.skin; }
        try { convertBoxes(); } catch (e) { }
        player.mimicPct = clampI(player.mimicPct, 0, 100, 0);
        // toda peça encontrada (mochila, banco, equipada) tem estado
        const have = (it) => { if (it && PIECES[it.name] && !player.mimic[it.name]) player.mimic[it.name] = { lvl: 1, xp: 0 }; };
        player.inventory.forEach(have); (player.bank || []).forEach(have); (player.chest || []).forEach(have); SLOTS.forEach((s) => have(player.equipment[s]));
        return true;
    }
    const stOf = (n) => (player.mimic && player.mimic[n]) || { lvl: 1, xp: 0 };
    const lvlOf = (n) => stOf(n).lvl;
    const isMimic = (it) => !!(it && typeof it.name === 'string' && PIECES[it.name]);
    function equipped() {   // [{name, p, lvl}] das peças Mímicas equipadas (por nome)
        const out = []; if (!gameOn()) return out;
        for (const s of SLOTS) { const it = player.equipment[s]; if (it && PIECES[it.name] && PIECES[it.name].slot === s) out.push({ name: it.name, p: PIECES[it.name], lvl: lvlOf(it.name) }); }
        return out;
    }
    function where(name) {   // 'eq' | 'inv' | 'bank' | 'chest' | ''
        if (!gameOn()) return '';
        if (SLOTS.some((s) => player.equipment[s] && player.equipment[s].name === name)) return 'eq';
        if (player.inventory.some((i) => i && i.name === name)) return 'inv';
        if ((player.bank || []).some((i) => i && i.name === name)) return 'bank';
        if ((player.chest || []).some((i) => i && i.name === name)) return 'chest';
        return '';
    }
    const owned = (name) => !!where(name);

    /* ---------- set ---------- */
    function setInfo(cls) {
        const eq = equipped().filter((e) => e.p.cls === cls), n = eq.length, T = SET_N[cls], B = SETB[cls];
        const avg = n ? eq.reduce((a, e) => a + e.lvl, 0) / n : 1, full = n === T, sf = 1 + 0.5 * (avg - 1) / (MAXLVL - 1);
        const b = {}; let ratio = full ? 1 : (n >= 2 ? n / T : 0);
        if (ratio > 0) for (const k of Object.keys(B.base)) b[k] = r1(B.base[k] * sf * ratio);
        const ms = B.ms.map(([lv, add]) => ({ lvl: lv, add, on: full && Math.floor(avg) >= lv }));
        if (full) ms.forEach((m) => { if (m.on) for (const k of Object.keys(m.add)) b[k] = r1((b[k] || 0) + m.add[k]); });
        return { cls, n, T, avg: Math.floor(avg), full, partial: !full && n >= 2, b, ms, base: B.base };
    }
    function bonus() {   // { dmgPct por perícia, mregen } do que está equipado agora
        const o = { dmgPct: { combat: 0, ranged: 0, magic: 0 }, mregen: 0 };
        if (!gameOn()) return o;
        CLS_IDS.forEach((c) => { const si = setInfo(c); if (si.b.dmgPct) o.dmgPct[CLS[c].skill] += si.b.dmgPct; if (si.b.mregen) o.mregen += si.b.mregen; });
        return o;
    }
    function statSource() {   // fonte 'mimic' do Stats: atributos das peças equipadas + bônus de set
        const t = {}; if (!gameOn()) return t;
        const add = (o) => SKEYS.forEach((k) => { if (o[k] > 0) t[k] = (t[k] || 0) + o[k]; });
        equipped().forEach((e) => add(statsAt(e.p, e.lvl)));
        CLS_IDS.forEach((c) => add(setInfo(c).b));
        return t;
    }
    function registerStats() { try { if (window.Stats && Stats.addSource && !Stats.hasSource('mimic')) Stats.addSource('mimic', statSource); } catch (e) { } }

    /* ---------- itens: definição e sincronia com o nível ---------- */
    function def(p) {
        const C = CLS[p.cls], st = statsAt(p, 1);
        const it = { name: p.n, icon: p.icon, type: 'equipment', slot: p.slot, stackable: false, weight: p.w || 1, desc: p.desc + ' Uma relíquia viva que cresce junto de quem a veste.', mimic: p.cls, col: C.col };
        if (p.hat) it.hat = p.hat; if (p.robe) it.robe = true; if (p.tool) it.tool = p.tool; if (p.gem) it.gem = p.gem;
        if (st.defBonus) it.defBonus = st.defBonus; if (st.bonusDmg) it.bonusDmg = st.bonusDmg;
        return it;
    }
    function merge() {
        try {
            if (typeof itemDB === 'undefined') return;
            LIST.forEach((p) => { const d = def(p); const cur = itemDB[p.n]; if (!cur) itemDB[p.n] = d; else Object.assign(cur, d); });
            Object.keys(SPECIAL).forEach((id) => { const n = SPECIAL[id], d = { name: n, icon: '🎨', type: 'consumable', stackable: false, weight: 0.1, mimicSkin: id, desc: 'Libera a aparência "' + SK[id].n + '" para as suas peças Mímicas (use o item). ' + SK[id].d }; if (!itemDB[n]) itemDB[n] = d; else Object.assign(itemDB[n], d); });
            if (itemDB[BOX_OLD]) delete itemDB[BOX_OLD];   // Caixa Mímica e sua receita foram removidas
        } catch (e) { console.error('Mimic.merge', e); }
    }
    function syncItem(it) {   // aplica os campos fixos do catálogo + defesa/dano do nível atual + estágio/aparência
        const p = it && PIECES[it.name]; if (!p) return false; delete it.req; const d = def(p), st = statsAt(p, lvlOf(it.name)), sk = skinOf(it.name); let ch = false;
        d.col = skinCol(p, sk);
        for (const k of ['icon', 'type', 'slot', 'mimic', 'col', 'hat', 'robe', 'tool', 'gem', 'weight', 'desc']) { if (d[k] !== undefined && JSON.stringify(it[k]) !== JSON.stringify(d[k])) { it[k] = d[k]; ch = true; } }
        for (const k of ['defBonus', 'bonusDmg']) { const v = st[k] || 0; if ((it[k] || 0) !== v) { if (v) it[k] = v; else delete it[k]; ch = true; } }
        const ms = stageOf(lvlOf(it.name)); if (it.mst !== ms) { it.mst = ms; ch = true; }
        if (sk !== 'violeta') { if (it.msk !== sk) { it.msk = sk; ch = true; } } else if (it.msk !== undefined) { delete it.msk; ch = true; }
        const fm = formOf(it.name); if (fm) { if (it.mfm !== fm) { it.mfm = fm; ch = true; } } else if (it.mfm !== undefined) { delete it.mfm; ch = true; }
        if (it.ench) { delete it.ench; ch = true; }
        return ch;
    }
    function syncAll(force) {
        if (!gameOn()) return;
        let ch = !!force; const f = (it) => { if (it && PIECES[it.name] && syncItem(it)) ch = true; };
        player.inventory.forEach(f); (player.bank || []).forEach(f); (player.chest || []).forEach(f); SLOTS.forEach((s) => f(player.equipment[s]));
        if (ch) { try { Stats.invalidate && Stats.invalidate(); updateUI(); } catch (e) { } }
    }

    /* ============================ XP ============================ */
    function addXpTo(name, n) {   // devolve quantos níveis subiu
        const p = PIECES[name]; if (!p || !ensure()) return 0; n = Math.floor(Number(n)); if (!(n > 0)) return 0;
        const s = player.mimic[name] || (player.mimic[name] = { lvl: 1, xp: 0 }); if (s.lvl >= MAXLVL) return 0;
        s.xp += n; let up = 0;
        while (s.lvl < MAXLVL && s.xp >= need(s.lvl)) { s.xp -= need(s.lvl); s.lvl++; up++; }
        if (s.lvl >= MAXLVL) s.xp = 0;
        if (up) levelUp(name, s.lvl);
        return up;
    }
    function levelUp(name, lvl) {
        try {
            const p = PIECES[name]; syncAll(); Stats.invalidate && Stats.invalidate();
            say(name + ' subiu para o nível ' + lvl + '!', CLS[p.cls].gold); sfx('levelup');
            if (window.Art && Art.burst) Art.burst(player.x, player.y - 16, '#c58bff', 16, 1.5);
            if (typeof addFloatingText === 'function') addFloatingText(player.x, player.y - 52, 'Mímico Nv ' + lvl, '#c58bff');
            saveSoon();
        } catch (e) { }
    }
    function saveSoon() { try { if (typeof saveDataLogic === 'function') saveDataLogic(); } catch (e) { } }
    function targets() { return equipped().filter((e) => e.lvl < MAXLVL); }
    // XP ganho 'a': devolve o que o jogador mantém (a - desviado) e distribui o desviado entre as peças equipadas abaixo do nível 50
    function divert(a) {
        if (!(a > 0) || !isFinite(a) || !ensure()) return a;
        const pct = player.mimicPct | 0; if (pct <= 0) { S.acc = 0; return a; }
        const tg = targets(); if (!tg.length) { S.acc = 0; return a; }
        S.acc += a * pct; let m = Math.floor(S.acc / 100 + 1e-9); S.acc -= m * 100; if (S.acc < 0) S.acc = 0;
        if (m > a) { S.acc += (m - a) * 100; m = Math.floor(a); }
        if (m <= 0) return a;
        const base = Math.floor(m / tg.length); let rest = m - base * tg.length;
        tg.forEach((t) => { addXpTo(t.name, base); });
        while (rest > 0) { const t = tg[S.rot++ % tg.length]; addXpTo(t.name, 1); rest--; }
        S.fsum += m; const now = performance.now();
        if (now - S.ftxt > 1200) { try { addFloatingText(player.x, player.y - 34, '+' + S.fsum + ' XP Mímico', '#c58bff'); } catch (e) { } S.ftxt = now; S.fsum = 0; }
        S.dirty = true;
        return a - m;
    }
    function setPct(v) { if (!ensure()) return 0; player.mimicPct = clampI(v, 0, 100, 0); S.acc = 0; S.lastSig = ''; saveSoon(); render(true); return player.mimicPct; }

    /* ============================ APARÊNCIA ============================ */
    const skinUnlocked = (id, lvl) => !!SK[id] && (SK[id].lvl > 0 ? (lvl | 0) >= SK[id].lvl : !!(player.mimicSkins && player.mimicSkins.indexOf(id) >= 0));
    const skinOf = (name) => { const s = player && player.mimic && player.mimic[name]; return s && s.skin && SK[s.skin] && skinUnlocked(s.skin, s.lvl) ? s.skin : 'violeta'; };
    const formOf = (name) => { const s = player && player.mimic && player.mimic[name], p = PIECES[name]; return s && p && typeof s.form === 'string' && FORM_OK(p.slot, s.form) ? s.form : ''; };
    function setForm(name, id) {
        if (!ensure()) return false; const p = PIECES[name], s = player.mimic[name]; if (!p || !s || !FORMS[p.slot] || !FORM_OK(p.slot, id)) return false;
        if (id) s.form = id; else delete s.form; syncAll(true); S.lastSig = ''; saveSoon(); render(true); return true;
    }
    const skinCol = (p, id) => (id === 'violeta' || !SK[id] || !SK[id].col) ? CLS[p.cls].col : SK[id].col;
    function setSkin(name, id, quiet) {
        if (!ensure()) return false; const p = PIECES[name], s = player.mimic[name]; if (!p || !s || !SK[id]) return false;
        if (!skinUnlocked(id, s.lvl)) { if (!quiet) say(SK[id].lvl > 0 ? SK[id].n + ' libera no nível ' + SK[id].lvl + ' da peça.' : SK[id].n + ' é uma aparência especial, ainda não liberada.', '#e67e22'); return false; }
        if (id === 'violeta') delete s.skin; else s.skin = id;
        syncAll(true); S.lastSig = ''; saveSoon(); render(true); return true;
    }
    function setSkinAll(cls, id) {   // aplica em todas as peças do set que você tem e que já têm essa aparência liberada
        if (!ensure() || !CLS[cls] || !SK[id]) return 0; let n = 0, skip = 0;
        LIST.filter((p) => p.cls === cls && owned(p.n)).forEach((p) => { if (skinUnlocked(id, lvlOf(p.n))) { if (setSkin(p.n, id, true)) n++; } else skip++; });
        say(n ? SK[id].n + ' aplicada em ' + n + ' peça' + (n > 1 ? 's' : '') + (skip ? ' (' + skip + ' ainda sem essa aparência)' : '.') : 'Nenhuma peça sua tem a aparência ' + SK[id].n + ' liberada.', n ? '#c58bff' : '#e67e22');
        S.lastSig = ''; render(true); return n;
    }
    function useSkinItem(index) {   // consome "Aparência Mímica X" (presente do admin) e libera a aparência
        if (!ensure()) return false; const it = player.inventory[index]; const id = it && (it.mimicSkin || (itemDB[it.name] && itemDB[it.name].mimicSkin)); if (!it || !SK[id]) return false;
        if (player.mimicSkins.indexOf(id) >= 0) { say('Você já liberou a aparência ' + SK[id].n + '. Guarde o item.', '#e67e22'); return true; }
        player.inventory.splice(index, 1); player.mimicSkins.push(id); syncAll(true); S.lastSig = '';
        say('Aparência liberada: ' + SK[id].n + '! Escolha-a no painel dos Mímicos (N).', '#c58bff'); sfx('levelup'); try { Art.burst(player.x, player.y - 14, '#c58bff', 22, 1.7); updateUI(); } catch (e) { }
        saveSoon(); render(true); return true;
    }

    /* ============================ OBTENÇÃO (só por presente do admin) ============================ */
    /* Não existe drop nem receita. Peças chegam pelo correio (presente do DEV ou missão especial) como itens comuns; esta função cuida do duplicado e do aviso. */
    function bestClass() {
        let best = 'guerreiro', bv = -1; try { CLS_IDS.forEach((c) => { const sk = player.stats.skills[CLS[c].skill]; const v = sk ? sk.level : 1; if (v > bv) { bv = v; best = c; } }); } catch (e) { }
        return best;
    }
    function takeMail(name) {   // chamado pelo correio (hub.js) antes de pôr o item na mochila: peça já possuída vira XP (nunca há duas do mesmo nome)
        if (!PIECES[name] || !ensure()) return false; if (!owned(name)) { try { setTimeout(() => announce(name), 50); } catch (e) { } return false; }
        absorb(name); return true;
    }
    function absorb(name) {   // já tem a peça: o duplicado vira XP (60% do nível atual) ou 3.000 moedas no nível máximo
        const s = stOf(name);
        if (s.lvl >= MAXLVL) { try { addInvItem('Coins', 3000); } catch (e) { } say('Você já tem ' + name + ' no nível máximo: o duplicado virou 3.000 moedas.', '#c58bff'); }
        else { const x = Math.max(30, Math.round(need(s.lvl) * 0.6)); addXpTo(name, x); say('Você já tem ' + name + ': o duplicado foi absorvido (+' + x + ' XP).', '#c58bff'); }
        sfx('pickup'); saveSoon(); S.lastSig = '';
    }
    function announce(name) { const p = PIECES[name]; if (!p) return; say('Você recebeu uma relíquia rara: ' + name + '!', CLS[p.cls].gold); sfx('levelup'); try { Art.burst(player.x, player.y - 14, '#c58bff', 20, 1.7); } catch (e) { } }
    function grant(name, opt) {   // só admin (testes/uso próprio); jogadores comuns recebem pelo correio e o servidor reverte qualquer outra origem
        opt = opt || {}; if (typeof userRole === 'undefined' || userRole !== 'admin') return false;
        const p = PIECES[name]; if (!p || !ensure() || !itemDB[name]) return false;
        if (owned(name)) { absorb(name); return true; }
        if (!(typeof addInvItem === 'function' && addInvItem(name, 1))) return false;   // mochila cheia: nada é registrado (evita peça "possuída" sem item)
        if (!player.mimic[name]) player.mimic[name] = { lvl: 1, xp: 0 };
        try { addPickupText(name, 1); } catch (e) { }
        if (!opt.quiet) announce(name);
        syncAll(); saveSoon(); S.lastSig = ''; return true;
    }
    function convertBoxes() {   // a Caixa Mímica foi descontinuada: quem tinha uma recebe 5.000 moedas por caixa
        const cut = (list) => { let n = 0; for (let i = list.length - 1; i >= 0; i--) if (list[i] && list[i].name === BOX_OLD) { list.splice(i, 1); n++; } return n; };
        const n = cut(player.inventory) + cut(player.bank || []) + cut(player.chest || []); if (!n) return;
        try { addInvItem('Coins', 5000 * n); } catch (e) { }
        say('Sua Caixa Mímica foi trocada por ' + (5000 * n).toLocaleString('pt-BR') + ' moedas.', '#c58bff'); saveSoon();
    }

    /* ============================ TOOLTIP / ITEM ============================ */
    function brief(it) {   // uma linha para a barra de seleção da mochila
        const p = it && PIECES[it.name]; if (!p || !gameOn()) return '';
        const s = stOf(it.name), l = statLine(statsAt(p, s.lvl), p.cls, (k) => k !== 'defBonus' && k !== 'bonusDmg');
        return 'Mímico Nv ' + s.lvl + '/' + MAXLVL + (l ? ' · ' + l : '');
    }
    function tipHtml(it) {
        const p = it && PIECES[it.name]; if (!p || !gameOn()) return '';
        const s = stOf(it.name), C = CLS[p.cls], nx = s.lvl < MAXLVL ? need(s.lvl) : 0, cur = statsAt(p, s.lvl);
        let h = `<div class="tt-stat" style="color:#c58bff">Mímico · Nível ${s.lvl}/${MAXLVL}${nx ? ' · XP ' + s.xp + '/' + nx : ' (máx.)'}</div>`;
        const l = statLine(cur, p.cls, (k) => k !== 'defBonus' && k !== 'bonusDmg'); if (l) h += `<div class="tt-stat" style="color:#7fd0ff">${esc(l)}</div>`;
        const si = setInfo(p.cls), bt = bonusText(p.cls, si.base);
        h += `<div class="tt-stat" style="color:${C.gold}">${esc(C.name)} (${si.n}/${si.T} equipadas)${si.full ? ' ✔ completo' : ''}: ${esc(bt)}${si.full ? '' : ' (completo)'}</div>`;
        { const sk = skinOf(it.name), st = stageOf(s.lvl); h += `<div class="tt-stat" style="color:#c58bff">Estágio ${st + 1}/4 · ${STAGE_NAME[st]} · Aparência ${esc(SK[sk].n)}</div>`; }
        h += '<div class="tt-stat" style="color:#9a8fb0">Item pessoal: não pode ser trocado, vendido nem desmanchado. Evolui com o portador ' + TT('(painel dos Mímicos: tecla N)') + '.</div>';
        return h;
    }
    const bonusText = (cls, b) => ORDER.filter((k) => b[k] > 0).map((k) => KEYLBL(cls, k) + ' ' + FMT[k](b[k])).join(', ');
    let tipOn = 0;   // uma vez só: outros arquivos também embrulham a dica depois deste, e o bloco do Mímico saía repetido
    function wrapTip() { try { if (window.Stats && Stats.tipHtml && !tipOn) { const o = Stats.tipHtml; Stats.tipHtml = function (it) { let h = ''; try { h = o.apply(this, arguments); } catch (e) { } try { h += tipHtml(it); } catch (e) { } return h; }; tipOn = 1; } } catch (e) { } }

    /* ============================ ÍCONE E DESENHO ============================ */
    const hsl2rgb = (h, s, l) => { h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2; let r = 0, g = 0, b = 0; if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; } return Math.round((r + m) * 255) + ',' + Math.round((g + m) * 255) + ',' + Math.round((b + m) * 255); };
    const thOf = (it) => SK[it && it.msk] || SK.violeta;
    const colA = (th, now) => (th.rb ? hsl2rgb(now * 50, 0.85, 0.66) : th.a);
    const colB = (th, now) => (th.rb ? hsl2rgb(now * 50 + 150, 0.85, 0.76) : th.b);
    const ownState = (name) => { const s = gameOn() && player.mimic && player.mimic[name]; return s ? { skin: skinOf(name), stage: stageOf(s.lvl) } : { skin: 'violeta', stage: 0 }; };
    const iconKey = (name) => { const o = ownState(name); return o.skin + o.stage; };
    // ícone: aura (cor da aparência) atrás da peça e um "selo" de baú-mímico (tampa com olhinhos e dentes) no canto; o estágio acrescenta anel e brilhos
    function iconOverlay(g, SZ, it) {
        const p = PIECES[it && it.name]; if (!p) return; const st = ownState(it.name), TH = SK[st.skin], k = SZ / 64, now = 1.2, cA = colA(TH, now), cB = colB(TH, now), body = skinCol(p, st.skin), gold = TH.acc;
        g.save(); g.scale(k, k);
        g.globalCompositeOperation = 'destination-over';
        const r = g.createRadialGradient(32, 34, 4, 32, 34, 34); r.addColorStop(0, 'rgba(' + cA + ',.5)'); r.addColorStop(0.6, 'rgba(' + cA + ',.22)'); r.addColorStop(1, 'rgba(' + cA + ',0)');
        g.fillStyle = r; g.fillRect(0, 0, 64, 64);
        g.globalCompositeOperation = 'source-over';
        if (st.stage >= 2) { g.strokeStyle = 'rgba(' + cB + ',' + (st.stage >= 3 ? 0.85 : 0.5) + ')'; g.lineWidth = st.stage >= 3 ? 2.2 : 1.4; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.stroke(); }
        // selo no canto inferior direito
        const x = 38, y = 40; g.lineJoin = 'round';
        g.fillStyle = '#f4efe2'; g.strokeStyle = '#1b1109'; g.lineWidth = 1;
        for (let i = 0; i < 4; i++) { const tx = x + 2.5 + i * 4.6; g.beginPath(); g.moveTo(tx, y + 11); g.lineTo(tx + 2.3, y + 17); g.lineTo(tx + 4.6, y + 11); g.closePath(); g.fill(); g.stroke(); }
        g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x, y + 6); g.quadraticCurveTo(x + 11.5, y - 6, x + 23, y + 6); g.lineTo(x + 23, y + 12); g.closePath();
        const gr = g.createLinearGradient(x, y - 4, x + 23, y + 12); gr.addColorStop(0, 'rgb(' + cA + ')'); gr.addColorStop(0.5, body); gr.addColorStop(1, '#2d1650'); g.fillStyle = gr; g.fill(); g.lineWidth = 2.2; g.stroke();
        g.strokeStyle = gold; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + 1.5, y + 10.2); g.lineTo(x + 21.5, y + 10.2); g.stroke();
        for (const ex of [x + 7.2, x + 15.8]) { g.fillStyle = TH.eye; g.beginPath(); g.ellipse(ex, y + 5.4, 2.7, 2.3, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 1; g.strokeStyle = '#1b1109'; g.stroke(); g.fillStyle = '#1b1109'; g.beginPath(); g.ellipse(ex + 0.5, y + 5.6, 1.1, 1.4, 0, 0, Math.PI * 2); g.fill(); }
        if (st.stage >= 1) { g.fillStyle = TH.eye; g.strokeStyle = '#1b1109'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x + 11.5, y + 1.6, 1.6, 1.4, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }   // terceiro olho
        // brilho no objeto (mais brilhos a cada estágio)
        const star = (cx, cy, s) => { g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.28, cy - s * 0.28); g.lineTo(cx + s, cy); g.lineTo(cx + s * 0.28, cy + s * 0.28); g.lineTo(cx, cy + s); g.lineTo(cx - s * 0.28, cy + s * 0.28); g.lineTo(cx - s, cy); g.lineTo(cx - s * 0.28, cy - s * 0.28); g.closePath(); g.fill(); };
        g.fillStyle = 'rgba(' + cB + ',.9)'; star(12, 13, 6);
        if (st.stage >= 1) star(50, 12, 3.6); if (st.stage >= 2) star(8, 36, 3); if (st.stage >= 3) { star(54, 28, 3.2); star(26, 5, 2.8); }
        g.restore();
    }

    /* ---- desenho no personagem (chamado por art.js depois do corpo; pés em (0,0), vista 'side' olha para a direita) ---- */
    function fxParticle(ctx, TH, kind, x, y, s, a, t, k) {
        if (a <= 0.02) return;
        if (kind === 'wisp') { ctx.fillStyle = 'rgba(28,12,48,' + (0.32 * a).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, 1.6 + (1 - a) * 2.4, 0, 6.283); ctx.fill(); return; }
        if (kind === 'leaf') { ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + k); ctx.fillStyle = 'rgba(' + TH.a + ',' + (0.85 * a).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(0, 0, 1.9 * s, 0.9 * s, 0, 0, 6.283); ctx.fill(); ctx.restore(); return; }
        if (kind === 'star') { ctx.fillStyle = 'rgba(' + TH.b + ',' + (0.95 * a).toFixed(3) + ')'; const r = 1.9 * s; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.3, y - r * 0.3); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.3, y + r * 0.3); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.3, y + r * 0.3); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.3, y - r * 0.3); ctx.closePath(); ctx.fill(); return; }
        if (kind === 'ember') { ctx.fillStyle = 'rgba(' + (k % 2 ? TH.b : TH.a) + ',' + (0.95 * a).toFixed(3) + ')'; ctx.fillRect(x - 0.7 * s, y - 0.7 * s, 1.4 * s, 1.4 * s); return; }
        ctx.fillStyle = 'rgba(' + (kind === 'snow' ? TH.b : (k % 2 ? TH.b : TH.a)) + ',' + (0.9 * a).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(x, y, (kind === 'snow' ? 1.1 : 0.95) * s, 0, 6.283); ctx.fill();
    }
    /* ---- formas (cosmético escolhido pelo jogador): cabeça h_*, corpo b_* ---- */
    const FORMS = {
        head: [['', 'Padrão'], ['h_drac', 'Elmo draconiano'], ['h_horns', 'Chifres'], ['h_wing', 'Elmo alado'], ['h_ears', 'Orelhas de lobo'], ['h_crown', 'Coroa de luz']],
        weapon: [['', 'Padrão'], ['w_long', 'Arco longo'], ['w_recurve', 'Arco recurvo'], ['w_dragon', 'Arco de dragão'], ['w_elven', 'Arco élfico']],
        body: [['', 'Padrão'], ['b_wings', 'Asas de pena'], ['b_dragon', 'Asas de dragão'], ['b_cape', 'Capa'], ['b_spikes', 'Ombreiras de espinhos'], ['b_dracarm', 'Armadura draconiana']]
    };
    const FORM_OK = (slot, id) => !id || ((FORMS[slot] || []).some((f) => f[0] === id));
    const fmOf = (it, pre) => (it && typeof it.mfm === 'string' && it.mfm.indexOf(pre) === 0 ? it.mfm : '');
    const dark = (rgb, k) => String(rgb).split(',').map((v) => Math.round(Number(v) * k)).join(',');
    const OUTC = '#1b1109';
    function feather(g, len, w, c1, c2, rim) {   // pena ao longo de +x
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -w, len, 0); g.quadraticCurveTo(len * 0.45, w * 0.8, 0, 0); g.closePath();
        const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fill(); g.strokeStyle = rim; g.lineWidth = 0.5; g.stroke();
    }
    /* asas e capa: ficam ATRÁS do corpo (frente e lado, via art.js) e na frente dele nas costas */
    function bodyBack(ctx, view, B, info, now, TH) {
        const fb = fmOf(B, 'b_'); if (!fb || fb === 'b_spikes') return;
        const sx = info.sx || 1, sy = info.sy || 1, bob = info.bob || 0, cy = -22 * sy - bob, cA = colA(TH, now), cB = colB(TH, now), side = view === 'side';
        if (info.pxWings && (fb === 'b_wings' || fb === 'b_dragon')) return;   // modo pixel: asas da base comum (wings.js), desenhadas pelo pixelhook.js
        const f = Math.sin(now * 7.2), sgs = side ? [-1] : [-1, 1], scl = side ? 0.95 : 1;
        ctx.save(); ctx.lineJoin = 'round';
        if (fb === 'b_wings') {
            for (const sg of sgs) {
                const rx = side ? -2.2 * sx : sg * 4 * sx, ry = cy - 5, base = -0.55 + f * 0.55;
                for (let i = 5; i >= 0; i--) {
                    const len = [26, 29, 28, 25, 21, 16][i] * scl, a = base + i * 0.25 + Math.sin(now * 7.2 - i * 0.6) * 0.13 * (0.3 + i / 5), th = sg > 0 ? a : Math.PI - a;
                    ctx.save(); ctx.translate(rx, ry); ctx.rotate(th); feather(ctx, len, 4.4, 'rgba(' + cB + ',0.98)', 'rgba(' + cA + ',0.92)', 'rgba(' + dark(cA, 0.3) + ',0.7)'); ctx.restore();
                }
            }
        } else if (fb === 'b_dragon') {
            for (const sg of sgs) {
                const rx = side ? -2.4 * sx : sg * 4.6 * sx, ry = cy - 4.5, ph = now * 5.2, fl = -0.28 + Math.sin(ph) * 0.34, sc = (side ? 0.88 : 1.02) * scl, dir = side ? -1 : sg;
                const lag = (k) => Math.sin(ph - 0.7 - k * 0.35) * 0.1;   // pontas atrasam um pouco: bater de asa de verdade
                const P = (x, y, k) => { const a = fl + (k || 0), ca = Math.cos(a), sa = Math.sin(a); return [(x * ca - y * sa) * sc, (x * sa + y * ca) * sc]; };
                const E = P(8, -10), Wr = P(19, -23), T = [P(37, -19, lag(0)), P(35, -4, lag(1)), P(26, 8, lag(2)), P(15, 12, lag(3))], B0 = P(1, 7);
                ctx.save(); ctx.translate(rx, ry); ctx.scale(dir, 1);
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(E[0], E[1]); ctx.lineTo(Wr[0], Wr[1]); ctx.lineTo(T[0][0], T[0][1]);
                for (let k = 1; k < 4; k++) { const a = T[k - 1], b = T[k], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; ctx.quadraticCurveTo(mx + (Wr[0] - mx) * 0.32, my + (Wr[1] - my) * 0.32, b[0], b[1]); }
                ctx.quadraticCurveTo((T[3][0] + B0[0]) / 2 - 1, (T[3][1] + B0[1]) / 2 - 3, B0[0], B0[1]); ctx.closePath();
                const gr = ctx.createLinearGradient(0, 0, T[1][0], T[1][1]); gr.addColorStop(0, 'rgb(' + dark(cA, 0.55) + ')'); gr.addColorStop(0.6, 'rgb(' + dark(cA, 0.9) + ')'); gr.addColorStop(1, 'rgba(' + cB + ',0.92)');
                ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.9; ctx.stroke();
                ctx.strokeStyle = 'rgb(' + dark(cA, 0.35) + ')'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(E[0], E[1]); ctx.lineTo(Wr[0], Wr[1]); T.forEach((t) => { ctx.moveTo(Wr[0], Wr[1]); ctx.lineTo(t[0], t[1]); }); ctx.stroke();
                ctx.strokeStyle = 'rgba(' + cB + ',0.75)'; ctx.lineWidth = 0.7; ctx.stroke();
                ctx.fillStyle = 'rgb(' + dark(cB, 0.95) + ')'; ctx.strokeStyle = OUTC; ctx.lineWidth = 0.7;
                const spk = (px, py, ang, l) => { const c = Math.cos(ang), n = Math.sin(ang); ctx.beginPath(); ctx.moveTo(px - n * 1.7, py + c * 1.7); ctx.quadraticCurveTo(px + c * l * 0.5 - n * 0.6, py + n * l * 0.5 + c * 0.6, px + c * l, py + n * l); ctx.quadraticCurveTo(px + c * l * 0.4 + n * 0.8, py + n * l * 0.4 - c * 0.8, px + n * 1.7, py - c * 1.7); ctx.closePath(); ctx.fill(); ctx.stroke(); };
                spk(E[0], E[1], -1.25, 5.4); spk(Wr[0], Wr[1], -1.05, 8.2); for (let k = 0; k < 4; k++) spk(T[k][0], T[k][1], [-0.5, 0.1, 0.65, 1.2][k], 3.6);   // espinhos no cotovelo, no pulso e garras nas pontas
                ctx.fillStyle = 'rgb(' + dark(cB, 0.9) + ')'; ctx.beginPath(); ctx.moveTo(Wr[0] - 1.4, Wr[1] + 0.4); ctx.lineTo(Wr[0] + 1, Wr[1] - 4.2); ctx.lineTo(Wr[0] + 2, Wr[1] + 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();   // garra do pulso
                ctx.restore();
            }
        } else if (fb === 'b_cape') {
            const w1 = 6.4 * sx, wv = (k) => Math.sin(now * 2.8 + k) * 2.2, bot = cy + 17 + Math.sin(now * 3) * 1.2, bw = side ? 5 : 10.5 * sx;
            ctx.beginPath(); if (side) { ctx.moveTo(-2 * sx, cy - 6); ctx.quadraticCurveTo(-5 * sx - bw, cy + 4, -bw - 4 + wv(1), bot); ctx.lineTo(-1 * sx + wv(2), bot - 1); ctx.quadraticCurveTo(-1, cy + 6, 1.5 * sx, cy - 5); }
            else { ctx.moveTo(-w1, cy - 6); ctx.quadraticCurveTo(-bw - 3, cy + 5, -bw + wv(0), bot); ctx.quadraticCurveTo(-bw / 3, bot + 2 + wv(3), 0, bot - 1); ctx.quadraticCurveTo(bw / 3, bot + 2 + wv(5), bw + wv(1), bot); ctx.quadraticCurveTo(bw + 3, cy + 5, w1, cy - 6); }
            ctx.closePath(); const gr = ctx.createLinearGradient(0, cy - 6, 0, bot); gr.addColorStop(0, 'rgb(' + dark(cA, 0.75) + ')'); gr.addColorStop(1, 'rgb(' + dark(cA, 0.4) + ')'); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.8; ctx.stroke();
            ctx.strokeStyle = 'rgba(' + cB + ',0.85)'; ctx.lineWidth = 0.9; ctx.beginPath(); if (!side) { ctx.moveTo(-bw + wv(0) + 1, bot - 0.6); ctx.quadraticCurveTo(-bw / 3, bot + 1.4 + wv(3), 0, bot - 1.6); ctx.quadraticCurveTo(bw / 3, bot + 1.4 + wv(5), bw + wv(1) - 1, bot - 0.6); } ctx.stroke();
        }
        ctx.restore();
    }
    function dracArmor(ctx, view, info, now) {   // armadura draconiana: peitoral de escamas carmesim com friso dourado, ombreiras de chifres, cinto e saiotes
        const sx = info.sx || 1, sy = info.sy || 1, cy = -22 * sy - (info.bob || 0), side = view === 'side', back = view === 'back';
        const R = '#8e1b22', RD = '#3a0d10', RL = '#c0392b', G = '#e0b050', GD = '#8a6a22';
        const gold = () => { ctx.strokeStyle = G; ctx.lineWidth = 0.9; ctx.stroke(); };
        ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        const hw = (side ? 3.9 : 6.8) * sx, top = cy - 8.2, bot = cy + 7.6;
        // saiotes (placas sob o cinto)
        ctx.fillStyle = RD; ctx.strokeStyle = OUTC; ctx.lineWidth = 0.7;
        for (const k of (side ? [0] : [-1, 1])) { ctx.beginPath(); ctx.moveTo(k * hw * 0.95 - 2.6, bot); ctx.lineTo(k * hw * 0.95 + 2.6, bot); ctx.lineTo(k * hw * 0.95 + 1.6, bot + 4.4); ctx.lineTo(k * hw * 0.95 - 1.6, bot + 4.4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        // peitoral
        const gr = ctx.createLinearGradient(0, top, 0, bot); gr.addColorStop(0, RL); gr.addColorStop(0.45, R); gr.addColorStop(1, RD);
        ctx.beginPath(); ctx.moveTo(-hw, top + 1); ctx.quadraticCurveTo(0, top - 1.6, hw, top + 1); ctx.lineTo(hw * 0.78, bot); ctx.lineTo(-hw * 0.78, bot); ctx.closePath(); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.9; ctx.stroke();
        // escamas
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(20,0,2,0.55)'; ctx.lineWidth = 0.55;
        for (let r = 0; r < 5; r++) { const yy = top + 2.4 + r * 3.2; for (let c = -3; c <= 3; c++) { const xx = c * 3.4 * sx + (r % 2 ? 1.7 * sx : 0); ctx.beginPath(); ctx.arc(xx, yy, 1.9 * sx, 0.1, Math.PI - 0.1); ctx.stroke(); } }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(-hw, top + 1); ctx.quadraticCurveTo(0, top - 1.6, hw, top + 1); ctx.lineTo(hw * 0.78, bot); ctx.lineTo(-hw * 0.78, bot); ctx.closePath(); gold();
        if (back) { ctx.strokeStyle = G; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(0, bot); ctx.stroke(); ctx.fillStyle = G; for (let r = 0; r < 4; r++) { const yy = top + 1.6 + r * 4; ctx.beginPath(); ctx.moveTo(-1.5, yy + 1.8); ctx.lineTo(0, yy - 1.2); ctx.lineTo(1.5, yy + 1.8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.5; ctx.stroke(); } }
        else if (!side) {   // friso central e cabeça de dragão dourada no peito
            ctx.strokeStyle = GD; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, top + 5.6); ctx.lineTo(0, bot); ctx.stroke();
            ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(-3.6, top + 2.2); ctx.lineTo(-1.6, top + 3.2); ctx.lineTo(0, top + 6.2); ctx.lineTo(1.6, top + 3.2); ctx.lineTo(3.6, top + 2.2); ctx.lineTo(2.2, top + 5); ctx.lineTo(0.9, top + 7.4); ctx.lineTo(-0.9, top + 7.4); ctx.lineTo(-2.2, top + 5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.55; ctx.stroke();
            ctx.fillStyle = '#ffdf8a'; ctx.fillRect(-1.5, top + 4.2, 0.9, 0.7); ctx.fillRect(0.6, top + 4.2, 0.9, 0.7);
        } else { ctx.strokeStyle = G; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(1.2, top + 3); ctx.lineTo(1.6, bot - 1); ctx.stroke(); }
        // cinto
        ctx.fillStyle = '#1d0a0a'; ctx.fillRect(-hw * 0.8, bot - 1.6, hw * 1.6, 2.4); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.5; ctx.strokeRect(-hw * 0.8, bot - 1.6, hw * 1.6, 2.4);
        if (!back) { ctx.fillStyle = G; ctx.fillRect(side ? 0.2 : -1.3, bot - 1.8, 2.6, 2.8); ctx.strokeRect(side ? 0.2 : -1.3, bot - 1.8, 2.6, 2.8); }
        // ombreiras com chifres
        const pauld = (x, sg) => { ctx.beginPath(); ctx.ellipse(x, cy - 6.4, 3.6, 3, sg * 0.3, 0, Math.PI * 2); ctx.fillStyle = R; ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.8; ctx.stroke(); ctx.strokeStyle = G; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, cy - 6.4, 2.4, 1.9, sg * 0.3, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = G; for (const [dx, dy, ang, h] of [[-1.2, -2.2, -0.35, 5.6], [1.4, -2, 0.3, 4.4]]) { ctx.save(); ctx.translate(x + dx * sg, cy - 6.4 + dy); ctx.rotate(ang * sg); ctx.beginPath(); ctx.moveTo(-1.5, 0); ctx.quadraticCurveTo(-0.6, -h * 0.6, sg * 0.8, -h); ctx.quadraticCurveTo(1.2, -h * 0.4, 1.5, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.5; ctx.stroke(); ctx.restore(); } };
        if (side) pauld(0.4 * sx, 1); else { pauld(-hw - 0.8, -1); pauld(hw + 0.8, 1); }
        ctx.restore();
    }
    function bodyFront(ctx, view, B, info, now, TH) {   // ombreiras de espinhos
        if (fmOf(B, 'b_') === 'b_dracarm') return dracArmor(ctx, view, info, now);
        if (fmOf(B, 'b_') !== 'b_spikes') return; const sx = info.sx || 1, sy = info.sy || 1, cy = -22 * sy - (info.bob || 0), col = TH.col || '#8a5ad0', side = view === 'side';
        const spike = (x, y, a, h) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-2.4, 0); ctx.lineTo(0, -h); ctx.lineTo(2.4, 0); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.7; ctx.stroke(); ctx.fillStyle = TH.acc; ctx.beginPath(); ctx.moveTo(-0.9, -h * 0.55); ctx.lineTo(0, -h); ctx.lineTo(0.9, -h * 0.55); ctx.fill(); ctx.restore(); };
        if (side) { spike(0.5 * sx, cy - 6.6, -0.35, 7); spike(-1.6 * sx, cy - 6, -0.8, 5); }
        else for (const sg of [-1, 1]) { spike(sg * 7 * sx, cy - 6.2, sg * 0.5, 8); spike(sg * 8.4 * sx, cy - 4.6, sg * 1.0, 5.5); }
    }
    function headForm(ctx, view, H, info, now, TH, hat) {
        const fh = fmOf(H, 'h_'); if (!fh || (info.pxWings && fh === 'h_wing')) return; const hy = info.hy, top = hy - 7.4 - (hat === 'wizard' ? 11 : 0), side = view === 'side', cA = colA(TH, now), cB = colB(TH, now);
        const col = TH.col || '#8a5ad0', acc = TH.acc, f = Math.sin(now * 5); ctx.save(); ctx.lineJoin = 'round';
        const fill = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUTC; ctx.lineWidth = 0.7; ctx.stroke(); };
        if (fh === 'h_horns') {
            for (const sg of (side ? [-1] : [-1, 1])) { const x0 = side ? -1.5 : sg * 4.4, k = side ? -1 : sg; ctx.beginPath(); ctx.moveTo(x0, top + 3); ctx.quadraticCurveTo(x0 + k * 5, top - 0.5, x0 + k * 3.4, top - 8); ctx.quadraticCurveTo(x0 + k * 1.2, top - 2.6, x0 - k * 1.6, top + 2.4); ctx.closePath(); fill(col); ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(x0 + k * 3.4, top - 7.4, 0.9, 0, 6.3); ctx.fill(); }
        } else if (fh === 'h_drac') {
            const metal = 'rgb(' + dark(cA, 0.62) + ')', hi = 'rgb(' + dark(cA, 0.95) + ')', gold = acc || '#e8c469';
            if (side) {
                ctx.beginPath(); ctx.moveTo(4.6, hy - 1.2); ctx.quadraticCurveTo(5.4, top - 0.4, 0.5, top - 1.4); ctx.quadraticCurveTo(-6.4, top - 0.6, -7.2, hy + 1.6); ctx.lineTo(-5.4, hy + 2.8); ctx.quadraticCurveTo(-4.4, hy - 0.4, 0, hy - 3.2); ctx.quadraticCurveTo(3.2, hy - 3.6, 4.6, hy - 1.2); ctx.closePath(); fill(metal);
                ctx.beginPath(); ctx.moveTo(1, top - 0.8); ctx.quadraticCurveTo(-4, top - 1, -6, hy - 3); ctx.strokeStyle = hi; ctx.lineWidth = 1; ctx.stroke();
                ctx.beginPath(); ctx.moveTo(-1.5, top + 1.4); ctx.quadraticCurveTo(-9, top - 1.5, -15.5, top - 8.5); ctx.quadraticCurveTo(-10, top + 0.4, -4.2, top + 4.6); ctx.closePath(); fill(hi);   // chifre varrido para trás
                for (let i = 0; i < 3; i++) { const x = 1.5 - i * 3; ctx.beginPath(); ctx.moveTo(x + 1.3, top - 0.6 + i * 0.4); ctx.lineTo(x - 1.2, top - 5 + i * 0.9); ctx.lineTo(x - 1.6, top - 0.4 + i * 0.4); ctx.closePath(); fill(gold); }
                ctx.beginPath(); ctx.moveTo(1.5, hy - 2.6); ctx.lineTo(5.4, hy - 1.8); ctx.lineTo(5.4, hy - 0.2); ctx.lineTo(1.5, hy - 0.8); ctx.closePath(); fill(gold);
            } else {
                for (const sg of [-1, 1]) {   // chifres curvos saindo das têmporas
                    ctx.beginPath(); ctx.moveTo(sg * 5.2, top + 4.2); ctx.quadraticCurveTo(sg * 13.5, top + 3.2, sg * 12.6, top - 5.5); ctx.quadraticCurveTo(sg * 12, top - 9.5, sg * 9.6, top - 11.2); ctx.quadraticCurveTo(sg * 10.6, top - 5, sg * 8.2, top + 0.4); ctx.quadraticCurveTo(sg * 6.8, top + 1.8, sg * 3.4, top + 2.8); ctx.closePath(); fill(hi);
                    ctx.beginPath(); ctx.moveTo(sg * 6.4, hy + 0.2); ctx.lineTo(sg * 10.6, hy + 4.4); ctx.lineTo(sg * 6.4, hy + 3.8); ctx.closePath(); if (view !== 'back') fill(metal);   // aleta da bochecha
                }
                ctx.beginPath(); ctx.moveTo(-7, hy - 1.6); ctx.quadraticCurveTo(-7.6, top - 1.6, 0, top - 2.2); ctx.quadraticCurveTo(7.6, top - 1.6, 7, hy - 1.6); ctx.lineTo(5.2, hy - 3.4); ctx.quadraticCurveTo(0, hy - 5.4, -5.2, hy - 3.4); ctx.closePath(); fill(metal);   // calota
                ctx.beginPath(); ctx.moveTo(-4.6, top + 0.2); ctx.quadraticCurveTo(0, top - 2.6, 4.6, top + 0.2); ctx.strokeStyle = hi; ctx.lineWidth = 1; ctx.stroke();
                ctx.beginPath(); ctx.moveTo(-1.8, top - 1.4); ctx.lineTo(0, top - 8.4); ctx.lineTo(1.8, top - 1.4); ctx.closePath(); fill(gold);   // crista
                if (view !== 'back') { ctx.beginPath(); ctx.moveTo(-6.4, hy - 2.8); ctx.lineTo(6.4, hy - 2.8); ctx.lineTo(5.6, hy - 4); ctx.lineTo(-5.6, hy - 4); ctx.closePath(); fill(gold); ctx.fillStyle = '#ffdca0'; ctx.beginPath(); ctx.arc(0, hy - 3.4, 0.9, 0, 6.3); ctx.fill(); }
            }
        } else if (fh === 'h_ears') {
            for (const sg of (side ? [1] : [-1, 1])) { const x0 = side ? -1.6 : sg * 4.4; ctx.beginPath(); ctx.moveTo(x0 - sg * 3, top + 3); ctx.lineTo(x0 + sg * 1.6, top - 6.4); ctx.lineTo(x0 + sg * 3.2, top + 2.8); ctx.closePath(); fill(col); ctx.fillStyle = 'rgba(' + cB + ',0.85)'; ctx.beginPath(); ctx.moveTo(x0 - sg * 0.8, top + 2.2); ctx.lineTo(x0 + sg * 1.5, top - 3.6); ctx.lineTo(x0 + sg * 2.4, top + 2); ctx.fill(); }
        } else if (fh === 'h_wing') {
            for (const sg of (side ? [-1] : [-1, 1])) { const rx = side ? -0.5 : sg * 6.6, ry = hy - 1; for (let i = 2; i >= 0; i--) { const a = -0.5 + f * 0.4 + i * 0.4 + Math.sin(now * 5 - i) * 0.1, th = sg > 0 ? a : Math.PI - a; ctx.save(); ctx.translate(rx, ry); ctx.rotate(th); feather(ctx, [11, 12, 9][i], 2.6, 'rgba(' + cB + ',0.98)', 'rgba(' + cA + ',0.92)', 'rgba(' + dark(cA, 0.3) + ',0.7)'); ctx.restore(); } }
        } else if (fh === 'h_crown') {
            const w = side ? 4.6 : 7, y = top - 3.5 + Math.sin(now * 2) * 0.8; ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(0, y, 0, 0, y, 11); g.addColorStop(0, 'rgba(' + cB + ',0.45)'); g.addColorStop(1, 'rgba(' + cB + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, y, 11, 0, 6.3); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
            ctx.beginPath(); ctx.moveTo(-w, y + 2.6); for (let i = 0; i < 5; i++) { ctx.lineTo(-w + (i + 0.5) * (2 * w / 5), y - 3.4); ctx.lineTo(-w + (i + 1) * (2 * w / 5), y + (i === 4 ? 2.6 : 0.6)); } ctx.lineTo(w, y + 2.6); ctx.closePath(); fill('rgba(' + cB + ',0.92)');
        }
        ctx.restore();
    }
    /* luz própria no escuro (chamado pelo env.js depois da escuridão): quem veste Mímico emite um brilho suave da cor do tema */
    function lights(ctx, off, k) {
        try {
            const one = (eq, x, y) => {
                if (!eq) return; const ps = ['body', 'head', 'weapon', 'shield'].map((s) => eq[s]).filter((it) => it && PIECES[it.name]); if (!ps.length) return;
                const S = ps.reduce((m, it) => Math.max(m, it.mst | 0), 0), TH = thOf(ps[0]), c = colA(TH, performance.now() / 1000), r = 44 + 14 * S, a = Math.min(0.5, (0.2 + 0.06 * S) * k) * (0.88 + 0.12 * Math.sin(performance.now() / 420));
                const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + c + ',' + a.toFixed(3) + ')'); g.addColorStop(0.5, 'rgba(' + c + ',' + (a * 0.35).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
            };
            if (gameOn()) one(player.equipment, (player.renderX != null ? player.renderX : player.x) + off.x, (player.renderY != null ? player.renderY : player.y) + off.y - 16);
            if (typeof otherPlayers !== 'undefined') for (const u of Object.keys(otherPlayers)) { const o = otherPlayers[u]; if (!o || !o.equipment) continue; one(o.equipment, (o.displayX !== undefined ? o.displayX : o.x) + off.x, (o.displayY !== undefined ? o.displayY : o.y) + off.y - 16); }
        } catch (e) { }
    }
    function under(ctx, view, equip, info, now) { if (info && info.noForms) return; const B = equip && equip.body && PIECES[equip.body.name] ? equip.body : null; if (B && view !== 'back') bodyBack(ctx, view, B, info, now, thOf(B)); }
    // quais asas a roupa tem e de que cor (o modo pixel desenha com PX.Wings): { body: 'dragon' | 'feather' | null, head: bool, ... }
    function wingsOf(equip, now) {
        if (!equip) return null; const mm = (it) => (it && typeof it.name === 'string' && PIECES[it.name] ? it : null), B = mm(equip.body), H = mm(equip.head), fb = fmOf(B, 'b_');
        const body = fb === 'b_dragon' ? 'dragon' : fb === 'b_wings' ? 'feather' : null, head = fmOf(H, 'h_') === 'h_wing'; if (!body && !head) return null;
        const hx = (rgb) => '#' + String(rgb).split(',').map((v) => Math.max(0, Math.min(15, Math.round(Number(v) / 17))).toString(16).repeat(2)).join('');   // cor em degraus: tema que muda de cor não enche o cache
        const pal = (it) => { const t = thOf(it); return [hx(colA(t, now)), hx(colB(t, now))]; };
        return { body, bodyC: body ? pal(B) : null, head, headC: head ? pal(H) : null };
    }
    // só as formas (asas, capa, ombreiras, armadura draconiana, elmos), para quem desenha o resto à parte (modo pixel): layer 'under' = atrás do corpo, 'over' = por cima
    function forms(ctx, view, equip, info, now, layer) {
        if (!equip || !info) return; const mm = (it) => (it && typeof it.name === 'string' && PIECES[it.name] ? it : null), H = mm(equip.head), B = mm(equip.body);
        if (layer === 'under') { if (B && view !== 'back') bodyBack(ctx, view, B, info, now, thOf(B)); return; }
        if (B && view === 'back') bodyBack(ctx, view, B, info, now, thOf(B));
        if (B && !info.noForms) bodyFront(ctx, view, B, info, now, thOf(B));
        if (H && !info.noForms) headForm(ctx, view, H, info, now, thOf(H), H.hat);
    }
    function overlay(ctx, view, equip, info, now) {
        if (!equip || !info) return;
        const mm = (it) => (it && typeof it.name === 'string' && PIECES[it.name] ? it : null);
        const H = mm(equip.head), B = mm(equip.body), W = mm(equip.weapon), SH = mm(equip.shield); if (!(H || B || W || SH)) return;
        const stg = (it) => (it ? it.mst | 0 : 0), S = Math.max(stg(H), stg(B), stg(W), stg(SH)), main = B || H || W || SH, TM = thOf(main);
        const front = view === 'front', back = view === 'back', side = view === 'side';
        const pulse = 0.5 + 0.5 * Math.sin(now * 2.3), sx = info.sx || 1, sy = info.sy || 1, bob = info.bob || 0;
        const cy = -22 * sy - bob, hy = info.hy, blink = (now % 4.3) < 0.13, kk = 1 + 0.2 * S;
        const glow = (x, y, r, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + c + ',' + Math.min(0.5, a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
        const cA = colA(TM, now), cB = colB(TM, now);
        if (B && back && !info.noForms) bodyBack(ctx, view, B, info, now, thOf(B));   // costas: asas/capa por cima do corpo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (B) glow(0, cy, 11 * sx * (1 + 0.08 * S), colA(thOf(B), now), (0.07 + 0.06 * pulse) * kk);
        if (H) glow(0, hy, 8 * (1 + 0.06 * S), colA(thOf(H), now), (0.06 + 0.06 * pulse) * kk);
        if (W && info.hand) glow(info.hand.x, info.hand.y - 6, 7, colB(thOf(W), now), (0.06 + 0.07 * pulse) * kk);
        if (SH && info.handL && front) glow(info.handL.x - 1, info.handL.y - 4.4, 6, colA(thOf(SH), now), (0.06 + 0.06 * pulse) * kk);
        if (S >= 3) {   // halo fino sobre a cabeça
            const hh = hy - ((H && H.hat === 'wizard') ? 22 : 12) * sy;
            ctx.strokeStyle = 'rgba(' + cB + ',' + (0.4 + 0.25 * pulse).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, hh, 7 * (side ? 0.7 : 1), 2, 0, 0, Math.PI * 2); ctx.stroke();
        }
        // uma faísca girando por peça (discreto)
        const sp = (cx, cy2, rx, ry, ph, a) => { const t = now * 1.4 + ph; ctx.fillStyle = 'rgba(' + cB + ',' + (a * (0.5 + 0.5 * Math.sin(t * 2))).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(cx + Math.cos(t) * rx, cy2 + Math.sin(t) * ry, 0.8, 0, Math.PI * 2); ctx.fill(); };
        if (B) sp(0, cy, 8, 9, 0, 0.7); if (H) sp(0, hy - 2, 9, 4, 1.4, 0.7);
        if (S >= 2) {   // duas runas orbitando
            for (let i = 0; i < 2; i++) {
                const a = now * 1.3 + i * 3.14, dx = Math.cos(a) * 15 * sx, dz = Math.sin(a), ry = cy + dz * 4 - 2; const al = 0.3 + 0.3 * (side ? 1 : (dz > 0 ? 1 : 0.35));
                ctx.save(); ctx.translate(dx, ry); ctx.rotate(a); ctx.strokeStyle = 'rgba(' + cB + ',' + al.toFixed(3) + ')'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-1.8, 1.6); ctx.lineTo(0, -2); ctx.lineTo(1.8, 1.6); ctx.moveTo(-1.2, 0.3); ctx.lineTo(1.2, 0.3); ctx.stroke(); ctx.restore();
            }
        }
        // partículas do tema (poucas)
        const nP = Math.min(5, 1 + S), fx = TM.fx;
        for (let i = 0; i < nP; i++) {
            const ph = (now * (fx === 'snow' || fx === 'leaf' ? 0.28 : 0.42) + i / nP) % 1, wob = Math.sin(i * 12.9 + now * 1.6) * (fx === 'snow' ? 11 : 9) * sx;
            const rising = !(fx === 'snow' || fx === 'leaf'), y = rising ? (cy + 12 - ph * 42) : (cy - 26 + ph * 38), a = Math.sin(ph * Math.PI) * 0.75;
            if (fx === 'wisp') { ctx.globalCompositeOperation = 'source-over'; fxParticle(ctx, TM, fx, wob, y, 1, a, now, i); ctx.globalCompositeOperation = 'lighter'; }
            else fxParticle(ctx, TM, fx === 'ring' ? 'spark' : fx === 'prism' ? 'snow' : fx, wob, y, 1, a, now, i);
        }
        if (TM.fx === 'ring' && B) { ctx.strokeStyle = 'rgba(' + cA + ',' + (0.35 + 0.25 * pulse).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, hy - 2, 8.5, 2.4, 0, 0, 6.283); ctx.stroke(); }
        ctx.restore();
        if (B && !info.noForms) bodyFront(ctx, view, B, info, now, thOf(B));
        if (H && !info.noForms) headForm(ctx, view, H, info, now, thOf(H), H.hat);
        const eyeC = (it) => thOf(it).eye;
        const FACES = false;   // olhos/dentes nas peças ficaram estranhos: só o brilho, as runas e as formas ficam
        const eye = (x, y, rx, ry, dir, c) => {
            if (!FACES) return;
            ctx.fillStyle = c || TM.eye; ctx.strokeStyle = '#1b1109'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(x, y, rx, blink ? 0.25 : ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            if (!blink) { ctx.fillStyle = '#1b1109'; ctx.beginPath(); ctx.ellipse(x + (dir || 0) * 0.35, y + 0.1, rx * 0.38, ry * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }
        };
        if (B) {
            const ec = eyeC(B), sB = stg(B);
            if (front) {
                eye(-2.4 * sx, cy - 3.4, 1.25, 1.2, 0, ec); eye(2.4 * sx, cy - 3.4, 1.25, 1.2, 0, ec);
                if (sB >= 1) { eye(-7.2 * sx, cy - 6.4, 0.85, 0.8, 0, ec); eye(7.2 * sx, cy - 6.4, 0.85, 0.8, 0, ec); }   // olhos nos ombros
                if (sB >= 2) eye(0, cy - 6.4, 0.95, 0.9, 0, ec);   // terceiro olho
                if (FACES) {const ty = cy + 5.6; ctx.strokeStyle = 'rgba(30,8,50,.85)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-4.4 * sx, ty); ctx.quadraticCurveTo(0, ty + 1.4, 4.4 * sx, ty); ctx.stroke();
                ctx.fillStyle = '#f7f1e0'; ctx.strokeStyle = '#1b1109'; ctx.lineWidth = 0.35; const nT = sB >= 2 ? 7 : 5, stp = sB >= 2 ? 1.35 : 2; }
                for (let i = 0; i < nT; i++) { const tx = (-(nT - 1) / 2 + i) * stp * sx; const edge = i === 0 || i === nT - 1; ctx.beginPath(); ctx.moveTo(tx - 0.9, ty + 0.5 + (edge ? 0 : 0.5)); ctx.lineTo(tx, ty + (sB >= 2 ? 3.1 : 2.6)); ctx.lineTo(tx + 0.9, ty + 0.5 + (edge ? 0 : 0.5)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
                if (sB >= 1) { ctx.strokeStyle = 'rgba(' + colB(thOf(B), now) + ',' + (0.5 + 0.3 * pulse).toFixed(2) + ')'; ctx.lineWidth = 0.7; for (const sg of [-1, 1]) { const rx = sg * 8.6 * sx; ctx.beginPath(); ctx.moveTo(rx, cy - 1); ctx.lineTo(rx, cy + 7); for (let i = 0; i < 3; i++) { ctx.moveTo(rx - 0.9, cy + i * 2.6); ctx.lineTo(rx + 0.9, cy + i * 2.6); } ctx.stroke(); } }
            } else if (side) {
                eye(3.2 * sx, cy - 3.4, 1.15, 1.2, 1, ec); if (sB >= 1) eye(3.6 * sx, cy - 6.4, 0.8, 0.75, 1, ec);
                if (FACES) {ctx.fillStyle = '#f7f1e0'; ctx.strokeStyle = '#1b1109'; ctx.lineWidth = 0.35; const nT = sB >= 2 ? 3 : 2;
                for (let i = 0; i < nT; i++) { const ty = cy + 2.2 + i * 2.4; ctx.beginPath(); ctx.moveTo(4.6 * sx, ty); ctx.lineTo(2.8 * sx, ty + 0.9); ctx.lineTo(4.6 * sx, ty + 1.8); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
                if (sB >= 1) { ctx.strokeStyle = 'rgba(' + colB(thOf(B), now) + ',' + (0.5 + 0.3 * pulse).toFixed(2) + ')'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-1 * sx, cy - 2); ctx.lineTo(-1 * sx, cy + 6); ctx.moveTo(-2 * sx, cy); ctx.lineTo(0, cy); ctx.moveTo(-2 * sx, cy + 3); ctx.lineTo(0, cy + 3); ctx.stroke(); }
            } else {   // costas: costura com runa
                ctx.strokeStyle = 'rgba(' + colB(thOf(B), now) + ',' + (0.5 + 0.3 * pulse).toFixed(2) + ')'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-3 * sx, cy - 5); ctx.lineTo(0, cy - 2); ctx.lineTo(3 * sx, cy - 5); ctx.moveTo(0, cy - 2); ctx.lineTo(0, cy + 6); ctx.stroke();
                if (sB >= 1) { ctx.beginPath(); ctx.arc(0, cy + 1, 4.6, 0.3, Math.PI - 0.3); ctx.moveTo(-5 * sx, cy - 4); ctx.lineTo(-5 * sx, cy + 4); ctx.moveTo(5 * sx, cy - 4); ctx.lineTo(5 * sx, cy + 4); ctx.stroke(); }
                if (sB >= 2) eye(0, cy - 7, 0.9, 0.85, 0, ec);
            }
        }
        if (H && front && H.hat === 'helmet') { const ec = eyeC(H); eye(-2.5, hy + 0.9, 0.95, 0.8, 0, ec); eye(2.5, hy + 0.9, 0.95, 0.8, 0, ec); if (stg(H) >= 2) eye(0, hy - 1.6, 0.8, 0.75, 0, ec); }
        if (H && side && H.hat === 'helmet') { eye(3.6, hy + 0.7, 0.9, 0.8, 1, eyeC(H)); if (stg(H) >= 2) eye(2.6, hy - 1.6, 0.7, 0.65, 1, eyeC(H)); }
        if (SH) {
            if (front && info.handL) eye(info.handL.x - 1, info.handL.y - 4.4, 2.1, 1.5, 0, eyeC(SH));
            else if (back) eye(0, -21.6 * sy - bob, 2.1, 1.5, 0, eyeC(SH));
        }
    }

    /* ---- prévia do boneco (painel): usa a aparência e o estágio reais (ou um estágio de teste) ---- */
    function previewEquip(cls, stageForce) {
        const eq = { head: null, body: null, weapon: null, shield: null };
        LIST.filter((p) => p.cls === cls && owned(p.n)).forEach((p) => {
            if (eq[p.slot] === undefined) return; const sk = skinOf(p.n), lv = lvlOf(p.n);
            const it = Object.assign({}, itemDB[p.n] || def(p)); it.col = skinCol(p, sk); it.mst = stageForce != null ? stageForce : stageOf(lv); if (sk !== 'violeta') it.msk = sk; else delete it.msk; const fm = formOf(p.n); if (fm) it.mfm = fm; else delete it.mfm; eq[p.slot] = it;
        });
        return eq;
    }
    function aura(g, W, H) { const r = g.createRadialGradient(W / 2, H * 0.58, 6, W / 2, H * 0.58, W * 0.7); r.addColorStop(0, 'rgba(130,85,200,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H); }
    /* personagem grande ao lado da janela: mostra você com as peças Mímicas da aba (formas/aparências na hora) por cima do que já veste */
    function bigPreview(w, t, eq, look) {
        let c0, el = $('mm-big'); const host = w.parentNode; const hw = host ? host.clientWidth / UIWin.z() : 0, bw = Math.min(300, Math.floor((hw - Math.min(460, hw - 24)) / 2) - 18), narrow = bw < 150 || document.documentElement.classList.contains('touch');   // celular: a janela ocupa a tela toda, então a prévia grande vai dentro dela (.mm-solo)
        w.classList.toggle('mm-solo', narrow);
        if (!el) { el = document.createElement('div'); el.id = 'mm-big'; el.innerHTML = '<canvas width="300" height="420"></canvas><div class="mm-bv"></div>'; host.appendChild(el);
            el.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { S.ui.bigView = b.dataset.v; el._v = null; } }); }
        el.style.display = narrow ? 'none' : 'block'; if (narrow) return; el.style.width = bw + 'px'; el.style.left = Math.max(6, Math.floor(hw / 2 - Math.min(460, hw - 24) / 2 - bw - 22)) + 'px'; c0 = el.querySelector('canvas'); c0.style.width = bw + 'px'; c0.style.height = Math.round(bw * 1.4) + 'px';
        const bv = S.ui.bigView || 'auto'; if (el._v !== bv) { el._v = bv; el.querySelector('.mm-bv').innerHTML = [['auto', 'Girar'], ['front', 'Frente'], ['side', 'Lado'], ['back', 'Costas']].map((x) => `<button class="mm-pb${bv === x[0] ? ' on' : ''}" data-v="${x[0]}">${x[1]}</button>`).join(''); }
        const view = bv === 'auto' ? ['front', 'side', 'back', 'side'][Math.floor(t / 2.2) % 4] : bv, c = c0;
        const base = (gameOn() && player.equipment) || {}, E = {}; ['head', 'body', 'weapon', 'shield'].forEach((sl) => { E[sl] = eq[sl] || base[sl] || null; });
        try { Art.drawPortrait(c, look, view, { t, equip: E, back: aura }); } catch (e) { console.error(e); }
    }
    function drawPreviews() {
        const w = $('mimic-win'); if (!w || !S.ui.open || !window.Art || !Art.drawLook) return; const t = performance.now() / 1000;
        try { bigPreview(w, t, previewEquip(S.ui.tab, S.ui.pvStage), (gameOn() && player.look) || (Art.defaultLook ? Art.defaultLook() : null)); } catch (e) { }
        const eq = previewEquip(S.ui.tab, S.ui.pvStage); const look = (gameOn() && player.look) || (Art.defaultLook ? Art.defaultLook() : null);
        ['front', 'side', 'back'].forEach((v) => {
            const c = $('mm-pv-' + v); if (!c) return;
            try { Art.drawPortrait(c, look, v, { t, equip: eq, back: aura }); } catch (e) { console.error(e); }
        });
    }

    /* ============================ PAINEL ============================ */
    const CSS = `
#mimic-win{display:none;position:absolute;z-index:131;left:50%;top:12px;transform:translateX(-50%);width:min(460px,calc(100% - 24px));max-height:calc(100% - 28px);flex-direction:column;gap:7px;padding:10px;border-radius:14px;color:var(--text,#eadfc4);background:linear-gradient(#2a1a3a,#150d20);border:3px solid #6a3fa0;box-shadow:0 0 0 2px #000,0 14px 40px rgba(0,0,0,.7),0 0 24px rgba(160,100,255,.25);font-family:var(--sans,sans-serif)}
#mimic-win.on{display:flex}
#mm-big{display:none;position:absolute;z-index:130;top:12px;width:300px;padding:8px;border-radius:14px;background:linear-gradient(#2a1a3a,#150d20);border:3px solid #6a3fa0;box-shadow:0 0 0 2px #000,0 14px 40px rgba(0,0,0,.7)} #mm-big canvas{display:block} #mm-big .mm-bv{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;margin-top:6px} #mm-big .mm-pb{min-height:28px;padding:0 6px;border-radius:8px;border:1px solid #000;background:#33204a;color:#eadfc4;font:700 .7rem var(--sans,sans-serif);cursor:pointer} #mm-big .mm-pb.on{background:#6a3fa0;color:#fff}
#mimic-win .mm-h{display:flex;align-items:center;gap:6px;flex-wrap:wrap} #mimic-win .mm-t{font:700 1rem var(--serif,Georgia,serif);color:#e8c469;margin-right:auto}
#mimic-win .mm-x{width:32px;height:32px;border-radius:50%;border:1px solid #000;background:#3a2150;color:#eadfc4;font-size:1.1rem;cursor:pointer}
#mimic-win .mm-body{display:flex;flex-direction:column;gap:7px;overflow-y:auto;overflow-anchor:none;min-height:0;padding-right:2px}
#mimic-win .mm-tab{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid #000;background:#33204a;color:#cdbfe6;font:700 .72rem var(--sans,sans-serif);cursor:pointer} #mimic-win .mm-tab.on{background:linear-gradient(#8a55c8,#5a2f96);color:#fff}
#mimic-win .mm-sec{font:700 .72rem var(--serif,Georgia,serif);color:#bfa9e0;letter-spacing:.5px;text-transform:uppercase}
#mimic-win .mm-box{padding:7px 9px;border-radius:10px;background:rgba(0,0,0,.28);border:1px solid rgba(190,140,255,.25);display:flex;flex-direction:column;gap:5px}
#mimic-win .mm-pcts{display:flex;flex-wrap:wrap;gap:4px} #mimic-win .mm-pb{min-width:38px;min-height:32px;padding:0 6px;border-radius:8px;border:1px solid #000;background:#33204a;color:#e6dcf5;font:700 .74rem var(--sans,sans-serif);cursor:pointer} #mimic-win .mm-pb.on{background:linear-gradient(#e8b93c,#a8791a);color:#2a1700}
#mimic-win .mm-split{display:flex;height:12px;border-radius:7px;overflow:hidden;border:1px solid #000;background:#120a1c} #mimic-win .mm-split i{display:block;height:100%} #mimic-win .mm-split .a{background:linear-gradient(#7fd0ff,#3a76b8)} #mimic-win .mm-split .b{background:linear-gradient(#c58bff,#7a44b8)}
#mimic-win .mm-note{font-size:.72rem;color:#a99bc4;line-height:1.35} #mimic-win .mm-note b{color:#e8c469}
#mimic-win .mm-set{font-size:.76rem;line-height:1.4} #mimic-win .mm-ok{color:#8ff0b0} #mimic-win .mm-ms{opacity:.55} #mimic-win .mm-ms.on{opacity:1;color:#e8c469}
#mimic-win .mm-row{display:flex;gap:8px;align-items:center;padding:6px;border-radius:10px;background:rgba(0,0,0,.28);border:1px solid rgba(190,140,255,.18)} #mimic-win .mm-row.eq{border-color:#e8b93c}
#mimic-win .mm-row.lock{opacity:.4;filter:grayscale(.8)}
#mimic-win .mm-row img{width:40px;height:40px;flex:none} #mimic-win .mm-rt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
#mimic-win .mm-rt b{font-size:.78rem;color:#f4e3b0;line-height:1.15} #mimic-win .mm-rt small{font-size:.66rem;color:#bfb0d8;line-height:1.3} #mimic-win .mm-rt .nx{color:#8a7fa6}
#mimic-win .mm-bar{height:7px;border-radius:5px;background:#120a1c;border:1px solid #000;overflow:hidden} #mimic-win .mm-bar i{display:block;height:100%;background:linear-gradient(#e8b93c,#a8791a)}
#mimic-win .mm-b{min-height:30px;padding:0 10px;border-radius:8px;border:1px solid #000;background:linear-gradient(#8a55c8,#5a2f96);color:#fff;font:700 .7rem var(--sans,sans-serif);cursor:pointer;flex:none}
#mimic-win .mm-adm{display:flex;gap:6px;align-items:center;flex-wrap:wrap} #mimic-win select{background:#0f0905;border:1px solid #000;color:#f4e3b0;border-radius:6px;padding:3px 6px;font-size:.78rem;max-width:100%}
#mimic-chip{display:none;align-items:center;gap:6px;height:34px;padding:2px 10px 2px 4px;border-radius:999px;border:1px solid #000;cursor:pointer;color:#e9dcc0;font:700 .72rem var(--serif,Georgia,serif);background:linear-gradient(#5a3a86,#2a1648);box-shadow:inset 0 1px 0 rgba(220,180,255,.3),0 0 8px rgba(160,100,255,.35);white-space:nowrap}
#mimic-chip.show{display:flex} #mimic-chip:hover{filter:brightness(1.15)} #mimic-chip img{width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,.35)} #mimic-chip small{color:#e8c469;font:700 .66rem var(--sans,sans-serif)}
#pet-row:has(#mimic-chip.show){display:flex}
#mimic-win .mm-pv{display:flex;gap:4px;justify-content:center;flex-wrap:wrap} #mimic-win .mm-pv canvas{width:96px;height:128px;border-radius:10px;background:rgba(0,0,0,.28);border:1px solid rgba(190,140,255,.2)}
#mimic-win .mm-fm{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:3px} #mimic-win .mm-fm .mm-pb{padding:2px 6px;font-size:.66rem;min-height:24px;min-width:0}
#mimic-win .mm-sk{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:2px} #mimic-win .mm-sw{width:24px;height:24px;border-radius:50%;border:2px solid #000;cursor:pointer;padding:0;position:relative;box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
#mimic-win .mm-sw.on{border-color:#fff;box-shadow:0 0 0 2px #e8b93c} #mimic-win .mm-sw.lock{opacity:.38;filter:grayscale(.7)} #mimic-win .mm-sw.lock::after{content:'🔒';position:absolute;inset:0;font-size:11px;line-height:20px;text-align:center}
#mimic-win .mm-stg{display:flex;gap:4px;flex-wrap:wrap;align-items:center} #mimic-win .mm-stg .mm-pb{min-width:0;padding:0 8px;font-size:.68rem}
#mimic-win.mm-solo .mm-body>.mm-box:has(.mm-pv){order:-1}
#mimic-win.mm-solo .mm-pv{display:grid;grid-template-columns:2fr 1fr;width:100%;max-width:330px;margin:0 auto} #mimic-win.mm-solo .mm-pv canvas{box-sizing:border-box;width:100%;height:auto;aspect-ratio:3/4} #mimic-win.mm-solo #mm-pv-front{grid-row:1/3;height:100%;aspect-ratio:auto}
@media(min-width:600px){#mimic-win.mm-solo .mm-box:has(.mm-pv){display:grid;grid-template-columns:260px minmax(0,1fr);grid-auto-rows:min-content;column-gap:12px} #mimic-win.mm-solo .mm-pv{grid-column:1;grid-row:1/9;align-self:start} #mimic-win.mm-solo .mm-box:has(.mm-pv)>:not(.mm-pv){grid-column:2}}
html.touch #mimic-chip{height:38px;padding:2px 8px 2px 3px} html.touch #mimic-chip img{width:30px;height:30px} html.touch #mimic-chip span{display:none}
html.touch #mimic-win{left:6px;right:6px;top:6px;transform:none;width:auto;max-height:calc(100% - 12px)}
body.mimic-open #qb,html.touch body.mimic-open .eng-btn{display:none!important}`;
    function injectCSS() { if ($('mimic-css')) return; const s = document.createElement('style'); s.id = 'mimic-css'; s.textContent = CSS; document.head.appendChild(s); }
    function ensureDOM() {
        if (!gameOn()) return false; injectCSS();
        if (!$('mimic-win')) { const w = document.createElement('div'); w.id = 'mimic-win'; ($('game-container') || document.body).appendChild(w); w.addEventListener('click', onClick); }
        if (!$('mimic-chip')) {
            const row = $('pet-row'); if (row) { const b = document.createElement('button'); b.type = 'button'; b.id = 'mimic-chip'; b.setAttribute('aria-label', 'Itens Mímicos'); b.onclick = () => toggle(); row.appendChild(b); }
        }
        return true;
    }
    const img = (name, px) => { try { return Icons.html(name, px); } catch (e) { return ''; } };
    const swatch = (id) => { const th = SK[id]; return th.rb ? 'conic-gradient(#ff7ab0,#ffd37a,#7affb0,#7ad0ff,#c58bff,#ff7ab0)' : 'linear-gradient(135deg,rgb(' + th.a + '),' + (th.col || '#7a44b8') + ')'; };
    function skinRow(name, lvl, cur, cls) {   // seletor de aparência de UMA peça (cls = '' ) ou do set inteiro (name = '')
        const ids = SKIN_IDS.filter((id) => SK[id].lvl > 0 || (player.mimicSkins && player.mimicSkins.indexOf(id) >= 0));
        return '<div class="mm-sk">' + ids.map((id) => { const th = SK[id], ok = name ? skinUnlocked(id, lvl) : LIST.some((p) => p.cls === cls && owned(p.n) && skinUnlocked(id, lvlOf(p.n)));
            const tip = th.n + ' — ' + th.d + (th.lvl > 0 && !ok ? ' (nível ' + th.lvl + (name ? ' da peça' : '') + ')' : '');
            return `<button class="mm-sw${cur === id ? ' on' : ''}${ok ? '' : ' lock'}" style="background:${swatch(id)}" data-a="${name ? 'skin' : 'skinall'}" data-n="${esc(name || cls)}" data-s="${id}" title="${esc(tip)}" aria-label="${esc(th.n)}"></button>`; }).join('') + '</div>';
    }
    function formRow(p) {
        const list = p.slot === 'weapon' ? (p.cls === 'arqueiro' ? FORMS.weapon : null) : FORMS[p.slot]; if (!list) return ''; const cur = formOf(p.n);
        return '<div class="mm-fm"><small>Forma:</small>' + list.map((f) => `<button class="mm-pb${cur === f[0] ? ' on' : ''}" data-a="form" data-n="${esc(p.n)}" data-s="${f[0]}">${esc(f[1])}</button>`).join('') + '</div>';
    }
    function pieceRow(p, cur) {
        const n = p.n, w = where(n);
        if (!w) return `<div class="mm-row lock"><span style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;font-size:1.4rem;flex:none">❔</span><div class="mm-rt"><b>???</b><small>${esc(slotName(p.slot))} · ainda não encontrado</small></div></div>`;
        const s = stOf(n), nx = s.lvl < MAXLVL ? need(s.lvl) : 0, pc = nx ? Math.min(100, s.xp / nx * 100) : 100;
        const now = statLine(statsAt(p, s.lvl), p.cls), nxt = s.lvl < MAXLVL ? statLine(statsAt(p, s.lvl + 1), p.cls) : '';
        const where_ = w === 'eq' ? 'equipada' : w === 'inv' ? 'na mochila' : w === 'chest' ? 'no baú da casa' : 'no banco', sk = skinOf(n), st = stageOf(s.lvl);
        const btn = w === 'eq' ? '<button class="mm-b" data-a="un" data-n="' + esc(n) + '">Tirar</button>' : w === 'inv' ? '<button class="mm-b" data-a="eq" data-n="' + esc(n) + '">Equipar</button>' : '';
        return `<div class="mm-row${w === 'eq' ? ' eq' : ''}">${img(n, 40)}<div class="mm-rt"><b>${esc(n)}</b><small>${esc(slotName(p.slot))} · ${where_} · Nível ${s.lvl}/${MAXLVL}${nx ? ' · ' + s.xp + '/' + nx + ' XP' : ' (máx.)'}</small><div class="mm-bar"><i style="width:${pc.toFixed(1)}%"></i></div><small>${esc(now)}</small>${nxt ? `<small class="nx">Nv ${s.lvl + 1}: ${esc(nxt)}</small>` : ''}<small>Estágio ${st + 1}/4: <b style="color:#e8c469">${STAGE_NAME[st]}</b> · Aparência: <b style="color:#c58bff">${esc(SK[sk].n)}</b></small>${skinRow(n, s.lvl, sk, p.cls)}${formRow(p)}</div>${btn}</div>`;
    }
    const slotName = (s) => ({ head: 'Cabeça', body: 'Corpo', weapon: 'Arma', shield: 'Escudo', ring: 'Anel', amulet: 'Amuleto' }[s] || s);
    function setBox(cls) {
        const si = setInfo(cls), C = CLS[cls], any = si.n > 0;
        let h = `<div class="mm-box mm-set"><div><b style="color:${C.gold}">${esc(C.name)}</b> · Set ${si.n}/${si.T}${si.full ? ' <span class="mm-ok">✔ completo</span>' : ''}</div>`;
        const bt = bonusText(cls, any ? si.b : {});
        if (si.full) h += `<div>Bônus: ${esc(bt)}</div>`;
        else if (si.partial) h += `<div>Parcial (${si.n}/${si.T}): ${esc(bt)}<br><span class="mm-note">Completo: ${esc(bonusText(cls, si.base))} + marcos</span></div>`;
        else h += `<div class="mm-note">Com 2+ peças: parte do bônus. Completo: <b>${esc(bonusText(cls, si.base))}</b> (cresce com o nível médio).</div>`;
        h += `<div class="mm-ms-w">` + si.ms.map((m) => `<div class="mm-ms${m.on ? ' on' : ''}">${m.on ? '✔' : '○'} Nível médio ${m.lvl}: ${esc(bonusText(cls, m.add))}</div>`).join('') + `</div>`;
        if (si.n) h += `<div class="mm-note">Nível médio das peças equipadas: ${si.avg}.</div>`;
        return h + '</div>';
    }
    const setSig = (cls) => { try { const si = setInfo(cls); return si.n + '|' + (si.full ? 1 : 0) + '|' + si.avg; } catch (e) { return ''; } };
    function render(force) {
        const w = $('mimic-win'); if (!w || !S.ui.open || !ensure()) return;
        const pct = player.mimicPct | 0, tg = targets(), eqN = equipped().length;
        if (!S.ui.tab) S.ui.tab = (equipped()[0] && equipped()[0].p.cls) || bestClass();
        const tab = S.ui.tab, nOwn = LIST.filter((p) => owned(p.n)).length;
        let h = `<div class="mm-h"><span class="mm-t">Itens Mímicos</span>${CLS_IDS.map((c) => `<button class="mm-tab${tab === c ? ' on' : ''}" data-a="tab" data-n="${c}">${esc(CLS[c].short)} ${LIST.filter((p) => p.cls === c && owned(p.n)).length}/${SET_N[c]}</button>`).join('')}<button class="mm-x" data-a="close" aria-label="Fechar">×</button></div><div class="mm-body">`;
        h += `<div class="mm-box"><div class="mm-sec">XP desviado ao Mímico</div><div class="mm-pcts">${[0, 10, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100].map((v) => `<button class="mm-pb${pct === v ? ' on' : ''}" data-a="pct" data-n="${v}">${v}%</button>`).join('')}</div>` +
            `<div class="mm-split" title="Divisão do XP"><i class="a" style="width:${100 - pct}%"></i><i class="b" style="width:${pct}%"></i></div>` +
            `<div><b>Você recebe ${(window.Pets && Pets.mixInfo && Pets.mixInfo().mount > 0 && tg.length) ? Pets.mixInfo().you : 100 - pct}%</b> · <b style="color:#c58bff">Mímicos ${pct}%</b>${(window.Pets && Pets.mixInfo && Pets.mixInfo().mount > 0 && tg.length) ? ` · <b style="color:#ffb347">Montaria ${Pets.mixInfo().mount}%</b>` : ''}</div>` +
            `<div class="mm-note">${eqN === 0 ? 'Nenhuma peça Mímica equipada: por enquanto o XP fica todo com você.' : tg.length === 0 ? 'Todas as peças equipadas estão no nível máximo: o XP fica todo com você.' : 'Dividido igualmente entre ' + tg.length + ' peça' + (tg.length > 1 ? 's' : '') + ' equipada' + (tg.length > 1 ? 's' : '') + ' abaixo do nível ' + MAXLVL + '. Vale para toda perícia e combate.'}</div></div>`;
        h += setBox(tab);
        const ownedCls = LIST.filter((p) => p.cls === tab && owned(p.n)), pvS = S.ui.pvStage;
        if (ownedCls.length) {
            h += `<div class="mm-box"><div class="mm-sec">Prévia · ${esc(CLS[tab].name)}</div><div class="mm-pv"><canvas id="mm-pv-front" width="192" height="256"></canvas><canvas id="mm-pv-side" width="192" height="256"></canvas><canvas id="mm-pv-back" width="192" height="256"></canvas></div>` +
                `<div class="mm-stg"><span class="mm-note">Estágio: </span><button class="mm-pb${pvS == null ? ' on' : ''}" data-a="pvs" data-n="auto">Atual</button>${[0, 1, 2, 3].map((k) => `<button class="mm-pb${pvS === k ? ' on' : ''}" data-a="pvs" data-n="${k}" title="${esc(STAGE_NAME[k] + ': ' + STAGE_DESC[k])}">${STAGE_NAME[k]} (Nv ${STAGE_LVL[k]})</button>`).join('')}</div>` +
                `<div class="mm-note">${pvS == null ? 'Mostrando o estágio real das suas peças.' : '<b>' + STAGE_NAME[pvS] + '</b>: ' + STAGE_DESC[pvS] + '. (Só prévia: o estágio real depende do nível de cada peça.)'}</div>` +
                `<div class="mm-sec">Aplicar a todo o set</div>${skinRow('', 1, '', tab)}<div class="mm-note">Aparências liberam pelo nível da peça (Dourado 10, Carmesim 20, Gelo 30, Sombra 40, Esmeralda 50); Aurora e Eclipse são aparências especiais. Cada peça aceita só as que já liberou.</div></div>`;
        }
        h += `<div class="mm-sec">Peças · ${esc(CLS[tab].name)}</div>` + LIST.filter((p) => p.cls === tab).map((p) => pieceRow(p)).join('');
        if (nOwn === 0) h += `<div class="mm-note">Relíquias vivas que crescem junto de quem as veste. Cada peça sobe até o nível ${MAXLVL} com XP própria e muda de aparência com o nível.</div>`;
        h += '</div>';
        if (!force && w._h === h) return;
        /* Outros módulos (setskills.js: "Habilidade do Set") encaixam uma caixa dentro do .mm-body depois de cada render, via temporizador. Se o render a apagasse, o conteúdo
           encolhia 98 px e, 350 ms depois, voltava: o navegador "ancorava" a rolagem e cada clique numa cor descia a tela. Por isso a caixa de fora é preservada (enquanto o
           estado do set é o mesmo; senão sai e o outro módulo recria) e a ancoragem de rolagem é desligada no corpo do painel. */
        const sig = tab + '|' + setSig(tab);
        const keep = w.querySelector('.mm-body'), st = keep ? keep.scrollTop : 0, foreign = keep && w._sig === sig ? keep.querySelector(':scope > .ss-box') : null; w._h = h; w._sig = sig; w.innerHTML = h;
        const nb = w.querySelector('.mm-body'); if (nb) { if (foreign) nb.insertBefore(foreign, nb.firstChild); nb.scrollTop = st; } drawPreviews();
    }
    function onClick(e) {
        const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, n = el.dataset.n; if (!ensure()) return;
        if (a === 'close') close(); else if (a === 'tab') { S.ui.tab = n; render(true); }
        else if (a === 'pct') setPct(Number(n));
        else if (a === 'eq') { const i = player.inventory.findIndex((x) => x && x.name === n); if (i >= 0) { try { useItem(i); } catch (er) { } } syncAll(); render(true); }
        else if (a === 'un') { const s = SLOTS.find((x) => player.equipment[x] && player.equipment[x].name === n); if (s) { try { unequip(s); } catch (er) { } } render(true); }
        else if (a === 'skin') setSkin(n, el.dataset.s);
        else if (a === 'skinall') setSkinAll(n, el.dataset.s);
        else if (a === 'form') setForm(n, el.dataset.s || '');
        else if (a === 'pvs') { S.ui.pvStage = n === 'auto' ? null : Number(n); render(true); }
    }
    function open(tab) { if (!ensureDOM() || !ensure()) return; if (tab && CLS[tab]) S.ui.tab = tab; S.ui.open = true; $('mimic-win').classList.add('on'); document.body.classList.add('mimic-open'); try { window.Pets && Pets.close && Pets.close(); } catch (e) { } render(true); }
    function close() { S.ui.open = false; const w = $('mimic-win'); if (w) w.classList.remove('on'); const bg = $('mm-big'); if (bg) bg.style.display = 'none'; document.body.classList.remove('mimic-open'); }
    function toggle() { if (S.ui.open) close(); else open(); }
    function chip() {
        if (!ensureDOM() || !ensure()) return; const c = $('mimic-chip'); if (!c) return;
        const nOwn = LIST.filter((p) => owned(p.n)).length, eq = equipped(), pct = player.mimicPct | 0;
        const sig = nOwn + '|' + eq.map((e) => e.name + e.lvl).join(',') + '|' + pct; if (sig === S.lastSig) return; S.lastSig = sig;
        c.classList.toggle('show', nOwn > 0);
        if (nOwn > 0) { const nm = (eq[0] && eq[0].name) || LIST.find((p) => owned(p.n)).n; c.innerHTML = img(nm, 26) + '<span>Mímicos</span><small>' + (pct ? pct + '%' : 'N') + '</small>'; c.title = 'Itens Mímicos (' + nOwn + ' peças) — XP desviado: ' + pct + '% (tecla N)'; }
    }
    document.addEventListener('keydown', (e) => {
        if (!gameOn() || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = (e.key || '').toLowerCase();
        if (k === 'n') toggle(); else if (k === 'escape' && S.ui.open) close();
    });

    /* ============================ GANCHOS (sem editar o código do jogo) ============================ */
    let wrapped = false;
    const carry = (from, to) => { try { Object.keys(from).forEach((k) => { if (k[0] === '_') to[k] = from[k]; }); } catch (e) { } };   // mantém as marcas de outros módulos (evita embrulhar duas vezes)
    function wrapAll() {
        if (wrapped) return; wrapped = true; const W = window;
        if (typeof W.addXP === 'function') { const o = W.addXP; W.addXP = function (sK, a) { let a2 = a; try { if (a > 0 && typeof player !== 'undefined' && player && player.stats && player.stats.skills && player.stats.skills[sK]) a2 = divert(a); } catch (e) { console.error(e); } return o.call(this, sK, a2); }; carry(o, W.addXP); }
        if (typeof W.applyDamage === 'function') {
            const o = W.applyDamage; W.applyDamage = function (t, dmg, sT, maxHit) {
                let d2 = dmg, boosted = false;
                try {
                    const own = window.Pets && Pets._P && Pets._P.own;
                    if (!own && dmg > 0 && gameOn()) { const pc = bonus().dmgPct[sT] || 0; if (pc > 0) { d2 = sr(dmg * (1 + pc / 100)); boosted = d2 !== dmg; } }
                } catch (e) { }
                return o.call(this, t, d2, sT, boosted ? Math.max(maxHit || 0, d2) : maxHit);
            }; carry(o, W.applyDamage);
        }
        if (typeof W.useItem === 'function') {
            const o = W.useItem; W.useItem = function (i) {
                try { if (!(typeof isBankOpen !== 'undefined' && isBankOpen)) { const it = player.inventory[i]; if (it && (it.mimicSkin || (itemDB[it.name] && itemDB[it.name].mimicSkin))) { if (useSkinItem(i)) return; } } } catch (e) { console.error(e); }
                return o.apply(this, arguments);
            }; carry(o, W.useItem);
        }
    }
    function mana() {   // regen de mana do set do Mago: mregen% da mana máxima a cada 10 s
        const m = bonus().mregen; if (!(m > 0) || !(player.stats.hp > 0) || player.stats.mp >= player.stats.maxMp) { S.mAcc = 0; return; }
        S.mAcc += player.stats.maxMp * m / 100 * 0.25 / 10; if (S.mAcc >= 1) { const g = Math.floor(S.mAcc); S.mAcc -= g; player.stats.mp = Math.min(player.stats.maxMp, player.stats.mp + g); try { updateUI(); } catch (e) { } }
    }
    function tick() {
        if (!gameOn() || !ensure()) return;
        const sig = LIST.map((p) => (where(p.n) ? lvlOf(p.n) : 0)).join(','); if (sig !== S.syncSig) { S.syncSig = sig; syncAll(); }
        chip(); mana();
        if (S.ui.open) { try { const pw = $('pets-win'); if (pw && pw.classList.contains('on')) close(); else render(false); } catch (e) { } }
    }
    function wire() { merge(); registerStats(); wrapTip(); wrapAll(); setInterval(() => { try { tick(); } catch (e) { console.error(e); } }, 250); setInterval(() => { try { if (S.ui.open) drawPreviews(); } catch (e) { } }, 90); }
    window.addEventListener('load', () => { wire(); setTimeout(() => { registerStats(); wrapTip(); }, 1500); });

    window.Mimic = { topLevel: () => equipped().reduce((a, e) => Math.max(a, e.lvl), 0),
        PIECES, LIST, CLS, SETB, SK, SKIN_IDS, SPECIAL, MAXLVL, cfg, merge, grant, takeMail, setPct, addXp: addXpTo, need, statsAt, setInfo, bonus, equipped, where, is: isMimic, brief, tipHtml, iconOverlay, iconKey, overlay, under, forms, wingsOf, lights, FORMS, formOf, setForm, open, close, toggle, divert, syncAll,
        setSkin, setSkinAll, skinOf, skinUnlocked, stageOf, useSkinItem, previewEquip, drawPreviews,
        pct: () => (gameOn() ? player.mimicPct | 0 : 0), effPct: () => (gameOn() && ensure() && targets().length ? player.mimicPct | 0 : 0), lvl: (n) => (gameOn() ? lvlOf(n) : 1),
        state: () => ({ mimic: gameOn() ? player.mimic : null, skins: gameOn() ? player.mimicSkins : null, pct: gameOn() ? player.mimicPct : 0, acc: S.acc, open: S.ui.open }), _S: S
    };
})();
