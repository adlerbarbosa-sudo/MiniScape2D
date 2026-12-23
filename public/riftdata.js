/* MiniScape 2D — FENDA INSTÁVEL: dados e contas (cliente E servidor; nada aqui toca em DOM nem em estado do jogo).
   • LAYERS: as 10 camadas da Fenda, uma a cada 10 níveis; depois do 100 elas voltam embaralhadas.
   • BOSSES: os guardiões (10, 20, ... 200) com os golpes de cada um. Depois do 200 voltam sorteados, sempre mais fortes.
   • MUT: mutações que a Fenda põe nas criaturas do jogo.
   • mob(): vida e dano por nível da Fenda, tirados da tabela do próprio jogo (Balance.mobTable). Para deixar a Fenda mais fácil ou difícil, mexa em TIER / HAZ / OVER.
   • score/reward/startMax: pontuação, prêmio e de onde cada um pode começar (o servidor manda). */
(function (root, factory) {
    const m = factory(typeof module === 'object' && module.exports ? require('./balance.js') : root.Balance);
    if (typeof module === 'object' && module.exports) module.exports = m; else root.Rift = m;
})(typeof self !== 'undefined' ? self : this, function (Balance) {
    'use strict';
    const STEP = 10, MAX = 999, REWARD_FLOORS = 40;

    /* base = tons do chão (escuro -> claro), mat = textura, glow = cor da energia, tint = cor que mancha as criaturas, vd = cor do vazio em volta */
    const LAYERS = [
        { n: 'Campos Partidos', suf: 'da Fenda', mat: 'grass', base: ['#1c2a22', '#25382a', '#2f4631', '#3d5638'], glow: '#b07aff', tint: '#5a3a9a', vd: '#2a1650', props: ['stump', 'fence_h', 'haystack', 'gravestone'], flat: ['bones', 'mushrooms'],
            mobs: ['goblin_base', 'slime_base', 'rat_base', 'bat_base', 'snake_base', 'wolf_base', 'boar_base', 'spider_base', 'orc_base'] },
        { n: 'Bosque Retorcido', suf: 'do Avesso', mat: 'grass', base: ['#14231f', '#1b3029', '#244034', '#335442'], glow: '#5affb0', tint: '#1f7a5a', vd: '#0c3a34', props: ['stump', 'boulder', 'statue'], flat: ['mushrooms', 'bones'],
            mobs: ['dire_wolf', 'venom_spider', 'forest_wisp', 'gosma_musgo', 'fada_travessa', 'lobo_bosque', 'bode_montes', 'bandido_colinas', 'goblin_brute', 'boar_base'] },
        { n: 'Minas Caídas', suf: 'das Profundezas', mat: 'voro', base: ['#201c22', '#2c272e', '#39333b', '#4a434c'], glow: '#ff9a4a', tint: '#8a4a1a', vd: '#3a1c14', props: ['boulder', 'crates', 'barrel', 'cart'], flat: ['bones'],
            mobs: ['morcego_gruta', 'goblin_brute', 'skeleton_base', 'orc_alturas', 'golem_basalto', 'escorpiao_operario', 'anao_morto', 'aranha_tigre', 'ogro_colinas'] },
        { n: 'Pântano Afogado', suf: 'das Marés', mat: 'grass', base: ['#16201c', '#202c22', '#2d3a28', '#404c30'], glow: '#7affe0', tint: '#1a6a6a', vd: '#0c2f3c', props: ['stump', 'boulder', 'reeds'], flat: ['mushrooms', 'bones'],
            mobs: ['bog_slime', 'swamp_snake', 'drowned', 'marsh_wisp', 'gosma_mangue', 'cobra_dagua', 'mosquito_gigante', 'serpente_esmeralda', 'bruxo_mar', 'zombie'] },
        { n: 'Areias Sem Tempo', suf: 'Sem Tempo', mat: 'sand', base: ['#3a2c28', '#4c3a30', '#604a38', '#7a6044'], glow: '#ffd24a', tint: '#9a6a1a', vd: '#3c2410', props: ['cactus', 'pillar', 'boulder', 'sarcophagus'], flat: ['bones'],
            mobs: ['sand_skeleton', 'dune_snake', 'sand_wraith', 'escorpiao_rubro', 'bandido_deserto', 'lagarto_pedra', 'hiena', 'golem_rubro', 'escorpiao_gigante', 'mumia_jade'] },
        { n: 'Gelo Estilhaçado', suf: 'do Frio', mat: 'ice', base: ['#24344e', '#304666', '#42607f', '#6288a4'], glow: '#8ae6ff', tint: '#3a6ac0', vd: '#0e2a58', props: ['crystal', 'boulder', 'pillar'], flat: ['bones'],
            mobs: ['ice_bat', 'frost_wolf', 'frost_ghost', 'gosma_gelada', 'yeti', 'elemental_gelo', 'gigante_gelo_menor', 'harpia_gelida', 'golem_cristal', 'espirito_lago'] },
        { n: 'Cripta Invertida', suf: 'do Além', mat: 'tile', base: ['#1d2026', '#282c34', '#353a44', '#474d58'], glow: '#9affc0', tint: '#3a7a6a', vd: '#10302c', props: ['gravestone', 'sarcophagus', 'pillar', 'statue'], flat: ['bones'],
            mobs: ['skeleton_knight', 'crypt_knight', 'grave_ghost', 'zombie', 'necromancer', 'skeleton_base', 'arvore_sombria', 'gargula', 'corvo_carniceiro', 'darkmage_base'] },
        { n: 'Fornalha Aberta', suf: 'em Brasa', mat: 'voro', hot: 1, base: ['#1c1416', '#2a1c1c', '#3a2622', '#50332a'], glow: '#ff6a2a', tint: '#b02a10', vd: '#4a1208', props: ['boulder', 'pillar'], flat: ['lava', 'bones'],
            mobs: ['ash_bat', 'ember_skeleton', 'salamandra_brasa', 'fire_whelp', 'golem_basalto', 'automato_bronze', 'forjador_espectral', 'dark_knight', 'goblin_brute'] },
        { n: 'Corte Carmesim', suf: 'de Sangue', mat: 'tile', base: ['#24141c', '#331b26', '#452432', '#5c3242'], glow: '#ff4a6a', tint: '#a01030', vd: '#40081c', props: ['statue', 'pillar', 'sarcophagus'], flat: ['bones'],
            mobs: ['morcego_vampiro', 'servo_carmesim', 'feiticeira_sanguinea', 'cavaleiro_carmesim', 'lobisomem', 'gargula', 'dark_knight', 'necromancer', 'aranha_nevoa'] },
        { n: 'Coração da Fenda', suf: 'do Vazio', mat: 'voro', hot: 1, base: ['#120c1e', '#1b122c', '#271a3e', '#382656'], glow: '#d86aff', tint: '#6a1ac0', vd: '#3c0c5c', props: ['pillar', 'statue'], flat: ['bones'],
            mobs: ['goblin_base', 'orc_base', 'skeleton_base', 'spider_base', 'ghost_base', 'wolf_base', 'guardiao_cristalino', 'serpe_ancestral', 'dark_knight', 'slime_base'] }
    ];
    /* k = criatura do jogo que a Fenda copiou, z = tamanho, p = golpes (fendas.js), add = o que ela chama */
    const BOSSES = [
        { k: 'goblin_chief', n: 'Grakk, o Rasgado', z: 1.35, p: ['slam', 'summon', 'line'], add: 'goblin_base' },
        { k: 'rainha_esporos', n: 'Tecelã do Avesso', z: 1.9, p: ['fan', 'pool', 'rain'], add: 'venom_spider' },
        { k: 'arcane_golem', n: 'Coração de Pedra', z: 1.25, p: ['rain', 'slam', 'ring'], add: 'golem_basalto' },
        { k: 'ixara', n: 'Mãe das Marés Mortas', z: 1.2, p: ['pool', 'fan', 'seek'], add: 'swamp_snake' },
        { k: 'mummy_king', n: 'Faraó Sem Tempo', z: 1.35, p: ['cross', 'summon', 'ring'], add: 'sand_skeleton' },
        { k: 'frost_giant', n: 'Hrimgar Partido', z: 1.15, p: ['ring', 'rain', 'slam'], add: 'ice_bat' },
        { k: 'rainha_banshee', n: 'Isolde, a Última a Chorar', z: 1.7, p: ['seek', 'summon', 'cross'], add: 'skeleton_base' },
        { k: 'zahrak', n: 'Ferrão da Fornalha', z: 1.3, p: ['pool', 'fan', 'slam', 'rain'], add: 'ash_bat' },
        { k: 'vesperina', n: 'Vesperina, Eco de Sangue', z: 1.4, p: ['blink', 'seek', 'cross'], add: 'morcego_vampiro', leech: 1 },
        { k: 'black_dragon', n: 'Kharzul, Devorador de Mundos', z: 1.0, p: ['fan', 'ring', 'rain', 'seek', 'summon'], add: 'goblin_base' },
        { k: 'warlord', n: 'Morthak Sem Exército', z: 1.35, p: ['line', 'summon', 'slam', 'cross'], add: 'dark_knight' },
        { k: 'lich_boss', n: 'Ossian, o Nunca Enterrado', z: 1.4, p: ['blink', 'seek', 'rain', 'summon'], add: 'skeleton_base' },
        { k: 'capitao_sal_negro', n: 'Capitão do Mar Sem Fundo', z: 1.4, p: ['fan', 'pool', 'summon'], add: 'drowned' },
        { k: 'lava_golem', n: 'Brasa Primordial', z: 1.3, p: ['line', 'pool', 'ring'], add: 'escorpiao_rubro' },
        { k: 'halvora', n: 'Halvora do Último Inverno', z: 1.2, p: ['ring', 'seek', 'rain'], add: 'elemental_gelo' },
        { k: 'durmak', n: 'Durmak, Rei do Nada', z: 1.35, p: ['slam', 'cross', 'summon', 'rain'], add: 'anao_morto' },
        { k: 'forgotten_king', n: 'Aldric Esquecido Duas Vezes', z: 1.35, p: ['cross', 'seek', 'summon', 'ring'], add: 'crypt_knight' },
        { k: 'drake', n: 'Sombra de Asas Rasgadas', z: 1.15, p: ['fan', 'line', 'pool', 'ring'], add: 'whelp_base' },
        { k: 'troll_elder', n: 'O Troll Que Engoliu a Ponte', z: 1.3, p: ['slam', 'rain', 'line', 'ring'], add: 'troll_base' },
        { k: 'dragon_boss', n: 'Primeira Chama, Última Noite', z: 1.1, p: ['fan', 'pool', 'ring', 'seek', 'rain'], add: 'fire_whelp' }
    ];
    /* nomes que servem para qualquer criatura (sem masculino/feminino) */
    const MUT = {
        veloz: { n: 'Veloz', hp: 0.8, dmg: 0.9, spd: 1.45, z: 0.92, d: 'corre muito mais' },
        colosso: { n: 'Colossal', hp: 1.6, dmg: 1.3, spd: 0.75, z: 1.4, d: 'maior e mais resistente' },
        instavel: { n: 'Instável', hp: 0.9, dmg: 1, spd: 1.1, z: 1, d: 'explode ao cair' },
        voraz: { n: 'Voraz', hp: 1, dmg: 1.1, spd: 1.1, z: 1.08, d: 'cura-se a cada golpe' },
        espectral: { n: 'Espectral', hp: 0.85, dmg: 1, spd: 0.95, z: 1, d: 'atravessa o espaço até você' },
        replicante: { n: 'Replicante', hp: 0.9, dmg: 0.9, spd: 1, z: 1.05, d: 'divide-se em duas ao cair' }
    };

    const hash = (n) => { n = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d); n ^= n >>> 15; n = Math.imul(n, 0x85ebca6b); return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };
    const isBoss = (f) => f % STEP === 0;
    const layerIdx = (f) => { const i = Math.floor((Math.max(1, f) - 1) / STEP); return i < LAYERS.length ? i : Math.floor(hash(i * 7 + 3) * LAYERS.length); };
    const layer = (f) => LAYERS[layerIdx(f)];
    const bossIdx = (f) => { const i = Math.floor(f / STEP) - 1; return i < BOSSES.length ? i : Math.floor(hash(i * 13 + 5) * BOSSES.length); };
    const boss = (f) => BOSSES[bossIdx(f)];

    /* golpes de um jogador típico do nível para matar / golpes sofridos para cair (a tabela do mundo usa 7/15 no comum e 30/7 no chefe: lá se luta
       com um por vez e comendo; aqui vêm em bando e sem parar, por isso cada um bate menos) */
    const TIER = { fraco: { hits: 4, ttd: 62 }, comum: { hits: 6, ttd: 50 }, elite: { hits: 12, ttd: 34 }, chefe: { hits: 44, ttd: 40 } };
    const OVER = { hp: 0.05, dmg: 0.035 };   // por nível acima do 99, composto: a Fenda não tem fim, quem tem é o jogador
    const over = (f) => Math.max(0, f - Balance.MAX_LEVEL);
    function mob(f, tier, mod) {
        const T = TIER[tier] || TIER.comum, lv = Math.max(1, Math.min(Balance.MAX_LEVEL, f)), s = Balance.mobTable(lv, 'common'), x = over(f), m = mod || {};
        const hp = Math.max(8, Math.round(s.playerAvg * T.hits * Math.pow(1 + OVER.hp, x) * (m.hp || 1))), a = s.avg * s.ttd / T.ttd * Math.pow(1 + OVER.dmg, x) * (m.dmg || 1) / 1.2;
        const dmin = Math.max(1, Math.floor(a * 0.9)); return { level: f, hp, dmin, dmax: Math.max(dmin + 1, Math.ceil(a * 1.5)), hit: Math.max(1, Math.round(a)) };
    }
    const HAZ = 1;   // multiplicador geral dos golpes no chão
    // dano bruto de um golpe no chão que tira `frac` da vida de um jogador típico do nível (a defesa de quem leva entra depois)
    function hazard(f, frac, mod) {
        const lv = Math.max(1, Math.min(Balance.MAX_LEVEL, f)), red = Balance.dmgReduction(Balance.typDefR(lv), f);
        return Balance.maxHpForLevel(lv) * frac * HAZ / (1 - red) * Math.pow(1 + OVER.dmg, over(f)) * ((mod && mod.dmg) || 1);
    }
    const count = (f, more) => isBoss(f) ? 0 : Math.round(Math.min(7, 4 + Math.floor((f % STEP) / 3) + (f > 50 ? 1 : 0)) * (more || 1));

    /* ---------- progresso, pontuação e prêmio ---------- */
    // de onde dá para começar: 1, 11, 21... até a camada mais funda já aberta, ou (veterano na primeira visita) 60% do nível de combate
    const startMax = (deep, combat) => Math.min(MAX - 8, Math.floor(Math.max(deep || 0, Math.floor((combat || 1) * 0.6)) / STEP) * STEP + 1);
    const guardians = (from, fc) => fc < 1 ? 0 : Math.floor((from + fc - 1) / STEP) - Math.floor((from - 1) / STEP);
    const score = (from, fc) => { if (fc < 1) return 0; const top = from + fc - 1; return top * 100 + Math.floor(top / STEP) * 150; };
    function reward(from, fc, rw) {
        let c = 0, s = 0; for (let i = 0; i < Math.min(fc, REWARD_FLOORS); i++) { const f = from + i, k = Math.min(100, f); c += 60 + 10 * k; s += 1 + k * 0.005 + (isBoss(f) ? 4 : 0); }
        return { coins: Math.round(c * (rw || 1)), shards: fc < 1 ? 0 : Math.max(1, Math.round(s * (rw || 1))) };
    }
    /* ---------- desenho do andar (só a planta: quais células de 40 px são chão) ----------
       ilhas = pedaços soltos ligados por pontes; espiral, anel e zigue = caminhos; cacos = planície esburacada; arena = guardião */
    const G = 40, COLS = 30, ROWS = 22, KINDS = ['ilhas', 'espiral', 'anel', 'zigue', 'cacos'];
    function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function plan(f, seed) {
        const R = rng(seed), M = new Uint8Array(COLS * ROWS), LK = new Uint8Array(COLS * ROWS), P = [], cl = (v, a, b) => Math.max(a, Math.min(b, v));
        const set = (x, y, v, l) => { if (x < 2 || y < 2 || x >= COLS - 2 || y >= ROWS - 2) return; const i = y * COLS + x; if (l && !M[i]) LK[i] = 1; M[i] = v; };
        const disc = (cx, cy, rx, ry, v) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (Math.pow((x + 0.5 - cx) / rx, 2) + Math.pow((y + 0.5 - cy) / ry, 2) <= 1) set(x, y, v); };
        const isle = (cx, cy, r) => { cx = cl(cx, 2 + r, COLS - 2 - r); cy = cl(cy, 2 + r * 0.85, ROWS - 2 - r * 0.85); P.push([cx, cy, r]); disc(cx, cy, r, r * 0.85, 1); if (r > 2.6) disc(cx + (R() - 0.5) * r, cy + (R() - 0.5) * r, r * 0.8, r * 0.7, 1); };
        const link = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2), bend = (R() - 0.5) * 2.4; for (let i = 0; i <= n; i++) { const k = i / n, s = Math.sin(k * Math.PI) * bend, x = Math.floor(a[0] + (b[0] - a[0]) * k + s * (Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) ? 1 : 0)), y = Math.floor(a[1] + (b[1] - a[1]) * k + s * (Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) ? 0 : 1)); set(x, y, 1, 1); set(x + 1, y, 1, 1); set(x, y + 1, 1, 1); set(x + 1, y + 1, 1, 1); } };
        const bossF = isBoss(f), kind = bossF ? 'arena' : KINDS[Math.floor(hash(f * 31 + (seed & 1023)) * KINDS.length)], cx = COLS / 2, cy = ROWS / 2;
        if (kind === 'arena') { disc(cx, cy, 11.5, 8.2, 1); for (let i = 0; i < 7; i++) { const a = R() * 6.283; disc(cx + Math.cos(a) * 10.5, cy + Math.sin(a) * 7.6, 1.5 + R(), 1.2 + R() * 0.8, i % 2); } P.push([cx, cy + 6, 3], [cx, cy - 3, 3]); disc(cx, cy + 6, 2.6, 2.2, 1); }
        else if (kind === 'espiral') { const d = R() < 0.5 ? 1 : -1, a0 = R() * 6.283; for (let i = 0; i < 7; i++) { const a = a0 + d * i * 1.02, r = 1 - i / 7.6; isle(cx + Math.cos(a) * 11 * r, cy + Math.sin(a) * 7.6 * r, i === 6 ? 3 : 2.3 + R() * 0.8); if (i) link(P[i - 1], P[i]); } }
        else if (kind === 'anel') { const a0 = R() * 6.283; for (let i = 0; i < 7; i++) { const a = a0 + i * 6.283 / 7; isle(cx + Math.cos(a) * 10.4, cy + Math.sin(a) * 7, 2.3 + R() * 0.9); if (i) link(P[i - 1], P[i]); } link(P[6], P[0]); P.push([cx, cy, 2.4]); disc(cx, cy, 2.4, 2.1, 1); link(P[2 + Math.floor(R() * 3)], P[7]); }
        else if (kind === 'zigue') { for (let i = 0; i < 6; i++) { isle(4.5 + i * 4.2, i % 2 ? 5 + R() * 2 : 16 - R() * 2, 2.5 + R() * 0.9); if (i) link(P[i - 1], P[i]); } }
        else if (kind === 'cacos') { disc(cx, cy, 12, 8.4, 1); P.push([5.5, cy, 2.5], [24.5, cy, 2.5], [cx, 5, 2.5], [cx, 17, 2.5], [cx, cy, 3]); for (let i = 0; i < 11; i++) disc(4 + R() * 22, 4 + R() * 14, 1.2 + R() * 1.5, 1 + R() * 1.1, 0); P.forEach((p) => disc(p[0], p[1], p[2], p[2] * 0.85, 1)); [0, 1, 2, 3].forEach((i) => link(P[i], P[4])); }
        else { const pts = [[6, 6], [15, 5], [24, 6], [6, 16], [15, 16.5], [24, 16], [15, 11]]; const out = Math.floor(R() * 6); pts.forEach((q, i) => { if (i !== out) isle(q[0] + (R() - 0.5) * 3, q[1] + (R() - 0.5) * 2, 2.5 + R() * 1.1); }); for (let i = 1; i < P.length; i++) { let b = 0, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(P[i][0] - P[j][0], (P[i][1] - P[j][1]) * 1.2); if (d < bd) { bd = d; b = j; } } link(P[b], P[i]); } link(P[P.length - 1], P[Math.floor(R() * (P.length - 1))]); }
        // começo e fim: as duas ilhas mais afastadas pelo caminho a pé
        const cellOf = (p) => Math.floor(p[1]) * COLS + Math.floor(p[0]), walk = (s) => { const D = new Int16Array(COLS * ROWS).fill(-1), q = [s]; D[s] = 0; for (let h = 0; h < q.length; h++) { const i = q[h]; for (const d of [1, -1, COLS, -COLS]) if (M[i + d] && D[i + d] < 0) { D[i + d] = D[i] + 1; q.push(i + d); } } return D; };
        let a = 0, b = 1; if (bossF) { a = 0; b = 1; } else { const far = (s) => { const D = walk(cellOf(P[s])); let k = s; P.forEach((p, i) => { if (D[cellOf(p)] > D[cellOf(P[k])]) k = i; }); return k; }; a = far(Math.floor(R() * P.length)); b = far(a); }
        const D = walk(cellOf(P[a])); for (let i = 0; i < M.length; i++) if (M[i] && D[i] < 0) M[i] = 0;   // pedaço sem ligação vira vazio
        const spots = [], open = []; for (let y = 2; y < ROWS - 2; y++) for (let x = 2; x < COLS - 2; x++) { const i = y * COLS + x; if (!M[i]) continue; let n = 0, l = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { n += M[i + u + v * COLS]; l += LK[i + u + v * COLS]; } if (n === 9) { spots.push([x, y, D[i]]); if (!l) open.push([x, y, D[i]]); } }
        // vazio em retângulos grandes (colisão): poucas peças para o jogo conferir
        const used = new Uint8Array(COLS * ROWS), rects = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { if (M[y * COLS + x] || used[y * COLS + x]) continue; let w = 1, h = 1; while (x + w < COLS && !M[y * COLS + x + w] && !used[y * COLS + x + w]) w++; grow: for (; y + h < ROWS; h++) for (let k = 0; k < w; k++) if (M[(y + h) * COLS + x + k] || used[(y + h) * COLS + x + k]) break grow; for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) used[(y + v) * COLS + x + u] = 1; rects.push([x * G, y * G, w * G, h * G]); }
        const px = (p) => ({ x: Math.round(p[0] * G), y: Math.round(p[1] * G) });
        return { kind, G, cols: COLS, rows: ROWS, W: COLS * G, H: ROWS * G, mask: M, dist: D, spots, open, rects, spawn: px(P[a]), exit: px(P[b]) };
    }
    return { STEP, MAX, LAYERS, BOSSES, MUT, TIER, OVER, HAZ, isBoss, layer, layerIdx, boss, bossIdx, mob, hazard, count, startMax, guardians, score, reward, hash, rng, plan };
});
