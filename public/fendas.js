/* MiniScape 2D — FENDA INSTÁVEL: masmorra sem fim, nível por nível, com um guardião a cada 10.
   • Números, camadas, guardiões, mutações e plantas dos andares: riftdata.js. Desenho: riftart.js. Aqui ficam a corrida, os golpes, o painel e o lugar do portal.
   • O cliente joga a corrida (mapa temporário "fenda", só no navegador dele); o SERVIDOR decide de que nível cada um pode começar, pontuação, prêmio, limite diário,
     placar e meta comunitária (engagesrv.js, ações rstate/rstart/rend/rclaim em /api/engage). Recompensas chegam pelo correio.
   • As criaturas são cópias alteradas das do jogo (chaves rf_* no npcDB): existem só durante a corrida e nunca vão para o mundo salvo.
   • O lugar do portal no mundo fica com o evento (toggles.fendaEm = { m, x, y }, server.js), não no mapa: mudar de lugar não regrava o mundo nem marca o mapa como editado. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), D = window.Rift, A = window.RiftArt;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let run = null;          // corrida atual: { id, from, mod, floor, cleared, t0, origin, keys: [npcDB derivados], haz, clock... }
    let ui = null, hud = null, bar = null, veil = null, card = null, st = null, tab = 'enter', sel = 0, busy = false, tickT = 0;
    const now = () => run.clock + Math.min(150, performance.now() - run.last);   // relógio da corrida: para junto com o jogo (aba escondida)
    const rnd = Math.random, pick = (l) => l[Math.floor(rnd() * l.length)];

    /* ---------- itens ---------- */
    function cleanDB(db) { Object.keys(db).forEach((k) => { if (/^rf_/.test(k)) delete db[k]; }); return db; }
    function merge() {
        const R = window.RIFT_ITEMS || {};
        Object.keys(R).forEach((k) => { if (!itemDB[k]) { itemDB[k] = Object.assign({}, R[k]); try { if (window.Content && Content.mark) Content.mark(); } catch (e) { } } });
        if (!run) cleanDB(npcDB);   // sobras de uma corrida interrompida nunca vão ao catálogo
    }

    /* ---------- criaturas alteradas ---------- */
    const HEX = /^#[0-9a-f]{6}$/i, blend = (c, d, k) => (HEX.test(c || '') ? A.hex(A.mix(A.rgb(c), A.rgb(d), k)) : d);
    function derive(key, f, tier, mut, L, boss) {
        const base = npcDB[key]; if (!base) return null; const id = 'rf_' + key + '_' + f + '_' + tier + (mut ? '_' + mut : ''); if (npcDB[id]) return id;
        const X = mut ? D.MUT[mut] : null, md = run.mod, s = D.mob(f, tier, { hp: (md.hp || 1) * (X ? X.hp : 1), dmg: (md.dmg || 1) * (X ? X.dmg : 1) }), z = boss ? boss.z : (X ? X.z : 1), d = Object.assign({}, base);
        Object.assign(d, { level: f, tier: tier === 'chefe' ? 'boss' : tier === 'elite' ? 'elite' : 'common', hp: s.hp, hpBase: s.hp, hpLvl: 0, dmin: s.dmin, dmax: s.dmax, maxHit: s.dmax, hit: s.hit, hitLvl: 0, xp: Math.max(1, Math.round(Balance.defaultXp(s.hp) * 0.6)), balV: Balance.VERSION || 2, adm: true, behavior: 'aggressive', lootStr: '', rift: 1, showName: true });
        d.range = boss ? 700 : 175; d.speed = Math.max(0.75, (Number(base.speed) || 1) * (X ? X.spd : 1)); d.w = Math.round((base.w || 30) * z); d.h = Math.round((base.h || 30) * z);
        d.name = boss ? boss.n : base.name + (X ? ' ' + X.n : '') + ' ' + L.suf; d.group = boss ? 'chefe' : (base.group === 'chefe' || base.group === 'recurso' ? 'monstro' : base.group || 'monstro'); d.nameColor = boss ? '#ffb4f0' : X ? '#dca8ff' : undefined;
        d.c1 = blend(base.c1, L.tint, boss ? 0.45 : 0.55); d.c2 = blend(base.c2, L.glow, 0.7);
        npcDB[id] = d; run.keys.push(id); return id;
    }
    let seq = 0;
    function ent(key, x, y, x2) { const d = npcDB[key]; return Object.assign({ id: 'rf' + (++seq), type: 'enemy', dbKey: key, name: d.name, x: Math.round(x - d.w / 2), y: Math.round(y - d.h), w: d.w, h: d.h, hp: d.hp, maxHp: d.hp, attackCooldown: 0, active: true, rift: 1 }, x2); }

    /* ---------- montagem do andar: planta e criaturas na hora; o chão desenhado vai sendo adiantado enquanto se luta no anterior ---------- */
    function make(f) {
        const L = D.layer(f), seed = (run.seed + f * 7919) | 0, P = D.plan(f, seed), R = D.rng(seed ^ 0x51ed), E = [], C = (window.CATALOG && CATALOG.DECOR) || {}, SC = 1.25, tone = D.LAYERS.indexOf(L) + 1, G = P.G;
        P.rects.forEach((r, i) => E.push({ id: 'rf_v' + i, type: 'house_wall', name: 'Vazio', x: r[0], y: r[1], w: r[2], h: r[3], active: true, low: 1, mm: '#07040d' }));
        const free = P.open.slice(), used = [], far = (c, l, d) => l.every((q) => Math.hypot(q[0] - c[0], q[1] - c[1]) >= d), S = [P.spawn.x / G, P.spawn.y / G], X = [P.exit.x / G, P.exit.y / G];
        const boss = D.isBoss(f), put = (kind, d, big) => { if (!C[kind]) return; for (let k = 0; k < 30 && free.length; k++) { const c = free[Math.floor(R() * free.length)]; if (!far(c, used, d) || !far(c, [S, X], big ? 3.2 : 2)) continue; if (boss && big && Math.hypot(c[0] - P.cols / 2, (c[1] - P.rows / 2) * 1.3) < 7.5) continue; used.push(c); const w = Math.round(C[kind].w * SC), h = Math.round(C[kind].h * SC), o = { id: seed % 9e5 + E.length, type: 'decor', kind, name: C[kind].name, x: Math.round((c[0] + 0.5) * G - w / 2), y: Math.round((c[1] + 0.9) * G - h), w, h, active: true }; if (/^rift_/.test(kind)) o.v = tone; E.push(o); return; } };
        const rp = (l) => l[Math.floor(R() * l.length)];
        for (let i = 0; i < (boss ? 6 : 4); i++) put(rp(['rift_crystal', 'rift_crystal', 'rift_obelisk']), 3, true); if (R() < 0.6) put('rift_arch', 4, true);
        for (let i = 0; i < 4; i++) put(rp(L.props), 3, true); for (let i = 0; i < 5; i++) put(rp(L.flat.concat('rift_shards')), 2, false);
        const solid = E.filter((o) => o.type === 'decor').map((o) => Art.hitboxFor(o)).filter(Boolean);
        const near = P.dist[Math.floor(P.spawn.y / G) * P.cols + Math.floor(P.spawn.x / G)], spots = P.spots.filter((c) => Math.hypot(c[0] - S[0], c[1] - S[1]) > 6.5 && c[2] - near > 6 && far(c, used, 1.6)); const m = { id: 'fenda', name: 'Fenda · Nível ' + f, tmp: true, env: 'dark', catalogV: 2, ed: 1, width: P.W, height: P.H, color: '#4a4258', gridX: null, gridY: null, spawn: { x: P.spawn.x, y: P.spawn.y }, entities: E, rift: { f, L, P, solid, art: null } };
        Object.defineProperty(m, 'rift', { enumerable: false });
        if (boss) { const B = D.boss(f), id = derive(npcDB[B.k] ? B.k : 'golem_base', f, 'chefe', '', L, B); if (id) E.push(ent(id, P.exit.x, P.exit.y + 30, { boss: 1 })); }
        else {
            const pool = L.mobs.filter((k) => npcDB[k]); while (pool.length > 4) pool.splice(Math.floor(R() * pool.length), 1);   // quatro espécies por andar, e uma perdida vinda de outra camada
            const other = D.LAYERS[Math.floor(R() * D.LAYERS.length)].mobs.filter((k) => npcDB[k]); if (other.length) pool.push(rp(other)); if (!pool.length) pool.push(...Object.keys(npcDB).filter((k) => npcDB[k].hp > 0 && npcDB[k].maxHit > 0 && !/^rf_/.test(k)).slice(0, 5));
            const muts = Object.keys(D.MUT), n = D.count(f, run.mod.more), picks = []; let nm = f < 3 ? 0 : Math.min(3, 1 + Math.floor(f / 25));   // quantas vêm com mutação
            for (let i = 0; i < n && spots.length; i++) {
                let c = null; for (let k = 0; k < 40; k++) { const q = spots[Math.floor(R() * spots.length)]; if (far(q, picks, 3.2 - k * 0.08)) { c = q; break; } } if (!c) c = spots[Math.floor(R() * spots.length)]; picks.push(c);
                const mut = i < nm ? rp(muts) : '', id = derive(rp(pool), f, i === 0 && f % 10 > 4 ? 'elite' : i % 3 === 2 ? 'fraco' : 'comum', mut, L); if (id) E.push(ent(id, (c[0] + 0.5) * G, (c[1] + 0.7) * G, mut ? { mut } : null));
            }
        }
        return { f, m, gen: A.bake({ W: P.W, H: P.H, G, cols: P.cols, rows: P.rows, mask: P.mask, L, seed }), keys: null };
    }
    function pump() {   // 3 ms por vez: ninguém percebe
        const j = run && run.next; if (!j || j.m.rift.art) return; const t = performance.now(); let r;
        do { r = j.gen.next(); if (r.done) { j.m.rift.art = r.value; return; } } while (performance.now() - t < 3); setTimeout(pump, 24);
    }
    function enter(f) {
        const j = run.next && run.next.f === f ? run.next : make(f); if (!j.m.rift.art) j.m.rift.art = A.finish(j.gen);
        const R = j.m.rift, boss = D.isBoss(f); gameMaps.fenda = j.m; run.next = null; Object.assign(run, { floor: f, cleared0: false, haz: [], adds: 0, tremor: 0, boss: null, bt: 2200, lastP: '', rage: 0, later: [], nextT: 9000 + rnd() * 7000 }); run.clock = 0; run.last = performance.now();
        run.boss = j.m.entities.find((o) => o.boss) || null;
        switchMap('fenda', j.m.spawn.x, j.m.spawn.y); try { player.stats.mp = Math.min(player.stats.maxMp, player.stats.mp + Math.round(player.stats.maxMp * 0.25)); } catch (e) { }
        flash(R.L.glow); title(boss ? npcDB[run.boss && run.boss.dbKey] ? npcDB[run.boss.dbKey].name : 'Guardião' : R.L.n, 'Nível ' + f + (boss ? ' · Guardião' : ''), R.L.glow);
        setActionText('Fenda Instável: nível ' + f, '#b07aff'); if (window.Sfx) try { Sfx.play(boss ? 'thunder' : 'magic'); } catch (e) { }
        if (boss) wake(run.boss);
        setTimeout(() => { if (run && run.floor === f && !run.next && f < D.MAX) { run.next = make(f + 1); pump(); } }, 700); return true;
    }
    const wake = (o) => { if (o) { o.aggroTarget = currentUser; o._seen = 90; } };

    /* ---------- golpes no chão ---------- */
    // h = { x, y, r, delay (ms até estourar), f (parte da vida de um jogador típico), r0 (miolo seguro), dur (poça que fica) }
    function hit(h) { run.haz.push(Object.assign({ t0: now() + (h.wait || 0), r0: 0, dur: 0, tk: 0 }, h)); }
    function hurt(frac) {
        if (!(player.stats.hp > 0)) return; const f = run.floor, raw = D.hazard(f, frac, run.mod); let d = Math.max(1, Math.round(raw * (1 - Balance.dmgReduction(playerDefRating(), f)))); if (window.Stats) d = Stats.reduce(d);
        d = Math.min(d, player.stats.hp); player.stats.hp -= d; Fx.dmg(floatingTexts, player.x, player.y - 50, d, 'hurt'); Art.burst(player.x, player.y - 8, '#b050ff', 7, 1.2);
        if (player.stats.hp <= 0) { respawnAtVillage(); player.stats.hp = player.stats.maxHp; closeMenus(); } updateUI();
    }
    function hazTick(t) {
        const L = run.haz, px = player.x, py = player.y + 4;
        for (let i = L.length - 1; i >= 0; i--) {
            const h = L[i], a = t - h.t0; if (a < h.delay) continue; const d = Math.hypot(px - h.x, py - h.y), on = d < h.r + 5 && d > h.r0 - 4;
            if (!h.done) { h.done = 1; if (window.SpellFx && h.r > 60) SpellFx.shakeAt(h.x, h.y, 4, 240); if (window.Sfx && d < 420 && t - (run.sfx || 0) > 120) { run.sfx = t; try { Sfx.play('hit'); } catch (e) { } } if (on) { hurt(h.f); if (!run || currentMap !== 'fenda') return; } h.tk = t; }
            else if (h.dur && on && t - h.tk > 500) { h.tk = t; hurt(h.f * 0.45); if (!run || currentMap !== 'fenda') return; }
            if (a > h.delay + (h.dur || 330)) L.splice(i, 1);
        }
    }
    const isFloor = (x, y) => { const P = gameMaps.fenda.rift.P, c = Math.floor(x / P.G), r = Math.floor(y / P.G); return c > 0 && r > 0 && c < P.cols && r < P.rows && P.mask[r * P.cols + c] === 1 && !gameMaps.fenda.rift.solid.some((s) => x > s.x - 16 && x < s.x + s.w + 16 && y > s.y - 12 && y < s.y + s.h + 12); };
    function spotBy(x, y, a, b) { for (let i = 0; i < 24; i++) { const g = rnd() * 6.283, r = a + rnd() * (b - a), u = x + Math.cos(g) * r, v = y + Math.sin(g) * r; if (isFloor(u, v)) return [u, v]; } return null; }
    function jump(o, x, y) { Art.poof(o.x + o.w / 2, o.y + o.h / 2); o.x = Math.round(x - o.w / 2); o.y = Math.round(y - o.h); o.homeX = o.x; o.homeY = o.y; Art.poof(x, y - o.h / 2); }
    function spawn(key, tier, mut, x, y, x2) { const m = gameMaps.fenda, id = npcDB[key] && derive(key, run.floor, tier, mut, m.rift.L); if (!id) return null; const o = ent(id, x, y, x2); m.entities.push(o); wake(o); Art.poof(x, y - o.h / 2); return o; }
    const row = (x, y, a, n, step, r, wait, delay, f) => { for (let i = 1; i <= n; i++) hit({ x: x + Math.cos(a) * step * i, y: y + Math.sin(a) * step * i, r, wait: wait + i * 70, delay, f }); };
    const PAT = {
        slam(b) { hit({ x: b.x, y: b.y, r: 112, delay: 1150, f: 0.24 }); },
        rain(b) { const n = 6 + Math.min(5, Math.floor(run.floor / 25)); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = i ? 40 + rnd() * 170 : 0; hit({ x: player.x + Math.cos(a) * r, y: player.y + Math.sin(a) * r, r: 44, wait: i * 130, delay: 1050, f: 0.15 }); } },
        line(b) { row(b.x, b.y, Math.atan2(player.y - b.y, player.x - b.x), 8, 52, 36, 0, 850, 0.18); },
        fan(b) { const a = Math.atan2(player.y - b.y, player.x - b.x); [-0.5, 0, 0.5].forEach((d) => row(b.x, b.y, a + d, 6, 54, 34, 0, 1000, 0.17)); },
        cross() { const x = player.x, y = player.y, a = rnd() < 0.5 ? 0 : Math.PI / 4; hit({ x, y, r: 38, delay: 1000, f: 0.17 }); for (let i = 0; i < 4; i++) row(x, y, a + i * Math.PI / 2, 4, 58, 34, 60, 1000, 0.17); },
        ring(b) { hit({ x: b.x, y: b.y, r: 230, r0: 92, delay: 1500, f: 0.24 }); },
        pool() { for (let i = 0; i < 3; i++) { const a = rnd() * 6.283, r = i ? 90 + rnd() * 70 : 0; hit({ x: player.x + Math.cos(a) * r, y: player.y + Math.sin(a) * r, r: 54, wait: i * 160, delay: 1150, dur: 6500, f: 0.11 }); } },
        seek() { for (let i = 0; i < 4; i++) run.later.push([run.clock + i * 520, () => hit({ x: player.x, y: player.y, r: 50, delay: 800, f: 0.16 })]); },
        summon(b) { const m = gameMaps.fenda, alive = m.entities.filter((o) => o.add && o.active !== false && o.hp > 0).length, n = Math.min(4 - alive, run.floor > 60 ? 3 : 2); for (let i = 0; i < n; i++) { const p = spotBy(b.x, b.y, 60, 170); if (p) spawn(D.boss(run.floor).add, 'fraco', '', p[0], p[1], { add: 1 }); } },
        blink(b) { const p = spotBy(player.x, player.y, 60, 110); if (p) { jump(run.boss, p[0], p[1]); hit({ x: p[0], y: p[1], r: 96, delay: 900, f: 0.22 }); } }
    };
    function bossTick(o, t, dt) {
        const B = D.boss(run.floor), hp = o.hp / o.maxHp, b = { x: o.x + o.w / 2, y: o.y + o.h - 6 }; if (!o.aggroTarget) wake(o);
        if (B.leech && o.attackCooldown > (o._lc | 0) + 5) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.008); o._lc = o.attackCooldown;
        if (hp < 0.4 && !run.rage) { run.rage = 1; setActionText(npcDB[o.dbKey].name + ' perdeu o controle!', '#ff7ad8'); if (window.SpellFx) SpellFx.shake(5, 420); }
        run.bt -= dt * (run.rage ? 1.4 : 1); if (run.bt > 0) return;
        const l = B.p.filter((k) => k !== run.lastP && !(k === 'summon' && gameMaps.fenda.entities.filter((q) => q.add && q.active !== false && q.hp > 0).length > 2)), k = pick(l.length ? l : B.p); run.lastP = k; PAT[k](b); run.bt = 4600 - Math.min(1300, run.floor * 11) + rnd() * 700;
    }
    /* o que cada mutação faz */
    function mutTick(o, t, dt) {
        const x = o.x + o.w / 2, y = o.y + o.h - 4;
        if (o.active === false || o.hp <= 0) {
            if (o._gone) return; o._gone = 1;
            if (o.mut === 'instavel') hit({ x, y, r: 78, delay: 950, f: 0.2 });
            else if (o.mut === 'replicante') { const k = o.dbKey.replace(/^rf_(.+)_\d+_[a-z]+_[a-z]+$/, '$1'); [-22, 22].forEach((d) => { const p = isFloor(x + d, y) ? [x + d, y] : [x, y]; const q = spawn(k, 'fraco', '', p[0], p[1], { half: 1 }); if (q) q.hp = q.maxHp = Math.max(1, Math.round(q.maxHp * 0.5)); }); }
            return;
        }
        if (o.mut === 'voraz') { if (o.attackCooldown > (o._lc | 0) + 5) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.05); Art.burst(x, y - o.h / 2, '#6aff8a', 5, 1); } o._lc = o.attackCooldown; }
        else if (o.mut === 'espectral' && o.aggroTarget) { o._bk = (o._bk == null ? 2500 : o._bk) - dt; const d = Math.hypot(player.x - x, player.y - y); if (o._bk <= 0 && d > 80 && d < 420) { const p = spotBy(player.x, player.y, 36, 60); if (p) jump(o, p[0], p[1]); o._bk = 5200; } }
    }

    /* ---------- a corrida, 10 vezes por segundo ---------- */
    function onTick() {
        if (!run) return; if (currentMap !== 'fenda' || !gameMaps.fenda) { finish(false); return; }   // caiu ou foi levado para fora
        const p = performance.now(), dt = Math.min(150, p - run.last); run.last = p; if (window.Resume && Resume.frozen()) return; run.clock += dt; const t = run.clock, m = gameMaps.fenda; let alive = 0;
        for (let i = run.later.length - 1; i >= 0; i--) if (t >= run.later[i][0]) { const f = run.later.splice(i, 1)[0][1]; if (!run.cleared0) f(); }
        for (const o of m.entities.slice()) if (o.type === 'enemy') { if (o.mut) mutTick(o, t, dt); if (o.active !== false && o.hp > 0) alive++; }
        if (run.boss && run.boss.active !== false && run.boss.hp > 0) bossTick(run.boss, t, dt);
        else if (run.boss && !run.cleared0) { m.entities.forEach((o) => { if (o.add && o.active !== false) { o.active = false; o.hp = 0; Art.poof(o.x + o.w / 2, o.y + o.h / 2); } }); alive = 0; run.haz.length = 0; }
        if (!run.boss && run.floor > 5 && !run.cleared0 && (run.nextT -= dt) <= 0) {   // a Fenda treme: o chão racha perto de quem está nela
            run.nextT = 13000 + rnd() * 9000 - Math.min(5000, run.floor * 50); if (window.SpellFx) SpellFx.shake(3, 500); const n = 3 + Math.min(3, Math.floor(run.floor / 30));
            for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = i ? 60 + rnd() * 120 : 0; hit({ x: player.x + Math.cos(a) * r, y: player.y + Math.sin(a) * r, r: 46, wait: i * 170, delay: 1350, f: 0.12 }); }
        }
        hazTick(t); if (!run || currentMap !== 'fenda') return; hudUpdate(alive); if (alive === 0 && !run.cleared0) cleared(m);
    }
    function cleared(m) {
        const f = run.floor, b = D.isBoss(f), P = m.rift.P, S = player.stats; run.cleared0 = true; run.cleared = Math.max(run.cleared, f - run.from + 1); run.haz.length = 0; run.later.length = 0; run.rage = 0;
        let ex = P.exit; if (!b && Math.hypot(player.x - ex.x, player.y - ex.y) < 60) ex = { x: ex.x, y: ex.y };
        m.entities.push({ id: 'rf_next', type: 'rift_next', name: 'Fissura para o nível ' + (f + 1), x: Math.round(ex.x - 46), y: Math.round(ex.y - 28), w: 92, h: 56, active: true });
        const heal = Math.round(S.maxHp * (b ? 0.6 : 0.3)); S.hp = Math.min(S.maxHp, S.hp + heal); Fx.dmg(floatingTexts, player.x, player.y - 50, heal, 'heal'); updateUI();
        if (b) { const nx = f + 1; title('Guardião vencido', 'Você já pode começar do nível ' + nx, m.rift.L.glow); setActionText('Guardião vencido! Da próxima vez dá para começar do nível ' + nx + '.', '#2ecc71'); }
        else setActionText('Nível ' + f + ' limpo! Entre na fissura para descer.', '#2ecc71');
    }

    /* ---------- começo e fim ---------- */
    async function begin(from) {
        if (busy || run) return; busy = true;
        try {
            const r = await api('/engage', { a: 'rstart', from }); if (!r || !r.ok) { setActionText((r && r.error) || 'Não foi possível abrir a Fenda agora.', '#e74c3c'); return; }
            run = { id: r.id, from: r.from, mod: r.mod, floor: 0, cleared: 0, t0: Date.now(), keys: [], seed: (Date.now() ^ (rnd() * 1e9)) | 0, later: [], haz: [], clock: 0, last: performance.now(), origin: { m: currentMap, x: Math.round(player.x), y: Math.round(player.y) } };
            if (!run.origin.m || run.origin.m === 'fenda' || !gameMaps[run.origin.m]) run.origin = { m: 'lumbridge', x: 400, y: 300 };
            player.rift = Object.assign({}, player.rift || {}, { o: run.origin, run: 1 }); closePanel(); pendingCombatLogs.length = 0; enter(run.from);
        } catch (e) { console.error('[fenda]', e); if (run) finish(false); else setActionText('Sem conexão com o servidor.', '#e74c3c'); } finally { busy = false; }
    }
    async function finish() {
        if (!run) return; const r = run; run = null; hideHud(); pendingCombatLogs.length = 0; const o = r.origin;
        if (currentMap === 'fenda' || r.fell) { try { switchMap(gameMaps[o.m] ? o.m : 'lumbridge', o.x, o.y); } catch (e) { } }   // quem cai volta para a porta da Fenda
        delete gameMaps.fenda; r.keys.forEach((k) => { delete npcDB[k]; }); player.rift = Object.assign({}, player.rift || {}, { o, run: 0 });
        try { player.stats.hp = Math.max(player.stats.hp, Math.round(player.stats.maxHp * 0.5)); updateUI(); } catch (e) { }
        flash('#b07aff'); let res = null; for (let k = 0; k < 8; k++) { try { res = await api('/engage', { a: 'rend', id: r.id, fc: r.cleared }); } catch (e) { res = null; } if (res && !(res._status >= 500)) break; await new Promise((q) => setTimeout(q, 1500 + k * 1000)); }   // o servidor pode estar atualizando: insiste, para a corrida contar
        try { saveDataLogic(); } catch (e) { } resultPanel(res, r.fell);
    }

    /* ---------- lugar do portal no mundo ---------- */
    const offline = () => typeof isOfflineMode !== 'undefined' && isOfflineMode;
    const evOn = () => !!(window.EventToggles && window.EventToggles.fenda === true) || offline();   // evento ligado pelo admin (Dev > Eventos)
    let gate = null, gateSig = '', gateMaps = null, hold = null, seen = '';
    function findGate() { for (const k of Object.keys(gameMaps)) { const o = ((gameMaps[k] || {}).entities || []).find((e) => e && e.type === 'rift_gate'); if (o) return { m: k, o }; } return null; }
    function syncGate() {   // o portal fica onde o evento manda; sem lugar escolhido, no de sempre (Vila)
        if (typeof gameMaps === 'undefined' || !gameMaps || !currentUser) return; let T = window.EventToggles || {}; if (hold) { if (Date.now() < hold.t) { T = Object.assign({}, T, hold.v); window.EventToggles = T; } else hold = null; }
        const at = T.fendaEm && gameMaps[T.fendaEm.m] ? T.fendaEm : null, on = evOn(), sig = (on ? 1 : 0) + (at ? at.m + ',' + at.x + ',' + at.y : '');
        if (sig === gateSig && gateMaps === gameMaps && gate && (gameMaps[gate.m].entities || []).includes(gate.o)) return;
        const first = !gateSig, moved = sig !== gateSig; gateSig = sig; gateMaps = gameMaps;
        if (at) {
            Object.keys(gameMaps).forEach((k) => { const m = gameMaps[k]; if (m && m.entities && m.entities.some((o) => o && o.type === 'rift_gate')) m.entities = m.entities.filter((o) => !o || o.type !== 'rift_gate'); });
            gameMaps[at.m].entities.push({ id: 'c5_rift', type: 'rift_gate', name: 'Fenda Instável', x: at.x, y: at.y, w: A.GW, h: A.GH, active: true });
        }
        gate = findGate(); if (gate) { const o = gate.o; if (o.w !== A.GW) { o.x -= Math.round((A.GW - o.w) / 2); o.y -= A.GH - o.h; o.w = A.GW; o.h = A.GH; } o.active = on; }
        if (on && gate && moved && !first && !hold && seen !== sig) { const n = (gameMaps[gate.m].name || gate.m); setActionText('Uma fenda instável se abriu em ' + n + '!', '#c88aff'); } seen = sig;
    }
    const blocks = (o) => o && o.active !== false && o.type && !/^(ground_item|fishing_spot|farm_plot|rift_gate|rift_next|portal|house_door|fire|paint|enemy|npc)$/.test(o.type);
    function canPlace(m, o) {   // pé do portal e um passo à frente livres e secos
        if (!m || m.id === 'casa' || m.id === 'fenda') return false; const r = { x: o.x + 10, y: o.y + o.h - 26, w: o.w - 20, h: 50 }, W = m.width || 800, H = m.height || 600; if (r.x < 24 || r.y < 24 || r.x + r.w > W - 24 || r.y + r.h > H - 24) return false;
        for (const q of m.entities || []) { if (!q) continue; if (/^(portal|house_door|farm_plot|fishing_spot)$/.test(q.type) && q.x < r.x + r.w && q.x + (q.w || 30) > r.x && q.y < r.y + r.h && q.y + (q.h || 30) > r.y) return false; if (!blocks(q) || q.x > r.x + r.w + 200 || q.x + (q.w || 240) < r.x - 200) continue; const h = getHitbox(q); if (h && h.x < r.x + r.w && h.x + h.w > r.x && h.y < r.y + r.h && h.y + h.h > r.y) return false; }
        return !(Art.isWater && [0.1, 0.5, 0.9].some((k) => Art.isWater(m, r.x + r.w * k, r.y + 20) || Art.isWater(m, r.x + r.w * k, r.y + r.h - 4)));
    }
    let placing = null, sending = false;
    function startPlace() {   // admin: a fenda fica presa ao mouse, no Modo Construção, até clicar onde ela deve ficar
        if (userRole !== 'admin' || run) return false; if (!placing) placing = { build: isDevBuildMode, ent: selectedDevEntity }; if (!isDevBuildMode) toggleDevBuild();
        document.querySelectorAll('.dev-ent-item.selected').forEach((e) => e.classList.remove('selected')); selectedDevEntity = 'rift_gate'; MapEdit.selected(); setActionText('Clique onde a fenda deve ficar. Dá para andar e trocar de mapa antes. Esc cancela.', '#c88aff'); return true;
    }
    function endPlace() { if (!placing) return; const p = placing; placing = null; if (selectedDevEntity === 'rift_gate') { selectedDevEntity = p.ent === 'rift_gate' ? 'tree' : p.ent; MapEdit.selected(); } if (!p.build && isDevBuildMode) toggleDevBuild(); }
    async function setGate(body) {
        if (sending) return false; sending = true; try { const r = await api('/admin/events', Object.assign({ k: 'fenda' }, body)); if (!r || !r.ok) { setActionText((r && r.error) || 'Não foi possível mudar a fenda agora.', '#e74c3c'); return false; } hold = { t: Date.now() + 2500, v: r.toggles }; window.EventToggles = r.toggles; syncGate(); if (window.SQAdmin && SQAdmin.toggles) SQAdmin.toggles(r.toggles); return true; } catch (e) { setActionText('Sem conexão com o servidor.', '#e74c3c'); return false; } finally { sending = false; }
    }
    function putAt(mk, x, y) {
        const m = gameMaps[mk]; if (!canPlace(m, { x, y, w: A.GW, h: A.GH })) { setActionText('A fenda não cabe aqui: escolha um lugar livre e seco.', '#e74c3c'); return Promise.resolve(false); }
        const was = evOn(); return setGate({ on: true, at: { m: mk, x: Math.round(x), y: Math.round(y) } }).then((ok) => { if (ok) { endPlace(); setActionText(was ? 'Fenda mudada de lugar.' : 'Fenda Instável ativada em ' + (m.name || mk) + '.', '#2ecc71'); Art.poof(x + A.GW / 2, y + A.GH / 2); if (window.SpellFx) SpellFx.shake(4, 350); } return ok; });
    }
    function goTo() { if (!gate || run) return; const o = gate.o; switchMap(gate.m, o.x + o.w / 2, o.y + o.h + 24); }
    const where = () => { syncGate(); return gate ? { m: gate.m, name: (gameMaps[gate.m] || {}).name || gate.m, chosen: !!(window.EventToggles && window.EventToggles.fendaEm) } : null; };

    let btn = null, btnT = 0;
    function tickBtn() {   // atalho no mapa onde a fenda está: leva o personagem até ela
        try { syncGate(); } catch (e) { console.error('[fenda]', e); } if (placing && (!isDevBuildMode || selectedDevEntity !== 'rift_gate')) endPlace();
        if (!btn) {
            btn = document.createElement('button'); btn.id = 'rift-btn'; btn.textContent = '🔮 Fenda Instável'; btn.className = 'dev-btn'; btn.title = 'Ir até a Fenda Instável';
            btn.style.cssText = 'position:absolute;left:50%;top:54px;transform:translateX(-50%);z-index:60;display:none;padding:6px 14px;font-weight:700;background:linear-gradient(#4a2f7a,#2a1850);color:#e6d8ff;border:2px solid #8a5ad8;border-radius:8px;cursor:pointer';
            btn.onclick = () => { btn.blur(); if (gate && gate.m === currentMap) setPendingAction(gate.o); }; ($('game-container') || document.body).appendChild(btn);
        }
        let show = false; try { show = !!gate && evOn() && !run && !isDevBuildMode && currentMap === gate.m && !!currentUser && $('login-overlay').style.display === 'none' && Math.hypot(player.x - gate.o.x - gate.o.w / 2, player.y - gate.o.y - gate.o.h) > 190; } catch (e) { }
        const v = show ? '' : 'none'; if (btn.style.display !== v) btn.style.display = v;
    }
    function interact(t) {
        if (!t || t.active === false) return false;
        if (t.type === 'rift_gate') { if (!evOn()) { setActionText('A Fenda está fechada no momento.', '#b07aff'); return true; } openPanel(); return true; }
        if (t.type === 'rift_next') { if (run && currentMap === 'fenda' && run.cleared0) enter(run.floor + 1); return true; }
        return false;
    }

    /* ---------- na tela: faixa de baixo, vida do guardião, nome do lugar e clarão ---------- */
    const box = () => $('game-container') || document.body;
    function hudUpdate(alive) {
        if (!hud) {
            css(); hud = document.createElement('div'); hud.id = 'rift-hud'; hud.innerHTML = '<span></span><button>Sair</button>'; box().appendChild(hud); hud._s = '';
            hud.querySelector('button').onclick = () => gameConfirm('Sair da Fenda? Os níveis que você já venceu contam.', { title: 'Fenda Instável', ok: 'Sair', cancel: 'Ficar' }).then((ok) => { if (ok && run) finish(false); });
            bar = document.createElement('div'); bar.id = 'rift-boss'; bar.innerHTML = '<b></b><div><i></i></div>'; box().appendChild(bar);
        }
        const s = Math.floor((Date.now() - run.t0) / 1000), L = gameMaps.fenda.rift.L, h = '🔮 <b>Nível ' + run.floor + '</b> · ' + esc(L.n) + ' · ' + (run.boss && alive ? 'guardião' : alive > 0 ? alive + (alive > 1 ? ' criaturas' : ' criatura') : 'limpo') + ' · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        if (hud._s !== h) { hud._s = h; hud.firstChild.innerHTML = h; } if (hud.style.display !== 'flex') hud.style.display = 'flex';
        const b = run.boss && run.boss.active !== false && run.boss.hp > 0 ? run.boss : null, v = b ? 'block' : 'none'; if (bar.style.display !== v) bar.style.display = v;
        if (b) { const n = npcDB[b.dbKey].name; if (bar._n !== n) { bar._n = n; bar.firstChild.textContent = n; } bar.querySelector('i').style.transform = 'scaleX(' + Math.max(0, b.hp / b.maxHp).toFixed(3) + ')'; }
    }
    const hideHud = () => { if (hud) hud.style.display = 'none'; if (bar) bar.style.display = 'none'; if (card && card.getAnimations) card.getAnimations().forEach((a) => a.cancel()); };
    function flash(c) { css(); if (!veil) { veil = document.createElement('div'); veil.id = 'rift-veil'; box().appendChild(veil); } veil.style.background = 'radial-gradient(circle,#0a0414 0%,#0a0414 35%,' + c + ' 130%)'; if (veil.animate) veil.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' }); }
    function title(a, b, c) { css(); if (!card) { card = document.createElement('div'); card.id = 'rift-card'; box().appendChild(card); } card.innerHTML = '<small>' + esc(b) + '</small><b>' + esc(a) + '</b>'; card.style.setProperty('--g', c); if (card.animate) card.animate([{ opacity: 0, transform: 'translate(-50%,8px)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: 0.15 }, { opacity: 1, transform: 'translate(-50%,0)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-6px)' }], { duration: 2800 }); }

    /* ---------- painel (entrada, placar, comunidade) ---------- */
    function css() {
        if ($('rift-css')) return; const s = document.createElement('style'); s.id = 'rift-css';
        s.textContent = '#rift-ui{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;background:rgba(5,2,12,.6)}#rift-ui .rf{width:min(460px,94vw);max-height:90vh;overflow:auto;background:linear-gradient(#241638,#150c24);border:2px solid #8a5ad8;border-radius:12px;color:#e6d8ff;font:13px/1.4 sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.7)}' +
            '#rift-ui .rh{display:flex;align-items:center;padding:10px 12px;border-bottom:1px solid #4a3270}#rift-ui .rh b{flex:1;font-size:15px}#rift-ui .rt{display:flex;gap:4px;padding:8px 10px 0}#rift-ui .rt button{flex:1;background:#2e1f48;color:#cdb8f5;border:1px solid #5a3f8a;border-radius:6px 6px 0 0;padding:5px;cursor:pointer}#rift-ui .rt button.on{background:#4a2f7a;color:#fff}' +
            '#rift-ui .rb{padding:10px 12px}#rift-ui button.go{background:linear-gradient(#7a4ad8,#4a2a9a);color:#fff;border:1px solid #b08aff;border-radius:8px;padding:8px 18px;font-weight:700;cursor:pointer}#rift-ui button.go:disabled{opacity:.5}#rift-ui .sm{background:#2e1f48;color:#e6d8ff;border:1px solid #5a3f8a;border-radius:6px;padding:3px 10px;cursor:pointer}#rift-ui .pill{display:inline-block;background:#3a2560;border:1px solid #6a4aa8;border-radius:12px;padding:1px 9px;margin:2px 3px 2px 0;font-size:12px}' +
            '#rift-ui table{width:100%;border-collapse:collapse}#rift-ui td{padding:3px 4px;border-bottom:1px solid #3a2a58}#rift-ui .me td{background:#3a2560}#rift-ui .bar{height:10px;background:#2a1c44;border-radius:5px;overflow:hidden;margin:4px 0}#rift-ui .bar i{display:block;height:100%;background:linear-gradient(90deg,#7a4ad8,#e0b84a)}';
        s.textContent += '#rift-hud{position:absolute;left:50%;transform:translateX(-50%);bottom:62px;white-space:nowrap;z-index:55;background:rgba(18,10,32,.9);color:#e6d8ff;border:1px solid #8a5ad8;border-radius:8px;padding:4px 10px;font:12px/1.3 sans-serif;display:none;align-items:center;gap:8px}#rift-hud button{background:#4a2a40;color:#e6d8ff;border:1px solid #8a5a8a;border-radius:5px;padding:1px 7px;cursor:pointer}' +
            '#rift-boss{position:absolute;left:50%;top:84px;transform:translateX(-50%);width:min(340px,60%);z-index:54;display:none;text-align:center;color:#ffd8f4;font:700 13px/1.4 sans-serif;text-shadow:0 1px 3px #000,0 0 6px #000;pointer-events:none}#rift-boss div{height:10px;background:#1a0a20;border:2px solid #0a0410;outline:1px solid #b05ad8;overflow:hidden}#rift-boss i{display:block;height:100%;background:linear-gradient(#ff7ad0,#a01a78);transform-origin:0 0;transition:transform .15s}' +
            '#rift-veil{position:absolute;inset:0;z-index:53;pointer-events:none;opacity:0}#rift-card{position:absolute;left:50%;top:25%;transform:translate(-50%,0);z-index:56;pointer-events:none;opacity:0;text-align:center;color:#fff;font-family:sans-serif;text-shadow:0 2px 0 #000,0 0 12px var(--g),0 0 3px #000;width:90%}#rift-card small{display:block;font-size:14px;color:var(--g)}#rift-card b{font-size:26px}' +
            '#rift-ui .st{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:8px 0}#rift-ui .st button{background:#241638;color:#e6d8ff;border:1px solid #5a3f8a;border-radius:6px;padding:5px 2px;cursor:pointer;font-size:12px;line-height:1.25}#rift-ui .st button.on{background:#5a36a0;border-color:#c8a0ff;color:#fff}#rift-ui .st button:disabled{opacity:.38;cursor:default}#rift-ui .gd{border:1px solid #4a3270;border-left:3px solid var(--g);border-radius:6px;padding:6px 9px;margin:6px 0;background:#1a1030}';
        document.head.appendChild(s);
    }
    const fmtLeft = (ms) => { const d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000); return d > 0 ? d + 'd ' + h + 'h' : h + 'h ' + Math.floor(ms % 3600000 / 60000) + 'min'; };
    async function refresh() { try { const r = await api('/engage', { a: 'rstate' }); if (r && r.ok) { st = r; if (!sel || sel > r.startMax) sel = r.startMax; } } catch (e) { } }
    function mount() { css(); if (!ui) { ui = document.createElement('div'); ui.id = 'rift-ui'; document.body.appendChild(ui); ui.addEventListener('click', onClick); ui.addEventListener('mousedown', (e) => { if (e.target === ui && e.button === 0) { ui.style.display = 'none'; UIWin.through(e); } }); } ui.style.display = 'flex'; }
    async function openPanel() { if (run) return; mount(); ui.innerHTML = '<div class="rf"><div class="rb">Abrindo a Fenda…</div></div>'; await refresh(); render(); }
    function closePanel() { if (ui) ui.style.display = 'none'; }
    function enterTab() {
        const left = Math.max(0, st.rewardCap - st.rewarded), page = Math.floor((sel - 1) / 100), max = st.startMax, g = sel + 9, L = D.layer(sel), known = st.deep >= g; let c = '';
        for (let i = 0; i < 10; i++) { const f = page * 100 + i * 10 + 1; c += '<button data-from="' + f + '" class="' + (f === sel ? 'on' : '') + '"' + (f > max ? ' disabled' : '') + '>Nível<br><b>' + f + '</b></button>'; }
        return '<p style="margin:0 0 6px">Uma masmorra sem fim que copia as criaturas do mundo e as deixa muito mais fortes. A cada 10 níveis há um guardião; vença-o e da próxima vez você pode começar logo depois dele.</p>' +
            '<div><span class="pill">Esta semana: <b>' + esc(st.mod.n) + '</b></span><span class="pill">' + esc(st.mod.d) + '</span></div><div class="st">' + c + '</div>' +
            (page > 0 || max > 100 ? '<p style="text-align:center;margin:0">' + (page > 0 ? '<button class="sm" data-page="-1">Níveis anteriores</button> ' : '') + (max > page * 100 + 100 ? '<button class="sm" data-page="1">Próximos níveis</button>' : '') + '</p>' : '') +
            '<div class="gd" style="--g:' + L.glow + '"><b>' + esc(L.n) + '</b> · níveis ' + sel + ' a ' + g + '<br><span style="opacity:.8">Guardião do nível ' + g + ': ' + (known ? esc(D.boss(g).n) + ' ✓' : 'ainda desconhecido') + '</span></div>' +
            '<p style="margin:4px 0;opacity:.85">Seu recorde: <b>' + (st.deep ? 'nível ' + st.deep : 'nenhum ainda') + '</b>. Prêmios (fragmentos e moedas, pelo correio): <b>' + left + '</b> de ' + st.rewardCap + ' corridas restantes hoje. Depois disso a pontuação ainda vale no placar.</p>' +
            '<p style="text-align:center;margin:12px 0 4px"><button class="go" data-go="1"' + (busy ? ' disabled' : '') + '>Entrar no nível ' + sel + '</button></p><p style="text-align:center;margin:0;opacity:.7;font-size:12px">Se você cair, a corrida termina e vale o que já desceu.</p>';
    }
    function render(msg) {
        if (!ui || ui.style.display === 'none') return; const tabs = [['enter', 'Entrar'], ['rank', 'Placar'], ['comm', 'Comunidade'], ['forge', 'Reforja']]; let b = '';
        if (tab === 'forge') b = window.Reforja ? Reforja.html() : '<p>Reforja indisponível.</p>';
        else if (!st) b = '<p>Não foi possível abrir a Fenda agora. Tente de novo em instantes.</p>';
        else if (tab === 'enter') b = enterTab();
        else if (tab === 'rank') {
            b = '<p style="margin:0 0 6px;opacity:.85">Placar desta semana (reinicia em ' + fmtLeft(st.left) + '). O pódio ganha prêmios na semana seguinte.</p>';
            if (st.prev) b += '<p style="margin:0 0 8px">🏆 Você ficou em <b>#' + st.prev.pos + '</b> na semana passada. ' + (st.prev.claimed ? '(prêmio resgatado)' : '<button class="sm" data-claim="prize">Resgatar prêmio</button>') + '</p>';
            b += '<table>' + (st.top.length ? st.top.map((r) => '<tr class="' + (st.me && st.me.pos === r.pos ? 'me' : '') + '"><td>#' + r.pos + '</td><td>' + esc(r.u) + '</td><td>nível ' + r.l + '</td><td style="text-align:right"><b>' + r.s + '</b></td></tr>').join('') : '<tr><td>Ninguém pontuou ainda. Seja o primeiro!</td></tr>') + '</table>';
            if (st.me && st.me.pos > 20) b += '<p style="margin:6px 0 0">Você: #' + st.me.pos + ' · ' + st.me.s + ' pts</p>'; b += '<p style="margin:8px 0 0;opacity:.7;font-size:12px">Pontos = nível alcançado x100 + 150 por guardião até ele.</p>';
        } else {
            const c = st.comm, pct = Math.min(100, Math.round(c.t / c.goal * 100));
            b = '<p style="margin:0 0 6px">Meta comunitária da semana: todos os níveis vencidos por todos os jogadores somam aqui. Bateu a meta, <b>todo mundo que participou</b> resgata um prêmio.</p><div class="bar"><i style="width:' + pct + '%"></i></div><p style="margin:2px 0 8px"><b>' + c.t + '</b> / ' + c.goal + ' níveis · sua contribuição: <b>' + c.mine + '</b></p>' +
                (c.claimed ? '<p>✅ Prêmio da semana resgatado.</p>' : c.claimable ? '<button class="go" data-claim="comm">Resgatar prêmio da comunidade</button>' : '<p style="opacity:.8">' + (c.t >= c.goal ? 'Você precisa vencer ao menos um nível nesta semana para participar.' : 'Faltam ' + (c.goal - c.t) + ' níveis.') + '</p>') + '<p style="opacity:.7;font-size:12px;margin:8px 0 0">Reinicia em ' + fmtLeft(st.left) + '.</p>';
        }
        ui.innerHTML = '<div class="rf"><div class="rh"><b>🔮 Fenda Instável</b><button class="sm" data-x="1">✕</button></div><div class="rt">' + tabs.map((t) => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div class="rb">' + (msg ? '<p style="color:#ffd27a;margin:0 0 6px">' + esc(msg) + '</p>' : '') + b + '</div></div>';
    }
    async function onClick(e) {
        if (e.target === ui) { closePanel(); return; }
        if (tab === 'forge' && window.Reforja && Reforja.click(e)) { render(); return; }
        const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
        if (d.x) closePanel(); else if (d.tab) { tab = d.tab; await refresh(); render(); } else if (d.from) { sel = +d.from; render(); } else if (d.page) { sel = Math.max(1, Math.min(st.startMax, (Math.floor((sel - 1) / 100) + (+d.page)) * 100 + 1)); render(); } else if (d.go) begin(sel);
        else if (d.claim) { try { const r = await api('/engage', { a: 'rclaim', w: d.claim }); if (r && r.ok) { st = r.state || st; render('Prêmio enviado ao seu correio!'); } else render((r && r.error) || 'Não foi possível resgatar.'); } catch (er) { render('Sem conexão.'); } }
    }
    function resultPanel(res, fell) {
        mount(); let b;
        if (!res || !res.ok) b = '<p>A corrida terminou, mas o resultado não foi confirmado' + (res && res.error ? ' (' + esc(res.error) + ')' : '') + '.</p>';
        else {
            const s0 = st ? st.startMax : 1; st = res.state || st; sel = 0; if (st) sel = st.startMax; try { const pr = (player.rift && typeof player.rift === 'object') ? player.rift : (player.rift = {}); pr.clr = (pr.clr | 0) + res.guards; if (st && st.deep > (pr.bl | 0)) pr.bl = st.deep; saveDataLogic(); } catch (e) { }
            b = '<p style="font-size:15px;margin:0 0 6px"><b>' + (fell ? 'Você caiu na Fenda.' : 'Você saiu da Fenda.') + '</b></p><p style="margin:2px 0">' + (res.fc ? 'Nível alcançado: <b>' + res.top + '</b> · ' : '') + 'Níveis vencidos: <b>' + res.fc + '</b>' + (res.guards ? ' · Guardiões: <b>' + res.guards + '</b>' : '') + ' · Tempo <b>' + Math.floor(res.secs / 60) + ':' + String(res.secs % 60).padStart(2, '0') + '</b></p><p style="margin:2px 0">Pontuação: <b>' + res.score + '</b>' + (res.newBest ? ' <span class="pill">novo recorde da semana!</span>' : '') + '</p>' +
                (res.shards || res.coins ? '<p style="margin:6px 0">🎁 Recompensa enviada ao <b>correio</b>: ' + res.coins + ' moedas e ' + res.shards + ' Fragmento(s) de Fenda.</p>' : res.capped ? '<p style="margin:6px 0;opacity:.85">Você já recebeu as recompensas das ' + st.rewardCap + ' corridas de hoje. A pontuação continua valendo no placar.</p>' : '') + (res.err ? '<p style="color:#ffd27a">' + esc(res.err) + '</p>' : '') +
                (st && st.startMax > s0 ? '<p style="margin:6px 0">🔓 Agora você pode começar do nível ' + st.startMax + '.</p>' : '');
        }
        ui.innerHTML = '<div class="rf"><div class="rh"><b>🔮 Resultado da Fenda</b><button class="sm" data-x="1">✕</button></div><div class="rb">' + b + '<p style="text-align:center;margin:10px 0 0"><button class="sm" data-tab="enter">Entrar de novo</button> <button class="sm" data-tab="rank">Ver placar</button> <button class="sm" data-x="1">Fechar</button></p></div></div>';
    }

    /* ---------- desenho e mundo ---------- */
    function drawEntity(ctx, o, T) { if (o.type === 'rift_gate') A.gate(ctx, o, T); else A.next(ctx, o, T, run && gameMaps.fenda ? gameMaps.fenda.rift.L.glow : null); }
    function drawFloor(g, V, T, m) { if (!m.rift) return false; A.floor(g, V, T, m); return true; }
    function drawGround(g, V, T) { if (!run || !gameMaps.fenda || !gameMaps.fenda.rift) return; const c = gameMaps.fenda.rift.L.glow; A.marks(g, gameMaps.fenda.entities, T, V, c); if (run.haz.length) A.hazards(g, run.haz, now(), c); }
    let dim = null;
    function drawTop(ctx, W, H, off) {   // semana da Penumbra: só se enxerga perto
        if (!run || !run.mod.dark || currentMap !== 'fenda') return; if (!dim) { dim = document.createElement('canvas'); dim.width = dim.height = 128; const g = dim.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(4,1,10,0)'); r.addColorStop(0.3, 'rgba(4,1,10,0)'); r.addColorStop(0.75, 'rgba(4,1,10,.86)'); r.addColorStop(1, 'rgba(4,1,10,.93)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
        let x = player.x + off.x, y = player.y + off.y - 14; if (window.Tilt && Tilt.on()) { const q = Tilt.proj(player.x, player.y); x = q.x; y = q.y - 14; } const R = 360; ctx.fillStyle = 'rgba(4,1,10,.93)'; const x0 = x - R, y0 = y - R; if (y0 > 0) ctx.fillRect(0, 0, W, y0); if (y + R < H) ctx.fillRect(0, y + R, W, H - y - R); if (x0 > 0) ctx.fillRect(0, y0, x0, R * 2); if (x + R < W) ctx.fillRect(x + R, y0, W - x - R, R * 2); ctx.drawImage(dim, x0, y0, R * 2, R * 2);
    }
    function place(maps) {   // admin: põe o portal de entrada perto do ponto de partida da Vila (uma vez)
        try { if (userRole !== 'admin') return; } catch (e) { return; }
        const lb = maps && maps.lumbridge; if (!lb || !lb.entities) return; if (!lb.c5 || typeof lb.c5 !== 'object') lb.c5 = {}; if (lb.c5.riftgate) return;
        if (lb.entities.some((o) => o && o.type === 'rift_gate')) { lb.c5.riftgate = true; return; }
        const sp = lb.spawn || { x: 400, y: 300 }; let p = null;
        try { p = window.Content && Content.findFree ? Content.findFree(lb, sp.x + 170, sp.y - 130, A.GW, A.GH) : null; } catch (e) { }
        if (!p) return; lb.entities.push({ id: 'c5_rift', type: 'rift_gate', name: 'Fenda Instável', x: p.x, y: p.y, w: A.GW, h: A.GH, active: true }); lb.c5.riftgate = true; try { Content.mark(); } catch (e) { }
    }
    function onLogin() {
        merge();
        try { if (player.rift && player.rift.run) { const o = player.rift.o; player.rift.run = 0; if (currentMap === 'fenda' || !gameMaps[currentMap]) switchMap(gameMaps[o && o.m] ? o.m : 'lumbridge', (o && o.x) || 400, (o && o.y) || 300); setTimeout(() => setActionText('A Fenda se fechou enquanto você estava fora.', '#b07aff'), 1500); } } catch (e) { }
        if (!tickT) tickT = setInterval(() => { try { onTick(); } catch (e) { console.error('[fenda]', e); } }, 100);
        if (!btnT) btnT = setInterval(tickBtn, 500);
    }
    function wire() {
        const oi = window.tryInteract; if (typeof oi === 'function') window.tryInteract = function (t) { if (interact(t)) { player.actionAnim = 15; return; } return oi.apply(this, arguments); };
        const rv = window.respawnAtVillage; if (typeof rv === 'function') window.respawnAtVillage = function () { if (run && currentMap === 'fenda') run.fell = 1; return rv.apply(this, arguments); };
        merge();
    }
    window.addEventListener('load', wire);
    window.Fendas = { active: () => !!run, open: openPanel, place, onLogin, drawEntity, drawFloor, drawGround, drawTop, merge, interact, cleanDB, startPlace, putAt, setGate, canPlace, goTo, where, placing: () => !!placing, _state: () => ({ run, st, gate }), _enter: (f) => run && enter(f), _begin: begin };
})();
