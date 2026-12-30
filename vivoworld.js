'use strict';
/* Dragonmoor — VILA VIVA: onde ficam os lugares (PLACES, em vivodata.js) no mapa salvo e por quais mapas se passa de um a outro.
   Nada é coordenada fixa: muda a cidade, muda o lugar. O resultado fica guardado até o mundo mudar (ver = versão do mapa). */
const D0 = require('./vivodata.js'), IL = require('./public/itemlevel.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), list = (v) => (Array.isArray(v) ? v : [v]);
const SIDE = { w: (e, m) => [16, (e.a + e.b) / 2], e: (e, m) => [m.width - 16, (e.a + e.b) / 2], n: (e) => [(e.a + e.b) / 2, 16], s: (e, m) => [(e.a + e.b) / 2, m.height - 16] };

module.exports = function createWorld(o, D) { D = D || D0;   // o: { world(): mapas, ver(): versão, items(): catálogo }
    let memo = new Map(), seen, mats = {};
    const W = () => o.world() || {}, fresh = () => { const v = o.ver(); if (v !== seen) { seen = v; memo = new Map(); mats = {}; } };
    const foot = (e) => { const x = e.x + (e.w || 30) / 2, b = e.y + (e.h || 30); if (e.type === 'npc') return [x, b]; if (e.type === 'portal') return e.gx !== undefined ? [e.gx, e.gy + 24] : [x, b + 20]; if (e.type === 'house') return [x, b + 22]; if (e.type === 'tree') return [x + ((e.w || 70) * 0.32), b + 4]; return [x, b + 14]; };
    function find(q) {   // todos os pontos que servem para uma busca
        const M = W(), out = []; let maps = q.m ? [q.m] : Object.keys(M).filter((k) => q.in && q.in.test(k)).sort();
        for (const k of maps) {
            const m = M[k]; if (!m || !Array.isArray(m.entities)) continue;
            if (q.edge) { const e = (m.edges || []).find((x) => x.to === q.edge); if (!e) continue; const p = SIDE[e.d](e, m), v = { w: [1, 0], e: [-1, 0], n: [0, 1], s: [0, -1] }[e.d]; for (const s of [0, 1, -1]) out.push({ m: k, x: p[0] + v[0] * 95 + Math.abs(v[1]) * s * 46, y: p[1] + v[1] * 95 + Math.abs(v[0]) * s * 46 }); continue; }
            for (const e of m.entities) {
                if (!e || e.active === false && e.type !== 'enemy' && e.type !== 'tree' || !list(q.t).includes(e.type)) continue;
                if (q.id !== undefined && q.id !== e.id) continue; if (q.style && !q.style.includes(e.style)) continue; if (q.kind && !q.kind.includes(e.type === 'enemy' ? e.dbKey : e.kind)) continue; if (q.to && !q.to.test(e.destMap || '')) continue;
                const f = foot(e); out.push({ m: k, x: Math.round(f[0]), y: Math.round(f[1] + (q.dy || 0)) });
            }
        }
        return out;
    }
    function spots(name) { fresh(); let l = memo.get(name); if (l) return l; l = []; for (const q of D.PLACES[name] || []) { l = find(q); if (l.length) { l = q.many || q.edge ? l : l.slice(0, 1); break; } } if (!l.length && /^mata:\w+:\w+$/.test(name)) { const [, m, sp] = name.split(':'); l = find({ m, t: 'enemy', kind: [sp] }); if (!l.length) l = spots('mata:' + m); } if (name === 'minas' || name === 'arvores') l = calm(l); if (name === 'lavoura' && l.length && l.length < 14) l = canteiros(l); memo.set(name, l); return l; }
    /* roça pequena: abre canteiros em volta, fora das casas, para ninguém plantar no mesmo palmo de chão */
    function canteiros(l) { const out = l.slice(), A = [[-95, 50], [95, 55], [0, 105], [-150, -20], [150, -10], [-60, 165], [80, 170], [-210, 70], [210, 80]]; for (const [dx, dy] of A) for (const p of l) { if (out.length >= 24) return out; const m = W()[p.m] || {}, x = p.x + dx, y = p.y + dy; if (x < 110 || y < 130 || x > (m.width || 800) - 110 || y > (m.height || 600) - 110 || out.some((q) => q.m === p.m && Math.hypot(q.x - x, q.y - y) < 70) || (m.entities || []).some((e) => e && ['house', 'house_wall', 'portal', 'bank'].includes(e.type) && x > e.x - 24 && x < e.x + (e.w || 30) + 24 && y > e.y - 10 && y < e.y + (e.h || 30) + 26)) continue; out.push({ m: p.m, x, y }); } return out; }
    /* quem trabalha sozinho escolhe o canto com menos bicho bravo por perto (fica com o terço mais sossegado) */
    function calm(l) {
        if (l.length < 6) return l; const N = o.npcs ? o.npcs() || {} : {}, bad = {}, near = (p) => { const B = bad[p.m] || (bad[p.m] = ((W()[p.m] || {}).entities || []).filter((e) => e && e.type === 'enemy' && N[e.dbKey] && N[e.dbKey].behavior === 'aggressive')); let d = 1e9; for (const e of B) d = Math.min(d, Math.hypot(e.x - p.x, e.y - p.y)); return d; };
        return l.map((p) => [p, near(p)]).sort((a, b) => b[1] - a[1]).slice(0, Math.max(5, Math.ceil(l.length / 3))).map((q) => q[0]);
    }
    function place(name, n) { const l = spots(name); return l.length ? l[(((n | 0) * 7) % l.length + l.length) % l.length] : null; }
    const gate = (name, n) => { const l = spots(name); return l.length ? l[(n | 0) % l.length] : null; };
    function legs(a, b) {   // caminho por mapas: a passagem mais curta em número de mapas
        fresh(); if (a.m === b.m) return [{ m: a.m, a: [a.x, a.y], b: [b.x, b.y] }]; const key = '>' + a.m + '>' + b.m, M = W(); let R = memo.get(key);
        if (!R) { const from = { [a.m]: null }, Q = [a.m]; while (Q.length && !own(from, b.m)) { const k = Q.shift(); for (const e of (M[k] && M[k].edges) || []) if (M[e.to] && !own(from, e.to)) { from[e.to] = [k, e]; Q.push(e.to); } } R = []; if (own(from, b.m)) for (let k = b.m; from[k]; k = from[k][0]) R.unshift(from[k]); memo.set(key, R); }
        if (!R.length) return [{ m: b.m, a: [b.x, b.y], b: [b.x, b.y] }];   // sem caminho a pé: aparece lá
        const out = []; let p = [a.x, a.y]; for (const [k, e] of R) { out.push({ m: k, a: p, b: SIDE[e.d](e, M[k]) }); p = SIDE[e.td]({ a: e.ta, b: e.tb }, M[e.to]); } out.push({ m: b.m, a: p, b: [b.x, b.y] }); return out;
    }
    /* chuva na vila agora, 0 a 0,75: a mesma conta de public/env.js (REGIONS: rain da região, noise, profile), para o servidor saber quando correr dela */
    const SLOT = 360000, sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, hs = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
    const K = D.CHUVA, rain = (t) => { if (!K) return 0; const i = Math.floor(t / SLOT), f = t / SLOT - i, a = hs('R:' + i), b = hs('R:' + (i + 1)), n = a + (b - a) * f * f * (3 - 2 * f); return K[0] + K[1] * sst(1 - K[2] - 0.1, 1 - K[2] + 0.1, n); };
    const recipe = (i) => { fresh(); if (mats[i]) return mats[i]; const it = o.items() && own(o.items(), i) ? o.items()[i] : null; return (mats[i] = String((it && it.recipe) || '').split('|').map((p) => p.split(',')).map((p) => [p[0].trim(), parseInt(p[1])]).filter((p) => p[0] && p[1] > 0)); };
    /* nível a mais numa peça da vitrine: o que o Ferreiro cobraria do jogador (moedas e material), com 15% a mais. Nunca sai mais barato que melhorar */
    const VAL = { 'Iron Bar': 14, 'Steel Bar': 40, 'Wolf Pelt': 16, 'Deer Hide': 14, 'Cowhide': 12, 'Logs': 6 };
    const upCost = (i, up) => { const r = IL.row(i); if (!r) return 0; const c = IL.cost(i, r.a, Math.min(r.b, r.a + up)); return Math.ceil((c.coins + c.mats.reduce((a, m) => a + (VAL[m[0]] || 60) * m[1], 0)) * 1.15); };
    return { place: (n, i) => (/^portao/.test(n) ? gate(n, i) : place(n, i)), spots, legs, recipe, upCost, rain };
};
