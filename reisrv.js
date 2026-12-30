'use strict';
/* Dragonmoor — MISSÕES DO REI no servidor: fama por cidade, carta, missão, luta final, nota, audiência e o painel do Admin.
   Tabelas em reidata.js, contas em reisim.js, como a missão nasce em reimissao.js, palavras em reitexto.js. Tela: public/rei.js e public/reiadm.js. O evento do Admin (royalfavor.js) é outra coisa e continua igual; daqui só se usa royal.award.
   • Guardado em db.rei = { on, d } (d em texto): fora do mundo salvo, trocado no máximo 1 vez por minuto e na hora em todo passo que importa (carta aceita, luta, prêmio).
   • A luta final vive só na memória: são criaturas com número próprio (9700000 a 9739999), que só apanham de quem foi chamado. Servidor que reinicia no meio desfaz a luta sem gastar tentativa.
   • Nada do que se ganha aqui passa de uma conta para outra. O que o navegador diz não vale: conta o dano que o servidor aceitou, o relógio do servidor e a mochila gravada.
   Para os outros sistemas do servidor: feito(conta, tipo, { cidade, detalhe, n }) soma fama · sinal(causa, { reg, cidade, nome, peso }) conta ao Rei que algo aconteceu · prova(conta) a luta que está acontecendo (ou null) · ajudante(mapa, id, dano, conta) golpe de mercenário · on('carta' | 'missao', fn).
   POST /api/rei { a: 'abre' | 'aceita' | 'recusa' | 'comeca' | 'caiu' | 'desiste' | 'audiencia' | 'visto' } */
const D = require('./reidata.js'), S = require('./reisim.js'), M = require('./reimissao.js'), X = require('./reitexto.js'), BAL = require('./public/balance.js'), H = require('./public/horda.js');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d || 0), clamp = S.clamp, nul = () => Object.create(null);
const DAY = 86400000, HR = 3600000, ID0 = 9700000, IDN = 40000, SAVE_MS = 60000, MAX = 98000, PERTO = 150, ARENA = 760, VOLTA = 180000, CASTELO = 'castelo_real', TRONO = /^castelo_/, INST = /^(casa|fenda|base_guilda)/, BAD = new Set(['__proto__', 'constructor', 'prototype']);
const no = (status, error, x) => Object.assign({ status, error }, x);
function cleanDB(d) { return { on: !(isObj(d) && d.on === false), d: isObj(d) && typeof d.d === 'string' && d.d.length < 400000 ? d.d : '' }; }
const vazio = (t) => ({ v: 1, t0: t, r: {}, p: nul(), b: nul(), sn: [], j: nul(), z: [] });   // r: regras mudadas · p: pressão por região · b: última morte de cada chefe · sn: sinais · j: jogadores · z: contas das lutas (para o painel)
const novo = () => ({ b: 0, dia: '', dn: 0, dk: {}, tp: [], f: {}, fe: [], g: 0, v: 0, nf: 0, tf: 0, td: 0, h: [] });
function cleanS(d, t) {
    const s = vazio(t); if (!isObj(d)) return s; s.t0 = num(d.t0, t); if (isObj(d.r)) for (const k of Object.keys(d.r)) if (own(D.RULES, k)) s.r[k] = clamp(num(d.r[k], D.RULES[k][0]), D.RULES[k][1], D.RULES[k][2]);
    for (const k of ['p', 'b']) if (isObj(d[k])) for (const m of Object.keys(d[k])) if (!BAD.has(m)) s[k][m] = d[k][m]; if (Array.isArray(d.sn)) s.sn = d.sn.filter((x) => isObj(x) && own(X.CAUSA, x.causa)).slice(-20); if (Array.isArray(d.z)) s.z = d.z.filter(Array.isArray).slice(-300);
    if (isObj(d.j)) for (const u of Object.keys(d.j)) if (!BAD.has(u) && isObj(d.j[u])) { const j = Object.assign(novo(), d.j[u]); for (const k of ['tp', 'fe', 'h']) if (!Array.isArray(j[k])) j[k] = []; for (const k of ['dk', 'f']) if (!isObj(j[k])) j[k] = {}; if (j.m && !Array.isArray(j.m.atos)) delete j.m; s.j[u] = j; } return s;
}

