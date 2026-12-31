/* MiniScape 2D — Pets e Montarias.
   PETS: 12 companheiros (itens "Pet X": drop raro, pesca/baús, loja). Um pet equipado segue o dono (steering suave, colisão simples, teletransporte com poeira se ficar preso),
   dá bônus em % e tem modos: Seguir / Atacar / Coletar itens / Coletar moedas / Coletar tudo. Ganha XP quando o jogador ganha XP (nível máx. 30, evolui no 10, 20 e 30).
   Bônus, níveis e curvas de XP ficam em petdata.js (o servidor usa o mesmo arquivo); o admin troca os bônus na aba Dev > Pets (petsadmin.js).
   MONTARIAS: 9 selas ("Sela X"): velocidade em % (tecla V ou botão). Velocidade + bônus; LUTA montado (melee, arco e magia). Pets de raridade RARA para cima, no nível 30, também são montáveis e dá para LUTAR montado neles (como nas montarias comuns); comuns e incomuns só acompanham.
   Montado há dois passos: andar (velocidade da montaria) e correr com Shift/R (+80%), que gasta o fôlego da montaria (stats.js) e não a energia do jogador. Monta e anda montado em QUALQUER lugar (interiores, loja, banco, NPC, pesca, portais, mapa-múndi); desmonta só ao morrer, por comando (V/botão) ou ao reconectar.
   Dados no jogador: player.pet {id,name,lvl,xp,mode}, player.pets {id:{lvl,xp,name}}, player.mounts {id:{lvl 1..100,xp,name?}} (formato antigo 1 é migrado), player.petV (escala de níveis: petdata.js), player.mount (id escolhido). Nada disso é fonte de verdade no servidor
   (cleanPetData/cleanPetSync em extras.js só sanitizam). O pet roda 100% no cliente; os outros jogadores veem `pet` {id,l} e `mount` pelo /sync e desenham o seguidor localmente.
   Integração com atributos: Pets.bonus() -> {xp,luck,spd,crit,dmg,coins,regen,mregen} em % (regen e mregen: % da vida/mana máxima por SEGUNDO). Crítico e sorte de drop entram no sistema de atributos como fonte 'pets'
   (Stats.addSource: o jogo aplica no golpe e no loot); a velocidade (pet + montaria) soma com itens/correr e o TOTAL tem teto de +80% a pé e +180% andando montado (player.speed é ajustado só durante update());
   XP, dano, moedas e regeneração em % são aplicados aqui (wrappers de addXP/applyDamage/update + pós-processamento do loot). Sem window.Stats, crítico e sorte também são aplicados aqui. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const TAU = Math.PI * 2, rnd = Math.random, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const say = (t, c) => { try { setActionText(t, c || '#f1c40f'); } catch (e) { } };
    const sfx = (n) => { try { window.Sfx && Sfx.play(n); } catch (e) { } };
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const sr = (v) => { const f = Math.floor(v); return f + (rnd() < v - f ? 1 : 0); };   // arredondamento estocástico (bônus pequenos em números inteiros)
    const gameOn = () => typeof player !== 'undefined' && player && player.stats && $('game-wrapper') && $('game-wrapper').style.display !== 'none';

    /* ============================ DADOS ============================ */
    const RARN = ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário', 'Mítico'], RARC = ['#cfd6de', '#6ff09a', '#6ab7ff', '#c58bff', '#ffb347', '#ff6a8a'];
    const D = window.PetData, STATS = D.STATS, MAXLVL = D.PET_MAX, PET_MLVL = MAXLVL, PET_MRAR = D.PET_RIDE_RAR, PM_MUL = 1.5, PM_SPD = 16, SPD_CAP = 80, RIDE_WALK_CAP = 180,   // pet raro+ na forma final vira montaria; SPD_CAP: teto a pé; RIDE_WALK_CAP: teto andando montado; bônus base sempre (26%..100% por nível), x1,5 montado, +16% (+4% por raridade) de velocidade
     COLLECT_R = 160, COLLECT_CD = 72;
    // id: [nome, voa?, dica de onde vem]; raridade e bônus vêm de petdata.js (e da aba Dev > Pets)
    const PINFO = {
        gato: ['Gato', 0, 'Loja do Mercador, ratos e pesca'],
        cachorro: ['Cachorro', 0, 'Goblins e javalis (raro)'],
        coelho: ['Coelho', 0, 'Loja do Fazendeiro e coelhos'],
        raposa: ['Raposa', 0, 'Cervos, cobras e baús de pesca'],
        coruja: ['Coruja', 1, 'Morcegos e magos sombrios'],
        slime: ['Slime', 0, 'Gosmas'],
        lobinho: ['Lobinho', 0, 'Lobos e trolls'],
        fada: ['Fada', 1, 'Fantasmas e baús de pesca'],
        golem: ['Golem Mini', 0, 'Golens de pedra'],
        dragao_gelo: ['Dragãozinho de Gelo', 1, 'Lich Rei (raro em outros chefes)'],
        dragao_fogo: ['Dragãozinho de Fogo', 1, 'Dragão Ancestral (raro em outros chefes)'],
        fenix: ['Fênix Filhote', 1, 'Dragão Ancestral, Colosso e peixes lendários']
    };
    // id: [nome, raridade, {bônus no nível 30}, voa?, dica]
    const PETS = {}; for (const id of D.PET_IDS) PETS[id] = [PINFO[id][0], D.PETS[id][0], Object.assign({}, D.PETS[id][1]), PINFO[id][1], PINFO[id][2]];
    // id: [nome, raridade, velocidade % ANDANDO (correr soma RIDE_RUN), voa?, dica]
    const MOUNTS = {
        cav_marrom: ['Cavalo Marrom', 0, 65, 0, 'Loja do Fazendeiro ou criar (couro + ferro)'],
        cav_branco: ['Cavalo Branco', 1, 75, 0, 'Loja do Mercador'],
        cav_guerra: ['Cavalo de Guerra', 2, 85, 0, 'Orcs, trolls e cavaleiros esqueléticos'],
        lobo_gigante: ['Lobo Gigante', 2, 95, 0, 'Lobos e trolls'],
        pantera: ['Pantera das Sombras', 3, 120, 0, 'Lich Rei Ossian'],
        cav_esqueleto: ['Cavalo Esqueleto', 3, 110, 0, 'Esqueletos e Lich Rei Ossian'],
        cav_fogo: ['Cavalo de Fogo', 3, 130, 0, 'Dragão Ancestral e o Colosso'],
        unicornio: ['Unicórnio', 4, 135, 0, 'Colosso e baús de pesca'],
        dragao: ['Dragão Jovem', 5, 150, 1, 'Dragão Ancestral'],
        // míticas (raridade 5, como o Dragão Jovem): desenho em dragonforms.js. Estas três ainda não caem de ninguém: o admin decide de onde vêm
        serpe: ['Serpe', 5, 150, 1, 'Mítica'], celestial: ['Dragão Celestial', 5, 150, 1, 'Mítica'], espectral: ['Dragão Espectral', 5, 150, 1, 'Mítica']
    };
    const PET_IDS = Object.keys(PETS), MOUNT_IDS = Object.keys(MOUNTS);
    /* ---- evolução das montarias: nível 1..100, XP própria (cavalgar), fases visuais nos níveis 15/40/100 (petdata.js) ----
       velocidade = base * (1 + até 20% relativo no nível 100), sempre sob o teto global; bônus secundário por espécie ganha +valor a cada fase (só montado). */
    const MLVL = D.MOUNT_MAX, MEVO = D.MOUNT_EVO, MXP_PX = 40, MXP_SEC = 10, STAGEN = ['Filhote', 'Adestrada', 'Veterana', 'Lendária'];
    const mNeed = D.mountNeed, mStage = D.mountStage, mPart = (l) => (D.mountEq(l) - 1) / 29;   // 0 no nível 1, 1 no nível máximo
    const MPCT_MAX = 40, MIX_MAX = 70;   // % máx. do XP do jogador desviado para a montaria equipada; Mímicos + montaria <= 70% (o jogador sempre fica com 30% ou mais)
    const MSEC = { cav_marrom: ['coins', 2], cav_branco: ['regen', 1], cav_guerra: ['xp', 2], lobo_gigante: ['luck', 2], pantera: ['luck', 2],
        cav_esqueleto: ['mregen', 0.6], cav_fogo: ['xp', 2], unicornio: ['regen', 1.3], dragao: ['xp', 3],
        serpe: ['luck', 3], celestial: ['xp', 4], espectral: ['mregen', 1] };
    const MSTAGE_DESC = { cav_marrom: ['Arreios de couro', 'Armadura de cavalo de guerra e aura', 'Penacho e aura forte com faíscas'], cav_branco: ['Arreios de couro', 'Armadura de cavalo de guerra e aura', 'Penacho e aura forte com faíscas'],
        cav_guerra: ['Arreios reforçados', 'Aura de guerra', 'Penacho e aura forte com faíscas'], lobo_gigante: ['Arreios', 'Aura gélida', 'Crista dourada e aura forte'], pantera: ['Arreios', 'Aura sombria', 'Crista dourada e aura forte'],
        cav_esqueleto: ['Arreios', 'Aura espectral', 'Aura espectral forte'], cav_fogo: ['Arreios', 'Rastro de brasas e aura', 'Penacho e aura forte'], unicornio: ['Arreios dourados', 'Aura de brilho', 'Penacho e aura forte'],
        dragao: ['Dragão jovem: cresce, asas maiores e chifres', 'Dragão crescido: espinhos dourados e aura', 'Dragão adulto: enorme, asas largas, crista e aura forte'],
        serpe: ['Serpe jovem: pescoço comprido e primeiros chifres', 'Serpe crescida: coroa de chifres e brilho', 'Serpe adulta: chifres e espinhos dourados'], celestial: ['Celestial jovem: galhada, crina e bigodes', 'Celestial crescido: crina cheia e brilho', 'Celestial adulto: crina enorme e a pérola na garra'],
        espectral: ['Espectral jovem: chifres curvos e asas rasgadas', 'Espectral crescido: fogo na boca e brilho', 'Espectral adulto: a alma vaza pela ponta das asas'] };
    const MODES = { follow: 'Seguir apenas', attack: 'Atacar (ajuda na luta)', items: 'Coletar itens', coins: 'Coletar só moedas', all: 'Coletar tudo' };
    const petItem = (id) => 'Pet ' + PETS[id][0], mountItem = (id) => 'Sela ' + MOUNTS[id][0];
    const dropMul = { v: 1 };   // multiplicador global de chance (balanceamento)

    // Drops: pets e montarias são RAROS. Por morte/evento há no máximo UMA rolagem de "pet ou montaria" com a chance-base do nível (abaixo);
    // a sorte multiplica no máximo 1,5x; lendários (raridade 4) só saem em metade das vezes em que a rolagem acerta. Nada é garantido.
    const PM_CAP = 0.001, DROP_CH = { boss: 0.002, wboss: 0.006, mob: 0.0002, chest: 0.001, fish: 0.001 }, LUCK_CAP = 1.5, LEG_HALF = 0.5;
    // criatura (dbKey) -> [nível, [candidatos 'pet:id'|'mount:id']]
    const DROP = {
        rat_base: ['mob', ['pet:gato']], rabbit_base: ['mob', ['pet:coelho']], chicken_base: ['mob', ['pet:coelho']], goblin_base: ['mob', ['pet:cachorro']],
        wolf_base: ['mob', ['pet:lobinho', 'mount:lobo_gigante']], boar_base: ['mob', ['pet:cachorro']], bat_base: ['mob', ['pet:coruja']], spider_base: ['mob', ['pet:coruja']],
        slime_base: ['mob', ['pet:slime']], snake_base: ['mob', ['pet:raposa']], deer_base: ['mob', ['pet:raposa']], ghost_base: ['mob', ['pet:fada']],
        darkmage_base: ['mob', ['pet:coruja', 'pet:fada']], skeleton_base: ['mob', ['mount:cav_esqueleto']], orc_base: ['mob', ['mount:cav_guerra']],
        skeleton_knight: ['mob', ['mount:cav_esqueleto', 'mount:cav_guerra']],
        troll_base: ['boss', ['pet:lobinho', 'mount:lobo_gigante', 'mount:cav_guerra']],
        golem_base: ['boss', ['pet:golem']],
        dragon_boss: ['boss', ['pet:dragao_fogo', 'mount:cav_fogo', 'mount:dragao', 'pet:fenix']],
        lich_boss: ['boss', ['mount:cav_esqueleto', 'pet:dragao_gelo', 'mount:pantera']],
        wboss_golem: ['wboss', ['pet:golem', 'mount:cav_fogo', 'pet:fenix', 'mount:unicornio']]
    };
    // dragão pequeno (Filhote, Dragonete Vulcânico, Filhote de Magma e as duas Serpes) NUNCA solta pet nem montaria, nem pela regra geral, nem pela tabela do admin, nem na Fenda (a cópia rf_* leva a mesma espécie).
    // Só os grandes soltam: Dragão Ancestral, Dragão Jovem, Kharzul e Ignaros. Bicho criado no Dev com a espécie "whelp" também entra aqui.
    const SMALL = new Set(['whelp_base', 'fire_whelp', 'filhote_magma', 'serpe_gelo', 'serpe_ancestral']);
    const smallDragon = (key) => { const d = typeof npcDB !== 'undefined' && npcDB[key]; return SMALL.has(key) || !!(d && d.species === 'whelp'); };
    const SRC = {
        chest: ['chest', ['pet:raposa', 'pet:fada', 'mount:cav_branco', 'mount:unicornio']],
        fish: ['fish', ['pet:gato', 'pet:slime', 'pet:fenix']]
    };

    /* ============================ ESTADO ============================ */
    const P = { ref: null, mounted: false, pm: false, ver: 0, bc: null, bcV: -1, fol: Object.create(null), others: Object.create(null), tgt: null, tgtT: 0, cd: 0, atkCd: 0, scanT: 0, skip: Object.create(null), fullT: 0, regenAcc: 0, mregenAcc: 0,
        mst: Object.create(null), solidsMap: '', solids: [], solidsT: 0, lastMap: '', ownerIdle: 0, flash: 0, wr: Object.create(null), ui: { tab: 'pet', open: false }, lastSig: '', gotAny: false, dustAcc: 0 };

    function ensure() {
        if (!gameOn()) return false;
        if (P.ref !== player) { P.ref = player; P.mounted = false; P.pm = false; P.tgt = null; P.skip = Object.create(null); P.fol = Object.create(null); P.lastMap = ''; bump(); }
        if (D.migrate(player)) bump();   // conta de antes: níveis na escala nova, uma vez só
        if (!player.pets || typeof player.pets !== 'object' || Array.isArray(player.pets)) player.pets = {};
        if (!player.mounts || typeof player.mounts !== 'object' || Array.isArray(player.mounts)) player.mounts = {};
        for (const k of Object.keys(player.pets)) if (!PETS[k]) delete player.pets[k];
        for (const k of Object.keys(player.mounts)) { if (!MOUNTS[k]) { delete player.mounts[k]; continue; } const m = player.mounts[k];
            if (!m || typeof m !== 'object' || Array.isArray(m)) player.mounts[k] = { lvl: 1, xp: 0 }; else { m.lvl = clamp(Math.floor(m.lvl) || 1, 1, MLVL); m.xp = m.lvl >= MLVL ? 0 : Math.max(0, Math.min(mNeed(m.lvl) - 1, Math.floor(m.xp) || 0)); if (typeof m.name !== 'string') delete m.name; } }
        const p = player.pet;
        if (p && (!PETS[p.id] || !player.pets[p.id])) { if (p && PETS[p.id]) player.pets[p.id] = { lvl: clamp(p.lvl | 0 || 1, 1, MAXLVL), xp: Math.max(0, p.xp | 0) }; else player.pet = null; }
        if (player.pet) { const pp = player.pet, s = player.pets[pp.id]; if (s) { pp.lvl = clamp(s.lvl | 0 || 1, 1, MAXLVL); pp.xp = Math.max(0, s.xp | 0); pp.name = s.name || ''; } if (!MODES[pp.mode]) pp.mode = 'follow'; }
        if (player.mount && !player.mounts[player.mount]) player.mount = null;
        { const n = Math.floor(Number(player.mountPct)); player.mountPct = Number.isFinite(n) ? Math.floor(clamp(n, 0, MPCT_MAX) / 5) * 5 : 0; }
        if (!player.mount) { const k = Object.keys(player.mounts)[0]; if (k) player.mount = k; }
        return true;
    }
    const mLvl = (id) => (player.mounts && player.mounts[id] && player.mounts[id].lvl) | 0 || 1;
    const mountSpd = (id, lvl) => r1(MOUNTS[id][2] * (1 + 0.2 * mPart(lvl)));
    const mountSec = (id, lvl) => { const d = MSEC[id]; return d ? { k: d[0], v: r1(d[1] * mStage(lvl)), per: d[1] } : null; };
    const mountName = (id) => { const m = player.mounts && player.mounts[id]; return (m && m.name) || MOUNTS[id][0]; };
    const petDef = (id) => PETS[id] && { id, name: PETS[id][0], rar: PETS[id][1], st: PETS[id][2], fly: !!PETS[id][3], where: PETS[id][4] };
    const mountDef = (id) => MOUNTS[id] && { id, name: MOUNTS[id][0], rar: MOUNTS[id][1], spd: MOUNTS[id][2], fly: !!MOUNTS[id][3], where: MOUNTS[id][4] };
    const pmSpd = (id) => PM_SPD + 4 * PETS[id][1];
    const petRide = (id) => !!PETS[id] && PETS[id][1] >= PET_MRAR;   // só raro, épico e lendário carregam gente
    const petCan = () => !!(player.pet && petRide(player.pet.id) && player.pet.lvl >= PET_MLVL);
    const riding = () => !!(gameOn() && (P.mounted || P.pm));
    // quanto o fôlego gasta (1 = cheio): a montaria de nível alto aguenta mais
    const rideDrain = () => { try { return P.pm ? 0.75 : 1 - 0.4 * mPart(mLvl(player.mount)); } catch (e) { return 1; } };
    const r1 = D.r1;
    const petBase = (id, lvl) => (PETS[id] ? D.statsAt(PETS[id][2], lvl) : {});   // equipado, o pet dá SEMPRE isto: 26% no nível 1 até 100% no nível 30
    const petMount = (id) => { const o = {}, st = PETS[id][2]; for (const k of Object.keys(st)) o[k] = r1(st[k] * PM_MUL); o.spd = r1((o.spd || 0) + pmSpd(id)); return o; };   // montado nele (forma final)
    const needXP = D.petNeed, num = (v) => String(r1(v)).replace('.', ',');
    const phrase = (k, v) => STATS[k][0].replace('{v}', num(v)), phrases = (st) => D.STAT_IDS.filter((k) => st[k] > 0).map((k) => phrase(k, st[k])).join(', ') || 'nenhum bônus';

    /* ---- bônus ---- */
    function bonus() {
        if (P.bcV === P.ver && P.bc) return P.bc;
        const b = { xp: 0, luck: 0, spd: 0, crit: 0, dmg: 0, coins: 0, regen: 0, mregen: 0 };
        try {
            if (gameOn() && player.pet && PETS[player.pet.id]) {   // bônus do pet: SEMPRE, com ele ao lado ou montado (aí sobem x PM_MUL e entra a velocidade extra)
                const s = P.pm && player.pet.lvl >= PET_MLVL ? petMount(player.pet.id) : petBase(player.pet.id, player.pet.lvl); for (const k of Object.keys(s)) b[k] += s[k];
            }
            if (gameOn() && P.mounted && player.mount && MOUNTS[player.mount]) { const lv = mLvl(player.mount); b.spd += mountSpd(player.mount, lv); const sc = mountSec(player.mount, lv); if (sc && sc.v > 0) b[sc.k] += sc.v; }
        } catch (e) { }
        b.spd = Math.min(P.mounted || P.pm ? RIDE_WALK_CAP : SPD_CAP, b.spd); P.bc = b; P.bcV = P.ver; return b;
    }
    const RIDE_RUN = 80;   // correr montado: % a mais sobre o andar
    // crítico e sorte de drop passam pelo sistema de atributos (Stats) quando ele existe: registramos a fonte 'pets' e ele aplica no golpe/drop.
    const viaStats = () => !!(window.Stats && typeof Stats.hasSource === 'function' && Stats.hasSource('pets'));
    function registerStats() {
        try { if (window.Stats && typeof Stats.addSource === 'function' && !Stats.hasSource('pets')) Stats.addSource('pets', () => { const b = bonus(); return { crit: b.crit, luck: b.luck }; }); } catch (e) { }
    }
    const bump = () => { P.ver++; try { if (window.Stats && Stats.invalidate) Stats.invalidate(); } catch (e) { } };
    const luckMul = () => { try { if (viaStats() && Stats.luckMul) return Stats.luckMul(); } catch (e) { } return 1 + bonus().luck / 100; };
    // velocidade: a pé, pet + atributos + correr nunca passam de +80% (SPD_CAP); montado, o andar tem teto próprio e correr soma por cima
    function speedFactor() {   // multiplicador para player.speed (o Stats.spd depois aplica (1+bônus dele))
        const mine = bonus().spd; if (!(mine > 0)) return 1;
        let their = 0, items = 0, run = 0; try { if (window.Stats && Stats.moveBonus) { their = Stats.moveBonus(); if (riding()) { items = Stats.itemMove(); run = Stats.running ? RIDE_RUN : 0; } } } catch (e) { }
        // montado: correr soma por cima do andar da montaria, então nunca fica mais lento que andar
        const total = riding() ? Math.min(RIDE_WALK_CAP, items + mine) + run : Math.min(SPD_CAP, their + mine); return (1 + total / 100) / (1 + their / 100);
    }

    /* ============================ ITENS ============================ */
    const ICONC = { 0: '#8a8f98', 1: '#3f9a58', 2: '#3a76b8', 3: '#8e4fc0', 4: '#d8902a', 5: '#c8405e' };
    const petDesc = (id) => PETS[id][0] + ' (' + RARN[PETS[id][1]] + '). Equipado, no nível 1: ' + phrases(petBase(id, 1)) + '. No nível ' + MAXLVL + ': ' + phrases(PETS[id][2]) + (petRide(id) ? '. Na forma final vira montaria, e montado os bônus sobem x' + num(PM_MUL) : '') + '. Evolui nos níveis ' + D.PET_EVO.join(', ').replace(/, (\d+)$/, ' e $1') + '. Use para adicionar à sua coleção de pets.';
    function buildItems() {
        const it = {};
        PET_IDS.forEach((id) => {
            const n = petItem(id); it[n] = { name: n, icon: '🐾', type: 'pet', petId: id, stackable: false, weight: 0.2, value: 400 + PETS[id][1] * 900, desc: petDesc(id) };
        });
        MOUNT_IDS.forEach((id) => {
            const n = mountItem(id); it[n] = { name: n, icon: '🐎', type: 'mount', mountId: id, stackable: false, weight: 0.5, value: 800 + MOUNTS[id][1] * 1500, desc: MOUNTS[id][0] + ' (' + RARN[MOUNTS[id][1]] + '). Velocidade +' + MOUNTS[id][2] + '% andando e mais ' + RIDE_RUN + '% correndo. Use para adicionar à sua coleção de montarias (V monta e desmonta).' };
        });
        it['Sela Cavalo Marrom'].recipe = 'Cowhide,10|Iron Bar,3'; it['Sela Cavalo Marrom'].craftQty = 1;
        return it;
    }
    const ITEMS = buildItems();
    try { if (window.CATALOG && CATALOG.ITEMS) Object.assign(CATALOG.ITEMS, ITEMS); } catch (e) { }
    const SHOPS = { merchant_base: [['Pet Gato', 1500], ['Sela Cavalo Branco', 9000]], farmer_npc: [['Pet Coelho', 1200], ['Sela Cavalo Marrom', 6000]] };
    function merge() {
        try {
            if (typeof itemDB !== 'undefined') for (const k of Object.keys(ITEMS)) { const cur = itemDB[k]; if (!cur) itemDB[k] = Object.assign({}, ITEMS[k]); else { cur.type = ITEMS[k].type; cur.petId = ITEMS[k].petId; cur.mountId = ITEMS[k].mountId; cur.desc = ITEMS[k].desc; cur.stackable = false; if (ITEMS[k].recipe && !cur.recipe) { cur.recipe = ITEMS[k].recipe; cur.craftQty = 1; } } }
            if (typeof npcDB !== 'undefined') for (const nk of Object.keys(SHOPS)) { const n = npcDB[nk]; if (!n || n.hp > 0) continue; let s = n.shopStr || ''; SHOPS[nk].forEach(([name, cost]) => { if (s.indexOf(name + ',') < 0) s += (s ? '|' : '') + name + ',' + cost; }); n.shopStr = s; }
        } catch (e) { console.error(e); }
    }
    /* bônus trocados na aba Dev > Pets: chegam em toggles.pets, pelo /sync */
    let cfgRef = null, cfgSig = '{}';
    function applyCfg() {
        const raw = (window.EventToggles || {}).pets; if (raw === cfgRef) return; cfgRef = raw;
        const c = D.cleanCfg(raw), sg = JSON.stringify(c); if (sg === cfgSig) return; cfgSig = sg;
        for (const id of PET_IDS) { PETS[id][2] = Object.assign({}, c[id] || D.PETS[id][1]); ITEMS[petItem(id)].desc = petDesc(id); }
        merge(); bump(); if (P.ui.open) renderPanel(true);
    }
    // a dica da mochila, do banco e das lojas mostra sempre o texto de agora (o item guardado traz o texto do dia em que foi achado)
    const tipDesc = (it) => { const d = it && (it.petId || it.mountId || it.type === 'pet' || it.type === 'mount') && ITEMS[it.name]; return d ? d.desc : ''; };
    /* ícone do item (usado por icons.js): medalhão com o retrato do pet/montaria */
    function itemIcon(it, SZ) {
        try {
            const cv = document.createElement('canvas'); cv.width = cv.height = SZ || 64; const c = cv.getContext('2d'), S = cv.width, mount = !!it.mountId, id = it.mountId || it.petId, rar = (mount ? MOUNTS[id] : PETS[id]);
            if (!rar) return null; const col = ICONC[rar[1]];
            const gr = c.createRadialGradient(S * 0.4, S * 0.3, 2, S / 2, S / 2, S * 0.56); gr.addColorStop(0, '#fff6d8'); gr.addColorStop(0.45, col); gr.addColorStop(1, '#1b1109');
            c.beginPath(); c.arc(S / 2, S / 2, S * 0.45, 0, TAU); c.fillStyle = gr; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.strokeStyle = '#1b1109'; c.stroke();
            c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,240,190,.55)'; c.beginPath(); c.arc(S / 2, S / 2, S * 0.4, 0, TAU); c.stroke();
            const art = PetArt.portrait(id, mount ? 'mount' : 'pet', Math.round(S * 0.84)); c.drawImage(art, S * 0.08, S * 0.1);
            if (mount) { c.fillStyle = '#6b3a1c'; c.strokeStyle = '#1b1109'; c.lineWidth = 1.4; c.beginPath(); c.rect(S * 0.66, S * 0.74, S * 0.24, S * 0.14); c.fill(); c.stroke(); }
            return cv;
        } catch (e) { return null; }
    }
    window.PetIcon = itemIcon;

    /* ---- usar item: adiciona à coleção ---- */
    function useItem(index) {
        ensure(); const item = player.inventory[index]; if (!item) return false;
        const pid = item.petId || (itemDB[item.name] && itemDB[item.name].petId), mid = item.mountId || (itemDB[item.name] && itemDB[item.name].mountId);
        if (pid && PETS[pid]) {
            if (player.pets[pid]) { say('Você já tem ' + PETS[pid][0] + ' na coleção. Guarde o item para trocar ou vender.', '#e67e22'); return true; }
            player.inventory.splice(index, 1); player.pets[pid] = { lvl: 1, xp: 0 }; bump();
            say('Novo pet: ' + PETS[pid][0] + '!', RARC[PETS[pid][1]]); sfx('levelup');
            if (!player.pet) equipPet(pid, true);
            try { hideTooltip(); } catch (e) { } afterChange(); return true;
        }
        if (mid && MOUNTS[mid]) {
            if (player.mounts[mid]) { say('Você já tem ' + MOUNTS[mid][0] + '. Guarde o item para trocar ou vender.', '#e67e22'); return true; }
            player.inventory.splice(index, 1); player.mounts[mid] = { lvl: 1, xp: 0 }; if (!player.mount) player.mount = mid; bump();
            say('Nova montaria: ' + MOUNTS[mid][0] + '! Aperte V para montar.', RARC[MOUNTS[mid][1]]); sfx('levelup');
            try { hideTooltip(); } catch (e) { } afterChange(); return true;
        }
        return false;
    }
    function afterChange() { bump(); try { updateUI(); } catch (e) { } try { saveDataLogic(); } catch (e) { } renderChips(); if (P.ui.open) renderPanel(true); }

    /* ---- equipar / guardar ---- */
    function commitPet() { const p = player.pet; if (!p || !PETS[p.id]) return; const s = player.pets[p.id] || (player.pets[p.id] = {}); s.lvl = p.lvl; s.xp = p.xp; if (p.name) s.name = p.name; else delete s.name; }
    function equipPet(id, silent) {
        ensure(); if (!PETS[id] || !player.pets[id]) return false; if (player.pet) commitPet();
        const s = player.pets[id], keep = player.pet && player.pet.mode;
        const wasPm = P.pm; P.pm = false; player.pet = { id, name: s.name || '', lvl: clamp(s.lvl | 0 || 1, 1, MAXLVL), xp: Math.max(0, s.xp | 0), mode: MODES[keep] ? keep : 'follow' };
        P.tgt = null; delete P.fol.me; bump(); if (wasPm) land(); if (!silent) say(PETS[id][0] + ' equipado: ' + phrases(petBase(id, player.pet.lvl)) + '.', RARC[PETS[id][1]]); afterChange(); return true;
    }
    function unequipPet() { ensure(); if (!player.pet) return; commitPet(); const n = PETS[player.pet.id][0]; P.pm = false; player.pet = null; P.tgt = null; delete P.fol.me; bump(); land(); say(n + ' guardado.', '#bdc3c7'); afterChange(); }
    function setMode(m) { ensure(); if (!player.pet || !MODES[m]) return; player.pet.mode = m; P.tgt = null; bump(); try { saveDataLogic(); } catch (e) { } renderChips(); if (P.ui.open) renderPanel(true); }
    function rename(n) { ensure(); if (!player.pet) return; n = String(n || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 14); player.pet.name = n; commitPet(); try { saveDataLogic(); } catch (e) { } renderChips(); if (P.ui.open) renderPanel(true); }
    function renameMount(n) { ensure(); const id = player.mount; if (!id || !player.mounts[id]) return; n = String(n || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 14); if (n) player.mounts[id].name = n; else delete player.mounts[id].name; try { saveDataLogic(); } catch (e) { } renderChips(); if (P.ui.open) renderPanel(true); }
    function mountGain(xp) {   // XP da montaria atual (cavalgar). Sobe de nível sozinho.
        const id = player.mount, m = id && player.mounts[id]; if (!m || m.lvl >= MLVL || !(xp > 0)) return; m.xp += xp; let up = false, st0 = mStage(m.lvl);
        while (m.lvl < MLVL && m.xp >= mNeed(m.lvl)) { m.xp -= mNeed(m.lvl); m.lvl++; up = true; }
        if (m.lvl >= MLVL) m.xp = 0;
        if (up) {
            bump(); const st = mStage(m.lvl); say(mountName(id) + ' subiu para o nível ' + m.lvl + '!' + (st > st0 ? ' Nova fase: ' + STAGEN[st] + '!' : ''), st > st0 ? '#ffb347' : '#6ff09a'); sfx('levelup');
            try { if (window.Art) Art.burst(player.x, player.y - 14, st > st0 ? '#ffd27a' : '#9ff0b6', st > st0 ? 28 : 14, 1.6); } catch (e) { } try { saveDataLogic(); } catch (e) { } renderChips();
        }
        if (P.ui.open && (++_mTick & 15) === 0) renderPanel(true);
    }
    let _mTick = 0;
    /* ---- XP desviado do jogador para a montaria EQUIPADA (0..40%, passos de 5, padrão 0) ----
       Ordem: primeiro os Mímicos (mimic.js, em XP base), depois a montaria (aqui, sobre o XP final que sobrou), com Mímicos + montaria <= 70%. A montaria recebe Z% do XP total
       (Z = min(pct, 70 - pct dos Mímicos)); como os Mímicos já levaram Y%, sobre o que sobrou a fatia é Z/(100-Y). Restos acumulam (soma exata); montaria no nível máximo: o excedente volta ao jogador. */
    const mountPctRaw = () => { const n = Math.floor(Number(player.mountPct)); return Number.isFinite(n) ? Math.floor(clamp(n, 0, MPCT_MAX) / 5) * 5 : 0; };
    function mixInfo() {   // {you, mimic, mount, why}: porcentagens EFETIVAS agora
        let Y = 0; try { if (window.Mimic && Mimic.effPct) Y = Mimic.effPct() | 0; } catch (e) { }
        const id = player.mount, m = id && player.mounts && player.mounts[id], want = mountPctRaw();
        let Z = 0, why = '';
        if (want <= 0) why = ''; else if (!m) why = 'Sem montaria equipada.'; else if (m.lvl >= MLVL) why = 'Montaria no nível máximo: o XP fica com você.';
        else { Z = Math.min(want, Math.max(0, MIX_MAX - Y)); if (Z < want) why = 'Mímicos já levam ' + Y + '%: a montaria recebe no máximo ' + Z + '% (o total desviado é limitado a ' + MIX_MAX + '%).'; }
        return { you: 100 - Y - Z, mimic: Y, mount: Z, want, why };
    }
    function mountRemain(m) { let t = -m.xp; for (let l = m.lvl; l < MLVL; l++) t += mNeed(l); return Math.max(0, t); }
    function xpShare(T) {   // chamado por addXP com o XP final (já sem a parte dos Mímicos): devolve quanto vai para a montaria (o jogador fica com T - retorno)
        if (!(T > 0) || !gameOn() || !ensure()) return 0;
        const id = player.mount, m = id && player.mounts[id]; if (!m || m.lvl >= MLVL) { P.xacc = 0; return 0; }
        const mx = mixInfo(), Z = mx.mount; if (Z <= 0) { P.xacc = 0; return 0; }
        const zr = Z * 100 / Math.max(1, 100 - mx.mimic);
        P.xacc = (P.xacc || 0) + T * zr; let g = Math.floor(P.xacc / 100 + 1e-9); P.xacc -= g * 100; if (P.xacc < 0) P.xacc = 0;
        if (g > T) { P.xacc += (g - T) * 100; g = T; }
        const cap = mountRemain(m); if (g > cap) { g = cap; P.xacc = 0; }   // o excedente sobre o nível máximo volta ao jogador
        if (g <= 0) return 0;
        mountGain(g); P.xsum = (P.xsum || 0) + g; const now = performance.now();
        if (!P.xtxt || now - P.xtxt > 1200) { P.xtxt = now; try { addFloatingText(player.x, player.y - 56, '+' + P.xsum + ' XP Montaria', '#ffb347'); } catch (e) { } P.xsum = 0; }
        return g;
    }
    function setMountPct(v) { if (!ensure()) return 0; const n = Math.floor(Number(v)); player.mountPct = Number.isFinite(n) ? Math.floor(clamp(n, 0, MPCT_MAX) / 5) * 5 : 0; P.xacc = 0; try { saveDataLogic(); } catch (e) { } if (P.ui.open) renderPanel(true); return player.mountPct; }
    function chooseMount(id) { ensure(); if (!MOUNTS[id] || !player.mounts[id]) return; player.mount = id; if (P.mounted) { skyOff(); bump(); land(); } try { saveDataLogic(); } catch (e) { } renderChips(); if (P.ui.open) renderPanel(true); }

    /* ---- XP do pet (ganha quando o jogador ganha XP) ---- */
    function onXP(a) {
        const p = player.pet; if (!p || !PETS[p.id] || !(a > 0)) return; if (p.lvl >= MAXLVL) return;
        p.xp += Math.max(1, Math.round(a * 0.35)); let up = false; const l0 = p.lvl;
        while (p.lvl < MAXLVL && p.xp >= needXP(p.lvl)) { p.xp -= needXP(p.lvl); p.lvl++; up = true; }
        if (p.lvl >= MAXLVL) p.xp = 0;
        commitPet();
        if (up) { bump(); const evo = D.petStage(p.lvl) > D.petStage(l0); say((p.name || PETS[p.id][0]) + ' subiu para o nível ' + p.lvl + '!' + (p.lvl >= MAXLVL ? ' Evoluiu para a forma final!' + (petRide(p.id) ? ' Agora dá para MONTAR nele (tecla V ou painel do pet)!' : '') : evo ? ' Evoluiu!' : ''), evo ? '#ffb347' : '#f1c40f'); sfx('levelup'); try { const F = P.fol.me; if (F && window.Art) Art.burst(F.x, F.y - 10, '#ffe27a', evo ? 28 : 14, evo ? 1.7 : 1.4); } catch (e) { } if (P.ui.open) renderPanel(true); }
        P.xpDirty = true;
    }

    /* ============================ MONTARIA ============================ */
    function mountBlock(onPet) {
        if (!gameOn()) return 'x'; ensure(); if (window.Draco && Draco.inForm()) return 'Na forma de dragão não dá para montar. Espere ela acabar.';
        if (onPet) { if (!player.pet || !PETS[player.pet.id]) return 'Você não tem pet equipado.'; if (!petRide(player.pet.id)) return PETS[player.pet.id][0] + ' não é montável: só pets raros, épicos e lendários.'; if (player.pet.lvl < PET_MLVL) return 'Só dá para montar pets a partir do nível ' + PET_MLVL + '.'; }
        else if (!player.mount) return 'Você não tem montaria.';
        if (player.stats.hp <= 0) return 'Você está sem vida.';
        return '';
    }
    function mount() { const why = mountBlock(); if (why) { if (why !== 'x') say(why, '#e74c3c'); return false; } if (P.mounted) return true; if (P.pm) dismountPet(); P.mounted = true; skyOff(); bump(); puffAt(player.x, player.y + 6, 7); sfx('click'); say('Montou: ' + mountName(player.mount) + ' (Nv ' + mLvl(player.mount) + ', +' + String(mountSpd(player.mount, mLvl(player.mount))).replace('.', ',') + '% velocidade).', '#6ff09a'); renderChips(); return true; }
    function dismount(msg) { if (!P.mounted) return; P.mounted = false; skyOff(); bump(); land(); puffAt(player.x, player.y + 6, 6); if (msg) say(msg, '#e67e22'); renderChips(); }
    function toggleMount() { ensure(); if (P.mounted) dismount('Desmontou.'); else mount(); }
    /* ---- montar no PET (forma final): o jogador senta no pet (que cresce), os atributos dele sobem (x PM_MUL) + velocidade extra, e o jogador PODE lutar montado (corpo a corpo, arco, magia e habilidades); desmontado o pet segue/coleta/ataca e continua dando o atributo base ---- */
    function mountPet() {
        const why = mountBlock(true); if (why) { if (why !== 'x') say(why, '#e74c3c'); return false; } if (P.pm) return true;
        if (P.mounted) dismount(); P.pm = true; P.tgt = null; delete P.fol.me; bump(); puffAt(player.x, player.y + 6, 7); sfx('click');
        const id = player.pet.id; say('Montou em ' + (player.pet.name || PETS[id][0]) + '! Atributos x' + String(PM_MUL).replace('.', ',') + ' e +' + pmSpd(id) + '% de velocidade. Dá para lutar montado!', '#6ff09a'); renderChips(); if (P.ui.open) renderPanel(true); return true;
    }
    function dismountPet(msg) { if (!P.pm) return; P.pm = false; delete P.fol.me; bump(); land(); puffAt(player.x, player.y + 6, 6); if (msg) say(msg, '#e67e22'); renderChips(); if (P.ui.open) renderPanel(true); }   // o seguidor reaparece ao lado no próximo tick
    function togglePetMount() { ensure(); if (P.pm) dismountPet('Desmontou do pet.'); else mountPet(); }
    function ride() {   // tecla V / botão: desmonta o que estiver montado; senão monta a montaria comum (se houver) ou o pet na forma final
        ensure(); if (P.mounted) return dismount('Desmontou.'); if (P.pm) return dismountPet('Desmontou do pet.');
        if (player.mount) return mount(); if (petCan()) return mountPet(); say(player.pet ? 'Você ainda não tem montaria. ' + mountBlock(true) : 'Você ainda não tem montaria.', '#bdc3c7');
    }
    const mountOfMe = () => (P.mounted && player.mount && MOUNTS[player.mount]) ? player.mount : null;
    function puffAt(x, y, n) { try { if (window.Art && Art.puff) Art.puff(x, y, 'rgba(205,195,170,', n || 6, 5, 0.5); } catch (e) { } }

    /* ============================ COLISÃO DOS SEGUIDORES ============================ */
    const NOSOLID = ['ground_item', 'fishing_spot', 'farm_plot', 'rift_gate', 'rift_next', 'portal', 'fire', 'paint', 'enemy', 'npc', 'house_door'];
    function solids() {
        const m = gameMaps[currentMap]; if (!m) return [];
        const now = performance.now();
        if (P.solidsMap !== currentMap || now - P.solidsT > 400) {
            P.solidsMap = currentMap; P.solidsT = now; const out = [];
            for (const o of (m.entities || [])) { if (!o || !o.type || !blocks(o) || NOSOLID.indexOf(o.type) >= 0) continue; let hb = null; try { hb = getHitbox(o); } catch (e) { } if (hb && hb.w > 0 && hb.h > 0) { hb.low = typeof canFlyOver === 'function' && canFlyOver(o); hb.o = o; out.push(hb); } }
            P.solids = out;
        }
        return P.solids;
    }
    const PR = 5;
    /* batidas de asa por segundo: [pairando, voando, correndo]. O contador (wp) é contínuo: mudar de ritmo não dá pulo na asa. */
    const FLAP = { dragao: [0.85, 1.2, 1.7], serpe: [0.75, 1, 1.4], celestial: [0.45, 0.7, 1.05], espectral: [0.7, 0.95, 1.3], dragao_fogo: [1.7, 2.3, 3], dragao_gelo: [1.7, 2.3, 3], coruja: [1.4, 2, 2.7], fenix: [1.3, 1.9, 2.6], fada: [1.1, 1.6, 2.2] };   // o corpo balança junto com a asa: acima de ~3 o bicho parece tremer
    function flapStep(S, id, mv, run) { const f = FLAP[id]; if (!f) return; const n = performance.now(), dt = Math.min(0.1, S.wt ? (n - S.wt) / 1000 : 0); S.wt = n; S.wp = (S.wp || 0) + dt * f[mv ? (run ? 2 : 1) : 0]; }
    // andar ou correr: com folga entre ligar e desligar, para não ficar trocando de passo
    const gait = (S, v) => { if (S.run) { if (v < 2.75) S.run = false; } else if (v > 3.15) S.run = true; return S.run; };
    function blocked(x, y, fly) {
        const m = gameMaps[currentMap]; if (!m) return false; const W = m.width || 800, H = m.height || 600;
        if (x < 8 || y < 8 || x > W - 8 || y > H - 8) return true;
        const S = P.solids;
        for (let i = 0; i < S.length; i++) { const h = S[i]; if (fly && h.low) continue; if (x + PR > h.x && x - PR < h.x + h.w && y + PR > h.y && y - PR < h.y + h.h) return true; }
        if (!fly) { try { if (window.Art && Art.isWater && Art.isWater(m, x, y)) return true; } catch (e) { } }
        return false;
    }
    /* o que está embaixo de quem voa: { h: altura para passar por cima, sy: profundidade do que é sobrevoado }. pad = meia largura extra de quem voa. */
    function under(x, y, pad) {
        let h = 0, sy = -1e9;
        for (const q of solids()) {
            if (!q.low) continue; const o = q.o, w = o.w || 30, oh = o.h || 30;
            if (x < o.x - pad || x > o.x + w + pad || y < o.y - 4 || y > q.y + q.h + 10) continue;
            h = Math.max(h, oh > 66 ? 26 : oh > 40 ? 16 : 8); sy = Math.max(sy, o.y + oh + 0.5);
        }
        return { h, sy };
    }
    const overAt = (x, y, pad) => under(x, y, pad || 8).h;
    const ease = (a, k) => (k === 1 ? a : 1 - Math.pow(1 - a, k));   // aproximação por quadro de 60 Hz, corrigida para k quadros
    const liftStep = (cur, to, k) => { cur = cur || 0; return Math.abs(to - cur) < 0.3 ? to : cur + (to - cur) * ease(0.12, k); };   // sobe e desce suave
    // profundidade de quem voa: por cima de tudo o que está sobrevoando
    const topOf = (x, y, base, pad) => Math.max(base, under(x, y, pad).sy);
    function land() { try { if (!flying() && typeof ensurePlayerFree === 'function') ensurePlayerFree(); } catch (e) { } }   // pousou em cima de uma árvore ou pedra: vai para o chão livre mais perto
    /* dragões de dragonforms.js: andam no chão, correm, pulam e só então voam (PX.DragonAir). No chão eles esbarram nas coisas como qualquer montaria */
    const hasSky = (id) => !!(window.PX && PX.DragonAir && PX.DragonMount && PX.DragonMount.has(id)), skyUp = (key) => { const s = P.mst[key] && P.mst[key].sky; return !!(s && s.up); };
    const skyOff = () => { const s = P.mst.me; if (s) s.sky = null; };   // montou, desmontou ou trocou: começa do chão
    const skyNet = () => { const id = mountOfMe(), s = id && hasSky(id) && P.mst.me && P.mst.me.sky; return s ? s.net | 0 : window.Draco && Draco.skyNet ? Draco.skyNet() : 0; };
    function skyStep(st, mk, item, px, py) {
        const S = st.sky || (st.sky = { d: 0, x: px, y: py }), key = item.isMain ? 'me' : item.name, d = hyp(px - S.x, py - S.y), dt = S.t ? Math.min(0.1, (performance.now() - S.t) / 1000) : 0, sp = PX.DragonMount.STEP[mk] || [50, 110]; S.x = px; S.y = py;
        if (S.id !== mk) { S.id = mk; S.ph = null; } if (d < 60) S.d += Math.min(d / sp[st.run ? 1 : 0], dt * (st.run ? 3.4 : 2.3));   // a passada acompanha o chão, até um limite para as patas não tremerem
        const was = S.up; PX.DragonAir.step(S, { mv: st.mv > 0.3, run: st.run, act: (item.op.actionAnim | 0) > 0, flap: FLAP[mk], can: item.isMain ? !blocked(px, py, false) : true, air: item.isMain ? undefined : (P.others[key] && P.others[key].fl) | 0 });
        if (S.ev) { const e = S.ev; S.ev = null; if (e !== 'land') { puffAt(px, py + 8, e === 'jump' ? 12 : 9); if (e === 'jump' && mk !== 'serpe') try { Art.burst(px, py + 4, mk === 'celestial' ? '#ffe9a0' : '#b48af0', 12, 1.2); } catch (e2) { } } }
        if (item.isMain && was && !S.up) land(); return S;
    }
    const flying = () => { try { if (P.mounted && player.mount && hasSky(player.mount)) return !!(gameOn() && skyUp('me')); return !!(gameOn() && ((P.mounted && player.mount && MOUNTS[player.mount] && MOUNTS[player.mount][3]) || (P.pm && player.pet && PETS[player.pet.id] && PETS[player.pet.id][3]))); } catch (e) { return false; } };
    function flyingOther(u) { const i = P.others[u]; if (!i) return false; if (i.pet && i.pet.m && petRide(i.pet.id) && i.pet.l >= PET_MLVL) return !!PETS[i.pet.id][3]; return !!(i.mount && (hasSky(i.mount) ? skyUp(u) : MOUNTS[i.mount][3])); }
    function freeSpot(ox, oy, hx, hy, fly) {
        const base = Math.atan2(-hy, -hx);
        for (const r of [28, 36, 46, 58]) for (const da of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 3.1]) { const a = base + da, x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r; if (!blocked(x, y, fly)) return { x, y }; }
        return { x: ox, y: oy + 2 };
    }

    /* ============================ SEGUIDOR (pet) ============================ */
    // quanto a passada avança por px andado: bicho grande dá passos mais longos (pixelpet.js)
    const strideOf = (kind, id, lv, run) => (window.PX && PX.Pet && id && id !== 'dragao' ? PX.Pet.stride(kind, id, kind === 'pet' ? D.petArt(lv) : lv, run) : kind === 'pet' ? (run ? 0.085 : 0.125) : run ? 0.055 : 0.076);
    const roomOf = (id, lv) => (id === 'golem' && lv >= MAXLVL ? 22 : lv >= MAXLVL ? 8 : 0);   // forma final: fica um pouco mais longe do dono
    function newFol(ox, oy) { return { x: ox, y: oy + 12, vx: 0, vy: 0, lox: ox, loy: oy, hx: 0, hy: 1, fx: 0, fy: 1, view: 'front', flip: 1, ph: 0, mv: 0, idle: 0, stuck: 0, far: 0, map: currentMap, ox: ox, oy: oy, blockedNow: false, atk: 0, tp: 0, side: rnd() < 0.5 ? 1 : -1, last: performance.now() }; }
    function teleport(F, ox, oy, fly) {
        puffAt(F.x, F.y + 2, 6); const s = freeSpot(ox, oy, F.hx, F.hy, fly); F.x = s.x; F.y = s.y; F.vx = F.vy = 0; F.stuck = 0; F.far = 0; F.tp = 18; F.map = currentMap; puffAt(F.x, F.y + 2, 7);
    }
    // um passo do seguidor. goal = {x,y} opcional (alvo de coleta/ataque); dt em quadros
    function stepFol(F, ox, oy, fly, dt, goal, ownerSpd) {
        const m = gameMaps[currentMap]; if (!m) return;
        if (F.map !== currentMap) { F.lox = ox; F.loy = oy; teleport(F, ox, oy, fly); return; }
        const odx = ox - F.lox, ody = oy - F.loy; F.lox = ox; F.loy = oy; const osp = hyp(odx, ody) / dt;
        if (osp > 0.15 && osp < 40) { const k = 1 / (osp * dt); const h = ease(0.1, dt); F.hx += (odx * k - F.hx) * h; F.hy += (ody * k - F.hy) * h; const hl = hyp(F.hx, F.hy) || 1; F.hx /= hl; F.hy /= hl; F.idle = 0; } else F.idle += dt;
        const t = performance.now() / 1000, dOwner = hyp(ox - F.x, oy - F.y);
        if (dOwner > 330 || (dOwner > 210 && (F.far += dt) > 70)) { teleport(F, ox, oy, fly); return; } if (dOwner <= 210) F.far = 0;
        let tx, ty, arrive = 7;
        if (goal) { tx = goal.x; ty = goal.y; arrive = goal.r || 6; }
        else {
            const room = roomOf(F.pid, F.plv), sp = 24 + room + (osp > 1 ? 4 : 0), px = -F.hy, py = F.hx, off = F.side * (10 + sin1(t * 1.3) * 4) + sin1(t * 2.1) * 3;
            const k = clamp((F.idle - 20) / 50, 0, 1);   // dono parado: o pet se acomoda ao lado (visível), em vez de atrás do corpo
            const sp2 = sp * (1 - k) + 8 * k, off2 = off * (1 - k) + F.side * (27 + room + sin1(t * 1.1) * 2) * k;
            tx = ox - F.hx * sp2 + px * off2; ty = oy - F.hy * sp2 + py * off2 + 4 * k; arrive = osp > 0.15 ? 5 : 9;
            if (F.idle > 25 && dOwner < 60 + room) arrive = 12;
        }
        const dx = tx - F.x, dy = ty - F.y, dist = hyp(dx, dy);
        const vmax = Math.max(2.4, ownerSpd * 1.28 + 0.9) * (goal ? 1.25 : 1);
        let wantV = dist > arrive ? Math.min(vmax, 0.7 + dist * 0.1) : 0;
        const dvx = dist > 0.001 ? dx / dist * wantV : 0, dvy = dist > 0.001 ? dy / dist * wantV : 0;
        F.vx += (dvx - F.vx) * Math.min(1, 0.16 * dt); F.vy += (dvy - F.vy) * Math.min(1, 0.16 * dt);
        let mx = F.vx * dt, my = F.vy * dt, moved = false, blockedNow = false;
        if (Math.abs(mx) + Math.abs(my) > 0.01) {
            if (!blocked(F.x + mx, F.y + my, fly)) { F.x += mx; F.y += my; moved = true; }
            else {
                blockedNow = true; const sp0 = hyp(mx, my) || 1;
                // desliza pelos eixos e depois tenta desviar girando a direção
                if (!blocked(F.x + mx, F.y, fly) && Math.abs(mx) > 0.05) { F.x += mx; moved = true; }
                else if (!blocked(F.x, F.y + my, fly) && Math.abs(my) > 0.05) { F.y += my; moved = true; }
                else {
                    const a0 = Math.atan2(my, mx);
                    for (const da of [0.7, -0.7, 1.3, -1.3, 1.9, -1.9]) { const a = a0 + da, nx = F.x + Math.cos(a) * sp0, ny = F.y + Math.sin(a) * sp0; if (!blocked(nx, ny, fly)) { F.x = nx; F.y = ny; F.vx = Math.cos(a) * sp0 / dt; F.vy = Math.sin(a) * sp0 / dt; moved = true; break; } }
                }
                if (!moved) { const h = Math.pow(0.5, dt); F.vx *= h; F.vy *= h; }
            }
        }
        if (blocked(F.x, F.y, fly)) { F.stuck += dt * 2; if (F.stuck > 40) { teleport(F, ox, oy, fly); return; } }   // preso dentro de um sólido
        if (dist > 26 && (!moved || blockedNow)) F.stuck += dt; else F.stuck = Math.max(0, F.stuck - dt * 2);
        if (F.stuck > 120) { if (goal) { F.stuck = 0; F.giveUp = true; } else { teleport(F, ox, oy, fly); return; } }
        const sp1 = hyp(F.vx, F.vy); F.mv += ((sp1 > 0.2 ? 1 : 0) - F.mv) * Math.min(1, 0.2 * dt); gait(F, sp1); F.ph += sp1 * strideOf('pet', F.pid, F.plv, F.run) * dt; F.lift = liftStep(F.lift, fly && !F.sleep ? overAt(F.x, F.y) : 0, dt);
        // direção para onde olha: movimento; parado, olha para o dono
        let lx = F.vx, ly = F.vy; if (sp1 < 0.25) { lx = ox - F.x; ly = oy - F.y; }
        if (hyp(lx, ly) > 0.01) { const h = ease(0.15, dt); F.fx += (lx / hyp(lx, ly) - F.fx) * h; F.fy += (ly / hyp(lx, ly) - F.fy) * h; }
        const ax = Math.abs(F.fx), ay = Math.abs(F.fy);
        if (F.view === 'side') { if (ay > ax * 1.25) F.view = F.fy > 0 ? 'front' : 'back'; } else { if (ax > ay * 1.25) F.view = 'side'; else F.view = F.fy > 0 ? 'front' : 'back'; }
        if (F.view === 'side' && Math.abs(F.fx) > 0.2) F.flip = F.fx > 0 ? 1 : -1;
        if (F.tp > 0) F.tp -= dt;
        F.ox = ox; F.oy = oy;
    }
    const sin1 = Math.sin;

    /* ---- coleta e ataque do pet (só o dono local) ---- */
    function eligible(o, mode) {
        if (!o || !o.active || o._taking || o.type !== 'ground_item' || typeof o.item !== 'string' || o.np || o.ench || o.owner) return false;
        const coin = o.item === 'Coins'; if (mode === 'coins') return coin; if (mode === 'items') return !coin; return mode === 'all';
    }
    function scanGround(F, mode) {
        const m = gameMaps[currentMap]; if (!m) return null; let best = null, bd = 1e9; const now = performance.now();
        for (const o of (m.entities || [])) {
            if (!eligible(o, mode)) continue; const id = o.id; if (id != null && P.skip[id] && P.skip[id] > now) continue;
            const cx = o.x + 10, cy = o.y + 10; if (hyp(player.x - cx, player.y - cy) > COLLECT_R) continue; if (!itemDB[o.item]) continue;
            const d = hyp(F.x - cx, F.y - cy); if (d < bd) { bd = d; best = o; }
        }
        return best;
    }
    function petCollect(o) {   // mesma função de pegar do jogador (DropSync.pick): sem duplicar, 1 por vez
        if (!o.active) return false;
        if (typeof invSpaceFor === 'function' && !invSpaceFor(o.item, o.qty)) { P.skip[o.id] = performance.now() + 20000; const now = performance.now(); if (now - P.fullT > 15000) { P.fullT = now; say('Mochila cheia: o pet não consegue coletar.', '#e74c3c'); } return false; }
        if (DropSync.pick(o)) { P.skip[o.id] = performance.now() + 4000; return true; }   // sem resposta do servidor: tenta de novo daqui a pouco
        P.skip[o.id] = performance.now() + 20000; return false;
    }
    function petAttack(F, t) {
        if (!t || !t.active || t.hp <= 1) return false;
        const lvl = D.petEq(player.pet.lvl) + 1e-9, dmg = Math.min(t.hp - 1, Math.round(5 * (1 + Math.floor(lvl / 3) + bonus().dmg * 0.05))); if (dmg < 1) return false;   // balanceamento v2: dano do pet x5; pet não dá XP (ver applyDamage)
        P.own = true; try { applyDamage(t, dmg, 'combat', Math.max(1, dmg)); } catch (e) { } P.own = false;
        F.atk = 14; try { Art.burst(t.x + (t.w || 30) / 2, t.y + (t.h || 30) / 2, '#fff2b0', 5, 1.1); } catch (e) { } return true;
    }

    /* ============================ TICK (1x por quadro de lógica) ============================ */
    let _tickN = 0;
    function tick() {
        if (!ensure()) return;
        const m = gameMaps[currentMap]; if (!m) return;
        if (P.lastMap !== currentMap) { const was = P.lastMap; P.lastMap = currentMap; P.solidsT = 0; P.tgt = null; P.skip = Object.create(null); }
        if (P.mounted && (player.stats.hp <= 0 || !player.mount || !MOUNTS[player.mount])) dismount('Desmontou.');
        if (P.pm && (player.stats.hp <= 0 || !petCan())) dismountPet('Desmontou.');
        // montaria: estado de animação e poeira
        const mid = mountOfMe(); if (mid) { const st = mstate('me'), sp = hyp(player.x - (st.tx === undefined ? player.x : st.tx), player.y - (st.ty === undefined ? player.y : st.ty)); st.tx = player.x; st.ty = player.y; if (sp > 0 && sp < 30) { P.mxpPx = (P.mxpPx || 0) + sp; P.mxpT = (P.mxpT || 0) + 1; let g = Math.floor(P.mxpPx / MXP_PX); if (P.mxpT >= 60 * MXP_SEC) { P.mxpT = 0; g += 1; } if (g > 0) { P.mxpPx -= g * MXP_PX; if (P.mxpPx < 0) P.mxpPx = 0; mountGain(g); } P.dustAcc += sp; if (P.dustAcc > 26 && (!MOUNTS[mid][3] || (hasSky(mid) && !skyUp('me') && !(player.facing && player.facing.y > 0)))) { P.dustAcc = 0; if (mid === 'cav_fogo' && mStage(mLvl(mid)) >= 2) { try { Art.burst(player.x, player.y + 8, '#ff8a1c', 3, 0.7); } catch (e) { } } else puffAt(player.x, player.y + 8, 3); } } }
        // cura e mana do pet/montaria: % do máximo por segundo (60 passos)
        { const b = bonus(), st = player.stats;
            if (b.regen > 0 && st.hp > 0 && st.hp < st.maxHp) { P.regenAcc += st.maxHp * b.regen / 6000; if (P.regenAcc >= 1) { const n = Math.floor(P.regenAcc); P.regenAcc -= n; st.hp = Math.min(st.maxHp, st.hp + n); try { updateUI(); } catch (e) { } } }
            if (b.mregen > 0 && st.mp < st.maxMp) { P.mregenAcc += st.maxMp * b.mregen / 6000; if (P.mregenAcc >= 1) { const n = Math.floor(P.mregenAcc); P.mregenAcc -= n; st.mp = Math.min(st.maxMp, st.mp + n); try { updateUI(); } catch (e) { } } } }
        const pet = player.pet; if (!pet || !PETS[pet.id] || P.pm) {
            delete P.fol.me;
            // montado NO pet: ele mesmo recolhe o que estiver perto, seguindo o modo escolhido (itens / ouro / tudo)
            if (pet && PETS[pet.id] && P.pm && (pet.mode === 'items' || pet.mode === 'coins' || pet.mode === 'all')) {
                if (P.cd > 0) P.cd--;
                if (P.cd <= 0 && ++P.scanT >= 12) {
                    P.scanT = 0; const m = gameMaps[currentMap], now = performance.now();
                    if (m) for (const o of (m.entities || [])) {
                        if (!eligible(o, pet.mode) || (o.id != null && P.skip[o.id] && P.skip[o.id] > now) || !itemDB[o.item]) continue;
                        if (hyp(player.x - (o.x + 10), player.y - (o.y + 10)) > 70) continue;
                        if (petCollect(o)) { P.cd = COLLECT_CD; sfx('pickup'); try { Art.burst(o.x + 10, o.y + 8, '#ffe27a', 6, 1); } catch (e) { } break; }
                    }
                }
            }
            return;
        }
        solids();
        let F = P.fol.me; if (!F) { F = P.fol.me = newFol(player.x, player.y); teleport(F, player.x, player.y, PETS[pet.id][3]); F.tp = 0; }
        const fly = !!PETS[pet.id][3], ownerSpd = hyp(player.x - (F.lox || player.x), player.y - (F.loy || player.y));
        if (P.cd > 0) P.cd--; if (P.atkCd > 0) P.atkCd--; if (F.atk > 0) F.atk--;
        let goal = null; const mode = pet.mode;
        if (mode === 'items' || mode === 'coins' || mode === 'all') {
            if (P.tgt && (!P.tgt.active || hyp(player.x - (P.tgt.x + 10), player.y - (P.tgt.y + 10)) > COLLECT_R + 40)) P.tgt = null;
            if (!P.tgt && ++P.scanT >= 20) { P.scanT = 0; P.tgt = scanGround(F, mode); }
            if (P.tgt) {
                goal = { x: P.tgt.x + 10, y: P.tgt.y + 10 + 2, r: 4 };
                if (hyp(F.x - goal.x, F.y - goal.y) < 11 && P.cd <= 0) { if (petCollect(P.tgt)) { P.cd = COLLECT_CD; sfx('pickup'); try { Art.burst(F.x, F.y - 8, '#ffe27a', 6, 1); } catch (e) { } } P.tgt = null; }
                else if (F.giveUp) { P.skip[P.tgt.id] = performance.now() + 12000; P.tgt = null; F.giveUp = false; }
            }
        } else if (mode === 'attack') {   // também ajuda quando o dono luta montado na montaria comum
            const t = P.hit; if (t && t.active && t.hp > 1 && P.hitT > 0 && hyp(player.x - (t.x + (t.w || 30) / 2), player.y - (t.y + (t.h || 30) / 2)) < 280) {
                const cx = t.x + (t.w || 30) / 2, cy = t.y + (t.h || 30) + 2, d = hyp(F.x - cx, F.y - cy);
                // fica de lado do inimigo (do lado do dono) e ataca em intervalos
                const ax = player.x - cx, ay = player.y - cy, al = hyp(ax, ay) || 1; goal = { x: cx + ax / al * 24, y: cy + ay / al * 12, r: 5 };
                if (d < 40 && P.atkCd <= 0) { if (petAttack(F, t)) P.atkCd = Math.max(80, 150 - D.petEq(pet.lvl) * 6); }
            }
            if (P.hitT > 0) P.hitT--; else P.hit = null;
        }
        F.pid = pet.id; F.plv = pet.lvl; stepFol(F, player.x, player.y, fly, 1, goal, ownerSpd);
        if (F.idle > 540 && !goal) F.sleep = true; else if (F.idle < 20) F.sleep = false;
        if (P.xpDirty) { P.xpDirty = false; if (P.ui.open && (++_tickN & 7) === 0) renderPanel(true); }
    }
    function mstate(key) { return P.mst[key] || (P.mst[key] = { ph: 0, mv: 0, x: 0, y: 0, view: null, vc: 0, face: 1, fc: 0, still: 0 }); }

    /* ============================ DESENHO ============================ */
    function inView(VW, x, y, m) { return x > VW.x - m && x < VW.x + VW.w + m && y > VW.y - m && y < VW.y + VW.h + m; }
    function drawFollower(ctx, F, id, key, T, lvl) {
        const sleep = !!F.sleep && F.mv < 0.1, flash = F.tp > 0;
        if (flash) { ctx.save(); ctx.globalAlpha = 0.55 + 0.45 * (1 - F.tp / 18); }
        flapStep(F, id, F.mv > 0.3, F.run); if (window.PX) PX.owner = F;   // de quem é o bicho desenhado agora: dragonmount.js guarda nele se está no chão ou voando
        const up = PETS[id][3] ? Math.round((F.lift || 0) / 2) * 2 : 0, px = !!(window.PX && PX.on && PX.on() && PX.Pet), art = D.petArt(lvl), big = px ? PX.Pet.kOf(id, art) : 1;
        PetArt.pet(ctx, id, F.x, F.y - (px ? 0 : up), { lvl: art, lift: up, run: F.run, wp: F.wp, view: sleep ? 'side' : F.view, flip: F.flip, t: T + (key.length * 0.7), ph: F.ph, mv: F.mv, sleep: sleep, scale: px ? 1 : 1.08 + (lvl >= MAXLVL ? 0.06 : 0) });
        if (flash) ctx.restore();
        if (sleep) { const z = (T * 0.8) % 1; ctx.save(); ctx.font = 'bold 9px Arial'; ctx.fillStyle = 'rgba(255,255,255,' + (0.9 - z * 0.8) + ')'; ctx.strokeStyle = 'rgba(0,0,0,' + (0.5 - z * 0.4) + ')'; ctx.lineWidth = 2; const zx = F.x + 8 * big + z * 6, zy = F.y - 18 * big - z * 10; ctx.strokeText('z', zx, zy); ctx.fillText('z', zx, zy); ctx.restore(); }
        if (F.atk > 0) { ctx.save(); ctx.strokeStyle = 'rgba(255,240,170,' + (F.atk / 14) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(F.x + F.flip * 8, F.y - 9, 7 + (14 - F.atk) * 0.7, -0.9, 0.9); ctx.stroke(); ctx.restore(); }
    }
    // chamado por draw(): empurra pets (meus e dos outros) na fila de profundidade
    function queue(rq, VW) {
        if (!gameOn() || typeof window.PetArt === 'undefined') return; const T = performance.now() / 1000;
        try {
            const F = P.fol.me;
            if (F && player.pet && PETS[player.pet.id] && inView(VW, F.x, F.y, 70)) { const id = player.pet.id, lv = player.pet.lvl; rq.push({ type: 'fn', sortY: PETS[id][3] ? topOf(F.x, F.y, F.y + 3, 14) : F.y + 3, fn: (c) => drawFollower(c, F, id, 'me', T, lv) }); }
            if (typeof otherPlayers !== 'undefined') {
                let n = 0;
                for (const u of Object.keys(otherPlayers)) {
                    const op = otherPlayers[u], inf = P.others[u]; if (!op || !inf || !inf.pet || !PETS[inf.pet.id] || inf.pet.m) { delete P.fol['o:' + u]; continue; }
                    const ox = op.displayX !== undefined ? op.displayX : op.x, oy = op.displayY !== undefined ? op.displayY : op.y;
                    if (!inView(VW, ox, oy, 120)) { delete P.fol['o:' + u]; continue; } if (++n > 40) break;
                    let Fo = P.fol['o:' + u]; const now = performance.now();
                    if (!Fo) { Fo = P.fol['o:' + u] = newFol(ox, oy); Fo.map = currentMap; const s = freeSpot(ox, oy, 0, 1, !!PETS[inf.pet.id][3]); Fo.x = s.x; Fo.y = s.y; }
                    const dt = clamp((now - Fo.last) / 16.667, 0.02, 4); Fo.last = now; solids();
                    const osp = hyp(ox - Fo.lox, oy - Fo.loy) / dt;
                    Fo.pid = inf.pet.id; Fo.plv = inf.pet.l; stepFol(Fo, ox, oy, !!PETS[inf.pet.id][3], dt, null, osp);
                    if (Fo.idle > 540) Fo.sleep = true; else if (Fo.idle < 20) Fo.sleep = false;
                    const id = inf.pet.id, lv = inf.pet.l; rq.push({ type: 'fn', sortY: PETS[id][3] ? topOf(Fo.x, Fo.y, Fo.y + 3, 14) : Fo.y + 3, fn: (c) => drawFollower(c, Fo, id, u, T, lv) });
                }
                for (const k of Object.keys(P.fol)) if (k.charAt(0) === 'o' && k.charAt(1) === ':' && !otherPlayers[k.slice(2)]) delete P.fol[k];
            }
        } catch (e) { console.error(e); }
    }

    /* ---- montaria: mesma lógica de vista do Art.drawPlayer, para o cavalo e o cavaleiro olharem para o mesmo lado ---- */
    function mountOf(item) {
        if (!gameOn()) return null;
        if (item.isMain) return (P.pm && petCan()) ? '@' + player.pet.id : mountOfMe();
        const inf = P.others[item.name]; if (inf && inf.pet && inf.pet.m && petRide(inf.pet.id) && inf.pet.l >= PET_MLVL) return '@' + inf.pet.id;
        return inf && inf.mount && MOUNTS[inf.mount] ? inf.mount : null;
    }
    function viewOf(st, px, py, facing, anim, now, main, kind, id, lv) {
        if (window.PX) PX.owner = st;   // idem, para a montaria
        const n = Art.steps(st), moving = Art.walkStep(st, px, py, n, main, strideOf(kind, id, lv, false), strideOf(kind, id, lv, true), st.run); if (moving || anim > 0) st.still = now;
        const wv = facing.y < 0 ? 'back' : facing.y > 0 ? 'front' : 'side', wf = facing.x < 0 ? -1 : facing.x > 0 ? 1 : st.face;   // igual ao Art.drawPlayer: parado continua voltado para onde andou (cavalo e cavaleiro iguais)
        if (!st.view) st.view = wv; else if (!n) { /* mesmo passo do jogo: nada muda */ } else if (wv !== st.view) { if (++st.vc >= 4) { st.view = wv; st.vc = 0; } } else st.vc = 0;
        if (!n) { /* idem */ } else if (wf !== st.face && st.view === 'side') { if (++st.fc >= 3) { st.face = wf; st.fc = 0; } } else if (st.view !== 'side') { st.face = wf; st.fc = 0; } else st.fc = 0;
        return moving;
    }
    function drawMounted(ctx, item, mid, equip, extra, T, mapObj) {
        const key = item.isMain ? 'me' : item.name, st = mstate(key), px = item.px, py = item.py, facing = item.op.facing || { x: 0, y: 1 }, now = T;
        st.run = item.isMain ? !!(window.Stats && Stats.running) : !!(P.others[key] && P.others[key].rn); const onP = mid.charAt(0) === '@', mk = onP ? mid.slice(1) : mid, stage = onP ? MAXLVL : item.isMain ? mStage(mLvl(mid)) : ((P.others[item.name] && P.others[item.name].ms) | 0);
        viewOf(st, px, py, facing, item.op.actionAnim || 0, now, item.isMain, onP ? 'pet' : 'mount', mk, stage);
        const pxOn = !!(window.PX && PX.on && PX.on()), gy = py + 8, sky = !onP && hasSky(mk) ? skyStep(st, mk, item, px, py) : (st.sky = null), fly = sky ? !!sky.up : onP ? !!PETS[mk][3] : !!MOUNTS[mid][3], T0 = T + (item.isMain ? 0 : key.length);
        flapStep(st, mk, st.mv > 0.3, st.run); st.lift = liftStep(st.lift, fly ? overAt(px, py, 24) : 0, Fps.k); const up = Math.round(st.lift / 2) * 2;   // por cima de uma árvore ou pedra: ganha altura
        /* a própria montaria encaixa no pixel da tela, com o cavaleiro junto (como o boneco a pé em pixelhook.js): arredondada pelo mundo, tremia 1 px andando */
        const cam = item.isMain && pxOn && Art.camPos, X = cam ? Math.round(px) : px, GY = cam ? Math.round(gy) : gy;
        const draw = () => { if (!cam) return paint(); ctx.save(); ctx.translate(Math.round(px + cam.x) - cam.x - X, Math.round(gy + cam.y) - cam.y - GY); try { paint(); } finally { ctx.restore(); } };
        const paint = () => {
            (onP ? PetArt.petMount : PetArt.mount)(ctx, mk, X, GY - (pxOn ? 0 : up), { run: st.run, wp: st.wp, sky, lift: up, view: st.view, flip: st.face, t: T0, ph: st.ph, mv: st.mv, scale: 1, stage }, (seat) => {
                if (pxOn && PX.drawRider) { PX.drawRider(ctx, seat, mk, st, facing, item.op.actionAnim || 0, equip, item.name, item.isMain, extra); return; }   // cada montaria tem o seu jeito de montar (pixelhook.js)
                const sit = Object.assign({}, extra, { sit: true });
                const rpy = seat.y + 12 - 8;   // pés do cavaleiro = quadril + 12 (o quadril fica a ~12px acima dos pés)
                if (extra.look && extra.look.of && window.PX && PX.on && PX.on() && PX.Outfit) PX.Outfit.cloth(ctx, seat.x, seat.y, st.view, st.face, extra.look.of);   // manta do traje (outfits.js)
                const info = Art.drawPlayer(ctx, seat.x, rpy, facing, item.op.actionAnim || 0, equip, item.name, item.isMain, sit);
                // coxas e botas ao lado da sela
                const look = extra.look || (Art.defaultLook ? Art.defaultLook() : null), pc = (look && look.pants) || '#4a3a2a';
                const v = info && info.view || st.view, fl = info && info.flip || st.face, hipY = seat.y + 0.5;
                ctx.save(); ctx.lineCap = 'round';
                if (v === 'side') { const lx = seat.x + fl * 1.5; ctx.strokeStyle = '#1b1109'; ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(lx, hipY); ctx.lineTo(lx + fl * 2.2, hipY + 8); ctx.stroke(); ctx.strokeStyle = pc; ctx.lineWidth = 4.6; ctx.stroke(); ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(lx + fl * 2.2, hipY + 8); ctx.lineTo(lx + fl * 2.6, hipY + 11.4); ctx.stroke(); }
                else { for (const s of [-1, 1]) { const lx = seat.x + s * 4.4; ctx.strokeStyle = '#1b1109'; ctx.lineWidth = 5.6; ctx.beginPath(); ctx.moveTo(lx - s * 1.6, hipY - 1); ctx.lineTo(lx + s * 3.4, hipY + 6.4); ctx.stroke(); ctx.strokeStyle = pc; ctx.lineWidth = 3.8; ctx.stroke(); ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(lx + s * 3.4, hipY + 6.4); ctx.lineTo(lx + s * 3.8, hipY + 9.4); ctx.stroke(); } }
                ctx.restore();
            });
        };
        if (!fly && mapObj && window.Art && Art.isWater && Art.isWater(mapObj, px, py)) Art.drawSubmerged(ctx, px, py, 34, 56, 0.34, T, draw); else draw();
    }

    /* ============================ SINCRONIA (multiplayer) ============================ */
    function fill(payload) {
        if (!gameOn()) return; payload.pet = (player.pet && PETS[player.pet.id]) ? { id: player.pet.id, l: player.pet.lvl, m: (P.pm && petCan()) ? 1 : 0 } : null; payload.mount = mountOfMe(); payload.ms = payload.mount ? mStage(mLvl(payload.mount)) : 0; payload.rn = window.Stats && Stats.running ? 1 : 0; payload.fl = skyNet();
    }
    function onSync(data) {
        if (!data || !data.players) return;
        for (const u of Object.keys(data.players)) { const p = data.players[u]; if (!p) continue; const o = P.others[u] || (P.others[u] = {}); o.pet = p.pet && PETS[p.pet.id] ? { id: p.pet.id, l: p.pet.l | 0 || 1, m: p.pet.m ? 1 : 0 } : null; o.mount = p.mount && MOUNTS[p.mount] ? p.mount : null; o.ms = clamp(p.ms | 0, 0, 3); o.rn = p.rn ? 1 : 0; o.fl = p.fl ? 1 : 0; }
        for (const u of Object.keys(P.others)) if (!data.players[u]) { delete P.others[u]; delete P.mst[u]; }
    }

    /* ============================ DROPS ============================ */
    function grant(kind, id) {
        const name = kind === 'pet' ? petItem(id) : mountItem(id); if (!itemDB[name]) return false;
        if (typeof addInvItem === 'function' && addInvItem(name, 1)) { try { addPickupText(name, 1); } catch (e) { } }
        else { try { gameMaps[currentMap].entities.push({ id: newEntId(), type: 'ground_item', item: name, qty: 1, x: player.x + 10, y: player.y + 10, w: 20, h: 20, active: true, life: 18000, np: 1 }); } catch (e) { return false; } }
        const rar = (kind === 'pet' ? PETS : MOUNTS)[id][1]; say('Raro! Você encontrou: ' + name + ' (' + RARN[rar] + ')', RARC[rar]); sfx('levelup'); try { Art.burst(player.x, player.y - 14, RARC[rar], 18, 1.6); } catch (e) { }
        try { saveDataLogic(); updateUI(); } catch (e) { } return true;
    }
    // chance real de cada candidato (para testes/documentação): base do nível x (lendário = metade) / nº de candidatos
    function dropTable(key) {
        const e = DROP[key] || SRC[key]; if (!e) return null; const base = DROP_CH[e[0]] || 0;
        return e[1].map((w) => { const [k, id] = w.split(':'); const rar = ((k === 'pet' ? PETS : MOUNTS)[id] || [0, 0])[1]; return { what: w, rar, p: base * (rar >= 4 ? LEG_HALF : 1) / e[1].length }; });
    }
    function rollList(entry, mult) {
        P.rolls = (P.rolls || 0) + 1; if (!entry) return false; const base = DROP_CH[entry[0]] || 0, cand = entry[1]; if (!base || !cand.length) return false;
        const m = Math.min(LUCK_CAP, Math.max(0, mult || 1)) * dropMul.v;   // sorte limitada a 1,5x; dropMul é só um botão de balanceamento/teste (padrão 1)
        if (!(rnd() < base * m)) return false;
        const what = cand[Math.floor(rnd() * cand.length)], [k, id] = what.split(':'); const T = k === 'pet' ? PETS : MOUNTS; if (!T[id]) return false;
        if (T[id][1] >= 4 && rnd() >= LEG_HALF) return false;
        return grant(k, id);
    }
    function onKill(t) {
        try {
            const key = t.dbKey || ''; if (smallDragon(key)) return; const d = (typeof npcDB !== 'undefined' && npcDB[key]) || {}; const mult = luckMul();
            let e = DROP[key];
            if (!e) { if (d.group === 'chefe') { const pool = PET_IDS.filter((i) => PETS[i][1] >= 1 && PETS[i][1] < 4); e = ['boss', ['pet:' + pool[Math.floor(rnd() * pool.length)]]]; } else if (d.hp > 0 && (d.level >= 5 || d.xp >= 20)) { const pool = PET_IDS.filter((i) => PETS[i][1] === 0); e = ['mob', ['pet:' + pool[Math.floor(rnd() * pool.length)]]]; } }
            if (e) rollList(e, mult);
        } catch (e) { console.error(e); }
    }
    function rollSource(k) { try { rollList(SRC[k], luckMul()); } catch (e) { } }
    // trava para itens de pet/montaria que o admin ponha em tabela de loot: nunca mais que 0,1% (e sorte até 1,5x)
    const capItemChance = (nm, ch, key) => { try { const it = itemDB[nm]; if (it && (it.petId || it.mountId)) return key && smallDragon(key) ? 0 : Math.min(ch, PM_CAP); } catch (e) { } return ch; };

    /* ============================ WRAPPERS (sem editar o código do jogo) ============================ */
    function wrapAll() {
        const W = window, one = (k) => typeof W[k] === 'function' && !P.wr[k] && (P.wr[k] = true);   // cada função é embrulhada uma vez só: outros módulos embrulham depois e uma marca na função se perdia (o bônus de dano valia em dobro)
        if (one('addXP')) { const o = W.addXP; W.addXP = function (sK, a) { let a2 = a; try { if (ensure() && a > 0) { const b = bonus(); if (b.xp > 0) a2 = sr(a * (1 + b.xp / 100)); } if (a > 0 && player.pet) onXP(a); } catch (e) { } return o.call(this, sK, a2); }; }
        if (one('applyDamage')) {
            const o = W.applyDamage; W.applyDamage = function (t, dmg, sT, maxHit) {
                if (P.own) return o.apply(this, arguments);
                let d2 = dmg, crit = false, n0 = -1, cur = null, was = false;
                try {
                    ensure(); const b = bonus();
                    if (dmg > 0) { if (b.dmg > 0) d2 = sr(dmg * (1 + b.dmg / 100)); if (!viaStats() && b.crit > 0 && rnd() * 100 < b.crit) { d2 = Math.max(d2 + 1, Math.ceil(d2 * 1.5)); crit = true; } }
                    if (t && t.type === 'enemy') { P.hit = t; P.hitT = 300; }
                    was = !!(t && t.active !== false && t.hp > 0); const m = gameMaps[currentMap]; cur = m && m.entities; n0 = cur ? cur.length : -1;
                } catch (e) { }
                const r = o.call(this, t, d2, sT, crit ? Math.max(maxHit || 0, d2) : maxHit);
                try { if (was && t && t.hp <= 0) { if (!t._lootDeferred) postKill(t, cur, n0); onKill(t); } } catch (e) { console.error(e); }   // online: o loot só sai quando o servidor confirma a morte (index.html: dropLootNow chama Pets.postKill)
                return r;
            };
        }
        if (one('switchMap')) { const o = W.switchMap; W.switchMap = function (id, x, y) { const r = o.apply(this, arguments); try { ensure(); P.tgt = null; const F = P.fol.me; if (F) { F.map = ''; } } catch (e) { } return r; }; }
        if (one('useItem')) { const o = W.useItem; W.useItem = function (i) { try { if (!(typeof isBankOpen !== 'undefined' && isBankOpen)) { const it = player.inventory[i]; if (it && (it.petId || it.mountId || (itemDB[it.name] && (itemDB[it.name].petId || itemDB[it.name].mountId)))) { if (useItem(i)) return; } } } catch (e) { console.error(e); } return o.apply(this, arguments); }; }
        if (one('respawnAtVillage')) { const o = W.respawnAtVillage; W.respawnAtVillage = function () { try { if (P.pm) dismountPet('Você caiu e desmontou do pet.'); else if (P.mounted) dismount('Você caiu e desmontou.'); } catch (e) { } return o.apply(this, arguments); }; }
        if (one('update')) {
            const o = W.update; W.update = function () {
                let s0 = null; try { if (gameOn() && ensure()) { const m = speedFactor(); if (m !== 1) { s0 = player.speed; player.speed = s0 * m; } } } catch (e) { }
                try { return o.apply(this, arguments); } finally { if (s0 !== null) player.speed = s0; try { tick(); } catch (e) { console.error(e); } }
            };
        }
        // portais/mapa de grade e outros caminhos de viagem passam por switchMap (acima). Pesca e baús:
        try { if (window.Life && Life.cnt && !Life.cnt._pets) { const o = Life.cnt; Life.cnt = function (k, n) { const r = o.apply(this, arguments); if (k === 'chests') rollSource('chest'); else if (k === 'rarefish') rollSource('fish'); return r; }; Life.cnt._pets = 1; } } catch (e) { }
        try { if (window.Net && Net.sync && !Net.sync._pets) { const o = Net.sync; Net.sync = function (p) { try { fill(p); } catch (e) { } return o.apply(this, arguments); }; Net.sync._pets = 1; } } catch (e) { }
        try { if (window.Net && Net.onSync && !Net.onSync._pets) { const o = Net.onSync; Net.onSync = function (d) { try { onSync(d); } catch (e) { } return o.apply(this, arguments); }; Net.onSync._pets = 1; } } catch (e) { }
    }
    // moedas e sorte de drop em % (usa os itens que acabaram de cair no chão)
    function postKill(t, cur, n0) {
        if (!cur || n0 < 0) return; const b = bonus(); if (!(b.coins > 0 || (b.luck > 0 && !viaStats()))) return;
        const d = (typeof npcDB !== 'undefined' && npcDB[t.dbKey]) || null;
        for (let i = n0; i < cur.length; i++) { const o = cur[i]; if (o && o.type === 'ground_item' && o.item === 'Coins' && b.coins > 0) o.qty = Math.max(o.qty, sr(o.qty * (1 + b.coins / 100))); }
        if (b.luck > 0 && !viaStats() && d && d.lootStr) {   // +x% de chance relativa nos itens que não são garantidos
            d.lootStr.split('|').forEach((p) => { const q = p.split(','); const ch = parseFloat(q[1]); const nm = (q[0] || '').trim(); if (q.length >= 3 && ch < 1 && itemDB[nm] && rnd() < capItemChance(nm, ch, t.dbKey) * Math.min(LUCK_CAP - 1, b.luck / 100)) cur.push({ id: newEntId(), type: 'ground_item', item: nm, qty: Math.floor(rnd() * parseInt(q[2])) + 1, x: t.x + (rnd() * 20) - 10, y: t.y, w: 20, h: 20, active: true, life: 3000 }); });
        }
    }

    /* ============================ UI ============================ */
    const CSS = `
#pet-row{display:none;gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap}
#pet-row.on{display:flex}
.pet-chip{display:flex;align-items:center;gap:6px;height:34px;padding:2px 10px 2px 4px;border-radius:999px;border:1px solid #000;cursor:pointer;color:#e9dcc0;font:700 .72rem var(--serif,Georgia,serif);background:linear-gradient(#4a3520,#2a1b0e);box-shadow:inset 0 1px 0 rgba(255,235,170,.25);white-space:nowrap;max-width:100%}
.pet-chip:hover{filter:brightness(1.15)}
.pet-chip img{width:26px;height:26px;image-rendering:auto;border-radius:50%;background:rgba(0,0,0,.35)}
.pet-chip small{color:#f1c40f;font:700 .66rem var(--sans,sans-serif)}
.pet-chip.mnt.on{background:linear-gradient(#3f7a45,#22492a)}
#pets-win{display:none;position:absolute;z-index:131;left:50%;top:12px;transform:translateX(-50%);width:min(430px,calc(100% - 24px));max-height:calc(100% - 28px);flex-direction:column;gap:7px;padding:10px;border-radius:14px;color:var(--text,#eadfc4);background:linear-gradient(#2c1e12,#1a110a);border:3px solid var(--gold-0,#8a6420);box-shadow:0 0 0 2px #000,0 14px 40px rgba(0,0,0,.7);font-family:var(--sans,sans-serif)}
#pets-win.on{display:flex}
#pets-win .pw-h{display:flex;align-items:center;gap:6px;flex:none}
#pets-win .pw-t{font-family:var(--serif,Georgia,serif);color:var(--gold-2,#e8c469);font-size:1.02rem;flex:1}
#pets-win .pw-tab,#pets-win .pw-b{min-height:34px;padding:4px 12px;border-radius:999px;border:1px solid #000;cursor:pointer;font:700 .76rem var(--serif,Georgia,serif);color:#e9dcc0;background:linear-gradient(#4a3520,#2a1b0e)}
#pets-win .pw-tab.on{color:#2b1a05;background:linear-gradient(#f0cf7c,#b98a2e)}
#pets-win .pw-pcts{display:flex;flex-wrap:wrap;gap:4px} #pets-win .pw-pcts .pw-b{min-height:30px;padding:2px 9px} #pets-win .pw-split{display:flex;height:10px;border-radius:5px;overflow:hidden;background:#120c07;border:1px solid #000;margin:6px 0 4px} #pets-win .pw-split i{display:block;height:100%} #pets-win .pw-split .a{background:#6fe08a} #pets-win .pw-split .m{background:#c58bff} #pets-win .pw-split .b{background:#ffb347} #pets-win .pw-box{padding:8px;border-radius:8px;background:rgba(0,0,0,.22);border:1px solid rgba(255,226,122,.18)} #pets-win .pw-mix{font-size:.78rem}
#pets-win .pw-b.go{color:#2b1a05;background:linear-gradient(#f0cf7c,#b98a2e)} #pets-win .pw-b.bad{color:#ffb2a4;background:linear-gradient(#4a1f1a,#2a100d)}
#pets-win .pw-x{width:34px;height:34px;flex:none;border-radius:50%;border:1px solid #000;cursor:pointer;font-size:1.25rem;line-height:1;color:#ffb2a4;background:linear-gradient(#4a1f1a,#2a100d)}
#pets-win .pw-body{overflow-y:auto;overflow-anchor:none;overscroll-behavior:contain;display:flex;flex-direction:column;gap:8px;min-height:0;padding-right:2px}
#pets-win .pw-card{display:flex;gap:10px;align-items:center;padding:8px;border-radius:10px;background:rgba(0,0,0,.3);border:1px solid rgba(232,196,105,.25)}
#pets-win .pw-card canvas,#pets-win .pw-card img{width:64px;height:64px;flex:none;border-radius:10px;background:radial-gradient(circle,rgba(255,255,255,.12),rgba(0,0,0,.25))}
#pets-win .pw-ct{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
#pets-win .pw-ct b{color:#f4e3b0;font-size:.95rem} #pets-win .pw-ct small{color:#bfae86;font-size:.74rem}
#pets-win .pw-bar{height:8px;border-radius:5px;background:#120c07;border:1px solid #000;overflow:hidden} #pets-win .pw-bar i{display:block;height:100%;background:linear-gradient(#7fd8ff,#3a76b8)}
#pets-win .pw-st{display:flex;flex-wrap:wrap;gap:4px} #pets-win .pw-st span{padding:2px 8px;border-radius:999px;background:rgba(111,240,154,.12);border:1px solid rgba(111,240,154,.35);color:#9ff0b6;font-size:.72rem}
#pets-win .pw-sec{font:700 .72rem var(--serif,Georgia,serif);color:#bfae86;letter-spacing:.5px;text-transform:uppercase;margin-top:2px}
#pets-win .pw-mode{display:flex;align-items:center;gap:8px;min-height:36px;padding:4px 8px;border-radius:8px;cursor:pointer;background:rgba(0,0,0,.22);border:1px solid transparent;font-size:.8rem}
#pets-win .pw-mode.on{border-color:var(--gold-1,#c79a3a);background:rgba(232,196,105,.12)} #pets-win .pw-mode i{width:14px;height:14px;border-radius:50%;border:2px solid #c79a3a;flex:none} #pets-win .pw-mode.on i{background:radial-gradient(#f0cf7c 40%,transparent 45%)}
#pets-win .pw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px}
#pets-win .pw-cell{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;border-radius:10px;background:rgba(0,0,0,.28);border:1px solid rgba(232,196,105,.18);cursor:pointer;text-align:center;min-height:92px}
#pets-win .pw-cell.on{border-color:var(--gold-1,#c79a3a);box-shadow:0 0 0 1px #000,0 0 8px rgba(232,196,105,.35)} #pets-win .pw-cell.lock{opacity:.4;cursor:default;filter:grayscale(1)}
#pets-win .pw-cell img{width:46px;height:46px} #pets-win .pw-cell b{font-size:.7rem;color:#f4e3b0;line-height:1.1} #pets-win .pw-cell small{font-size:.64rem;color:#bfae86} #pets-win .pw-cell small.bn{color:#9ff0b6;line-height:1.25}
#pets-win .pw-st.rows{flex-direction:column;gap:3px} #pets-win .pw-st .r{display:flex;flex-wrap:wrap;gap:1px 10px;align-items:baseline;justify-content:space-between;border-radius:8px;padding:4px 9px} #pets-win .pw-st .r b{font-weight:700;font-size:.82rem;color:#c9ffd8} #pets-win .pw-st .r i{font-style:normal;color:#bfae86}
#pets-win .pw-hint{font-size:.72rem;color:var(--muted,#a89a7c);line-height:1.35}
#pets-win input.pw-in{background:#0f0905;border:1px solid #000;color:#f4e3b0;border-radius:6px;padding:3px 6px;font-size:.85rem;width:140px}
html.touch #pets-win{left:6px;right:6px;top:6px;transform:none;width:auto;max-height:calc(100% - 12px)}
body.pets-open #qb{display:none!important}
#mount-btn{display:none}
html.touch #m-ctl #mount-btn{display:flex;width:58px;height:58px;flex:none;border-radius:50%;margin:0 0 6px 0;padding:0;background:linear-gradient(#5b7bd8,#2c3f7a);align-items:center;justify-content:center}
html.touch #m-ctl #mount-btn img{width:42px;height:42px;pointer-events:none} html.touch #m-ctl #mount-btn.on{background:linear-gradient(#5aa05a,#2d6a35)}
html.touch #pet-row{position:absolute;left:calc(max(8px,env(safe-area-inset-left)) + 142px);top:6px;z-index:96;margin:0;flex-direction:row;align-items:flex-start}
html.touch .pet-chip{height:38px;padding:2px 8px 2px 3px;background:linear-gradient(rgba(74,53,32,.85),rgba(42,27,14,.85))} html.touch .pet-chip img{width:30px;height:30px} html.touch .pet-chip span{display:none}
html.touch body.m-drawer #pet-row{display:none!important}
html.touch #pet-row .mnt{display:none}
`;
    function injectCSS() { if ($('pets-css')) return; const s = document.createElement('style'); s.id = 'pets-css'; s.textContent = CSS; document.head.appendChild(s); }
    const lvOf = (id, kind) => (kind === 'pet' ? D.petArt((player.pets && player.pets[id] && player.pets[id].lvl) | 0 || 1) : player.mounts && player.mounts[id] ? mStage(mLvl(id)) : 1);   // o retrato mostra o tamanho e a forma de agora
    const img = (id, kind, s) => '<img alt="" draggable="false" src="' + portraitUrl(id, kind, s, lvOf(id, kind)) + '">';
    const _pu = Object.create(null);
    function portraitUrl(id, kind, s, lv) { const k = kind + id + s + '|' + lv; return _pu[k] || (_pu[k] = PetArt.portrait(id, kind, s, lv).toDataURL()); }
    /* o que o pet dá AGORA, uma linha por bônus, com a frase inteira (no celular não há dica ao passar o dedo) */
    function statRows(id, lvl) {
        const ride = petRide(id), mt = ride ? petMount(id) : {}, on = P.pm && lvl >= PET_MLVL, now = on ? mt : petBase(id, lvl), top = PETS[id][2];
        return D.STAT_IDS.filter((k) => top[k] > 0 || (on && now[k] > 0)).map((k) => {
            const more = on ? ['ao lado: ' + num(petBase(id, lvl)[k] || 0) + '%'] : (lvl < MAXLVL ? ['nível ' + MAXLVL + ': ' + num(top[k]) + '%'] : []).concat(ride ? ['montado: ' + num(mt[k]) + '%'] : []);
            return '<span class="r"><b>' + phrase(k, now[k] || 0) + '</b>' + (more.length ? '<i>' + more.join(' · ') + '</i>' : '') + '</span>';
        }).join('') || '<span class="r"><i>Este pet não dá bônus.</i></span>';
    }

    function ensureDOM() {
        if (!gameOn()) return false; injectCSS();
        if (!$('pet-row')) {
            const row = document.createElement('div'); row.id = 'pet-row';
            row.innerHTML = '<button type="button" class="pet-chip pet" id="pet-chip" aria-label="Gerenciar pet"></button><button type="button" class="pet-chip mnt" id="mount-chip" aria-label="Montarias"></button>';
            const hud = document.querySelector('.hud-header'); if (hud && hud.parentNode) hud.parentNode.insertBefore(row, hud.nextSibling); else document.body.appendChild(row);
            $('pet-chip').onclick = () => togglePanel('pet'); $('mount-chip').onclick = () => { if (P.pm || !(player.mount && Object.keys(player.mounts || {}).length)) ride(); else togglePanel('mount'); };   // abre direto a janela de Montarias (lá há o botão Montar/Desmontar; V continua montando)
        }
        if (!$('pets-win')) {
            const w = document.createElement('div'); w.id = 'pets-win'; const gc = $('game-container') || document.body; gc.appendChild(w);
            w.addEventListener('click', onPanelClick);
        }
        // celular: o HUD de cima some (.hud-header) e a linha de chips vai para o canto; botão de montar ao lado do Atacar
        if (document.documentElement.classList.contains('touch')) {
            const row = $('pet-row'), gc = $('game-container'); if (row && gc && row.parentNode !== gc) gc.appendChild(row);
            const ctl = $('m-ctl'); if (ctl && !$('mount-btn')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'mount-btn'; b.className = 'mobile-btn'; b.setAttribute('aria-label', 'Montar'); b.addEventListener('click', (e) => { e.preventDefault(); ride(); }); ctl.insertBefore(b, ctl.firstChild); }
        }
        return true;
    }
    function renderChips() {
        if (!ensureDOM()) return; ensure(); const row = $('pet-row'), pc = $('pet-chip'), mc = $('mount-chip'), mb = $('mount-btn');
        const pet = player.pet, hasM = !!player.mount && Object.keys(player.mounts).length > 0, hasPM = petCan(), hasAny = !!pet || hasM || Object.keys(player.pets).length > 0;
        row.classList.toggle('on', hasAny);
        const sig = (pet ? pet.id + pet.lvl + pet.name + pet.mode : '-') + '|' + (hasM ? player.mount + mLvl(player.mount) + (player.mounts[player.mount] && player.mounts[player.mount].name || '') : '-') + P.mounted + P.pm + hasPM + '|' + hasAny + cfgSig;
        if (sig === P.lastSig) return; P.lastSig = sig;
        if (pet && PETS[pet.id]) { pc.style.display = ''; pc.innerHTML = img(pet.id, 'pet', 52) + '<span>' + esc(pet.name || PETS[pet.id][0]) + '</span><small>Nv ' + pet.lvl + '</small>'; pc.title = 'Pet: ' + (pet.name || PETS[pet.id][0]) + ' nível ' + pet.lvl + ': ' + phrases(P.pm && hasPM ? petMount(pet.id) : petBase(pet.id, pet.lvl)) + '. ' + MODES[pet.mode] + '. Clique para gerenciar (P)'; }
        else if (hasAny) { pc.style.display = ''; pc.innerHTML = '<span>Pets</span>'; pc.title = 'Seus pets e montarias (P)'; } else pc.style.display = 'none';
        if (hasM && MOUNTS[player.mount]) { mc.style.display = ''; mc.classList.toggle('on', P.mounted); mc.innerHTML = img(player.mount, 'mount', 52) + '<span>Montaria</span><small>' + (P.mounted ? 'montado · V' : 'V') + '</small>'; mc.title = 'Abrir montarias (V monta/desmonta) · ' + mountName(player.mount) + ' Nv ' + mLvl(player.mount) + ' (+' + mountSpd(player.mount, mLvl(player.mount)) + '% velocidade)'; if (mb) { mb.style.display = ''; mb.classList.toggle('on', P.mounted); mb.innerHTML = img(player.mount, 'mount', 64); mb.title = mc.title; } }
        else { mc.style.display = 'none'; if (mb) mb.style.display = 'none'; }
        if (hasPM && (P.pm || !hasM)) { const pn = pet.name || PETS[pet.id][0]; mc.style.display = ''; mc.classList.toggle('on', P.pm); mc.innerHTML = img(pet.id, 'pet', 52) + '<span>' + (P.pm ? 'Desmontar' : 'Montar no pet') + '</span><small>V</small>'; mc.title = pn + ' Nv ' + pet.lvl + ': montado os bônus sobem (x' + PM_MUL + ') e vem velocidade extra, e dá para lutar montado nele'; if (mb) { mb.style.display = ''; mb.classList.toggle('on', P.pm); mb.innerHTML = img(pet.id, 'pet', 64); mb.title = mc.title; } }
    }
    function togglePanel(tab) { if (P.ui.open && (!tab || P.ui.tab === tab)) { closePanel(); return; } openPanel(tab); }
    function openPanel(tab) { if (!ensureDOM()) return; ensure(); if (tab) P.ui.tab = tab; P.ui.open = true; $('pets-win').classList.add('on'); document.body.classList.add('pets-open'); renderPanel(true); }
    function closePanel() { P.ui.open = false; const w = $('pets-win'); if (w) w.classList.remove('on'); document.body.classList.remove('pets-open'); }
    function cell(kind, id, owned, cur) {
        const d = kind === 'pet' ? PETS[id] : MOUNTS[id], rar = d[1];
        if (!owned) return '<div class="pw-cell lock" title="' + esc(d[4]) + '">' + img(id, kind, 64).replace('<img', '<img style="filter:brightness(0)"') + '<b>???</b><small>' + RARN[rar] + '</small></div>';
        const lv = kind === 'pet' ? (player.pets[id].lvl | 0 || 1) : mLvl(id);
        const st = kind === 'pet' ? petBase(id, lv) : null;
        return '<div class="pw-cell' + (cur ? ' on' : '') + '"' + (st ? ' title="' + esc(d[0] + ' nível ' + lv + ': ' + phrases(st) + (cur ? '' : '. Clique para equipar')) + '"' : '') + ' data-a="' + (kind === 'pet' ? 'eqp' : 'selm') + '" data-id="' + id + '">' + img(id, kind, 64) + '<b style="color:' + RARC[rar] + '">' + esc(d[0]) + '</b><small>Nv ' + lv + (kind === 'pet' ? '' : ' · +' + num(mountSpd(id, lv)) + '%') + '</small>' + (st ? '<small class="bn">' + D.STAT_IDS.filter((k) => st[k] > 0).map((k) => STATS[k][3] + ' ' + num(st[k]) + '%').join('<br>') + '</small>' : '') + '</div>';
    }
    function renderPanel(force) {
        const w = $('pets-win'); if (!w || !P.ui.open) return; ensure(); const tab = P.ui.tab;
        const pet = player.pet, nP = Object.keys(player.pets).length, nM = Object.keys(player.mounts).length;
        let h = '<div class="pw-h"><span class="pw-t">Pets e Montarias</span><button class="pw-tab' + (tab === 'pet' ? ' on' : '') + '" data-a="tab" data-id="pet">Pets ' + nP + '/' + PET_IDS.length + '</button><button class="pw-tab' + (tab === 'mount' ? ' on' : '') + '" data-a="tab" data-id="mount">Montarias ' + nM + '/' + MOUNT_IDS.length + '</button><button class="pw-x" data-a="close" aria-label="Fechar">×</button></div><div class="pw-body">';
        if (tab === 'pet') {
            if (pet && PETS[pet.id]) {
                const d = PETS[pet.id], need = pet.lvl >= MAXLVL ? 1 : needXP(pet.lvl), pct = pet.lvl >= MAXLVL ? 100 : clamp(pet.xp / need * 100, 0, 100);
                const nameEl = P.ui.renaming ? '<input class="pw-in" id="pw-name" maxlength="14" value="' + esc(pet.name || '') + '" placeholder="' + esc(d[0]) + '"><button class="pw-b go" data-a="rnok">OK</button>' : '<b>' + esc(pet.name || d[0]) + '</b> <button class="pw-b" data-a="ren" style="min-height:24px;padding:0 8px;font-size:.66rem">Nome</button>';
                h += '<div class="pw-card">' + img(pet.id, 'pet', 128) + '<div class="pw-ct"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + nameEl + '</div><small>' + esc(d[0]) + ' · <span style="color:' + RARC[d[1]] + '">' + RARN[d[1]] + '</span> · Nível ' + pet.lvl + (pet.lvl >= MAXLVL ? ' (máx.)' : '') + '</small><div class="pw-bar"><i style="width:' + pct + '%"></i></div><small>' + (pet.lvl >= MAXLVL ? 'Nível máximo' : pet.xp + ' / ' + need + ' XP') + '</small></div></div>';
                const evo = D.PET_EVO.find((n) => n > pet.lvl);
                h += '<div class="pw-sec">O que ele dá agora <small style="color:#ffd27a">(nível ' + pet.lvl + (P.pm ? ', montado' : '') + ')</small></div><div class="pw-st rows">' + statRows(pet.id, pet.lvl) + '</div>';
                h += '<div class="pw-hint" style="color:#ffd27a">Vale o tempo todo com o pet equipado e cresce a cada nível. ' + (evo ? 'Próxima evolução no <b>nível ' + evo + '</b>. ' : '') + (!petRide(pet.id) ? 'Pets comuns e incomuns só acompanham você: para montar, só <b>raros, épicos e lendários</b>.' : pet.lvl >= PET_MLVL ? 'Montado nele, os bônus sobem (x' + num(PM_MUL) + '), você ganha +' + num(pmSpd(pet.id)) + '% de velocidade e pode <b>lutar montado</b>.' : 'No <b>nível ' + PET_MLVL + '</b> dá para montar nele: os bônus sobem (x' + num(PM_MUL) + '), vem +' + num(pmSpd(pet.id)) + '% de velocidade e dá para lutar montado.') + '</div>' + (petCan() ? '<div><button class="pw-b go" data-a="pmnt">' + (P.pm ? 'Desmontar do pet' : 'Montar no pet') + (player.mount ? '' : TT(' (V)')) + '</button></div>' : '');
                h += '<div class="pw-sec">O que o pet faz</div>' + Object.keys(MODES).map((k) => '<div class="pw-mode' + (pet.mode === k ? ' on' : '') + '" data-a="mode" data-id="' + k + '"><i></i>' + MODES[k] + '</div>').join('');
                h += '<div class="pw-hint">Coleta itens e moedas do chão por perto, um de cada vez, e só se houver espaço na mochila. Atacar: ajuda com dano pequeno, nunca dá o golpe final. Montado nele, o pet só carrega você (em qualquer mapa).</div><div><button class="pw-b bad" data-a="unp">Guardar pet</button></div>';
            } else h += '<div class="pw-hint">Nenhum pet equipado. Pets são raríssimos: podem ser encontrados com monstros e chefes, em baús e na pesca, e alguns estão à venda. Use o item <b>Pet ...</b> da mochila e escolha abaixo.</div>';
            h += '<div class="pw-sec">Coleção de pets</div><div class="pw-grid">' + PET_IDS.map((id) => cell('pet', id, !!player.pets[id], !!(pet && pet.id === id))).join('') + '</div>';
        } else {
            const cm = player.mount && MOUNTS[player.mount];
            if (cm) {
                const id = player.mount, d = MOUNTS[id], m = player.mounts[id], lv = m.lvl, st = mStage(lv), need = lv >= MLVL ? 1 : mNeed(lv), pct = lv >= MLVL ? 100 : clamp(m.xp / need * 100, 0, 100);
                const spd = mountSpd(id, lv), sc = mountSec(id, lv), nxt = lv < MLVL ? mountSpd(id, lv + 1) : spd, nst = MEVO[st] || 0, sd = MSEC[id];
                const nameEl = P.ui.renamingM ? '<input class="pw-in" id="pw-mname" maxlength="14" value="' + esc(m.name || '') + '" placeholder="' + esc(d[0]) + '"><button class="pw-b go" data-a="mrnok">OK</button>' : '<b>' + esc(m.name || d[0]) + '</b> <button class="pw-b" data-a="mren" style="min-height:24px;padding:0 8px;font-size:.66rem">Nome</button>';
                h += '<div class="pw-card">' + '<img alt="" draggable="false" src="' + PetArt.portrait(id, 'mount', 128, st).toDataURL() + '">' + '<div class="pw-ct"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + nameEl + '</div><small>' + esc(d[0]) + ' · <span style="color:' + RARC[d[1]] + '">' + RARN[d[1]] + '</span>' + (d[3] ? ' · voa baixo' : '') + '</small>'
                    + '<small>Nível ' + lv + (lv >= MLVL ? ' (máx.)' : '') + ' · Fase: <b style="color:#ffd27a">' + STAGEN[st] + '</b></small><div class="pw-bar"><i style="width:' + pct + '%"></i></div><small>' + (lv >= MLVL ? 'Nível máximo' : 'XP ' + m.xp.toLocaleString('pt-BR') + ' / ' + need.toLocaleString('pt-BR')) + '</small>'
                    + '<div><button class="pw-b go" data-a="mnt">' + (P.mounted ? 'Desmontar' : 'Montar') + TT(' (V)') + '</button></div></div></div>';
                h += '<div class="pw-sec">Bônus atuais</div><div class="pw-st"><span>+' + String(spd).replace('.', ',') + '% Velocidade andando</span><span>+' + RIDE_RUN + '% a mais ao correr (Shift)</span>' + (sc && sc.v > 0 ? '<span>' + phrase(sc.k, sc.v) + '</span>' : '') + '</div>';
                h += '<div class="pw-sec">Próximo</div><div class="pw-hint">' + (lv < MLVL ? 'Nível ' + (lv + 1) + ': velocidade +' + String(nxt).replace('.', ',') + '%.' : 'Nível máximo alcançado.') + (nst ? ' No nível ' + nst + ' (fase ' + STAGEN[st + 1] + '): ' + esc(MSTAGE_DESC[id][st]) + (sd ? ' e mais um bônus montado (' + phrase(sd[0], sd[1]) + ')' : '') + '.' : '') + '</div>';
                { const mx = mixInfo(), want = mx.want; h += '<div class="pw-box"><div class="pw-sec">XP do jogador para a montaria</div><div class="pw-pcts">' + [0, 5, 10, 15, 20, 25, 30, 35, 40].map((v) => '<button class="pw-b' + (want === v ? ' go' : '') + '" data-a="mpct" data-id="' + v + '">' + v + '%</button>').join('') + '</div>'
                    + '<div class="pw-split" title="Divisão do XP"><i class="a" style="width:' + mx.you + '%"></i><i class="m" style="width:' + mx.mimic + '%"></i><i class="b" style="width:' + mx.mount + '%"></i></div>'
                    + '<div class="pw-mix"><b>Você recebe ' + mx.you + '%</b>' + (mx.mimic ? ' · <b style="color:#c58bff">Mímicos ' + mx.mimic + '%</b>' : ' · Mímicos 0%') + ' · <b style="color:#ffb347">Montaria ' + mx.mount + '%</b></div>'
                    + '<div class="pw-hint">' + (mx.why ? esc(mx.why) + ' ' : '') + 'Além do XP de cavalgar, a montaria <b>equipada</b> (montado ou não) recebe essa parte do XP que você ganha em qualquer perícia, até o nível ' + MLVL + ' (aí o XP volta todo para você). Primeiro vão os Mímicos, depois a montaria; juntos levam no máximo ' + MIX_MAX + '%, então você sempre fica com 30% ou mais.</div></div>'; }
                h += '<div class="pw-hint">A montaria ganha XP enquanto você cavalga. Ela evolui nos níveis ' + MEVO.join(', ').replace(/, (\d+)$/, ' e $1') + '. A velocidade cresce até +20% sobre a base no nível ' + MLVL + ', sempre dentro do limite de +' + RIDE_WALK_CAP + '% andando (itens + montaria). <b>Correr</b> (Shift ou R) soma mais ' + RIDE_RUN + '% e gasta o fôlego da montaria, não a sua energia; quanto maior o nível dela, mais ela aguenta. Montado em qualquer montaria, comum ou pet, você luta normalmente.</div>';
            }
            else h += '<div class="pw-hint">Nenhuma montaria ainda. Compre uma <b>Sela Cavalo...</b> no Fazendeiro/Mercador, crie a sela de couro, ou, com muita sorte, encontre selas raríssimas com chefes e em tesouros. Use a sela da mochila para aprender a montaria.</div>';
            h += '<div class="pw-sec">Coleção de montarias</div><div class="pw-grid">' + MOUNT_IDS.map((id) => cell('mount', id, !!player.mounts[id], player.mount === id)).join('') + '</div>';
        }
        h += '</div>';
        if (!force && w._h === h) return; const keep = w.querySelector('.pw-body'), st = keep ? keep.scrollTop : 0; w._h = h; w.innerHTML = h; const nb = w.querySelector('.pw-body'); if (nb) nb.scrollTop = st;
        const minp = $('pw-mname'); if (minp) { minp.focus(); minp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { renameMount(minp.value); P.ui.renamingM = false; renderPanel(true); } else if (e.key === 'Escape') { P.ui.renamingM = false; renderPanel(true); } }; }
        const inp = $('pw-name'); if (inp) { inp.focus(); inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { rename(inp.value); P.ui.renaming = false; renderPanel(true); } else if (e.key === 'Escape') { P.ui.renaming = false; renderPanel(true); } }; }
    }
    function onPanelClick(e) {
        const el = e.target.closest('[data-a]'); if (!el) return; const a = el.dataset.a, id = el.dataset.id; ensure();
        if (a === 'close') closePanel(); else if (a === 'tab') { P.ui.tab = id; P.ui.renaming = false; P.ui.renamingM = false; renderPanel(true); }
        else if (a === 'mode') setMode(id); else if (a === 'pmnt') togglePetMount(); else if (a === 'unp') unequipPet(); else if (a === 'eqp') { if (!player.pet || player.pet.id !== id) equipPet(id); }
        else if (a === 'mpct') setMountPct(+id); else if (a === 'selm') chooseMount(id); else if (a === 'mnt') toggleMount(); else if (a === 'ren') { P.ui.renaming = true; renderPanel(true); }
        else if (a === 'mren') { P.ui.renamingM = true; renderPanel(true); } else if (a === 'mrnok') { const i = $('pw-mname'); renameMount(i ? i.value : ''); P.ui.renamingM = false; renderPanel(true); }
        else if (a === 'rnok') { const i = $('pw-name'); rename(i ? i.value : ''); P.ui.renaming = false; renderPanel(true); }
        renderChips();
    }

    document.addEventListener('keydown', (e) => {
        if (!gameOn()) return; if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = (e.key || '').toLowerCase();
        if (k === 'v') ride();
        else if (k === 'p') { ensure(); togglePanel(); }
        else if (k === 'escape' && P.ui.open) closePanel();
    });

    /* ============================ INICIALIZAÇÃO ============================ */
    function wire() {
        wrapAll(); merge(); registerStats();
        try { if (typeof updateUI === 'function') { /* mantém os chips em dia sem tocar no updateUI */ } } catch (e) { }
        setInterval(() => { try { if (gameOn() && ensure()) { applyCfg(); renderChips(); if (P.ui.open) renderPanel(false); } } catch (e) { } }, 500);
    }
    window.addEventListener('load', () => { wire(); setTimeout(() => { wrapAll(); registerStats(); }, 1500); });

    window.Pets = {
        PETS, MOUNTS, PET_IDS, MOUNT_IDS, MODES, RARN, RARC, cfg: { dropMul, DROP_CH, LUCK_CAP, LEG_HALF, COLLECT_R, SPD_CAP, RIDE_WALK_CAP, RIDE_RUN, FLAP, MAXLVL, MLVL },
        bonus, speedFactor, merge, tick, queue, mountOf, drawMounted, itemIcon, fill, onSync, onXP, useItem, equip: equipPet, unequip: unequipPet, setMode, rename, renameMount, mountSpd, mStage, mNeed, mLvl, mount, dismount, toggleMount, choose: chooseMount,
        open: openPanel, close: closePanel, petBase, petMount, petItem, mountItem, petDesc, phrase, phrases, tipDesc, applyCfg, STATS, grant, rollSource, rollCount: () => P.rolls | 0, onKill, postKill, dropTable, smallDragon, capItemChance,
        mountPet, dismountPet, togglePetMount, ride, petCan, petRide, riding, rideDrain, PET_MLVL, PM_MUL, mixInfo, xpShare, setMountPct, mountPct: () => (gameOn() && ensure() ? player.mountPct : 0), isMounted: () => P.mounted, flying, flyingOther, skyNet, topOf, runningOf: (u) => !!(P.others[u] && P.others[u].rn), isPetMounted: () => P.pm, state: () => ({ mounted: P.mounted, pm: P.pm, pet: player && player.pet, fol: P.fol.me && { x: P.fol.me.x, y: P.fol.me.y, view: P.fol.me.view, sleep: !!P.fol.me.sleep, mv: P.fol.me.mv }, tgt: !!P.tgt, others: P.others }),
        _P: P
    };
})();
