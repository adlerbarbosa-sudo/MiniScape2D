/* ============================================================
   MiniScape 2D - PIXEL ART: humanoides (jogador e NPCs)
   Quadro 44x52 px; pés em (FX,FY). Vistas: front / back / side (olhando p/ direita).
   Quadros de andar: 0 parado, 1 passo, 2 parado, 3 outro passo. atk 0..1 = golpe.
   ============================================================ */
(function (root) {
    'use strict';
    const PX = root.PX, M = PX.M;
    const W = 44, H = 52, FX = 22, FY = 47;
    const X0 = 17, Y0 = 24;   // canto da cabeça (vista de frente)
    const sin = Math.sin, cos = Math.cos, PI = Math.PI;

    /* ================= FRENTE ================= */
    const HEAD_F = M(`
|..ssssss..|
|.sSSSSSSs.|
|sSSSSSSSsk|
|sSSSSSSSsk|
|sSeeSSeesk|
|sSiwSSiwsk|
|sSSSSSSSsk|
|.sSSkkSsk.|
|..kssssk..|`);
    const HEAD_FF = M(`
|..ssssss..|
|.sSSSSSSs.|
|sSSSSSSSsk|
|sSSSSSSSsk|
|seeeSSeeek|
|sSiwSSiwsk|
|s1SSSSSS1k|
|.sSSrrSsk.|
|..kssssk..|`);
    const TORSO_F = M(`
|.aCCkkCca.|
|aCCCccccca|
|aCCcccccaa|
|aCccccccaa|
|acccccccaa|
|vvvvyYvvvv|
|qppppppppq|`);
    const TORSO_FF = M(`
|.aCCkkCca.|
|aCCCccccca|
|aCCcccccaa|
|.aCccccaa.|
|.accccaaa.|
|.vvvyYvvv.|
|qppppppppq|`);
    const ARM_L = M(`
|.C|
|Cc|
|Cc|
|ac|
|Ss|
|Ss|
|sk|`);
    const ARM_R = M(`
|c.|
|ca|
|ca|
|aA|
|sk|
|sk|
|kK|`);
    const LEG_L = M(`
|Ppq|
|Ppq|
|ppq|
|ppq|
|pq.|`), LEG_R = M(`
|ppq|
|ppq|
|ppq|
|ppq|
|.pq|`);
    const BOOT_F = M(`
|lLlv|
|vvvV|`);
    const SKIRT_F = M(`
|qppppppppq|
|qPppppppqq|
|qPpppppppq|
|QqqqqqqqqQ|`);

    /* ================= COSTAS ================= */
    const HEAD_B = M(`
|..ssssss..|
|.sSSSSSSs.|
|sSSSSSSSsk|
|sSSSSSSSsk|
|sSSSSSSSsk|
|sSSSSSSSsk|
|sSSSSSSSsk|
|.sSSSSSsk.|
|..kssssk..|`);
    const TORSO_B = M(`
|.aCCCCcca.|
|aCCCccccca|
|aCCcccacaa|
|aCccccacaa|
|acccccacaa|
|vvvvvvvvvv|
|qppppppppq|`);

    /* ================= PERFIL (olhando para a direita) ================= */
    const HEAD_S = M(`
|..ssssss..|
|.sSSSSSSs.|
|sSSSSSSSSs|
|sSSSSSSSSs|
|sSSSSSSeSs|
|sSSSSSSiSSs|
|sSSSSSSSSs|
|.kSSSSSkk.|
|..kssssk..|`);
    const TORSO_S = M(`
|.aCkkC.|
|aCCccca|
|aCCccca|
|aCcccca|
|accccaa|
|vvvvYvv|
|qppppqq|`);
    const BOOT_S = M(`
|vlLl.|
|vvvvV|`);

    /* ================= CABELO ================= */
    // frente: 12 de largura, 1 px à esquerda da cabeça; DY = linhas acima da cabeça
    const HAIR_F = [
        M(`
|...gghhgg...|
|..ghHHHHhg..|
|.ghHHHhhhhg.|
|.ghHhhhhhhg.|
|.gh.hh.hh.g.|
|.g........g.|`),
        M(`
|...ghhhhg...|
|..gHHhhHHg..|
|.gHHHghHHhg.|
|.ghHhghhhhg.|
|.ghhg..hhhg.|
|.gh......hg.|
|.g........g.|`),
        M(`
|..H..H..h...|
|..hg.HhghH..|
|.ghhgHHhhhg.|
|.ghHHHhhhhg.|
|.ghHhhhhhhg.|
|.gh.hh.hh.g.|
|.g........g.|`),
        M(`
|...ghhhhg...|
|..ghHHHHhg..|
|.ghHHHhhhhgg|
|ghhHhhhhhhhg|
|gh.hh.hh.hhg|
|gh........hg|
|.h........h.|
|.g........g.|`),
        M(`
|...ghhhhg...|
|..ghHHHHhg..|
|.ghHHhhhhhg.|
|ghhHhhhhhhhg|
|gh.h....h.hg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|.g........g.|`),
        M(`
|...ghhhhg...|
|..ghHHHHhg..|
|.ghHHhhhhhg.|
|ghhHhhhhhhhg|
|ghhhhhhhhhhg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|gh........hg|
|.g........g.|`),
        M(`
|...ghhhhg...|
|..ghHHHHhg..|
|.ghHHHhhhhg.|
|.ghHhhhhhhg.|
|.ghh.h..hhg.|
|.g........g.|`),
        M(`
|....ghhg....|
|...gHHhhg...|
|...ghhhhg...|
|..ghHHHHhg..|
|.ghHHHhhhhg.|
|.ghHhhhhhhg.|
|.gh.hh.hh.g.|
|.g........g.|`)
    ];
    const HAIR_F_DY = [1, 1, 2, 1, 1, 1, 1, 3];
    // costas: base cobrindo a cabeça + extras por estilo
    const HAIR_B = M(`
|...gghhgg...|
|..ghHHHHhg..|
|.ghHHHhhhhg.|
|.ghHhhhhhhg.|
|.ghhhhhhhhg.|
|.ghhhhhhhhg.|
|.ghhhhhhhhg.|
|.gghhhhhhgg.|
|..gghhhhgg..|`);
    const HAIR_B_LONG = M(`
|.ghhhhhhhhg.|
|.ghhhhhhhhg.|
|.ghhhhhhhhg.|
|.ghhhhhhhhg.|
|.ghhghhghhg.|
|..gg.gg.gg..|`);
    const TAIL_B = M(`
|.gHg.|
|.ghg.|
|.ghg.|
|.ghg.|
|..g..|`);
    const BUN = M(`
|.ghhg.|
|gHHhhg|
|ghhhhg|
|.gggg.|`);
    const SPIKES = M(`
|..H..H..h...|
|..hg.HhghH..|`);
    // perfil: 11 de largura, 1 px à esquerda da cabeça
    const HAIR_S = M(`
|...gghhhg...|
|..ghHHHHhg..|
|.ghHHHhhhhg.|
|.ghhhhhhhhhg|
|.ghhhhhhhhg.|
|.ghhhhh.....|
|.ghhh.......|
|.ghh........|
|..g.........|`);
    const HAIR_S_LONG = M(`
|.ghhh|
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
|.g......g.|
|.gh.kk.hg.|
|.ghhhhhhg.|
|..ghhhhg..|
|...ghhg...|`);
    const BEARD_S = M(`
|....g..|
|...ghhg|
|...ghhh|
|....ghg|`);

    /* ================= ARMADURA / CHAPÉUS ================= */
    const PLATE_F = M(`
|MM......nn|
|Mm.M..m.mn|
|.m.mMmm.n.|
|..mmmmmn..|`);
    const PLATE_B = M(`
|MM......nn|
|Mm......mn|
|..mmmmmn..|
|..mmmmmn..|`);
    const PLATE_S = M(`
|.MMm.|
|.Mmmn|
|..mn.|`);
    const HELM = {
        open: { f: M(`
|...nmmmn...|
|..nMMmmmn..|
|.nMMmmmmmn.|
|.nmmmmmmmn.|
|.NnnnnnnnN.|
|.n.......n.|
|.n.......n.|`), s: M(`
|...nmmmn...|
|..nMMmmmn..|
|.nMMmmmmmn.|
|.nmmmmmmmmn|
|.NnnnnnnnnN|
|.nmmn......|
|.nmn.......|`), b: M(`
|...nmmmn...|
|..nMMmmmn..|
|.nMMmmmmmn.|
|.nmmmmmmmn.|
|.NnnnnnnnN.|
|.nmmmmmmmn.|
|.nmmmmmmmn.|
|..nnnnnnn..|`) },
        visor: { f: M(`
|....rR.....|
|...nmrmn...|
|..nMMmmmn..|
|.nMMmmmmmn.|
|.nmmmmmmmn.|
|.NnnnnnnnN.|
|.nmmmmmmmn.|
|.nzzzzzzzn.|
|.nmmmnmmmn.|
|..nmmnmmn..|`), s: M(`
|..rR.......|
|..rnmmmn...|
|..nMMmmmn..|
|.nMMmmmmmn.|
|.nmmmmmmmmn|
|.NnnnnnnnnN|
|.nmmmmmmmmn|
|.nmmmmzzzzn|
|.nmmmmmmmmn|
|..nmmmmmnn.|`), b: M(`
|....rR.....|
|...nmrmn...|
|..nMMmmmn..|
|.nMMmmmmmn.|
|.nmmmmmmmn.|
|.NnnnnnnnN.|
|.nmmmmmmmn.|
|.nmmmmmmmn.|
|.nmmmmmmmn.|
|..nnnnnnn..|`) }
    };
    const HORNS_F = M(`
|w.........w|
|ww.......ww|
|.ww.....ww.|`);
    const WINGS_F = M(`
|WW.......WW|
|wWW.....WWw|
|.wW.....Ww.|`);
    const CROWN = M(`
|.y..y..y..|
|.yy.yY.yy.|
|yYyyrYyyYy|
|uyyyyyyyyu|`);
    const WIZ = M(`
|.......Cc..|
|......Cca..|
|.....Cca...|
|....CCca...|
|....Ccca...|
|...CCccaa..|
|...Cccca...|
|..CCcccaa..|
|..yYyyyyy..|
|aCCcccccaaA|
|AAaaaaaaaaA|`);
    const HOOD = M(`
|...accca...|
|..aCCCcca..|
|.aCCcccccA.|
|.aCc.....aA|
|aCc.......A|
|ac........A|
|a.........A|
|a.........A|`);
    const HOOD_B = M(`
|...accca...|
|..aCCCcca..|
|.aCCcccccA.|
|.aCcccccca.|
|aCcccccccaA|
|aCcccccccaA|
|aCcccccccaA|
|.accccccaA.|
|..aaaaaaa..|`);
    const CAP = M(`
|...accca...|
|..aCCcccA..|
|.aCCcccccA.|
|.AaaaaaaaA.|
|AAAAAAAAAAA|`);
    const STRAW = M(`
|....lLll....|
|...lLLlllv..|
|...lrrrrrv..|
|LLLLLlllllvv|
|.vvvvvvvvvv.|`);
    const MITRE = M(`
|...wy.yw...|
|..wwy.ywW..|
|..wWyyywW..|
|..wWwywwW..|
|..wWwywwW..|
|..yyyyyyy..|`);
    const CHEF = M(`
|..wWWWWw..|
|.wWWWWWWw.|
|.wWWWWWWw.|
|..wwwwww..|
|..wwwwww..|`);

    /* ================= ARMAS (raster por linhas: nítido em qualquer ângulo) ================= */
    function seg(B, x0, y0, dx, dy, a0, a1, col) { B.line(x0 + dx * a0, y0 + dy * a0, x0 + dx * a1, y0 + dy * a1, col); }
    const WCOL = { wood: ['#4a2c16', '#7a4e2a', '#a8743a'], leather: ['#3a2216', '#5c3a22', '#8a5a34'] };
    function weapon(B, kind, hx, hy, a, col, t) {
        const dx = sin(a), dy = -cos(a), nx = cos(a), ny = sin(a);
        const mr = PX.ramp(col || '#b9c2cc'), lr = WCOL.leather, wr = WCOL.wood;
        const at = (k, o) => [hx + dx * k + nx * (o || 0), hy + dy * k + ny * (o || 0)];
        const L = (k0, k1, c, o) => { const p0 = at(k0, o), p1 = at(k1, o); B.line(p0[0], p0[1], p1[0], p1[1], c); };
        if (kind === 'bow') {
            for (let i = -7; i <= 7; i++) { const k = 2.4 * (1 - (i * i) / 49); const p = at(k + 0.5, i); B.set(Math.round(p[0]), Math.round(p[1]), Math.abs(i) > 5 ? wr[0] : Math.abs(i) < 2 ? lr[2] : wr[1]); }
            const s0 = at(0, -7), s1 = at(0, 7); B.line(s0[0], s0[1], s1[0], s1[1], '#e8e2d0');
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
    const SHIELD_ROUND = M(`
|..nmmmn..|
|.nMMmmmn.|
|nMMmyymmn|
|nMmyYymmn|
|nmmmyymmN|
|.nmmmmmN.|
|..nNNNN..|`);
    const SHIELD_HEATER = M(`
|nmmmmmmn|
|nMMrrmmn|
|nMMrrmmn|
|nrrrrrrN|
|nmmrrmmN|
|.nmrrmN.|
|..nmmN..|
|...NN...|`);
    const SHIELD_SIDE = M(`
|nm|
|Mm|
|Mm|
|mm|
|mN|
|nN|`);

    function wkind(wp) {
        if (!wp) return null; const n = String(wp.name || '').toLowerCase();
        if (wp.tool === 'ranged') return 'bow'; if (wp.tool === 'magic') return 'staff'; if (wp.tool === 'axe') return 'axe'; if (wp.tool === 'pickaxe') return 'pickaxe'; if (wp.tool === 'net') return 'net'; if (wp.tool === 'rod') return 'rod';
        if (/dagger|knife|shiv|dirk/.test(n)) return 'dagger'; if (/mace|club|hammer|flail|maul/.test(n)) return 'mace'; if (/scimitar|sabre|saber|katana|cutlass|curved/.test(n)) return 'curved'; if (/great|claymore|2h|zweih|executioner/.test(n)) return 'great';
        if (/steel|mithril|gold|dragon|bone|lich|long/.test(n)) return 'long';
        return 'short';
    }
    PX.wkind = wkind;

    /* ================= MONTAGEM DO QUADRO ================= */
    // o: { view, frame, atk(0..1), sex, race, hairStyle, skin, hair, shirt, pants, beard(cor|null), iris,
    //      armor(cor|null), robe(bool), helm(null|'open'|'visor'|'horned'|'winged'|'crown'|'wizard'|'hood'|'cap'|'straw'|'mitre'|'chef'|'fisher'), helmCol,
    //      wpn(kind|null), wpnCol, shield(null|'round'|'heater'), shieldCol, apron(cor), cape(cor), pack(bool), sit(bool) }
    function build(o) {
        const B = new PX.Buf(W, H);
        const view = o.view || 'front', f = o.frame | 0, F = o.sex === 'f', race = o.race || 'human';
        const shirt = o.armor || o.shirt || '#3b7dd8';
        const P = PX.pal({ skin: o.skin || '#f1c27d', hair: o.hair || '#6b4a2a', c1: shirt, c2: o.pants || '#4a3a2a', metal: o.armor || o.helmCol || '#aab3bd', leather: '#5a3a24', iris: o.iris || '#3a2a1a', extra: { '1': PX.mix(o.skin || '#f1c27d', '#e05050', 0.35) } });
        const PH = o.helmCol ? PX.pal({ metal: o.helmCol, c1: o.helmCol }) : P;
        const atk = o.atk || 0;
        const dwarf = race === 'dwarf', legN = o.mini ? 2 : dwarf ? 3 : 5;
        const bob = (f === 1 || f === 3) ? -1 : 0;
        const x = X0, y = Y0 + bob + (o.mini ? 3 : dwarf ? 2 : 0);
        const hs = (o.hairStyle | 0) & 7, long = hs === 4 || hs === 5, hatCovers = o.helm && o.helm !== 'crown' && o.helm !== 'straw' && o.helm !== 'chef' && o.helm !== 'mitre';
        const beard = o.beard ? PX.pal({ hair: o.beard }) : null;
        const wk = o.wpn || null;
        const feetY = FY - 1;   // linha de baixo da bota
        const legTop = feetY - 1 - legN;
        if (view === 'side') {
            // ---- perfil ----
            const step = f === 1 ? 1 : f === 3 ? -1 : 0;
            const hipX = x + 5, hipY = legTop;
            // capa atrás
            if (o.cape) { const pc = PX.pal({ c1: o.cape }); for (let j = 0; j < 12; j++) { B.line(x + 1 - (j > 6 ? 1 : 0), y + 9 + j, x + 3, y + 9 + j, j > 9 ? pc.a : pc.c); } }
            // perna de trás, braço de trás
            const leg = (fx, far) => { const c1 = far ? P.q : P.p, c2 = far ? P.Q : P.q; B.line(hipX - 1, hipY, fx - 1, feetY - 2, c1); B.line(hipX, hipY, fx, feetY - 2, c1); B.line(hipX + 1, hipY, fx + 1, feetY - 2, c2); B.map(BOOT_S, fx - 2, feetY - 1 - (far && step ? 1 : 0), far ? PX.pal({ leather: '#3a2618' }) : P); };
            leg(hipX - step * 3, true);
            const swing = step * 2;
            if (!o.robe) { B.line(x + 4, y + 10, x + 4 + swing, y + 15, P.a); B.set(x + 4 + swing, y + 16, P.k); }
            if (o.pack) { B.map(M(`
|.vlv.|
|vlLlv|
|vlllv|
|vlllv|
|.vvv.|`), x - 1, y + 10, P); }
            if (o.shield && !wk) B.map(SHIELD_SIDE, x + 1, y + 11, PH === P ? PX.pal({ metal: o.shieldCol || '#9aa3ad' }) : PX.pal({ metal: o.shieldCol || '#9aa3ad' }));
            leg(hipX + step * 3, false);
            // tronco
            B.map(TORSO_S, x + 2, y + 9, P);
            if (o.armor) B.map(PLATE_S, x + 3, y + 9, P);
            if (o.apron) { const pa = PX.pal({ c2: o.apron }); for (let j = 0; j < 7; j++) B.line(x + 7, y + 11 + j, x + 8, y + 11 + j, j % 3 ? pa.p : pa.q); }
            if (o.robe) { for (let j = 0; j < legN + 1; j++) { B.line(x + 2 - (j >> 2), legTop + j, x + 8 + (j >> 2), legTop + j, j === legN ? P.A : (j & 1 ? P.c : P.a)); B.set(x + 3, legTop + j, P.C); } }
            // cabeça
            B.map(HEAD_S, x, y, P);
            B.set(x + 3, y + 4, P.k); B.set(x + 3, y + 5, P.K); B.set(x + 4, y + 5, P.k);   // orelha
            if (race === 'elf') { B.set(x + 3, y + 3, P.s); B.set(x + 2, y + 2, P.s); B.set(x + 2, y + 3, P.k); }
            if (race === 'orc') B.set(x + 8, y + 6, P.w);
            if (F) B.set(x + 8, y + 4, P.e);
            if (o.ears === 'goblin') { B.set(x + 3, y + 3, P.s); B.set(x + 2, y + 3, P.S); B.set(x + 1, y + 2, P.S); B.set(x, y + 1, P.s); B.set(x - 1, y + 1, P.k); B.set(x + 2, y + 4, P.k); B.set(x + 1, y + 3, P.k); }
            faceSide(B, o, x, y, P);
            if (!hatCovers || o.helm === 'hood') {
                B.map(HAIR_S, x - 1, y - 1, P);
                if (long) B.map(HAIR_S_LONG, x - 1, y + 7, P);
                if (hs === 6) B.map(TAIL_S, x - 3, y + 1, P);
                if (hs === 7) B.map(BUN, x - 1, y - 3, P);
                if (hs === 2) B.map(SPIKES, x - 2, y - 2, P);
                if (hs === 3) { B.line(x, y + 6, x, y + 8, P.g); B.line(x + 1, y + 6, x + 1, y + 7, P.h); }
            }
            if (beard) B.map(BEARD_S, x + 2, y + 5, beard);
            hat(B, o, 'side', x, y, P, PH);
            // braço da frente + arma
            const raise = atk > 0.05 ? Math.round(-2 * sin(atk * PI)) : 0;
            const hxp = x + 6 + (wk ? 1 : -swing), hyp = y + 15 + raise;
            if (wk) weapon(B, wk, hxp, hyp - 1, wk === 'bow' ? PI / 2 : (0.25 + atk * 2.0 - (atk > 0 ? 0.6 : 0)), o.wpnCol, o.t);
            if (o.prop) prop(B, o.prop, hxp, hyp - 1, 'side');
            B.line(x + 5, y + 10, hxp, hyp - 1, P.C); B.line(x + 6, y + 10, hxp + 1, hyp - 1, P.c); B.set(hxp, hyp, P.s); B.set(hxp + 1, hyp, P.k);
        } else {
            const back = view === 'back';
            const lUp = f === 1 ? 1 : 0, rUp = f === 3 ? 1 : 0;
            // capa / cabelo longo atrás do corpo (de frente)
            if (!back && o.cape) { const pc = PX.pal({ c1: o.cape }); B.rect(x - 1, y + 9, 12, 13, pc.a); }
            if (back && o.shield && wk === 'bow') B.map(SHIELD_ROUND, x + 1, y + 9, PX.pal({ metal: o.shieldCol || '#9aa3ad' }));
            // arma de costas fica atrás do corpo
            const raise = atk > 0.05 ? Math.round(-2 * sin(atk * PI)) : 0;
            const la = f === 1 ? -1 : f === 3 ? 1 : 0;
            // mão da arma: frente = esquerda da tela; costas = direita da tela
            const whx = back ? x + 11 : x - 2, why = y + 15 + raise + (back ? (la < 0 ? 1 : 0) : (la > 0 ? 1 : 0));
            if (wk && back) weapon(B, wk, whx, why, wk === 'bow' ? -PI / 2 : 0.3 + atk * 1.8, o.wpnCol, o.t);
            // pernas
            const legRows = LEG_L.slice(5 - legN);
            const lr = LEG_R.slice(5 - legN);
            B.map(legRows, x + 1, legTop + lUp, P); B.map(lr, x + 6, legTop + rUp, P);
            B.map(BOOT_F, x, feetY - 1 - lUp, P); B.map(BOOT_F, x + 6, feetY - 1 - rUp, P, true);
            // tronco + braços
            if (o.robe) { for (let j = 0; j < legN + 2; j++) { const w = 10 + (j >> 1); B.rect(x + 5 - (w >> 1), legTop - 1 + j, w, 1, j >= legN + 1 ? P.A : P.c); B.set(x + 5 - (w >> 1), legTop - 1 + j, P.a); B.set(x + 4 + (w >> 1) + (w & 1), legTop - 1 + j, P.A); if (!back) B.set(x + 4, legTop - 1 + j, P.a); } }
            B.map(back ? TORSO_B : (F ? TORSO_FF : TORSO_F), x, y + 9, P);
            if (o.armor) B.map(back ? PLATE_B : PLATE_F, x, y + 9, P);
            if (o.apron && !back) { const pa = PX.pal({ c2: o.apron }); B.rect(x + 2, y + 11, 6, 9, pa.p); B.rect(x + 2, y + 11, 1, 9, pa.P); B.rect(x + 7, y + 11, 1, 9, pa.q); }
            if (o.pack && back) B.map(M(`
|.vlllv.|
|vlLLllv|
|vlLlllv|
|vlllllv|
|vvyvvvv|
|.vvvvv.|`), x + 1, y + 10, P);
            B.map(ARM_L, x - 2, y + 9 + (la > 0 ? 1 : 0) + (!back && raise ? raise : 0), P); B.map(ARM_R, x + 10, y + 9 + (la < 0 ? 1 : 0) + (back && raise ? raise : 0), P);
            // cabeça
            B.map(back ? HEAD_B : (F ? HEAD_FF : HEAD_F), x, y, P);
            if (race === 'elf') { B.set(x - 1, y + 4, P.s); B.set(x - 1, y + 3, P.s); B.set(x - 2, y + 2, P.S); B.set(x - 2, y + 1, P.s); B.set(x + 10, y + 4, P.k); B.set(x + 10, y + 3, P.k); B.set(x + 11, y + 2, P.s); B.set(x + 11, y + 1, P.k); }
            else { B.set(x - 1, y + 4, P.s); B.set(x - 1, y + 5, P.k); B.set(x + 10, y + 4, P.k); B.set(x + 10, y + 5, P.K); }
            if (o.ears === 'goblin') { const L1 = P.S, L2 = P.s, R1 = P.k, R2 = P.K; [[-1, 3, L1], [-2, 3, L1], [-3, 2, L2], [-4, 2, L2], [-1, 4, L2], [-2, 4, P.k], [-5, 1, L2]].forEach(q => { B.set(x + q[0], y + q[1], q[2]); B.set(x + 9 - q[0], y + q[1], q[2] === L1 ? R2 : R1); }); B.set(x - 1, y + 5, null); }
            if (!back) faceFront(B, o, x, y, P);
            if (o.ribs) B.map(back ? RIBS_B : RIBS_F, x, y + 9, P);
            if (race === 'orc' && !back) { B.set(x + 3, y + 7, P.w); B.set(x + 6, y + 7, P.w); B.set(x + 3, y + 6, P.W); B.set(x + 6, y + 6, P.W); }
            if (!hatCovers || o.helm === 'hood') {
                if (back) {
                    B.map(HAIR_B, x - 1, y - 1, P);
                    if (long) B.map(HAIR_B_LONG, x - 1, y + 8, P);
                    if (hs === 6) B.map(TAIL_B, x + 2, y + 7, P);
                    if (hs === 7) B.map(BUN, x + 2, y - 4, P);
                    if (hs === 2) B.map(SPIKES, x - 1, y - 3, P);
                } else B.map(HAIR_F[hs], x - 1, y - HAIR_F_DY[hs], P);
            }
            if (beard && !back) B.map(BEARD_F, x, y + 4, beard);
            hat(B, o, view, x, y, P, PH);
            // escudo (mão esquerda do personagem: direita da tela de frente)
            if (!back && o.shield && wk !== 'bow') B.map(o.shield === 'heater' ? SHIELD_HEATER : SHIELD_ROUND, x + 9, y + 12 + (la < 0 ? 1 : 0), PX.pal({ metal: o.shieldCol || '#9aa3ad' }));
            if (back && o.shield && wk !== 'bow') B.map(SHIELD_SIDE, x - 3, y + 12, PX.pal({ metal: o.shieldCol || '#9aa3ad' }));
            if (wk && !back) weapon(B, wk, whx + 1, why, wk === 'bow' ? -PI / 2 : -0.3 - atk * 1.9, o.wpnCol, o.t);
            if (o.prop) prop(B, o.prop, back ? x + 11 : x + 10, y + 15, view);
        }
        B.outline();
        return B;
    }
    const RIBS_F = M(`
|....KK....|
|.K.KssK.K.|
|.KK.ss.KK.|
|..K.ss.K..|
|....ss....|`), RIBS_B = M(`
|..........|
|....KK....|
|.KK.KK.KK.|
|....KK....|
|....KK....|`);
    function faceFront(B, o, x, y, P) {
        if (o.face === 'skull') { const g = o.glow || '#ff3a3a'; [[2, 4], [3, 4], [6, 4], [7, 4], [2, 5], [7, 5]].forEach(q => B.set(x + q[0], y + q[1], P.e)); B.set(x + 3, y + 5, g); B.set(x + 6, y + 5, g); B.set(x + 4, y + 6, P.K); B.set(x + 5, y + 6, P.K); [3, 4, 5, 6].forEach(i => B.set(x + i, y + 7, i & 1 ? P.e : P.S)); }
        else if (o.face === 'glow') { for (let j = 2; j < 9; j++) for (let i = 0; i < 10; i++) if (B.get(x + i, y + j)) B.set(x + i, y + j, j < 4 ? '#0e0a14' : '#17121f'); const g = o.glow || '#a24af0'; B.set(x + 2, y + 5, g); B.set(x + 3, y + 5, PX.mix(g, '#ffffff', 0.5)); B.set(x + 6, y + 5, PX.mix(g, '#ffffff', 0.5)); B.set(x + 7, y + 5, g); }
        else if (o.face === 'goblin') { B.set(x + 2, y + 5, '#ffe75a'); B.set(x + 3, y + 5, '#b3131b'); B.set(x + 6, y + 5, '#b3131b'); B.set(x + 7, y + 5, '#ffe75a'); B.set(x + 4, y + 7, P.w); B.set(x + 5, y + 7, P.e); B.set(x + 6, y + 7, P.w); }
    }
    function faceSide(B, o, x, y, P) {
        if (o.face === 'skull') { B.set(x + 6, y + 4, P.e); B.set(x + 7, y + 4, P.e); B.set(x + 7, y + 5, o.glow || '#ff3a3a'); B.set(x + 6, y + 5, P.e); B.set(x + 10, y + 5, null); B.set(x + 7, y + 7, P.e); B.set(x + 8, y + 7, P.S); }
        else if (o.face === 'glow') { for (let j = 2; j < 9; j++) for (let i = 3; i < 11; i++) if (B.get(x + i, y + j)) B.set(x + i, y + j, '#17121f'); B.set(x + 7, y + 5, o.glow || '#a24af0'); B.set(x + 8, y + 5, PX.mix(o.glow || '#a24af0', '#ffffff', 0.5)); }
        else if (o.face === 'goblin') { B.set(x + 7, y + 4, '#ffe75a'); B.set(x + 7, y + 5, '#b3131b'); B.set(x + 10, y + 5, P.s); B.set(x + 10, y + 6, P.k); B.set(x + 8, y + 7, P.w); }
    }
    function hat(B, o, view, x, y, P, PH) {
        const k = o.helm; if (!k) return;
        const side = view === 'side', back = view === 'back';
        if (k === 'open' || k === 'visor' || k === 'horned' || k === 'winged' || k === 'skull' || k === 'gold') {
            const H0 = HELM[k === 'visor' || k === 'skull' ? 'visor' : 'open'];
            if (k === 'horned' && !side) B.map(HORNS_F, x - 1, y - 4, PX.pal({}));
            if (k === 'winged' && !side) B.map(WINGS_F, x - 1, y - 2, PX.pal({}));
            if (k === 'horned' && side) B.map(M(`|..w|\n|.ww|\n|ww.|`), x - 1, y - 4, PX.pal({}));
            if (k === 'winged' && side) B.map(M(`|WW.|\n|wWW|\n|.wW|`), x - 2, y - 1, PX.pal({}));
            B.map(side ? H0.s : back ? H0.b : H0.f, x - 1, y - (k === 'visor' || k === 'skull' ? 3 : 2), PH);
            return;
        }
        if (k === 'crown') { B.map(CROWN, x, y - 3, P); return; }
        if (k === 'wizard') { B.map(WIZ, x - 1, y - 9, PX.pal({ c1: o.helmCol || '#2b56b8' }), side); return; }
        if (k === 'hood') { B.map(back ? HOOD_B : HOOD, x - 1, y - 2, PX.pal({ c1: o.helmCol || '#2f78b5' })); return; }
        if (k === 'cap' || k === 'fisher') { B.map(CAP, x - 1 + (side ? 1 : 0), y - 2, PX.pal({ c1: o.helmCol || (k === 'fisher' ? '#1f8f7f' : '#8a3b2a') }), side); return; }
        if (k === 'straw') { B.map(STRAW, x - 1, y - 3, PX.pal({ leather: '#e6c46a' })); return; }
        if (k === 'mitre') { B.map(MITRE, x - 1, y - 6, P); return; }
        if (k === 'chef') { B.map(CHEF, x, y - 5, P); return; }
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

    function key(o) { return ['h', o.view, o.frame, Math.round((o.atk || 0) * 6), o.sex, o.race, o.hairStyle, o.skin, o.hair, o.shirt, o.pants, o.beard, o.armor, o.robe ? 1 : 0, o.helm, o.helmCol, o.wpn, o.wpnCol, o.shield, o.shieldCol, o.apron, o.cape, o.pack ? 1 : 0, o.prop, o.mini ? 1 : 0, o.ears, o.face, o.glow, o.ribs ? 1 : 0].join('|'); }
    function frameCanvas(o) { return PX.cached(key(o), () => build(o).canvas()); }
    PX.Hum = { W, H, FX, FY, frameCanvas, build };
})(typeof window !== 'undefined' ? window : globalThis);