module.exports = function createRei(o) {   // o: { getDB, sec, royal, extras, players(), mobs(), markDirty, persistNow, vivo(), invasao(), herald, aux(conta) -> { n, dps }, now }
    const now = o.now || Date.now, db = () => o.getDB(), cfg = () => db().rei || (db().rei = cleanDB(null)), pd = (u) => (own(db().users, u) && isObj(db().users[u].playerData) ? db().users[u].playerData : null);
    let Z = null, savedAt = 0, RT = null, F = new Map(), slot = 0, spent = { n: 0, ms: 0, max: 0 };
    const ready = () => { const w = db().worldData; return !!(w && w.lumbridge && db().npcDB); }, on = () => cfg().on && !!load();
    function load() { if (Z || !ready() || !cfg().on) return Z; let d = null; try { d = cfg().d ? JSON.parse(cfg().d) : null; } catch (e) { d = null; } Z = cleanS(d, now()); for (const u of Object.keys(Z.j)) { const m = Z.j[u].m; if (m && m.lu) { delete m.lu; Z.j[u].ev = { k: 'parou', id: now() }; } } return Z; }
    function store(force) {
        if (!Z) return; const t = now(); if (!force && t - savedAt < SAVE_MS) return; savedAt = t; let s = JSON.stringify(Z);
        if (s.length > MAX) { const old = Object.keys(Z.j).filter((u) => !Z.j[u].m && !Z.j[u].c && !Z.j[u].v).sort((a, b) => (Z.j[a].on || 0) - (Z.j[b].on || 0)); while (s.length > MAX * 0.9 && old.length) { old.splice(0, 25).forEach((u) => delete Z.j[u]); s = JSON.stringify(Z); } }   // muita gente: quem nunca foi chamado e sumiu há mais tempo sai primeiro
        db().rei = { on: cfg().on, d: s }; if (force) o.persistNow(); else o.markDirty();
    }
    const rule = (k) => (Z && own(Z.r, k) ? Z.r[k] : D.RULES[k][0]), J = (u) => (own(Z.j, u) ? Z.j[u] : (Z.j[u] = novo())), peek = (u) => (Z && own(Z.j, u) ? Z.j[u] : null);
    const R = () => { const w = db().worldData, n = db().npcDB, v = db().mapVersion; if (RT && RT.w === w && RT.n === n && RT.v === v) return RT.r; RT = { w, n, v, r: M.retrato(w, n) }; return RT.r; };
    const nivel = (u) => { const p = pd(u); return BAL.combatLevel(p && p.stats && p.stats.skills); }, dayKey = (t) => new Date(t - 3 * HR).toISOString().slice(0, 10);
    /* assinatura: o navegador só recebe quando muda alguma coisa dele ou do mapa em que está */
    const uv = new Map(), mv = new Map(), boot = now().toString(36), bump = (u) => { uv.set(u, (uv.get(u) || 0) + 1); }, bumpMap = (m) => { mv.set(m, (mv.get(m) || 0) + 1); }, subs = {}, emit = (ev, d) => { for (const fn of subs[ev] || []) try { fn(JSON.parse(JSON.stringify(d))); } catch (e) { console.error('[rei] ' + ev, e); } };
    const evento = (u, e) => { J(u).ev = Object.assign({ id: now() }, e); bump(u); };

    /* ============================ O MUNDO ============================ a pressão sobe sozinha com o tempo e cai a cada bicho morto */
    const chance = (k) => (S.hash('p|' + Z.t0 + k) % 1000) / 1000, press = (m) => { const e = Z.p[m] || [chance(m) * 0.75, Z.t0]; return clamp(e[0] + (now() - e[1]) / (D.MUNDO.encheDias * DAY), 0, 1); }, morto = (sp) => Z.b[sp] || Z.t0 - Math.round(chance(sp) * 4 * DAY);
    const olho = () => ({ p: press, b: morto, sinais: Z.sn, vivo: caca() });
    /* a caça de todas as cidades, lida no máximo uma vez por minuto */
    let cc = null; function caca() { const t = now(); if (cc && t - cc.t < 60000) return cc.v; let v = null; try { const w = o.vivo && o.vivo(); if (w) { v = w.mundo(); if (v && v.on && w.cidades) v = { on: 1, bichos: w.cidades().flatMap((c) => w.cidade(c.id).bichos) }; } } catch (e) { v = null; } cc = { t, v }; return v; }
    function sinal(causa, x) { if (!on() || !own(X.CAUSA, causa) || !isObj(x)) return; const c = x.cidade || x.cid; Z.sn = Z.sn.filter((s) => now() - s.t < D.MUNDO.sinalDias * DAY && !(s.causa === causa && s.cid === c && s.nome === x.nome)); Z.sn.push({ t: now(), causa, cid: typeof c === 'string' ? c.slice(0, 40) : '', reg: typeof x.reg === 'string' ? x.reg.slice(0, 40) : '', nome: typeof x.nome === 'string' ? x.nome.replace(/[<>]/g, '').slice(0, 30) : '', peso: clamp(num(x.peso, 1), 0, 1) }); if (Z.sn.length > 20) Z.sn.shift(); o.markDirty(); }
    const cnt = new Map();   // mortes em região tomada, por pessoa (5 = 1 ponto)
    function onKill(user, sp, map) {
        if (!sp || !on()) return; const r = R(), Q = own(r.reg, map) ? r.reg[map] : null; if (!Q || !own(Q.sp, sp)) return; const p = press(map); Z.p[map] = [Math.max(0, p - 1 / (D.MUNDO.porBicho * Q.n)), now()]; const lv = r.lv(sp), cl = nivel(user);
        if (Q.boss.includes(sp)) { const d = (now() - morto(sp)) / DAY; Z.b[sp] = now(); if (d >= 1 && lv >= cl * 0.5) feito(user, 'chefe', { cidade: Q.cid, detalhe: r.def(sp).name }); }
        if (p >= D.MUNDO.tomada && lv >= cl - D.MUNDO.faixa) { const n = (cnt.get(user) || 0) + 1; cnt.set(user, n % 5); if (n >= 5) feito(user, 'regiao', { cidade: Q.cid, detalhe: Q.nome }); }
        const j = peek(user), m = j && j.m, a = m && m.atos[m.i]; if (a && a.k === 'caca' && a.sp === sp && m.reg === map) { a.p++; if (a.p >= a.n) passo(user, j); bump(user); }
    }

    /* ============================ FAMA ============================ por cidade, com teto por dia e por tipo de feito. O Rei nota quem junta o bastante com pelo menos dois tipos de feito */
    function feito(user, tipo, x) {
        x = x || {}; if (!on() || !own(D.FAMA, tipo) || !own(db().users, user)) return 0; const K = D.FAMA[tipo], j = J(user), t = now(), dia = dayKey(t); if (j.dia !== dia) { j.dia = dia; j.dn = 0; j.dk = {}; }
        const q = Math.min(K[1] * clamp(Math.floor(num(x.n, 1)), 1, 20), K[2] - (j.dk[tipo] || 0), rule('teto') - j.dn); if (!(q > 0)) return 0; const r = R(), c = r.cid.includes(x.cidade) ? x.cidade : M.cidadeDe(r, x.cidade) || 'lumbridge';
        j.dn += q; j.dk[tipo] = (j.dk[tipo] || 0) + q; j.f[c] = Math.min(1e6, (j.f[c] || 0) + q); if (!j.m && !j.c) { j.b = Math.min(rule('fama') * 1.5, j.b + q); if (!j.tp.includes(tipo)) j.tp.push(tipo); }
        const det = typeof x.detalhe === 'string' ? x.detalhe.replace(/[<>\u0000-\u001f]/g, '').slice(0, 40) : '', u = j.fe[j.fe.length - 1]; if (u && u[1] === tipo && u[2] === c) { u[0] = t; if (det) u[3] = det; } else j.fe.push([t, tipo, c, det]); if (j.fe.length > 6) j.fe.shift();
        const p = pd(user); if (p) j.rec = S.recorde(j.rec, S.forca(p, db().itemDB), t); evento(user, { k: 'fama', q, c: r.nome(c), por: K[0] }); o.markDirty(); return q;
    }
    const casa = (j) => Object.keys(j.f).sort((a, b) => j.f[b] - j.f[a])[0] || 'lumbridge';
    const lotado = () => { const l = {}; for (const u of Object.keys(Z.j)) { const m = Z.j[u].m; if (m && !m.w) l[m.reg] = (l[m.reg] || 0) + 1; } return l; };
    function carta(user, j, force) {   // o Rei escreve. Com force, o Admin mandou
        const t = now(), p = pd(user); if (!p) return false; j.rec = S.recorde(j.rec, S.forca(p, db().itemDB), t); const r = R(), m = M.sorteia(r, { user, t, f: j.rec, grau: j.g, base: casa(j), feitos: j.fe, hist: j.h, lotado: lotado(), z: olho(), seed: user + '|' + t + '|' + j.v + '|' + j.h.length }); if (!m) return false;
        const c = M.contexto(r, m, j); m.ti = X.titulo(c); m.tx = X.carta(c, S.rng(m.s)); m.at = m.atos.map((a) => X.ato(a, c)); m.al = m.alvo || r.def(m.sp).name; j.c = { t, m }; j.b = 0; j.tp = []; o.sec.slog('REI', user, '-', (force ? 'carta do Admin: ' : 'carta: ') + m.causa + ' em ' + m.reg); evento(user, { k: 'carta' }); emit('carta', { user, causa: m.causa, regiao: m.reg, cidade: m.cid }); store(true); return true;
    }
    function nota(user) {   // já pode ser notado? devolve o que falta
        const j = peek(user) || novo(), t = now(), f = []; if (nivel(user) < rule('nivel')) f.push('nivel'); if (j.b < rule('fama')) f.push('fama'); if (j.tp.length < D.TIPOS) f.push('tipos'); if (t - j.td < rule('descanso') * HR) f.push('descanso'); return f;
    }

    /* ============================ A MISSÃO ============================ */
    function passo(user, j) { const m = j.m; m.i++; o.markDirty(); evento(user, { k: 'passo', x: m.at[m.i] }); }
    const hist = (j, m, ok, nt, fv) => { j.h.push({ t: now(), reg: m.reg, causa: m.causa, sp: m.sp, tipo: m.tipo, ti: m.ti, ok: ok ? 1 : 0, nota: nt || 0, fv: fv ? 1 : 0 }); if (j.h.length > 8) j.h.shift(); };
    function falha(user, j, por) { const m = j.m; if (!m) return; tira(user); hist(j, m, 0); j.m = null; j.td = now(); j.b = Math.round(rule('fama') / 2); evento(user, { k: 'falhou', por, ti: m.ti }); emit('missao', { user, ok: 0, causa: m.causa, regiao: m.reg, cidade: m.cid }); o.sec.slog('REI', user, '-', 'missão perdida (' + por + ')'); store(true); }
    function patente(v) { let i = 0; while (i + 1 < D.PATENTE.length && v >= D.PATENTE[i + 1][0]) i++; return { nome: D.PATENTE[i][1], prox: D.PATENTE[i + 1] ? { nome: D.PATENTE[i + 1][1], falta: D.PATENTE[i + 1][0] - v } : null }; }

    /* ============================ A LUTA ============================ F: conta -> { map, x, y, id, L, f, hp[], mob[], t0, off, seed } */
    const isId = (id) => Number(id) >= ID0 && Number(id) < ID0 + IDN, achar = (map, id) => { const n = Number(id); if (!(n >= ID0 && n < ID0 + IDN)) return null; for (const [u, f] of F) if (f.map === map && n >= f.id && n < f.id + f.mob.length) return { u, f, i: n - f.id }; return null; };
    const mob = (map, id) => { const a = achar(map, id); return a && a.f.mob[a.i].on ? { sp: a.f.sp, hp: a.f.mob[a.i].mx } : null; }, mine = (user, map, id) => { const a = achar(map, id); return !!a && a.u === user && !!a.f.mob[a.i].on && !a.f.dc; }, fallen = (map, id) => isId(id);
    function tira(user) { const f = F.get(user); if (!f) return; F.delete(user); const s = o.mobs()[f.map]; if (s) f.mob.forEach((x, i) => delete s[f.id + i]); const j = peek(user); if (j && j.m) delete j.m.lu; bumpMap(f.map); bump(user); }
    function poe(f, i) { const all = o.mobs(), s = all[f.map] || (all[f.map] = nul()), m = f.mob[i]; m.on = 1; s[f.id + i] = { hp: m.mx, maxHp: m.mx, aggro: f.user, isDead: false, deadTime: 0 }; }
    function comeca(user, j) {
        const m = j.m, a = m && m.atos[m.i], p = o.players()[user], t = now(); if (!a || a.k !== 'luta') return no(400, 'Ainda falta alguma coisa antes da luta.'); if (F.has(user)) return no(400, 'A luta já começou.'); if (!p || p.map !== m.reg || Math.hypot(p.x - a.xy[0][0], p.y - a.xy[0][1]) > PERTO + 60) return no(400, 'Chegue mais perto do estandarte.');
        const q = pd(user); if (!q) return no(400, 'Não deu agora. Tente de novo.'); j.rec = S.recorde(j.rec, S.forca(q, db().itemDB), t); let ax = null; try { ax = o.aux ? o.aux(user) : null; } catch (e) { ax = null; } ax = ax && ax.n > 0 ? { n: clamp(ax.n | 0, 1, 6), dps: clamp(num(ax.dps), 0, j.rec.dps * 3) } : null;
        const L = S.luta(j.rec, j.g, m.tipo, rule('dureza')), k = ax ? 1 + ax.dps / j.rec.dps : 1; slot = (slot + 1) % (IDN / 10); while ([...F.values()].some((f) => f.id === ID0 + slot * 10)) slot = (slot + 1) % (IDN / 10);
        const f = { user, map: m.reg, x: a.xy[0][0], y: a.xy[0][1], id: ID0 + slot * 10, L, f: j.rec, ax, sp: m.sp, seed: S.hash(user + t) % 1e6, t0: t + 2500, off: 0, mob: L.mobs.map((x) => ({ mx: Math.round(x.hp * k), d: x.d, aj: x.aj ? 1 : 0, on: 0 })), chk: t };
        F.set(user, f); f.mob.forEach((x, i) => { if (!x.aj) poe(f, i); }); m.lu = 1; m.ini = 1; bumpMap(f.map); bump(user); store(true); return { ok: true };
    }
    function perde(user, por) {
        const f = F.get(user), j = peek(user); if (!f || !j || !j.m) return tira(user); const vivos = f.mob.reduce((s, x, i) => { const q = (o.mobs()[f.map] || {})[f.id + i]; return s + (q && !q.isDead ? q.hp : x.on ? 0 : x.mx); }, 0) / f.mob.reduce((s, x) => s + x.mx, 0); tira(user); j.m.q++; z(j, 0, por); const left = rule('tentativas') - j.m.q;
        if (left <= 0) return falha(user, j, por); evento(user, { k: 'perdeu', por, left, falta: Math.round(vivos * 100), dica: X.pick(X.DICA[por] || X.DICA.caiu, Math.random) }); store(true);
    }
    const z = (j, ok, x) => { Z.z.push([ok, Math.round(j.g * 10) / 10, j.rec.cl, j.rec.est, j.m.tipo, ok ? x : 0, ok ? '' : x]); if (Z.z.length > 300) Z.z.shift(); };
    function venceu(user, f) {
        const j = peek(user), m = j.m, p = o.players()[user] || {}, t = now(), ms = Math.max(1, t - f.t0 - f.off), tot = f.mob.reduce((s, x) => s + x.mx, 0), real = tot / (ms / 1000) / (f.ax ? 1 + f.ax.dps / f.f.dps : 1); F.delete(user); delete m.lu; bumpMap(f.map);
        if (real > j.rec.dps) j.rec.dps = Math.min(real, j.rec.dps * 1.5);   // bateu mais do que se esperava: o Rei passa a contar com isso
        const n = S.nota({ t: ms, par: f.L.par, ms: f.L.ms, quedas: m.q, cam: m.cam, camPar: m.par, vida: p.maxHp > 0 ? p.hp / p.maxHp : 0.5 }); if (f.ax) n.n = Math.min(n.n, rule('comboio'));
        z(j, 1, n.n); j.g = Math.min(D.TOPO, +(j.g + S.sobe(n.n, m.q)).toFixed(2)); j.v++; m.w = Object.assign(n, { s: Math.round(ms / 1000), par: Math.round(f.L.par / 1000), ax: f.ax ? f.ax.n : 0, cam: Math.round(m.cam / 60), q: m.q }); m.i++;
        Z.p[m.reg] = [0, t]; if ((R().reg[m.reg] || { boss: [] }).boss.includes(m.sp)) Z.b[m.sp] = t; Z.sn = Z.sn.filter((s) => !(s.causa === m.causa && (s.cid === m.cid || s.reg === m.reg)));   // a região sossega, e a notícia deixa de valer
        evento(user, { k: 'venceu', alvo: m.al, n: n.n }); o.sec.slog('REI', user, '-', 'venceu ' + m.al + ' em ' + m.w.s + ' s, nota ' + n.n + (f.ax ? ', com ' + f.ax.n + ' mercenário(s)' : ''), true); emit('missao', { user, ok: 1, nota: n.n, causa: m.causa, regiao: m.reg, cidade: m.cid, tempo: m.w.s }); store(true);
    }
    function onKillRei(user, map, id) { const a = achar(map, id); if (!a || a.u !== user) return; a.f.mob[a.i].dead = 1; reforco(a.f); if (a.f.mob.every((m) => m.dead)) venceu(user, a.f); else bumpMap(map); }
    function reforco(f) { const s = (o.mobs()[f.map] || {})[f.id]; if (f.mob[0].dead || (s && s.hp <= f.mob[0].mx * 0.6)) f.mob.forEach((x, i) => { if (x.aj && !x.on) { poe(f, i); bumpMap(f.map); } }); }
    /* golpe de mercenário (a frente das caravanas chama). Só vale de quem estava junto quando a luta começou. Devolve o dano aceito */
    function ajudante(map, id, dmg, user) { const a = achar(map, id); if (!a || a.u !== user || !a.f.ax || a.f.dc || !(dmg > 0)) return 0; const s = (o.mobs()[map] || {})[id]; if (!s || s.isDead || !a.f.mob[a.i].on) return 0; const q = Math.floor(Math.min(dmg, Math.max(1, a.f.ax.dps * 3), s.hp - 1)); if (!(q > 0)) return 0; s.hp -= q; return q; }   // o último golpe é sempre do jogador
    const prova = (user) => { const f = F.get(user); return f ? { map: f.map, x: f.x, y: f.y, sp: f.sp, ids: f.mob.map((x, i) => (x.on && !x.dead ? f.id + i : 0)).filter(Boolean) } : null; };

    /* ============================ O RELÓGIO ============================ uma vez por segundo */
    let last = 0, turn = 0, invSeen = null;
    function tick() {
        if (!on()) return; const a = process.hrtime.bigint(), t = now(), dt = last ? clamp((t - last) / 1000, 0, 5) : 0, P = o.players(); last = t; turn++;
        for (const [u, f] of [...F]) {
            const p = own(P, u) ? P[u] : null, all = o.mobs()[f.map] || {}; if (!p) { if (!f.dc) { f.dc = t; bumpMap(f.map); } f.off += dt * 1000; if (f.dc1 || t - f.dc > VOLTA) perde(u, 'sumiu'); continue; } if (f.dc) { f.dc = 0; f.dc1 = 1; bumpMap(f.map); bump(u); }
            if (p.map !== f.map || Math.hypot(p.x - f.x, p.y - f.y) > ARENA) { f.fora = f.fora || t; if (t - f.fora > (p.map !== f.map ? 2500 : 6000)) { perde(u, 'fugiu'); continue; } } else f.fora = 0;
            if (t - f.t0 - f.off > f.L.ms) { perde(u, 'tempo'); continue; } f.mob.forEach((x, i) => { const s = all[f.id + i]; if (x.on && !x.dead) { if (!s) poe(f, i); else s.aggro = u; } }); reforco(f);
            if (t - f.chk > 10000) { f.chk = t; const q = pd(u), g = q && S.forca(q, db().itemDB), k = g ? g.dps / f.f.dps : 1; if (k > 1.12) { f.mob.forEach((x, i) => { x.mx = Math.round(x.mx * k); const s = all[f.id + i]; if (s && !s.isDead) { s.hp = Math.round(s.hp * k); s.maxHp = x.mx; } }); f.f = Object.assign({}, f.f, { dps: g.dps }); const j = J(u); j.rec = S.recorde(j.rec, g, t); } }   // guardou a espada boa e tirou no meio da luta: o alvo cresce junto
        }
        let saiu = 0; for (const u of Object.keys(P)) {   // no máximo uma carta por segundo: escrever custa meio milésimo de segundo
            const j = peek(u); if (!j) continue; j.on = t; const m = j.m, p = P[u];
            if (m && !m.w) { if (!m.ini) m.cam += dt; if (t > m.fim && !F.has(u)) { falha(u, j, 'prazo'); continue; } const x = m.atos[m.i]; if (x && x.k === 'pistas' && p.map === m.reg) { const i = x.xy.findIndex((q, n) => !(x.f || (x.f = [])).includes(n) && Math.hypot(p.x - q[0], p.y - q[1]) < 105); if (i >= 0) { x.f.push(i); x.p = x.f.length; if (x.p >= x.n) passo(u, j); else evento(u, { k: 'pista', p: x.p, n: x.n }); o.markDirty(); } } }
            else if (!m && turn % 2 === 0) { if (j.c && t - j.c.t > 7 * DAY) { j.c = null; bump(u); } if (!saiu && !j.c && j.b >= rule('fama') && !INST.test(p.map) && !nota(u).length) { carta(u, j); saiu = 1; } }
        }
        if (turn % 10 === 0) { const I = o.invasao && o.invasao(), c = I && I._cur && I._cur(); if (c) { if (c.won && !(invSeen && invSeen.h === c.h && invSeen.won)) for (const u of Object.keys(c.part || {})) if (c.part[u] >= Math.max(1, c.hp * 0.02)) feito(u, 'invasao', { cidade: c.map }); invSeen = { h: c.h, map: c.map, won: !!c.won }; } else if (invSeen) { if (!invSeen.won) sinal('invasao', { reg: invSeen.map, peso: 0.8 }); invSeen = null; } }
        if (turn % 10 === 0) { const vale = new Set(); for (const f of F.values()) f.mob.forEach((x, i) => vale.add(f.id + i)); const A = o.mobs(); for (const m of Object.keys(A)) for (const id of Object.keys(A[m])) if (isId(id) && !vale.has(+id)) delete A[m][id]; }
        store(false); const ms = Number(process.hrtime.bigint() - a) / 1e6; if (turn > 5) { spent.n++; spent.ms += ms; if (ms > spent.max) spent.max = ms; }
    }
    /* a vila viva conta o que aconteceu */
    let ligado = null; function liga() { const v = o.vivo && o.vivo(); if (!v || !v.on || ligado === v) return; ligado = v; v.on('ajuda', (e) => feito(e.user, 'socorro', { cidade: e.cidade || 'lumbridge', detalhe: nomeNpc(e.npc) })); v.on('entrega', (e) => feito(e.user, 'encomenda', { cidade: e.cidade || 'lumbridge', n: e.qty })); v.on('ataque', (e) => { for (const u of e.ajudou || []) feito(u, 'portao', { cidade: e.cidade || 'lumbridge' }); if (!e.venceu) sinal('portao', { cidade: e.cidade || 'lumbridge' }); }); v.on('caiu', (e) => sinal('vinganca', { reg: e.mapa, cidade: e.cidade || String(e.ref || '').split('/')[0], nome: nomeNpc(e.ref) })); v.on('caravana', (e) => { if (e.estado === 'perdida' || e.estado === 'atacada') sinal('estrada', { cidade: e.para || e.cidade }); }); }
    const nomeNpc = (i) => { try { const w = o.vivo(), q = w.npc && w.npc(i); if (q) return q.nome; const l = o.vivo().mundo().npcs, k = String(i).split('/').pop(), n = l.find((x) => x.id === k); return n ? n.nome : ''; } catch (e) { return ''; } };

    /* ============================ O QUE VAI NO SYNC ============================ */
    const brief = (j) => { const m = j.m; if (!m) return 0; return { id: m.id, ti: m.ti, i: m.i, reg: m.reg, al: m.al, fim: m.fim, q: m.q, tn: rule('tentativas'), a: m.atos.map((a, i) => ({ k: a.k, x: m.at[i], p: a.p || 0, n: a.n || 0, sp: a.sp, xy: a.xy, f: a.f })), w: m.w ? { n: m.w.n } : undefined }; };
    function view(user, map, since) {
        if (!cfg().on || !Z) return since ? { s: 0 } : undefined; const s = boot + '.' + (uv.get(user) || 0) + '.' + map + '.' + (mv.get(map) || 0); if (since === s) return undefined; const j = peek(user), out = { s }; if (j) { if (j.c) out.c = j.c.t; if (j.m) out.m = brief(j); if (j.ev && now() - j.ev.id < 60000) out.e = j.ev; }
        const l = []; for (const [u, f] of F) if (f.map === map) { const me = u === user, d = R().def(f.sp) || {}, m = peek(u).m, x = { u, id: f.id, sp: f.sp, asp: peek(u).m.asp || f.sp, al: m.al, ml: f.L.ml, x: f.x, y: f.y, on: f.mob.map((q) => (q.dead ? 2 : q.on)), hp: f.mob.map((q) => q.mx), aj: f.mob.map((q) => q.aj), s: f.seed, t0: f.t0, gap: f.L.gap, g: m.golpes, b: d.group === 'chefe' ? 1 : 0, dc: f.dc ? 1 : 0 }; if (me) Object.assign(x, { d: f.mob.map((q) => [Math.max(1, Math.round(f.L.dano * 0.9 * q.d)), Math.max(1, Math.round(f.L.dano * 1.5 * q.d))]), big: Math.round(f.L.big), fim: f.t0 + f.off + f.L.ms, par: f.L.par, curas: f.L.curas, cura: f.L.cura }); l.push(x); }
        if (l.length) out.l = l; return out;
    }
    /* o Diário e a carta */
    function noticias() { const r = R(), z0 = olho(), t = now(), seen = new Set(), L = []; for (const c of M.candidatas(r, z0, t).sort((a, b) => b.sev - a.sev)) { if (seen.has(c.reg) || L.length >= 4) continue; if (L.filter((x) => x.c === c.causa).length >= 2) continue; seen.add(c.reg); L.push({ c: c.causa, reg: c.reg, x: X.CAUSA[c.causa].n({ reg: r.nome(c.reg), cid: r.nome(c.cid), nome: c.nome, alvo: c.sp ? r.def(c.sp).name : '' }), lv: Math.round(c.sp ? r.lv(c.sp) : r.reg[c.reg].lv), f: c.causa === 'infestacao' && c.sev >= D.MUNDO.tomada ? 1 : 0 }); } return L; }
    function state(user) {
        if (!on()) return { ok: true, off: 1 }; const j = peek(user) || novo(), r = R(), t = now(), hoje = j.dia === dayKey(t), show = (m) => ({ ti: m.ti, tx: m.tx, at: m.at, reg: r.nome(m.reg), lv: Math.round((r.reg[m.reg] || { lv: 0 }).lv), al: m.al, tipo: D.TIPO[m.tipo].t });
        return { ok: true, now: t, b: Math.floor(j.b), alvo: rule('fama'), tipos: j.tp.map((k) => D.FAMA[k][0]), nt: D.TIPOS, falta: j.m || j.c ? [] : nota(user), nivel: rule('nivel'), livre: j.td + rule('descanso') * HR, cid: Object.keys(j.f).map((c) => [r.nome(c), Math.floor(j.f[c])]).sort((a, b) => b[1] - a[1]).slice(0, 6), hoje: hoje ? j.dn : 0, teto: rule('teto'), como: Object.keys(D.FAMA).map((k) => [D.FAMA[k][0], D.FAMA[k][3], D.FAMA[k][1], hoje ? j.dk[k] || 0 : 0, D.FAMA[k][2], k]), nov: noticias(), pat: patente(j.v), v: j.v, nf: j.nf, nota: rule('nota'), trava: Math.max(0, j.tf ? j.tf + rule('trava') * DAY - t : 0), prazo: rule('prazo'), tent: rule('tentativas'),
            c: j.c ? show(j.c.m) : null, m: j.m ? Object.assign(brief(j), show(j.m), { rn: r.nome(j.m.reg), w: j.m.w }) : null, h: j.h.slice().reverse().map((h) => ({ t: h.t, ti: h.ti, ok: h.ok, n: h.nota, fv: h.fv })) };
    }
    function act(user, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); if (!on()) return no(400, 'O Rei não está chamando ninguém agora.'); const j = peek(user), t = now(), done = (x) => Object.assign(state(user), x); if (b.a === 'visto') { if (j) { delete j.ev; } return { ok: true }; } if (!j) return no(400, 'O Rei ainda não conhece você.');
        if (b.a === 'aceita') { if (!j.c) return no(400, 'Essa carta não vale mais.'); if (j.m) return no(400, 'Termine a missão que você já aceitou.'); const m = j.c.m; j.c = null; m.t = t; m.fim = t + rule('prazo') * HR; j.m = m; o.sec.slog('REI', user, ip, 'aceitou: ' + m.causa + ' em ' + m.reg); bump(user); store(true); return done(); }
        if (b.a === 'recusa') { if (!j.c) return no(400, 'Essa carta não vale mais.'); j.c = null; j.td = t - rule('descanso') * HR / 2; j.b = Math.round(rule('fama') / 2); bump(user); store(true); return done(); }
        if (b.a === 'desiste') { if (!j.m || j.m.w) return no(400, 'Não há missão para largar.'); falha(user, j, 'desistiu'); return done(); }
        if (b.a === 'comeca') { const r = comeca(user, j); return r.ok ? done() : r; } if (b.a === 'caiu') { if (F.has(user)) perde(user, 'caiu'); return done(); }
        if (b.a === 'audiencia') {
            const m = j.m; if (!m || !m.w) return no(400, 'Volte quando terminar a missão.'); const p = o.players()[user]; if (!p || !TRONO.test(p.map)) return no(400, 'Fale com o Rei, no salão do trono de Vila Real.');
            const n = m.w.n, trava = j.tf && t - j.tf < rule('trava') * DAY, fv = n >= rule('nota') && !m.w.ax && !trava, por = n >= rule('nota') && trava ? 'trava' : '', c = Math.round(H.loot(clamp(j.rec.cl, 5, 99)).coins * (0.5 + n / 100) * rule('moedas') / 5) * 5;
            if (c > 0 && !o.extras.giveMail(user, 'Coins', c, 'Prêmio do Rei')) return no(400, 'Seu correio está cheio. Esvazie-o e fale com o Rei de novo.'); const a = patente(j.v - 1).nome, d = patente(j.v).nome; hist(j, m, 1, n, fv); j.m = null; j.td = t; if (fv) { j.tf = t; j.nf++; o.royal.award(user, m.ti + ' (nota ' + n + ')'); } feito(user, 'rei', { cidade: m.cid }); try { const v = o.vivo && o.vivo(); if (v) v.addFama(user, 10, 'missão do Rei', m.cid); } catch (e) { }
            delete j.ev; bump(user); o.sec.slog('REI', user, ip, 'audiência: nota ' + n + ', ' + c + ' moedas' + (fv ? ', FAVOR' : ''), true); store(true); return done({ fim: { ti: m.ti, al: m.al, tx: X.audiencia(n, fv, por, m.w.ax), w: m.w, c, fv: fv ? 1 : 0, pat: d !== a ? d : '' } });
        }
        return no(400, 'Pedido inválido.');
    }

    /* ============================ ADMIN ============================ */
    function adminView() {
        if (!cfg().on) return { ok: true, on: false }; if (!load()) return { ok: true, on: true, wait: 1 }; const r = R(), W = Z.z, faixa = (a, b) => { const l = W.filter((x) => x[1] >= a && x[1] < b), w = l.filter((x) => x[0]); return [l.length, w.length, w.length ? Math.round(w.reduce((s, x) => s + x[5], 0) / w.length) : 0]; };
        return { ok: true, on: true, regras: Object.keys(D.RULES).map((k) => ({ i: k, v: rule(k), p: D.RULES[k][0], a: D.RULES[k][1], b: D.RULES[k][2], t: D.RULES[k][3] })), nov: noticias(), reg: Object.keys(r.reg).map((k) => [k, r.nome(k), Math.round(press(k) * 100), Math.round(r.reg[k].lv)]).sort((a, b) => b[2] - a[2]).slice(0, 12), real: [faixa(0, 2), faixa(2, 5), faixa(5, 9), faixa(9, 99)], lutas: F.size,
            gente: Object.keys(Z.j).map((u) => { const j = Z.j[u]; return { u, b: Math.floor(j.b), f: Math.floor(Object.values(j.f).reduce((a, b) => a + b, 0)), pat: patente(j.v).nome, v: j.v, nf: j.nf, g: +j.g.toFixed(1), fo: j.rec ? S.poder(j.rec) : 0, cl: j.rec ? j.rec.cl : nivel(u), e: j.rec ? j.rec.est : '', s: F.has(u) ? 'lutando' : j.m ? (j.m.w ? 'volta ao Rei, nota ' + j.m.w.n : 'em missão: ' + j.m.at[j.m.i]) : j.c ? 'com a carta' : '', ti: j.m ? j.m.ti : j.c ? j.c.m.ti : '', q: j.m ? j.m.q : 0, on: j.on || 0 }; }).sort((a, b) => b.on - a.on).slice(0, 60), peso: { ms: +(spent.ms / Math.max(1, spent.n)).toFixed(3), max: +spent.max.toFixed(2), kb: +((cfg().d || '').length / 1024).toFixed(1) } };
    }
    function adminAct(admin, b, ip) {
        if (!isObj(b)) return no(400, 'Pedido inválido.'); const log = (x) => o.sec.slog('ADMIN-REI', admin, ip, x, true);
        if (b.op === 'liga') { store(true); for (const u of [...F.keys()]) tira(u); db().rei = { on: !!b.v, d: cfg().d }; if (!b.v) Z = null; else load(); log(b.v ? 'ligou' : 'desligou'); o.persistNow(); return adminView(); } if (!on()) return no(400, 'As missões do Rei estão desligadas.');
        if (b.op === 'regra') { if (!own(D.RULES, b.i)) return no(400, 'Regra desconhecida.'); const q = D.RULES[b.i], v = b.v === null ? q[0] : clamp(num(b.v, q[0]), q[1], q[2]); if (v === q[0]) delete Z.r[b.i]; else Z.r[b.i] = v; log(b.i + ' = ' + v); store(true); return adminView(); }
        const u = o.extras.findUser(b.user); if (!u) return no(400, 'Jogador não encontrado.'); const j = J(u);
        if (b.op === 'carta') { if (j.m || j.c) return no(400, u + ' já tem uma carta ou missão.'); if (!carta(u, j, true)) return no(400, 'Não achei nada no mundo ao alcance de ' + u + '.'); log('carta para ' + u); return adminView(); }
        if (b.op === 'fama') { const n = clamp(Math.round(num(b.n)), -1000, 1000); j.b = clamp(j.b + n, 0, rule('fama') * 1.5); if (n > 0) for (const k of ['socorro', 'portao']) if (j.tp.length < D.TIPOS && !j.tp.includes(k)) j.tp.push(k); bump(u); log(u + ': fama ' + n); store(true); return adminView(); }
        if (b.op === 'pula') { const m = j.m; if (!m || m.w || F.has(u)) return no(400, 'Não há etapa para pular.'); if (m.atos[m.i].k === 'luta') return no(400, 'A luta final não se pula.'); passo(u, j); log(u + ': etapa pulada'); store(true); return adminView(); }
        if (b.op === 'tira') { tira(u); j.m = null; j.c = null; bump(u); log(u + ': missão retirada'); store(true); return adminView(); } if (b.op === 'zera') { tira(u); delete Z.j[u]; bump(u); log(u + ': recomeçou'); store(true); return adminView(); }
        return no(400, 'Pedido inválido.');
    }
    const pause = (off) => { if (!(off > 0) || !on()) return; for (const u of Object.keys(Z.j)) { const j = Z.j[u]; if (j.m && j.m.fim) j.m.fim += off; } }, rebind = () => { Z = null; RT = null; F.clear(); };
    liga(); return { tick: () => { liga(); tick(); }, view, state, act, adminView, adminAct, feito, sinal, prova, ajudante, on: (ev, fn) => { (subs[ev] || (subs[ev] = [])).push(fn); }, isId, mob, mine, fallen, onKill, onKillRei, pause, rebind, store: () => store(true), _: { Z: () => load(), F, R, press, carta, perde } };
};
module.exports.cleanDB = cleanDB;
