/* MiniScape 2D — números dos pets e das montarias, num lugar só para o navegador (pets.js, petsadmin.js) e para o servidor (extras.js, security.js, server.js).
   PETS: nível 1..30, evolui no 10, no 20 e no 30 (forma final). O bônus de cada pet está escrito no valor do NÍVEL 30; no nível 1 ele dá 26% disso.
   MONTARIAS: nível 1..100, evolui no 15, no 40 e no 100.
   O admin troca os bônus na aba Dev > Pets: fica em db.toggles.pets = { id: { atributo: valor no nível 30 } } e chega a todos pelo /sync.
   Contas de antes (pet até 10, montaria até 30) passam uma vez por migrate(): a mesma fase, a mesma força ou um pouco mais, nunca menos. */
(function (root, make) { const M = make(); if (typeof module === 'object' && module.exports) module.exports = M; else root.PetData = M; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const VERSION = 2, r1 = (v) => Math.round(v * 10) / 10, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    /* atributo: [frase da descrição, nome no Dev, maior valor aceito no Dev, nome curto da coleção] */
    const STATS = {
        xp: ['+{v}% de XP em tudo', 'XP', 50, 'XP'], coins: ['+{v}% de moedas dos monstros', 'Moedas dos monstros', 100, 'Moedas'], luck: ['+{v}% de sorte nos itens que caem', 'Sorte nos itens', 50, 'Sorte'], dmg: ['+{v}% de dano', 'Dano', 50, 'Dano'],
        crit: ['+{v}% de chance de crítico', 'Chance de crítico', 30, 'Crítico'], spd: ['+{v}% de velocidade', 'Velocidade', 40, 'Veloc.'], regen: ['cura {v}% da vida por segundo', 'Cura por segundo', 10, 'Cura/s'], mregen: ['recupera {v}% da mana por segundo', 'Mana por segundo', 10, 'Mana/s']
    };
    const STAT_IDS = Object.keys(STATS);
    // id: [raridade 0..4, bônus no nível 30]
    const PETS = {
        gato: [0, { coins: 6.2, spd: 3.1 }], cachorro: [0, { xp: 3.1, dmg: 9.4 }], coelho: [0, { spd: 6.2, luck: 3.1 }],
        raposa: [1, { luck: 6.2, crit: 3.1 }], coruja: [1, { xp: 6.2, mregen: 1.7 }], slime: [1, { regen: 4, coins: 4.6 }],
        lobinho: [2, { dmg: 16, crit: 4.6 }], fada: [2, { luck: 7.7, mregen: 2.1, regen: 2 }], golem: [2, { dmg: 12.8, regen: 4 }],
        dragao_gelo: [3, { xp: 9.2, regen: 5, crit: 3.1 }], dragao_fogo: [3, { dmg: 22.8, crit: 6.2, xp: 4.6 }],
        fenix: [4, { xp: 12.3, luck: 9.2, coins: 12.3, regen: 5 }]
    };
    const MOUNT_IDS = ['cav_marrom', 'cav_branco', 'cav_guerra', 'lobo_gigante', 'pantera', 'cav_esqueleto', 'cav_fogo', 'unicornio', 'dragao', 'serpe', 'celestial', 'espectral'];
    const PET_MAX = 30, PET_EVO = [10, 20, 30], PET_RIDE_RAR = 2, MOUNT_MAX = 100, MOUNT_EVO = [15, 40, 100];

    /* ---- XP para passar do nível l ao seguinte ---- */
    const petNeed = (l) => Math.round(360 * Math.pow(l, 1.7));
    const mountNeed = (l) => 480 * l;
    const cum = (need, max) => (v) => { let t = (v && v.xp) || 0; for (let l = 1; l < Math.min(max, (v && v.lvl) || 1); l++) t += need(l); return t; };
    const petCum = cum(petNeed, PET_MAX), mountCum = cum(mountNeed, MOUNT_MAX);

    /* ---- escala antiga <-> nova: retas entre as evoluções. Força, velocidade e desenho usam a posição na escala antiga, então ninguém muda de força na troca ---- */
    const line = (xs, ys) => (x) => { let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; return ys[i] + (x - xs[i]) * (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]); };
    const P_OLD = [1, 10], P_NEW = [1, PET_MAX], M_OLD = [1, 10, 20, 30], M_NEW = [1].concat(MOUNT_EVO);
    const petEq = (l) => line(P_NEW, P_OLD)(clamp(l | 0, 1, PET_MAX)), mountEq = (l) => line(M_NEW, M_OLD)(clamp(l | 0, 1, MOUNT_MAX));   // 1..10 e 1..30
    const petStage = (l) => PET_EVO.filter((n) => l >= n).length, mountStage = (l) => MOUNT_EVO.filter((n) => l >= n).length;   // 0..3
    const petArt = (l) => { l = clamp(l | 0, 1, PET_MAX); return l >= PET_MAX ? 10 : 1 + 3 * Math.floor(l / 10) + Math.floor((l % 10) * 0.3); };   // desenho (pixelpet.js): 1..10, forma nova no 4, no 7 e no 10

    /* ---- bônus do pet no nível: 26% no 1, 100% no 30 ---- */
    const petPart = (l) => { const e = petEq(l) - 1; return (1 + e * 0.06) * (0.4 + e / 15) / 1.54; };
    const statsAt = (st, l) => { const o = {}, k = petPart(l); for (const s of Object.keys(st)) o[s] = r1(st[s] * k); return o; };

    /* ---- bônus trocados pelo admin ---- */
    function cleanStats(st) {
        if (!isObj(st)) return null; const o = {};
        for (const s of STAT_IDS) { const v = r1(Number(st[s])); if (Number.isFinite(v) && v > 0) o[s] = Math.min(STATS[s][2], v); } return o;
    }
    const same = (a, b) => STAT_IDS.every((s) => (a[s] || 0) === (b[s] || 0));
    function cleanCfg(c) {   // só pets conhecidos e só o que difere do original
        const o = {}; if (isObj(c)) for (const id of Object.keys(PETS)) if (Object.prototype.hasOwnProperty.call(c, id)) { const st = cleanStats(c[id]); if (st && !same(st, PETS[id][1])) o[id] = st; } return o;
    }

    /* ---- contas antigas (playerData sem petV): pet 1..10 -> 1..30, montaria 1..30 -> 1..100, uma vez só ---- */
    const up = (v, oldMax, oldNeed, map, max, need) => {
        const l = clamp(Math.floor(Number(v.lvl)) || 1, 1, oldMax), f = l >= oldMax ? 0 : clamp((Number(v.xp) || 0) / oldNeed(l), 0, 0.999), at = map(l), x = map(Math.min(oldMax, l + f));
        v.lvl = Math.min(max, Math.max(Math.ceil(at - 1e-9), Math.floor(x + 1e-9))); v.xp = v.lvl >= max || x <= v.lvl ? 0 : Math.floor((x - v.lvl) * need(v.lvl));
    };
    const upPet = (v) => up(v, 10, (l) => Math.round(70 * Math.pow(1.45, l - 1)), line(P_OLD, P_NEW), PET_MAX, petNeed);
    const upMount = (v) => up(v, 30, (l) => Math.round(250 * Math.pow(1.2, l - 1)), line(M_OLD, M_NEW), MOUNT_MAX, mountNeed);
    function migrate(pd) {   // devolve true se mexeu
        if (!isObj(pd) || pd.petV >= VERSION) return false;
        if (isObj(pd.pets)) for (const k of Object.keys(pd.pets)) if (isObj(pd.pets[k])) upPet(pd.pets[k]);
        if (isObj(pd.pet)) upPet(pd.pet);
        if (isObj(pd.mounts)) for (const k of Object.keys(pd.mounts)) if (isObj(pd.mounts[k])) upMount(pd.mounts[k]);
        pd.petV = VERSION; return true;
    }
    /* nível de pet e de montaria nunca desce: uma aba com o jogo antigo cortaria o pet no 10 e a montaria no 30 */
    function keepBest(pd, prev) {
        if (!isObj(pd) || !isObj(prev)) return;
        for (const [k, c] of [['pets', petCum], ['mounts', mountCum]]) if (isObj(pd[k]) && isObj(prev[k])) for (const id of Object.keys(pd[k])) { const a = pd[k][id], b = prev[k][id]; if (isObj(a) && isObj(b) && c(b) > c(a)) { a.lvl = b.lvl; a.xp = b.xp; } }
        if (isObj(pd.pet) && isObj(pd.pets) && pd.pets[pd.pet.id]) { pd.pet.lvl = pd.pets[pd.pet.id].lvl; pd.pet.xp = pd.pets[pd.pet.id].xp; }
    }
    return { VERSION, STATS, STAT_IDS, PETS, PET_IDS: Object.keys(PETS), MOUNT_IDS, PET_MAX, PET_EVO, PET_RIDE_RAR, MOUNT_MAX, MOUNT_EVO, petNeed, mountNeed, petCum, mountCum, petEq, mountEq, petStage, mountStage, petArt, petPart, statsAt, cleanStats, cleanCfg, migrate, keepBest, r1 };
});
