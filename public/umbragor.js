/* ============================================================
   MiniScape 2D - UMBRAGOR, O QUE DORME EMBAIXO (chefe)
   Desenho: pixelumbragor.js. Aqui ficam a ficha, a história e a luta.

   ELE NÃO APARECE EM LUGAR NENHUM. A ficha (DEF) não entra no catálogo de criaturas, nos mapas, nos eventos, na Fenda, no Códice nem no
   mundo salvo: enquanto ninguém chamar Umbragor.register() e puser uma criatura 'umbragor' num mapa, este arquivo não faz nada.
   Onde e quando ele aparece é decisão do dono do jogo.

   Como a luta funciona: cada navegador roda os golpes para o próprio jogador (como a Fenda) e o sorteio sai do relógio e do id do chefe,
   então todos veem o mesmo golpe na mesma hora. Vida e alvo são os do servidor, como em qualquer monstro.
   ============================================================ */
(function () {
    'use strict';
    const A = window.Art, P = window.PX && PX.Umbragor, B = window.Balance, F = window.SpellFx; if (!A || !P || !B || !F) return;
    const KEY = 'umbragor', LEVEL = 90, HP = 250000, RAGE = 0.4, U = 2, sin = Math.sin, cos = Math.cos, FIRE = ['#fffbe0', '#ffe680', '#ffb02a', '#f0601a', '#a8201c', '#3a0e1c'];

    /* ---------- história ---------- */
    const LORE = {
        name: 'Umbragor', title: 'o Que Dorme Embaixo',
        desc: 'Foi o primeiro dragão. Mil anos cavando no escuro fizeram dele outra coisa.',
        story: [
            'Antes dos reis, o céu tinha dono, e o dono era Umbragor, o primeiro dragão. Ele quis engolir o sol para que nenhuma luz fosse maior que a dele. Queimou por dentro, caiu, e a terra se fechou por cima. O buraco da queda é o Abismo.',
            'Muito tempo depois, Solaris prendeu um pedaço do sol numa torre. A luz desceu pela rachadura e acordou o que dormia embaixo. Ele não voava mais. Então cavou. Foi cavando que as mãos cresceram.',
            'Os sacerdotes desceram com grilhões de ouro e perderam a cidade para prendê-lo. Apagaram o próprio sol, e as seis brasas viraram a tranca. Quem segurava a porta esquecia tudo, menos um nome, e esse ninguém tinha coragem de escrever.',
            'Aldric ouviu as garras do outro lado, todas as noites. Vaelor achou que mandaria nele. Hoje seis povos seguram a porta juntos, e ela aguenta. Mas de vez em quando, no silêncio, ainda dá para ouvir alguém cavando.'
        ],
        wake: 'Mil anos no escuro... e ainda sinto o cheiro do sol em vocês.', rage: 'A porta rachou. Eu ouvi. EU OUVI!', fall: 'Eu volto a dormir. Mas agora vocês sabem o meu nome.'
    };

    /* ---------- ficha: golpe comum pela tabela do jogo (nível 90, mesma camada do Dragão Negro); vida própria ---------- */
    const T = B.mobTable(LEVEL, 'raid');
    const DEF = { name: LORE.name + ', ' + LORE.title, group: 'chefe', species: KEY, behavior: 'aggressive', range: 420, reach: 165, speed: 0.75, w: 150, h: 170, level: LEVEL, tier: 'raid', hp: HP, hpBase: HP, hpLvl: 0, dmin: T.dmin, dmax: T.dmax, maxHit: T.dmax, hit: Math.round(T.avg / 1.2), xp: B.defaultXp(HP), balV: B.VERSION, c1: P.RED, c2: '#d9a436', lootStr: '', dialog: '', shopStr: '', desc: LORE.desc, biome: '', nameColor: '#ffb04a' };

    /* golpes. ms = duração, f = parte da vida de um jogador típico do nível 90 que o golpe tira de quem fica nele (a armadura entra depois) */
    const ATK = {
        slam: { name: 'Quebra-Chão', ms: 2300, info: 'Bate as duas mãos no chão. Três rachaduras correm até o alvo.' },
        breath: { name: 'Sopro de Baixo', ms: 2900, info: 'Puxa o ar, a barriga acende, e um cone de fogo varre a frente dele. O chão continua queimando.' },
        flap: { name: 'Vendaval', ms: 3000, info: 'Três batidas de asa empurram todos para longe. Na terceira, só está a salvo quem ficou colado nele.' },
        rain: { name: 'Brasas do Sol', ms: 1900, info: 'Só com menos de 40% da vida: ruge, e as brasas que ele engoliu caem em volta de quem luta.', pose: 'slam' }
    };
    const HAND = 172;   // onde as mãos batem no chão, à frente dos pés
    const SLOT = 3400;   // a cada 3,4 s abre uma vez de golpe: normal usa uma sim, uma não; com raiva usa todas

    const isU = (o) => !!o && o.dbKey === KEY, now = () => Date.now(), S = new WeakMap();
    const hash = (n) => { n = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d); n ^= n >>> 15; n = Math.imul(n, 0x85ebca6b); return ((n ^ (n >>> 13)) >>> 0) / 4294967296; };
    const idn = (o) => { let h = 7; for (const c of String(o.id)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
    const st = (o) => { let s = S.get(o); if (!s) S.set(o, s = { face: 1, gt: 0, x: o.x, y: o.y, mv: 0, haz: [], slot: 0, hit: 0, lcd: 0, t: now() }); return s; };
    const feet = (o) => ({ x: o.x + (o.w || DEF.w) / 2, y: o.y + (o.h || DEF.h) });
    const raging = (o) => o.hp < o.maxHp * RAGE;
    const targetOf = (o) => { const n = o.aggroTarget; if (n === currentUser) return { x: player.x, y: player.y }; const q = n && otherPlayers[n]; return q ? { x: q.displayX === undefined ? q.x : q.displayX, y: q.displayY === undefined ? q.y : q.displayY } : null; };

    /* ---------- dano e empurrão no próprio jogador ---------- */
    function hurt(o, frac) {
        if (!(player.stats.hp > 0)) return; let d = Math.max(1, Math.round(window.Rift.hazard(LEVEL, frac) * (1 - B.dmgReduction(playerDefRating(), LEVEL)))); if (window.Stats) d = Stats.reduce(d);
        d = Math.min(d, player.stats.hp); player.stats.hp -= d; Fx.dmg(floatingTexts, player.x, player.y - 50, d, 'hurt'); A.burst(player.x, player.y - 8, '#ff8a2a', 7, 1.2);
        if (player.stats.hp <= 0) { respawnAtVillage(); player.stats.hp = player.stats.maxHp; o.aggroTarget = null; closeMenus(); } updateUI();
    }
    function push(x, y, px) {   // empurra para fora, um passo por vez, e para no primeiro obstáculo
        const a = Math.atan2(player.y - y, player.x - x), m = gameMaps[currentMap], cur = m.entities, W = m.width || 800, H = m.height || 600;
        for (let i = 0; i < px; i += 4) { const nx = player.x + cos(a) * 4, ny = player.y + sin(a) * 4; if (nx < 24 || ny < 40 || nx > W - 24 || ny > H - 24 || (A.isWater && A.isWater(m, nx, ny))) break; if (solidsNear({ x: nx - 10, y: ny - 10 }, cur, 20, 20).some((w) => { const h = blocks(w) && getHitbox(w); return h && nx > h.x - 6 && nx < h.x + h.w + 6 && ny > h.y - 4 && ny < h.y + h.h + 6; })) break; player.x = nx; player.y = ny; }
        player.destX = player.x; player.destY = player.y;
    }

    /* ---------- golpes no chão: { x, y, r, t0, delay, f, r0, dur } (círculo ou anel) ou { cone: 1, a, w, r } ---------- */
    const hz = (s, h) => s.haz.push(Object.assign({ r0: 0, dur: 0, tk: 0 }, h));
    const CAST = {
        slam(o, s, c) {
            const b = feet(o), hx = b.x + s.face * HAND, hy = b.y + 4, t0 = c.t0, im = c.ms * 0.545, m = s.face < 0 ? Math.PI : 0, d0 = ((Math.atan2(c.ty - b.y, c.tx - b.x) - m + Math.PI * 3) % (Math.PI * 2)) - Math.PI, a = c.a = m + Math.max(-0.9, Math.min(0.9, d0)); hz(s, { x: hx, y: hy, r: 118, t0, delay: im, f: 0.45, big: 1 });
            [-0.42, 0, 0.42].forEach((d) => { for (let i = 1; i <= 6; i++) hz(s, { x: hx + cos(a + d) * (80 + i * 50), y: hy + sin(a + d) * (80 + i * 50), r: 32, t0: t0 + 260 + i * 80, delay: im - 160, f: 0.26, crack: 1 }); });
        },
        breath(o, s, c) {
            const b = feet(o), x = b.x + s.face * 105, y = b.y - 10; let a = Math.atan2(c.ty - y, c.tx - x); const lim = 0.75, m = s.face < 0 ? Math.PI : 0; let d = ((a - m + Math.PI * 3) % (Math.PI * 2)) - Math.PI; d = Math.max(-lim, Math.min(lim, d)); a = m + d; c.a = a;
            hz(s, { cone: 1, x, y, a, w: 0.42, r: 400, t0: c.t0, delay: c.ms * 0.48, dur: c.ms * 0.4, every: 280, f: 0.13 });
            [0.45, 0.7, 0.92].forEach((k, i) => hz(s, { x: x + cos(a + (i - 1) * 0.2) * 380 * k, y: y + sin(a + (i - 1) * 0.2) * 380 * k, r: 46 + i * 6, t0: c.t0 + c.ms * 0.62, delay: 300, dur: 5000, f: 0.09, every: 500 }));
        },
        flap(o, s, c) { const b = feet(o); hz(s, { x: b.x, y: b.y, r: 330, r0: 165, t0: c.t0 + c.ms * 0.3, delay: c.ms * 0.49, f: 0.4 }); },
        rain(o, s, c) { for (let i = 0; i < 9; i++) { const h1 = hash(c.seed + i * 17), h2 = hash(c.seed + i * 31 + 5), a = h1 * 6.283, r = i ? 40 + h2 * 210 : 0; hz(s, { x: c.tx + cos(a) * r, y: c.ty + sin(a) * r, r: 48, t0: c.t0 + 500 + i * 130, delay: 1050, f: 0.2, fall: 1 }); } }
    };
    function begin(o, s, kind, seed) {
        const t = targetOf(o) || player, c = s.cast = { k: kind, t0: now(), ms: ATK[kind].ms, seed, tx: t.x, ty: t.y + 4, x: o.x, y: o.y, done: {} }, b = feet(o); s.face = c.tx < b.x ? -1 : 1; CAST[kind](o, s, c);
        for (const h of s.haz) if (h.fall && !h.m) { h.m = 1; meteor(h); }
        if (kind === 'rain') { F.shakeAt(b.x, b.y, 6, 900); snd('thunder'); }
    }
    const snd = (k) => { try { if (window.Sfx) Sfx.play(k); } catch (e) { } };
    const say = (t) => { try { if (window.Lore && Lore.scene) Lore.scene(LORE.name, t); } catch (e) { } };
    const once = (c, k, f, u) => { if (u >= f && !c.done[k]) { c.done[k] = 1; return true; } return false; };

    /* ---------- o que se vê e ouve durante o golpe ---------- */
    const WIND = ['#ffffff', '#f2ead8', '#d9c7a0', '#96805c'], R = Math.random;
    function castFx(o, s, c, u) {
        const b = feet(o);
        if (c.k === 'slam') {
            if (once(c, 'g', 0.3, u)) for (let i = 0; i < 4; i++) F.F.after(i * 90, () => F.F.dust(b.x + (R() - 0.5) * 120, b.y, { n: 6, sp: 70, s: 3 }));   // o peso vai para trás e o chão range
            if (once(c, 'i', 0.545, u)) { const x = b.x + s.face * HAND, y = b.y + 4; F.F.mark('crater', x, y, 86, { ms: 9000 }); F.F.mark('crack', x, y, 130, { ms: 9000 }); F.F.light(x, y - 20, 300, 'fire', 700, 1); F.F.flash(x, y - 6, 46, 'fire'); F.F.wave(x, y, 190, 'fire', { th: 6, ms: 460 }); F.F.after(90, () => F.F.wave(x, y, 230, 'dust', { th: 5, ms: 620 })); F.F.rock(x, y, { n: 26, sp: 230, s: 5 }); F.F.dust(x, y, { n: 26, sp: 270, s: 5 }); F.F.ember(x, y, { n: 26, sp: 170, up: 2 }); F.shakeAt(x, y, 9, 620); snd('hit'); lava(x, y, c.a); }
        }
        if (c.k === 'breath') {
            if (once(c, 'g', 0.06, u)) {   // puxa o ar: as brasas em volta correm para a boca e o peito acende
                F.F.over(c.ms * 0.36, () => { const m = mouth(o, s, 'breath', 0.3); for (let k = 0; k < 2; k++) { const a = R() * 6.283, d = 80 + R() * 90, l = 0.42; F.F.part(R() < 0.5 ? 's' : 'p', m.x + cos(a) * d, b.y, { z: b.y - m.y + sin(a) * d * 0.7, vx: -cos(a) * d / l, vz: -sin(a) * d * 0.7 / l, len: 0.05, r: 2, life: l, rm: FIRE }); } }, null, 1);
                F.F.after(c.ms * 0.16, () => F.F.light(b.x + s.face * 50, b.y - 170, 220, 'fire', c.ms * 0.8, 1));
            }
            if (once(c, 'i', 0.49, u)) { const m = mouth(o, s, 'breath', 0.6), z = b.y - m.y - 10; F.F.flash(m.x + s.face * 14, m.y, 34, 'fire'); jet(m.x, b.y - 10, c.a, 370, z, c.ms * 0.37); F.shakeAt(b.x, b.y, 5, c.ms * 0.4); snd('fire'); }
            if (once(c, 'e', 0.9, u)) { const m = mouth(o, s, 'breath', 0.9); F.F.smoke(m.x, b.y, { n: 7, r: 10, z: b.y - m.y, s: 4 }); }
        }
        if (c.k === 'flap') [0.14, 0.473, 0.806].forEach((q, i) => { if (once(c, 'b' + i, q, u)) { gust(b.x, b.y, i, s.face); F.shakeAt(b.x, b.y, 3 + i * 2.5, 320); snd('swing'); const d = Math.hypot(player.x - b.x, player.y - b.y); if (d < 330 && d > 40 && player.stats.hp > 0) push(b.x, b.y, 38); } });
        if (c.k === 'rain' && once(c, 'i', 0.545, u)) { const x = b.x + s.face * HAND; F.F.wave(x, b.y, 260, 'fire', { th: 5, ms: 560 }); F.F.mark('crack', x, b.y, 110, { ms: 8000 }); F.F.rock(x, b.y, { n: 16, sp: 190, s: 4 }); F.F.ember(x, b.y, { n: 40, sp: 230, up: 3, life: 1.4 }); F.shakeAt(x, b.y, 8, 700); }
    }
    /* o fogo de baixo aparece nas três rachaduras: corre até a ponta, brilha e apaga */
    function lava(x, y, a) {
        const L = [-0.42, 0, 0.42].map((d) => { const p = []; for (let i = 0; i <= 19; i++) { const q = 30 + i * 18, j = i ? (R() - 0.5) * 24 : 0, k = a + d; p.push([x + cos(k) * q - sin(k) * j, y + sin(k) * q + cos(k) * j]); } return p; }), C = F.F.ramp('fire');
        F.F.floor(2600, (g, u) => { const n = Math.min(19, Math.floor(u * 2600 / 34)), h = u < 0.35 ? 0 : (u - 0.35) / 0.65; for (const [w, c0] of [[5, 5], [3, 3], [1, 0]]) { if (h > 0.75 && w === 5) continue; g.globalAlpha = Math.ceil((1 - h) * 5) / 5; for (const p of L) for (let i = 1; i <= n; i++) F.F.pline(g, p[i - 1], p[i], C[Math.min(5, c0 + Math.floor(h * 4))], w); } });
        for (let i = 1; i < 19; i += 2) F.F.after(i * 34, () => L.forEach((p) => { F.F.fire(p[i][0], p[i][1], { n: 3, r: 8, s: 3, up: 1.3 }); F.F.ember(p[i][0], p[i][1], { n: 2, sp: 50, up: 1.6 }); }));
    }
    /* batida de asa: riscos de vento e uma parede de poeira. A terceira é a que fere */
    function gust(x, y, i, face) {
        const big = i === 2, n = F.F.few(big ? 60 : 34); F.F.wave(x, y, 330, big ? WIND : 'dust', { th: big ? 7 : 4, ms: 560, r0: 60 }); if (big) F.F.after(70, () => F.F.wave(x, y, 330, WIND, { th: 3, ms: 640, r0: 90 }));
        for (let k = 0; k < n; k++) { const a = R() * 6.283, d = 60 + R() * 60, sp = (big ? 620 : 470) * (0.7 + R() * 0.5); F.F.part('s', x + cos(a) * d, y + sin(a) * d * 0.7, { z: 4 + R() * 70, vx: cos(a) * sp, vy: sin(a) * sp * 0.75, dr: 1.6, len: 0.07 + R() * 0.05, life: 0.35 + R() * 0.3, rm: WIND }); }
        F.F.dust(x, y, { n: big ? 34 : 20, sp: big ? 430 : 330, s: big ? 6 : 4 }); F.F.dust(x - face * 70, y, { n: 12, sp: 240, s: 5 }); if (big) F.F.rock(x, y, { n: 14, sp: 260, s: 3 });
    }
    /* rasgo da garra: três riscos acompanham a mão, de trás da cabeça até embaixo */
    function slash(o, s) {
        const b = feet(o), hot = raging(o), C = hot ? FIRE : ['#ffffff', '#ffe9c0', '#ffb068', '#d8482a', '#7a1a1c'];
        F.F.stand(b.y + 40, 330, (g, u) => {
            const e = Math.max(0, Math.min(1, (u - 0.12) / 0.5)), hd = -1.15 + e * e * (3 - 2 * e) * 2.5, tl = -1.15 + Math.max(0, (u - 0.36) / 0.64) * 2.5; if (hd - tl < 0.03) return;
            for (let k = 0; k < 3; k++) { let p = null; const rx = 118 + k * 17, ry = 98 + k * 15; for (let i = 0; i <= 22; i++) { const v = i / 22, a = tl + (hd - tl) * v, q = [b.x + s.face * (34 + cos(a) * rx), b.y - 168 + sin(a) * ry]; if (p) { F.F.pline(g, p, q, C[v > 0.7 ? 1 : v > 0.35 ? 2 : 3], v > 0.25 ? 3 : 2); if (v > 0.45) F.F.pline(g, p, q, C[0], 1); } p = q; } }
        });
        F.F.after(90, () => { const x = b.x + s.face * 150; F.F.spark(x, b.y, { n: 12, z: 70, a: s.face > 0 ? 0.5 : 2.64, w: 0.8, c: hot ? 'fire' : 'spark' }); F.F.dust(x, b.y, { n: 8, sp: 90, s: 3 }); F.shakeAt(x, b.y, 3, 160); }); snd('swing');
    }
    /* jato de fogo: sai da boca, no alto, e bate no chão na frente dele. Miolo branco, chama grossa em volta e labaredas onde encosta */
    function jet(x, y, a, r, z, ms) {
        let acc = 0; F.F.light(x + cos(a) * r * 0.5, y + sin(a) * r * 0.5, r * 1.3, 'fire', ms + 300, 1); const CORE = ['#fffbe0', '#fff0a0', '#ffd860', '#ffb02a', '#f0601a'];
        F.F.over(ms, (u, dt) => {
            acc += dt * F.F.few(330); if (R() < 0.8) F.F.fire(x + cos(a) * 14, y, { n: 3, r: 9, z: z - 8, s: 4, up: 0.2, vx: cos(a) * 150, vy: sin(a) * 90, c: FIRE, life: 0.6 });
            while (acc > 1) {
                acc--; const core = R() < 0.35, q = a + (R() + R() - 1) * (core ? 0.16 : 0.42), life = 0.42 + R() * 0.26, sp = r / life * (0.72 + R() * 0.36);
                F.F.part('b', x, y + sin(a) * 8, { z, vx: cos(q) * sp, vy: sin(q) * sp, vz: -z / life * (0.75 + R() * 0.4), r: core ? 3 : 4, r1: core ? 4 + R() * 3 : 7 + R() * 7, grow: 1, life, rm: core ? CORE : FIRE, dr: 0.35 });
                if (R() < 0.25) F.F.part('p', x, y, { z, vx: cos(q) * sp * 1.1, vy: sin(q) * sp * 1.1, vz: -z * 0.6 + R() * 50, g: 60, r: 2, life: 0.7, rm: FIRE, flick: 1 });
            }
            if (u > 0.2 && R() < 0.5) { const q = a + (R() - 0.5) * 0.7, d = r * (0.45 + R() * 0.55); F.F.fire(x + cos(q) * d, y + sin(q) * d, { n: 3, r: 14, s: 4, up: 1.6 }); }
        }, null, 1);
        for (let i = 0; i < 9; i++) F.F.after(200 + i * 100, () => { const q = a + (R() - 0.5) * 0.7, d = r * (0.35 + R() * 0.65); F.F.mark('burn', x + cos(q) * d, y + sin(q) * d, 22 + R() * 22, { ms: 5200 }); });
        F.F.after(ms, () => F.F.smoke(x + cos(a) * r * 0.65, y + sin(a) * r * 0.65, { n: 9, r: r * 0.3, s: 6 }));
    }
    /* brasa do sol: cai do alto deixando rastro e estoura no chão */
    function meteor(h) {
        const ms = 520, dx = 90; F.F.after(Math.max(0, h.t0 + h.delay - ms - now()), () => { F.F.light(h.x, h.y, 150, 'fire', ms + 200, 0.8); F.F.over(ms, (u) => { const v = 1 - u, X = h.x + dx * v, z = 470 * v; F.F.part('b', X, h.y, { z, r: 7, r1: 2, life: 0.09, rm: ['#fffbe0', '#ffe680'] }); F.F.part('b', X + 4, h.y, { z: z + 10, vx: 20, vz: 40, r: 6, r1: 0.5, life: 0.34, rm: FIRE }); if (R() < 0.6) F.F.part('p', X, h.y, { z, vx: (R() - 0.5) * 70, vz: 40 * R(), g: 60, r: 2, life: 0.6, rm: FIRE, flick: 1 }); }, null, 1); });
    }
    const mouth = (o, s, mode, f) => { const r = P.frame(mode, f, raging(o), DEF.c1), b = feet(o); return { x: b.x + s.face * r.mx * U, y: b.y + r.my * U }; };

    function hazTick(o, s, t) {
        const px = player.x, py = player.y + 4;
        for (let i = s.haz.length - 1; i >= 0; i--) {
            const h = s.haz[i], a = t - h.t0; if (a < h.delay) continue; const dx = px - h.x, dy = py - h.y, d = Math.hypot(dx, dy); let on;
            if (h.cone) { let q = ((Math.atan2(dy, dx) - h.a + Math.PI * 5) % (Math.PI * 2)) - Math.PI; on = d < h.r + 5 && (Math.abs(q) < h.w || d < 30); } else on = d < h.r + 5 && d > h.r0 - 4;
            if (!h.done) { h.done = 1; h.tk = t; if (h.crack) { F.F.mark('crack', h.x, h.y, 34, { ms: 6500 }); F.F.rock(h.x, h.y, { n: 4, sp: 90 }); F.F.fire(h.x, h.y, { n: 4, r: 14, c: FIRE }); } if (h.fall) { F.F.boom(h.x, h.y, 54, { shake: 4 }); F.F.wave(h.x, h.y, 74, 'spark', { th: 2, ms: 300 }); } if (on) hurt(o, h.f); }
            else if (h.dur && on && t - h.tk > (h.every || 500)) { h.tk = t; hurt(o, h.f); }
            if (h.dur && !h.cone && h.done && R() < 0.22 * Fps.k) { const q = R() * 6.283, e = Math.sqrt(R()) * h.r * 0.8; F.F.fire(h.x + cos(q) * e, h.y + sin(q) * e, { n: 2, r: 5, s: 3, up: 1.2 }); }
            if (a > h.delay + (h.dur || 330)) s.haz.splice(i, 1);
        }
    }

    /* ---------- a luta, uma vez por quadro ---------- */
    let boss = null;
    function tick() {
        boss = null; if (typeof gameMaps === 'undefined' || !gameMaps || !currentMap || !gameMaps[currentMap] || !player || !player.stats) return bar(null);
        for (const o of gameMaps[currentMap].entities || []) if (isU(o)) { boss = o; break; } if (!boss) return bar(null);
        const o = boss, s = st(o), t = now(), alive = o.active !== false && o.hp > 0, b = feet(o);
        if (!alive) { if (!s.dead) { s.dead = t; s.haz.length = 0; s.cast = null; if (s.met) { fall(o, s); say(LORE.fall); } } return bar(null); } if (s.dead) { s.dead = 0; s.met = 0; s.rage = 0; }
        const near = Math.hypot(player.x - b.x, player.y - b.y) < 760, tgt = targetOf(o); bar(near && (tgt || s.met) ? o : null);
        if (tgt && near && !s.met) { s.met = 1; s.slot = Math.floor(t / SLOT) + 1; say(LORE.wake); F.shakeAt(b.x, b.y, 6, 700); snd('thunder'); }
        if (raging(o) && !s.rage && s.met) { s.rage = 1; say(LORE.rage); F.F.boom(b.x, b.y - 30, 150, { shake: 9, mark: 'crack' }); }
        hazTick(o, s, t);   // antes dos golpes: quem o dano pega é decidido onde o jogador está, não aonde a batida de asa deste mesmo quadro ainda vai jogá-lo
        if (s.cast) {
            const c = s.cast, u = (t - c.t0) / c.ms; if (u >= 1) { s.cast = null; s.x = o.x; s.y = o.y; } else { if (isOfflineMode || isMapHost) { o.x = c.x; o.y = c.y; } o.attackCooldown = Math.max(o.attackCooldown || 0, 24); castFx(o, s, c, u); }   // parado enquanto golpeia
        } else if (tgt && near && player.stats.hp > 0) {
            const n = Math.floor(t / SLOT); if (n > s.slot) { s.slot = n; if (s.rage || n % 2 === 0) { const L = s.rage ? ['slam', 'breath', 'flap', 'rain'] : ['slam', 'breath', 'flap'], seed = idn(o) ^ n; let k = Math.floor(hash(seed) * L.length); if (L[k] === s.last) k = (k + 1) % L.length; s.last = L[k]; begin(o, s, L[k], seed); } }
        }
        if (s.rage && near && R() < 0.3 * Fps.k) F.F.ember(b.x + s.face * (R() * 90 - 50), b.y, { n: 1, sp: 26, z: 60 + R() * 130, up: 1, g: -20, life: 1.3 });   // com raiva, solta brasa pelas placas
    }

    /* ---------- desenho ---------- */
    function pose(o, s) {
        const T1 = performance.now() / 1000, t = now(), n = A.steps ? 1 : 1, dx = o.x - s.x, dy = o.y - s.y, dist = Math.hypot(dx, dy), dt = Math.min(200, t - s.t) / 1000; s.t = t; s.x = o.x; s.y = o.y; const sp = dt > 0 ? dist / dt : 0; if (dt > 0 && dist < 60) s.mv += ((sp > 6 ? 1 : 0) - s.mv) * Math.min(1, dt * 8); if (dist < 60) s.gt = (s.gt + dist / 84) % 1;
        if (s.cast) { const u = Math.min(0.999, (t - s.cast.t0) / s.cast.ms), k = ATK[s.cast.k].pose || s.cast.k; return [k, k === 'flap' ? (u * 3) % 1 : u]; }
        const tg = targetOf(o), cx = o.x + (o.w || DEF.w) / 2, cd = o.attackCooldown || 0; if (tg && Math.abs(tg.x - cx) > 24) s.face = tg.x < cx ? -1 : 1; else if (!tg && Math.abs(dx) > 0.1) s.face = dx < 0 ? -1 : 1;
        if (cd > s.lcd + 5 && cd >= 60) { s.hit = t; slash(o, s); } s.lcd = cd; if (s.hit && t - s.hit < 660) return ['claw', 0.43 + (t - s.hit) / 660 * 0.56]; s.hit = 0;
        if (tg && cd <= 24 && Math.hypot(tg.x - cx, tg.y - o.y - (o.h || DEF.h) / 2) < DEF.reach + 14 && (cd > 0 || s.mv < 0.5)) return ['claw', (24 - cd) / 24 * 0.42];
        return s.mv > 0.35 ? ['walk', s.gt] : ['idle', (T1 * 0.45) % 1];
    }
    function blit(ctx, r, x, y, flip, hurtA) {
        const w = r.cv.width * U, h = r.cv.height * U, pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1); ctx.drawImage(r.cv, -r.fx * U, -r.fy * U, w, h);
        if (hurtA > 0.25) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.5, hurtA * 0.5); ctx.drawImage(r.cv, -r.fx * U, -r.fy * U, w, h); } ctx.restore(); ctx.imageSmoothingEnabled = pre;
    }
    const dc = A.drawCreature, ct = A.creatureTop, cs = A.creatureSprites;
    A.drawCreature = function (ctx, o, def, tx, ty) {
        if (!isU(o)) return dc.apply(this, arguments); if (!(o.hp > 0)) return;   // caído: quem desenha é fall()
        const s = st(o), a = A.stepState(o, tx, ty), [m, f] = pose(o, s), b = feet(o), r = P.frame(m, f, raging(o), (def && def.c1) || DEF.c1), low = m === 'slam' && f > 0.52 && f < 0.84;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(b.x + s.face * (low ? 62 : 4), b.y - 2, low ? 190 : 138, low ? 24 : 21, 0, 0, 6.283); ctx.fill();
        blit(ctx, r, b.x, b.y, s.face < 0, a.hurt);
    };
    A.creatureTop = function (o) { return isU(o) ? o.y + (o.h || DEF.h) - 392 : ct.apply(this, arguments); };
    if (cs) A.creatureSprites = function (o, def) {   // quadros da luta preparados aos poucos (warm.js), para o primeiro golpe não engasgar
        if (!isU(o)) return cs.apply(this, arguments); const list = [], c = (def && def.c1) || DEF.c1; for (const m of ['idle', 'walk', 'claw', 'slam', 'breath', 'flap']) for (let i = 0; i < P.N[m]; i++) list.push(() => P.frame(m, i / P.N[m], false, c)); for (const m of ['idle', 'walk', 'claw', 'slam', 'breath', 'flap']) for (let i = 0; i < P.N[m]; i++) list.push(() => P.frame(m, i / P.N[m], true, c));
        return { key: 'umb|' + c, now: 1, list };
    };
    /* a queda: ajoelha, o chão racha e ele afunda de volta */
    function fall(o, s) {
        const b = feet(o), face = s.face; F.F.mark('crack', b.x, b.y, 190, { ms: 12000 }); F.F.mark('crater', b.x, b.y, 130, { ms: 12000 }); F.shakeAt(b.x, b.y, 9, 2400); snd('thunder');
        for (let i = 0; i < 9; i++) F.F.after(i * 260, () => { F.F.rock(b.x + (Math.random() - 0.5) * 220, b.y, { n: 7, sp: 130, s: 4 }); F.F.dust(b.x, b.y, { n: 12, sp: 190, s: 4 }); });
        const q = F.F.stand(b.y, 2600, (ctx, u) => { const r = P.frame('slam', u < 0.18 ? 0.5 + u * 1.2 : 0.7, false, DEF.c1), d = Math.max(0, (u - 0.22) / 0.78), y = Math.round(d * d * 380); ctx.beginPath(); ctx.rect(b.x - 420, b.y - 620, 840, 626); ctx.clip(); ctx.globalAlpha = 1; blit(ctx, r, b.x + (u > 0.2 ? Math.round(sin(u * 90) * 2) : 0), b.y + y, face < 0, u < 0.05 ? 1 : 0); }); q.y = b.y;
    }
    /* avisos no chão: por baixo de todo mundo */
    const dg = F.drawGround;
    F.drawGround = function (g, V) {
        dg.apply(this, arguments); if (!boss) return; const s = st(boss), t = now(); if (!s.haz.length) return; g.save(); try {
            const circ = s.haz.filter((h) => !h.cone); if (circ.length && window.RiftArt) RiftArt.hazards(g, circ, t, '#ff7a1a');
            for (const h of s.haz) if (h.cone) { const e = t - h.t0; if (e < 0 || e > h.delay + 80) continue; const k = Math.min(1, e / h.delay), w = (r, c) => { g.beginPath(); g.moveTo(h.x, h.y); g.arc(h.x, h.y, r, h.a - h.w, h.a + h.w); g.closePath(); g.fillStyle = c; g.fill(); }; w(h.r, 'rgba(255,40,60,.16)'); w(h.r * k, 'rgba(255,122,26,.32)'); g.lineWidth = 2; g.strokeStyle = k > 0.75 && Math.floor(e / 70) % 2 ? '#fff' : 'rgba(255,110,80,.95)'; g.beginPath(); g.moveTo(h.x, h.y); g.arc(h.x, h.y, h.r, h.a - h.w, h.a + h.w); g.closePath(); g.stroke(); }
        } catch (e) { console.error('[umbragor]', e); } g.restore();
    };
    /* barra de vida embaixo, em cima da vida do jogador (no alto ela tapava a cara dele), com o risco onde ele perde o controle */
    let el = null;
    function bar(o) {
        if (!o) { if (el && el.style.display !== 'none') el.style.display = 'none'; return; }
        if (!el) { const c = document.createElement('style'); c.textContent = '#umb-bar{position:absolute;left:50%;bottom:98px;transform:translateX(-50%);width:min(400px,62%);z-index:54;text-align:center;color:#ffe2b0;font:700 14px/1.5 "Palatino Linotype",Georgia,serif;text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none}html.touch #umb-bar{top:48px;bottom:auto;font-size:11px}#umb-bar div{position:relative;height:12px;background:#1c0a0a;border:2px solid #0c0404;outline:1px solid #c9912e;overflow:hidden}#umb-bar i{display:block;height:100%;background:linear-gradient(#ff7a3a,#a01818);transform-origin:0 0;transition:transform .15s}#umb-bar u{position:absolute;left:40%;top:0;bottom:0;width:2px;background:#ffd98a}'; document.head.appendChild(c); el = document.createElement('div'); el.id = 'umb-bar'; el.innerHTML = '<b></b><div><i></i><u></u></div>'; (document.getElementById('game-container') || document.body).appendChild(el); el.firstChild.textContent = DEF.name; }
        if (el.style.display !== 'block') el.style.display = 'block'; const k = Math.max(0, Math.min(1, o.hp / o.maxHp)).toFixed(4); if (el._k !== k) { el._k = k; el.querySelector('i').style.transform = 'scaleX(' + k + ')'; }
    }
    const fr = F.frame; F.frame = function () { const r = fr.apply(this, arguments); try { tick(); } catch (e) { console.error('[umbragor]', e); } return r; };

    /* register(): põe a ficha no catálogo da memória. make(x, y): a criatura com os pés em x, y. Ninguém chama os dois hoje. */
    window.Umbragor = { KEY, DEF, LORE, ATK, RAGE, register: () => (npcDB[KEY] = Object.assign({}, DEF)), make: (x, y, id) => ({ id: id || 'umbragor', type: 'enemy', dbKey: KEY, name: DEF.name, x: Math.round(x - DEF.w / 2), y: Math.round(y - DEF.h), w: DEF.w, h: DEF.h, hp: HP, maxHp: HP, attackCooldown: 0, active: true }), _cast: (o, k) => begin(o, st(o), k, 7), _state: st };
})();
