/* MiniScape 2D — TRAJES do VIP e do Fundador (só visual: ataque, defesa e efeitos continuam vindo dos itens equipados).
   O servidor decide quem pode usar cada um (vippromo.js) e carimba look.of (traje) e look.bd (brasão do VIP ao lado do nome).
   PX.Outfit.apply(o, id): troca as opções do boneco (personOpts, pixelhook.js). PX.Outfit.draw(...): capa, golas, chapéus e coroas, chamado por pixelhum.js nas mesmas fases da raça draconiana.
   PX.Outfit.cloth(...): manta da montaria (Lord, Rei e Fundador), desenhada logo abaixo da sela por pets.js. */
(function (root) {
    'use strict';
    const PX = root.PX; if (!PX) return;
    const GOLD = ['#8a5a14', '#d8a634', '#fbe38a'], SILVER = ['#5d6a80', '#aebbd0', '#f0f5ff'];
    const T = {
        nobre: { cape: '#2f6fd0', trim: SILVER, gem: '#8fd0ff' },
        lord: { cape: '#a3213a', trim: GOLD, gem: '#ff6a5a', cloth: 1, set: { shirt: '#2b3358', pants: '#1f2238', armor: null, robe: false, helm: null } },
        rei: { cape: '#6a2fa8', trim: GOLD, gem: '#e0334a', fur: 1, cloth: 1, set: { helm: null } },
        founder: { cape: '#123a5c', trim: GOLD, gem: '#3fe0c0', cloth: 1, stars: 1, set: { shirt: '#eef2fa', pants: '#39506e', armor: '#e9eef8', robe: false, helm: null } }
    };
    const has = (id) => Object.prototype.hasOwnProperty.call(T, id);
    function apply(o, id) { if (!has(id)) return o; o.outfit = id; if (T[id].set) Object.assign(o, T[id].set); return o; }
    const hidesGear = (id) => has(id) && (id === 'lord' || id === 'founder') ? 2 : id === 'rei' ? 1 : 0;   // 2 = capacete e armadura; 1 = só o capacete

    function draw(B, o, view, x, y, hip, fase) {
        const d = T[o.outfit]; if (!d) return; const c = PX.ramp(d.cape), t = d.trim, f = o.frame | 0, sw = f === 1 ? 1 : f === 3 ? -1 : 0, set = (a, b, k) => B.set(x + a, y + b, k), row = (a, b, w, k) => B.rect(x + a, y + b, w, 1, k);
        const seat = o.sit === 2, len = seat ? 8 : Math.max(8, hip + 6 - (y + 9)), star = d.stars ? ['#ffffff', '#7ff0dc'] : null;   // comprimento da capa: até perto do tornozelo (anão tem pernas curtas)
        const hem = (j) => (d.fur ? (j === len - 1 ? '#c9c2b4' : '#f6f1e6') : t[1]);
        if (view === 'side') {
            if (fase === 0) for (let j = 0; j < len; j++) {   // capa caindo nas costas, abre com o passo
                const w = 3 + (j >> 2), l = 1 - Math.round((j / len) * (sw ? 2 : 1)), last = j >= len - (d.fur ? 2 : 1);
                for (let i = 0; i < w; i++) if (!(d.rag && last && i % 2)) set(l + i - (w - 3), 9 + j, last ? hem(j) : i === 0 ? c[3] : i === w - 1 ? c[1] : c[2]);
                if (star && !last && j % 3 === 1) set(l - (w - 3) + 1, 9 + j, star[(j / 3 | 0) % 2]);
            }
            if (fase === 1) {
                if (d.rag) { row(0, 7, 6, '#8f8070'); row(0, 8, 7, '#a89a88'); row(1, 9, 5, '#6a5c50'); set(1, 7, '#c4b8a6'); set(3, 8, '#c4b8a6'); set(5, 9, HB); set(5, 10, HB); set(4, 9, d.gem); }
                else if (d.fur) { row(1, 8, 5, '#f6f1e6'); row(1, 9, 5, '#dcd5c6'); set(2, 9, '#2a2230'); set(4, 8, '#2a2230'); set(6, 9, t[1]); }
                else if (o.outfit === 'nobre' || d.plain) { row(1, 8, 5, c[2]); set(1, 9, c[1]); set(5, 9, t[1]); set(5, 8, t[2]); }
                else if (o.outfit === 'lord') { row(2, 8, 4, c[2]); for (let j = 9; j < 15; j++) set(6, j, j & 1 ? t[1] : t[2]); row(2, 14, 5, t[1]); }
                else { row(2, 8, 4, t[1]); set(5, 10, d.gem); set(5, 11, d.gem); row(2, 14, 5, t[1]); }
            }
            if (fase === 2) head(B, o, d, 'side', set, row);
            if (fase === 3 && (o.outfit === 'lord' || o.outfit === 'founder')) { row(2, 8, 4, t[2]); row(2, 9, 4, t[1]); set(1, 9, t[0]); }   // ombreira por cima do braço
        } else {
            const back = view === 'back';
            if ((fase === 0 && !back) || (fase === 1 && back)) for (let j = 0; j < len; j++) {
                const w = back ? 10 + (j >> 2 > 1 ? 2 : 0) + (j > 10 ? 2 : 0) : 12 + (j > 5 ? 2 : 0), l = 4 - (w >> 1) + (j > len - 6 ? sw : 0), last = j >= len - (d.fur ? 2 : 1);
                for (let i = 0; i < w; i++) if (!(d.rag && (last || j === len - 2) && (i + (j & 1)) % 4 === (last ? 1 : 2))) set(l + i, (back ? 8 : 9) + j, last ? (d.fur && j === len - 2 && i % 4 === 1 ? '#2a2230' : hem(j)) : i === 0 ? c[3] : i >= w - 2 ? c[1] : (back && (i === 4 || i === w - 5) && j > 3) ? c[1] : c[2]);
                if (back && !last) { set(l, 8 + j, t[1]); set(l + w - 1, 8 + j, t[0]); }
                if (star && !last && back) { if (j % 4 === 2) set(l + 2 + (j * 3) % (w - 4), 8 + j, star[0]); if (j % 5 === 3) set(l + 2 + (j * 5) % (w - 4), 8 + j, star[1]); }
            }
            if (fase === 1 && back) emblem(o.outfit, d, set, row);
            if (fase === 1) {
                if (d.rag) { row(-1, 7, 10, '#8f8070'); row(-2, 8, 12, '#a89a88'); row(-2, 9, 12, '#6a5c50'); [[-1, 8], [1, 7], [3, 8], [6, 7], [8, 8]].forEach((p) => set(p[0], p[1], '#c4b8a6')); if (!back) { set(2, 9, HB); set(2, 10, HB); set(5, 9, HS); set(5, 10, HS); set(3, 9, d.gem); set(4, 9, '#d85a34'); } }
                else if (d.fur) { row(-1, 8, 10, '#f6f1e6'); row(-2, 9, 12, '#f6f1e6'); row(-2, 10, 12, '#dcd5c6'); [[-1, 9], [2, 8], [2, 10], [5, 9], [8, 8], [8, 10]].forEach((p) => set(p[0], p[1], '#2a2230')); if (!back) { row(3, 10, 2, t[1]); set(3, 11, d.gem); set(4, 11, d.gem); row(3, 12, 2, t[0]); } }
                else if (o.outfit === 'nobre' || d.plain) { row(-1, 8, 10, c[2]); row(-1, 9, 2, c[1]); row(7, 9, 2, c[1]); if (!back) { set(1, 9, t[1]); set(6, 9, t[1]); row(2, 10, 4, t[1]); set(3, 10, d.gem); set(4, 10, d.gem); } }
                else if (o.outfit === 'lord') { if (!back) { row(2, 8, 4, '#f3eee2'); row(3, 9, 2, '#d6cfc0'); for (let j = 10; j < 14; j++) { set(3, j, t[j & 1 ? 1 : 2]); set(4, j, t[0]); } set(1, 10, t[1]); set(6, 10, t[1]); row(0, 14, 8, t[1]); row(3, 14, 2, t[2]); } pads(t, set, row); }
                else { if (!back) { row(2, 9, 4, t[1]); set(3, 10, t[1]); set(4, 10, t[1]); set(3, 11, d.gem); set(4, 11, d.gem); set(3, 12, '#1e8f80'); set(4, 12, '#1e8f80'); row(0, 14, 8, t[1]); row(3, 14, 2, t[2]); } pads(t, set, row); }
            }
            if (fase === 2) head(B, o, d, view, set, row);
        }
    }
    function pads(t, set, row) { for (const s of [-3, 7]) { row(s, 8, 4, t[2]); row(s, 9, 4, t[1]); } set(-3, 10, t[0]); set(10, 10, t[0]); }
    function emblem(id, d, set, row) {   // desenho nas costas da capa
        const t = d.trim; if (d.art) { d.art.forEach((p) => set(p[0], 10 + p[1], p[2])); return; }
        if (id === 'nobre') { row(2, 13, 4, t[1]); row(2, 14, 4, t[2]); row(3, 15, 2, t[1]); }
        else if (id === 'lord') { [[3, 12], [4, 12], [2, 13], [5, 13], [3, 14], [4, 14], [3, 15], [4, 15], [2, 16], [5, 16]].forEach((p) => set(p[0], p[1], t[1])); set(3, 13, t[2]); set(4, 13, t[2]); }
        else if (id === 'rei') { set(1, 13, t[1]); set(3, 13, t[1]); set(4, 13, t[1]); set(6, 13, t[1]); row(1, 14, 6, t[1]); row(1, 15, 6, t[2]); set(3, 15, d.gem); set(4, 15, d.gem); }
        else { [[3, 11], [4, 11], [3, 12], [4, 12], [1, 13], [2, 13], [5, 13], [6, 13], [3, 13], [4, 13], [3, 14], [4, 14], [2, 15], [5, 15]].forEach((p) => set(p[0], p[1], t[1])); set(3, 13, t[2]); set(4, 13, t[2]); }
    }
    function head(B, o, d, view, set, row) {
        const t = d.trim, side = view === 'side', back = view === 'back'; if (d.plain) return;
        if (o.outfit === 'rei') {   // coroa alta com pedras e forro roxo
            row(0, 0, 8, t[0]); row(0, -1, 8, t[1]); row(1, -2, 6, '#7a3ac0'); row(2, -3, 4, '#9a5ae0');
            for (const i of [0, 3, 4, 7]) { set(i, -2, t[1]); set(i, -3, t[2]); } set(3, -4, t[2]); set(4, -4, t[2]); set(0, -4, t[2]); set(7, -4, t[2]); set(3, -5, d.gem); set(4, -5, d.gem);
            if (!back) { set(side ? 6 : 1, -1, '#3fa8ff'); set(side ? 4 : 3, -1, d.gem); set(side ? 3 : 4, -1, d.gem); set(side ? 1 : 6, -1, '#3fa8ff'); }
        } else if (o.outfit === 'lord') {   // gorro de veludo com aba dourada e pluma branca
            const c = PX.ramp(d.cape); row(-1, 0, 10, t[0]); row(-1, -1, 10, t[1]); row(0, -2, 8, c[2]); row(0, -3, 8, c[2]); row(1, -4, 6, c[3]); row(5, -2, 3, c[1]);
            const m = side ? [[1, -2], [0, -3], [-1, -4], [-2, -5], [-3, -5], [-4, -4], [0, -4], [-1, -5], [-2, -6], [-3, -6], [-5, -3]] : back ? [[1, -3], [0, -4], [-1, -5], [-2, -6], [-3, -6], [-1, -6], [0, -5]] : [[6, -3], [7, -4], [8, -5], [9, -6], [10, -6], [8, -6], [7, -5], [11, -5]];
            m.forEach((p, i) => set(p[0], p[1], i % 3 === 2 ? '#d5dbe8' : '#ffffff')); if (!back) set(side ? 2 : 6, -2, d.gem);
        } else if (o.outfit === 'founder') {   // coroa de louros de ouro com a estrela do Fundador
            if (side) { [[1, 3], [1, 1], [2, 0], [4, -1], [6, 0], [7, 1], [0, 2], [3, 0], [5, 0]].forEach((p, i) => set(p[0], p[1], t[i % 2 ? 1 : 2])); set(7, 0, d.gem); set(0, 4, t[1]); }
            else { [[-1, 3], [-1, 2], [0, 1], [-1, 0], [1, 0], [1, -1], [2, -1], [8, 3], [8, 2], [7, 1], [8, 0], [6, 0], [6, -1], [5, -1]].forEach((p, i) => set(p[0], p[1], t[i % 2 ? 1 : 2])); if (!back) { set(3, -1, d.gem); set(4, -1, d.gem); set(3, -2, '#ffffff'); set(4, -2, d.gem); set(2, -2, t[2]); set(5, -2, t[2]); set(3, -3, t[2]); set(4, -3, t[2]); } else { row(3, 0, 2, t[1]); set(2, 1, t[2]); set(5, 1, t[2]); } }
        }
    }

    /* manta da montaria: (sx, sy) = assento; um pixel de arte = 2 unidades do mundo */
    function cloth(ctx, sx, sy, view, flip, id) {
        const d = has(id) && T[id]; if (!d || !d.cloth) return; const v = view === 'side' ? 'side' : 'front';
        const cv = PX.cached('ofcloth|' + id + '|' + v, () => {
            const W = v === 'side' ? 16 : 18, H = 13, B = new PX.Buf(W, H), c = PX.ramp(d.cape), t = d.trim;
            for (let j = 0; j < 10; j++) for (let i = 1; i < W - 1; i++) {
                if (v === 'front' && j > 1 && i > 5 && i < W - 6) continue;   // frente e costas: cai dos dois lados
                const low = 9 - ((i >> 1) & 1); if (j > low) continue; B.set(i, j + 1, j === low ? t[2] : j === low - 1 ? t[1] : (i === 1 || i === W - 2) ? t[1] : j < 2 ? c[3] : i > W - 5 ? c[1] : c[2]);
            }
            if (v === 'side') { B.rect(6, 4, 4, 3, t[1]); B.rect(7, 4, 2, 2, d.gem); if (d.fur) for (let i = 2; i < W - 2; i++) B.set(i, 1, i % 3 ? '#f6f1e6' : '#2a2230'); if (d.stars) { B.set(4, 4, '#fff'); B.set(12, 5, '#fff'); B.set(3, 7, '#7ff0dc'); B.set(11, 3, '#7ff0dc'); } }
            B.outline(); return B.canvas();
        });
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(Math.round(sx), Math.round(sy)); if (v === 'side' && flip < 0) ctx.scale(-1, 1); ctx.drawImage(cv, -cv.width, -2, cv.width * 2, cv.height * 2); ctx.restore(); ctx.imageSmoothingEnabled = pre;
    }

    /* brasão ao lado do nome: n = escudo de prata, l = escudo de ouro com estrela, r = coroa */
    const BADGE = {
        n: ['.sssss.', 'sbbbbbs', 'sbwwwbs', 'sbwwwbs', 'sbbbbbs', '.sbbbs.', '..sss..'],
        l: ['.ggggg.', 'grrrrrg', 'grryrrg', 'gryyyrg', 'grryrrg', '.grrrg.', '..ggg..'],
        r: ['.......', 'y..y..y', 'yy.y.yy', 'yyyyyyy', 'ygrgbgy', 'yyyyyyy', 'ggggggg']
    }, BC = { s: '#c9d4e6', b: '#2f6fd0', w: '#f0f5ff', g: '#c08a24', r: '#a3213a', y: '#fbe38a' };
    function badge(ctx, x, y, k) {   // (x, y) = canto de cima; desenha 1,5 unidade por pixel e devolve a largura
        const m = Object.prototype.hasOwnProperty.call(BADGE, k) ? BADGE[k] : null; if (!m) return 0;
        const cv = PX.cached('ofbadge|' + k, () => { const B = new PX.Buf(9, 9); B.map(m, 1, 1, BC); B.outline(); return B.canvas(); });
        const pre = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, x, y, 13.5, 13.5); ctx.imageSmoothingEnabled = pre; return 13.5;
    }
    /* capa da guilda: a cor do pano do estandarte, a barra na cor mais usada do desenho e o desenho reduzido nas costas (8 x 10). b = estandarte (guildflag.js) */
    const flagIds = [];
    function flag(k, b) {
        const GF = root.GuildFlag; if (!GF || !b) return null; const id = 'gd_' + k + '_' + b.c + '_' + (b._h || (b._h = Art.hex ? [...b.d].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36) : '')); if (has(id)) return id;
        const cnt = {}, art = []; for (const c of b.d) if (c !== '.') cnt[c] = (cnt[c] || 0) + 1; const top = Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p]), col = (c) => GF.PAL[GF.KEYS.indexOf(c)];
        const r = PX.ramp(top.length ? col(top[0]) : '#d8a634');
        for (let y = 0; y < 9; y++) for (let x = 0; x < 8; x++) {   // cada ponto da capa = a cor mais comum de um bloco de 3 x 3 do pano
            const n = {}; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const c = b.d[(y * 3 + j + 1) * GF.W + x * 3 + i]; n[c] = (n[c] || 0) + 1; }
            const m = Object.keys(n).sort((p, q) => n[q] - n[p])[0]; if (m !== '.') art.push([x, y, col(m)]);
        }
        T[id] = { cape: GF.PAL[b.c], trim: [r[1], r[2], r[3]], gem: r[3], plain: 1, art }; flagIds.push(id); if (flagIds.length > 80) delete T[flagIds.shift()]; return id;
    }
    const IDS = Object.keys(T);
    /* capa da Horda (peça da invasão, horda.js): é um item e não um traje, por isso fica fora da lista. O desenho nas costas é a cara da horda */
    const HB = '#ece4c8', HS = '#c8b890', HK = '#3a1010', HE = '#ff8a2a';
    T.horda = { cape: '#b23c22', trim: ['#6a2010', '#8a2a16', '#d85a34'], gem: HE, rag: 1, plain: 1, art: [[-1, 0, HB], [0, 1, HB], [8, 0, HS], [7, 1, HS], [-1, 1, HB], [8, 1, HS], [2, 0, HB], [3, 0, HB], [4, 0, HB], [5, 0, HS], [1, 1, HB], [2, 1, HB], [3, 1, HB], [4, 1, HB], [5, 1, HB], [6, 1, HS], [0, 2, HB], [1, 2, HK], [2, 2, HE], [3, 2, HB], [4, 2, HB], [5, 2, HE], [6, 2, HK], [7, 2, HS], [1, 3, HB], [2, 3, HK], [3, 3, HB], [4, 3, HB], [5, 3, HK], [6, 3, HS], [2, 4, HB], [3, 4, HB], [4, 4, HB], [5, 4, HS], [2, 5, HB], [3, 5, HK], [4, 5, HB], [5, 5, HK]] };
    PX.Outfit = { flag, apply, draw, cloth, badge, has, hidesGear, ids: IDS };
})(typeof window !== 'undefined' ? window : globalThis);
