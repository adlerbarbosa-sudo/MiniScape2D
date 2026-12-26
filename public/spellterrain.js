/* MiniScape 2D — TERRENO DESTRUTÍVEL pelas magias fortes (window.SpellTerrain).
   Uma explosão abre uma cratera, derruba árvores, racha minérios e quebra pedras, cercas, barris e casas. Segundos depois as marcas
   esmaecem e tudo se remonta no lugar.
   • ONDE: só ao ar livre e em masmorras. Cidade, casa de jogador e castelo são protegidos (canHere): lá nada quebra e as magias que destroem nem saem.
   • ÁRVORE e MINÉRIO: ficam esgotados como se alguém tivesse cortado/minerado e voltam no MESMO tempo (depleteNode, index.html); os outros jogadores
     veem pelo aviso de recurso esgotado que já existe (drops.js). Chance pequena de cair 1 unidade no chão, sem XP: quem corta ou minera ganha muito mais.
   • O RESTO (pedra, cerca, casa...) é só visual: a colisão continua, nada é apagado do mapa e nada disso vai para o mundo salvo.
   API: canHere() · whyNot() · blast(x, y, r, { power: 1..3, el, own, mark, soil }) · dropChance(entidade) · ground/draw/queue/tick (chamados pelo draw() do jogo)
   power 1 = árvores e enfeites · 2 = também minérios e casas · 3 = igual ao 2, com cratera mais funda. own:false = magia de outro jogador (só o visual). */
