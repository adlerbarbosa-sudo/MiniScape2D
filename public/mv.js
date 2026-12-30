/* Dragonmoor — MISSÕES VIVAS na tela: o humor de cada NPC (no rosto, no balão e no que ele resmunga), a ficha com o motivo, os pedidos, a conversa, o presente e os lugares marcados.
   Quem decide tudo é o servidor (mvsrv.js). Aqui só se mostra, se pede e, com a resposta na mão, se ajusta a mochila.
   • sync: payload.mv = assinatura do que já temos → data.mv = { s, n: [[entidade, humor, aviso, frase]], a: [missões aceitas], l: [vencidas] }, só quando muda.
   • Nada disto é guardado: nem no mundo, nem no jogador. Os lugares marcados são entidades passageiras (vv: 1 + mvp).
   • As missões de história (quests.js) continuam com o "!" e o "?" delas; aqui o aviso é um balão com o rosto do NPC.
   API: MV.ask/onSync (sync) · face(o) (pixelhook.js) · mark · paint(ctx, o) · card(id, onde) · list()/target(m) (missoes.js) · on() */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), fn = (n) => Number(n || 0).toLocaleString('pt-BR'), nm = (n) => (window.itemLabel ? itemLabel(n) : n), now = () => performance.now();
    const HK = ['radiante', 'contente', 'tranquilo', 'apressado', 'preocupado', 'cansado', 'triste', 'irritado', 'faminto', 'ferido', 'assustado', 'doente'], FACE = [1, 1, 0, 0, 4, 5, 3, 2, 9, 7, 6, 8];
    let S = { s: '', a: [] }, rows = new Map(), rowsMap = '', ativo = false, who = '', busy = false;
    const say = (t, c) => { try { setActionText(t, c || '#ffd27a'); } catch (e) { } }, sfx = (n) => { try { Sfx.play(n); } catch (e) { } };
    const row = (o) => (ativo && rowsMap === currentMap && o ? rows.get(o.id) : undefined), online = () => typeof isOffline === 'undefined' || !isOffline;

    /* ============================ SYNC ============================ */
    function ask(p) { p.mv = S.s || ''; if (who !== currentUser) { who = currentUser; limpa(); p.mv = ''; } }
    function limpa() { S = { s: '', a: [] }; rows = new Map(); ativo = false; spots(); }
    function onSync(d) {
        const v = d && d.mv; if (!v) return; if (!v.s) return limpa(); ativo = true; const antes = S.a; S = { s: v.s, a: Array.isArray(v.a) ? v.a : [] }; rows = new Map((v.n || []).map((r) => [r[0], r])); rowsMap = currentMap;
        for (const m of S.a) { const o = antes.find((x) => x.id === m.id); if (o && m.pronta && !o.pronta && m.v === 'matar') { say('Pronto! Volte e conte para ' + (m.g ? m.g.n : 'quem pediu') + '.', '#7be08a'); sfx('quest'); } } if (v.l) for (const t of v.l) say('O prazo acabou: ' + t, '#ffb59a'); spots(); try { Missoes.draw(); } catch (e) { } atual();
    }
    let refaz = 0;   // ficha aberta e o dia da pessoa mudou: lê de novo
    function atual() { if (!F || busy || !host || !host.box.isConnected || !host.box.offsetParent || refaz > now()) return; const r = rows.get(F.id); if (!r || HK[r[1]] === F.h) return; refaz = now() + 4000; const id = F.id; call({ a: 'ver', i: id }).then((q) => { if (q && q.ok && F && F.id === id && !busy) { F = q; aviso = null; paintCard(); } }); }

    /* ============================ O BALÃO E O CORPO ============================ */
    /* rosto de 9×9: D fundo claro, d sombra, o olho, m boca, w branco, b azul, r vermelho, g cinza */
    const R9 = ['..ddddd..', '.dDDDDDd.', 'dDDDDDDDd', 'dDDDDDDDd', 'dDDDDDDDd', 'dDDDDDDDd', 'dDDDDDDDd', '.dDDDDDd.', '..ddddd..'];
    const CARA = {   // [cor, sombra, traços]
        radiante: ['#ffd94a', '#c98a1a', [[2, 3, 'o'], [6, 3, 'o'], [2, 5, 'm'], [3, 6, 'w'], [4, 6, 'w'], [5, 6, 'w'], [6, 5, 'm'], [3, 5, 'w'], [4, 5, 'w'], [5, 5, 'w']]], contente: ['#a8dc5e', '#5c8f2a', [[2, 3, 'o'], [6, 3, 'o'], [2, 5, 'm'], [3, 6, 'm'], [4, 6, 'm'], [5, 6, 'm'], [6, 5, 'm']]],
        tranquilo: ['#ecd9a8', '#a5854a', [[2, 3, 'o'], [6, 3, 'o'], [3, 6, 'm'], [4, 6, 'm'], [5, 6, 'm']]], apressado: ['#f3b552', '#a8691a', [[2, 3, 'o'], [6, 3, 'o'], [3, 3, 'o'], [7, 3, 'o'], [3, 6, 'm'], [4, 5, 'm'], [5, 6, 'm']]],
        preocupado: ['#e2c27c', '#98743a', [[2, 2, 'o'], [3, 1, 'o'], [5, 1, 'o'], [6, 2, 'o'], [2, 4, 'o'], [6, 4, 'o'], [3, 6, 'm'], [4, 6, 'm'], [5, 6, 'm'], [8, 1, 'b'], [8, 2, 'b']]], cansado: ['#b9b3dc', '#6c6494', [[1, 4, 'o'], [2, 4, 'o'], [3, 4, 'o'], [5, 4, 'o'], [6, 4, 'o'], [7, 4, 'o'], [4, 6, 'm'], [4, 7, 'm']]],
        triste: ['#8cc2ee', '#3f719f', [[2, 3, 'o'], [6, 3, 'o'], [2, 4, 'w'], [2, 5, 'w'], [3, 5, 'm'], [4, 5, 'm'], [5, 5, 'm'], [6, 6, 'm'], [3, 6, 'm']]], irritado: ['#f0654a', '#96281c', [[1, 2, 'o'], [2, 3, 'o'], [3, 4, 'o'], [7, 2, 'o'], [6, 3, 'o'], [5, 4, 'o'], [3, 6, 'm'], [4, 6, 'm'], [5, 6, 'm'], [2, 7, 'm'], [6, 7, 'm']]],
        faminto: ['#e0a878', '#8a5430', [[2, 3, 'o'], [6, 3, 'o'], [3, 5, 'm'], [4, 5, 'm'], [5, 5, 'm'], [3, 6, 'm'], [4, 6, 'r'], [5, 6, 'm'], [4, 7, 'r']]], ferido: ['#f0cfa8', '#a5724a', [[1, 1, 'w'], [2, 1, 'w'], [3, 1, 'w'], [4, 1, 'w'], [5, 1, 'r'], [6, 1, 'r'], [7, 1, 'w'], [1, 2, 'w'], [2, 2, 'w'], [3, 2, 'w'], [4, 2, 'w'], [5, 2, 'r'], [6, 2, 'w'], [7, 2, 'w'], [2, 4, 'o'], [6, 4, 'o'], [3, 6, 'm'], [4, 6, 'm'], [5, 6, 'm']]],
        assustado: ['#d3bcf0', '#7a5aa8', [[2, 2, 'w'], [2, 3, 'o'], [6, 2, 'w'], [6, 3, 'o'], [1, 3, 'w'], [7, 3, 'w'], [4, 5, 'm'], [3, 6, 'm'], [4, 6, 'm'], [5, 6, 'm'], [4, 7, 'm']]], doente: ['#a9cc72', '#5d7f34', [[2, 3, 'o'], [6, 3, 'o'], [2, 6, 'm'], [3, 5, 'm'], [4, 6, 'm'], [5, 5, 'm'], [6, 6, 'm'], [4, 4, 'r']]]
    }, COR = { o: '#24140f', m: '#4a1f18', w: '#ffffff', b: '#4aa8ee', r: '#d8412c' };
    function rosto(g, h, x, y, u) { const c = CARA[h] || CARA.tranquilo; R9.forEach((l, j) => { for (let i = 0; i < 9; i++) if (l[i] !== '.') { g.fillStyle = l[i] === 'd' ? c[1] : c[0]; g.fillRect(x + i * u, y + j * u, u, u); } }); for (const p of c[2]) { g.fillStyle = COR[p[2]]; g.fillRect(x + p[0] * u, y + p[1] * u, u, u); } }
    const feitos = new Map();
    function balao(h, fl) {   // figura pronta por humor e aviso: 0 só o humor, 1 tem pedido, 2 entregue aqui, 3 está ajudando
        const k = h + fl; let c = feitos.get(k); if (c) return c; c = document.createElement('canvas'); c.width = 34; c.height = 34; const g = c.getContext('2d'), B = fl === 1 || fl === 4 ? '#ffc93c' : fl === 2 ? '#4fc36a' : '#8a6a3c', K = '#2a1608', P = '#fff6de', r = (x, y, w, q, f) => { g.fillStyle = f; g.fillRect(x, y, w, q); };
        r(4, 2, 24, 26, K); r(2, 4, 28, 22, K); r(12, 26, 8, 4, K); r(14, 30, 4, 2, K); r(4, 4, 24, 22, B); r(6, 6, 20, 18, P); r(14, 24, 4, 4, B); r(14, 28, 2, 2, B); rosto(g, h, 7, 6, 2);
        if (fl === 1) { r(24, 0, 10, 12, K); r(26, 2, 6, 8, '#ffc93c'); r(28, 3, 2, 4, K); r(28, 8, 2, 2, K); } else if (fl === 2) { r(22, 0, 12, 12, K); r(24, 2, 8, 8, '#4fc36a'); r(25, 6, 2, 2, '#fff'); r(27, 7, 2, 2, '#fff'); r(29, 3, 2, 4, '#fff'); } else if (fl === 3) { r(24, 2, 10, 8, K); r(26, 5, 2, 2, '#fff6de'); r(29, 5, 2, 2, '#fff6de'); r(32, 5, 1, 2, '#fff6de'); }
        feitos.set(k, c); return c;
    }
    const face = (o) => { const r = row(o); return r ? FACE[r[1]] || 0 : 0; };
    const temTudo = (o) => { const k = String(o.dbKey), L = S.a.filter((m) => m.em && (m.em.id === o.id || m.em.k.replace(/#\d+$/, '').endsWith(':' + k))); return !L.length || L.some((m) => (m.item ? have(m.item) >= m.n : m.pronta)); };   // verde só com tudo na mochila
    function mark(g, o, y) {   // acima do nome; quando há "!" ou "?" de história, o balão fica ao lado e a história continua no lugar dela
        const r = row(o); if (!r || o.vvf) return; const h = HK[r[1]] || 'tranquilo', fl = (r[2] | 0) === 2 && !temTudo(o) ? 3 : r[2] | 0, cx = o.x + (o.w || 30) / 2; if (!fl && h === 'tranquilo') return; const d = Math.hypot(player.x - cx, player.y - o.y - 22); if (!fl && d > 300) return;
        if (fala && fala.o === o) return; const st = window.Quests && Quests.markerFor(o.dbKey), T = now() / 1000, bob = fl ? Math.round(Math.sin(T * 2.6 + (o.x % 7)) * 1.5) : 0, L = Math.round(cx - 17 + (st ? 24 : 0)), Y = Math.round(y - 45 + bob); fila.push([balao(h, fl === 1 && st ? 4 : fl), L, Y, fl ? 1 : Math.min(1, (300 - d) / 70), o]);
    }
    let fila = [];   // os balões saem todos juntos no fim do quadro, por cima da noite
    const fundo = (g, o, f) => { g.save(); if (window.Tilt && Tilt.on()) Tilt.at(g, o.y + (o.h || 30)); f(); g.restore(); };   // na profundidade de quem fala (câmera inclinada)
    function top(g) { const L = fila; fila = []; g.imageSmoothingEnabled = false; for (const b of L) fundo(g, b[4], () => { g.globalAlpha = b[3]; g.drawImage(b[0], b[1], b[2]); }); g.globalAlpha = 1; sinais(g); if (fala) fundo(g, fala.o, () => resmungo(g)); }
    /* sinais no corpo, só de perto: fumaça da raiva, suor, sono, barriga roncando, notas de alegria */
    function sinais(g) {
        const m = gameMaps[currentMap]; if (!m || !ativo || rowsMap !== currentMap || (typeof Quality !== 'undefined' && Quality.level === 0)) return; const T = now() / 1000; let n = 0;
        for (const o of vis) {
            const r = rows.get(o.id), h = r && HK[r[1]]; if (!h || o.active === false || o.vvf || n > 8) continue; const x = Math.round(o.x + (o.w || 30) / 2), s = o.x % 5, top = topo(o), q = (c, a, b, w, k) => { g.fillStyle = c; g.fillRect(Math.round(a / 2) * 2, Math.round(b / 2) * 2, w || 2, k || w || 2); }; n++; g.save(); if (window.Tilt && Tilt.on()) Tilt.at(g, o.y + (o.h || 30));
            if (h === 'irritado') for (const e of [0, 1]) { const u = (T * 0.9 + s + e * 0.5) % 1, z = e ? 1 : -1; g.globalAlpha = 0.85 * (1 - u); q('#f4efe6', x + z * (11 + u * 9), top + 11 - u * 12, 4); q('#cfc6b8', x + z * (12 + u * 11), top + 14 - u * 12, 2); }
            else if (h === 'triste' || h === 'preocupado' || h === 'assustado') { const u = (T * (h === 'assustado' ? 1.5 : 0.7) + s) % 1, z = h === 'triste' ? -4 : 11; g.globalAlpha = 1 - u * 0.7; q('#6fc0ff', x + z, top + (h === 'triste' ? 15 : 7) + u * (h === 'triste' ? 14 : 8), 2, 4); if (h === 'assustado') { q('#ffffff', x - 13, top + 6 + Math.sin(T * 30) * 2, 2, 6); q('#ffffff', x + 13, top + 6 - Math.sin(T * 30) * 2, 2, 6); } }
            else if (h === 'cansado') { const u = (T * 0.45 + s) % 1; g.globalAlpha = 1 - u; g.fillStyle = '#dfe4ff'; g.font = 'bold ' + (9 + Math.round(u * 5)) + 'px Georgia'; g.fillText('z', x + 11 + u * 9, top + 10 - u * 12); }
            else if (h === 'faminto') { const u = (T * 0.8 + s) % 1; if (u < 0.5) { g.globalAlpha = 0.9; for (const z of [-1, 1]) { q('#ffcf8a', x + z * 13, top + 30, 2, 4); q('#ffcf8a', x + z * 16, top + 28, 2, 8); } } }
            else if (h === 'doente') { const u = (T * 0.5 + s) % 1; g.globalAlpha = 1 - u; q('#9fd36a', x + 9 + Math.sin(u * 9) * 3, top + 9 - u * 14, 4); q('#c8ec9a', x + 9 + Math.sin(u * 9) * 3, top + 9 - u * 14, 2); }
            else if (h === 'radiante' || (h === 'contente' && (T * 0.2 + s) % 1 < 0.35)) { const u = (T * 0.6 + s) % 1; g.globalAlpha = 1 - u; g.fillStyle = '#ffe27a'; g.font = 'bold 12px Georgia'; g.fillText('♪', x + (h === 'radiante' ? 10 : -16) + Math.sin(u * 7) * 3, top + 9 - u * 15); }
            g.restore();
        }
    }
    const topo = (o) => { try { return Math.round(Art.creatureTop(o, npcDB[o.dbKey])); } catch (e) { return Math.round(o.y); } };
    /* quem está perto resmunga: uma pessoa por vez, a mais próxima que ainda não falou */
    let vis = [], visAt = 0, fala = null, proxima = 0; const disse = new Map();
    function passo() {
        const T = now(); if (T - visAt < 250) return; visAt = T; const m = gameMaps[currentMap]; vis = []; if (!ativo || !m || !m.entities || rowsMap !== currentMap) { fala = null; return; }
        for (const o of m.entities) if (o && o.type === 'npc' && rows.has(o.id)) { const d = Math.hypot(player.x - o.x - (o.w || 30) / 2, player.y - o.y - 22); if (d < 380) { o === (fala && fala.o); vis.push(o); } } const outra = (o) => vis.some((q) => q._sayT > T && Math.hypot(q.x - o.x, q.y - o.y) < 190); if (fala && (T > fala.fim || !vis.includes(fala.o) || outra(fala.o))) fala = null;   // nunca duas falas uma em cima da outra
        if (!fala && T > proxima && !(typeof inCombat === 'function' && inCombat())) { let best = null, bd = 190; for (const o of vis) { const r = rows.get(o.id), d = Math.hypot(player.x - o.x - (o.w || 30) / 2, player.y - o.y - 22); if (r[3] && d < bd && d > 40 && !outra(o) && !(disse.get(currentMap + o.id) > T)) { bd = d; best = o; } } if (best) { const s = rows.get(best.id)[3]; fala = { o: best, s, fim: T + 2600 + s.length * 45 }; disse.set(currentMap + best.id, T + 75000); if (disse.size > 200) disse.clear(); proxima = fala.fim + 3500; } }
        ponto(m);
    }
    function resmungo(g) {
        if (!fala) return; const o = fala.o, x = Math.round(o.x + (o.w || 30) / 2), L = []; let l = ''; for (const w of fala.s.split(' ')) { if ((l + ' ' + w).length > 26 && l) { L.push(l); l = w; } else l = l ? l + ' ' + w : w; } L.push(l); g.save(); g.font = 'bold 11px "Palatino Linotype", Georgia, serif'; g.textAlign = 'center';
        const r = rows.get(o.id), w = Math.round(Math.max(...L.map((q) => g.measureText(q).width)) + 16) + 24, h = Math.max(26, L.length * 14 + 10), y = topo(o) - 26 - h; g.fillStyle = '#2a1608'; g.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4); g.fillRect(x - 5, y + h, 10, 6); g.fillStyle = '#fff6de'; g.fillRect(x - w / 2, y, w, h); g.fillRect(x - 3, y + h - 1, 6, 5); rosto(g, HK[r ? r[1] : 2], Math.round(x - w / 2 + 5), Math.round(y + h / 2 - 9), 2); g.fillStyle = '#3a2010'; L.forEach((q, k) => g.fillText(q, x + 12, y + h / 2 - L.length * 7 + 11 + k * 14)); g.restore();
    }

    /* ============================ LUGARES MARCADOS (achar, ronda) ============================ */
    let postos = [];
    function spots() {   // entidades passageiras, no mapa certo, para o guia e o minimapa também as acharem
        const G = typeof gameMaps !== 'undefined' ? gameMaps : null; if (!G) return; for (const [m, o] of postos) { const L = G[m] && G[m].entities, i = L ? L.indexOf(o) : -1; if (i >= 0) L.splice(i, 1); } postos = [];
        for (const m of S.a) if (m.pts && !m.pronta && G[m.map] && G[m.map].entities) m.pts.forEach((p, i) => { if (m.ok && m.ok[i]) return; const o = { id: 'mv_' + m.id + '_' + i, type: 'mvspot', dbKey: '', name: '', x: p[0] - 12, y: p[1] - 12, w: 24, h: 18, active: true, vv: 1, mvp: m.id, mvk: m.v }; G[m.map].entities.push(o); postos.push([m.map, o]); });
    }
    let pedindo = 0;
    function ponto(m) {
        for (const [k, o] of postos) { const L = gameMaps[k] && gameMaps[k].entities; if (L && !L.includes(o)) L.push(o); } if (pedindo > now()) return;
        const p = postos.find(([k, o]) => k === currentMap && Math.hypot(player.x - o.x - 12, player.y - o.y - 9) < 62); if (!p) return; pedindo = now() + 1300; const o = p[1]; if (!o._t0) o._t0 = now();
        call({ a: 'ponto', id: o.mvp }).then((r) => { if (!r || !r.ok) return; troca(r.m); sfx('quest'); try { addFloatingText(o.x + 12, o.y - 18, r.m.v === 'achar' ? 'Achou ' + r.m.ob + '!' : 'Tudo visto aqui', '#ffe27a'); } catch (e) { } say(r.fim ? (r.m.v === 'achar' ? 'Achou ' + r.m.ob + '. ' : 'Ronda feita. ') + 'Volte para ' + r.m.g.n + '.' : 'Visto. Faltam ' + (r.m.n - r.m.q) + '.', '#7be08a'); });
    }
    const troca = (m) => { const i = S.a.findIndex((x) => x.id === m.id); if (i >= 0) S.a[i] = m; else S.a.push(m); spots(); try { Missoes.draw(); } catch (e) { } }, tira = (id) => { S.a = S.a.filter((x) => x.id !== id); spots(); try { Missoes.draw(); } catch (e) { } };
    function paint(g, o) {
        const T = now() / 1000, x = Math.round(o.x + 12), y = Math.round(o.y + 14), u = (T * 0.8) % 1; g.save(); g.strokeStyle = '#ffd94a'; g.lineWidth = 2; g.globalAlpha = 0.9 - u * 0.8; g.beginPath(); g.ellipse(x, y, 8 + u * 16, 3 + u * 6, 0, 0, 6.283); g.stroke(); g.globalAlpha = 1;
        if (o.mvk === 'achar') { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 8, y - 1, 16, 4); g.fillStyle = '#5a3a1c'; g.fillRect(x - 6, y - 8, 12, 8); g.fillStyle = '#9a6a34'; g.fillRect(x - 6, y - 8, 12, 4); g.fillStyle = '#ffe27a'; g.fillRect(x - 2, y - 6, 4, 4); } else { g.fillStyle = '#5a3a1c'; g.fillRect(x - 2, y - 26, 4, 26); g.fillStyle = '#e2503c'; const w = Math.round(Math.sin(T * 4)) * 2; g.fillRect(x + 2, y - 26, 14, 10); g.fillStyle = '#ffd94a'; g.fillRect(x + 6, y - 23 + w / 2, 6, 4); }
        for (let i = 0; i < 3; i++) { const v = (T * 0.9 + i / 3) % 1; g.globalAlpha = 1 - v; g.fillStyle = '#fff3b0'; g.fillRect(Math.round((x - 10 + i * 9) / 2) * 2, Math.round((y - 8 - v * 18) / 2) * 2, 2, 4); } g.restore();
    }

    /* ============================ PEDIDOS AO SERVIDOR ============================ */
    async function call(b) { try { return await api('/mv', b); } catch (e) { return null; } }
    const settle = () => { try { Stats.invalidate(); } catch (e) { } updateUI(); saveDataLogic(); };
    async function pay(b) {   // o mesmo caminho da vila viva: grava a mochila, pede, e só mexe com a resposta
        if (busy || (window.ItemLv && ItemLv.busy())) return null; try { if ((window.Net && Net.state && Net.state().trade) || player.escrow) { say('Termine a troca antes.', '#e74c3c'); return null; } } catch (e) { } busy = true;
        try { if ((await saveDataNow(false, { wait: true, forge: 1 })) !== true) { say('Não deu para salvar agora. Tente de novo.', '#e74c3c'); return null; } const r = await call(b); if (!r || r._status >= 500) { busy = false; adminInvResync(true); say('Sem resposta. Confira a mochila e tente de novo.', '#e74c3c'); return null; } if (!r.ok) { say(r.error || 'Não deu certo. Tente de novo.', '#e74c3c'); return r; } if (r.irev) player.irev = r.irev; return r; } finally { busy = false; }
    }

    /* ============================ A FICHA ============================ */
    let F = null, host = null, aviso = null, armado = 0;
    const EST = (n) => '<span class="mv-dif" title="Dificuldade">' + '★'.repeat(n) + '<i>' + '★'.repeat(Math.max(0, 4 - n)) + '</i></span>', SK = { combat: 'combate', ranged: 'arquearia', magic: 'magia', defence: 'defesa', hp: 'vitalidade', prayer: 'oração', woodcutting: 'lenhador', mining: 'mineração', fishing: 'pesca', cooking: 'culinária', smithing: 'ferraria', farming: 'lavoura', crafting: 'ofícios', firemaking: 'fogueira', alchemy: 'alquimia', herblore: 'alquimia' };
    const have = (n) => { try { return getInvCount(n); } catch (e) { return 0; } }, dur = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'; };
    const premio = (m) => `<div class="mv-pr">${m.pr.c > 0 ? '<b>' + fn(m.pr.c) + ' 🪙</b>' : ''}<span>experiência de ${esc(SK[m.pr.x] || (window.Labels && Labels.tr(m.pr.x)) || m.pr.x)}</span><span>amizade e fama</span></div>`;
    const VERBO = { matar: 'Caçada', trazer: 'Busca', socorro: 'Socorro', levar: 'Entrega', recado: 'Recado', achar: 'Procura', ronda: 'Ronda' };
    const novo = (m, i) => `<div class="qcard mv-q${m.cf ? ' mv-cf' : ''}"><div class="qt">${esc(m.t)} <small>${m.cf ? 'Confidência' : VERBO[m.v]}</small>${EST(m.dif)}</div><div class="qi">"${esc(m.p)}"</div><div class="qo">${m.item ? Icons.html(m.item, 22) + ' ' : ''}${esc(m.al)}${m.item ? ' <small class="mv-h">você tem ' + fn(have(m.item)) + '</small>' : ''}</div>${premio(m)}<button class="shop-btn" data-mv="aceitar" data-n="${i}" data-t="${esc(m.t)}">Aceitar</button></div>`;
    function andando(m) { const f = m.item ? Math.min(have(m.item), m.n) : m.q, tot = m.n, em = m.em && m.em.k !== m.k ? m.em : null; return `<div class="qcard active"><div class="qt">${esc(m.t)} <small>em andamento</small></div><div class="qo">${esc(m.al)}${tot ? ' (' + Math.min(f, tot) + '/' + tot + ')' : ''}</div><div class="qs">${em ? 'Procure ' + esc(em.n) + ', ' + esc(em.l) + '. ' : ''}${m.t3 > Date.now() ? 'Prêmio maior se terminar em ' + dur(m.t3 - Date.now()) + '.' : 'Acaba em ' + dur(m.fim - Date.now()) + '.'}</div><button class="shop-btn mv-no" data-mv="desistir" data-id="${m.id}">Desistir</button></div>`; }
    function entrega(m) { const h = m.item ? have(m.item) : 0, ok = m.item ? h >= m.n : m.pronta; return `<div class="qcard ${ok ? 'ready' : 'active'}"><div class="qt">${esc(m.t)} <small>${m.em && F && m.g.k !== F.k ? 'de ' + esc(m.g.n) : ok ? 'pronta' : 'em andamento'}</small></div><div class="qo">${m.item ? Icons.html(m.item, 22) + ' ' + esc(nm(m.item)) + ': ' + fn(Math.min(h, m.n)) + '/' + fn(m.n) : esc(m.al)}</div>${ok ? (m.ida ? '' : premio(m)) : ''}<button class="shop-btn" data-mv="entregar" data-id="${m.id}" ${ok ? '' : 'disabled'}>${m.v === 'recado' ? (m.ida ? 'Dar o recado' : 'Contar a resposta') : m.item || m.v === 'levar' ? 'Entregar' : 'Contar como foi'}</button>${m.g.k === (F && F.k) && !ok ? '<button class="shop-btn mv-no" data-mv="desistir" data-id="' + m.id + '">Desistir</button>' : ''}</div>`; }
    const ATT = [['escuta', 'Escutar', 'Ficar perto e deixar a pessoa falar'], ['brinca', 'Fazer graça', 'Contar uma bobagem para aliviar'], ['firme', 'Falar a real', 'Dizer que dá para resolver']];
    function html(f) {
        const up = (v) => (v > 0 ? 'up' : 'dn'), pct = Math.max(2, Math.min(100, (f.am + 50) / 1.5)), dar = f.gosta.filter((g) => have(g[0]) > 0), st = window.Quests && f.db && Quests.markerFor(f.db);
        let h = `<div class="mv-why"><div class="qh">Por que está assim</div>${f.th.length ? f.th.map((t) => `<div class="mv-th ${up(t[1])}"><i>${t[1] > 0 ? '▲' : '▼'}</i><span>${esc(t[0])}</span><b>${t[1] > 0 ? '+' : '−'}${Math.abs(t[1])}</b></div>`).join('') : '<div class="mv-th"><span>Nada de especial hoje.</span></div>'}</div>`;
        if (aviso) h += `<div class="mv-res">${aviso}</div>`; if (f.ent.length) h += f.ent.map(entrega).join(''); if (f.l.length) h += `<div class="qh">${f.l.length > 1 ? 'Dois jeitos de ajudar. Escolha um' : 'O que pede hoje'}</div>` + f.l.map(novo).join(''); if (f.minha.length) h += f.minha.map(andando).join('');
        if (f.cv) h += `<div class="qh">Conversar</div><div class="mv-bt">${ATT.map((a) => `<button class="shop-btn" data-mv="conversa" data-c="${a[0]}" title="${a[2]}">${a[1]}</button>`).join('')}</div>`;
        if (f.gosta.length) h += f.pres && dar.length ? `<div class="qh">Dar um presente</div><div class="mv-bt">${dar.slice(0, 4).map((g) => `<button class="shop-btn mv-gf" data-mv="presente" data-i="${esc(g[0])}">${Icons.html(g[0], 20)} ${esc(nm(g[0]))}</button>`).join('')}</div>` : `<div class="mv-gs">${f.pres ? 'Gosta de ' + f.gosta.slice(0, 3).map((g) => esc(nm(g[0]))).join(', ') + '.' : 'Já ganhou um presente seu hoje.'}</div>`;
        h += `<div class="mv-am"><span>${esc(f.laco || 'Vocês mal se conhecem')}</span><div class="mv-br"><i style="width:${pct}%;background:${f.am < 0 ? '#d8523c' : '#e87ab0'}"></i></div></div><div class="mv-ft">Fama em ${esc(f.cidade)}: <b>${fn(f.fama)}</b> · hoje você ainda pode ajudar <b>${f.resta}</b> ${f.resta === 1 ? 'pessoa' : 'pessoas'}</div>`; return h;
    }
    function topoHtml(f) { return `<canvas class="mv-cv" width="96" height="104"></canvas><div class="mv-id"><small>${esc(f.of)}, ${esc(f.je)}</small><div class="mv-hm h${f.hv > 0 ? 1 : f.hv < 0 ? 2 : 0}"><canvas class="mv-ic" width="36" height="36"></canvas><b>${esc(f.hn.charAt(0).toUpperCase() + f.hn.slice(1))}</b></div><small class="mv-hd">${esc(f.hd)}</small></div>`; }
    function retrato(cv, f) {
        const o = ents(f.id), d = npcDB[(o && o.dbKey) || f.db || '']; if (!cv || !o || !d) { if (cv) cv.style.display = 'none'; return; } const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 96, 104); g.save(); g.scale(1.75, 1.75); g.translate(27.4, 56);
        try { const L = { id: o.id, name: o.name, type: 'npc', dbKey: o.dbKey, x: -(o.w || 32) / 2, y: -(o.h || 44), w: o.w || 32, h: o.h || 44, active: true, shy: -1, wpn: o.wpn || null }; Art.drawCreature(g, L, d); } catch (e) { } g.restore();
    }
    const ents = (id) => { const m = gameMaps[currentMap]; return m && m.entities ? m.entities.find((o) => o && o.id === id && o.type === 'npc') : null; };
    function paintCard() {
        if (!F || !host || !host.box.isConnected) return; const f = F, o = ents(f.id); f.db = o ? o.dbKey : ''; host.top.innerHTML = topoHtml(f); host.top.style.display = ''; retrato(host.top.querySelector('.mv-cv'), f); rosto(host.top.querySelector('.mv-ic').getContext('2d'), f.h, 0, 0, 4); if (host.dlg) host.dlg.innerText = '"' + f.fala + '"'; host.box.innerHTML = html(f); if (host.dlg && host.dlg.id === 'npc-dialog') { host.dlg.classList.add('mv-tem'); const t = $('npc-title'); if (t && f.n) t.innerText = f.n; }
    }
    function lugar() {   // na aba do NPC: retrato em cima da fala; o resto depois das missões de história
        const d = $('npc-dialog'); if (!d) return null; let t = $('mv-top'), b = $('mv-box'); if (!t) { t = document.createElement('div'); t.id = 'mv-top'; t.className = 'mv-top'; d.insertAdjacentElement('beforebegin', t); } if (!b) { b = document.createElement('div'); b.id = 'mv-box'; b.addEventListener('click', click); const q = $('npc-quests') || d; q.insertAdjacentElement('afterend', b); } return { top: t, box: b, dlg: d };
    }
    function fecha() { F = null; aviso = null; const t = $('mv-top'), b = $('mv-box'); if (t) t.style.display = 'none'; if (b) b.innerHTML = ''; const d = $('npc-dialog'); if (d) d.classList.remove('mv-tem'); }
    async function card(id, onde) {   // onde: um elemento (a janela do morador) ou nada (a aba do NPC)
        if (!ativo) return; aviso = null; let H; if (onde) { onde.innerHTML = '<div class="mv-top"></div><div class="npc-dialog"></div><div class="mv-box"></div>'; H = { top: onde.children[0], dlg: onde.children[1], box: onde.children[2] }; H.box.addEventListener('click', click); onde.style.display = 'none'; } else { fecha(); H = lugar(); } if (!H) return;
        const r = await call({ a: 'ver', i: id }); if (!r || !r.ok || !H.box.isConnected) return; if (!onde && alvo !== id) return; host = H; F = r; if (onde) { onde.style.display = ''; const q = onde.parentNode.querySelector(':scope > .npc-dialog'); if (q) q.style.display = 'none'; for (const h of onde.parentNode.querySelectorAll(':scope > .vv-p > .vv-hu')) h.style.display = 'none'; } paintCard();
    }
    const nota = (n) => (n === 3 ? 'Rápido e bem feito!' : n === 2 ? 'Bem feito.' : 'Demorou, mas ajudou.');
    async function click(e) {
        const b = e.target.closest('[data-mv]'); if (!b || b.disabled || busy || !F) return; const a = b.dataset.mv, k = F.k; b.blur();
        if (a === 'desistir') { if (!armado || armado !== b.dataset.id) { armado = b.dataset.id; b.textContent = 'Desistir mesmo?'; setTimeout(() => { armado = 0; if (b.isConnected) b.textContent = 'Desistir'; }, 3500); return; } armado = 0; const r = await call({ a, id: +b.dataset.id }); if (!r || !r.ok) return say((r && r.error) || 'Sem resposta agora.', '#e74c3c'); tira(+b.dataset.id); aviso = '"' + esc(r.fala) + '"'; const q = await call({ a: 'ver', i: F.id }); if (q && q.ok) F = q; return paintCard(); }
        if (a === 'aceitar' || a === 'conversa') { busy = true; let r; try { r = await call(a === 'aceitar' ? { a, k, n: +b.dataset.n, t: b.dataset.t } : { a, k, c: b.dataset.c }); } finally { busy = false; } if (!r || !r.ok) { say((r && r.error) || 'Sem resposta agora.', '#e74c3c'); if (r && r.f) { F = r.f; paintCard(); } return; } F = r.f; aviso = null; if (a === 'aceitar') { troca(r.m); sfx('accept'); say('Missão aceita: ' + r.m.t, '#2ecc71'); try { Missoes.escolhe('v:' + r.m.id); } catch (er) { } } else { aviso = '"' + esc(r.fala) + '"' + (r.ef > 6 ? '<br><b class="mv-up">Você melhorou o dia dessa pessoa.</b>' : r.ef < 0 ? '<br><b class="mv-dn">Não era o que a pessoa queria ouvir.</b>' : ''); sfx('dial'); } return paintCard(); }
        const r = await pay(a === 'presente' ? { a, k, n: b.dataset.i } : { a, k, id: +b.dataset.id }); if (!r) return; if (!r.ok) return paintCard(); if (r.tira) removeInvItem(r.tira[0], r.tira[1]); if (r.f) F = r.f;
        if (a === 'presente') { aviso = '"' + esc(r.fala) + '"<br><b class="mv-up">Amizade maior.</b>'; sfx('enchant'); settle(); return paintCard(); }
        if (r.ida) { troca(r.m); aviso = '"' + esc(r.fala) + '"<br><b class="mv-up">Agora volte e conte para ' + esc(r.m.g.n) + '.</b>'; sfx('quest'); return paintCard(); }
        tira(+b.dataset.id); if (r.coins > 0) addInvItem('Coins', r.coins); if (r.brinde) addInvItem(r.brinde.i, r.brinde.q); if (r.xp && r.xp.n) addXP(r.xp.skill, r.xp.n, true); sfx('coin'); try { if (r.coins) addFloatingText(player.x, player.y - 24, '+' + fn(r.coins) + ' moedas', '#f1c40f'); } catch (er) { }
        aviso = `"${esc(r.fala)}"${r.depois ? '<br>' + esc(r.depois.n) + ' vai saber que deu certo.' : ''}<br><b class="mv-up">${nota(r.nota)}</b> ${r.coins ? '+' + fn(r.coins) + ' moedas, ' : ''}${r.xp && r.xp.n ? '+' + fn(r.xp.n) + ' de experiência, ' : ''}+${r.fama} de fama em ${esc(r.cidade)}.${r.brinde ? '<br>"' + esc(r.brinde.fala || '') + '" Ganhou ' + r.brinde.q + '× ' + esc(nm(r.brinde.i)) + '.' : ''}`; say('Missão cumprida: ' + r.t, '#2ecc71'); settle(); paintCard();
    }

    /* ============================ MENU DE MISSÕES E GUIA ============================ */
    const list = () => S.a.map((m) => { const h = m.item ? have(m.item) : m.q, need = m.item ? m.n : m.v === 'matar' || m.pts ? m.n : 0, ready = m.item ? h >= m.n : !!m.pronta, em = m.em || m.g || { n: '' }; return { id: 'v:' + m.id, mv: m, title: m.t, tag: m.g ? m.g.n + (m.g.l ? ', ' + m.g.l : '') : '', text: ready ? (m.v === 'recado' && m.ida ? m.al : (em.k === m.k ? 'Pronta! Volte a ' : 'Leve para ') + em.n + '.' + (em.z ? ' Está dormindo: espere amanhecer.' : '')) : m.al, cur: Math.min(h, need || 1), need, ready }; });
    const gente = (e) => (o, k) => o.type === 'npc' && (e.vv && k === currentMap ? o.vv === e.vv || o.vvp === e.vv || o.id === e.id : k === e.m && (o.id === e.id || !!e.vv));
    function target(it, U) { const m = it.mv, em = m.em; if (it.ready) return em ? U.T('mv:' + em.k + (em.vv ? '|' + (!!ents(em.id)) : ''), gente(em)) : null; if (m.v === 'matar') return U.T('mvk:' + m.sp + m.map, (o, k) => o.type === 'enemy' && o.dbKey === m.sp && (k === m.map || k === currentMap)); if (m.pts) return U.T('mvp:' + m.id + '|' + m.q, (o) => o.mvp === m.id); return m.item ? U.source(m.item, m.n) : null; }

    /* ============================ LIGAÇÕES ============================ */
    let alvo = null, tocado = null;
    window.addEventListener('load', () => setTimeout(() => {
        const ot = window.tryInteract; if (typeof ot === 'function') window.tryInteract = function (o) { tocado = o && o.type === 'npc' ? o : null; try { return ot.apply(this, arguments); } finally { tocado = null; } };
        const os = window.openShop; if (typeof os === 'function') window.openShop = function (d) { const o = tocado; fecha(); alvo = null; const r = os.apply(this, arguments); if (d && o && npcDB[o.dbKey] === d && row(o)) { alvo = o.id; card(o.id); } return r; };
        if (window.ItemLv && ItemLv.busy) { const ob = ItemLv.busy; ItemLv.busy = () => ob() || busy; } if (window.Quests && Quests.drawMarker) { const od = Quests.drawMarker; Quests.drawMarker = function (g, o, y) { od.apply(this, arguments); try { mark(g, o, y); } catch (e) { } }; }
        const A = window.Art; if (A && A.tickAll) { const t0 = A.tickAll; A.tickAll = function () { const r = t0.apply(this, arguments); try { if (typeof gameMaps !== 'undefined' && player) passo(); } catch (e) { if (!passo._e) { passo._e = 1; console.error('[missões vivas]', e); } } return r; }; }
    }, 0));
    const css = document.createElement('style'); css.textContent = `.mv-top{display:flex;gap:10px;align-items:center;margin:0 0 8px;text-align:left}.mv-cv{width:96px;height:104px;flex:none;border-radius:10px;border:2px solid var(--gold-0,#8a6a3c);background:radial-gradient(circle at 50% 40%,#4a6a4a,#22301f);image-rendering:pixelated}.mv-id{display:flex;flex-direction:column;gap:4px;min-width:0}.mv-id>small{opacity:.85;font-size:.76rem}.mv-hm{display:flex;align-items:center;gap:7px;font-size:1.02rem}.mv-hm.h1{color:#a8e06a}.mv-hm.h2{color:#ff9a80}.mv-hm.h0{color:#f0dcae}.mv-ic{width:27px;height:27px;image-rendering:pixelated}.mv-hd{font-style:italic}@media (max-height:480px){.mv-cv{width:66px;height:72px}}
.mv-why{margin:0 0 8px}.mv-th{display:flex;align-items:center;gap:7px;padding:4px 9px;margin:3px 0;border-radius:8px;background:rgba(0,0,0,.28);font-size:.8rem;text-align:left}.mv-th span{flex:1}.mv-th i{font-style:normal;font-size:.7em}.mv-th.up i,.mv-th.up b{color:#8fe06a}.mv-th.dn i,.mv-th.dn b{color:#ff8a70}.mv-q .qt{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 6px}.mv-dif{margin-left:auto;color:#c07a10;font-size:.72rem;letter-spacing:1px}.mv-dif i{opacity:.25;font-style:normal}.mv-cf{border-color:#c05a90}.mv-h{font-weight:400;opacity:.75}
.mv-pr{display:flex;flex-wrap:wrap;gap:3px 10px;font-size:.74rem;color:#4a3520;margin:3px 0 7px}.mv-pr b{color:#7a4a00}.mv-no{background:#5a4a3a!important;color:#f0e2bd!important;margin-left:6px}.mv-bt{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}.mv-bt .shop-btn{flex:1;min-width:88px;min-height:32px}.mv-gf{display:flex;align-items:center;justify-content:center;gap:5px}.mv-gs{font-size:.76rem;opacity:.85;margin:4px 0 8px}.mv-res{background:#20331f;border:1px solid #4fa35a;border-radius:10px;padding:8px 11px;margin:6px 0;font-size:.82rem;line-height:1.45;font-style:italic;text-align:left}.mv-res b{font-style:normal}.mv-up{color:#9be87a}.mv-dn{color:#ff9a80}
.mv-am{display:flex;align-items:center;gap:8px;font-size:.76rem;margin:8px 0 3px}.mv-br{flex:1;height:7px;border-radius:4px;background:#0009;overflow:hidden}.mv-br i{display:block;height:100%}#npc-quests:has(>.qh:only-child){display:none}.mv-tem+#vv-faixa{justify-content:flex-end;background:none;border:0;padding:0;margin:0 0 6px}.mv-tem+#vv-faixa>span{display:none}.mv-ft{font-size:.72rem;opacity:.8;margin-bottom:8px;text-align:left}`; document.head.appendChild(css);
    window.MV = { ask, onSync, face, mark, top: (g) => { try { top(g); } catch (e) { g.globalAlpha = 1; } }, paint, card, list, target, on: () => ativo, rosto, HK, S: () => S, rows: () => rows, step: passo, _: { fala: () => fala, cala: () => { fala = null; proxima = 0; disse.clear(); }, F: () => F, call, spots, postos: () => postos } };
})();
