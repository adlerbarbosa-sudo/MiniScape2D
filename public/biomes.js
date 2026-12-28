/* ============================================================
   MiniScape 2D - TRANSIÇÃO DE BIOMAS
   Quem anda de um mapa para o outro vê o bioma mudar aos poucos: perto da saída já aparecem o chão, as árvores e as pedras do vizinho,
   metade a metade na própria fronteira, e do outro lado continua dali.
   1) CHÃO e NEVE NAS ÁRVORES: só desenho (artworld.js e pixelworld.js perguntam aqui). Usa a cor atual do vizinho, então mudar a cor
      de um mapa no Dev já acerta os dois lados. A pintura colocada no editor fica sempre por cima.
      Dev > Mapas tem a opção de desligar em um mapa (m.nobio).
   2) VEGETAÇÃO e PEDRAS: uma vez por passagem, no login do admin (run, depois do PackAuto, das cidades e dos castelos). Troca no lugar o que é
      natural (árvore, arbusto, flor, cacto, pedra...); fora das cidades também planta um pouco onde o vizinho é mais verde.
      Marca: m.c10 = { v, e: { passagem: 1 } }. Mapa já marcado e editado depois (m.ed) não é mais tocado; mapa novo feito no Dev também não.
      m.c10x = voltou de uma cópia (server.js): fica como era, sem mistura.
   3) BEIRADA: relevo pintado no limite dos mapas que perderam as fileiras de pedra (mapedge.js, marca m.c12).
   ============================================================ */