(function () {
    'use strict';
    const A = window.SpellArt; if (!A) return;
    const TAU = Math.PI * 2, U = 2, now = () => performance.now(), rnd = () => Math.random();
    const LIFE = 10000, REB = 2400, MARK = 12500, FADE = 3500, FALL = 620;   // quebrado, remontagem, marca no chão, esmaecer, queda da árvore (ms)
    const low = () => !!(window.Quality && Quality.level === 0);
    const isRock = (o) => typeof o.type === 'string' && o.type.indexOf('rock') === 0;
    const isNode = (o) => o.type === 'tree' || isRock(o);
    const WOOD = 'wood', STONE = 'stone', LEAF = 'leaf', ICE = 'ice', FLAT = 'flat';
    const BREAK = { barrel: WOOD, crates: WOOD, haystack: LEAF, lamp: WOOD, sign: WOOD, fence_h: WOOD, fence_v: WOOD, bush: LEAF, stump: WOOD, statue: STONE, gravestone: STONE, banner: WOOD, cart: WOOD, crystal: ICE, palm: WOOD, deadtree: WOOD, cactus: LEAF, icespire: ICE, boulder: STONE, pillar: STONE, reeds: LEAF, netrack: WOOD, ruinarch: STONE, well: STONE, fountain: STONE, boat: WOOD, hedge: LEAF, woodpile: WOOD, scarecrow: WOOD, planter: STONE, flowerbed: STONE, noticeboard: WOOD, tavtable: WOOD, clothesline: WOOD, bunting: WOOD, flagpole: WOOD, flowerarch: WOOD,
        flowers: FLAT, mushrooms: FLAT, bones: FLAT, campfire: FLAT, veggies: FLAT };
    const TONE = { wood: 'earth', stone: 'metal', leaf: 'nature', ice: 'ice', flat: 'nature' };

    let mapId = null, marks = [], falls = [], jobs = [], watch = [], bits = []; const broken = new Map(), grow = new Map();   // tudo local, por mapa
    const cur = () => (typeof gameMaps !== 'undefined' && gameMaps[currentMap]) || null;
    function sync() { if (mapId === currentMap) return; mapId = currentMap; marks = []; falls = []; jobs = []; watch = []; bits = []; broken.clear(); grow.clear(); }

    /* ============================ ONDE PODE ============================ */
    function whyNot(id) {
        id = id || currentMap; const m = gameMaps[id]; if (!m) return 'Aqui não.';
        if (/^castelo/.test(id) || m.env === 'castle') return 'Dentro do castelo, não! Essa magia destruiria tudo.';
        if (/^casa(_|$)/.test(id) || m.env === 'home' || m.indoor) return 'Dentro de casa, não! Essa magia destruiria tudo.';
        if ((window.Towns && Towns.H && Object.prototype.hasOwnProperty.call(Towns.H, id)) || m.c9 > 0) return 'Magia forte demais para a cidade. Use fora dos muros.';
        return '';
    }
    const canHere = (id) => !whyNot(id);

    /* ============================ RECURSOS ============================ */
    const levelOf = (o) => { try { if (o.type === 'tree') return Progress.treeOf(o).lvl || 1; const r = Econ.ROCKS[o.type]; return r ? r.lvl || 1 : 1; } catch (e) { return 1; } };
    const itemOf = (o) => { try { if (o.type === 'tree') return Progress.treeOf(o).log; const r = Content.ROCKS[o.type]; return r ? r.ore : null; } catch (e) { return null; } };
    const dropChance = (o) => Math.max(0.02, 0.1 - levelOf(o) * 0.001);   // 10% na árvore comum, 2,5% na mágica; quem corta leva o recurso inteiro
    function takeNode(o, own, budget) {
        if (!o.active) return false;
        if (own) {
            const it = itemOf(o), m = cur();
            if (it && m && budget && budget.n > 0 && rnd() < dropChance(o) && typeof itemDB !== 'undefined' && itemDB[it]) { budget.n--; m.entities.push({ id: newEntId(), type: 'ground_item', item: it, qty: 1, x: o.x + (o.w || 30) / 2 - 10 + (rnd() - 0.5) * 20, y: o.y + (o.h || 30) - 12, w: 20, h: 20, active: true, life: 3000 }); }
            try { if (player.actionTarget === o) player.isPerformingAction = false; } catch (e) { }
            depleteNode(o);
        }
        return true;
    }

    /* ============================ EXPLOSÃO NO TERRENO ============================ */
    const soilOf = (m) => { const id = (m && m.id) || currentMap, c = (m && m.color) || '#4a6b2d', n = parseInt(c.slice(1), 16) || 0, r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255, l = (r + g + b) / 3; if (l > 195 && b >= r) return 'neve'; if (l > 120 && r > b + 30) return 'areia'; if (/vulc|cratera|cinza|ninho/.test(id) || (l < 60 && r > b)) return 'cinza'; if (Math.max(r, g, b) - Math.min(r, g, b) < 22) return 'pedra'; return 'terra'; };
    function mark(x, y, r, o) {   // marca no chão, sem quebrar nada (as magias fracas usam só isto)
        sync(); const m = cur(); if (!m) return null; o = o || {};
        if (window.Art && Art.isWater && Art.isWater(m, x, y)) return null; if (window.Art && Art.isDeck && Art.isDeck(m, x, y)) return null;
        const k = { kind: o.kind || 'scorch', x, y, r, t0: now() + (o.delay || 0), life: o.life || 6000, fade: o.fade || 2200, seed: (rnd() * 4) | 0, soil: o.soil || soilOf(m), el: o.el || null };
        marks.push(k); const mx = low() ? 10 : 26; if (marks.length > mx) marks.splice(0, marks.length - mx); return k;
    }
    function blast(x, y, r, o) {
        sync(); o = o || {}; const m = cur(); if (!m || !canHere()) return { trees: 0, rocks: 0, decor: 0 };
        const pw = Math.max(1, Math.min(3, o.power || 1)), own = o.own !== false, t = now() + (o.delay || 0), el = o.el || 'earth', out = { trees: 0, rocks: 0, decor: 0 }, ents = m.entities || [], list = [], budget = o.budget || { n: 2 };
        if (o.mark !== false) { const kind = o.mark || (el === 'ice' ? 'frost' : el === 'wind' ? 'cracks' : 'crater'); mark(x, y, kind === 'crater' ? Math.min(r * (0.5 + pw * 0.08), 150) : r * 0.9, { kind, el, life: MARK - FADE, fade: FADE, soil: o.soil, delay: o.delay }); }
        let doors = null;
        for (let i = 0; i < ents.length; i++) {
            const e = ents[i]; if (!e || e.active === false || !e.type) continue; const w = e.w || 30, h = e.h || 30, cx = e.x + w / 2, by = e.y + h; if (cx < x - r - w || cx > x + r + w || by < y - r - h || by > y + r + h) continue;
            const node = isNode(e), house = e.type === 'house', kind = e.type === 'decor' ? BREAK[e.kind] : null; if (!node && !house && !kind) continue; if (e.ascend || broken.has(e.id)) continue;
            if ((isRock(e) || house) && pw < 2) continue;
            const dx = Math.max(0, Math.abs(cx - x) - (house ? w / 2 : w * 0.2)), dy = Math.max(0, Math.abs(by - 6 - y) - (house ? h * 0.4 : 0)) * 1.35, d = Math.hypot(dx, dy); if (d > r * (node ? 0.92 : 1)) continue;
            if (house) { if (!doors) doors = ents.filter((q) => q && (q.type === 'portal' || q.type === 'house_door' || q.type === 'npc' || q.type === 'bank')); if (doors.some((q) => q.x + (q.w || 30) > e.x - 10 && q.x < e.x + w + 10 && q.y + (q.h || 30) > e.y && q.y < by + 30)) continue; }   // entrada de masmorra ou morador colado: não quebra
            list.push({ e, d, kind: node ? 'node' : house ? 'house' : kind });
        }
        list.sort((a, b) => a.d - b.d); const cap = low() ? 14 : 34; if (list.length > cap) list.length = cap;
        for (const q of list) {
            const at = t + 40 + q.d / r * 260;
            if (q.kind === 'node') { if (own) jobs.push({ at, e: q.e, x, y, el, budget }); else watch.push({ id: q.e.id, x, y, el, until: t + 6000 }); if (q.e.type === 'tree') out.trees++; else out.rocks++; }
            else { broken.set(q.e.id, { t0: at, kind: q.kind, el, seed: (rnd() * 97) | 0, side: q.e.x + (q.e.w || 30) / 2 < x ? -1 : 1, hit: false, reb: false }); out.decor++; }
        }
        return out;
    }
    function felled(e, x, y, el) {   // o recurso acabou de cair por causa da magia: só a animação
        const w = e.w || 30, h = e.h || 30, cx = e.x + w / 2, by = e.y + h;
        if (e.type === 'tree') { if (falls.length > 16) falls.shift(); falls.push({ e: Object.assign({}, e, { active: true, _ns: true }), t0: now(), dir: cx >= x ? 1 : -1, el, cx, by, dust: false }); chunks(cx, by - 14, 'earth', 5, 1.6); }
        else { chunks(cx, by - h * 0.4, 'metal', low() ? 5 : 12, 2.3); dust(cx, by - 4, w * 0.5, 4); }
        grow.set(e.id, { e, t0: 0 });
    }

    /* ---------- lascas e poeira (quadradinhos que pulam e assentam no chão) ---------- */
    function chunks(x, y, el, n, sp) { const mx = low() ? 50 : 170; if (low()) n = Math.ceil(n / 2); const P = A.PAL[el] || A.PAL.earth; for (let i = 0; i < n && bits.length < mx; i++) { const a = rnd() * TAU, s = (0.5 + rnd()) * (sp || 1.6); bits.push({ x: x + (rnd() - 0.5) * 12, y, z: 4 + rnd() * 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5, vz: 1.6 + rnd() * 2.4 * (sp || 1.6) * 0.6, c: P[2 + ((rnd() * 4) | 0)], s: rnd() < 0.35 ? 6 : 4, l: 46 + rnd() * 34, soft: false }); } }
    function dust(x, y, w, n) { const mx = low() ? 50 : 170; for (let i = 0; i < n && bits.length < mx; i++) bits.push({ x: x + (rnd() - 0.5) * 2 * w, y: y + (rnd() - 0.5) * 8, z: 2, vx: (rnd() - 0.5) * 1.1, vy: 0, vz: 0.25 + rnd() * 0.3, c: rnd() < 0.5 ? '#c9b898' : '#a8957a', s: 6 + ((rnd() * 3) | 0) * 2, l: 24 + rnd() * 18, soft: true }); }
    let lastT = 0;
    function tick() {   // 1x por quadro desenhado
        sync(); const t = now(), k = Math.min(3, (t - (lastT || t)) / 16.7); lastT = t;
        for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; if (t < j.at) continue; jobs.splice(i, 1); if (takeNode(j.e, true, j.budget)) felled(j.e, j.x, j.y, j.el); }
        if (watch.length) { const m = cur(), E = (m && m.entities) || []; for (let i = watch.length - 1; i >= 0; i--) { const q = watch[i]; if (t > q.until) { watch.splice(i, 1); continue; } const e = q.e || (q.e = E.find((o) => o && o.id === q.id)); if (!e) { watch.splice(i, 1); continue; } if (e.active === false) { watch.splice(i, 1); felled(e, q.x, q.y, q.el); } } }   // magia de outro jogador: a árvore cai quando chega o aviso de esgotada
        for (const [id, g] of grow) { if (!g.t0) { if (g.e.active !== false) { g.t0 = t; const w = g.e.w || 30; dust(g.e.x + w / 2, g.e.y + (g.e.h || 30) - 3, w * 0.3, 3); } } else if (t - g.t0 > 900) grow.delete(id); }
        for (const [id, b] of broken) if (t - b.t0 > LIFE + 400) broken.delete(id);
        for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.l -= k; if (p.l <= 0) { bits.splice(i, 1); continue; } p.x += p.vx * k; p.y += p.vy * k; p.z += p.vz * k; if (p.soft) p.vz *= Math.pow(0.97, k); else { p.vz -= 0.19 * k; if (p.z <= 0) { p.z = 0; if (p.vz < -1.1) p.vz *= -0.38; else { const h = Math.pow(0.7, k); p.vz = 0; p.vx *= h; p.vy *= h; } } } }
        for (let i = marks.length - 1; i >= 0; i--) { const q = marks[i]; if (t - q.t0 > q.life + q.fade) marks.splice(i, 1); }
    }

    /* ============================ DESENHO ============================ */
    function ground(g, V) {   // dentro da camada do chão (vale também na câmera inclinada)
        if (!marks.length) return; const t = now();
        for (const q of marks) {
            const a = t - q.t0; if (a < 0 || q.x + q.r < V.x || q.x - q.r > V.x + V.w || q.y + q.r < V.y || q.y - q.r > V.y + V.h) continue;
            A.mark(g, q.kind, q.x, q.y, q.r, a <= q.life ? 0.5 : 1 + (a - q.life) / q.fade, q.seed, q.soil);
            if (q.kind === 'crater' && (q.el === 'fire' || q.el === 'arcane' || q.el === 'storm' || q.el === 'shadow' || q.el === 'dragon')) { const e = 1 - a / Math.min(7000, q.life); if (e > 0) A.embers(g, q.el, q.x, q.y, q.r, e, t / 1000, q.seed); }
        }
    }
    const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
    let raw = false;   // true enquanto a própria peça é redesenhada aqui dentro
    function jag(c, x, w, y, base, seed) {   // recorte com o topo quebrado, em degraus de pixel
        c.beginPath(); c.moveTo(x, base); c.lineTo(x, y); const st = 8; for (let i = 0, q = x; q < x + w; i++, q += st) { const j = Math.round((A.h2(i, seed, 3) - 0.35) * 9) * U; c.lineTo(q, y + j); c.lineTo(Math.min(x + w, q + st), y + j); } c.lineTo(x + w, base); c.closePath(); c.clip();
    }
    function rubble(c, kind, x, y, w, seed, k) {   // entulho na base
        const P = A.PAL[TONE[kind] || (kind === 'house' ? 'earth' : 'metal')], n = Math.min(26, Math.max(4, Math.round(w / 6 * k)));
        for (let i = 0; i < n; i++) { const a = A.h2(i, seed, 7), b = A.h2(i, seed, 8), s = 4 + Math.floor(A.h2(i, seed, 9) * 3) * 2, mid = 1 - Math.abs(a - 0.5) * 2, X = Math.round((x + (a - 0.5) * w * 1.1) / U) * U, Y = Math.round((y - b * mid * Math.min(16, w * 0.16)) / U) * U; const pl = kind === 'house' && i % 3 === 0 ? A.PAL.metal : P; c.fillStyle = pl[5]; c.fillRect(X - U, Y - s, s + U * 2, s + U); c.fillStyle = pl[2 + (i % 3)]; c.fillRect(X, Y - s, s, s); c.fillStyle = pl[1]; c.fillRect(X, Y - s, s - U, U); }
    }
    function draw(c, o, T) {   // chamado por renderEntity: true = já desenhei esta peça
        if (raw || (typeof isDevBuildMode !== 'undefined' && isDevBuildMode)) return false;
        const gr = grow.size && grow.get(o.id);
        if (gr && gr.t0 && o.active !== false) {   // árvore/minério voltando: brota do chão
            const k = Math.min(1, (now() - gr.t0) / 900), s = k < 0.7 ? ease(k / 0.7) * 1.08 : 1.08 - 0.08 * ease((k - 0.7) / 0.3), cx = o.x + (o.w || 30) / 2, by = o.y + (o.h || 30); if (k >= 1) return false;
            c.save(); c.globalAlpha *= Math.min(1, 0.35 + k); c.translate(cx, by); c.scale(0.7 + 0.3 * s, Math.max(0.05, s)); c.translate(-cx, -by); raw = true; try { renderEntity(c, o, false); } finally { raw = false; c.restore(); } return true;
        }
        const b = broken.size && broken.get(o.id); if (!b) return false; const t = now() - b.t0; if (t < 0) return false; if (t > LIFE) return false;
        const w = o.w || 30, h = o.h || 30, cx = o.x + w / 2, by = o.y + h, house = b.kind === 'house';
        if (!b.hit) { b.hit = true; const n = house ? 16 : b.kind === FLAT ? 3 : 7; chunks(cx, by - h * 0.35, TONE[b.kind] || 'metal', n, house ? 2.6 : 1.8); if (house) chunks(cx, by - h * 0.6, 'earth', 12, 2.4); dust(cx, by - 4, w * 0.5, house ? 9 : 3); }
        const reb = t > LIFE - REB ? ease((t - (LIFE - REB)) / REB) : 0; if (reb > 0 && !b.reb) { b.reb = true; dust(cx, by - 4, w * 0.5, 4); }
        if (b.kind === FLAT) { if (reb <= 0) return true; c.save(); c.globalAlpha *= reb; raw = true; try { renderEntity(c, o, false); } finally { raw = false; c.restore(); } return true; }
        const up = house ? 96 : 40, H = h + up, down = ease(t / (house ? 520 : 300)), keep = house ? 0.34 : b.kind === STONE ? 0.36 : 0.26, vis = reb > 0 ? keep + (1 - keep) * reb : 1 - (1 - keep) * down, top = by - Math.round(vis * H / 4) * 4, shake = t < 420 ? Math.round((rnd() - 0.5) * 2) * U : 0;
        c.save(); if (reb < 1) jag(c, o.x - 46, w + 92, top, by + 16, b.seed); if (shake) c.translate(shake, 0); raw = true; try { renderEntity(c, o, false); } finally { raw = false; c.restore(); }
        if (reb > 0 && reb < 1) {   // o contorno do que falta vai aparecendo, e os pedaços sobem para o lugar
            c.save(); c.globalAlpha *= 0.16 + reb * 0.3; raw = true; try { renderEntity(c, o, false); } finally { raw = false; c.restore(); }
            const P = A.PAL[TONE[b.kind] || 'metal'], n = low() ? 4 : Math.min(18, 5 + w / 12); for (let i = 0; i < n; i++) { const p = (reb * 1.6 + A.h2(i, b.seed, 21)) % 1, X = Math.round((o.x + A.h2(i, b.seed, 22) * w) / U) * U, Y = Math.round((by - p * vis * H) / U) * U; c.fillStyle = P[1 + (i % 3)]; c.fillRect(X, Y, 4, 4); }
        }
        rubble(c, b.kind, cx, by + 1, w, b.seed, (reb > 0 ? 1 - reb : down)); return true;
    }
    function drawFall(c, f) {   // a árvore tomba para longe da explosão, quica e vira folhas
        const t = now() - f.t0, k = Math.min(1, t / FALL), a = f.dir * (k < 1 ? k * k * k * 1.5 : 1.5 - Math.sin(Math.min(1, (t - FALL) / 220) * Math.PI) * 0.09), out = Math.max(0, (t - FALL - 700) / 600);
        if (k >= 1 && !f.dust) { f.dust = true; const len = (f.e.h || 90) * 0.8; for (let i = 0; i < 4; i++) dust(f.cx + f.dir * len * (0.3 + i * 0.22), f.by, 12, 2); chunks(f.cx + f.dir * len * 0.8, f.by - 6, f.el === 'fire' ? 'fire' : f.el === 'ice' ? 'ice' : 'nature', 10, 1.5); try { if (window.Sfx && Math.hypot(f.cx - player.x, f.by - player.y) < 420) Sfx.play('chop', 0.5); } catch (e) { } }
        if (out >= 1) return false; c.save(); c.globalAlpha *= 1 - out; c.translate(f.cx, f.by - 8); c.rotate(a); c.translate(-f.cx, -(f.by - 8)); try { Art.drawTree(c, f.e, 0); } catch (e) { c.restore(); return false; } c.restore(); return true;
    }
    function queue(q) {   // entra na fila de profundidade do draw()
        for (let i = falls.length - 1; i >= 0; i--) { const f = falls[i]; if (now() - f.t0 > FALL + 1320) { falls.splice(i, 1); continue; } q.push({ type: 'fn', sortY: f.by + 1, fn: (c) => drawFall(c, f) }); }
        if (bits.length) { const L = bits; q.push({ type: 'fn', sortY: (typeof player !== 'undefined' ? player.y : 0) + 9, fn: (c) => { const ga = c.globalAlpha; for (const p of L) { c.globalAlpha = ga * (p.soft ? Math.min(0.5, p.l / 40) : Math.min(1, p.l / 14)); c.fillStyle = p.c; c.fillRect(Math.round(p.x / U) * U - p.s / 2, Math.round((p.y - p.z) / U) * U - p.s / 2, p.s, p.s); } c.globalAlpha = ga; } }); }
    }
    window.SpellTerrain = { canHere, whyNot, blast, mark, dropChance, chunks, dust, ground, draw, queue, tick, isBroken: (id) => broken.has(id), clear: () => { mapId = null; }, info: () => ({ marks: marks.length, falls: falls.length, broken: broken.size, jobs: jobs.length, bits: bits.length }) };
})();
