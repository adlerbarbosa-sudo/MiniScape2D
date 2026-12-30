'use strict';
/* Dragonmoor — MISSÕES VIVAS: o mundo visto por quem pede. Lê o mapa salvo e diz quem mora onde, o que há por perto (bichos, árvores, rochas, água) e a distância entre os lugares.
   Refeito só quando o mundo muda (ver). Nada é coordenada fixa: NPC novo, cidade redesenhada ou mapa novo entram sozinhos. */
const D = require('./mvdata.js'), P = require('./mvpt.js'), PF = require('./public/mvperfil.js'), BAL = require('./public/balance.js'), E = require('./public/econ.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), HID = /^(casa|guilda_|fenda|base_guilda$)/;
module.exports = function createMundo(o) {   // o: { world, ver, npcs, items, extra(): [{ map, id, dbKey, name, vida, vv, ref, titulo }] (moradores do mundo vivo, mvvivo.js), quem(mapa, peça): ofício e jeito de quem tem nome próprio }
    let seen, X = null; const lv = new Map();
    function build() {
        const M = o.world() || {}, N = o.npcs() || {}, I = o.items() || {}, R = { cast: new Map(), at: {}, adj: {}, mobs: {}, res: {}, nome: {}, eid: {}, loja: {}, dist: new Map() }; lv.clear();
        const put = (map, e, dbKey, def, ord) => { const k = map + ':' + dbKey + (ord ? '#' + ord : ''), nm = String(e.name || def.name || dbKey), seu = !e.vv && !!def.name && nm !== def.name, pf = PF.perfil(dbKey, seu ? Object.assign({}, def, { name: nm, vida: Object.assign({ g: PF.sexo(nm) }, o.quem ? o.quem(map, e.id) : null, def.vida) }) : def, k); const c = { k, map, id: e.id, dbKey, ord: seu ? 0 : ord, nome: nm, x: Math.round(e.x + (e.w || 30) / 2), y: Math.round(e.y + (e.h || 44)), pf, r: P.npc(nm, pf.g), vv: e.vv || '', ref: e.ref || '' }; if (e.titulo) pf.titulo = e.titulo[pf.g === 'f' ? 1 : 0]; R.cast.set(k, c); (R.at[map] || (R.at[map] = [])).push(c); R.eid[map + '|' + e.id] = k; };
        for (const k of Object.keys(M)) {
            const m = M[k]; if (!m || !Array.isArray(m.entities)) continue; R.nome[k] = P.place(m.name || k); const a = R.adj[k] = [], mb = R.mobs[k] = {}, rs = R.res[k] = { tree: [], rock: {}, fish: [], farm: 0, home: [], deco: [] }, cnt = {}, L = [];
            for (const e of Array.isArray(m.edges) ? m.edges : []) if (e && e.to && M[e.to] && !HID.test(e.to)) a.push(e.to);
            for (const e of m.entities) {
                if (!e) continue; if (e.destMap && e.active !== false && M[e.destMap] && !HID.test(e.destMap) && !e.royal) a.push(e.destMap); const fx = e.x + (e.w || 30) / 2, fy = e.y + (e.h || 30);
                if (e.type === 'npc') { if (N[e.dbKey]) L.push(e); } else if (e.type === 'enemy') { const d = N[e.dbKey]; if (!d || d.group === 'chefe' || e.wb || e.vv) continue; mb[e.dbKey] = (mb[e.dbKey] || 0) + 1; rs.home.push([Math.round(fx), Math.round(fy)]); }
                else if (e.type === 'tree') rs.tree.push([Math.round(fx), Math.round(fy + 16)]); else if (/^rock_/.test(e.type)) (rs.rock[e.type] || (rs.rock[e.type] = [])).push([Math.round(fx), Math.round(fy + 16)]); else if (e.type === 'fishing_spot') rs.fish.push([Math.round(fx), Math.round(fy)]); else if (e.type === 'farm_plot') rs.farm++;
                else if (e.type === 'decor' && /^(bench|barrel|crates|well|flowerbed|planter|noticeboard|statue|haystack|woodpile|cart|jars|royal_sofa|bookcase|bust)$/.test(e.kind)) rs.deco.push([Math.round(fx), Math.round(fy + 18)]);
            }
            L.sort((p, q) => (String(p.id) < String(q.id) ? -1 : 1)); for (const e of L) { const n = cnt[e.dbKey] = (cnt[e.dbKey] || 0) + 1; put(k, e, e.dbKey, N[e.dbKey], n - 1); }
        }
        for (const e of o.extra ? o.extra() : []) put(e.map, { id: e.id, x: e.x || 0, y: e.y || 0, w: 0, h: 0, vv: e.vv, ref: e.ref, titulo: e.titulo, name: e.name }, e.dbKey, { name: e.name, vida: e.vida }, 0);
        for (const k of Object.keys(N)) for (const p of String((N[k] || {}).shopStr || '').split('|')) { const a = p.split(','), n = a[0].trim(), c = +a[1]; if (n && c > 0) { const q = Math.max(1, (I[n] && I[n].shopQty) || 1), u = c / q; if (!own(R.loja, n) || u < R.loja[n]) R.loja[n] = u; } }   // o preço mais baixo em que se compra cada coisa: missão nunca paga mais que isso
        X = R; X.v = seen; return R;
    }
    const get = () => { const v = o.ver(); if (!X || v !== seen) { seen = v; build(); } return X; };
    /* mapas até h passagens de distância: [[mapa, distância]] */
    function near(map, h) { const R = get(), key = map + '|' + h; let r = R.dist.get(key); if (r) return r; r = [[map, 0]]; const s = new Set([map]); for (let i = 0; i < r.length; i++) { const [m, d] = r[i]; if (d >= h) continue; for (const t of R.adj[m] || []) if (!s.has(t)) { s.add(t); r.push([t, d + 1]); } } if (R.dist.size > 900) R.dist.clear(); R.dist.set(key, r); return r; }
    const far = (a, b) => { for (const q of near(a, 30)) if (q[0] === b) return q[1]; return -1; };
    /* a cidade de quem mora ou trabalha neste mapa: o próprio mapa, se tem gente bastante; senão a cidade mais perto (a loja do ferreiro é da cidade em volta) */
    const people = (m) => (get().at[m] || []).length; function city(map) { const R = get(), key = 'c|' + map; if (R.dist.has(key)) return R.dist.get(key); let r = map; if (people(map) < 5) for (const q of near(map, 2)) if (people(q[0]) >= 5) { r = q[0]; break; } R.dist.set(key, r); return r; }
    const level = (sp) => { if (lv.has(sp)) return lv.get(sp); const d = (o.npcs() || {})[sp], v = d ? BAL.mobLevelOf(d) : 0; lv.set(sp, v); return v; };
    /* bichos que cabem no nível L, perto de casa: [{ sp, map, d, lv, c }] */
    function prey(map, L, classes) { const R = get(), N = o.npcs() || {}, out = []; for (const [m, d] of near(map, 2)) for (const sp of Object.keys(R.mobs[m] || {})) { const l = level(sp), c = D.classeDe(sp, (N[sp] || {}).name); if (!c || (classes && !classes.includes(c)) || l > L * 1.1 + 3 || R.mobs[m][sp] < 2) continue; if (N[sp].behavior === 'passive') continue; out.push({ sp, map: m, d, lv: l, c, n: R.mobs[m][sp] }); } return out; }
    const lootOf = (sp, n) => { for (const p of String(((o.npcs() || {})[sp] || {}).lootStr || '').split('|')) { const a = p.split(','); if (a[0].trim() === n) return +a[1] || 0; } return 0; };
    /* dá para conseguir esta coisa por perto, com este nível? sk(perícia) = nível do jogador */
    function can(map, n, L, sk, deep) {
        const t = D.ITENS[n], I = o.items() || {}; if (!t || !own(I, n)) return false; const f = t[4], R = get(), N = near(map, 2);
        if (f === 'lenha') return N.some(([m]) => R.res[m].tree.length && mix(m) >= 0.5); if (/^rocha:/.test(f)) return sk('mining') >= t[5] && N.some(([m]) => R.res[m].rock[f.slice(6)]); if (f === 'pesca') return N.some(([m]) => R.res[m].fish.length);
        if (f === 'horta') return own(R.loja, n) ? N.some(([m]) => sells(m, n)) || (N.some(([m]) => R.res[m].farm) && sk('farming') >= t[5]) : N.some(([m]) => R.res[m].farm) && sk('farming') >= t[5];
        if (/^fogo:/.test(f)) return !deep && can(map, f.slice(5), L, sk, 1); if (f === 'forja') return sk('mining') >= (t[5] || 1) && sk('smithing') >= (t[5] || 1) && N.some(([m]) => R.res[m].rock.rock_iron || R.res[m].rock.rock_copper); if (f === 'loja') return N.some(([m]) => sells(m, n));
        for (const [m] of N) for (const sp of Object.keys(R.mobs[m] || {})) if (level(sp) <= L * 1.1 + 3 && lootOf(sp, n) >= 0.3) return true; return false;
    }
    const sells = (m, n) => (get().at[m] || []).some((c) => String(((o.npcs() || {})[c.dbKey] || {}).shopStr || '').split('|').some((p) => p.split(',')[0].trim() === n));
    const mix = (m) => { const T = E.TREE_MIX || E.MIX; const l = T && T[m]; if (!l) return 1; const q = l.find((x) => x[0] === 'normal'); return q ? q[1] : 0; };
    return { get, near, far, city, people, prey, level, can, npc: (k) => get().cast.get(k) || null, byId: (map, id) => get().eid[map + '|' + id], at: (m) => get().at[m] || [], res: (m) => get().res[m], nome: (m) => get().nome[m] || P.place(m), size: (m) => { const x = (o.world() || {})[m] || {}; return [x.width || 800, x.height || 600]; }, loja: (n) => get().loja[n] || 0, bust: () => { X = null; } };
};
