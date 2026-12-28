/* MiniScape 2D — ORAÇÕES: tabela única, usada pelo navegador (window.OracaoData) e pelo servidor (require).
   Cada oração é ligada pelo jogador, uma por vez, e gasta Fé por segundo. As de luta dormem fora da luta: não gastam e não valem.
   • Para mudar força, nível ou gasto, mexa em LIST. dr/moveSpd/cdr = atributos do stats.js; dmg = % de dano; dark = % a mais contra mortos-vivos e servos do Eclipse;
     heal/mana = % do máximo por segundo; save = milagre (com quanto de vida a pessoa fica); sun = clarão que queima em volta (x do dano-base, a cada SUN_S segundos).
   • Fé: máximo = 50 + 2 por nível de Oração. Volta rezando na igreja ou com um padre, e enterrando ossos.
   • Medidas em tools/sim_oracao.js. */
(function (root, factory) {
    const m = factory(); if (typeof module === 'object' && module.exports) module.exports = m; else root.OracaoData = m;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const LIST = [null,
        { id: 'luz', n: 'Luz do Caminho', lvl: 1, cost: 0.2, always: 1, col: '#ffe08a', st: { moveSpd: 5 }, fx: 'Ilumina a noite e as cavernas em volta de você e deixa o passo 5% mais rápido.', s: 'Luz e passo leve' },
        { id: 'pedra', n: 'Pele de Pedra', lvl: 10, cost: 0.6, col: '#c8c2b4', st: { dr: 12 }, fx: 'Você sofre 12% menos dano.', s: '12% menos dano sofrido' },
        { id: 'sopro', n: 'Sopro Sereno', lvl: 18, cost: 0.6, col: '#7fd0ff', st: { cdr: 8 }, mana: 1.2, fx: 'Recupera 1,2% da mana por segundo e recarrega as habilidades 8% mais rápido.', s: 'Mana e recarga' },
        { id: 'furia', n: 'Fúria Santa', lvl: 25, cost: 0.8, col: '#ff9a3a', dmg: 12, dark: 13, fx: 'Você causa 12% mais dano, e 25% contra mortos-vivos e servos do Eclipse.', s: '12% mais dano, 25% nos mortos' },
        { id: 'cura', n: 'Luz que Cura', lvl: 40, cost: 0.9, col: '#8ff0a0', heal: 1.25, fx: 'Recupera 1,25% da vida por segundo durante a luta.', s: 'Vida aos poucos' },
        { id: 'uniao', n: 'Canto de União', lvl: 50, cost: 1, col: '#e0a8ff', st: { dr: 6 }, dmg: 6, party: 1, fx: 'Você e quem é do seu grupo e está por perto causam 6% mais dano e sofrem 6% menos.', s: 'Fortalece o grupo todo' },
        { id: 'milagre', n: 'Milagre', lvl: 60, cost: 0.5, col: '#fff6d0', save: 0.3, fx: 'O golpe que ia te derrubar não derruba: você volta com 30% da vida. Gasta toda a Fé e só acontece de novo depois de 10 minutos.', s: 'Te salva de um golpe mortal' },
        { id: 'sol', n: 'Amanhecer de Solaris', lvl: 75, cost: 1.6, col: '#ffd24a', st: { dr: 10 }, dmg: 10, sun: 0.6, fx: 'Você causa 10% mais dano, sofre 10% menos, e a cada 5 segundos um clarão queima os inimigos em volta.', s: 'Dano, defesa e um clarão de sol' }
    ];
    const SUN_S = 5, SUN_R = 150, SUN_MAX = 5, ALLY_R = 340, WAKE_MS = 5000;   // WAKE_MS: a luta acaba depois deste tempo sem bater nem apanhar
    const SAVE_CD = 10 * 60000, SAVE_MIN = 40, SAVE_INV = 2;                    // milagre: recarga, Fé que precisa ter e segundos sem sofrer dano
    const FE_XP = 2;                                                            // XP base de Oração por ponto de Fé gasto lutando
    /* ossos: XP base ao enterrar (o dobro quando oferecidos na igreja), Fé que devolvem (all = enche toda) e quantos cabem numa oferta */
    const BONES = { 'Bones': { xp: 20, fe: 4, max: 2000 }, 'Dragon Bones': { xp: 500, fe: 0, all: 1, max: 100 } }, CHURCH = 2;
    const lv = (v) => Math.max(1, Math.min(99, Math.floor(Number(v)) || 1));
    const maxFe = (level) => 50 + 2 * lv(level);
    const byId = (id) => { for (let i = 1; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; };
    const has = (i, level) => !!LIST[i] && lv(level) >= LIST[i].lvl;
    /* mortos-vivos e servos do Eclipse: esqueletos e fantasmas, menos os espíritos da natureza e os de cristal, e mais os da lista */
    const DARK = new Set(['zombie', 'lich_boss', 'necromancer', 'cultista_eclipse', 'cultista_morto', 'vesperina', 'feiticeira_sanguinea', 'morcego_vampiro', 'sacerdote_serpente', 'rei_lich_vaelor', 'durmak', 'umbragor']);
    const PURE = new Set(['marsh_wisp', 'forest_wisp', 'fada_travessa', 'espirito_lago', 'elemental_gelo', 'guardiao_cristalino', 'cavaleiro_raio']);
    const isDark = (key, def) => DARK.has(key) || (!PURE.has(key) && !!def && (def.species === 'skeleton' || def.species === 'ghost'));
    /* estado salvo no personagem: player.fe = { v: Fé, on: número da oração ligada (0 = nenhuma), mi: quando o Milagre pode de novo, k: até que nível já foi avisado }.
       O servidor passa tudo por aqui: a Fé não passa do máximo do nível, oração sem nível não liga, e a recarga do Milagre não encurta. */
    function clean(fe, level, prev, now) {
        if (!fe || typeof fe !== 'object' || Array.isArray(fe)) return null; const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d), M = maxFe(level);
        const o = { v: Math.round(num(fe.v, 0, M, 0) * 10) / 10, on: Number.isInteger(fe.on) && has(fe.on, level) ? fe.on : 0, mi: Math.floor(num(fe.mi, 0, now + SAVE_CD, 0)), k: Math.floor(num(fe.k, 0, 99, 0)) };
        const p = prev && typeof prev === 'object' && typeof prev.mi === 'number' && isFinite(prev.mi) ? prev.mi : 0; if (p > now && p <= now + SAVE_CD && o.mi < p) o.mi = p; return o;
    }
    return { LIST, SUN_S, SUN_R, SUN_MAX, ALLY_R, WAKE_MS, SAVE_CD, SAVE_MIN, SAVE_INV, FE_XP, BONES, CHURCH, PRAY: 9, maxFe, byId, has, isDark, clean };
});
