/* ============================================================
   MiniScape 2D - VIDA DOS ANIMAIS
   Vaca, ovelha, porco, cervo, javali, bode, galinha e coelho pastam, ciscam, comem as frutinhas dos arbustos e bebem água na beira.
   • Quem decide é o "host" do mapa, o mesmo que já move os bichos (update() no index.html). Vai para os outros, junto da posição, um número só:
     a = ação * 4 + lado. Cada tela anima sozinha a partir daí.
   • Frutinhas comidas ficam no servidor (wild em server.js), então quem chega depois vê o arbusto como está. Voltam uma a uma (HOLD e EACH).
   • Arbusto e água são procurados no próprio mapa: o que o Dev puser depois já vale, sem marcar nada.
   • Não pesa: cada bicho só procura o que fazer quando termina o que fazia, um bicho por passo do jogo.
   • Nada disto entra no mundo salvo (o estado fica em WeakMap, fora da peça). Modo Clássico: comportamento igual, sem as poses.
   Poses (gz) em pixelbeast.js e pixelmob.js; frutinhas em pixeldecor.js.
   ============================================================ */
(function (root) {
    'use strict';
    const GRAZE = 1, PECK = 2, BUSH = 3, DRINK = 4, RIGHT = 0, LEFT = 1, FRONT = 2, BACK = 3;
    const rand = Math.random, abs = Math.abs, now = () => performance.now();
    /* [focinho no chão, focinho no arbusto]: distância do meio do corpo, em unidades do mundo, para um bicho do tamanho padrão */
    const REACH = { cow: [42, 42], sheep: [34, 34], pig: [32, 34], deer: [40, 36], boar: [37, 38], goat: [38, 38], chicken: [13, 14], rabbit: [9, 12] };
    const HOLD = 40000, EACH = 12000;   // iguais aos do servidor: espera depois da última mordida e tempo de cada frutinha
    const BITE = 1300, BITE_AT = 700, RANGE = 420, THIRST = 650;   // até onde vão atrás de arbusto e de água, a partir de casa
    const DIET = { cow: 1, sheep: 1, pig: 1, deer: 1, boar: 1, chicken: 1, rabbit: 1 };

    /* espécie do desenho, ou null se não é um destes bichos */
    const kinds = new Map();
    function kindOf(o) {
        const k = o.dbKey || ''; let v = kinds.get(k); if (v && v.def === npcDB[k]) return v.sp;
        const def = npcDB[k], t = def && root.PX && PX.Kinds ? PX.Kinds.of(k, def) : null; let sp = def ? (t ? t.sp : def.species) : null;
        if (/^rf_/.test(k) || !(DIET[sp] || sp === 'goat')) sp = null; kinds.set(k, { def, sp }); return sp;
    }

    /* ---------------- frutinhas ---------------- */
    const fruit = Object.create(null);   // mapa -> arbusto -> { n: comidas, t: hora da última mordida }
    const keyOf = (b) => Math.round(b.x) + '_' + Math.round(b.y);
    const left = (e, t) => (e ? Math.max(0, e.n - (t - e.t < HOLD ? 0 : 1 + Math.floor((t - e.t - HOLD) / EACH))) : 0);
    /* quantas frutinhas o desenho tem: segue a conta do pixelbuild.js e da peça "bush" do pixeldecor.js (um dos três modelos é de flor) */
    function berries(b) { const n = Number(b.id); return [7, 0, 4][(isFinite(n) ? abs(Math.floor(n)) : 0) % 3]; }
    function eaten(b) { const m = fruit[currentMap]; if (!m) return 0; const e = m[keyOf(b)]; return e ? Math.min(berries(b), left(e, now())) : 0; }
    let queue = [], qmap = '', sent = null, ver = null, vmap = '';
    function bite(b) {
        const m = fruit[currentMap] || (fruit[currentMap] = Object.create(null)), k = keyOf(b), n = eaten(b) + 1; if (n > berries(b)) return false;
        m[k] = { n, t: now() }; if (qmap !== currentMap) { queue = []; qmap = currentMap; } if (!isOfflineMode) queue.push(k); pop(k, n); return true;
    }
    function pop(k, n) { if (!root.Art || !Art.burst) return; const p = k.split('_'); Art.burst(+p[0] + 14 + (n % 3) * 7, +p[1] + 20, '#e4544a', 3, 0.5); }

    /* ---------------- rede (chamado pelo /sync) ---------------- */
    function send(p) { sent = null; if (isMapHost && queue.length && qmap === p.map) { sent = { map: qmap, q: queue.splice(0, 20) }; p.wb = sent.q; } if (ver !== null && vmap === p.map) p.wv = ver; }
    function undo() { if (sent && sent.map === qmap) queue = sent.q.concat(queue); sent = null; }
    function recv(d, map) {
        sent = null; if (!d || !d.b || map !== currentMap) return; const t = now(), old = fruit[map], m = Object.create(null), first = vmap !== map;
        for (const k in d.b) { m[k] = { n: d.b[k][0], t: t - d.b[k][1] }; if (!first && !isMapHost && left(m[k], t) > left(old && old[k], t)) pop(k, m[k].n); }
        if (qmap === map) queue.forEach((k) => { m[k] = { n: left(m[k], t) + 1, t }; });   // mordidas que ainda não foram enviadas
        fruit[map] = m; ver = d.v; vmap = map;
    }

    /* ---------------- o que cada bicho está fazendo ---------------- */
    const S = new WeakMap();   // bicho -> { code, t0: quando começou, plan, bad: alvos que não deram certo }
    /* o que ele fazia antes, para se levantar devagar em vez de pular para de pé */
    const quit = (s) => { if (s.code) { s.was = s.code; s.t1 = now(); } s.code = 0; };
    const st = (o) => { let s = S.get(o); if (!s) S.set(o, (s = { code: 0, t0: 0, plan: null, bad: null })); return s; };
    function set(o, code) { const s = st(o); if (s.code !== code) { if (!code) quit(s); s.code = code; s.t0 = now(); } }
    const code = (o) => { const s = S.get(o); return s ? s.code : 0; };
    function stop(o) { const s = S.get(o); if (s && (s.plan || s.code)) { s.plan = null; s.code = 0; s.was = 0; } }

    /* o chão ali é de grama? (não há caminho, pedra nem água pintados por cima) */
    function grass(cur, x, y) { let c = null; for (const q of cur) if (q && q.type === 'paint' && x >= q.x && x < q.x + (q.w || 40) && y >= q.y && y < q.y + (q.h || 40)) c = q.color; return c === null || c === '#27ae60'; }
    /* caminho reto livre de (x0, y0) a (x1, y1), pelos pés */
    function clear(o, cur, m, x0, y0, x1, y1, skip) {
        const hw = (o.w || 30) * 0.35 + 1, hh = Math.max(8, (o.h || 30) * 0.4), dx = x1 - x0, dy = y1 - y0;
        for (const q of cur) {
            if (!q || !q.active || q === o || q === skip || q.type === 'paint' || q.type === 'enemy' || q.type === 'ground_item' || q.x > Math.max(x0, x1) + 60 || q.x + (q.w || 30) < Math.min(x0, x1) - 60 || q.y > Math.max(y0, y1) + 60 || q.y + (q.h || 30) < Math.min(y0, y1) - 60) continue;
            const h = getHitbox(q); if (!h) continue; let a = 0, b = 1, hit = true;
            for (const [p, d, lo, hi] of [[x0, dx, h.x - hw, h.x + h.w + hw], [y0, dy, h.y, h.y + h.h + hh]]) {
                if (abs(d) < 0.01) { if (p <= lo || p >= hi) { hit = false; break; } continue; }
                const u = (lo - p) / d, v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); if (a >= b) { hit = false; break; }
            }
            if (hit) return false;
        }
        const n = Math.ceil(Math.hypot(dx, dy) / 14); for (let i = 1; i < n; i++) if (Art.isWater(m, x0 + dx * i / n, y0 + dy * i / n - 3)) return false;
        return true;
    }
    const size = (o, sp) => { const D = root.PX && PX.Mob && PX.Mob.SP[sp]; return (o.w || 30) / (D ? D.w : o.w || 30); };
    const home = (o) => [o.homeX + (o.w || 30) / 2, o.homeY + (o.h || 30)];
    const spoiled = (s, k, t) => s.bad && s.bad[k] > t;

    function findBush(o, s, sp, cur, m, fx, fy) {
        const t = now(), [hx, hy] = home(o), r = REACH[sp][1] * size(o, sp), bw = Math.max(10, (o.w || 30) * 0.7) / 2, L = [];
        for (const b of cur) if (b && b.kind === 'bush' && b.type === 'decor' && b.active !== false && Math.hypot(b.x + b.w / 2 - hx, b.y + b.h - hy) < RANGE && berries(b) > eaten(b) && !spoiled(s, keyOf(b), t)) L.push(b);
        L.sort((p, q) => Math.hypot(p.x - fx, p.y - fy) - Math.hypot(q.x - fx, q.y - fy));
        for (const b of L.slice(0, 4)) {
            const h = getHitbox(b) || { x: b.x, y: b.y, w: b.w, h: b.h }, sides = fx < b.x + b.w / 2 ? [RIGHT, LEFT] : [LEFT, RIGHT];
            for (const dir of sides) {
                if (cur.some((q) => { const p = q && q !== o && q.type === 'enemy' && q.active && S.get(q); return p && p.plan && p.plan.bush === b && p.plan.dir === dir; })) continue;   // esse lado já tem dono
                const y = h.y + h.h + 1, gap = Math.max(bw + 3, r - 9), x = dir === RIGHT ? h.x - gap : h.x + h.w + gap;
                if (clear(o, cur, m, fx, fy, x, y, null)) return { k: BUSH, x, y, dir, bush: b, key: keyOf(b), left: 2 + Math.floor(rand() * 3) };
            }
        }
        return null;
    }
    /* beiras do mapa: [lado, x, y] onde o seco vira água funda o bastante. Guardado até alguém mudar a pintura do mapa (o Dev pode ter feito um lago); confere no máximo uma vez por minuto */
    const shores = { m: null, t: 0, sig: '', L: [] };
    function shore(m) {
        const t = now(); if (shores.m === m && t - shores.t < 60000) return shores.L;
        let n = 0, sum = 0; for (const q of m.entities) if (q && q.type === 'paint') { n++; sum += q.x * 3 + q.y * 7 + (q.w || 0) + (q.h || 0) + (q.color === '#3498db' ? 1e6 : 0); }
        const sig = m.id + ':' + n + ':' + sum; shores.t = t; if (shores.m === m && shores.sig === sig) return shores.L; shores.sig = sig;
        const L = [], W = m.width || 800, H = m.height || 600, G = 20, wet = (x, y) => Art.isWater(m, x, y);
        for (let y = 50; y < H - 30; y += G) for (let x = 30; x < W - 30; x += G) {
            if (wet(x, y) || (Art.isDeck && Art.isDeck(m, x, y))) continue;   // de cima da ponte ninguém bebe
            for (const [dir, ux, uy] of WAYS) if (wet(x + ux * G, y + uy * G) && wet(x + ux * (G + 25), y + uy * (G + 25))) { let e = 1; while (e < G && !wet(x + ux * e, y + uy * e)) e++; L.push([dir, x + ux * e, y + uy * e, ux, uy]); }
        }
        shores.m = m; shores.L = L; return L;
    }
    const WAYS = [[RIGHT, 1, 0], [LEFT, -1, 0], [FRONT, 0, 1], [BACK, 0, -1]];
    function findWater(o, s, sp, cur, m, fx, fy) {
        const t = now(), [hx, hy] = home(o), r = REACH[sp][0] * size(o, sp), C = [];
        for (const [dir, ex, ey, ux, uy] of shore(m)) {
            const g = ux ? r - 5 : 5, x = ex - ux * g, y = ey - uy * g; if (abs(x - hx) > THIRST || abs(y - hy) > THIRST || Art.isWater(m, x, y - 3)) continue;
            const key = 'w' + Math.round(x / 40) + '_' + Math.round(y / 40); if (!spoiled(s, key, t)) C.push({ k: DRINK, x, y, dir, key, d: Math.hypot(x - fx, y - fy) + (ux ? 0 : 60) + rand() * 80 });   // de lado se vê melhor; o sorteio espalha os bichos pela beira
        }
        C.sort((p, q) => p.d - q.d);
        const seen = new Set(); for (const c of C) {   // até 10 trechos diferentes da beira
            if (seen.has(c.key)) continue; if (seen.add(c.key).size > 10) break;
            if (cur.some((q) => { const p = q && q !== o && q.type === 'enemy' && q.active && S.get(q); return p && p.plan && p.plan.k === DRINK && Math.hypot(p.plan.x - c.x, p.plan.y - c.y) < 34; })) continue;
            if (clear(o, cur, m, fx, fy, c.x, c.y, null)) return c;
        }
        return null;
    }
    let turn = -1;   // passo do jogo em que alguém já procurou: um bicho por passo
    function choose(o, s, sp, cur, m, want) {   // want: ação pedida (start)
        const ow = o.w || 30, oh = o.h || 30, fx = o.x + ow / 2, fy = o.y + oh, t = now(), p = want ? [0.7, 0.7, 0, 0.3][want - 1] : rand(); let plan = null; if (want) { s.bad = null; s.wet = 0; }
        if (p < 0.24) plan = findBush(o, s, sp, cur, m, fx, fy);
        else if (p < 0.42 && !(s.wet > t)) { plan = findWater(o, s, sp, cur, m, fx, fy); if (!plan) s.wet = t + 90000; }   // sem água por perto: só olha de novo bem depois
        if (!plan && p < 0.82 && !(want > PECK)) { if (sp === 'chicken') plan = { k: PECK }; else if (sp === 'pig' || sp === 'boar' || grass(cur, fx, fy)) plan = { k: GRAZE }; }
        if (plan && plan.x === undefined) { plan.here = 1; plan.dir = o._a && o._a.face < 0 ? LEFT : RIGHT; }
        if (plan) { plan.go = 0; plan.end = 0; } return plan;
    }
    function finish(o, s, bad) { if (bad && s.plan.key) { (s.bad || (s.bad = Object.create(null)))[s.plan.key] = now() + 60000; } s.plan = null; quit(s); o._wt = 0; o._idle = 40 + rand() * 160; return true; }

    /* um passo do bicho sossegado (só no host). true = está ocupado; false = passeia como sempre */
    function step(o, cur, m, spd, ow, oh, tick) {
        const sp = kindOf(o); if (!sp) return false; const s = st(o);
        if (!s.plan) {
            s.code = 0;   // acabou de virar host: o que veio da rede não vale mais
            if (o._wt > 0 || !(o._idle <= 1) || turn === tick) return false; turn = tick;
            s.plan = choose(o, s, sp, cur, m); if (!s.plan) return false;
        }
        const P = s.plan, t = now();
        if (!P.here) {   // a caminho
            const ex = P.x - ow / 2 - o.x, ey = P.y - oh - o.y, ed = Math.hypot(ex, ey);
            if (ed > 1.5) {
                const x = o.x, y = o.y; mobStep(o, cur, ex, ey, ed, Math.min(ed, spd * 0.5), ow, oh);
                if (abs(o.x - x) + abs(o.y - y) < 0.04) { if (++P.stuck > 25) { if (P.k === DRINK && ed < 14) { P.here = 1; return true; } return finish(o, s, true); } } else P.stuck = P.stuck > 0 ? P.stuck - 0.5 : 0;
                if (++P.go > 4000) return finish(o, s, true); return true;
            }
            P.here = 1; return true;
        }
        if (P.key && Math.hypot(P.x - ow / 2 - o.x, P.y - oh - o.y) > 24) return finish(o, s);   // renasceu ou foi empurrado para longe
        if (!P.end) {   // chegou: começa
            P.end = t + (P.k === BUSH ? 60000 : P.k === DRINK ? 5500 + rand() * 4000 : 5000 + rand() * 7000); P.t0 = t; P.n = 0; set(o, P.k * 4 + P.dir); return true;
        }
        if (P.k === BUSH) {
            if (P.bush.active === false || cur.indexOf(P.bush) < 0) return finish(o, s);
            if (Math.floor((t - P.t0 + BITE - BITE_AT) / BITE) > P.n) { P.n++; if (!bite(P.bush)) return finish(o, s); P.left--; }
            if ((P.left <= 0 || eaten(P.bush) >= berries(P.bush)) && t - P.t0 > P.n * BITE) return finish(o, s);
        }
        return t > P.end ? finish(o, s) : true;
    }

    /* manda o bicho fazer uma ação já (testes): 1 pastar/ciscar, 3 arbusto, 4 beber. Devolve o plano ou null */
    function start(o, want) { const sp = kindOf(o), m = gameMaps[currentMap]; if (!sp) return null; const s = st(o); s.code = 0; return (s.plan = choose(o, s, sp, m.entities, m, want)); }

    /* ---------------- na tela ---------------- */
    /* pose do bicho agora, ou null: { view, face, gz } */
    const UP = 420, STEPS = [8, 1, 9];   // tempo para abaixar ou levantar, em três poses
    const out = { view: 'side', face: 1, gz: 0, act: 0, ms: 0 };
    function pose(o, a, sp) {
        const s = S.get(o), up = s && !s.code && s.was && now() - s.t1 < UP; if (!s || !(s.code || up) || o.aggroTarget || a.mv > 0.35 || !REACH[sp]) return null;
        const c0 = up ? s.was : s.code, act = c0 >> 2, dir = c0 & 3, ms = now() - (up ? s.t1 : s.t0); let gz = 0;
        if (up) gz = act === BUSH ? 0 : STEPS[2 - Math.min(2, ms / UP * 3 | 0)];
        else if (ms < UP && act !== BUSH) gz = STEPS[ms / UP * 3 | 0];
        else if (act === GRAZE) { const c = (ms + (a.seed * 100 | 0)) % 4600; gz = c > 4300 ? 9 : c > 3900 ? 1 : c > 3750 ? 9 : (c / 380 | 0) & 1 ? 3 : 2; }   // mastiga e de vez em quando ergue a cabeça
        else if (act === PECK) { const c = ms % 3400; gz = c < 1500 ? ((c / 170 | 0) % 3 === 2 ? 1 : 2) : c < 1800 ? 0 : c < 2900 ? 6 + ((c / 150 | 0) & 1) : 0; }   // bica, olha, cisca com o pé, olha
        else if (act === BUSH) { const c = ms % BITE; gz = c < 450 || c > 950 ? 4 : 5; }
        else if (act === DRINK) { const c = ms % 3600; gz = sp === 'chicken' ? (ms % 1500 < 800 ? 2 : 5) : c > 3400 ? 9 : c > 3050 ? 1 : c > 2900 ? 9 : (c / 420 | 0) & 1 ? 3 : 2; }   // a galinha ergue o bico para engolir
        out.view = dir === FRONT ? 'front' : 'side'; out.face = dir === LEFT || (dir === BACK && a.seed % 2 < 1) ? -1 : 1; out.dir = dir;   // água acima dele: de perfil na beira (de costas o corpo esconderia a cabeça)
        out.gz = gz; out.act = act; out.ms = ms;
        a.view = out.view; if (dir !== FRONT) a.face = out.face; a.vc = 0; a.flip = 0; return out;   // ao terminar continua virado para o mesmo lado
    }
    /* gotas e anéis na água, folhinhas e terra: poucos retângulos em cima do desenho, sem partícula guardada */
    function fx(ctx, o, p, sp, x, y) {
        const k = size(o, sp), r = REACH[sp][0] * k, sx = p.view === 'side' ? x + p.face * r : x, R = Math.round, ga = ctx.globalAlpha;
        if (p.act === DRINK) {
            const wy = p.view === 'front' ? y + 3 : p.dir === BACK ? y - 7 : y - 1; ctx.strokeStyle = '#e4f6ff'; ctx.lineWidth = 1.5;
            for (let i = 0; i < 2; i++) { const u = (p.ms / 1100 + i / 2) % 1; ctx.globalAlpha = ga * (1 - u) * 0.75; ctx.beginPath(); ctx.ellipse(sx + p.face * 2, wy, 3 + u * 11, 1.2 + u * 4, 0, 0, 6.284); ctx.stroke(); }
        } else if ((p.act === GRAZE && p.gz === 3) || (p.act === PECK && p.gz > 5)) {
            const peck = p.act === PECK, u = (p.ms % 300) / 300, bx = peck ? x - p.face * 6 : sx; ctx.globalAlpha = ga * (1 - u * 0.7); ctx.fillStyle = peck ? '#8a6238' : sp === 'pig' || sp === 'boar' ? '#7a5a38' : '#8fd86a';
            for (let i = 0; i < 3; i++) { const d = peck ? -p.face * (4 + i * 3) * u : (i - 1) * 6 * u; ctx.fillRect(R((bx + d) / 2) * 2, R((y - 1 - Math.sin(u * 3.1) * (4 + i * 2)) / 2) * 2, 2, 2); }
        }
        ctx.globalAlpha = ga;
    }
    root.Wildlife = { kindOf, eaten, berries, bite, step, start, stop, set, code, pose, fx, send, undo, recv, keyOf, state: S, HOLD, EACH };
})(window);
