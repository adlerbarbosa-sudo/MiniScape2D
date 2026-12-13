/* ============================================================
   MiniScape 2D - PIXEL ART: humanoides (jogador e NPCs)
   Quadro 44x52 px; pés em (FX,FY). Vistas: front / back / side (olhando p/ direita).
   Proporção ~1:3 (cabeça 8x8, tronco 8x7, pernas 7, botas 2).
   Quadros de andar: 0 parado, 1 passo, 2 parado, 3 outro passo. atk 0..1 = golpe.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M;
    const W = 44, H = 52, FX = 22, FY = 47;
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
    const SHIELD_SIDE = M(`
|nm|
|Mm|
|Mm|
|mN|
|nN|`);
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
        if (kind === 'staff') { L(-4, 12, wr[1]); L(-4, 12, wr[0], 1); const p = at(14); B.disc(p[0], p[1], 2.2, 2.2, mr[1]); B.disc(p[0] - 0.4, p[1] - 0.4, 1.5, 1.5, mr[3]); B.set(Math.round(p[0] - 1), Math.round(p[1] - 1), '#ffffff'); return; }
        if (kind === 'spear') { L(-6, 14, wr[1]); const p = at(15); B.line(p[0] - nx, p[1] - ny, p[0] + nx, p[1] + ny, mr[1]); L(15, 18, mr[3]); L(16, 17, mr[2], 1); return; }
        if (kind === 'rod') { L(-3, 15, wr[1]); L(-3, 2, lr[0]); return; }
        if (kind === 'net') { L(-3, 5, wr[1]); const p = at(8.5); for (let i = 0; i < 20; i++) { const th = i / 20 * 2 * PI; B.set(Math.round(p[0] + cos(th) * 3.2), Math.round(p[1] + sin(th) * 3.2), '#d8cfb0'); } B.set(Math.round(p[0]), Math.round(p[1]), '#b8ad8c'); return; }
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
        if (wp.tool === 'ranged') return 'bow'; if (wp.tool === 'magic') return 'staff'; if (wp.tool === 'axe') return 'axe'; if (wp.tool === 'pickaxe') return 'pickaxe'; if (wp.tool === 'net') return 'net'; if (wp.tool === 'rod') return 'rod';
        if (/dagger|knife|shiv|dirk/.test(n)) return 'dagger'; if (/mace|club|hammer|flail|maul/.test(n)) return 'mace'; if (/scimitar|sabre|saber|katana|cutlass|curved/.test(n)) return 'curved'; if (/great|claymore|2h|zweih|executioner/.test(n)) return 'great';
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

    /* ================= MONTAGEM DO QUADRO ================= */
    // o: { view, frame, atk(0..1), sex, race, hairStyle, skin, hair, shirt, pants, beard(cor|null), iris,
    //      armor(cor|null), robe(bool), helm, helmCol, wpn(kind|null), wpnCol, shield(null|'round'|'heater'), shieldCol,
    //      apron(cor), cape(cor), pack(bool), prop, mini(bool), ears, face, glow, ribs }
    function build(o) {
        const B = new PX.Buf(W, H);
        const view = o.view || 'front', f = o.frame | 0, F = o.sex === 'f', race = o.race || 'human';
        const shirt = o.brute ? (o.skin || '#5b7a3a') : (o.armor || o.shirt || '#3b7dd8');
        const PF = PX.pal({ x: o.fur || '#6a5642', leather: '#5a3a24' });
        const P = PX.pal({ skin: o.skin || '#f1c27d', hair: o.hair || '#6b4a2a', c1: shirt, c2: o.pants || '#4a3a2a', metal: o.armor || o.helmCol || '#aab3bd', leather: '#5a3a24', iris: o.iris || '#3a2a1a', extra: { '1': PX.mix(o.skin || '#f1c27d', '#e05050', 0.35) } });
        const PH = PX.pal({ metal: o.helmCol || '#b9c2cc', c1: o.helmCol || '#b9c2cc' });
        const PS = PX.pal({ metal: o.shieldCol || '#9aa3ad' });
        const atk = o.atk || 0;
        const dwarf = race === 'dwarf', big = race === 'orc';
        const legN = o.mini ? 3 : dwarf ? 4 : 7;
        const bob = (f === 1 || f === 3) ? -1 : 0;
        const feetY = FY - 1;
        const legTop = feetY - 1 - legN;
        const x = X0, y = legTop - 7 - 8 + bob;   // cabeça acima do tronco (tronco tem 7 linhas)
        const hs = (o.hairStyle | 0) & 7, long = hs === 4 || hs === 5;
        const hatCovers = o.helm && o.helm !== 'crown' && o.helm !== 'straw' && o.helm !== 'chef' && o.helm !== 'mitre';
        const beard = o.beard ? PX.pal({ hair: o.beard }) : null;
        const wk = o.wpn || null;
        // golpe: 0..0.35 prepara (arma para trás), depois desce rápido
        const wind = atk > 0 && atk < 0.35 ? atk / 0.35 : 0, hit = atk >= 0.35 ? (atk - 0.35) / 0.65 : 0;
        const raise = atk > 0.05 ? -Math.round(2 * (wind || (1 - hit))) : 0;
        if (view === 'side') {
            const step = f === 1 ? 1 : f === 3 ? -1 : 0;
            const hipX = x + 4, hipY = legTop;
            if (o.cape) { const pc = PX.pal({ c1: o.cape }); for (let j = 0; j < 13; j++) B.line(x + 1 - (j > 7 ? 1 : 0), y + 9 + j, x + 3, y + 9 + j, j > 10 ? pc.a : pc.c); }
            const leg = (fx, far) => { const c1 = far ? P.q : P.p, c2 = far ? P.Q : P.q; B.line(hipX - 1, hipY, fx - 1, feetY - 2, c1); B.line(hipX, hipY, fx, feetY - 2, c2); B.map(BOOT_S, fx - 2, feetY - 1 - (far && step ? 1 : 0), far ? PX.pal({ leather: '#3a2618' }) : P); };
            leg(hipX - step * 3, true);
            const swing = step * 2;
            if (!o.robe) { B.line(x + 3, y + 10, x + 3 + swing, y + 14, P.a); B.set(x + 3 + swing, y + 15, P.k); }
            if (o.pack) B.map(M(`
|.vlv|
|vlLl|
|vlll|
|vlll|
|.vv.|`), x - 1, y + 9, P);
            if (o.shield && wk === 'bow') B.map(SHIELD_SIDE, x, y + 10, PS);
            leg(hipX + step * 3, false);
            B.map(TORSO_S, x + 1, y + 8, P);
            if (o.armor) { B.map(PLATE_S, x + 2, y + 8, P); }
            if (o.brute) { B.set(x + 5, y + 11, P.k); for (let i = 0; i < 5; i++) B.set(x + 2 + (i >> 1), y + 9 + i, P.v); B.map(M(`|vvyv|\n|jJjx|\n|jjxX|\n|.xX.|`), x + 2, y + 13, PF); }
            if (o.apron) { const pa = PX.pal({ c2: o.apron }); for (let j = 0; j < 7; j++) B.line(x + 5, y + 10 + j, x + 6, y + 10 + j, j % 3 ? pa.p : pa.q); }
            if (o.robe) { for (let j = 0; j < legN + 1; j++) { B.line(x + 1 - (j >> 2), legTop + j, x + 6 + (j >> 2), legTop + j, j === legN ? P.A : (j & 1 ? P.c : P.a)); B.set(x + 2, legTop + j, P.C); } }
            B.map(HEAD_S, x, y, P);
            B.set(x + 2, y + 4, P.k); B.set(x + 2, y + 5, P.K); B.set(x + 3, y + 5, P.k);   // orelha
            if (race === 'elf') { B.set(x + 2, y + 3, P.s); B.set(x + 1, y + 2, P.s); B.set(x + 1, y + 3, P.k); }
            if (race === 'orc') B.set(x + 7, y + 6, P.w);
            if (F) B.set(x + 7, y + 4, P.e);
            if (o.ears === 'goblin') { B.set(x + 2, y + 3, P.s); B.set(x + 1, y + 3, P.S); B.set(x, y + 2, P.S); B.set(x - 1, y + 1, P.s); B.set(x - 2, y + 1, P.k); B.set(x + 1, y + 4, P.k); B.set(x, y + 3, P.k); }
            faceSide(B, o, x, y, P);
            if (o.brute) bruteHead(B, o, x, y, P, 'side');
            if (!o.bald && (!hatCovers || o.helm === 'hood')) {
                B.map(HAIR_S, x - 1, y - 2, P);
                if (long) B.map(HAIR_S_LONG, x - 1, y + 6, P);
                if (hs === 6) B.map(TAIL_S, x - 3, y, P);
                if (hs === 7) B.map(BUN, x - 1, y - 5, P);
                if (hs === 2) B.map(SPIKES_B, x - 2, y - 3, P);
                if (hs === 3) { B.line(x, y + 5, x, y + 7, P.g); B.line(x + 1, y + 5, x + 1, y + 6, P.h); }
            }
            if (beard) B.map(BEARD_S, x + 2, y + 5, beard);
            hat(B, o, 'side', x, y, P, PH);
            // braço da frente + arma (o braço sai do ombro e vai até a mão)
            const ang = wk === 'bow' ? PI / 2 : 0.3 - wind * 1.1 + hit * 2.3;
            const hxp = x + 4 + (wk ? Math.round(sin(ang) * 3) + 1 : -swing), hyp = y + 14 + raise - (wk ? Math.round((1 - cos(ang)) * 1.5) : 0);
            if (wk) weapon(B, wk, hxp, hyp - 1, ang, o.wpnCol, o.t, o.wpnForm);
            if (o.prop) prop(B, o.prop, hxp, hyp - 1, 'side');
            if (o.armor) { B.map(PAULD_L, x + 3, y + 8, P); }
            if (o.brute) B.map(FUR_PAD, x + 2, y + 7, PF);
            if (wk || o.prop) { B.line(x + 3, y + 9, hxp - 1, hyp - 1, P.A); B.line(x + 4, y + 9, hxp, hyp - 1, P.C); B.line(x + 5, y + 9, hxp + 1, hyp - 1, P.a); B.set(hxp, hyp, P.s); B.set(hxp + 1, hyp, P.k); }
            else {   // braço solto ao lado do corpo: manga com borda escura (não some no tronco) e a mão na altura do quadril, balançando com o passo
                const hx2 = x + 3 + swing;
                for (let j = 0; j < 5; j++) { const ax = Math.round(x + 3 + (hx2 - x - 3) * j / 5); B.set(ax - 1, y + 9 + j, P.A); B.set(ax, y + 9 + j, j < 2 ? P.C : P.c); B.set(ax + 1, y + 9 + j, P.a); }
                B.set(hx2, y + 14, P.s); B.set(hx2 + 1, y + 14, P.k); B.set(hx2, y + 15, P.k);
            }
        } else {
            const back = view === 'back';
            const lUp = f === 1 ? 1 : 0, rUp = f === 3 ? 1 : 0;
            if (!back && o.cape) { const pc = PX.pal({ c1: o.cape }); B.rect(x - 1, y + 9, 10, 14, pc.a); }
            if (back && o.shield && wk === 'bow') B.map(SHIELD_ROUND, x, y + 9, PS);
            const la = f === 1 ? -1 : f === 3 ? 1 : 0;
            const whx = back ? x + 9 : x - 2, why = y + 14 + raise + (back ? (la < 0 ? 1 : 0) : (la > 0 ? 1 : 0));
            const ang = wk === 'bow' ? -PI / 2 : (back ? 0.3 + wind * 0.8 - hit * 1.0 : -0.3 + wind * 0.9 - hit * 2.1);
            if (wk && back) weapon(B, wk, whx, why, ang, o.wpnCol, o.t, o.wpnForm);
            // pernas
            B.map(LEG_L.slice(7 - legN), x + 1, legTop + lUp, P); B.map(LEG_R.slice(7 - legN), x + 4, legTop + rUp, P);
            B.map(BOOT_F, x, feetY - 1 - lUp, P); B.map(BOOT_F, x + 4, feetY - 1 - rUp, P, true);
            if (o.robe) { for (let j = 0; j < legN + 2; j++) { const w = 8 + (j >> 1); B.rect(x + 4 - (w >> 1), legTop - 1 + j, w, 1, j >= legN + 1 ? P.A : P.c); B.set(x + 4 - (w >> 1), legTop - 1 + j, P.a); B.set(x + 3 + (w >> 1) + (w & 1), legTop - 1 + j, P.A); if (!back) B.set(x + 3, legTop - 1 + j, P.a); } }
            B.map(back ? TORSO_B : (F ? TORSO_FF : TORSO_F), x, y + 8, P);
            if (big) { B.set(x - 1, y + 9, P.C); B.set(x + 8, y + 9, P.a); }
            if (o.armor) B.map(back ? PLATE_B : PLATE_F, x, y + 8, P);
            if (o.brute) bruteFront(B, o, x, y, P, PF, back, la);
            if (o.ribs) B.map(back ? RIBS_B : RIBS_F, x, y + 9, P);
            if (o.apron && !back) { const pa = PX.pal({ c2: o.apron }); B.rect(x + 2, y + 10, 4, 9, pa.p); B.rect(x + 2, y + 10, 1, 9, pa.P); B.rect(x + 5, y + 10, 1, 9, pa.q); }
            if (o.pack && back) B.map(M(`
|.vllv.|
|vlLLlv|
|vlLllv|
|vllllv|
|vvyvvv|
|.vvvv.|`), x + 1, y + 9, P);
            // braços: o da arma sobe/desce com o golpe
            const armWy = (!back) ? raise : 0, armSy = back ? raise : 0;
            B.map(ARM_L, x - 2, y + 9 + (la > 0 ? 1 : 0) + armWy, P); B.map(ARM_R, x + 8, y + 9 + (la < 0 ? 1 : 0) + armSy, P);
            if (o.armor) { B.map(PAULD_L, x - 2, y + 8 + armWy, P); B.map(PAULD_R, x + 8, y + 8 + armSy, P); }
            if (o.brute) { if (back) B.map(FUR_PAD, x + 6, y + 7 + armSy, PF); else B.map(FUR_PAD, x - 3, y + 7 + armWy, PF); }
            // cabeça
            B.map(back ? HEAD_B : (F ? HEAD_FF : HEAD_F), x, y, P);
            if (race === 'elf') { B.set(x - 1, y + 4, P.s); B.set(x - 1, y + 3, P.s); B.set(x - 2, y + 2, P.S); B.set(x + 8, y + 4, P.k); B.set(x + 8, y + 3, P.k); B.set(x + 9, y + 2, P.s); }
            else if (o.ears !== 'goblin') { B.set(x - 1, y + 4, P.s); B.set(x - 1, y + 5, P.k); B.set(x + 8, y + 4, P.k); B.set(x + 8, y + 5, P.K); }
            if (o.ears === 'goblin') { [[-1, 3, P.S], [-2, 3, P.S], [-3, 2, P.s], [-4, 1, P.s], [-1, 4, P.s], [-2, 4, P.k]].forEach(q => { B.set(x + q[0], y + q[1], q[2]); B.set(x + 7 - q[0], y + q[1], q[2] === P.S ? P.s : P.k); }); }
            if (race === 'orc' && !back) { B.set(x + 2, y + 6, P.W); B.set(x + 5, y + 6, P.W); }
            if (!back) faceFront(B, o, x, y, P);
            if (o.brute) bruteHead(B, o, x, y, P, view);
            if (!o.bald && (!hatCovers || o.helm === 'hood')) {
                if (back) {
                    B.map(HAIR_B, x - 1, y - 2, P);
                    if (long) B.map(HAIR_B_LONG, x - 1, y + 6, P);
                    if (hs === 6) B.map(TAIL_B, x + 3, y + 6, P);
                    if (hs === 7) B.map(BUN, x + 1, y - 5, P);
                    if (hs === 2) B.map(SPIKES_B, x - 1, y - 3, P);
                } else B.map(HAIR_F[hs], x - 1, y - HAIR_F_DY[hs], P);
            }
            if (beard && !back) B.map(BEARD_F, x, y + 4, beard);
            hat(B, o, view, x, y, P, PH);
            if (!back && o.shield && wk !== 'bow') B.map(o.shield === 'heater' ? SHIELD_HEATER : SHIELD_ROUND, x + 7, y + 12 + (la < 0 ? 1 : 0), PS);
            if (back && o.shield && wk !== 'bow') B.map(SHIELD_SIDE, x - 3, y + 11, PS);
            if (wk && !back) weapon(B, wk, whx + 1, why, ang, o.wpnCol, o.t, o.wpnForm);
            if (o.prop) prop(B, o.prop, back ? x + 9 : x + 9, y + 14, view);
        }
        B.outline();
        return B;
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
        if (map[kind]) { weapon(B, map[kind], hx, hy, view === 'side' ? 0.15 : 0.1, kind === 'cross' ? '#e6c24a' : kind === 'staff' ? '#5ab0ff' : '#b9c2cc'); return; }
        const P = PX.pal({ leather: kind === 'book' ? '#7a2b2b' : kind === 'sack' ? '#a8865a' : '#c9a25a' });
        if (kind === 'mug') B.map(M(`|wWw.|\n|lLlv|\n|lLlv|\n|vvv.|`), hx - 1, hy - 3, P);
        else if (kind === 'book') B.map(M(`|vlll|\n|vyYl|\n|vlll|\n|vvvv|`), hx - 1, hy - 3, P);
        else if (kind === 'scroll') B.map(M(`|.ww|\n|wWw|\n|wrw|\n|ww.|`), hx - 1, hy - 4, P);
        else if (kind === 'sack') B.map(M(`|.vv.|\n|vlLl|\n|lLll|\n|vllv|`), hx - 1, hy - 2, P);
    }


    function key(o) { return ['h', o.view, o.frame, Math.round((o.atk || 0) * 8), o.sex, o.race, o.hairStyle, o.skin, o.hair, o.shirt, o.pants, o.beard, o.armor, o.robe ? 1 : 0, o.helm, o.helmCol, o.wpn, o.wpnCol, o.wpnForm, o.shield, o.shieldCol, o.apron, o.cape, o.pack ? 1 : 0, o.prop, o.mini ? 1 : 0, o.ears, o.face, o.glow, o.ribs ? 1 : 0, o.brute ? 1 : 0, o.fur, o.bald ? 1 : 0].join('|'); }
    function frameCanvas(o) { return PX.cached(key(o), () => build(o).canvas()); }
    PX.Hum = { W, H, FX, FY, frameCanvas, build };
})(typeof window !== 'undefined' ? window : globalThis);
