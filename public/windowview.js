/* ============================================================
   MiniScape 2D - VISTA DAS JANELAS
   Quem está dentro de uma casa ou do castelo vê pelas janelas uma cena animada do lugar onde a construção fica:
   o terreno e o clima da região, a hora do dia, as casas e árvores que existem perto da porta e gente passando.
   Não é uma câmera do mapa: é uma cena própria, pequena, para não pesar.

   Desempenho: UMA cena de 120x36 pixels serve todas as janelas do cômodo (cada janela mostra um pedaço). Ela é
   redesenhada 10 vezes por segundo (4 no gráfico Baixo), e só quando uma janela aparece na tela; nos outros quadros
   cada janela custa um ou dois drawImage. Céu e terreno ficam prontos em telas à parte; as casas entram uma por quadro.

   O lugar vem da porta de saída do interior (portal que leva a um mapa aberto). Nada é salvo nem enviado ao servidor.
   API: pane(ctx, x, y, w, h, corte) · over(ctx, janelaReal) · place() · light()
   ============================================================ */
(function (root) {
    'use strict';
    const W = 120, H = 36, U = 2, HZ = 21, TAU = Math.PI * 2, NEAR = 1000;   // HZ = linha do horizonte
    const fl = Math.floor, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n;
    const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - fl(s); };
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const lowQ = () => !!(root.Quality && root.Quality.level === 0);

    /* ---------- como é cada região ----------
       sky = [alto, baixo] de dia · far/mid/near = cores do terreno · form = relevo ao fundo · tree = árvore · who = quem passa */
    const T = {
        temperado: { sky: ['#6fb8ee', '#d3eefa'], far: '#8fbf9a', mid: '#6fae58', near: '#5a9a48', form: 'hills', tree: 'oak', n: 5, who: ['bird', 'fly'] },
        floresta: { sky: ['#7cc0d8', '#d6f0dc'], far: '#5f9a78', mid: '#3f7f4a', near: '#4a8a42', form: 'hills', tree: 'pine', n: 11, who: ['bird', 'deer'] },
        rio: { sky: ['#6fb8ee', '#d3eefa'], far: '#8fbf9a', mid: '#6fae58', near: '#5a9a48', form: 'hills', tree: 'oak', n: 5, water: '#4a9ad0', who: ['bird', 'fly'] },
        litoral: { sky: ['#5fb4f0', '#d8f2fc'], far: '#3f8fc4', mid: '#3f8fc4', near: '#e4cf96', form: 'sea', tree: 'palm', n: 2, water: '#2f86c0', who: ['gull', 'boat'] },
        serra: { sky: ['#78b4e4', '#e0eef6'], far: '#8a96a8', mid: '#6f8f5e', near: '#64864e', form: 'peaks', tree: 'pine', n: 6, who: ['eagle', 'goat'] },
        gelo: { sky: ['#94bee0', '#ecf5fb'], far: '#b4c8dc', mid: '#dfeaf4', near: '#f2f7fb', form: 'peaks', tree: 'snowpine', n: 6, who: ['bird'] },
        pantano: { sky: ['#8aa89a', '#cfd8b4'], far: '#6a8468', mid: '#55704a', near: '#4a6340', form: 'hills', tree: 'dead', n: 5, water: '#4f6f5a', who: ['glow'] },
        deserto: { sky: ['#6cb2e6', '#fbe6b8'], far: '#e6bf7c', mid: '#dcae64', near: '#e8c078', form: 'dunes', tree: 'cactus', n: 4, who: ['camel', 'weed'] },
        oasis: { sky: ['#6cb2e6', '#fbe6b8'], far: '#e6bf7c', mid: '#8fae58', near: '#d8b56c', form: 'dunes', tree: 'palm', n: 5, water: '#3fa8c8', who: ['camel', 'bird'] },
        sombria: { sky: ['#6a7488', '#b4b2b0'], far: '#59606c', mid: '#4c5a4a', near: '#465243', form: 'hills', tree: 'dead', n: 6, who: ['crow'] },
        cemiterio: { sky: ['#5c6278', '#a4a2ac'], far: '#4c5260', mid: '#434f46', near: '#3e4a40', form: 'hills', tree: 'dead', n: 4, graves: 7, who: ['crow', 'ghost'] },
        fortaleza: { sky: ['#5a5468', '#b08a7a'], far: '#443e4e', mid: '#4a4446', near: '#544c4a', form: 'peaks', tree: 'dead', n: 3, who: ['crow'] },
        vulcao: { sky: ['#4a3038', '#d0683a'], far: '#3a2830', mid: '#46323a', near: '#54403e', form: 'volcano', tree: 'dead', n: 2, water: '#ff7a28', who: ['ember'] },
        encosta: { sky: ['#8a90a8', '#f0c8a0'], far: '#6a5a60', mid: '#5f7a4a', near: '#6a7f4c', form: 'volcano', tree: 'oak', n: 4, who: ['ember', 'bird'] },
        selva: { sky: ['#68b8c8', '#dcf4cc'], far: '#4f9a68', mid: '#2f7f42', near: '#3f8a3c', form: 'hills', tree: 'palm', n: 10, who: ['parrot', 'fly'] },
        canion: { sky: ['#74b0dc', '#fbdcb0'], far: '#c47048', mid: '#c87a4c', near: '#d89460', form: 'mesa', tree: 'cactus', n: 4, who: ['eagle', 'weed'] },
        savana: { sky: ['#74b4e4', '#fce8b4'], far: '#c8b070', mid: '#d0b058', near: '#c8a24c', form: 'hills', tree: 'acacia', n: 4, who: ['bird', 'deer'] },
        estepe: { sky: ['#84b4dc', '#e8ecdc'], far: '#a8b084', mid: '#a4a860', near: '#989c54', form: 'hills', tree: 'oak', n: 2, who: ['eagle', 'horse'] },
        caverna: { sky: ['#17141f', '#2a2434'], far: '#2c2638', mid: '#383044', near: '#443a50', form: 'peaks', tree: 'crystal', n: 7, cave: 1, who: ['glow'] }
    };
    T.jardim = Object.assign({}, T.temperado, { tree: 'oak', n: 6, near: '#5fa84a', garden: 1, who: ['bird', 'fly', 'swan'] });   // área do castelo: muro, lagos, chafarizes, canteiros
    T.estrada_areias = Object.assign({}, T.deserto, { n: 3 }); T.interior = T.temperado;

    /* ---------- de onde é a vista ---------- */
    const kindOf = (m) => (root.Env && Env.mapKind ? Env.mapKind(m) : 'open');
    let door = null;   // { E, p, id }: a procura só se repete quando a lista de peças do mapa muda
    function place() {
        if (typeof gameMaps === 'undefined' || typeof currentMap === 'undefined') return null;
        const m = gameMaps[currentMap]; if (!m || !m.entities) return null; const home = currentMap === 'casa'; if (!home && !m.indoor) return null;
        if (!door || door.E !== m.entities || door.n !== m.entities.length) {
            const P = m.entities.filter((o) => o && o.type === 'portal' && gameMaps[o.destMap]);
            door = { E: m.entities, n: m.entities.length, p: home ? P[0] : P.find((o) => kindOf(gameMaps[o.destMap]) === 'open') };
        }
        const p = door.p, out = p && gameMaps[p.destMap]; if (out) return { id: p.destMap, map: out, x: +p.destX || 0, y: +p.destY || 0 };
        return home ? { id: '', map: null, x: 0, y: 0 } : null;   // casa sem porta conhecida: campo comum
    }

    /* ---------- terreno e vegetação (pintados uma vez por lugar) ---------- */
    const px = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const mix = (a, b, k) => { const n = (s) => parseInt(s.slice(1), 16), A = n(a), B = n(b), f = (i) => Math.round(((A >> i) & 255) + (((B >> i) & 255) - ((A >> i) & 255)) * k); return '#' + ((1 << 24) + (f(16) << 16) + (f(8) << 8) + f(0)).toString(16).slice(1); };
    const relief = {
        hills: (x, s) => 5 + Math.sin(x * 0.07 + s) * 3 + Math.sin(x * 0.16 + s * 2) * 1.4,
        dunes: (x, s) => 4 + Math.abs(Math.sin(x * 0.045 + s)) * 6,
        peaks: (x, s) => { const a = mod(x + s * 17, 34) - 17, b = mod(x * 1.2 + s * 9, 23) - 11; return Math.max(14 - Math.abs(a) * 0.85, 9 - Math.abs(b) * 0.9, 2); },
        mesa: (x, s) => { const k = rnd(fl((x + s * 7) / 15) + 3); return k < 0.4 ? 2 : 5 + fl(k * 8); },
        volcano: (x) => { const d = Math.abs(x - 62); return Math.max(d < 5 ? 14 : 17 - (d - 5) * 0.55, 2 + Math.sin(x * 0.12) * 1.5); },
        sea: () => 0
    };
    const TREE = {
        oak: (g, x, y, k, i) => { const c = ['#3f8a3c', '#4a9644', '#38793a'][i % 3]; px(g, '#6a4326', x, y - 3, 1, 3); px(g, mix(c, '#10202a', 0.35), x - 3, y - 7, 7, 5); px(g, c, x - 2, y - 9, 5, 5); px(g, c, x - 3, y - 7, 5, 3); px(g, mix(c, '#fff6a0', 0.3), x - 2, y - 8, 2, 1); },
        pine: (g, x, y, k, i, snow) => { const c = ['#2f6b46', '#37794c', '#295f42'][i % 3], h = 8 + i % 3 * 2; px(g, '#5a3a22', x, y - 2, 1, 2); for (let r = 0; r < h; r++) { const w = 1 + 2 * fl(((h - r) % 4 + (h - r) / 2) / 2.2); px(g, r % 4 === 3 ? mix(c, '#0c1822', 0.3) : c, x - (w - 1) / 2, y - 2 - r, w, 1); if (snow && r % 4 === 2) px(g, '#f4f9ff', x - (w - 1) / 2, y - 2 - r, Math.max(1, w - 1), 1); } if (snow) px(g, '#ffffff', x, y - 2 - h, 1, 2); },
        palm: (g, x, y, k, i) => { const h = 8 + i % 3 * 2; for (let r = 0; r < h; r++) px(g, r % 2 ? '#8a6236' : '#a0743f', x + (r > h / 2 ? 1 : 0), y - r - 1, 1, 1); const t = y - h, c = ['#3f9a48', '#2f8a4a', '#4aa648'][i % 3]; px(g, c, x - 3, t - 1, 8, 1); px(g, c, x - 1, t - 2, 4, 1); px(g, c, x - 4, t, 2, 2); px(g, c, x + 4, t, 2, 2); px(g, mix(c, '#0c2018', 0.3), x - 1, t, 1, 2); px(g, mix(c, '#0c2018', 0.3), x + 3, t, 1, 2); },
        dead: (g, x, y, k, i) => { const c = '#3c3036', h = 8 + i % 2 * 2; px(g, c, x, y - h, 1, h); px(g, c, x - 2, y - h + 2, 2, 1); px(g, c, x - 3, y - h, 1, 2); px(g, c, x + 1, y - h + 4, 2, 1); px(g, c, x + 3, y - h + 2, 1, 2); px(g, c, x - 1, y - 1, 3, 1); },
        cactus: (g, x, y) => { const c = '#4a8a4a'; px(g, c, x, y - 7, 2, 7); px(g, c, x - 2, y - 5, 1, 3); px(g, c, x - 1, y - 3, 1, 1); px(g, c, x + 3, y - 6, 1, 3); px(g, c, x + 2, y - 4, 1, 1); px(g, '#7ab86a', x, y - 7, 1, 6); },
        acacia: (g, x, y, k, i) => { px(g, '#6a4a2a', x, y - 6, 1, 6); px(g, '#6a4a2a', x - 1, y - 6, 3, 1); px(g, '#7a8a3a', x - 5, y - 8, 11, 2); px(g, '#94a448', x - 3, y - 9, 7, 1); },
        crystal: (g, x, y, k, i) => { const c = ['#6ad0e8', '#b08af0', '#6ae8b0'][i % 3]; px(g, c, x, y - 5, 2, 5); px(g, mix(c, '#ffffff', 0.5), x, y - 6, 1, 4); px(g, mix(c, '#101020', 0.4), x + 2, y - 3, 1, 3); }
    };
    TREE.snowpine = (g, x, y, k, i) => TREE.pine(g, x, y, k, i, true);
    function strip(g, f, s, base, col, dark) { for (let x = 0; x < W; x++) { const h = Math.max(0, Math.round(f(x, s))); px(g, col, x, base - h, 1, H - base + h); if (dark) px(g, dark, x, base - h, 1, 1); } }

    function landOf(th, seed) {
        const c = canvas(W, H), g = c.getContext('2d'), f = relief[th.form] || relief.hills;
        if (th.form === 'sea') { px(g, mix(th.water, '#ffffff', 0.12), 0, HZ - 4, W, H); px(g, th.water, 0, HZ - 1, W, H); for (let x = 0; x < W; x++) px(g, th.near, x, 28 + Math.round(Math.sin(x * 0.09 + seed) * 1.4), 1, H); }
        else {
            strip(g, f, seed, HZ, th.far, mix(th.far, '#ffffff', 0.18));
            if (th.form === 'peaks' && !th.cave && th.id !== 'fortaleza') for (let x = 0; x < W; x++) { const h = Math.round(f(x, seed)); if (h > 9) px(g, '#f4f8fc', x, HZ - h, 1, h - 8 + x % 2); }   // neve no alto
            if (th.form === 'volcano') { px(g, '#ffb048', 58, HZ - 14, 9, 1); px(g, '#ff6a28', 61, HZ - 13, 2, 5); px(g, '#ff6a28', 62, HZ - 9, 2, 4); }
            strip(g, relief.hills, seed + 2, HZ + 6, th.mid, mix(th.mid, '#ffffff', 0.12)); strip(g, (x) => 1 + Math.sin(x * 0.05 + seed), seed, 29, th.near, mix(th.near, '#ffffff', 0.12));
            if (th.water) for (let x = 0; x < W; x++) px(g, th.water, x, 26 + Math.round(Math.sin(x * 0.06 + seed)), 1, 3);
        }
        for (let i = 0; i < 46; i++) px(g, mix(th.near, i % 2 ? '#ffffff' : '#101018', 0.16), rnd(i + seed) * W, 30 + rnd(i + 90) * 6, 1 + i % 2, 1);
        if (!th.cave && th.form !== 'volcano' && /^(temperado|floresta|rio|selva|serra|savana|oasis)$/.test(th.id)) for (let i = 0; i < 12; i++) px(g, ['#ff7a9a', '#ffe06a', '#ffffff', '#b48aff'][i % 4], rnd(i * 3 + seed) * W, 31 + rnd(i * 5) * 4, 1, 1);
        return c;
    }

    /* ---------- o que existe de verdade perto da porta ---------- */
    function around(P) {
        const r = { houses: [], people: [], trees: 0 }; if (!P.map) return r; const seen = [];
        for (const o of P.map.entities || []) {
            if (!o || o.active === false || (o.type !== 'house' && o.type !== 'npc' && o.type !== 'tree')) continue; const dx = o.x + (o.w || 30) / 2 - P.x, dy = o.y + (o.h || 30) - P.y, d = Math.hypot(dx, dy); if (d > NEAR) continue;
            if (o.type === 'tree') r.trees++; else if (o.type === 'npc') { const n = typeof npcDB !== 'undefined' && npcDB[o.dbKey]; r.people.push({ d, c: (n && /^#[0-9a-f]{6}$/i.test(n.c1 || '') && n.c1) || '#8a5a3a' }); }
            else if (d > 60) seen.push({ o, d, dx });   // a própria casa (porta colada nela) não aparece na vista
        }
        const own = P.map.entities.find((o) => o && o.type === 'house' && P.x > o.x - 20 && P.x < o.x + (o.w || 100) + 20 && P.y > o.y && P.y < o.y + (o.h || 100) + 90);
        r.houses = seen.filter((q) => q.o !== own).sort((a, b) => a.d - b.d).slice(0, 5).sort((a, b) => a.dx - b.dx); r.people.sort((a, b) => a.d - b.d); r.people = r.people.slice(0, 4); return r;
    }
    /* casa do mapa em miniatura, com o mesmo desenho do jogo; lit = onde ficam as janelas acesas à noite */
    function mini(o) {
        const A = root.Art, C = (root.CATALOG || {}).BUILDINGS || {}, st = A && A.B && A.B[o.style] ? o.style : 'cottage', d = C[st] || { w: 104, h: 96 }; if (!A || !A.B || !A.B[st]) return null;
        const k = Math.min(0.36, 46 / (d.h + 20), 60 / d.w), ML = 10, MT = 40, w = (d.w + ML * 2) * k, h = (d.h + MT + 4) * k; let rec = [], c;
        const paint = (g) => { g.scale(k, k); g.translate(ML, MT); rec = A.recBuild(() => A.B[st](g, 0, Object.assign({}, o, { x: 0, y: 0 }))) || []; };
        if (root.PX && PX.pixelize) c = PX.pixelize(w, h, paint); else { c = canvas(Math.ceil(w / U), Math.ceil(h / U)); const g = c.getContext('2d'); g.scale(1 / U, 1 / U); paint(g); }
        return { c, foot: Math.round((d.h + MT) * k / U), lit: rec.filter((r) => r.k === 'win').map((r) => [r.m.a * r.a[0] + r.m.e, r.m.d * r.a[1] + r.m.f, Math.max(1, Math.round(r.m.a * r.a[2])), Math.max(1, Math.round(r.m.d * r.a[3]))]) };
    }

    /* jardim do castelo: o fundo (muro, cerca viva, lago, caminho e roseiras) e, na frente, miniaturas das peças que estão mesmo no jardim */
    const GARDEN = ['fountain', 'statue', 'flowerarch', 'flowerbed', 'bench', 'flagpole'], SPOTS = [['fountain', 10], ['statue', 54], ['flowerarch', 73], ['flowerbed', 93], ['fountain', 112]];   // peça e posição; entre a 1ª e a 2ª fica o lago
    const castleBy = (P) => P.map && P.map.entities.find((o) => o && o.type === 'house' && o.style === 'castle' && o.active !== false && Math.hypot(o.x + (o.w || 455) / 2 - P.x, o.y + (o.h || 333) - P.y) < 400);
    function gardenLand(L, seed) {
        for (let i = 0; i < 7; i++) TREE.oak(L, 8 + i * 18, 19 + i % 2, 1, i);   // copas por cima do muro
        px(L, '#8f8c86', 0, 18, W, 5); px(L, '#b9b6ad', 0, 17, W, 1); for (let x = 0; x < W; x += 6) { px(L, '#6f6c68', x, 20, 1, 1); px(L, '#6f6c68', x + 3, 18, 1, 1); px(L, '#a5a29a', x, 16, 3, 1); }
        for (let x = 0; x < W; x++) { const h = 3 + (rnd(fl(x / 4) + seed) > 0.5 ? 1 : 0); px(L, x % 4 === 3 ? '#2a6a34' : '#38843f', x, 25 - h, 1, h); px(L, '#5aa854', x, 25 - h, 1, 1); if (x % 7 === 2) px(L, ['#ff6a8a', '#ffffff', '#ffd84a'][x % 3], x, 23, 1, 1); }   // cerca viva florida
        px(L, '#5fa84a', 0, 25, W, H); LAKES.forEach((x) => { for (let y = 0; y < 5; y++) { const e = [3, 1, 0, 1, 4][y]; px(L, '#d8c890', x + e - 1, 26 + y, 24 - e * 2, 1); px(L, '#4aa0d8', x + e, 26 + y, 22 - e * 2, 1); } [[4, 28], [15, 29]].forEach((q) => { px(L, '#3f9a4a', x + q[0], q[1], 3, 1); px(L, '#ff9ac0', x + q[0] + 1, q[1] - 1, 1, 1); }); });
        px(L, '#cbbf9e', 0, 33, W, 2); for (let x = 0; x < W; x += 5) px(L, '#b0a480', x + 1, 33 + x % 2, 2, 1);   // caminho de pedra
        for (let i = 0; i < 40; i++) px(L, ['#ff7a9a', '#ffe06a', '#ffffff', '#b48aff'][i % 4], rnd(i * 3 + seed) * W, 31 + (i % 2) * 4, 1, 1);
    }
    const LAKES = [23];
    function miniDecor(o) {
        const A = root.Art, d = ((root.CATALOG || {}).DECOR || {})[o.kind], fn = A && A.D && A.D[o.kind]; if (!d || !fn) return null;
        const k = Math.min(0.44, 34 / d.h, 40 / d.w), w = (d.w + 8) * k, h = (d.h + 14) * k, paint = (g) => { g.scale(k, k); g.translate(4, 10); if (o.kind === 'statue' && root.PX && PX.on && PX.on() && PX.Decor) { const c = PX.Decor.make('statue', d.w * 1.3, d.h * 1.3, d, { v: PX.Decor.look(o) }, 0, d.w * 1.3 + 36, d.h * 1.3 + 44, 18, 34); g.drawImage(c, -18 / 1.3, -34 / 1.3, c.width * 2 / 1.3, c.height * 2 / 1.3); return; } fn(g, 0, Object.assign({}, o, { x: 0, y: 0, w: d.w, h: d.h, id: 1 })); };
        if (root.PX && PX.pixelize) return { c: PX.pixelize(w, h, paint), foot: Math.round((d.h + 10) * k / U) }; const c = canvas(Math.ceil(w / U), Math.ceil(h / U)), g = c.getContext('2d'); g.scale(1 / U, 1 / U); paint(g); return { c, foot: Math.round((d.h + 10) * k / U) };
    }

    /* ---------- cena de um lugar ---------- */
    const scenes = new Map();
    function sceneOf(P) {
        const key = (currentMap === 'casa' ? 'c|' : '') + P.id + '|' + fl(P.x / 60) + '|' + fl(P.y / 60) + '|' + (P.map && P.map.entities ? P.map.entities.length : 0); let s = scenes.get(key); if (s) return s;
        const castle = castleBy(P) && typeof currentMap !== 'undefined' && currentMap !== 'casa' && castleBy(P), reg = !P.map ? 'temperado' : kindOf(P.map) !== 'open' ? 'caverna' : root.Env && Env.regionOf ? Env.regionOf(P.map) : 'temperado', th = castle ? Object.assign({ id: 'jardim' }, T.jardim, { sky: (T[reg] || T.temperado).sky }) : Object.assign({ id: reg }, T[reg] || T.temperado);   // o clima continua o da região
        const seed = (P.x * 0.013 + P.y * 0.007) % 9, near = around(P), jobs = []; s = { th, reg, seed, land: landOf(th, seed), lit: [], people: near.people, houses: near.houses.length, jobs, sky: null, skyK: '', out: canvas(W, H), t: -1 }; s.g = s.out.getContext('2d');
        const L = s.land.getContext('2d'), n = near.houses.length, trees = []; s.jets = [];
        if (castle) { gardenLand(L, seed); s.houses = 0; const cx = castle.x + (castle.w || 455) / 2, cy = castle.y + (castle.h || 333), has = {}; P.map.entities.forEach((o) => { if (o && o.type === 'decor' && o.active !== false && GARDEN.includes(o.kind) && !has[o.kind] && Math.abs(o.x - cx) < 480 && o.y < cy + 260) has[o.kind] = o; }); s.garden = Object.keys(has);
            SPOTS.forEach(([k, x], i) => { const o = has[k] || has[s.garden[i % (s.garden.length || 1)]]; if (o) jobs.push(() => { const m = miniDecor(o); if (!m) return; L.drawImage(m.c, Math.round(x - m.c.width / 2), 32 - m.foot); if (o.kind === 'fountain') s.jets.push([x, 33 - m.foot]); }); }); scenes.set(key, s); if (scenes.size > 4) scenes.delete(scenes.keys().next().value); return s; }
        for (let i = 0; i < th.n; i++) trees.push([(i + 0.2 + rnd(i + seed) * 0.6) * W / th.n, 25 + fl(rnd(i * 7 + seed) * 4), i]);
        const plant = (front) => trees.forEach((q) => { if ((q[1] > 27) === front) TREE[th.tree](L, fl(q[0]), th.form === 'sea' ? 31 : q[1], 1, q[2]); });
        plant(false); if (th.graves) for (let i = 0; i < th.graves; i++) { const x = fl((i + rnd(i + 4)) * W / th.graves), y = 28 + i % 3; px(L, '#8a8e98', x, y - 3, 3, 4); px(L, '#a8acb4', x, y - 4, 2, 1); px(L, '#5a5e68', x + 2, y - 2, 1, 3); }
        near.houses.forEach((q, i) => jobs.push(() => { const m = mini(q.o); if (!m) return; const x = Math.round((i + 0.5) * W / n - m.c.width / 2 + (rnd(i + seed) - 0.5) * 6), y = 29 + i % 2 - m.foot; L.drawImage(m.c, x, y); m.lit.forEach((r) => s.lit.push([Math.round(x + r[0]), Math.round(y + r[1]), r[2], r[3]])); }));
        if (n) jobs.push(() => plant(true)); else plant(true);
        scenes.set(key, s); if (scenes.size > 4) scenes.delete(scenes.keys().next().value); return s;
    }

    /* ---------- céu: refeito a cada poucos segundos (o dia do jogo dura 20 minutos) ---------- */
    const day = () => (root.Env ? Env.daylight() : 1), frac = () => (root.Env ? Env.dayFrac() : 0.5);
    function sky(s, D, shut) {   // shut = céu fechado: sem sol, lua nem estrelas
        const f = frac(), k = fl(f * 240) + '|' + fl(D * 20) + shut; if (s.sky && s.skyK === k) return s.sky; s.skyK = k; const c = s.sky || (s.sky = canvas(W, H)), g = c.getContext('2d'), th = s.th;
        const dusk = th.cave ? 0 : clamp(1 - Math.abs(Math.sin(TAU * (f - 0.25))) * 3.2, 0, 1), a = th.cave ? th.sky[0] : mix(mix('#141c46', th.sky[0], D), '#8a5a9a', dusk * 0.45), b = th.cave ? th.sky[1] : mix(mix('#34407a', th.sky[1], D), '#ff9a5a', dusk * 0.75);
        for (let y = 0; y < HZ + 6; y += 2) px(g, mix(a, b, fl(y / (HZ + 4) * 8) / 8), 0, y, W, 2);
        if (th.cave || shut) return c;
        if (D < 0.5) for (let i = 0; i < 34; i++) { g.globalAlpha = (0.5 - D) * 2 * (0.4 + rnd(i) * 0.6); px(g, '#ffffff', rnd(i + 20) * W, rnd(i + 60) * 18, 1, 1); } g.globalAlpha = 1;
        const orb = (q, sun) => { const x = Math.round(6 + q * (W - 14)), y = Math.round(16 - Math.sin(q * Math.PI) * 12); if (sun) { g.fillStyle = 'rgba(255,240,170,0.35)'; g.fillRect(x - 2, y - 1, 9, 7); g.fillRect(x - 1, y - 2, 7, 9); px(g, dusk > 0.4 ? '#ffb060' : '#fff2a8', x, y, 5, 5); px(g, dusk > 0.4 ? '#ffd090' : '#ffffff', x + 1, y + 1, 3, 3); } else { px(g, '#f4f2dc', x, y, 4, 4); px(g, '#c8c8c0', x + 2, y + 1, 1, 1); px(g, '#c8c8c0', x, y + 3, 1, 1); } };
        const q = (f - 0.25) / 0.5; if (q > 0 && q < 1) orb(q, true); else orb(mod(f - 0.75, 1) / 0.5, false); return c;
    }

    /* ---------- quem passa ---------- (posição sai do relógio: nada para guardar) */
    const pass = (t, sp, off, w) => mod(t * sp + off, W + w * 2) - w;
    const wing = (g, c, x, y, up) => { px(g, c, x, y, 1, 1); px(g, c, x - 2, y + (up ? -1 : 1), 2, 1); px(g, c, x + 1, y + (up ? -1 : 1), 2, 1); };
    function beast(g, x, y, t, body, o) {   // bicho de quatro patas, andando para a direita
        const st = fl(t * 5) % 2, L = o.l || 6, h = o.h || 3; px(g, body, x, y - h - 2, L, 3); px(g, mix(body, '#101010', 0.35), x + st, y - h + 1, 1, h - 1); px(g, mix(body, '#101010', 0.35), x + L - 1 - st, y - h + 1, 1, h - 1); px(g, body, x + L - 1, y - h - 2 - (o.neck || 2), 1, (o.neck || 2) + 1); px(g, body, x + L - 1, y - h - 3 - (o.neck || 2), 3, 2);
        if (o.hump) px(g, body, x + 1, y - h - 4, 3, 2); if (o.horn) px(g, '#e8dcc0', x + L - 1, y - h - 5 - (o.neck || 2), 1, 2); if (o.tail) px(g, o.tail, x - 1, y - h - 2, 1, 3);
    }
    const WHO = {
        bird: (g, t, s) => { for (let i = 0; i < 3; i++) wing(g, '#3a4458', pass(t, 5, i * 9 + (i === 1 ? 4 : 0), 14), 7 + i * 2 + Math.sin(t + i) * 1.2, fl(t * 5 + i) % 2); },
        crow: (g, t) => { for (let i = 0; i < 3; i++) wing(g, '#14121c', pass(t, 6 + i, i * 45, 10), 6 + i * 3 + Math.sin(t * 1.3 + i) * 2, fl(t * 6 + i) % 2); },
        gull: (g, t) => { for (let i = 0; i < 3; i++) wing(g, '#ffffff', pass(t, 4 + i, i * 38, 10), 5 + i * 3 + Math.sin(t * 0.9 + i * 2) * 2, fl(t * 3 + i) % 2); },
        parrot: (g, t) => { ['#ff5a4a', '#4ac0ff'].forEach((c, i) => wing(g, c, pass(t, 8, i * 12, 12), 9 + i * 3 + Math.sin(t * 2 + i) * 2, fl(t * 7 + i) % 2)); },
        eagle: (g, t) => { const x = 60 + Math.cos(t * 0.35) * 40, y = 7 + Math.sin(t * 0.7) * 3; px(g, '#5a3a22', x - 3, y, 7, 1); px(g, '#5a3a22', x, y - 1, 1, 3); px(g, '#f4f0e4', x + (Math.sin(t * 0.35) > 0 ? -1 : 1), y, 1, 1); },
        fly: (g, t) => { ['#ffb0d0', '#ffe070'].forEach((c, i) => { const x = 60 + Math.sin(t * 0.5 + i * 3) * 46, y = 27 + Math.sin(t * 1.9 + i) * 3; px(g, c, x, y, 1, 1); if (fl(t * 8) % 2) px(g, c, x + 1, y - 1, 1, 1); }); },
        deer: (g, t) => beast(g, fl(pass(t, 5, 70, 60)), 32, t, '#9a6236', { h: 4, neck: 3, horn: 1, tail: '#f4ecdc' }),
        goat: (g, t) => beast(g, fl(pass(t, 3, 30, 40)), 31, t, '#e8e4dc', { l: 5, h: 3, neck: 1, horn: 1 }),
        horse: (g, t) => beast(g, fl(pass(t, 13, 0, 90)), 33, t * 2, '#7a4a2c', { l: 8, h: 4, neck: 3, tail: '#2c1c14' }),
        camel: (g, t) => { for (let i = 0; i < 2; i++) beast(g, fl(pass(t, 4, 60 - i * 14, 30)), 32, t + i * 0.3, '#c08a4a', { l: 7, h: 4, neck: 3, hump: 1 }); },
        swan: (g, t) => LAKES.forEach((x, i) => { const a = t * 0.25 + i * 2, r = Math.cos(a) > 0, X = x + 9 + fl(Math.sin(a) * 6), Y = 28; px(g, '#ffffff', X, Y, 4, 2); px(g, '#ffffff', r ? X + 4 : X - 1, Y - 2, 1, 3); px(g, '#ff9a3a', r ? X + 5 : X - 2, Y - 2, 1, 1); px(g, '#c8d8e8', X, Y + 2, 4, 1); }),
        weed: (g, t) => { const x = pass(t, 16, 20, 80), y = 31 - Math.abs(Math.sin(t * 3)) * 4; px(g, '#a07a40', x, y, 3, 3); px(g, '#7a5a2c', x + fl(t * 8) % 3, y + 1, 1, 1); },
        boat: (g, t) => { const x = fl(pass(t, 2.2, 40, 14)), y = 23 + Math.round(Math.sin(t * 1.4) * 0.6); px(g, '#7a4628', x, y, 11, 2); px(g, '#5a3018', x + 1, y + 2, 9, 1); px(g, '#4a2c16', x + 5, y - 9, 1, 9); px(g, '#fff6e4', x + 6, y - 8, 4, 6); px(g, '#e8dcc4', x + 2, y - 6, 3, 4); px(g, '#d8404a', x + 5, y - 10, 3, 1); },
        ember: (g, t) => { for (let i = 0; i < 9; i++) { const q = mod(t * 0.16 + i / 9, 1); g.globalAlpha = 1 - q; px(g, i % 2 ? '#ffb040' : '#ff6a2a', 62 + Math.sin(i * 5 + t * 0.6) * (6 + q * 26), 8 - q * 8 + (i % 3) * 5, 1, 1); } g.globalAlpha = 1; },
        ghost: (g, t) => { g.globalAlpha = 0.3 + 0.2 * Math.sin(t * 1.3); const x = pass(t, 3, 10, 30), y = 22 + Math.sin(t * 1.6) * 1.5; px(g, '#e4f0ff', x, y, 5, 6); px(g, '#e4f0ff', x + 1, y - 1, 3, 1); px(g, '#e4f0ff', x + fl(t * 3) % 2 * 2, y + 6, 1, 1); px(g, '#20283a', x + 1, y + 1, 1, 1); px(g, '#20283a', x + 3, y + 1, 1, 1); g.globalAlpha = 1; },
        glow: (g, t) => { for (let i = 0; i < 9; i++) { g.globalAlpha = clamp(Math.sin(t * 1.5 + i * 2.1), 0, 1) * 0.9; px(g, '#d8ff8a', rnd(i) * W + Math.sin(t * 0.6 + i) * 5, 21 + rnd(i + 9) * 10 + Math.cos(t * 0.8 + i) * 2, 1, 1); } g.globalAlpha = 1; }
    };
    const SKIN = ['#f1c27d', '#e0ac7a', '#c68642', '#f6d5ae'], HAIR = ['#3a2416', '#8a5a2a', '#d8b05a', '#22202a'];
    function person(g, i, c, t) {
        const dir = i % 2 ? -1 : 1, sp = 5 + rnd(i + 3) * 3, a = pass(t, sp, i * 47, 26), x = fl(dir > 0 ? a : W - a), y = 34 - i % 2, st = fl(t * sp * 0.7) % 2;
        px(g, HAIR[i % 4], x, y - 10, 3, 1); px(g, SKIN[i % 4], x, y - 9, 3, 2); px(g, HAIR[i % 4], dir > 0 ? x : x + 2, y - 9, 1, 1); px(g, c, x, y - 7, 3, 4); px(g, mix(c, '#101018', 0.35), x + 1, y - 6, 1, 2); px(g, '#3a2c28', x + (st ? 0 : 1), y - 3, 1, 3); px(g, '#4a3a34', x + (st ? 2 : 1), y - 3, 1, 3);
    }

    /* ---------- um quadro da cena ---------- */
    const WX = {}; let wxT = -9;
    function paint(s, t) {
        const g = s.g, th = s.th, D = th.cave ? 1 : day(), low = lowQ(); g.globalAlpha = 1;
        if (t - wxT > 2 || t < wxT || WX.reg !== s.reg) { wxT = t; WX.reg = s.reg; const v = !th.cave && root.Env && Env.profile ? Env.profile(s.reg, Date.now(), {}) : {}; ['rain', 'storm', 'fog', 'snow', 'sand', 'ash'].forEach((k) => { WX[k] = v[k] || 0; }); }
        const wet = Math.max(WX.rain, WX.snow * 0.7, WX.ash * 0.6);
        g.drawImage(sky(s, D, wet > 0.4), 0, 0);
        if (!th.cave) { const cc = mix(mix('#4a5486', '#ffffff', D), '#8a94a6', wet * 0.7); for (let i = 0; i < 4 + (wet > 0.3 ? 3 : 0); i++) { const x = fl(pass(t, 1.2 + rnd(i) * 1.1, i * 31, 20)), y = 2 + fl(rnd(i + 8) * 9); g.globalAlpha = 0.85; px(g, cc, x, y + 2, 15, 2); px(g, cc, x + 3, y, 7, 3); px(g, cc, x + 8, y + 1, 5, 2); } g.globalAlpha = 1; }
        g.drawImage(s.land, 0, 0);
        if (th.water) { g.globalAlpha = 0.6; const hot = s.reg === 'vulcao', y0 = th.form === 'sea' ? HZ - 2 : 26, n = th.form === 'sea' ? 8 : 3; for (let i = 0; i < 16; i++) { const y = y0 + i % n; px(g, hot ? '#ffd860' : '#d8f2ff', fl(rnd(i + 5) * W + Math.sin(t * 0.9 + i) * 3), y, 2 + i % 3, 1); } g.globalAlpha = 1; }
        if (th.garden) LAKES.forEach((x) => { for (let i = 0; i < 4; i++) px(g, '#c8ecff', x + 4 + fl(rnd(i + x) * 12 + Math.sin(t + i) * 2), 27 + i, 2, 1); });
        s.jets.forEach((q) => { for (let i = 0; i < 8; i++) { const a = mod(t * 1.3 + i / 8, 1), d = i % 2 ? 1 : -1; px(g, i % 3 ? '#e4f6ff' : '#9ad8f8', q[0] + d * a * 5, q[1] + 2 - Math.sin(a * Math.PI) * 4 + a * 6, 1, 1); } });   // água do chafariz
        const calm = wet < 0.45, night = D < 0.35; for (const k of th.who) { if ((k === 'bird' || k === 'gull' || k === 'parrot' || k === 'fly' || k === 'eagle') && (night || !calm)) continue; if (k === 'ghost' && !night) continue; if (k !== 'glow' && k !== 'ember') WHO[k](g, t, s); }
        const ppl = night ? Math.min(1, s.people.length) : s.people.length; for (let i = 0; i < ppl; i++) person(g, i, s.people[i].c, t);
        if (D < 0.98) { g.fillStyle = 'rgba(14,18,58,' + (0.5 * (1 - D)).toFixed(2) + ')'; g.fillRect(0, 0, W, H); }
        if (wet > 0.05) { g.fillStyle = 'rgba(60,70,90,' + (0.22 * wet).toFixed(2) + ')'; g.fillRect(0, 0, W, H); }
        if (D < 0.55) s.lit.forEach((r, i) => { px(g, Math.sin(t * 1.7 + i * 2) > -0.75 ? '#ffd070' : '#f0b050', r[0], r[1], r[2], r[3]); });   // luz acesa nas casas
        if (th.who.includes('ember')) WHO.ember(g, t); if (th.who.includes('glow') || (night && calm && /^(floresta|temperado|rio|selva)$/.test(s.reg))) WHO.glow(g, t);
        const q = low ? 0.4 : 1;
        if (WX.rain > 0.06) { g.globalAlpha = 0.55; for (let i = 0, n = fl(34 * WX.rain * q); i < n; i++) { const y = mod(t * 62 + rnd(i) * H, H); px(g, '#c4dcf4', mod(rnd(i + 40) * W - y * 0.25, W), y, 1, 3); } g.globalAlpha = 1; }
        if (WX.snow > 0.06) for (let i = 0, n = fl(40 * WX.snow * q); i < n; i++) px(g, '#ffffff', mod(rnd(i) * W + Math.sin(t + i) * 4, W), mod(t * (5 + rnd(i + 7) * 5) + rnd(i + 30) * H, H), 1, 1);
        if (WX.ash > 0.06) for (let i = 0, n = fl(22 * WX.ash * q); i < n; i++) px(g, i % 3 ? '#8a8088' : '#ff9a4a', mod(rnd(i) * W + t * 2, W), mod(t * 4 + rnd(i + 30) * H, H), 1, 1);
        if (WX.sand > 0.06) { g.fillStyle = 'rgba(224,180,100,' + (0.35 * WX.sand).toFixed(2) + ')'; g.fillRect(0, 0, W, H); for (let i = 0, n = fl(20 * WX.sand * q); i < n; i++) px(g, '#f4d8a0', pass(t, 50 + rnd(i) * 30, rnd(i + 3) * W, 6), rnd(i + 12) * H, 5, 1); }
        if (WX.fog > 0.06) { g.fillStyle = 'rgba(226,232,238,' + (0.3 * WX.fog * (0.4 + 0.6 * D)).toFixed(2) + ')'; for (let i = 0; i < 3; i++) g.fillRect(0, 15 + i * 5 + Math.round(Math.sin(t * 0.3 + i)), W, 9 - i); }
        if (WX.storm > 0.2 && !low && rnd(fl(t * 4)) > 0.985) { g.fillStyle = 'rgba(240,244,255,0.45)'; g.fillRect(0, 0, W, H); }   // relâmpago
    }
    /* devolve a cena pronta para copiar, refeita no máximo 10x por segundo; null = este lugar não tem vista */
    function current() {
        const now = performance.now() / 1000, s0 = current.s; if (s0 && current.at === now) return s0;
        const P = place(); if (!P) return (current.s = null); const s = sceneOf(P); current.s = s; current.at = now;
        if (s.jobs.length && current.f !== fl(now * 60)) { current.f = fl(now * 60); try { s.jobs.shift()(); } catch (e) { console.error('[janela]', e); } }
        if (s.t < 0 || now - s.t >= (lowQ() ? 0.25 : 0.1)) { s.t = now; try { paint(s, now); } catch (e) { console.error('[janela]', e); } }
        return s;
    }

    /* pedaço da cena no retângulo do mundo (x, y, w, h); off = começo do pedaço, em pixels da cena */
    function pane(ctx, x, y, w, h, off) {
        const s = current(); if (!s) return false; const sw = Math.min(W, w / U), sh = Math.min(H, h / U), pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
        ctx.drawImage(s.out, clamp(Math.round(off), 0, Math.floor(W - sw)), H - sh, sw, sh, x, y, w, h); ctx.imageSmoothingEnabled = pre; return true;
    }
    /* janela do castelo: a cena por cima do vidro e a moldura com as cortinas por cima da cena */
    const frames = new Map(), GLASS = [16, 10, 44, 46];
    function frame(o, w, h, kx, ky) {
        const pxOn = !!(root.PX && PX.on && PX.on() && PX.pixelize), key = (o.v || 0) + '|' + w + 'x' + h + '|' + pxOn; let c = frames.get(key); if (c) return c;
        const FW = w + 28 * kx, FH = h + 34 * ky, draw = (g) => { g.translate(14 * kx, 26 * ky); g.scale(kx, ky); root.Art.D.royal_window(g, 0, { v: o.v, id: 1, hole: 1 }); };
        if (pxOn) c = PX.pixelize(FW, FH, draw); else { c = canvas(Math.ceil(FW), Math.ceil(FH)); draw(c.getContext('2d')); } c._u = pxOn ? U : 1; frames.set(key, c); return c;
    }
    function over(ctx, o) {
        if (!root.Art || !Art.D || !Art.D.royal_window) return; const d = CATALOG.DECOR.royal_window, w = o.w || d.w, h = o.h || d.h, kx = w / d.w, ky = h / d.h, x = Math.round(o.x - 14 * kx), y = Math.round(o.y - 26 * ky);
        const gx = x + Math.round((14 + GLASS[0]) * kx / U) * U, gy = y + Math.round((26 + GLASS[1]) * ky / U) * U, gw = Math.round(GLASS[2] * kx / U) * U, gh = Math.round(GLASS[3] * ky / U) * U;
        if (!pane(ctx, gx, gy, gw, gh, mod(o.x / 9, W - gw / U))) return;   // janelas vizinhas mostram pedaços diferentes do mesmo lugar
        const f = frame(o, w, h, kx, ky), pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(f, x, y, f.width * f._u, f.height * f._u); ctx.imageSmoothingEnabled = pre;
    }
    /* luz que entra pela janela: [cor, força] */
    function light() { const s = current.s; if (!s || s.th.cave) return ['#8a90c0', 0.03]; const D = day(); return D > 0.4 ? ['#fff0b0', 0.11 * D * (1 - 0.6 * Math.max(WX.rain || 0, WX.ash || 0))] : ['#a8c0ff', 0.06]; }

    root.WindowView = { pane, over, place, light, THEMES: T, W, H, scene: () => current.s, _paint: paint, _sceneOf: sceneOf };
})(typeof window !== 'undefined' ? window : globalThis);