(function (root) {
    'use strict';
    const VER = 1, STEP = 4;   // STEP: px do mundo por amostra da máscara do chão
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
    const LAT = new Float32Array(65536); for (let i = 0; i < 65536; i++) LAT[i] = h2(i & 255, i >> 8); const lat = (x, y) => LAT[((y & 255) << 8) | (x & 255)];   // tabela: o chão usa este ruído dezenas de milhares de vezes por bloco
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return (lat(xi, yi) * (1 - u) + lat(xi + 1, yi) * u) * (1 - v) + (lat(xi, yi + 1) * (1 - u) + lat(xi + 1, yi + 1) * u) * v; };
    let world = null; const maps = () => world || (typeof gameMaps !== 'undefined' ? gameMaps : {});   // world: outro mundo (testes) enquanto apply roda

    /* ============================ BIOMAS ============================
       heat: 2 quente ... -2 gelo; d: quanta mata; tall/low: o que nasce ('t:' = árvore, 'd:' = enfeite); tone: cor das pedras */
    const B = {
        temperado: { heat: 1, d: 0.8, tall: ['t:normal', 't:normal', 't:oak'], low: ['flowers', 'bush', 'flowers', 'mushrooms'], tone: 'moss' },
        floresta: { heat: 0, d: 1, tall: ['t:oak', 't:normal', 't:birch', 't:pine'], low: ['mushrooms', 'bush', 'flowers', 'bush'], tone: 'moss' },
        serra: { heat: 0, d: 0.4, tall: ['t:pine', 't:pine', 't:oak'], low: ['bush', 'flowers'], tone: 'grey', rocky: 1 },
        gelo: { heat: -2, d: 0.35, tall: ['t:pine', 't:pine', 't:pine', 'd:icespire'], low: ['stump', 'bones'], tone: 'snow', rocky: 1 },
        estepe: { heat: 0, d: 0.35, tall: ['t:pine', 't:birch', 't:dead'], low: ['bush', 'flowers', 'stump'], tone: 'grey' },
        litoral: { heat: 1, d: 0.4, tall: ['t:palm', 't:palm', 't:normal'], low: ['bush', 'flowers'], tone: 'sand' },
        deserto: { heat: 2, d: 0.2, tall: ['d:cactus', 'd:cactus', 't:palm', 't:dead'], low: ['bones', 'cactus'], tone: 'sand', rocky: 1 },
        canion: { heat: 2, d: 0.2, tall: ['d:cactus', 't:dead'], low: ['bones', 'cactus'], tone: 'sand', rocky: 1 },
        savana: { heat: 2, d: 0.35, tall: ['t:oak', 't:dead', 't:normal'], low: ['bush', 'bones'], tone: 'sand' },
        selva: { heat: 2, d: 1, tall: ['t:palm', 't:willow', 't:oak'], low: ['bush', 'flowers', 'mushrooms', 'bush'], tone: 'moss' },
        pantano: { heat: 1, d: 0.8, tall: ['t:willow', 't:dead', 't:willow', 't:birch'], low: ['mushrooms', 'reeds', 'bush'], tone: 'moss' },
        sombria: { heat: 0, d: 0.7, tall: ['t:dead', 't:pine', 't:willow'], low: ['mushrooms', 'bones', 'stump'], tone: 'moss' },
        fortaleza: { heat: 0, d: 0.2, tall: ['t:dead'], low: ['bones', 'stump'], tone: 'dark', rocky: 1 },
        encosta: { heat: 2, d: 0.35, tall: ['t:dead', 't:willow'], low: ['bush', 'bones'], tone: 'ash', rocky: 1 },
        vulcao: { heat: 2, d: 0.15, tall: ['t:dead'], low: ['bones'], tone: 'ash', rocky: 1 }
    };
    // região do clima (env.js) -> bioma, e os mapas que o clima não distingue
    const OF_REGION = { rio: 'temperado', estrada_areias: 'deserto', oasis: 'deserto', cemiterio: 'sombria' };
    const OF_MAP = { covil: 'serra', colinas_ventosas: 'temperado', floresta_cogumelos: 'floresta', montanha_trovao: 'serra', lago_cristalino: 'temperado', ruinas_solares: 'deserto', cidadela_tempestade: 'fortaleza',
        porto_aurora: 'litoral', costa_ossos: 'sombria', pantano_negro: 'pantano', floresta_murcha: 'sombria', cemiterio_reis: 'sombria', fortaleza_obsidiana: 'fortaleza', cratera_cinzas: 'vulcao', navio_sombrio: 'mar' };
    const HEX = /^#[0-9a-f]{6}$/i, rgb = (c) => (HEX.test(c || '') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [74, 107, 45]);
    const colorOf = (m) => (HEX.test(m.color || '') ? m.color : '#4a6b2d');
    function byColor(m) {   // mapa feito no Dev: o nome diz o clima; se não disser, a cor do chão decide
        const reg = root.Env && Env.regionOf ? Env.regionOf(m) : 'temperado'; if (reg !== 'temperado') return OF_REGION[reg] || reg;
        const c = rgb(m.color), hi = Math.max(...c), lo = Math.min(...c), l = (hi + lo) / 2;
        if (l > 185 && c[2] >= c[0] - 8) return 'gelo'; if (c[0] > c[1] && c[1] > c[2] && c[0] - c[2] > 50 && l > 100) return c[0] - c[1] > 50 ? 'canion' : 'deserto';
        if (hi - lo < 28) return l < 60 ? 'fortaleza' : 'serra'; if (c[2] > c[1] && c[2] > c[0] + 30) return 'mar'; return 'temperado';
    }
    function biomeOf(m) { const id = m.id || ''; if (OF_MAP[id]) return OF_MAP[id]; const R = root.Env && Env.REGION_OF && Env.REGION_OF[id]; return R ? OF_REGION[R] || R : byColor(m); }

    /* ============================ FAIXAS ============================ */
    const off = (m) => !m || m.nobio || m.c10x || m.isHome || m.env === 'home' || m.env === 'castle';
    /* passagens a pé: bordas (edges.js) ou, nos mapas sem bordas, os vizinhos da grade do Dev */
    function links(m, all) {
        const W = m.width || 800, H = m.height || 600;
        if (Array.isArray(m.edges)) return m.edges.filter((e) => e && all[e.to] && all[e.to] !== m).map((e) => ({ k: e.id || e.d + ':' + e.to, d: e.d, c: (e.a + e.b) / 2, to: e.to }));
        const free = (q) => Number.isInteger(q.gridX) && Number.isInteger(q.gridY) && !Array.isArray(q.edges) && !(root.Env && Env.mapKind && Env.mapKind(q) !== 'open'); if (!free(m)) return [];   // masmorra tem lugar na grade, mas não é vizinha de ninguém
        const r = [], S = { '1,0': 'e', '-1,0': 'w', '0,1': 's', '0,-1': 'n' };
        Object.keys(all).forEach((k) => { const q = all[k]; if (!q || q === m || !free(q)) return; const d = S[(q.gridX - m.gridX) + ',' + (q.gridY - m.gridY)]; if (d) r.push({ k: 'g:' + d + ':' + k, d, c: (d === 'e' || d === 'w' ? H : W) / 2, to: k }); });
        return r;
    }
    const dist = (p, q) => { const a = rgb(p), b = rgb(q); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
    /* faixas de um mapa: { d: lado, L: quanto entra no mapa, c: centro da saída, m: vizinho, bio, mid } */
    const _z = new WeakMap();
    function zones(m) {
        const all = maps(); if (off(m)) return [];
        const L = links(m, all).filter((e) => { const q = all[e.to]; return !(q.isHome || q.env === 'home' || q.env === 'castle'); });
        const key = (m.c13 || '') + colorOf(m) + (m.width || 800) + 'x' + (m.height || 600) + L.map((e) => e.k + e.d + e.c + colorOf(all[e.to])).join('|'), was = _z.get(m); if (was && was.key === key) return was.z;
        const W = m.width || 800, H = m.height || 600, mine = biomeOf(m), z = []; z.key = key;
        if (mine !== 'mar') L.forEach((e) => {
            const q = all[e.to], bio = biomeOf(q); if (bio === 'mar' || !B[bio]) return;
            const dim = e.d === 'e' || e.d === 'w' ? W : H, k = clamp(dist(m.color, q.color) / 110, 0, 1), jump = B[mine] ? Math.abs(B[mine].heat - B[bio].heat) : 0;
            z.push({ k: e.k, d: e.d, c: e.c, L: clamp(dim * (0.34 + 0.13 * k), 200, 1000), to: e.to, bio, color: colorOf(q), mid: jump >= 3 ? 'estepe' : null, n: m.c13 && q.c13 ? shared(m, q, e.k) : null });   // quente ao lado de gelo: passa antes por um chão de estepe
        });
        z.forEach((a) => { a.same = z.filter((b) => b !== a && b.d === a.d); }); _z.set(m, { key, z }); return z;
    }
    /* mapas emendados (mapseam.js): os dois lados da divisa usam o mesmo ruído, nas coordenadas do primeiro em ordem alfabética, e um é o avesso do outro. A mancha que
       começa num mapa termina no outro, sem a linha reta no meio */
    function shared(m, q, k) {
        const e = Array.isArray(m.edges) && m.edges.find((o) => o && (o.id || o.d + ':' + o.to) === k); if (!e || !m.id || !q.id && !e.to) return null; if (m.id < e.to) return { x: 0, y: 0, f: 0 }; const t = Math.round((e.ta + e.tb - e.a - e.b) / 4) * 2;
        return { x: e.td === 'w' ? -(m.width || 800) : e.td === 'e' ? q.width || 800 : t, y: e.td === 'n' ? -(m.height || 600) : e.td === 's' ? q.height || 600 : t, f: 1 };
    }
    const MIDCOL = '#8f9468';
    /* quanto do vizinho há em (x, y): 0 fora da faixa, 0,5 na fronteira */
    function weight(z, x, y, W, H) {
        const hz = z.d === 'e' || z.d === 'w', far = z.d === 'w' ? x : z.d === 'e' ? W - x : z.d === 'n' ? y : H - y; if (far >= z.L) return 0;
        const t = 1 - Math.max(0, far) / z.L; let w = 0.5 * (0.6 * t + 0.4 * t * t * (3 - 2 * t));
        if (z.same.length) { const lat = hz ? y : x, me = Math.abs(lat - z.c); let o = 1e9; z.same.forEach((s) => { o = Math.min(o, Math.abs(lat - s.c)); }); w *= smooth(-160, 160, o - me); }   // duas saídas do mesmo lado: cada uma domina o seu trecho
        return w;
    }
    function weights(m, x, y) {   // [[faixa, peso]] somando no máximo 0,62 (nos cantos entre duas saídas o mapa ainda é ele mesmo)
        const W = m.width || 800, H = m.height || 600, r = []; let s = 0; for (const z of zones(m)) { const w = weight(z, x, y, W, H); if (w > 0.004) { r.push([z, w]); s += w; } }
        if (r.length > 1 && m.c13) {   // rente a uma divisa só aquele vizinho conta: do outro lado a conta é a mesma, e as manchas se encontram
            s = 0; const f = r.map((q) => { const z = q[0]; return Math.max(0.5, z.d === 'w' ? x : z.d === 'e' ? W - x : z.d === 'n' ? y : H - y); });
            r.forEach((q, i) => { f.forEach((v, k) => { if (r[k][0].d === q[0].d) return; const near = smooth(0, 300, Math.min(v, f[i])); q[1] *= near + (1 - near) * Math.min(1, 2 * v / (v + f[i])); }); s += q[1]; });
        }
        if (s > 0.62) r.forEach((q) => { q[1] *= 0.62 / s; }); return r;
    }

    /* ============================ CHÃO ============================ */
    const sig = (m) => { const z = zones(m); return z.length ? '|b' + z.map((q) => q.d + Math.round(q.c) + q.color + (q.mid ? 'm' : '')).join('') : ''; };
    const groundSig = (m) => sig(m) + (m && m.c13 ? '|e' : '') + (m && m.c12 === 2 ? '|r' + (m.c13 ? 's' : '') + (m.edges || []).map((e) => e.d + e.a).join() : '');   // o que muda o desenho do chão
    const NS = 0.09, reach = (v) => v * (1 + 2 * NS) - NS;   // ruído (0..1) abaixo do alcance = chão do vizinho
    const blot = (x, y) => clamp((vn(x / 118, y / 104) * 0.52 + vn(x / 43 + 9, y / 38) * 0.32 + vn(x / 13, y / 12 + 5) * 0.16 - 0.5) * 2.3 + 0.5, 0, 1);
    const MIDW = 1.3, blotOf = (z, x, y) => (z.n ? (z.n.f ? 1 - blot(x + z.n.x, y + z.n.y) : blot(x, y)) : blot(x, y));
    /* de quem é o chão em (x, y)? devolve o bioma do vizinho ou null (ainda é o próprio mapa). A vegetação segue as mesmas manchas do chão */
    function soilAt(m, x, y, only, jit) {
        let r = null;
        weights(m, x, y).forEach((q) => { if (only && only.indexOf(q[0]) < 0) return; const n = blotOf(q[0], x, y) + (jit || 0); if (q[0].mid) { if (q[0].n ? n < reach(q[1] * MIDW) && !r : 1 - n < reach(q[1] * 0.92) && !r) r = q[0].mid; if (n < reach(q[1] * 0.7)) r = q[0].bio; } else if (n < reach(q[1])) r = q[0].bio; });
        return r;
    }
    /* cor do chão sem pintura em (x, y), com as mesmas manchas do vizinho que o desenho mostra */
    function colorAt(m, x, y) {
        let c = null; for (const q of weights(m, x, y)) { const n = blotOf(q[0], x, y); if (q[0].mid) { if (q[0].n ? n < reach(q[1] * MIDW) && !c : 1 - n < reach(q[1] * 0.92) && !c) c = MIDCOL; if (n < reach(q[1] * 0.7)) c = q[0].color; } else if (n < reach(q[1])) c = q[0].color; } return c || colorOf(m);
    }
    let _t = null, _k = null;
    const cv = (c, w, h) => { c = c || document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };
    /* pinta por cima da cor do mapa, só no pedaço [ox, oy, w, h] (g já deslocado). A máscara usa coordenadas do mundo: blocos vizinhos emendam */
    function ground(g, m, ox, oy, w, h, patternOf) { mix(g, m, ox, oy, w, h, patternOf); if (hasRim(m)) rim(g, m, ox, oy, w, h); }
    function mix(g, m, ox, oy, w, h, patternOf) {
        const zs = zones(m); if (!zs.length) return; const W = m.width || 800, H = m.height || 600;
        const x0 = Math.floor(ox / STEP) - 1, y0 = Math.floor(oy / STEP) - 1, nx = Math.ceil((ox + w) / STEP) + 2 - x0, ny = Math.ceil((oy + h) / STEP) + 2 - y0, n = nx * ny;
        const lay = [], Q = 4, cx = Math.ceil(nx / Q) + 1, cy = Math.ceil(ny / Q) + 1; let plain = null;   // o peso muda devagar: conta a cada Q amostras e interpola
        const gx0 = Math.floor(x0 / Q) * Q, gy0 = Math.floor(y0 / Q) * Q, mx = cx + 1, my = cy + 1, G = zs.map(() => new Float32Array(mx * my)), any = zs.map(() => false);
        for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) for (const q of weights(m, clamp((gx0 + i * Q) * STEP, 0, W), clamp((gy0 + j * Q) * STEP, 0, H))) { const k = zs.indexOf(q[0]); G[k][j * mx + i] = q[1]; any[k] = true; }
        zs.forEach((z, k) => {
            if (!any[k]) return; const v = new Float32Array(n), c = G[k];
            for (let j = 0; j < ny; j++) { const fy = (y0 + j + 0.5 - gy0) / Q, b = Math.floor(fy), ty = fy - b; for (let i = 0; i < nx; i++) { const fx = (x0 + i + 0.5 - gx0) / Q, a = Math.floor(fx), tx = fx - a, p = b * mx + a; v[j * nx + i] = (c[p] * (1 - tx) + c[p + 1] * tx) * (1 - ty) + (c[p + mx] * (1 - tx) + c[p + mx + 1] * tx) * ty; } }
            let nz = z.n && z.n.f ? null : plain; if (!nz) { nz = new Float32Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!z.n || !z.n.f || v[j * nx + i] > 0) nz[j * nx + i] = blotOf(z, (x0 + i + 0.5) * STEP, (y0 + j + 0.5) * STEP); if (!z.n || !z.n.f) plain = nz; }
            if (z.mid) { lay.push(z.n ? { col: MIDCOL, v: v.map((q) => q * MIDW), o: 0, nz } : { col: MIDCOL, v: v.map((q) => q * 0.92), o: 0, nz, inv: 1 }, { col: z.color, v: v.map((q) => q * 0.7), o: 1, nz }); } else lay.push({ col: z.color, v, o: 1, nz });
        });
        if (!lay.length) return;
        _k = cv(_k, nx, ny); _t = cv(_t, w, h); const kg = _k.getContext('2d'), tg = _t.getContext('2d');
        lay.sort((a, b) => a.o - b.o).forEach((a) => {
            const id = kg.createImageData(nx, ny), d = id.data;
            for (let i = 0; i < n; i++) { const v = a.v[i]; if (v <= 0) continue; d[i * 4 + 3] = 255 * clamp(smooth(-NS, NS, reach(v) - (a.inv ? 1 - a.nz[i] : a.nz[i])) * 0.86 + v * 0.3, 0, 1); }   // manchas que crescem até se juntar, com um leve tom por baixo
            kg.putImageData(id, 0, 0);
            tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, w, h); tg.imageSmoothingEnabled = true;
            tg.translate(-ox, -oy); tg.drawImage(_k, x0 * STEP, y0 * STEP, nx * STEP, ny * STEP); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = patternOf(tg, 'grass', a.col); tg.fillRect(ox, oy, w, h);
            g.drawImage(_t, 0, 0, w, h, ox, oy, w, h);
        });
    }

    /* ============================ BEIRADA ============================
       Relevo baixo pintado no chão, no lugar das fileiras de pedra que fechavam os mapas (mapedge.js tira as pedras e marca m.c12 = 2): dunas na areia,
       montes de neve no gelo, cascalho na serra e no vulcão, capim alto no resto. Fica no cache do chão, não pesa ao andar, e some onde há passagem.
       Só depende de campos simples do mapa (c12, edges, cor, tamanho): o chão também é montado fora da página. */
    const RELIEF = { deserto: 'mound', canion: 'mound', litoral: 'mound', gelo: 'mound', serra: 'scree', vulcao: 'scree', fortaleza: 'scree', encosta: 'scree' };
    const MOUND = { gelo: ['255,255,255', '112,142,184'], canion: ['255,206,160', '92,34,14'], deserto: ['255,242,200', '122,84,36'], litoral: ['255,246,212', '118,92,48'] };
    const mixc = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k)), css = (c, a) => 'rgba(' + c.join() + ',' + a + ')';
    const _r = new WeakMap(), hasRim = (m) => !!m && m.c12 === 2;
    function rimList(m) {
        const W = m.width || 800, H = m.height || 600, key = W + 'x' + H + sig(m) + (m.c13 || '') + (m.edges || []).map((e) => e.d + e.a).join(), was = _r.get(m); if (was && was.key === key) return was.L;
        const L = [], own = biomeOf(m), seed = h2(W + (m.id || '').length * 7, H) * 90; let i = 0;
        ['n', 's', 'w', 'e'].forEach((d, q) => {
            const hz = d === 'n' || d === 's', len = hz ? W : H, gaps = (m.edges || []).filter((e) => e && e.d === d).map((e) => { const o = m.c13 && maps()[e.to]; if (!o) return e; const a = (e.a + e.b - e.ta - e.tb) / 2; return { a: Math.min(e.a, a), b: Math.max(e.b, a + (hz ? o.width || 800 : o.height || 600)) }; });   // mapas emendados (mapseam.js): onde o vizinho encosta não há beirada, o chão é um só
            for (let r = 0; r < 4; r++) for (let k = 0; k * 24 < len + 24; k++) {
                const s = k * 24 + (h2(k + q * 71, r + 3) - 0.5) * 20 + (r % 2) * 12, far = r * 19 + 4 + h2(k, r * 9 + q) * 12; let deep = 16 + 74 * vn(s / 96 + q * 31 + seed, 4.5);
                gaps.forEach((e) => { deep *= smooth(8, 90, Math.max(e.a - s, s - e.b)); }); if (far > deep) continue;
                const x = d === 'w' ? far : d === 'e' ? W - far : s, y = d === 'n' ? far + 8 : d === 's' ? H - far + 8 : s;
                const b = soilAt(m, x, y) || own; L.push({ x, y, k: i++, t: 1 - far / 95, b }); if (m.c13 && far > 12) L.push({ x: d === 'w' ? -x : d === 'e' ? 2 * W - x : x, y: d === 'n' ? 16 - y : d === 's' ? 2 * H + 16 - y : y, k: i++, t: 1 - far / 95, b });   // e o relevo segue do lado de fora, sem ser cortado na linha do mapa
            }
        });
        L.sort((a, b) => a.y - b.y); _r.set(m, { key, L }); return L;
    }
    function rim(g, m, ox, oy, w, h) {
        const base = rgb(colorOf(m)); g.lineCap = 'round';
        const L = rimList(m).filter((o) => o.x > ox - 70 && o.x < ox + w + 70 && o.y > oy - 40 && o.y < oy + h + 60);
        L.forEach((o) => { const c = MOUND[o.b] ? MOUND[o.b][1] : '14,18,10'; g.fillStyle = 'rgba(' + c + ',' + (0.09 * o.t + 0.02).toFixed(3) + ')'; g.beginPath(); g.ellipse(o.x, o.y - 4, 34, 22, 0, 0, 6.3); g.fill(); });
        L.forEach((o) => {
            const r = (n) => h2(o.k * 1.7 + n, n * 3.1 + 5), kind = RELIEF[o.b] || 'grass', x = o.x, y = o.y;
            if (kind === 'mound') {
                if (r(1) > 0.62) return; const c = MOUND[o.b], a = 30 + r(2) * 34, t = 11 + r(3) * 13, px = x + (r(4) - 0.6) * a * 0.5;
                const top = () => { g.beginPath(); g.moveTo(x - a, y); g.quadraticCurveTo(x - a * 0.45, y - t * 0.7, px, y - t); g.quadraticCurveTo(x + a * 0.5, y - t * 0.75, x + a, y); };
                top(); g.quadraticCurveTo(x, y + 6, x - a, y); let q = g.createLinearGradient(0, y - t, 0, y + 4); q.addColorStop(0, 'rgba(' + c[0] + ',0.62)'); q.addColorStop(1, 'rgba(' + c[0] + ',0.05)'); g.fillStyle = q; g.fill();
                g.beginPath(); g.moveTo(px, y - t); g.quadraticCurveTo(x + a * 0.5, y - t * 0.75, x + a, y); g.quadraticCurveTo(x + a * 0.4, y + 4, x + a * 0.1, y + 2); g.quadraticCurveTo(px + a * 0.22, y - t * 0.4, px, y - t); q = g.createLinearGradient(0, y - t, 0, y + 4); q.addColorStop(0, 'rgba(' + c[1] + ',0.34)'); q.addColorStop(1, 'rgba(' + c[1] + ',0.06)'); g.fillStyle = q; g.fill();
                top(); g.strokeStyle = 'rgba(' + c[1] + ',0.26)'; g.lineWidth = 1.6; g.stroke();
            } else if (kind === 'scree') {
                const n = 2 + Math.floor(r(1) * 4 * o.t + 0.5); for (let i = 0; i < n; i++) {
                    const sx = x + (r(i + 10) - 0.5) * 34, sy = y + (r(i + 20) - 0.5) * 20, s = 2.5 + r(i + 30) * r(i + 31) * 9, c = mixc(base, r(i + 40) > 0.5 ? [150, 146, 142] : [34, 30, 32], 0.4);
                    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(sx + 1.5, sy + s * 0.35, s * 1.1, s * 0.6, 0, 0, 6.3); g.fill();
                    g.fillStyle = css(c, 1); g.beginPath(); g.ellipse(sx, sy, s, s * 0.68, 0, 0, 6.3); g.fill(); g.fillStyle = css(mixc(c, [255, 255, 255], 0.3), 0.8); g.beginPath(); g.ellipse(sx - s * 0.25, sy - s * 0.25, s * 0.5, s * 0.28, 0, 0, 6.3); g.fill();
                }
            } else {
                const n = 7 + Math.floor(r(1) * 5); for (let i = 0; i < n; i++) {
                    const bx = x + (r(i + 10) - 0.5) * 30, by = y + (r(i + 20) - 0.5) * 12, l = 8 + r(i + 30) * 13 * (0.5 + 0.5 * o.t), c = i % 3 ? mixc(base, [10, 30, 8], 0.28 + r(i + 40) * 0.25) : mixc(base, [220, 235, 120], 0.24);
                    g.strokeStyle = css(c, 0.95); g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx, by - l * 0.6, bx + (r(i + 50) - 0.5) * 12, by - l); g.stroke();
                }
            }
        });
    }

    /* ============================ NEVE NAS ÁRVORES ============================ */
    const cold = (b) => (b === 'gelo' ? 1 : 0);
    /* 0 sem neve ... 3 carregada; cresce árvore por árvore conforme se chega perto do gelo */
    const _sn = new WeakMap(); let _snT = 0;   // perguntado por árvore e por quadro: a resposta vale por ~1 s
    function snow(m, o) {
        const now = performance.now(), c = _sn.get(o); if (c && c.m === m && c.x === o.x && c.y === o.y && now < c.t) return c.v;
        const v = snowAt(m, o); _sn.set(o, { m, x: o.x, y: o.y, v, t: now + 900 + (_snT = (_snT + 37) % 400) }); return v;
    }
    function snowAt(m, o) {
        if (off(m)) return m && m.c10x ? 0 : cold(m && biomeOf(m)) * 3; const x = o.x + (o.w || 76) / 2, y = o.y + (o.h || 96), own = cold(biomeOf(m)); let f = own;
        for (const q of weights(m, x, y)) f += (cold(q[0].bio) - own) * q[1];
        if (f <= 0.02) return 0; if (f >= 0.98) return 3; const on = (soilAt(m, x, y) || biomeOf(m)) === 'gelo';   // em cima da neve, a árvore sempre tem um pouco
        return clamp(Math.floor(f * 3.6 + (h2(x, y) - 0.5) * 1.5 + 0.15), on ? 1 : 0, 3);
    }

    /* ============================ VEGETAÇÃO E PEDRAS (dados do mapa) ============================ */
    const LOW = { flowers: 1, bush: 1, mushrooms: 1, bones: 1, stump: 1, reeds: 1 }, TALL = { palm: 1, cactus: 1, icespire: 1, deadtree: 1 }, TONE = { grey: 1, sand: 1, snow: 1, dark: 1, ash: 1, moss: 1 };
    const kindOf = (o) => (!o || o.active === false && o.type !== 'tree' ? null : o.type === 'tree' ? (o.tk === 'cherry' || o.tk === 'magic' ? null : 'tall') : o.type !== 'decor' ? null : TALL[o.kind] ? 'tall' : LOW[o.kind] ? 'low' : o.kind === 'boulder' && (!o.tone || TONE[o.tone]) ? 'rock' : null);
    const BAND = { '#3c4a2c': 1, '#3a302c': 1, '#cdb57a': 1, '#9a9a6e': 1, '#c9d8e5': 1, '#a89a70': 1, '#cfd8d0': 1 };   // faixas do maps3.js (encosta, rota, estepe, tundra)
    const dsz = (k) => root.Maps2.dsz(k), DECOR = () => root.CATALOG.DECOR, isCity = (id) => !!(root.Towns && Towns.H && Towns.H[id]);
    const roll = (o, k) => h2(Math.round(o.x) * 0.37 + k * 17.3, Math.round(o.y) * 0.53 + k * 5.1), pick = (L, r) => L[Math.min(L.length - 1, Math.floor(r * L.length))];
    /* a peça vira outra no mesmo lugar (mesmo id, mesma base no chão) */
    function become(o, what) {
        const cx = o.x + (o.w || 40) / 2, by = o.y + (o.h || 40), tk = what.slice(0, 2) === 't:' ? what.slice(2) : null, kind = tk ? null : what.replace(/^d:/, '');
        ['kind', 'tone', 'tk', 'hp', 'maxHp', 'v'].forEach((k) => { delete o[k]; });
        if (tk) { o.type = 'tree'; o.name = 'Oak Tree'; o.tk = tk; o.hp = o.maxHp = 3; o.w = 76; o.h = 96; } else { const s = dsz(kind); o.type = 'decor'; o.kind = kind; o.name = (DECOR()[kind] || {}).name || kind; o.w = s[0]; o.h = s[1]; }
        o.active = true; o.x = Math.round(cx - o.w / 2); o.y = Math.round(by - o.h); return o;
    }
    const hit = (a, b, p) => a.x - p < b.x + b.w && a.x + a.w + p > b.x && a.y - p < b.y + b.h && a.y + a.h + p > b.y;
    const boxOf = (o) => { let h = null; try { h = getHitbox(o); } catch (e) { } return h || { x: o.x, y: o.y, w: o.w || 30, h: o.h || 30 }; };
    function dress(id, m, todo) {   // todo = faixas ainda não feitas neste mapa
        const W = m.width || 800, H = m.height || 600, own = B[biomeOf(m)] || B.temperado, E = m.entities; let n = 0; if (!todo.length) return 0;
        const city = isCity(id), choose = (x, y, r) => B[soilAt(m, x, y, todo, (r - 0.5) * 0.12)] || null, low = (b) => (city ? b.low.filter((k) => k !== 'bones') : b.low);   // sem ossada no meio da cidade
        // faixas retas de "chão do vizinho" que atravessavam o mapa: a mistura do chão faz esse papel agora
        const wet = E.filter((o) => o && o.type === 'paint' && o.color === '#3498db');
        if (!city) { const before = E.length; for (let i = E.length - 1; i >= 0; i--) { const o = E[i]; if (o && o.type === 'paint' && BAND[(o.color || '').toLowerCase()] && !/^c7_/.test(o.id) && Math.min(o.w, o.h) >= 140  && !wet.some((q) => hit(o, q, 0) && q.w * q.h > 4e5) && todo.some((z) => (z.d === 'n' || z.d === 's' ? o.w >= W * 0.8 && (z.d === 'n' ? o.y < z.L * 0.7 : o.y + o.h > H - z.L * 0.7) : o.h >= H * 0.8 && (z.d === 'w' ? o.x < z.L * 0.7 : o.x + o.w > W - z.L * 0.7)))) E.splice(i, 1); } n += before - E.length; }
        const solidKind = (w) => w.slice(0, 2) === 't:' || !!(DECOR()[w.replace(/^d:/, '')] || {}).solid;
        const busy = E.filter((o) => o && o.type !== 'paint' && o.type !== 'ground_item'), roads = E.filter((o) => o && o.type === 'paint');
        const fits = (o, b, pad) => b.x > 4 && b.y > 4 && b.x + b.w < W - 4 && b.y + b.h < H - 4 && !busy.some((q) => q !== o && kindOf(q) !== 'low' && hit(b, boxOf(q), pad)) && !roads.some((q) => hit(b, q, 6));
        for (const o of E) {
            const k = kindOf(o); if (!k) continue; const x = o.x + (o.w || 40) / 2, y = o.y + (o.h || 40), to = choose(x, y, roll(o, 1)); if (!to) continue;
            if (k === 'rock') { if (o.tone !== to.tone) { o.tone = to.tone; n++; } continue; }
            const rim = x < 90 || y < 130 || x > W - 90 || y > H - 40; let what = k === 'low' ? pick(low(to), roll(o, 2)) : pick(to.tall, roll(o, 2));
            if (k === 'tall' && !rim && roll(o, 3) > to.d / Math.max(own.d, 0.01)) what = pick(low(to), roll(o, 4));   // o vizinho tem menos mata: a mata rareia
            if (k === 'low' && o.kind === what) continue; const was = Object.assign({}, o); become(o, what);
            if (!rim && solidKind(what) && !fits(o, boxOf(o), 2)) { Object.keys(o).forEach((q) => { delete o[q]; }); Object.assign(o, was); continue; }   // não cabe aqui (rua, casa...): fica como estava
            n++;
        }
        if (!city) {   // o vizinho tem mais mata, ou outras pedras: elas começam a aparecer aqui
            let seq = 1; const ids = new Set(E.map((o) => o && String(o.id))), nid = () => { let i; do { i = 'c10_' + id + '_' + (seq++); } while (ids.has(i)); ids.add(i); return i; };
            const keep = busy.filter((o) => o.type === 'portal' || o.type === 'npc' || o.type === 'enemy' || o.type === 'house').map((o) => ({ x: o.x, y: o.y, w: o.w || 30, h: o.h || 30 }));
            const gap = 74; for (let gy = 90; gy < H - 60; gy += gap) for (let gx = 70; gx < W - 70; gx += gap) {
                const x = gx + (h2(gx, gy) - 0.5) * gap * 0.8, y = gy + (h2(gy, gx + 3) - 0.5) * gap * 0.8, to = choose(x, y, h2(gx + 7, gy)); if (!to) continue;
                const r = h2(gx, gy + 11), tallP = Math.max(0, to.d - own.d) * 0.5, rockP = to.rocky && !own.rocky ? 0.14 : 0, lowP = 0.1;
                let what = null; if (r < tallP) what = pick(to.tall, h2(gx + 1, gy + 2)); else if (r < tallP + rockP) what = 'd:boulder'; else if (r < tallP + rockP + lowP) what = pick(low(to), h2(gx + 5, gy + 6)); if (!what) continue;
                const o = become({ id: nid(), x: x - 20, y: y - 40, w: 40, h: 40 }, what); if (what === 'd:boulder') o.tone = to.tone;
                const b = boxOf(o); if (!fits(o, b, solidKind(what) ? 22 : 6) || keep.some((q) => hit({ x: o.x, y: o.y, w: o.w, h: o.h }, q, 34)) || (solidKind(what) && (m.edges || []).some((e) => { const c = (e.a + e.b) / 2, hz = e.d === 'e' || e.d === 'w'; return (hz ? Math.abs(y - c) : Math.abs(x - c)) < 100 && (e.d === 'w' ? x : e.d === 'e' ? W - x : e.d === 'n' ? y : H - y) < 220; }))) continue;
                E.push(o); busy.push(o); n++;
            }
        }
        return n;
    }

    /* o que falta fazer em cada mapa: { id: [faixas] } */
    function pending(all) {
        const first = !Object.keys(all).some((k) => all[k] && (all[k].c10 || all[k].c10x)), r = {};
        Object.keys(all).forEach((id) => {
            const m = all[id]; if (!m || !Array.isArray(m.entities) || m.c10x || m.isHome) return; if (!m.id) m.id = id;
            const z = zones(m).filter((q) => !(m.c10 && m.c10.e && m.c10.e[q.k])); if (!z.length) return;
            r[id] = m.ed && (!first || m.c9 >= 2) ? [] : z;   // mapa editado (ou criado) no Dev depois da primeira vez, ou cidade editada depois de refeita (c9 = 2), é dele: só ganha a marca, nada muda de lugar
            r[id].all = z;
        });
        return r;
    }
    function apply(all) { world = all; try { return applyTo(all); } finally { world = null; } }
    function applyTo(all) {
        const P = pending(all), done = [];
        Object.keys(P).forEach((id) => { const m = all[id], snap = P[id].length ? JSON.stringify(m.entities) : null; try { const n = dress(id, m, P[id]); m.c10 = { v: VER, e: Object.assign({}, m.c10 && m.c10.e) }; P[id].all.forEach((z) => { m.c10.e[z.k] = 1; }); done.push({ id, n }); } catch (e) { console.error('[biomas] ' + id, e); if (snap) m.entities = JSON.parse(snap); } });
        return done;
    }
    let running = false;
    async function run() {
        if (running || typeof userRole === 'undefined' || userRole !== 'admin' || typeof gameMaps === 'undefined') return null; running = true;
        try {
            const ids = Object.keys(pending(gameMaps)); if (!ids.length) return []; const snap = {}; ids.forEach((id) => { snap[id] = JSON.stringify(gameMaps[id]); });
            const done = apply(gameMaps); if (!done.length) return done;
            let ok = false; try { ok = await saveDataLogic(true, true); } catch (e) { }
            if (ok !== true) { ids.forEach((id) => { gameMaps[id] = JSON.parse(snap[id]); }); console.warn('[biomas] o servidor não aceitou; os mapas ficaram como estavam'); return null; }
            try { buildDevEntityList(); updateUI(); } catch (e) { } try { ensurePlayerFree(); } catch (e) { }
            const n = done.filter((d) => d.n).length; if (n) try { setActionText('Transição de biomas pronta em ' + n + ' mapas', '#2ecc71'); } catch (e) { }
            return done;
        } finally { running = false; }
    }
    const PA = root.PackAuto; if (PA && PA.run && !PA.run._biomes) { const op = PA.run; PA.run = async function () {   // por último: a vegetação das cidades depende de como elas ficaram
        root._worldHold = (root._worldHold || 0) + 1;
        try { return await op.apply(this, arguments); } finally { try { await run(); } catch (e) { console.error('[biomas]', e); } finally { root._worldHold--; } }
    }; Object.assign(PA.run, op, { _biomes: true }); }

    /* a planta natural do lugar (mapedge.js) */
    const nativeAt = (m, x, y) => B[soilAt(m, x, y) || biomeOf(m)] || B.temperado;
    root.Biomes = { VER, B, biomeOf, zones, weights, ground, sig: groundSig, snow, become, nativeAt, colorAt, pending, apply, run };
})(window);
