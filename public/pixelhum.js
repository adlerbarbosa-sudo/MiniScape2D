/* ============================================================
   MiniScape 2D - PIXEL ART: humanoides (jogador e NPCs)
   Quadro 44x52 px; pés em (FX,FY). Vistas: front / back / side (olhando p/ direita).
   Proporção ~1:3 (cabeça 8x8, tronco 8x7, pernas 7, botas 2).
   Quadros de andar: 0 parado, 1 passo, 2 parado, 3 outro passo. atk 0..1 = golpe.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M;
    const W = 54, H = 58, FX = 22, FY = 47;   // sobra à direita e embaixo: a ponta da arma no golpe não é cortada
    const X0 = 18, Y0 = 23;   // canto da cabeça
    const sin = Math.sin, cos = Math.cos, PI = Math.PI;

    /* ================= CABEÇA ================= */
    const HEAD_F = M(`
|..ssss..|
|.sSSSSs.|
|sSSSSSsk|
|sSSSSSsk|
|sSeSSesk|
|sSiSSisk|
|.sSSkSk.|
|..kssk..|`);
    const HEAD_FF = M(`
|..ssss..|
|.sSSSSs.|
|sSSSSSsk|
|sSSSSSsk|
|seeSSeek|
|sSiSSisk|
|.1SrrS1.|
|..kssk..|`);
    const HEAD_B = M(`
|..ssss..|
|.sSSSSs.|
|sSSSSSsk|
|sSSSSSsk|
|sSSSSSsk|
|sSSSSSsk|
|.sSSSsk.|
|..kssk..|`);
    const HEAD_S = M(`
|..ssss..|
|.sSSSSs.|
|sSSSSSSs|
|sSSSSSSs|
|sSSSSeSs|
|sSSSSiSs|
|.sSSSSkk|
|..ksssk.|`);
    /* ================= TRONCO / MEMBROS ================= */
    const TORSO_F = M(`
|.aCkkCa.|
|aCCccccA|
|aCcccccA|
|aCcccaaA|
|.aCccaa.|
|.vvyYvv.|
|.qppppq.|`);
    const TORSO_FF = M(`
|.aCkkCa.|
|aCCccccA|
|aCcccccA|
|.aCccaA.|
|.aCccaa.|
|.vvyYvv.|
|.qppppq.|`);
    const TORSO_B = M(`
|.aCCcca.|
|aCCccacA|
|aCcccacA|
|aCcccacA|
|.aCcaca.|
|.vvvvvv.|
|.qppppq.|`);
    const TORSO_S = M(`
|.Ckkc.|
|aCCcca|
|aCccca|
|aCccca|
|.Ccca.|
|.vvYv.|
|.ppqq.|`);
    const ARM_L = M(`
|.C|
|Cc|
|Cc|
|ac|
|Ss|
|sk|`);
    const ARM_R = M(`
|c.|
|ca|
|ca|
|aA|
|sk|
|kK|`);
    const LEG_L = M(`
|Ppq|
|Ppq|
|Ppq|
|ppq|
|ppq|
|ppq|
|pq.|`), LEG_R = M(`
|ppq|
|ppq|
|ppq|
|ppq|
|ppq|
|ppq|
|.pq|`);
    const BOOT_F = M(`
|lLlv|
|vvvV|`);
    const BOOT_S = M(`
|vlLl.|
|vvvvV|`);

    /* ================= CABELO (frente: 10 de largura, começa 1 px à esquerda; DY linhas acima) ================= */
    const HAIR_F = [
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|.ghhhhhhg.|
|.gh.hh.hg.|
|.g......g.|`),
        M(`
|...ghhg...|
|..gHhgHg..|
|.gHHhgHhg.|
|.ghhg.hhg.|
|.gh....hg.|
|.g......g.|`),
        M(`
|..H..H.h..|
|..hgHhghH.|
|.gHHHhhhg.|
|.gHhhhhhg.|
|.ghhhhhhg.|
|.gh.hh.hg.|
|.g......g.|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|ghhhhhhhhg|
|gh.hh.hhhg|
|gh......hg|
|.h......h.|
|.g......g.|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|ghhhhhhhhg|
|gh.h..h.hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.g......g.|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|ghhhhhhhhg|
|ghhhhhhhhg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.g......g.|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|.ghhhhhhg.|
|.ghh.hhhg.|
|.g......g.|`),
        M(`
|...ghhg...|
|...gHhg...|
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|.ghhhhhhg.|
|.gh.hh.hg.|
|.g......g.|`)
    ];
    const HAIR_F_DY = [2, 2, 3, 2, 2, 2, 2, 4];
    const HAIR_B = M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|.ghhhhhhg.|
|.ghhhhhhg.|
|.ghhhhhhg.|
|.ghhhhhhg.|
|..gghhgg..|`);
    const HAIR_B_LONG = M(`
|.ghhhhhhg.|
|.ghhhhhhg.|
|.ghhhhhhg.|
|.ghhhhhhg.|
|.ghhghhhg.|
|..gg.gg.g.|`);
    const TAIL_B = M(`
|gHg|
|ghg|
|ghg|
|ghg|
|.g.|`);
    const BUN = M(`
|.ghg.|
|gHhhg|
|ghhhg|
|.ggg.|`);
    const SPIKES_B = M(`
|..H..H.h..|
|..hgHhghH.|`);
    const HAIR_S = M(`
|...gghhg..|
|..ghHHHhg.|
|.ghHHhhhhg|
|.ghhhhhhhg|
|.ghhhhh...|
|.ghhh.....|
|.ghh......|
|..g.......|`);
    const HAIR_S_LONG = M(`
|.ghhh|
|.ghhh|
|.ghhg|
|.ghhg|
|.ghg.|
|..g..|`);
    const TAIL_S = M(`
|.gh|
|ghh|
|ghg|
|gh.|
|gh.|
|.g.|`);
    const BEARD_F = M(`
|g......g|
|gh.kk.hg|
|ghhhhhhg|
|.ghhhhg.|
|..ghhg..|`);
    const BEARD_S = M(`
|...g..|
|..ghhg|
|..ghhh|
|...ghg|`);

    /* ================= ARMADURA / CHAPÉUS (feitos na medida da cabeça 8x8) ================= */
    const PLATE_F = M(`
|MM....nn|
|Mm.MM.mn|
|.m.mm.n.|
|..mmmn..|`);
    const PLATE_B = M(`
|MM....nn|
|Mm....mn|
|..mmmn..|
|..mmmn..|`);
    const PLATE_S = M(`
|.MMm|
|.Mmn|
|..mn|`);
    const PAULD_L = M(`|MM|\n|mn|`), PAULD_R = M(`|mn|\n|nN|`);
    // elmos: 10 de largura, começam 1 px à esquerda e 2 acima da cabeça
    const HELM = {
        open: { f: M(`
|...nmmn...|
|..nMMmmn..|
|.nMMmmmmn.|
|.nmmmmmmn.|
|.NnnnnnnN.|
|.n......n.|
|.n......n.|`), s: M(`
|...nmmn...|
|..nMMmmn..|
|.nMMmmmmn.|
|.nmmmmmmmn|
|.Nnnnnnnnn|
|.nn.....n.|
|.n........|`), b: M(`
|...nmmn...|
|..nMMmmn..|
|.nMMmmmmn.|
|.nmmmmmmn.|
|.NnnnnnnN.|
|.nmmmmmmn.|
|.nmmmmmmn.|
|..nnnnnn..|`) },
        visor: { f: M(`
|...nmmn...|
|..nMMmmn..|
|.nMMmmmmn.|
|.nmmmmmmn.|
|.NnnnnnnN.|
|.nmmmmmmn.|
|.nzzzzzzn.|
|.nmmnmmmn.|
|..nmmmmn..|`), s: M(`
|...nmmn...|
|..nMMmmn..|
|.nMMmmmmn.|
|.nmmmmmmmn|
|.NnnnnnnnN|
|.nmmmmmMMn|
|.nmmmmzzzn|
|.nmmmmmnMn|
|..nmmmmnn.|`), b: M(`
|...nmmn...|
|..nMMmmn..|
|.nMMmmmmn.|
|.nmmmmmmn.|
|.NnnnnnnN.|
|.nmmmmmmn.|
|.nmmmmmmn.|
|.nmmmmmmn.|
|..nnnnnn..|`) }
    };
    const PLUME_F = M(`|.rR.|\n|..r.|`), PLUME_S = M(`|rR..|\n|.rr.|`);
    const HORNS_F = M(`
|w........w|
|ww......ww|
|.ww....ww.|`);
    const WINGS_F = M(`
|WW......WW|
|wWW....WWw|
|.wW....Ww.|`);
    const CROWN = M(`
|y..y..y.|
|yy.yY.yy|
|YyyrYyyy|
|uyyyyyyu|`);
    const WIZ = M(`
|......Cc..|
|.....Cca..|
|....Cca...|
|...CCca...|
|...Ccca...|
|..CCccaa..|
|..Cccca...|
|..yYyyyy..|
|aCCccccaaA|
|AAaaaaaaaA|`);
    const HOOD = M(`
|..accca...|
|.aCCCcca..|
|aCCcccccA.|
|aCc.....aA|
|ac......aA|
|a........A|
|a........A|`);
    const HOOD_B = M(`
|..accca...|
|.aCCCcca..|
|aCCcccccA.|
|aCcccccccA|
|aCcccccccA|
|aCcccccccA|
|.accccccA.|
|..aaaaaa..|`);
    const CAP = M(`
|..accca...|
|.aCCcccA..|
|aCCcccccA.|
|AaaaaaaaA.|
|AAAAAAAAAA|`);
    const STRAW = M(`
|...lLll...|
|..lLLlllv.|
|..lrrrrrv.|
|LLLLLlllvv|
|.vvvvvvvv.|`);
    const MITRE = M(`
|..wy.yw..|
|.wwy.ywW.|
|.wWyyywW.|
|.wWwywwW.|
|.yyyyyyy.|`);
    const CHEF = M(`
|.wWWWWw.|
|wWWWWWWw|
|.wwwwww.|
|.wwwwww.|`);
    const SHIELD_ROUND = M(`
|.nmmmn.|
|nMMmmmn|
|nMmyYmn|
|nmmyymN|
|nmmmmmN|
|.nNNNN.|`);
    const SHIELD_HEATER = M(`
|nmmmmmn|
|nMMrrmn|
|nMrrrmn|
|nrrrrrN|
|.nmrrN.|
|..nmN..|`);
    const SHIELD_BOOK = M(`
|.nmmmm.|
|nMyyymW|
|nMyWymW|
|nMyyymW|
|nmmmmmW|
|.NNNNN.|`);
    const SHIELD_SIDE = M(`
|nm|
|Mm|
|Mm|
|mN|
|nN|`);
    const SHIELD_EDGE = M(`
|nMm.|
|nMyN|
|mMyN|
|mMyN|
|mMyN|
|nmmN|
|.nN.|`);   // escudo de lado, seguro à frente do corpo
    /* ================= ARMAS (raster por linhas: nítido em qualquer ângulo) ================= */
    function seg(B, x0, y0, dx, dy, a0, a1, col) { B.line(x0 + dx * a0, y0 + dy * a0, x0 + dx * a1, y0 + dy * a1, col); }
    const WCOL = { wood: ['#4a2c16', '#7a4e2a', '#a8743a'], leather: ['#3a2216', '#5c3a22', '#8a5a34'] };
    function weapon(B, kind, hx, hy, a, col, t, fm) {
        const dx = sin(a), dy = -cos(a), nx = cos(a), ny = sin(a);
        const mr = PX.ramp(col || '#b9c2cc'), lr = WCOL.leather, wr = WCOL.wood;
        const at = (k, o) => [hx + dx * k + nx * (o || 0), hy + dy * k + ny * (o || 0)];
        const L = (k0, k1, c, o) => { const p0 = at(k0, o), p1 = at(k1, o); B.line(p0[0], p0[1], p1[0], p1[1], c); };
        if (kind === 'bow') {   // formas do Mímico: w_long, w_recurve, w_dragon, w_elven (mesmas de art.js)
            const BP = { std: [7, 2.4, 0, null, null], w_long: [9, 2.0, 0, '#8b5a2b', '#d8c090'], w_recurve: [7, 2.8, 1.6, '#6b3f1e', '#e8b93c'], w_dragon: [8, 2.8, 1.6, '#8e1b22', '#e8b93c'], w_elven: [8, 2.6, 1.3, '#dcc690', '#e8b93c'] };
            const P = BP[fm] || BP.std, h = P[0], br = PX.ramp(col || P[3] || '#7a4e2a'), tip = P[4], grip = fm === 'w_dragon' ? '#3a1f1a' : fm === 'w_elven' ? '#4f6b3a' : lr[2];
            const bend = (i) => { const u = i / h; let k = P[1] * (1 - u * u); if (P[2] && Math.abs(i) >= h - 2) k -= P[2] * (Math.abs(i) - (h - 3)) / 2; return k; };
            const s0 = at(bend(-h) + 0.5, -h), s1 = at(bend(h) + 0.5, h); B.line(s0[0], s0[1], s1[0], s1[1], fm === 'w_elven' ? '#f4f0d8' : '#e8e2d0');
            for (let i = -h; i <= h; i++) { const p = at(bend(i) + 0.5, i), ai = Math.abs(i); B.set(Math.round(p[0]), Math.round(p[1]), ai < 2 ? grip : tip && ai >= h - 1 ? tip : ai > h - 3 ? br[0] : ai % 3 === 0 ? br[2] : br[1]); if (ai > 1 && ai < h - 1) { const q = at(bend(i) - 0.5, i); B.set(Math.round(q[0]), Math.round(q[1]), br[0]); } }
            if (fm === 'w_dragon') for (const i of [-5, -3, 3, 5]) { const p = at(bend(i) + 1.6, i); B.set(Math.round(p[0]), Math.round(p[1]), '#e8b93c'); }
            if (fm === 'w_elven') for (const i of [-4, 4]) { const p = at(bend(i) + 1.4, i); B.set(Math.round(p[0]), Math.round(p[1]), '#7dffb0'); }
            if (fm === 'w_elven' || fm === 'w_dragon') { const p = at(bend(0) + 1.4, 0); B.set(Math.round(p[0]), Math.round(p[1]), fm === 'w_elven' ? '#7dffb0' : '#ff8a3a'); }
            return;
        }
        if (kind === 'staff') { L(-4, 12, wr[1]); L(-4, 12, wr[0], 1); const p = at(14); p[0] = Math.max(3, Math.min(W - 4, p[0])); B.disc(p[0], p[1], 2.2, 2.2, mr[1]); B.disc(p[0] - 0.4, p[1] - 0.4, 1.5, 1.5, mr[3]); B.set(Math.round(p[0] - 1), Math.round(p[1] - 1), '#ffffff'); return; }
        if (kind === 'spear') { L(-6, 14, wr[1]); const p = at(15); B.line(p[0] - nx, p[1] - ny, p[0] + nx, p[1] + ny, mr[1]); L(15, 18, mr[3]); L(16, 17, mr[2], 1); return; }
        if (kind === 'rod') { L(-3, 15, wr[1]); L(-3, 2, lr[0]); return; }
        if (kind === 'net') { L(-3, 5, wr[1]); const p = at(8.5); for (let i = 0; i < 20; i++) { const th = i / 20 * 2 * PI; B.set(Math.round(p[0] + cos(th) * 3.2), Math.round(p[1] + sin(th) * 3.2), '#d8cfb0'); } B.set(Math.round(p[0]), Math.round(p[1]), '#b8ad8c'); return; }
        if (kind === 'horda') {   // machado da horda: lâmina dupla, brasa no meio e ponta de osso
            L(-4, 12, wr[1]); L(-4, 12, wr[0], -1); L(-1, 1, '#b23c22'); for (const s of [-1, 1]) { const o = s < 0 ? -1 : 0; for (let i = 1; i <= 4; i++) { const h = i < 2 ? 1 : i < 4 ? 2 : 3; L(10 - h, 10 + h, i > 3 ? mr[3] : i > 2 ? mr[2] : mr[1], s * i + o); } }
            const e = at(10, -0.5); B.set(Math.round(e[0]), Math.round(e[1]), '#ff8a2a'); L(13, 15, '#ece4c8'); return;
        }
        if (kind === 'axe') { L(-2, 10, wr[1]); L(-2, 10, wr[0], -1); for (let k = 7; k <= 10; k++) { L(k, k, mr[2], 1); L(k, k, mr[2], 2); L(k, k, k < 9 ? mr[3] : mr[1], 3); } return; }
        if (kind === 'pickaxe') { L(-2, 10, wr[1]); for (let o = -4; o <= 4; o++) { const k = 10 - Math.abs(o) * 0.45; const p = at(k, o); B.set(Math.round(p[0]), Math.round(p[1]), Math.abs(o) > 2 ? mr[1] : mr[2]); } const tp = at(10, 0); B.set(Math.round(tp[0]), Math.round(tp[1]), mr[3]); return; }
        if (kind === 'hammer') { L(-2, 8, wr[1]); for (let o = -2; o <= 2; o++) L(8, 11, o < 0 ? mr[3] : mr[1], o); return; }
        if (kind === 'mace') { L(-2, 8, wr[1]); const p = at(10); B.disc(p[0], p[1], 2.4, 2.4, mr[1]); B.disc(p[0] - 0.5, p[1] - 0.5, 1.4, 1.4, mr[3]); [[0, -3], [3, 0], [0, 3], [-3, 0]].forEach(q => B.set(Math.round(p[0] + q[0]), Math.round(p[1] + q[1]), mr[0])); return; }
        // espadas
        const len = kind === 'dagger' ? 5 : kind === 'great' ? 15 : kind === 'long' ? 12 : 10;
        L(-2, 1, lr[1]); const pm = at(-2); B.set(Math.round(pm[0]), Math.round(pm[1]), '#d8a634');
        const g0 = at(1.5, -2.5), g1 = at(1.5, 2.5); B.line(g0[0], g0[1], g1[0], g1[1], kind === 'great' ? mr[1] : '#c08a2a');
        L(2.5, 2.5 + len, mr[3], 0); L(2.5, 1.5 + len, mr[1], 1);
        if (kind === 'curved') { const tp = at(2.5 + len, 1); B.set(Math.round(tp[0]), Math.round(tp[1]), mr[2]); }
        const tp = at(3 + len); B.set(Math.round(tp[0]), Math.round(tp[1]), mr[2]);
    }

    function wkind(wp) {
        if (!wp) return null; const n = String(wp.name || '').toLowerCase();
        if (wp.name === 'Machado da Horda') return 'horda'; if (wp.tool === 'ranged') return 'bow'; if (wp.tool === 'magic') return 'staff'; if (wp.tool === 'axe') return 'axe'; if (wp.tool === 'pickaxe') return 'pickaxe'; if (wp.tool === 'net') return 'net'; if (wp.tool === 'rod') return 'rod';
        if (/dagger|knife|shiv|dirk/.test(n)) return 'dagger'; if (/mace|club|hammer|flail|maul/.test(n)) return 'mace'; if (/^machado/.test(n)) return 'axe'; if (/^presa|scimitar|sabre|saber|katana|cutlass|curved/.test(n)) return 'curved'; if (/great|claymore|2h|zweih|executioner/.test(n)) return 'great';
        if (/steel|mithril|gold|dragon|bone|lich|long/.test(n)) return 'long';
        return 'short';
    }
    PX.wkind = wkind;

    const RIBS_F = M(`
|...KK...|
|.K.ss.K.|
|.KK..KK.|
|..K..K..|`), RIBS_B = M(`
|........|
|...KK...|
|.KK.KKK.|
|...KK...|`);
    function faceFront(B, o, x, y, P) {
        if (o.face === 'skull') { const g = o.glow || '#ff3a3a'; [[1, 4], [2, 4], [5, 4], [6, 4], [1, 5], [6, 5]].forEach(q => B.set(x + q[0], y + q[1], P.e)); B.set(x + 2, y + 5, g); B.set(x + 5, y + 5, g); B.set(x + 3, y + 6, P.K); B.set(x + 4, y + 6, P.K); [2, 3, 4, 5].forEach(i => B.set(x + i, y + 7, i & 1 ? P.e : P.S)); }
        else if (o.face === 'glow') { for (let j = 2; j < 8; j++) for (let i = 0; i < 8; i++) if (B.get(x + i, y + j)) B.set(x + i, y + j, j < 4 ? '#0e0a14' : '#17121f'); const g = o.glow || '#a24af0'; B.set(x + 2, y + 5, g); B.set(x + 5, y + 5, g); B.set(x + 2, y + 4, PX.mix(g, '#ffffff', 0.5)); B.set(x + 5, y + 4, PX.mix(g, '#ffffff', 0.5)); }
        else if (o.face === 'goblin') { B.set(x + 2, y + 4, '#ffe75a'); B.set(x + 2, y + 5, '#b3131b'); B.set(x + 5, y + 4, '#ffe75a'); B.set(x + 5, y + 5, '#b3131b'); B.set(x + 3, y + 6, P.w); B.set(x + 4, y + 6, P.e); B.set(x + 5, y + 6, P.w); }
    }
    function faceSide(B, o, x, y, P) {
        if (o.face === 'skull') { B.set(x + 5, y + 4, P.e); B.set(x + 6, y + 4, P.e); B.set(x + 5, y + 5, P.e); B.set(x + 6, y + 5, o.glow || '#ff3a3a'); B.set(x + 8, y + 5, null); B.set(x + 6, y + 6, P.e); B.set(x + 7, y + 6, P.S); }
        else if (o.face === 'glow') { for (let j = 2; j < 8; j++) for (let i = 3; i < 9; i++) if (B.get(x + i, y + j)) B.set(x + i, y + j, '#17121f'); B.set(x + 6, y + 5, o.glow || '#a24af0'); B.set(x + 6, y + 4, PX.mix(o.glow || '#a24af0', '#ffffff', 0.5)); }
        else if (o.face === 'goblin') { B.set(x + 5, y + 4, '#ffe75a'); B.set(x + 6, y + 4, '#b3131b'); B.set(x + 8, y + 5, P.s); B.set(x + 9, y + 5, P.k); B.set(x + 7, y + 6, P.w); }
    }

    /* ================= BRUTAMONTES (orc/troll monstro: pele à mostra, couro e pele de bicho, sem metal) ================= */
    const FUR_PAD = M(`
|.jJj.|
|jJJjx|
|xjjxX|
|.XxX.|`);
    const LOIN_F = M(`
|vvyvvv|
|.jJjx.|
|.jjxx.|
|.x.xX.|`);
    const LOIN_B = M(`
|vvvvvv|
|.jjjx.|
|.jjxx.|
|.xX.x.|`);
    function bruteFront(B, o, x, y, P, PF, back, la) {
        if (!back) { B.set(x + 2, y + 11, P.k); B.set(x + 5, y + 11, P.k); B.set(x + 3, y + 12, P.k); B.set(x + 4, y + 12, P.k); B.set(x + 2, y + 10, P.S); }   // peitoral
        // correia de couro em diagonal
        for (let i = 0; i < 5; i++) { const xx = back ? x + 6 - i : x + 1 + i; B.set(xx, y + 9 + i, P.v); }
        B.map(back ? LOIN_B : LOIN_F, x + 1, y + 13, PF);   // tanga de pele no lugar do cinto
    }
    function bruteHead(B, o, x, y, P, view) {
        const ey = o.iris || '#ffcc33';
        if (view === 'back') { for (let j = -1; j < 4; j++) B.set(x + 3 + (j & 1), y + j, P.g); return; }
        if (view === 'side') {
            for (let j = -1; j < 3; j++) B.set(x + 3, y + j, P.g);   // moicano
            B.set(x + 5, y + 3, P.K); B.set(x + 6, y + 3, P.K);   // sobrancelha pesada
            B.set(x + 6, y + 4, ey); B.set(x + 5, y + 4, P.k);
            B.set(x + 7, y + 6, P.W); B.set(x + 7, y + 5, P.w);   // presa
            return;
        }
        for (let j = -1; j < 3; j++) { B.set(x + 3, y + j, P.g); B.set(x + 4, y + j, P.h); }   // moicano
        B.set(x + 1, y + 3, P.K); B.set(x + 2, y + 3, P.K); B.set(x + 5, y + 3, P.K); B.set(x + 6, y + 3, P.K);   // testa franzida
        B.set(x + 2, y + 4, ey); B.set(x + 5, y + 4, ey);
        B.set(x + 2, y + 6, P.W); B.set(x + 5, y + 6, P.W); B.set(x + 3, y + 6, P.K); B.set(x + 4, y + 6, P.K);   // presas e boca
    }

    /* ================= CORPO DE GENTE: jogador e moradores (build). Os monstros de duas pernas (buildMob) seguem com as peças de cima =================
       Homem: ombro largo, peito em V, perna comprida e braço solto do corpo. Mulher: ombro estreito, cintura fina, saiote ou saia abrindo no quadril.
       Criança (o.kid): corpo reto e perna curta. A cabeça (8x8), o ombro (y + 9) e a mão (y + 14) ficam no lugar de sempre: chapéu, escudo, arma e capa encaixam sem ajuste.
       A mulher e a criança têm os braços 1 px mais para dentro (nar). */
    const LEGS = { human: 9, elf: 10, orc: 9, dwarf: 5 }, OLDLEG = (r) => (r === 'dwarf' ? 4 : 7);   // montado e sentado usam a perna antiga, para casar com a sela e com o banco
    const legsOf = (o) => (o.mini ? 3 : o.mnt || o.sit ? OLDLEG(o.race) : (LEGS[o.race] || 9) - (o.kid ? 3 : 0));
    const grow = (o) => legsOf(o) - OLDLEG(o.race);   // px de arte que o boneco ficou mais alto (nome, asas, itens Mímicos)
    /* rosto: olho de duas linhas, bochecha e boca pequena; nada de sobrancelha colada no olho, que lê como bravo.
       'a' = olho grande com o branco do lado de fora; 'b' = olho simples. Troca em PX.Hum.style.face */
    const HEAD_N = {
        a: { f: M(`
|..ssss..|
|.sSSSSs.|
|sSSSSSSk|
|sSSSSSSk|
|s2ESSE2k|
|swiSSiwk|
|.1SmmS1.|
|..kssk..|`), s: M(`
|..ssss...|
|.sSSSSs..|
|sSSSSSSs.|
|sSSSSSSs.|
|sSSSS2ES.|
|sSSSSwiSs|
|.sSS1mS..|
|...kssk..|`) },
        b: { f: M(`
|..ssss..|
|.sSSSSs.|
|sSSSSSSk|
|sSSSSSSk|
|sSESSESk|
|sSiSSiSk|
|.1SmmS1.|
|..kssk..|`), s: M(`
|..ssss...|
|.sSSSSs..|
|sSSSSSSs.|
|sSSSSSSs.|
|sSSSSSES.|
|sSSSSSiSs|
|.sSS1mS..|
|...kssk..|`) }
    };
    const HAIR_SN = M(`
|...gghhg..|
|..ghHHHhg.|
|.ghHHhhhhg|
|.ghhhhhhhg|
|.ghhhhhhg.|
|.ghhhh.g..|
|.ghh......|
|.ghh......|
|..g.......|`);
    const BODY_M = {
        f: M(`
|aCCkkCca|
|CCCccccA|
|aCcccccA|
|.CCccaA.|
|.aCccaA.|
|.vvyYvv.|
|.pppppq.|`), b: M(`
|aCCcccca|
|CCCccccA|
|aCcaaccA|
|.CcaccA.|
|.aCccaA.|
|.vvvvvv.|
|.pppppq.|`), s: M(`
|.Ckkcc|
|aCCccA|
|aCcccA|
|aCccaA|
|.CccA.|
|.vvYv.|
|.ppqq.|`) }, BODY_W = {
        f: M(`
|..CkkC..|
|.aCCcca.|
|.CCcccA.|
|..CccA..|
|..accA..|
|..vyYv..|
|.CCcccA.|`), b: M(`
|..CccC..|
|.aCccca.|
|.CCcccA.|
|..CacA..|
|..accA..|
|..vvvv..|
|.CCcccA.|`), s: M(`
|..Ckc.|
|.aCCca|
|.aCccA|
|..Cca.|
|..aca.|
|..vYv.|
|.CCcA.|`) }, BODY_K = {
        f: M(`
|..CkkC..|
|.aCcccA.|
|.aCcccA.|
|.aCcccA.|
|.aCcccA.|
|.vvyYvv.|
|.pppppq.|`), b: M(`
|..CccC..|
|.aCcccA.|
|.aCcccA.|
|.aCcccA.|
|.aCcccA.|
|.vvvvvv.|
|.pppppq.|`), s: M(`
|..Ckc.|
|.aCca.|
|.aCca.|
|.aCca.|
|.aCca.|
|.vvYv.|
|.ppqq.|`) };
    // braço solto: sai do ombro, abre no cotovelo e volta com a mão perto do quadril
    const SLEEVE_L = M(`
|..C|
|.CC|
|Cc.|
|Cc.|
|aA.|
|.Ss|
|.sk|`), SLEEVE_R = M(`
|c..|
|ca.|
|.ca|
|.ca|
|.aA|
|sk.|
|kk.|`), SLIM_L = M(`
|..C|
|.Cc|
|Cc.|
|Ca.|
|.Cc|
|.Ss|
|..k|`), SLIM_R = M(`
|c..|
|ca.|
|.ca|
|.aA|
|ca.|
|sk.|
|k..|`);
    // couraça na medida de cada corpo; a barra de placas cobre o quadril
    const CUIR_M = {
        f: M(`
|nM....mN|
|MMMmmmnN|
|mMmMnmnN|
|.MMmmnN.|
|.nmmmnN.|
|........|
|.MmNmnN.|
|.nn..nN.|`), b: M(`
|nM....mN|
|MMmmmnnN|
|mMmnmmnN|
|.MmnmnN.|
|.nmnmnN.|
|........|
|.MmNmnN.|
|.nn..nN.|`), s: M(`
|.Mm..n|
|mMMmmN|
|nMmmmN|
|nMmmnN|
|.mmnN.|
|......|
|.MmnN.|
|.nn.N.|`) }, CUIR_W = {
        f: M(`
|..M..n..|
|.MMmmnn.|
|.mMmmnN.|
|..MmnN..|
|..mmnN..|`), b: M(`
|..M..n..|
|.MMmmnn.|
|.mMnmnN.|
|..MnmN..|
|..mnmN..|`), s: M(`
|..M.n.|
|.nMMmn|
|.nMmmN|
|..MmN.|
|..mmN.|`) };
    const PAUL_M = [M(`|MMm|\n|mmn|`), M(`|mmn|\n|nnN|`)], PAUL_W = [M(`|Mm|\n|mn|`), M(`|mn|\n|nN|`)];
    /* saia: sai da cintura e abre até a barra. j0 = primeira linha, n = linhas, w0/w1 = largura no alto e na barra, cx = meio, sw = balanço */
    function skirt(B, cx, j0, n, w0, w1, sw, C, hem, back) {
        for (let j = 0; j < n; j++) {
            const q = n > 1 ? j / (n - 1) : 1, w = w0 + 2 * Math.round((w1 - w0) / 2 * Math.pow(q, 0.8)), l = Math.round(cx - w / 2 + sw * q * q);
            for (let i = 0; i < w; i++) {
                const u = w > 1 ? i / (w - 1) : 0; let c = i === 0 ? C[1] : i === w - 1 ? C[0] : i === 1 && w > 6 && j < n * 0.75 ? C[3] : u > 0.72 ? C[1] : C[2];
                if (j > 0 && w > 5 && (i === Math.round(w * 0.34) || i === Math.round(w * 0.66))) c = C[1];   // pregas
                if (j === n - 1) c = hem ? (u > 0.7 ? hem[1] : hem[2]) : (u > 0.6 ? C[0] : C[1]);
                B.set(l + i, j0 + j, c);
            }
        }
    }
    /* cabelo feminino: moldura do rosto e mechas que caem na frente do peito (y - 2 em diante, 10 de largura) */
    const HAIR_WF = [
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhhhhhhg|
|gh.hhh..hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.hg....gh.|`),
        M(`
|...ghhg...|
|..gHhgHg..|
|.gHHhgHhg.|
|gHhhg.ghhg|
|gh.....ghg|
|gh......hg|
|gh......hg|
|gh......hg|
|.gh....hg.|
|..g....g..|`),
        M(`
|..H..H.h..|
|..hgHhghH.|
|.gHHHhhhg.|
|gHhhhhhhhg|
|hh.hh.h.hh|
|gh......hg|
|h........h|
|gh......hg|
|h........h|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhhhhhhg|
|gh.hh.hhhg|
|Hh......hg|
|gh......gh|
|Hh......hg|
|gh......gh|
|.hg....gh.|
|..h....h..|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhg.ghhg|
|gHh....hhg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.gh....hg.|
|..Hh..hg..|
|..gh..hg..|
|..g....g..|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhhhhhhg|
|ghhhhhhhhg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.gh....hg.|
|..Hh..hg..|
|..gh..hg..|
|..g....g..|`),
        M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhhhhhhg|
|gh.hhhh.hg|
|h........h|
|g........g|`),
        M(`
|...ghhg...|
|..gHhHhg..|
|...gggg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhhhhhhg|
|gh..hh..hg|
|h........h|
|g........g|`)
    ];
    // cabelo comprido de homem: vai para trás do pescoço, com o queixo e a orelha à mostra
    const HAIR_ML = { 4: M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhg.ghhg|
|gh......hg|
|g........g|
|g........g|
|g........g|
|gh......hg|
|.gh....hg.|`), 5: M(`
|...ghhg...|
|..gHHhhg..|
|.gHHhhhhg.|
|gHhhhhhhhg|
|ghh.hh.hhg|
|g........g|
|g........g|
|g........g|
|gh......hg|
|.gh....hg.|`) };
    const HAIR_WF_DY = [2, 2, 3, 2, 2, 2, 2, 5];
    // o que aparece por baixo do chapéu, do capuz e do elmo (a partir de y + 3)
    const UNDER_F = M(`
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.gh....hg.|`), UNDER_FL = M(`
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|gh......hg|
|.gh....hg.|
|..Hh..hg..|
|..g....g..|`);
    const NAPE = M(`
|.ghhhhhhg.|
|.ghhhhhhg.|
|.gghhhhgg.|
|..gghhgg..|`), BOB_B = M(`
|gHhhhhhhhg|
|gHhhhhhhhg|
|ghhhhhhhhg|
|ghhhhhhhhg|
|.ghhghhhg.|
|..gg..gg..|`), LONG_B = M(`
|gHhhhhhhhg|
|gHhhhhhhhg|
|ghhhhhhhhg|
|gHhhghhhhg|
|gHhhghhhhg|
|ghhhghhghg|
|.Hhhghhgg.|
|.ghhghhgg.|
|..hhghhg..|
|..ghghgg..|
|...hhhg...|
|....gg....|`), TAIL_WB = M(`
|.yy.|
|gHhg|
|gHhg|
|ghhg|
|ghhg|
|gHhg|
|.hhg|
|.hg.|
|.g..|`);
    const BOB_S = M(`
|ghhh..|
|ghhhg.|
|ghhhg.|
|ghhg..|
|.gg...|`), LONG_S = M(`
|ghHhh.|
|ghHhg.|
|ghHhg.|
|gHhhg.|
|gHhhg.|
|ghhhg.|
|gHhg..|
|ghhg..|
|ghhg..|
|.hhg..|
|.hg...|
|.g....|`), TAIL_WS = M(`
|..yh|
|ghHh|
|gHhg|
|ghhg|
|ghg.|
|ghg.|
|.hg.|
|.g..|`), WAVE_S = M(`
|ghHhh.|
|gHhhg.|
|ghhhg.|
|.ghhg.|
|ghhg..|
|.gg...|`);
    const VEIL_F = M(`
|...wWWw...|
|..wWWwww..|
|.wWWwwwwu.|
|wWw....wwu|
|wW......wu|
|wW......wu|
|wW......wu|
|wW......wu|
|wWw....wwu|
|.wWw..wwu.|
|.wWwwwwwu.|`), VEIL_B = M(`
|...wWWw...|
|..wWWwww..|
|.wWWwwwwu.|
|wWWwwwwwwu|
|wWWwwwwwwu|
|wWwwwwwwwu|
|wWwwwwuwwu|
|wWwuwwuwwu|
|wWwuwwuwwu|
|wWwuwwuwwu|
|wwwuwwuwuu|
|.uuuuuuuu.|`), VEIL_S = M(`
|...wwWw...|
|..wwWWWww.|
|.wwWWwwww.|
|.wwWwwww..|
|wwWwww....|
|wwWww.....|
|wwWww.....|
|wwWwww....|
|wwWwwww...|
|wwwwwwu...|
|uwwwwu....|
|.uuuu.....|`);
    /* ================= MONTAGEM DO QUADRO ================= */
    /* passada de frente e de costas em 8 tempos (o.step). De lado as pernas abrem e o passo se lê sozinho; de frente ele só aparece se o pé
       subir e descer de verdade: STEP = quanto o pé esquerdo está acima do chão (-1 = à frente, mais perto da tela); o direito vai meio ciclo atrás.
       ARMS = balanço do braço direito, contrário ao da perna. */
    const STEP = { front: [1, 2, 3, 2, 0, -1, -1, 0], back: [0, 2, 3, 2, 1, 0, -1, -1] }, ARMS = [0, 1, 1, 1, 0, -1, -1, -1];
    // o: { view, frame, step(0..7 andando, só frente/costas), atk(0..1), sex, race, hairStyle, skin, hair, shirt, pants, beard(cor|null), iris,
    //      armor(cor|null), robe(bool), helm, helmCol, wpn(kind|null), wpnCol, shield(null|'round'|'heater'), shieldCol,
    //      apron(cor), cape(cor), pack(bool), prop, mini(bool), ears, face, glow, ribs }
    /* ================= POSE =================
       Uma conta só para o corpo inteiro: o tronco inclina, o joelho e o cotovelo dobram, o peso passa de um pé para o outro.
       Lado: ombro e quadril fixos no tronco; mão e pé dizem para onde o osso vai. Frente e costas: mão da arma + balanço.
       o.step 0..7 = passada; o.at 0..1 = golpe do começo ao fim (o.atk sozinho, 0..1, vale a ida: ferreiro da loja); o.br 0..2 = respiração; o.bl = piscada. */
    const STYLE = { face: 'b' };
    const skinRamp = (c) => [PX.mix(c, '#3a1a2a', 0.5), PX.mix(c, '#8a3f4a', 0.26), c, PX.mix(c, '#fff2dc', 0.38)];   // sombra rosada: a rampa comum deixava manchas laranja no rosto
    const lerp = (a, b, k) => a + (b - a) * k;
    const HOLD = { bow: [3.4, 4, PI / 2], staff: [4.4, 2.8, 0.06], spear: [4.4, 3, 0.06], rod: [3.4, 3.8, 0.6], net: [3.2, 4, 0.7], axe: [2.8, 4.8, 1.05], pickaxe: [2.8, 4.8, 1.05], hammer: [2.8, 4.8, 1.05], mace: [2.8, 4.8, 1.05], horda: [3.2, 3.8, 0.7], great: [3, 4, 0.8] };
    // golpe de lado: [quando, inclina, avança, agacha, mão x, mão y, ângulo, pé da frente, pé de trás, outra mão x, outra mão y]
    const SWING = {
        cut: [[0.28, -1.6, -1, 0.6, -2.6, -3.4, -0.95, 1.5, -2.6, 3.4, 2], [0.52, 1.8, 2, 1, 5.2, -0.8, 1.4, 5, -2.6, -3.2, 2.4], [0.72, 2.4, 2, 1.6, 4.2, 3.2, 2.3, 5, -2.6, -3.2, 3]],
        cast: [[0.28, -1.2, -0.6, 0.2, 1.6, -1, -0.3, 1.5, -2.4, 3.6, 0.4], [0.52, 1.6, 1.2, 0.6, 5.2, -1.4, 0.55, 4, -2.6, 4.6, 0.2], [0.72, 1.6, 1.2, 0.6, 5, -1, 0.5, 4, -2.6, 4.4, 0.6]],
        bow: [[0.28, 0.2, 0, 0.4, 5.4, 0.2, PI / 2, 2.6, -2.6, 4, 0.6], [0.52, -0.8, -0.6, 0.6, 5.5, 0, PI / 2, 2.8, -2.8, -0.8, 0.2], [0.72, 0.2, 0, 0.4, 5.4, 0, PI / 2, 2.6, -2.6, -2, 1]],
        /* boxe (o.box: 1 = mão da frente, 2 = mão de trás): sai da guarda, estica no saco e volta */
        jab: [[0.2, -0.6, -0.6, 0.6, 1.8, -1, 0, 2.6, -3, 3.4, -1.6], [0.48, 2, 2.6, 0.9, 7, -1.8, 0, 5.4, -3, 1.6, -0.6], [0.66, 1.8, 2.4, 0.9, 6.8, -1.6, 0, 5.4, -3, 1.6, -0.6]],
        cross: [[0.2, -1, -0.8, 0.6, 4, -1.8, 0, 2.4, -3, -0.6, 0.4], [0.48, 2.8, 2.8, 1.2, 1.4, -0.6, 0, 5.4, -2.6, 7, -2], [0.66, 2.6, 2.6, 1.2, 1.4, -0.6, 0, 5.4, -2.6, 6.8, -1.8]],
        hand: [[0.28, -1, -0.6, 0.5, -2, 2.4, 0, 1.5, -2.4, 3, 2.4], [0.52, 1.8, 1.6, 0.9, 5.5, 0.6, 0, 4.4, -2.6, -2.4, 3], [0.72, 1.4, 1.2, 0.8, 4.6, 1.8, 0, 4, -2.4, -2, 3.4]]
    };
    // golpe de frente (a mão da arma é a da esquerda da tela; de costas espelha): [quando, corpo x, corpo y, mão x, mão y, ângulo]
    const SWINGF = {
        cut: [[0.28, 1, 0, -2.6, -3.2, 0.45], [0.52, -1, 1, 1.4, 2.4, -1.9], [0.72, -1, 1, 3.6, 3.8, -2.9]],
        back: [[0.28, 1, 0, -2.8, -2.6, 0.75], [0.52, -1, 0, 1, -1.6, -0.7], [0.72, -1, 0, 3.4, 0.4, -1.5]],
        cast: [[0.28, 1, 0, -2.4, 0, 0.2], [0.52, 0, 1, 0.6, 0.6, -0.15], [0.72, 0, 1, 0.4, 1, -0.1]],
        bow: [[0.28, 0, 0, -3.2, 1, -PI / 2], [0.52, 0, 0, -3.4, 0.6, -PI / 2], [0.72, 0, 0, -3.2, 0.8, -PI / 2]],
        hand: [[0.28, 1, 0, -2.2, 0, 0], [0.52, -1, 1, 1.6, 3, 0], [0.72, 0, 1, 0.6, 3.4, 0]]
    };
    function keyed(rest, K, a) { let p = [0].concat(rest); for (const q of K.concat([[1].concat(rest)])) { if (a <= q[0]) { const k = (a - p[0]) / (q[0] - p[0] || 1); return p.map((v, i) => lerp(v, q[i], k)); } p = q; } return p; }
    const GW = 0.6;   // parte da passada com o pé no chão
    function pose(o) {
        const kid = !!o.kid, F = o.sex === 'f', nar = F || kid, n1 = nar ? 1 : 0, view = o.view || 'front', side = view === 'side', wk = o.wpn || null, fixed = o.sit || o.mnt;
        const legN = legsOf(o), feetY = FY - 1, legTop = feetY - 1 - legN, br = fixed ? 0 : o.br | 0, st = o.step == null ? ((o.frame | 0) ? (o.frame | 0) * 2 : -1) : o.step;
        const at = o.at != null ? o.at : o.atk > 0 ? (o.atk < 0.35 ? o.atk / 0.35 * 0.28 : 0.28 + (o.atk - 0.35) / 0.65 * 0.4) : 0, hit = at > 0 && at < 1;
        const box = !wk && side && !o.shield ? o.box | 0 : 0, kind = wk === 'bow' ? 'bow' : wk === 'staff' ? 'cast' : wk ? 'cut' : box ? (box === 2 ? 'cross' : 'jab') : 'hand', sink = o.sink | 0;
        const q = { legN, feetY, legTop, st, hit, at, x: X0, tx: X0, hx: X0, sway: 0, near: [1.2, 0, 0], far: [-1.4, 0, 0], lUp: 0, rUp: 0, sw: 0 }, base = legTop - (o.lift | 0) - 15 + sink;
        let low = 0;
        if (side) {
            const h = wk === 'bow' && o.wpnForm ? [3.4, 5.2, PI / 2] : wk ? HOLD[wk] || [2.8, 4.3, 0.95] : o.prop ? (/staff|spear|rod|pitchfork|cross/.test(o.prop) ? [4.4, 3, 0.1] : o.prop === 'hammer' ? [2.6, 5, 1.05] : [3.4, 3.2, 0.1]) : [0.9, 5.1, 0], lg = o.robe || o.skirt === 2;
            let v = [0, 0, 0, h[0], h[1], h[2], lg ? 1.2 : nar ? 1.8 : 2.3, lg ? -1.2 : nar ? -1.8 : -2.1, o.shield ? 4.2 : wk === 'bow' ? 1 : -0.6, o.shield ? 2.8 : 5];
            if (box) v = [0.6, 0, 0.5, 4, -1.8, 0, 2.8, -3, 2.6, -0.8];   // guarda alta
            if (hit) v = keyed(v, SWING[kind], at).slice(1);
            q.lean = v[0]; q.reach = fixed ? 0 : v[1]; low = v[2]; q.hand = [v[3], v[4]]; q.ang = v[5]; q.near = [v[6], 0, 0]; q.far = [v[7], 0, 0]; q.off = o.shield && wk !== 'bow' && hit ? [4.2 - 0.6 * Math.sin(PI * at), 2.6] : [v[8], v[9]];
            if (hit && lg) { q.near[0] *= 0.6; q.far[0] *= 0.7; }
            if (st >= 0 && !hit) {
                const t = st / 8, S = lg ? 5 : nar ? 7 : 8, foot = (ph) => mstep(ph, S, lg ? 1 : 2.2, GW), c = cos(2 * PI * t);
                q.near = foot(t + 0.02); q.far = foot(t + 0.52); q.lean = 0.7; low = 0.5 + 0.6 * cos(4 * PI * (t - 0.02));   // corpo desce quando os dois pés estão no chão
                const am = wk || o.prop ? 0.8 : lg ? 2 : 2.8; q.hand[0] -= am * c - 0.2; if (!wk && !o.prop) q.hand[1] -= 0.5 + Math.abs(c) * 0.5; q.ang -= wk && wk !== 'bow' && wk !== 'staff' ? 0.12 * c : 0;
                q.off = o.shield ? [4 + c * 0.5, 2.8] : [0.4 + (lg ? 2 : 2.8) * c, 4.6 - Math.abs(c) * 0.5];
            }
            if (fixed) { low = 0; q.lean = 0; }
            q.low = low; const dy = Math.round(low); q.tx = X0 + Math.round(q.reach); q.hx = q.tx + Math.round(q.lean * 0.8); q.hipX = q.tx + (nar ? 3.5 : 3) + (st < 0 && !hit && !fixed ? 0.3 : 0); q.hipY = legTop + low;
            q.ty = base + dy + (br === 2 ? 1 : 0); q.hy = q.ty + (br === 1 ? 1 : 0); q.sx = q.tx + (nar ? 4 : 3.6) + q.lean * 0.6; q.sy = q.ty + 9.4;
            q.H = [q.sx + q.hand[0], q.sy + q.hand[1]];
        } else {
            const back = view === 'back', sg = back ? -1 : 1;   // sg: de costas a mão da arma fica à direita da tela
            q.lUp = st < 0 ? 0 : STEP[view][st]; q.rUp = st < 0 ? 0 : STEP[view][(st + 4) & 7]; q.sw = st < 0 || hit ? 0 : ARMS[st]; const bob = st < 0 ? 0 : [0, -1, -1, 0, 0, -1, -1, 0][st];
            q.sway = st < 0 || fixed ? 0 : [0, 1, 1, 0, 0, -1, -1, 0][st]; const rest = [0, 0, -0.6, 5, wk === 'bow' ? -PI / 2 : wk === 'staff' ? -0.12 : -0.5];
            let v = rest; if (hit) { v = keyed(rest, SWINGF[back && kind === 'cut' ? 'back' : kind], at).slice(1); q.sway = Math.round(v[0]) * sg; if (!fixed) { if (!back && at > 0.4 && at < 0.85) { q.lUp = -1; } else if (back && at > 0.4 && at < 0.85) q.rUp = 1; } }
            const dy = fixed ? 0 : Math.round(v[1]); q.tx = X0 + (fixed ? 0 : q.sway); q.hx = q.tx; q.ty = base + bob + dy + (br === 2 ? 1 : 0); q.hy = q.ty + (br === 1 ? 1 : 0);
            q.sx = back ? q.tx + 8 - n1 : q.tx - 1 + n1; q.sy = q.ty + 9.5; q.hand = [v[2] * sg, v[3]]; q.ang = v[4] * sg; if (wk === 'bow') q.ang = -PI / 2;
            q.H = hit ? [q.sx + q.hand[0], q.sy + q.hand[1]] : [back ? q.tx + 9 - n1 : q.tx - 2 + n1, q.ty + 14 + (back ? q.sw : -q.sw)];
        }
        return q;
    }
    /* mão da arma e quanto o corpo andou, em px de arte a partir do pé: para brilho e formas dos itens Mímicos (pixelhook.js) */
    function handOf(o) { const q = pose(o), sd = o.view === 'side'; return { x: (sd ? q.H[0] : Math.round(q.H[0]) + (o.view === 'back' ? 0 : 1)) - FX, y: (sd ? q.H[1] : Math.round(q.H[1])) - FY, ang: q.ang, dx: q.hx - X0, dy: q.hy - (q.legTop - 15), bx: q.tx - X0 + (sd ? Math.round((q.lean || 0) * 0.4) : 0), by: q.ty - (q.legTop - 15) }; }   // dx, dy = cabeça; bx, by = tronco

    function build(o) {
        const B = new PX.Buf(W, H), R = Math.round, q = pose(o);
        const view = o.view || 'front', kid = !!o.kid, F = o.sex === 'f', nar = F || kid, race = o.race || 'human', big = race === 'orc' && !nar, n1 = nar ? 1 : 0;
        const shirt = o.armor || o.shirt || '#3b7dd8', skin = o.skin || '#f1c27d', SKN = skinRamp(skin), FC = HEAD_N[STYLE.face] || HEAD_N.b;
        const P = PX.pal({ skin, hair: o.hair || '#6b4a2a', c1: shirt, c2: o.pants || '#4a3a2a', metal: o.armor || o.helmCol || '#aab3bd', leather: '#5a3a24', iris: o.iris || '#4a3020', extra: { K: SKN[0], k: SKN[1], s: SKN[2], S: SKN[3], '1': PX.mix(skin, '#f06a5a', F || kid ? 0.32 : 0.2), w: PX.mix('#ffffff', skin, 0.12), '2': PX.mix('#ffffff', SKN[2], 0.45), E: '#2b1d2a', m: PX.mix('#c0485a', skin, F ? 0.15 : 0.4) } });
        const LEGGAP = PX.mix(P.Q, '#140a16', 0.5);
        const mr = PX.ramp(o.armor || o.helmCol || '#aab3bd'); const PM = PX.pal({ metal: o.armor || '#aab3bd' });
        const PA = o.sleeve && !o.armor ? Object.assign({}, P, o.sleeve === skin ? { A: SKN[0], a: SKN[1], c: SKN[2], C: SKN[3] } : { A: PX.ramp(o.sleeve)[0], a: PX.ramp(o.sleeve)[1], c: PX.ramp(o.sleeve)[2], C: PX.ramp(o.sleeve)[3] }) : P;   // manga de outra cor: camisa por baixo do colete ou do corpete
        const PB = o.armor ? Object.assign({}, P, { V: mr[0], v: mr[1], l: mr[1], L: mr[3] }) : P;   // com armadura a bota é de placa
        const PH = PX.pal({ metal: o.helmCol || '#b9c2cc', c1: o.helmCol || '#b9c2cc' });
        const PS = PX.pal({ metal: o.shieldCol || '#9aa3ad' });
        const T = kid ? BODY_K : F ? BODY_W : BODY_M, CU = nar ? CUIR_W : CUIR_M, PL = nar ? PAUL_W : PAUL_M;
        const HEM = PX.ramp(o.trim || (o.armor ? o.armor : '#d8a634'));
        const legN = q.legN, feetY = q.feetY, legTop = q.legTop, st = q.st;
        const seat = o.sit === 2, sink = o.sink | 0, hip = legTop - (o.lift | 0) + sink;   // sentado num assento (seat.js): lift sobe o quadril até ele; sink abaixa o corpo (joelhos dobrando)
        const x = q.tx, y = q.ty, hx = q.hx, hy = q.hy;   // tronco (x, y + 8) e cabeça (hx, hy)
        const hs = (o.hairStyle | 0) & 7, long = hs === 4 || hs === 5;
        const hatCovers = o.helm && o.helm !== 'crown' && o.helm !== 'straw' && o.helm !== 'chef' && o.helm !== 'mitre', shut = o.helm === 'visor' || o.helm === 'skull' || o.helm === 'horned' || o.helm === 'horda';
        const beard = o.beard ? PX.pal({ hair: o.beard }) : null;
        const wk = o.wpn || null, bandC = o.band ? PX.ramp(o.band) : null;
        const skirtN = o.robe || o.skirt === 2 ? legN + (o.robe ? 2 : 0) : F && o.skirt !== -1 ? Math.min(4, legN - 1) : 0;   // saia comprida, saiote ou nada
        const lift0 = y - (legTop - 15) + (o.lift | 0) - sink, sTop = legTop - 1 + Math.min(0, lift0), SK = o.armor ? mr : PX.ramp(o.robe || F ? shirt : o.pants || '#4a3a2a');   // a saia sobe com o corpo
        const pc = o.cape ? PX.ramp(o.cape) : null, capeN = Math.max(8, legTop + sink + Math.min(legN - 1, 7) - (y + 9));   // capa simples: do ombro até perto do tornozelo
        const hairOn = !o.bald && !(o.veil && F), blink = (X, Y, sd) => { if (!o.bl || o.mask) return; const c = SKN[0]; if (sd) { B.set(X + 5, Y + 4, SKN[3]); B.set(X + 6, Y + 4, SKN[3]); B.set(X + 5, Y + 5, SKN[3]); B.set(X + 6, Y + 5, c); } else [1, 2, 5, 6].forEach((a) => { B.set(X + a, Y + 4, SKN[3]); B.set(X + a, Y + 5, STYLE.face === 'a' || a === 2 || a === 5 ? c : SKN[3]); }); };
        const Q0 = Object.assign({}, o, { frame: st < 0 ? 0 : [0, 1, 1, 2, 2, 3, 3, 0][st] });   // traje, chifres e rabo balançam em 4 tempos
        const drac = (f) => draconic(B, Q0, view, f === 2 ? hx : x, f === 2 ? hy : y, hip, f), fit = (f) => outfit(B, Q0, view, f === 2 ? hx : x, f === 2 ? hy : y, hip, f);
        if (view === 'side') {
            const far1 = PX.pal({ leather: '#3a2618' }), farB = o.armor ? Object.assign({}, PB, { L: mr[1], l: mr[0], v: mr[0] }) : far1, w = nar ? 2 : 3, LL = (legN - 0.2) / 2, sway = st < 0 ? 0 : R(cos(2 * PI * st / 8));
            const flow = st < 0 ? (q.hit ? 2 : 0) : 1 + (st & 1);   // capa e cabelo ficam para trás no andar
            if (pc) for (let j = 0; j < capeN; j++) { const l = x + n1 - (j >> 2) + (j < 2 ? 1 : 0) - (j > 5 ? flow : j > 2 ? flow >> 1 : 0), r = x + 3; for (let u = l; u <= r; u++) B.set(u, y + 9 + j, j === capeN - 1 ? pc[0] : u === l ? pc[3] : u > r - 2 ? pc[1] : pc[2]); }
            drac(0); fit(0);
            const leg = (f, far) => {
                const fx = X0 + 3 + n1 * 0.5 + f[0], fy = feetY - 2 - f[1], d = Math.hypot(fx - q.hipX, fy - q.hipY), ll = f[1] > 0.4 ? LL : Math.min(LL, d / 2 + (far ? 0.1 : 0.22)), [kx, ky] = joint(q.hipX, q.hipY, fx, fy, ll, ll, -1), c = far ? [P.q, P.q, P.Q] : [P.P, P.p, P.q], cc = nar && !far ? [P.P, P.q] : c;
                bone(B, q.hipX, q.hipY, kx, ky, w, cc); bone(B, kx, ky, fx, fy, w, cc);
                const L = far ? farB : PB, bx = R(fx) - 2, by = R(fy) + 1; for (let i = 0; i < w; i++) B.set(R(fx - (w - 1) / 2 + i), by - 1, i === 0 ? L.L : i === w - 1 ? L.v : L.l);   // cano da bota
                if (f[2]) B.map(M(`|vL...|\n|vllLv|\n|.vvV.|`), bx, by - 1, L); else B.map(BOOT_S, bx, by, L);
            };
            const arm = (h, far) => {
                const ax = q.sx - (far ? -0.4 : 0), [ex, ey] = joint(ax, q.sy, h[0], h[1], 2.9, 2.9, 1), C = far ? [PA.a, PA.A] : nar ? [PA.C, PA.a] : [PA.A, PA.C, PA.a], aw = far || nar ? 2 : 3;
                bone(B, ax, q.sy, ex, ey, aw, C); bone(B, ex, ey, h[0], h[1] - 0.6, aw, C); const X = R(h[0]), Y = R(h[1]); B.set(X, Y, far ? P.k : P.S); B.set(X + 1, Y, P.k); B.set(X, Y + 1, P.k);
                if (o.box) for (let j = -2; j < 3; j++) for (let i = -1; i < 4; i++) { if ((j === -2 || j === 2) && (i === -1 || i === 3)) continue; B.set(X + i, Y + j, j === 2 || i === -1 ? '#7a1512' : j === -2 || (j === -1 && i < 2) ? '#f0705a' : far ? '#a8261f' : '#d0342a'); }   // luva de boxe
            };
            const oh = [q.sx + q.off[0], q.sy + q.off[1]];
            if (o.ride) { B.line(x + 5, y + 10, x + 9, y + 12, PA.a); B.set(x + 10, y + 12, P.k); if (o.shield && wk !== 'bow') B.map(SHIELD_EDGE, x + 6, y + 8, PS); }   // montado: o braço de trás segura a rédea
            else { arm(oh, true); if (o.shield && wk !== 'bow') B.map(SHIELD_EDGE, R(oh[0]) - 1, R(oh[1]) - 4, PS); if (q.hit && wk === 'bow' && q.at < 0.6) B.line(q.H[0] - 1, q.H[1] - 1, oh[0], oh[1], '#e8e2d0'); }
            if (!seat) leg(q.far, true);
            if (o.pack) B.map(M(`
|.vlv|
|vlLl|
|vlll|
|vlll|
|.vv.|`), x - 1 + n1, y + 9, P);
            if (o.shield && wk === 'bow') B.map(SHIELD_SIDE, x, y + 10, PS);
            if (seat) seatLegs(B, o, view, x, hip, feetY, P); else leg(q.near, false);
            if (skirtN && !seat) { const top = y + 14, n = skirtN + (legTop - 1 - top); skirt(B, x + 4 - (nar ? 0 : 0.5), top, Math.max(2, n), nar ? 4 : 5, skirtN > 5 ? (nar ? 8 : 7) + (st < 0 || q.hit ? 0 : 2) : 6, skirtN > 5 ? (st < 0 ? 0 : sway * 1.6 - 0.8) : 0, SK, o.robe || o.trim ? HEM : null); }
            const tl = q.lean * 0.7; T.s.forEach((r, j) => B.map([r], x + 1 + R(tl * (1 - (j + 0.5) / 7)), y + 8 + j, P));   // o tronco inclina a partir do quadril
            if (o.sleeve && F && !o.armor) { B.set(x + 4, y + 8, PA.C); B.set(x + 5, y + 8, PA.c); }
            if (o.armor) CU.s.forEach((r, j) => B.map([r], x + 1 + R(tl * (1 - Math.min(1, (j + 0.5) / 7))), y + 8 + j, PM));
            drac(1); fit(1);
            if (o.apron) { const pa = PX.ramp(o.apron); B.rect(x + 5, y + 10, 1, 4, pa[2]); B.set(x + 6, y + 10, pa[1]); for (let j = 0; j < Math.min(6, legN - 1); j++) { const e = x + 5 + (F ? Math.min(2, (j + 2) >> 1) : 0); B.set(e, y + 14 + j, pa[3]); B.set(e + 1, y + 14 + j, pa[j === 5 ? 0 : 1]); } }
            for (let i = 0; i < 3; i++) B.set(hx + 3 + i, y + 8, i === 2 ? P.K : P.k);   // pescoço
            B.map(FC.s, hx, hy, P); blink(hx, hy, true);
            if (F) B.set(hx + 7, hy + 4, PX.mix('#2b1d2a', skin, 0.25));   // cílio
            B.set(hx + 2, hy + 4, P.s); B.set(hx + 3, hy + 4, P.k); B.set(hx + 2, hy + 5, P.k); B.set(hx + 3, hy + 5, P.k);   // orelha
            if (race === 'elf') { B.set(hx + 2, hy + 3, P.s); B.set(hx + 1, hy + 2, P.s); B.set(hx + 1, hy + 3, P.k); }
            if (race === 'orc') B.set(hx + 7, hy + 6, P.W);
            if (o.mask) { B.rect(hx + 3, hy + 5, 5, 3, '#1a1828'); B.set(hx + 6, hy + 4, '#c98aff'); B.set(hx + 5, hy + 4, SKN[1]); B.line(x + 2, y + 15, x + 6, y + 15, '#8a4ad8'); }
            const X = hx, Y = hy, back1 = st < 0 ? 0 : 1;   // rabo de cavalo e cabelo comprido voam para trás
            if (hairOn && (!hatCovers || o.helm === 'hood')) {
                if (F && !kid) {
                    if (long) B.map(LONG_S, X - 2, Y + 3, P); else if (hs === 6) { B.map(TAIL_WS, X - 3 - back1, Y + 1 - (st & 1 && back1 ? 1 : 0), P); if (bandC) B.set(X, Y + 1, bandC[2]); } else if (hs === 7) B.map(BUN, X - 2, Y - 4, P); else B.map(hs === 3 ? WAVE_S : BOB_S, X - 1, Y + 3, P);
                } else {
                    if (long) B.map(HAIR_S_LONG, X - 1, Y + 6, P);
                    if (hs === 6 || (kid && F)) B.map(TAIL_S, X - 3 - back1, Y, P);
                    if (hs === 7) B.map(BUN, X - 1, Y - 5, P);
                    if (hs === 3) { B.line(X, Y + 5, X, Y + 7, P.g); B.line(X + 1, Y + 5, X + 1, Y + 6, P.h); }
                }
                B.map(HAIR_SN, X - 1, Y - 2, P);
                if (hs === 2) B.map(SPIKES_B, X - 2, Y - 3, P);
            } else if (hairOn && !(shut && !long && hs !== 6)) {   // por baixo do chapéu ou do elmo
                if (!shut) { B.rect(X, Y + 3, 2, 3, P.h); B.rect(X, Y + 5, 2, 1, P.g); B.set(X + 2, Y + 3, P.g); }
                if (F && !kid) B.map(long ? LONG_S : hs === 6 ? TAIL_WS : hs === 3 ? WAVE_S : BOB_S, X - (long ? 2 : hs === 6 ? 3 : 1), Y + (long || hs !== 6 ? 3 : 4), P);
                else if (long) B.map(HAIR_S_LONG, X - 1, Y + 5, P); else if (hs === 6) B.map(TAIL_S, X - 2, Y + 4, P);
            }
            if (bandC && !hatCovers) { B.line(X, Y, X + 7, Y, bandC[2]); B.set(X + 2, Y, bandC[3]); B.set(X, Y + 1, bandC[1]); }
            if (o.veil && F) B.map(VEIL_S, X - 2, Y - 2, PX.pal({ extra: { W: PX.ramp(o.veil)[3], w: PX.ramp(o.veil)[2], u: PX.ramp(o.veil)[1] } }));
            if (beard) B.map(BEARD_S, X + 2, Y + 5, beard);
            if (o.hu) feicao(B, o.hu, X, Y, SKN, !!beard, 1);
            hat(B, o, 'side', X, Y, P, PH); fit(2); drac(2);
            if (wk) weapon(B, wk, q.H[0], q.H[1], q.ang, o.wpnCol, o.t, o.wpnForm);
            if (o.prop) prop(B, o.prop, q.H[0], q.H[1], 'side');
            if (o.ride && !wk) {   // montado de mãos livres: os dois braços vão à frente, na rédea ou na juba
                for (let i = 0; i < 6; i++) { const by = y + 9 + R(i * 0.75); B.set(x + 3 + i, by, i < 3 ? PA.C : PA.c); B.set(x + 3 + i, by + 1, PA.a); if (!nar) B.set(x + 3 + i, by + 2, PA.A); }
                B.set(x + 9, y + 13, P.s); B.set(x + 10, y + 13, P.s); B.set(x + 9, y + 14, P.k); B.set(x + 10, y + 14, P.k);
            } else arm(q.H, false);
            if (o.armor) B.map(PL[0], R(q.sx) - 1, y + 8, PM);
            fit(3);
        } else {
            const back = view === 'back', sw = q.sw, sg = back ? -1 : 1, lUp = q.lUp, rUp = q.rUp, cs = -q.sway;   // cs: barra da capa e da saia atrasa em relação ao corpo
            drac(0); fit(0);
            if (!back && pc) for (let j = 0; j < capeN; j++) { const w = (nar ? 8 : 10) + (j > 5 ? 2 : 0), l = x + 4 - (w >> 1) + (j > 5 ? cs : 0); B.rect(l, y + 9 + j, w, 1, pc[0]); B.rect(l, y + 9 + j, 2, 1, pc[2]); B.rect(l + w - 2, y + 9 + j, 2, 1, pc[1]); }   // forro escuro atrás do corpo: a cintura continua aparecendo
            if (back && o.shield && wk === 'bow') B.map(SHIELD_ROUND, x, y + 9, PS);
            const wx = R(q.H[0]), wy = R(q.H[1]);
            if (wk && back) weapon(B, wk, wx, wy, q.ang, o.wpnCol, o.t, o.wpnForm);
            /* pernas: o quadril acompanha o corpo, o pé fica no chão. Homem de pés afastados; mulher com um joelho solto */
            const leg = (left, up) => {
                const n = legN - up, k = n * 0.45, boot = nar && !kid ? 2 : 1, hd = x - X0;
                for (let j = 0; j < n; j++) {
                    const yy = legTop + j, sh = j >= n - boot, low = j > k, d = low ? 0 : hd, o1 = low ? (nar ? (left ? 0 : 1) : left ? -1 : 1) : 0;
                    if (nar) { const a = X0 + d + (left ? 2 : 4) + o1; B.set(a, yy, sh ? (left ? PB.L : PB.l) : left ? (j < k ? P.P : P.p) : P.p); B.set(a + 1, yy, sh ? (left ? PB.v : PB.V) : left ? LEGGAP : P.q); }
                    else { const a = X0 + d + (left ? 1 : 4) + o1, kn = R(k) === j; B.set(a, yy, sh ? PB.L : left ? (!low || kn ? P.P : P.p) : kn ? P.P : P.p); B.set(a + 1, yy, sh ? PB.l : P.p); B.set(a + 2, yy, sh ? PB.v : left && !low ? (j < 1 ? P.q : LEGGAP) : P.q); }
                }
                const by = feetY - 1 - up; if (nar) B.map(M(left ? `|lLv|\n|vvV|` : `|Llv|\n|vvV|`), X0 + (left ? 1 : 5), by, PB); else B.map(BOOT_F, X0 + (left ? -1 : 5), by, PB, !left);
            };
            if (o.sit === 3) {   // de joelhos, visto de costas (oracao.js): a coxa curta e a sola das duas botas viradas para quem olha
                [x - 1 + n1, x + 5 - (nar ? 0 : 0)].forEach((a, i) => { const w = nar ? 3 : 4; B.rect(a, hip, w, feetY - 2 - hip, i ? P.p : P.P || P.p); B.rect(a + w - 1, hip, 1, feetY - 2 - hip, P.q); B.rect(a, feetY - 2, w, 2, PB.l); B.rect(a, feetY - 2, w, 1, PB.L); B.set(a + w - 1, feetY - 1, PB.v); B.set(a, feetY - 1, PB.v); });
            } else if (!seat) { leg(true, lUp); leg(false, rUp); }
            else seatLegs(B, o, view, x, hip, feetY, P);
            if (skirtN && !seat) { const lg = skirtN > 5, top = y + 14, n = skirtN + (legTop - 1 - top); skirt(B, x + 4, top, Math.max(2, n), nar ? 6 : 8, lg ? 10 : 8, lg ? cs || sw : 0, SK, o.robe || o.trim ? HEM : null, back); if (o.robe && !nar && !back) for (let j = 1; j < n - 1; j++) { B.set(x + 3, top + j, SK[3]); B.set(x + 4, top + j, SK[1]); } }
            if (o.sit && !seat && !back) {   // sentado de frente: coxas vindo para a frente, joelhos separados e a barra da roupa caindo até os pés
                const lg = o.robe || o.skirt === 2, c1 = lg ? P.C : P.P || P.p, c2 = lg ? P.c : P.p, c3 = lg ? P.a : P.q; B.rect(x - 2 + n1, legTop - 1, 12 - n1 * 2, 3, c1); B.rect(x - 2 + n1, legTop + 2, 12 - n1 * 2, 1, c3); B.rect(x - 1, legTop + 3, 4, legN - 2, c2); B.rect(x + 5, legTop + 3, 4, legN - 2, c2); B.rect(x + 3, legTop + 2, 2, legN - 1, c3); if (lg) B.rect(x - 1, legTop + legN, 10, 1, P.A);
            }
            B.map(back ? T.b : T.f, x, y + 8, P);
            if (o.sleeve && !o.armor && !back) { if (F) { B.rect(x + 2, y + 8, 4, 1, PA.C); B.rect(x + 3, y + 9, 2, 1, PA.c); B.set(x + 3, y + 8, P.k); B.set(x + 4, y + 8, P.k); B.set(x + 3, y + 10, P.A); B.set(x + 4, y + 11, P.A); } else { B.rect(x + 3, y + 9, 2, 4, PA.c); B.set(x + 3, y + 9, PA.C); B.set(x + 4, y + 10, PA.a); B.set(x + 4, y + 12, PA.a); } }   // corpete amarrado / colete aberto
            if (big) { B.set(x - 1, y + 8, P.C); B.set(x + 8, y + 8, P.a); }
            if (o.armor) B.map(back ? CU.b : CU.f, x, y + 8, PM);
            if (o.trim && o.robe) { const h = HEM; if (!back) { B.set(x + 2, y + 9, h[2]); B.set(x + 5, y + 9, h[1]); B.set(x + 3, y + 10, h[2]); B.set(x + 4, y + 10, h[1]); } }
            if (o.apron && !back) { const pa = PX.ramp(o.apron), n = Math.min(6, legN - 1); B.rect(x + 2, y + 9, 4, 4, pa[2]); B.rect(x + 5, y + 9, 1, 4, pa[1]); B.set(x + 2, y + 9, pa[3]); B.rect(x + 1, y + 13, 6, 1, pa[1]); for (let j = 0; j < n; j++) { B.rect(x + 1, y + 14 + j, 6, 1, j === n - 1 ? pa[1] : pa[2]); B.set(x + 1, y + 14 + j, pa[3]); B.set(x + 6, y + 14 + j, j === n - 1 ? pa[0] : pa[1]); } }
            if (o.apron && back) { const pa = PX.ramp(o.apron); B.rect(x + 2, y + 13, 4, 1, pa[2]); B.set(x + 3, y + 14, pa[2]); B.set(x + 2, y + 15, pa[2]); B.set(x + 5, y + 15, pa[1]); B.set(x + 4, y + 14, pa[1]); }   // laço
            if (o.pack && back) B.map(M(`
|.vllv.|
|vlLLlv|
|vlLllv|
|vllllv|
|vvyvvv|
|.vvvv.|`), x + 1, y + 9, P);
            // braços: soltos balançam com o passo; no golpe, o da arma vira osso com cotovelo
            const cut3 = (s) => (o.sit === 3 ? s.slice(0, 4) : s), SL = cut3(nar ? SLIM_L : SLEEVE_L), SR = cut3(nar ? SLIM_R : SLEEVE_R), lx = x - 3 + n1, rx = x + 8 - n1;
            const bent = () => { const [ex, ey] = joint(q.sx, q.sy, q.H[0], q.H[1], 2.9, 2.9, back ? 1 : -1), C = back ? [PA.c, PA.a] : [PA.C, PA.c], aw = nar ? 2 : 3, D = nar ? C : [PA.C, PA.c, PA.a]; bone(B, q.sx, q.sy, ex, ey, aw, D); bone(B, ex, ey, q.H[0], q.H[1] - 0.6, aw, D); B.set(wx, wy, P.S); B.set(wx + 1, wy, P.s); B.set(wx, wy + 1, P.k); };
            if (!q.hit || back) B.map(SL, lx, y + 9 - sw, PA); if (!q.hit || !back) B.map(SR, rx, y + 9 + sw + (q.hit ? 0 : 0), PA);
            if (big && !q.hit) { B.rect(lx - 1, y + 11 - sw, 1, 3, PA.C); B.rect(rx + 3, y + 11 + sw, 1, 3, PA.a); }
            if (o.robe && !q.hit) { B.set(lx, y + 13 - sw, PA.c); B.set(rx + 2, y + 13 + sw, PA.a); }   // manga larga
            if (o.armor) { if (!q.hit || back) B.map(PL[0], nar ? x - 1 : x - 2, y + 8, PM); if (!q.hit || !back) B.map(PL[1], x + 7, y + 8, PM); }
            if (q.hit && back) { bent(); if (o.armor) B.map(PL[1], x + 7, y + 8, PM); }
            if (back && pc) for (let j = 0; j < capeN; j++) { const w = (nar ? 8 : 10) + (j > 5 ? 2 : 0), l = x + 4 - (w >> 1) + (j > capeN - 6 ? cs : 0); for (let u = 0; u < w; u++) B.set(l + u, y + 8 + j, j === capeN - 1 ? pc[0] : u === 0 ? pc[3] : u >= w - 2 || ((u === 3 || u === w - 4) && j > 3) ? pc[1] : pc[2]); }
            drac(1); fit(1);
            // cabeça
            const X = hx, Y = hy;
            if (!back && !beard) { B.set(X + 3, y + 8, P.k); B.set(X + 4, y + 8, P.k); }   // pescoço
            if (back) B.map(HEAD_B, X, Y, P); else { B.map(FC.f, X, Y, P); if (!F && !kid) { B.set(X + 1, Y + 7, P.k); B.set(X + 6, Y + 7, P.k); B.set(X + 2, Y + 7, P.s); B.set(X + 5, Y + 7, P.k); } blink(X, Y, false); }   // homem: queixo mais largo
            if (F && !kid && !back) { const l = PX.mix('#2b1d2a', skin, 0.62), a = STYLE.face === 'a' ? 0 : 1; B.set(X + a, Y + 4, l); B.set(X + 7 - a, Y + 4, l); }   // cílio
            if (race === 'elf') { B.set(X - 1, Y + 4, P.s); B.set(X - 1, Y + 3, P.s); B.set(X - 2, Y + 2, P.S); B.set(X + 8, Y + 4, P.k); B.set(X + 8, Y + 3, P.k); B.set(X + 9, Y + 2, P.s); }
            else { B.set(X - 1, Y + 4, P.s); B.set(X - 1, Y + 5, P.k); B.set(X + 8, Y + 4, P.k); B.set(X + 8, Y + 5, P.K); }
            if (race === 'orc' && !back) { B.set(X + 2, Y + 6, P.W); B.set(X + 5, Y + 6, P.W); }
            if (o.mask && !back) { B.rect(X, Y + 5, 8, 3, '#1a1828'); B.rect(X, Y + 5, 8, 1, '#2c2944'); B.set(X + 1, Y + 4, SKN[2]); B.set(X + 6, Y + 4, SKN[2]); B.set(X + 2, Y + 4, '#c98aff'); B.set(X + 5, Y + 4, '#c98aff'); B.line(x + 1, y + 9, x + 6, y + 14, '#8a4ad8'); B.rect(x, y + 15, 8, 1, '#8a4ad8'); }   // ninja: máscara, olhos acesos e faixa
            if (hairOn && (!hatCovers || o.helm === 'hood')) {
                if (back) {
                    B.map(HAIR_B, X - 1, Y - 2, P);
                    if (F && !kid) { if (long) B.map(pc || o.outfit ? LONG_B.slice(0, 6).concat(LONG_B.slice(-1)) : LONG_B, X - 1, Y + 3, P); else if (hs === 6) { B.map(TAIL_WB, X + 2 - q.sway, Y + 3, P); if (bandC) { B.set(X + 3, Y + 3, bandC[2]); B.set(X + 4, Y + 3, bandC[2]); } } else if (hs === 7) B.map(BUN, X + 1, Y - 2, P); else B.map(BOB_B, X - 1, Y + 3, P); }
                    else { if (long) B.map(HAIR_B_LONG, X - 1, Y + 6, P); if (hs === 6) B.map(TAIL_B, X + 3 - q.sway, Y + 6, P); if (hs === 7) B.map(BUN, X + 1, Y - 5, P); }
                    if (hs === 2) B.map(SPIKES_B, X - 1, Y - 3, P);
                } else if (F && !kid) B.map(HAIR_WF[hs], X - 1, Y - HAIR_WF_DY[hs], P); else B.map(HAIR_ML[hs] || HAIR_F[hs], X - 1, Y - HAIR_F_DY[hs], P);
                if (kid && F) { const t = bandC || PX.ramp('#e0608a'); [[-1, 1], [8, -1]].forEach((u) => { for (let j = 0; j < 6; j++) { B.set(X + u[0], Y + 5 + j, j & 1 ? P.g : P.H); B.set(X + u[0] - u[1], Y + 5 + j, j & 1 ? P.h : P.g); } B.set(X + u[0], Y + 11, t[2]); }); }   // trancinhas com laço
            } else if (hairOn && !(shut && !long && hs !== 6)) {
                if (back) { if (!shut) B.map(NAPE, X - 1, Y + 3, P); if (F && !kid) { if (long) B.map(pc || o.outfit ? LONG_B.slice(0, 6).concat(LONG_B.slice(-1)) : LONG_B, X - 1, Y + 3, P); else if (hs === 6) B.map(TAIL_WB, X + 2 - q.sway, Y + 5, P); else if (hs !== 7) B.map(BOB_B, X - 1, Y + 3, P); } else if (long) B.map(HAIR_B_LONG, X - 1, Y + 6, P); else if (hs === 6) B.map(TAIL_B, X + 3, Y + 6, P); }
                else if (F && !kid) { if (long || hs !== 6 || !shut) B.map(long ? UNDER_FL : UNDER_F, X - 1, Y + 3, P); } else { B.set(X, Y + 3, P.g); B.set(X + 7, Y + 3, P.g); if (long) B.map(HAIR_ML[4].slice(5), X - 1, Y + 3, P); }
            }
            if (bandC && !hatCovers) { B.rect(X, Y, 8, 1, bandC[2]); B.set(X + 1, Y, bandC[3]); B.set(X + 2, Y, bandC[3]); B.set(X + 7, Y, bandC[1]); if (o.flower && !back) { B.set(X + 6, Y - 1, '#ffe0ea'); B.set(X + 5, Y, '#ff9cc0'); B.set(X + 7, Y, '#ff9cc0'); B.set(X + 6, Y + 1, '#e8689c'); B.set(X + 6, Y, '#ffd84a'); } }
            if (o.veil && F) B.map(back ? VEIL_B : VEIL_F, X - 1, Y - 2, PX.pal({ extra: { W: PX.ramp(o.veil)[3], w: PX.ramp(o.veil)[2], u: PX.ramp(o.veil)[1] } }));
            if (beard && !back) B.map(BEARD_F, X, Y + 4, beard);
            if (o.hu && !back) feicao(B, o.hu, X, Y, SKN, !!beard);
            hat(B, o, view, X, Y, P, PH); fit(2); drac(2);
            if (!back && o.shield && wk !== 'bow') B.map(o.shield === 'book' ? SHIELD_BOOK : o.shield === 'heater' ? SHIELD_HEATER : SHIELD_ROUND, x + 7 - n1, y + 12 + sw, PS);
            if (back && o.shield && wk !== 'bow') B.map(SHIELD_SIDE, x - 3 + n1, y + 11, PS);
            if (wk && !back) weapon(B, wk, wx + 1, wy, q.ang, o.wpnCol, o.t, o.wpnForm);
            if (q.hit && !back) { bent(); if (o.armor) B.map(PL[0], nar ? x - 1 : x - 2, y + 8, PM); } else if (wk && !back) { B.set(wx, wy, P.S); B.set(wx + 1, wy, P.s); }
            if (o.prop) prop(B, o.prop, x + 9 - n1, y + 14, view);
        }
        B.outline();
        return B;
    }
    /* pernas de quem está sentado: coxas para a frente na altura do quadril, canelas até o chão. De costas o encosto cobre as pernas */
    function seatLegs(B, o, view, x, hip, feetY, P) {
        const R = !!o.robe, a = R ? P.C : P.P || P.p, b = R ? P.c : P.p, c = R ? P.a : P.q, d = R ? P.A : P.Q, end = feetY - 2;
        if (view === 'back') { B.rect(x, hip - 1, 8, 3, b); B.rect(x, hip + 1, 8, 1, c); return; }
        if (view === 'side') {
            const k = x + 7; B.rect(k + 1, hip + 1, 3, end - hip, d); B.map(BOOT_S, k + 1, feetY - 2, PX.pal({ leather: '#3a2618' }));   // perna de trás
            B.rect(k - 1, hip + 1, 4, end - hip, b); B.rect(k + 2, hip + 2, 1, end - hip - 1, c); B.rect(x + 1, hip - 1, k + 1 - x, 4, b); B.rect(x + 2, hip - 1, k - x, 1, a); B.rect(x + 1, hip + 2, k - 2 - x, 1, c); if (R) B.rect(k - 1, end, 4, 1, d); B.map(BOOT_S, k - 1, feetY - 1, P); return;
        }
        [x - 1, x + 5].forEach((l) => { B.rect(l, hip + 2, 4, end - hip - 1, b); B.rect(l + 3, hip + 3, 1, end - hip - 2, c); });
        if (R) { B.rect(x + 3, hip + 2, 2, end - hip, c); B.rect(x - 1, end, 10, 1, d); }
        B.rect(x - 1, hip - 1, 10, 3, a); B.rect(x - 1, hip + 1, 10, 1, b); B.rect(x - 1, hip + 2, 4, 1, c); B.rect(x + 5, hip + 2, 4, 1, c); B.rect(x + 3, hip, 2, 2, d);
        B.map(BOOT_F, x - 1, feetY - 1, P); B.map(BOOT_F, x + 5, feetY - 1, P, true);
    }
    /* raça draconiana (o.draco = cor das escamas): só acrescenta por cima da mesma pessoa. fase 0 = atrás do corpo, 1 = nas costas (vista de trás), 2 = por cima da cabeça.
       As asas são da base comum (wings.js) e quem desenha é o pixelhook.js, para baterem sem ficar presas aos 4 quadros da passada. */
    const DTAIL_S = [[-1, 17], [-2, 18], [-3, 19], [-4, 20], [-5, 20], [-6, 20], [-7, 19], [-8, 18]];
    function dracoPal(c) { return { D: PX.mix(c, '#1a0a10', 0.55), d: PX.mix(c, '#1a0a10', 0.25), c, m: PX.mix(c, '#2a0c14', 0.4), s: PX.mix(c, '#1a0a10', 0.62), h: PX.mix(c, '#ffd9a0', 0.3), l: PX.mix(c, '#fff0c0', 0.55), H: '#f4e6c4', G: '#cdb488', K: '#8c7450' }; }
    const outfit = (B, o, view, x, y, hip, fase) => { if (o.outfit && PX.Outfit) PX.Outfit.draw(B, o, view, x, y, hip, fase); };   // trajes do VIP e do Fundador (outfits.js)
    function draconic(B, o, view, x, y, legTop, fase) {
        const c = o.draco; if (!c) return; const Q = dracoPal(c), f = o.frame | 0, sw = f === 1 ? 1 : f === 3 ? -1 : 0, put = (a, b, k) => B.set(a, b, k);
        const tail = (pts, w) => pts.forEach((p, i) => { const k = i / pts.length; put(p[0], p[1], Q.c); if (k < 0.7) put(p[0], p[1] + 1, Q.d); if (k < 0.35 && w) put(p[0], p[1] - 1, Q.h); if (i % 2 && k < 0.85) put(p[0], p[1] - 1 - (k < 0.35 && w ? 1 : 0), Q.l); });
        const oy = legTop - 15 - y;   // o balanço do corpo não mexe o rabo
        if (view === 'side') {
            if (fase === 0) { tail(DTAIL_S.map((p, i) => [x + 2 + p[0], y + p[1] + oy + (i > 4 ? sw : 0)]), 1); const e = [x - 6, y + 16 + oy + sw]; put(e[0] - 1, e[1], Q.l); put(e[0], e[1] - 1, Q.l); put(e[0] - 1, e[1] - 1, Q.c); }
            if (fase === 2) { [[3, 0, 'K'], [2, 0, 'K'], [2, -1, 'K'], [1, -1, 'G'], [1, -2, 'G'], [0, -2, 'G'], [0, -3, 'H'], [-1, -3, 'G'], [-1, -4, 'H'], [-2, -4, 'H'], [-3, -4, 'H'], [-4, -3, 'H']].forEach((p) => put(x + p[0], y + p[1], Q[p[2]])); put(x + 3, y + 6, Q.c); put(x + 4, y + 6, Q.d); put(x + 3, y + 5, Q.h); }
        } else {
            const back = view === 'back';
            if (fase === 0 && !back) { [[8, 19], [9, 20], [10, 20], [11, 20], [12, 19], [12, 18], [13, 17]].forEach((p, i) => { put(x + p[0] + (i > 3 ? sw : 0), y + p[1] + oy, i > 5 ? Q.l : Q.c); if (i < 5) put(x + p[0] + (i > 3 ? sw : 0), y + p[1] + 1 + oy, Q.d); }); }
            if (fase === 1 && back) { for (let i = 0; i < 8; i++) { const xx = x + 3 + Math.round(Math.sin(i * 0.7 + sw) * (i / 4)); put(xx, y + 14 + i + oy, Q.c); if (i < 6) put(xx + 1, y + 14 + i + oy, Q.d); if (i % 2 === 0) put(xx, y + 14 + i + oy, Q.l); } }
            if (fase === 2) {
                [[1, 0, 'K'], [0, 0, 'K'], [0, -1, 'K'], [-1, -1, 'G'], [-1, -2, 'G'], [-2, -2, 'G'], [-2, -3, 'H'], [-3, -3, 'G'], [-3, -4, 'H'], [-3, -5, 'H'], [-2, -6, 'H']].forEach((p) => { put(x + p[0], y + p[1], Q[p[2]]); put(x + 7 - p[0], y + p[1], Q[p[2]]); });
                if (!back) { put(x, y + 5, Q.c); put(x, y + 6, Q.d); put(x + 1, y + 6, Q.c); put(x + 7, y + 5, Q.d); put(x + 7, y + 6, Q.s); put(x + 6, y + 6, Q.d); }
            }
        }
    }
    /* feições: o humor do NPC no rosto (public/mv.js). h: 1 feliz, 2 bravo, 3 triste, 4 preocupado, 5 cansado, 6 assustado, 7 ferido, 8 doente, 9 com fome */
    function feicao(B, h, X, Y, SKN, beard, sd) {
        const K = '#24140f', L = '#6a2a22', t = (c, m) => PX.mix(SKN[2], c, m), S = (x, y, c) => B.set(X + x, Y + y, c), brow = (o, i) => { if (sd) { S(5, o === i ? o : i, K); S(6, o, K); } else { S(1, o, K); S(2, i, K); S(5, i, K); S(6, o, K); } }, boca = (c, up) => { if (beard) return; if (sd) { S(6, 6, c); if (up) S(5, 6 - up, c); } else { S(3, 6, c); S(4, 6, c); if (up > 0) { S(2, 5, SKN[2]); S(2, 6, c); S(5, 6, c); } } }, cor = (c) => { if (sd) S(5, 6, c); else { S(1, 6, c); S(6, 6, c); } };
        if (h === 1) { cor(t('#ff6a5a', 0.45)); if (!beard) { if (sd) { S(6, 6, L); } else { S(2, 6, L); S(3, 6, '#fff3e6'); S(4, 6, '#fff3e6'); S(5, 6, L); } } }
        else if (h === 2) { cor(t('#e2402e', 0.5)); brow(2, 3); boca(K); }
        else if (h === 3) { brow(3, 2); boca(L); if (sd) { S(5, 6, '#8fd0ff'); } else { S(1, 6, '#8fd0ff'); S(1, 7, '#c8e8ff'); } }
        else if (h === 4) { brow(3, 2); boca(L); }
        else if (h === 5) { const c = t('#5a4a86', 0.5); if (sd) { S(5, 6, c); S(5, 4, SKN[1]); S(6, 4, SKN[1]); } else { S(1, 6, c); S(2, 6, c); S(5, 6, c); S(6, 6, c); [1, 2, 5, 6].forEach((x) => S(x, 4, SKN[1])); } }
        else if (h === 6) { brow(2, 2); if (sd) { S(5, 4, '#fff'); S(6, 4, K); S(6, 6, K); } else { S(2, 4, '#fff'); S(5, 4, '#fff'); S(3, 6, K); S(4, 6, K); if (!beard) { S(3, 7, K); S(4, 7, K); } } }
        else if (h === 7) { const w = '#f1ead8', d = '#cfc4a8'; for (let i = 0; i < 8; i++) { S(i, 1, i > 5 ? d : w); S(i, 2, i > 5 ? d : w); } S(5, 1, '#c0392b'); S(5, 2, '#a02c20'); S(6, 1, '#c0392b'); if (sd) S(5, 6, w); else { S(5, 6, w); S(6, 6, w); S(1, 6, t('#8a3a6a', 0.5)); } boca(L); }
        else if (h === 8) { const g = t('#7ab04a', 0.45); cor(g); if (sd) S(4, 6, g); else { S(2, 6, g); S(5, 6, g); S(0, 5, g); S(7, 5, g); } brow(3, 2); boca('#5a6a3a'); }
        else if (h === 9) { const c = t('#6a5a4a', 0.4); cor(c); brow(3, 2); if (!beard) { if (sd) S(6, 6, K); else { S(3, 6, K); S(4, 6, K); S(3, 7, L); S(4, 7, L); } } }
    }
    function hat(B, o, view, x, y, P, PH) {
        const k = o.helm; if (!k || k === 'none') return;
        const side = view === 'side', back = view === 'back';
        if (k === 'open' || k === 'visor' || k === 'horned' || k === 'winged' || k === 'skull' || k === 'gold') {
            const closed = k === 'visor' || k === 'skull' || k === 'horned';
            const H0 = HELM[closed ? 'visor' : 'open'];
            if (k === 'horned' && !side) B.map(HORNS_F, x - 1, y - 4, PX.pal({}));
            if (k === 'winged' && !side) B.map(WINGS_F, x - 1, y - 2, PX.pal({}));
            if (k === 'horned' && side) B.map(M(`|..w|\n|.ww|\n|ww.|`), x - 1, y - 4, PX.pal({}));
            if (k === 'winged' && side) B.map(M(`|WW.|\n|wWW|\n|.wW|`), x - 2, y - 1, PX.pal({}));
            B.map(side ? H0.s : back ? H0.b : H0.f, x - 1, y - 2, PH);
            if (k === 'visor') B.map(side ? PLUME_S : PLUME_F, x + (side ? 1 : 2), y - 4, PX.pal({}));
            if (k === 'skull' && !back && !side) { B.set(x + 2, y + 4, '#ff4a3a'); B.set(x + 5, y + 4, '#ff4a3a'); }
            return;
        }
        if (k === 'horda') {   // elmo da horda: fechado, crista ferrugem, presas para cima e fenda acesa
            const T1 = '#fff6da', T2 = '#d8c79a', T3 = '#a08a62', E = '#ff8a2a', set = (a, b, c) => B.set(x + a, y + b, c), H0 = HELM.visor; B.map(side ? H0.s : back ? H0.b : H0.f, x - 1, y - 2, PH);
            if (side) { [[1, 3, T3], [0, 3, T2], [-1, 2, T2], [-2, 1, T1], [-2, 0, T1], [-2, -1, T1], [-1, -2, T1]].forEach((p) => set(p[0] + 2, p[1], p[2])); set(5, 4, E); set(6, 4, E); set(7, 4, '#ffd98a'); for (let i = 1; i < 6; i++) set(i, i < 2 || i > 4 ? -2 : -3, i & 1 ? '#d85a34' : '#a8341f'); set(0, -1, '#8a2616'); }
            else { for (const s of [0, 1]) [[-1, 3, T3], [-2, 3, T2], [-3, 2, T2], [-3, 1, T1], [-3, 0, T1], [-2, -1, T1], [-2, -2, T1]].forEach((p) => set(s ? 7 - p[0] : p[0], p[1], p[2])); if (!back) { [1, 2, 5, 6].forEach((a) => set(a, 4, E)); set(2, 4, '#ffd98a'); set(5, 4, '#ffd98a'); set(3, 5, PH.n || '#4a4456'); } [2, 3, 4, 5].forEach((a) => { set(a, -3, a & 1 ? '#d85a34' : '#a8341f'); }); set(3, -4, '#d85a34'); set(4, -4, '#a8341f'); }
            return;
        }
        if (k === 'crown') { B.map(CROWN, x, y - 3, P); return; }
        if (k === 'wizard') { B.map(WIZ, x - 1, y - 8, PX.pal({ c1: o.helmCol || '#2b56b8' }), side); return; }
        if (k === 'hood') { B.map(back ? HOOD_B : HOOD, x - 1, y - 2, PX.pal({ c1: o.helmCol || '#2f78b5' }), side); return; }
        if (k === 'cap' || k === 'fisher') { B.map(CAP, x - 1, y - 2, PX.pal({ c1: o.helmCol || (k === 'fisher' ? '#1f8f7f' : '#8a3b2a') }), side); return; }
        if (k === 'straw') { B.map(STRAW, x - 1, y - 3, PX.pal({ leather: '#e6c46a' })); return; }
        if (k === 'mitre') { B.map(MITRE, x - 1, y - 5, P); return; }
        if (k === 'chef') { B.map(CHEF, x, y - 4, P); return; }
    }
    function prop(B, kind, hx, hy, view) {
        const map = { staff: 'staff', spear: 'spear', hammer: 'hammer', rod: 'rod', pitchfork: 'spear', cross: 'staff' };
        if (map[kind]) { weapon(B, map[kind], hx, hy, view !== 'side' ? 0.1 : kind === 'hammer' ? 1.05 : 0.15, kind === 'cross' ? '#e6c24a' : kind === 'staff' ? '#5ab0ff' : '#b9c2cc'); return; }
        const P = PX.pal({ leather: kind === 'book' ? '#7a2b2b' : kind === 'sack' ? '#a8865a' : '#c9a25a' });
        if (kind === 'mug') B.map(M(`|wWw.|\n|lLlv|\n|lLlv|\n|vvv.|`), hx - 1, hy - 3, P);
        else if (kind === 'book') B.map(M(`|vlll|\n|vyYl|\n|vlll|\n|vvvv|`), hx - 1, hy - 3, P);
        else if (kind === 'scroll') B.map(M(`|.ww|\n|wWw|\n|wrw|\n|ww.|`), hx - 1, hy - 4, P);
        else if (kind === 'sack') B.map(M(`|.vv.|\n|vlLl|\n|lLll|\n|vllv|`), hx - 1, hy - 2, P);
    }

    /* ================= MONSTROS DE DUAS PERNAS (goblin, orc, troll, esqueleto, mago) =================
       Mesmas peças do boneco, montadas numa pose com quadril, joelho, tronco, cabeça e braços que se mexem juntos.
       o.mob = { w: quadro da passada 0..11 | -1, run, act: pose do ataque 0..10 }, o.gait = nome em GAIT.
       O jogador e os NPCs continuam em build(). */
    // legN = comprimento da perna; low = quanto anda agachado; lean = tronco para a frente; hd = cabeça [x, y]; S/Sr = passada andando/correndo;
    // lift = altura do pé; bob = sobe-desce; sway = gingado de lado; arm = balanço do braço; hand = mão da arma em repouso (a partir do ombro); ang = ângulo da arma; atk = golpe
    const GAIT = {
        goblin:   { legN: 6, low: 1.6, lean: 2.4, hd: [1.6, 1], S: 6.5, Sr: 9, lift: 2.4, bob: 0.8, sway: 1, arm: 2.6, hand: [2.5, 4.2], ang: 1.1, atk: 'stab', bow: 1 },
        orc:      { legN: 7, low: 0.8, lean: 1.6, hd: [1, 0.6], S: 7.5, Sr: 10, lift: 2, bob: 0.8, sway: 1.2, arm: 2.4, hand: [2.4, 4.6], ang: 0.5, atk: 'chop' },
        troll:    { legN: 7, low: 1.4, lean: 2.6, hd: [1.6, 1.2], S: 7, Sr: 9, lift: 1.8, bob: 0.9, sway: 1.4, arm: 2, hand: [2.6, 5.4], ang: 0.7, atk: 'smash' },
        skeleton: { legN: 7, low: 0, lean: 0.4, hd: [0.6, 0], S: 6, Sr: 8.5, lift: 1.3, bob: 0.5, sway: 0.6, arm: 1.4, hand: [2.8, 3.8], ang: 0.5, atk: 'chop' },
        darkmage: { legN: 7, low: 0, lean: 0.6, hd: [0.4, 0], S: 5, Sr: 7, lift: 1, bob: 0.4, sway: 0.5, arm: 0.8, hand: [3.4, 3.4], ang: 0.12, atk: 'cast' }
    };
    // golpe por quadro-chave: r = corpo avança, y = altura do salto, low = agacha, lean, hx/hy = mão a partir do ombro, a = ângulo da arma, f = pé da frente [x, ergue], b = pé de trás [x, ergue]
    const HIT = {
        // estocada: encolhe como mola com a faca junto do quadril, salta com o braço esticado, crava e pula para trás
        stab: {
            3: { r: -2, y: 0, low: 3, lean: 1.5, hx: -3, hy: 3, a: 1.4, f: [0, 0], b: [-3, 0] },
            4: { r: 2.5, y: 2.5, low: 0, lean: 3, hx: 2, hy: 1.5, a: 1.5, f: [5, 2], b: [-3, 0.5] },
            5: { r: 5.5, y: 2, low: 0.4, lean: 4, hx: 5.2, hy: 0.6, a: 1.6, f: [9, 1.5], b: [0, 2] },
            6: { r: 6.5, y: 0, low: 2, lean: 4.5, hx: 5.4, hy: 1.4, a: 1.75, f: [10, 0], b: [2, 0] },
            7: { r: 6, y: 0, low: 2.2, lean: 4, hx: 4.6, hy: 1.8, a: 1.8, f: [10, 0], b: [2, 0] },
            8: { r: 3, y: 1.5, low: 1, lean: 1.5, hx: 2.5, hy: 3, a: 1.3, f: [5, 2], b: [1, 1] },
            9: { r: 1, y: 0, low: 2.4, lean: 2, hx: 2.5, hy: 4, a: 1.1, f: [2.5, 0], b: [-1, 0] }
        },
        // corte: gira o tronco para trás com a arma no alto, pisa à frente e desce com o peso do corpo
        chop: {
            3: { r: -1, y: 0, low: 0.8, lean: -2.2, hx: -2.6, hy: -4, a: -0.9, f: [1, 1.5], b: [-2, 0] },
            4: { r: 1, y: 0, low: 0.2, lean: 0.5, hx: 1.5, hy: -4.6, a: 0.3, f: [5, 1.5], b: [-2, 0] },
            5: { r: 3, y: 0, low: 1, lean: 3, hx: 5, hy: -0.6, a: 1.5, f: [7, 0], b: [-2, 0] },
            6: { r: 4, y: 0, low: 2, lean: 4, hx: 4.4, hy: 3.6, a: 2.3, f: [7, 0], b: [-2, 0] },
            7: { r: 4, y: 0, low: 2, lean: 4, hx: 3.6, hy: 4.2, a: 2.45, f: [7, 0], b: [-2, 0] },
            8: { r: 2.5, y: 0, low: 1, lean: 2.4, hx: 3, hy: 4.2, a: 1.7, f: [4.5, 0], b: [-1.5, 0] },
            9: { r: 1, y: 0, low: 0.6, lean: 1, hx: 2.6, hy: 4.2, a: 1, f: [2, 0], b: [-1, 0] }
        },
        // esmagada: ergue a clava acima da cabeça com o corpo todo esticado e despenca dobrando os joelhos
        smash: {
            3: { r: -1, y: 0, low: -0.6, lean: -2.6, hx: -1.6, hy: -5.6, a: -0.6, f: [1, 0], b: [-2, 0] },
            4: { r: 0.5, y: 0, low: -0.6, lean: 0, hx: 2, hy: -5.6, a: 0.3, f: [4, 2], b: [-2, 0] },
            5: { r: 2.5, y: 0, low: 1.5, lean: 3.5, hx: 5.4, hy: -0.4, a: 1.5, f: [6, 0], b: [-2, 0] },
            6: { r: 3, y: 0, low: 3, lean: 5, hx: 4.6, hy: 4.4, a: 2.2, f: [6, 0], b: [-2, 0] },
            7: { r: 3, y: 0, low: 3, lean: 5, hx: 4.4, hy: 4.8, a: 2.25, f: [6, 0], b: [-2, 0] },
            8: { r: 2, y: 0, low: 2, lean: 3.6, hx: 3.4, hy: 5, a: 1.6, f: [4, 0], b: [-1.5, 0] },
            9: { r: 1, y: 0, low: 1.6, lean: 3, hx: 2.8, hy: 5.2, a: 1, f: [2, 0], b: [-1, 0] }
        },
        // feitiço: puxa o cajado para o peito inclinando para trás e projeta braço e tronco para a frente
        cast: {
            3: { r: -1, y: 0, low: 0.6, lean: -1.6, hx: 0.6, hy: 0.4, a: -0.35, f: [0, 0], b: [-1.5, 0] },
            4: { r: 0.5, y: 0.6, low: 0, lean: 0.4, hx: 3, hy: -1.6, a: 0.1, f: [2, 0.6], b: [-1.5, 0] },
            5: { r: 1.5, y: 0.8, low: 0, lean: 2, hx: 5.4, hy: -1.4, a: 0.55, f: [4, 0], b: [-1.5, 0] },
            6: { r: 2, y: 0, low: 0.4, lean: 2.6, hx: 5.6, hy: -0.4, a: 0.7, f: [4, 0], b: [-1.5, 0] },
            7: { r: 2, y: 0, low: 0.4, lean: 2.4, hx: 5.4, hy: 0, a: 0.65, f: [4, 0], b: [-1.5, 0] },
            8: { r: 1.2, y: 0, low: 0, lean: 1.4, hx: 4.4, hy: 1.6, a: 0.4, f: [2.5, 0], b: [-1, 0] },
            9: { r: 0.5, y: 0, low: 0, lean: 0.8, hx: 3.6, hy: 2.8, a: 0.2, f: [1, 0], b: [-0.5, 0] }
        }
    };
    const MDUTY = { walk: 0.6, run: 0.45 }, NW = 12;
    function mstep(ph, S, lift, duty) {   // pé no chão desliza para trás com o solo; no ar o calcanhar sobe primeiro e a perna dobra
        ph = ((ph % 1) + 1) % 1;
        if (ph < duty) { const k = ph / duty; return [S / 2 - S * k, 0, k > 0.8 ? 1 : 0]; }
        const u = (ph - duty) / (1 - duty), e = u * u * (3 - 2 * u); return [-S / 2 + S * e, lift * sin(PI * Math.pow(u, 0.75)), u < 0.4 ? 1 : 0];
    }
    function mpose(o) {
        const G = GAIT[o.gait], m = o.mob, act = m.act | 0, rest = { r: 0, y: 0, low: G.low, lean: G.lean, hx: G.hand[0], hy: G.hand[1], a: G.ang, f: [1.5, 0], b: [-1.5, 0] };
        const q = { G, act, sway: 0, far: [-2, 3.6], hdy: 0 };
        if (act > 0 && act < 10) {
            const T = HIT[G.atk], k = act < 3 ? act / 3 : 1, to = T[Math.max(3, act)], L = (a, b) => a + (b - a) * k;
            for (const n of ['r', 'y', 'low', 'lean', 'hx', 'hy', 'a']) q[n] = L(rest[n], to[n]);
            q.near = [L(rest.f[0], to.f[0]), to.f[1] * (k === 1 ? 1 : 0), 0]; q.farF = [L(rest.b[0], to.b[0]), to.b[1] * (k === 1 ? 1 : 0), act >= 5 && act <= 7 ? 1 : 0];
            q.far = act <= 3 ? [3, 2] : act <= 7 ? [-4.2, 1.6] : [-2.5, 3.2];   // o outro braço contrabalança: aponta para a frente ao armar, vai para trás no golpe
            q.wind = act <= 3 ? k : act === 4 ? 0.7 : 0; q.hit = act < 4 ? 0 : act === 4 ? 0.3 : act === 5 ? 0.75 : act <= 7 ? 1 : act === 8 ? 0.6 : 0.25;
            return q;
        }
        Object.assign(q, rest, { near: [rest.f[0], 0, 0], farF: [rest.b[0], 0, 0], wind: 0, hit: 0 });
        if (m.w < 0 && o.br) { if (o.br === 1) q.hdy = 1; else { q.low += 1; q.hy += 0.4; } }   // parado, respira como os moradores
        if (m.w >= 0) {
            const g = m.run ? 'run' : 'walk', t = m.w / NW, S = m.run ? G.Sr : G.S, li = G.lift * (m.run ? 1.4 : 1), c1 = cos(2 * PI * t);
            q.near = mstep(t, S, li, MDUTY[g]); q.farF = mstep(t + 0.5, S, li, MDUTY[g]);
            // corpo mais baixo quando os dois pés estão no chão, mais alto quando passa por cima da perna de apoio (na corrida é o contrário)
            q.low += (m.run ? -1.2 : 1) * G.bob * cos(4 * PI * (t - 0.05)) + (m.run ? 0.5 : 0); q.lean += (m.run ? 1.2 : 0) + 0.4 * cos(4 * PI * (t - 0.05));
            q.hdy = 0.5 * cos(4 * PI * (t - 0.12));
            // braços cruzados com as pernas: a mão de perto vai para trás quando a perna de perto vai para a frente
            q.hx -= G.arm * 0.6 * c1; q.a -= 0.18 * c1; q.far = [G.arm * c1 * 1.2 + 0.4, 3.9 - Math.abs(c1) * 0.6];
            q.sway = sin(2 * PI * (t - 0.05)) * G.sway;
        }
        return q;
    }
    function shear(B, rows, x, y, P, lean) { const n = rows.length; rows.forEach((r, j) => B.map([r], x + Math.round(lean * (1 - (j + 0.5) / n)), y + j, P)); }
    function joint(x0, y0, x1, y1, l1, l2, bend) {   // ponto do joelho / cotovelo
        const dx = x1 - x0, dy = y1 - y0, d = Math.max(0.01, Math.hypot(dx, dy)), dd = Math.min(d, l1 + l2 - 0.02), a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        return [x0 + dx / d * a - dy / d * h * bend, y0 + dy / d * a + dx / d * h * bend];
    }
    function bone(B, x0, y0, x1, y1, w, cols) { for (let i = 0; i < w; i++) B.line(x0 + i - (w - 1) / 2, y0, x1 + i - (w - 1) / 2, y1, cols[Math.min(i, cols.length - 1)]); }
    function buildMob(o) {
        const B = new PX.Buf(74, 72), R = Math.round, q = mpose(o), G = q.G, view = o.view || 'front', wk = o.wpn;
        B.set = (x, y, c) => PX.Buf.prototype.set.call(B, Math.floor(x) + 8, Math.floor(y) + 6, c);   // margem para o golpe não ser cortado
        B.get = (x, y) => PX.Buf.prototype.get.call(B, x + 8, y + 6);
        const PF = PX.pal({ x: o.fur || '#6a5642', leather: '#5a3a24' }), PH = PX.pal({ metal: o.helmCol || '#b9c2cc', c1: o.helmCol || '#b9c2cc' }), PS = PX.pal({ metal: o.shieldCol || '#9aa3ad' }), PA = PX.pal({ metal: o.armor || '#aab3bd' });
        const P = PX.pal({ skin: o.skin, hair: o.hair || '#1c1410', c1: o.brute ? o.skin : o.shirt, c2: o.pants, metal: '#aab3bd', leather: o.boots || '#5a3a24', extra: { '1': PX.mix(o.skin, '#e05050', 0.35) } }), P2 = PX.pal({ leather: o.boots ? PX.ramp(o.boots)[1] : '#3a2618' });
        const over = (when, x, y, xh, yh) => { if (o.over) o.over({ B, P, when, view, x, y, xh, yh, q, act: q.act, W: o.mob.w }); };   // peças próprias de cada mob (pixelfolk.js): 'under' atrás de tudo, 'body' sobre o tronco, 'head' sobre a cabeça, 'top' por cima de tudo
        const feetY = FY - 1, legN = G.legN, thick = o.brute ? 3 : 2, ll = (legN - 0.4) / 2 + 0.5;
        const hipY = feetY - 1 - legN + q.low - q.y, side = view === 'side', back = view === 'back';
        const ears = (x, y) => {
            if (o.ears !== 'goblin') return;
            if (side) { B.set(x + 2, y + 3, P.s); B.set(x + 1, y + 3, P.S); B.set(x, y + 2, P.S); B.set(x - 1, y + 1, P.s); B.set(x - 2, y + 1, P.k); B.set(x + 1, y + 4, P.k); B.set(x, y + 3, P.k); }
            else [[-1, 3, P.S], [-2, 3, P.S], [-3, 2, P.s], [-4, 1, P.s], [-1, 4, P.s], [-2, 4, P.k]].forEach(e => { B.set(x + e[0], y + e[1], e[2]); B.set(x + 7 - e[0], y + e[1], e[2] === P.S ? P.s : P.k); });
        };
        const robe = (cx, top, trail) => {   // barra do manto: atrasa em relação ao corpo e abre com a passada
            const n = Math.max(3, R(feetY - top) + 1), dir = side ? 0 : 1;
            for (let j = 0; j < n; j++) { const w = 6 + (dir ? 2 : 0) + (j >> 1), x0 = R(cx - w / 2 - trail * j / n); B.rect(x0, R(top) + j, w, 1, j === n - 1 ? P.A : P.c); B.set(x0, R(top) + j, P.C); B.set(x0 + w - 1, R(top) + j, P.A); if (j > 1 && !back) B.set(x0 + (w >> 1), R(top) + j, P.a); }
        };
        if (side) {
            const x = X0 - 1 + R(q.r), hx = x + 4, y = R(hipY) - 15, lean = q.lean, sx = x + 4 + lean, sy = y + 9.5, xh = x + R(lean + G.hd[0]), yh = y + R(G.hd[1] + q.hdy + Math.max(0, lean - 2) * 0.5);
            const leg = (f, far) => {
                const fx = X0 + 3 + f[0] * (q.act ? 1 : 1), fy = feetY - 2 - f[1], c1 = far ? P.q : P.p, c2 = far ? P.Q : P.q;
                const [kx, ky] = joint(hx, hipY, fx, fy, ll, ll, -1);
                bone(B, hx, hipY, kx, ky, thick, [far ? P.q : P.P, c1, c2]); bone(B, kx, ky, fx, fy, thick, [c1, c1, c2]);
                const bx = R(fx) - 2, by = R(fy) + 1, pal = far ? P2 : P;
                if (f[2]) B.map(M(`|vL...|\n|vllLv|\n|.vvV.|`), bx, by - 1, pal); else B.map(BOOT_S, bx, by, pal);   // calcanhar erguido ao sair do chão
            };
            const hand = [sx + q.hx, sy + q.hy], fh = [sx - 1 + q.far[0], sy + q.far[1]], al = o.brute ? 3.1 : 2.8;
            const arm = (h, far) => {
                const [ex, ey] = joint(sx - (far ? 0.5 : 0), sy, h[0], h[1], al, al, 1), w = o.brute ? 3 : 2, C = far ? [P.a, P.A] : [P.C, P.c, P.a];
                if (!far) { bone(B, sx, sy, ex, ey, w + 1, [P.A, P.C, P.c, P.a]); } else bone(B, sx - 0.5, sy, ex, ey, w, C);
                bone(B, ex, ey, h[0], h[1], w, C); B.set(R(h[0]), R(h[1]), far ? P.k : P.S); B.set(R(h[0]) + 1, R(h[1]), P.k); B.set(R(h[0]), R(h[1]) + 1, P.k);
            };
            over('under', x + R(lean * 0.5), y, xh, yh); arm(fh, true); if (o.shield) B.map(SHIELD_SIDE, R(fh[0]) + 1, R(fh[1]) - 3, PS);
            leg(q.farF, true); leg(q.near, false);
            if (o.robe) robe(hx, hipY - 1, o.mob.w >= 0 ? 2 : q.act ? q.r * 0.8 : 0);
            shear(B, TORSO_S, x + 1, y + 8, P, lean);
            if (o.ribs) for (let j = 0; j < 3; j++) B.line(x + 3 + R(lean * (1 - (j * 2 + 1.5) / 7)), y + 9 + j * 2, x + 5 + R(lean * (1 - (j * 2 + 1.5) / 7)), y + 9 + j * 2, P.K);
            if (o.brute) { for (let i = 0; i < 5; i++) B.set(x + 2 + (i >> 1) + R(lean * (1 - (i + 1.5) / 7)), y + 9 + i, P.v); B.map(M(`|vvyv|\n|jJjx|\n|jjxX|\n|.xX.|`), x + 2, y + 13, PF); }
            if (o.armor) B.map(PLATE_S, x + 2 + R(lean * 0.7), y + 8, PA);
            over('body', x + R(lean * 0.5), y, xh, yh);
            for (let i = 0; i < 3; i++) B.set(R(sx) - 1 + i, Math.min(y + 8, yh + 8), P.k);   // pescoço
            B.map(HEAD_S, xh, yh, P); B.set(xh + 2, yh + 4, P.k); B.set(xh + 2, yh + 5, P.K); B.set(xh + 3, yh + 5, P.k);
            if (o.race === 'orc') B.set(xh + 7, yh + 6, P.w);
            ears(xh, yh); faceSide(B, o, xh, yh, P);
            if (o.brute) bruteHead(B, o, xh, yh, P, 'side');
            if (!o.bald && !o.ribs && (!o.robe || o.mane)) { B.map(HAIR_S, xh - 1, yh - 2, P); if (o.hairStyle === 4 || o.hairStyle === 5) B.map(HAIR_S_LONG, xh - 1, yh + 6, P); if ((o.hairStyle | 0) === 2) B.map(SPIKES_B, xh - 2, yh - 3, P); }
            if (o.beard) B.map(BEARD_S, xh + 2, yh + 5, PX.pal({ hair: o.beard }));
            hat(B, o, 'side', xh, yh, P, PH); over('head', x, y, xh, yh);
            if (wk) weapon(B, wk, hand[0], hand[1], q.a, o.wpnCol, 0, '');
            arm(hand, false);
            if (o.brute) B.map(FUR_PAD, R(sx) - 2, R(sy) - 2, PF);
            if (o.armor) B.map(PAULD_L, R(sx) - 1, R(sy) - 1, PA);
            over('top', x, y, xh, yh); if (o.over) o.over({ B, P, when: 'hand', view, x: R(hand[0]), y: R(hand[1]), xh, yh, q, act: q.act, W: o.mob.w });
        } else {
            const sg = back ? -1 : 1, dep = 0.42, sw = R(q.sway), dy = R(q.r * dep * sg), dl = R(Math.max(0, q.lean - G.lean) * 0.4 * sg);
            const x = X0 + sw, y = R(hipY) - 15 + dy, xh = X0 + R(q.sway * 1.3), yh = y + (back ? 0 : R(G.hd[1] * 0.8 + q.hdy)) + dl;
            const leg = (f, s) => {
                const jx = x + 3.5 + s * 2, fx = X0 + 3.5 + s * (2 + (G.bow || 0) * 0.6), fy = feetY - 1 - R(f[1]) + R(f[0] * dep * sg * (q.act ? 0.7 : 0.55)), my = (hipY + dy + fy) / 2, mx = (jx + fx) / 2 + s * (G.bow ? 1 : 0.3);
                bone(B, jx, hipY + dy, mx, my, 3, [P.P, P.p, P.q]); bone(B, mx, my, fx, fy, 3, [P.p, P.p, P.q]); B.map(BOOT_F, R(fx) - 2 + (s > 0 ? 1 : 0), fy, P, s > 0);
            };
            const wa = back ? 1 : -1, hN = [0, 0], first = back ? 1 : -1;   // lado da tela da mão da arma: a perna "de perto" fica do lado dela
            const cN = o.mob.w >= 0 ? cos(2 * PI * o.mob.w / NW) : 0, wy = R(-q.wind * 5 + (q.act > 4 ? q.hit * 2 * sg : 0) - cN * G.arm * 0.4 * sg), oy = R(cN * G.arm * 0.4 * sg + q.wind * 1);
            over('under', x, y, xh, yh);
            leg(q.farF, -first); leg(q.near, first);
            const ang = back ? 0.3 + q.wind * 0.8 - q.hit * 1.3 : G.atk === 'cast' ? -0.1 + q.hit * 0.1 : -0.3 + q.wind * 0.9 - q.hit * 2.4;
            const whx = back ? x + 9 : x - 2, why = y + 14 + wy;
            if (wk && back) weapon(B, wk, whx, why, ang, o.wpnCol, 0, '');
            if (o.robe) robe(x + 4, hipY + dy - 1, -q.sway);
            B.map(back ? TORSO_B : o.sex === 'f' ? TORSO_FF : TORSO_F, x, y + 8, P); if (o.armor) B.map(back ? PLATE_B : PLATE_F, x, y + 8, PA);
            if (o.race === 'orc') { B.set(x - 1, y + 9, P.C); B.set(x + 8, y + 9, P.a); }
            if (o.brute) bruteFront(B, o, x, y, P, PF, back, 0);
            if (o.ribs) B.map(back ? RIBS_B : RIBS_F, x, y + 9, P);
            const aL = back ? oy : wy, aR = back ? wy : oy, armF = (map, ax, d) => { if (d > -3) B.map(map, ax, y + 9 + Math.max(-1, d), P); else { const n = -d; B.map(map.slice(0, 2), ax, y + 9, P); B.map([map[4], map[5]], ax, y + 14 + d, P); for (let j = 0; j < 3; j++) B.map([map[2]], ax, y + 9 - Math.min(n - 3, 1) + j, P); } };
            armF(ARM_L, x - 2, aL); armF(ARM_R, x + 8, aR);
            if (o.brute) B.map(FUR_PAD, back ? x + 6 : x - 3, y + 7, PF);
            if (o.armor) { B.map(PAULD_L, x - 2, y + 8 + Math.max(-1, aL), PA); B.map(PAULD_R, x + 8, y + 8 + Math.max(-1, aR), PA); }
            over('body', x, y, xh, yh);
            B.map(back ? HEAD_B : o.sex === 'f' ? HEAD_FF : HEAD_F, xh, yh, P);
            if (o.ears !== 'goblin') { B.set(xh - 1, yh + 4, P.s); B.set(xh - 1, yh + 5, P.k); B.set(xh + 8, yh + 4, P.k); B.set(xh + 8, yh + 5, P.K); } else ears(xh, yh);
            if (o.race === 'orc' && !back) { B.set(xh + 2, yh + 6, P.W); B.set(xh + 5, yh + 6, P.W); }
            if (!back) faceFront(B, o, xh, yh, P);
            if (o.brute) bruteHead(B, o, xh, yh, P, view);
            if (!o.bald && !o.ribs && (!o.robe || o.mane)) { if (back) { B.map(HAIR_B, xh - 1, yh - 2, P); if (o.hairStyle === 4 || o.hairStyle === 5) B.map(HAIR_B_LONG, xh - 1, yh + 6, P); if ((o.hairStyle | 0) === 2) B.map(SPIKES_B, xh - 1, yh - 3, P); } else B.map(HAIR_F[o.hairStyle | 0], xh - 1, yh - HAIR_F_DY[o.hairStyle | 0], P); }
            if (o.beard && !back) B.map(BEARD_F, xh, yh + 4, PX.pal({ hair: o.beard }));
            hat(B, o, view, xh, yh, P, PH); over('head', x, y, xh, yh);
            if (o.shield) { if (back) B.map(SHIELD_SIDE, x - 3, y + 11 + oy, PS); else B.map(o.shield === 'heater' ? SHIELD_HEATER : SHIELD_ROUND, x + 7, y + 12 + oy, PS); }
            if (wk && !back) { weapon(B, wk, whx + 1, why, ang, o.wpnCol, 0, ''); B.set(whx, why, P.S); B.set(whx + 1, why, P.s); }
            over('top', x, y, xh, yh);
        }
        B.outline();
        return B;
    }
    const cycOf = g => ({ walk: GAIT[g].S / MDUTY.walk, run: GAIT[g].Sr / MDUTY.run });

    function key(o) { return ['h', o.view, o.step == null ? o.frame : 's' + o.step, o.at == null ? 'k' + Math.round((o.atk || 0) * 8) : 'p' + Math.round(o.at * 10), o.br | 0, o.bl ? 1 : 0, STYLE.face, o.sex, o.race, o.hairStyle, o.skin, o.hair, o.shirt, o.pants, o.beard, o.armor, o.robe ? 1 : 0, o.helm, o.helmCol, o.wpn, o.wpnCol, o.wpnForm, o.shield, o.shieldCol, o.apron, o.cape, o.pack ? 1 : 0, o.prop, o.mini ? 1 : 0, o.ears, o.face, o.glow, o.ribs ? 1 : 0, o.brute ? 1 : 0, o.fur, o.bald ? 1 : 0, o.sit | 0, o.lift | 0, o.sink | 0, o.mask ? 1 : 0, o.draco || '', o.outfit || '', o.oid || '', o.mane ? 1 : 0, o.ride ? 1 : 0, o.box | 0, o.mnt ? 1 : 0, o.kid ? 1 : 0, o.skirt | 0, o.sleeve || '', o.band || '', o.trim || '', o.veil || '', o.hu | 0].join('|') + (o.mob ? '|' + o.gait + '|' + o.mob.w + '|' + (o.mob.run ? 1 : 0) + '|' + o.mob.act : ''); }
    function frameCanvas(o) { return PX.cached(key(o), () => (o.mob ? buildMob(o) : build(o)).canvas()); }
    PX.dracoPal = dracoPal;
    PX.Hum = { W, H, FX, FY, MFX: FX + 8, MFY: FY + 6, frameCanvas, build, cycOf, GAIT, grow, handOf, style: STYLE };
})(typeof window !== 'undefined' ? window : globalThis);
