/* ============================================================
   MiniScape 2D - APARÊNCIA DOS MORADORES (NPCs): homem, mulher ou criança, e a roupa de cada ofício
   Quem é homem e quem é mulher sai do NOME do morador (Mercadora Elda, Padre Anselmo, Capitã Duarte), porque a mesma ficha
   serve para gente diferente em cada cidade. Nome que não diz (Sentinela Amani, Guia Nômade) é decidido em WHO ou fica homem.
   Só muda o desenho: fala, loja, lugar e colisão continuam iguais. Para trocar alguém: uma linha em WHO.
     NpcLook.who(nome, ficha) -> 'm' | 'f' | 'kid-m' | 'kid-f'      NpcLook.apply(L, ofício, nome, chave) -> opções do boneco (pixelhum.js)
   ============================================================ */
(function (root) {
    'use strict';
    /* nome completo -> escolha feita à mão (o nome sozinho não resolve, ou é criança) */
    const WHO = {
        'sentinela aelin': 'f', 'sentinela amani': 'f', 'druida lis': 'f', 'jarl bjorna': 'f', 'nômade yasmin': 'f', 'sobrevivente elara': 'f', 'herbalista mirta': 'f',
        'menina jaci': 'kid-f', 'pastorinha mel': 'kid-f', 'astrid': 'kid-f', 'curumim raoni': 'kid-m'
    };
    const set = (s) => new Set(s.split(' '));
    // ofício ou título que serve para os dois: quem decide é o nome que vem depois
    const BOTH = set('guarda sentinela vigia druida eremita herbalista cronista skald jarl guia nômade viajante sobrevivente recepcionista intendente ajudante comandante aprendiz mestre líder xamã atendente estudante gerente chefe jovem velho sir');
    // nomes próprios que fogem da regra "termina em a = mulher"
    const FEM = set('aelin lis yasmin elise ingrid astrid rute ruth zuri agnes íris iris odete marlene leonor selene nefri celeste mel jaci nimwe isabel raquel beatriz alice inês ines carmen ester miriam jasmim liz raquel lurdes salomé noemi clarice mei');
    const MASC = set('zeca tosca juca luca nikita joca jonas elias josias');
    const isF = (w) => (MASC.has(w) ? false : FEM.has(w) || /[aã]$/.test(w) || /(triz|esa)$/.test(w));
    const memo = new Map();
    function who(name, look) {
        const n = String(name || '').trim().toLowerCase(), k = n + '|' + ((look && look.sex) || ''); let r = memo.get(k); if (r) return r;
        if (Object.prototype.hasOwnProperty.call(WHO, n)) r = WHO[n];
        else {
            const w = n.replace(/[^\p{L}\s-]/gu, ' ').split(/\s+/).filter(Boolean), t = w[0] || '';
            if (/^(menino|garoto|curumim)$/.test(t)) r = 'kid-m'; else if (/^(menina|garota)$/.test(t)) r = 'kid-f';
            else if (!BOTH.has(t)) r = t ? (isF(t) ? 'f' : 'm') : 'm';
            else { const q = w[1] || ''; r = q && !/^(d[aeo]s?|real|em|e)$/.test(q) && !BOTH.has(q) && isF(q) ? 'f' : (look && look.sex) || 'm'; }
        }
        memo.set(k, r); return r;
    }
    const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
    const lum = (c) => { const n = parseInt(String(c || '#f1c27d').slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); };
    const HAIR = { dark: ['#1c1410', '#2a1a12', '#3a2016'], mid: ['#2a1a12', '#4a2a18', '#6a3418'], fair: ['#4a2a18', '#7a4a22', '#8a3a1a', '#2e2018'], north: ['#d8a848', '#c87a38', '#e4c884', '#a8542a'] };
    const LINEN = '#eadfc6', GOLD = '#d8a634';
    function apply(L, sp, name, key) {
        const w = who(name, L), kid = w.slice(0, 3) === 'kid', f = w.slice(-1) === 'f', n = String(name || '').toLowerCase(), t = n.split(' ')[0], h = hash(n), mor = /^mor_/.test(key || ''), old = /^(velho|velha|ancião|anciã|seu|dona)$/.test(t);
        L.sex = f ? 'f' : 'm'; L.id = w;
        if (/^elf[ao]$/.test(t)) L.race = 'elf'; else if (/^an(ão|ã)$/.test(t)) L.race = 'dwarf';
        if (kid) { Object.assign(L, { kid: true, beard: null, helm: null, cape: null, pack: false, prop: null, robe: false, armor: null, apron: null, sleeve: LINEN }); if (f) { L.skirt = 2; L.hairStyle = 1; L.band = '#e0608a'; } else L.hairStyle = 2; L.hair = (HAIR[lum(L.skin) < 150 ? 'dark' : lum(L.skin) > 212 ? 'north' : 'fair'])[h % 3]; return L; }
        if (!f) {
            if (sp === 'smith') L.sleeve = L.skin;   // ferreiro de braço de fora
            else if (sp === 'merchant' || sp === 'barkeep' || sp === 'farmer') L.sleeve = LINEN;
            if (L.robe) L.trim = GOLD; if (old) { L.hair = '#cfc9bd'; if (L.beard) L.beard = '#dcd6ca'; }
            return L;
        }
        /* mulheres: sem barba, cabelo à vista e a roupa do ofício */
        const S = lum(L.skin), P = HAIR[S < 130 ? 'dark' : S < 170 ? 'mid' : S > 212 ? 'north' : 'fair']; L.beard = null; L.hair = old ? '#d4cec4' : P[h % P.length]; L.hairStyle = [4, 6, 5, 7, 3, 4][(h >> 3) % 6];
        const dress = () => { L.robe = false; L.skirt = 2; L.sleeve = LINEN; };
        if (sp === 'merchant') { dress(); L.helm = null; L.band = L.helmCol || GOLD; L.flower = /flor/.test(n); if (mor) L.pack = false; if (/flor|rend|vel|artes/.test(n)) L.prop = null; }
        else if (sp === 'guide') { L.helm = null; if (mor || /carav|nômade/.test(n)) { dress(); L.cape = null; L.prop = null; L.band = h & 1 ? GOLD : null; } else { L.hairStyle = 6; L.band = L.cape; } }   // moradora de vestido; exploradora de túnica, capa e rabo de cavalo
        else if (sp === 'smith') { L.sleeve = L.skin; L.hairStyle = h & 1 ? 6 : 7; L.band = '#a83a2a'; }
        else if (sp === 'fisher') { L.sleeve = LINEN; L.hairStyle = h & 1 ? 6 : 4; if (/capit/.test(n)) { L.helm = null; L.cape = L.shirt; } }
        else if (sp === 'guard' || sp === 'royalguard') { if (!/^guarda/.test(n)) { L.helm = null; L.band = sp === 'royalguard' ? GOLD : L.cape; L.hairStyle = h & 1 ? 6 : 4; } else L.hairStyle = 6; }
        else if (sp === 'priest') {
            L.helm = null; L.trim = GOLD;
            if (/^(irmã|madre|freira|sacerdotisa)/.test(n)) L.veil = '#f2efe6';
            else if (/^dona/.test(n)) { L.prop = null; L.hairStyle = 7; L.band = L.shirt; }
            else { L.band = /druida|herbal|anciã/.test(n) ? '#4a9a3a' : GOLD; L.flower = /druida|herbal/.test(n); L.prop = /druida|anciã/.test(n) ? 'staff' : 'book'; }
        }
        else if (sp === 'wizard') { L.trim = GOLD; if (!/^(maga|anciã|elfa|bruxa|feiticeira)/.test(n)) { L.helm = null; L.band = GOLD; L.prop = 'book'; } else if (t === 'elfa') { L.helm = null; L.band = '#7ad08a'; L.hairStyle = 4; } if (L.hairStyle === 7) L.hairStyle = 5; }
        else if (sp === 'farmer') { dress(); if (/^viúva/.test(n)) { L.sleeve = null; L.helm = null; L.prop = null; L.veil = '#3a3442'; } else if (L.hairStyle === 7) L.hairStyle = 6; }
        else if (sp === 'barkeep' || sp === 'cook') { dress(); if (L.hairStyle < 6) L.hairStyle = h & 1 ? 6 : 7; if (sp === 'barkeep') L.band = '#c8463a'; }
        else if (sp === 'maid') { dress(); L.sleeve = L.shirt; L.hairStyle = 7; L.band = '#ffffff'; }
        else if (sp === 'princess') { L.trim = GOLD; L.hair = '#e8b84a'; L.hairStyle = 4; }
        else if (sp === 'noble') { L.trim = GOLD; L.hairStyle = 7; L.band = GOLD; }
        else if (L.robe) L.trim = GOLD;
        return L;
    }
    root.NpcLook = { who, apply, WHO };
})(typeof window !== 'undefined' ? window : globalThis);
