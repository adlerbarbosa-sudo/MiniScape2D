/* MiniScape 2D — RARIDADE DOS ITENS (Comum, Incomum, Raro, Épico, Lendário e, só nas selas de dragão, Mítico) e a luz do item caído no chão.
   A raridade não fica salva em lugar nenhum: sai do próprio item, então todos os jogadores veem a mesma cor e item novo criado no Dev já ganha a dele.
   Itens de itemlevel.js têm raridade própria (rd): a mesma espada pode ser Comum ou Lendária. Para os outros, a ordem é: reforja (rar) > peixe/pet/montaria (raridade que já existia) > tabela por nome > nível exigido para equipar > preço de venda. */
(function (root) {
    'use strict';
    const NAMES = ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário', 'Mítico'];
    const COLORS = ['#e8e4d8', '#6ff09a', '#5aaeff', '#c07aff', '#ffb02e', '#ff6a8a'];   // mesma ordem de cores dos pets, da pesca e da reforja
    const BY_NAME = {
        'Coins': 0, 'Coal': 0, 'Gold Ore': 1, 'Gold Bar': 1, 'Steel Bar': 1, 'Mithril Ore': 2, 'Mithril Bar': 2, 'Yew Logs': 1, 'Magic Logs': 2, 'Maple Logs': 0,
        'Spider Silk': 1, 'Ectoplasm': 1, 'Troll Tooth': 1, 'Rabbit Foot': 1, 'Mana Blossom': 1, 'Mana Seed': 1, 'Healing Herb': 0, 'Stone Core': 2, 'Dark Tome': 2, 'Dragon Bones': 2, 'Dragon Scale': 3, 'Soul Gem': 3, 'Colossus Core': 4,
        'Greater Health Potion': 1, 'Strength Potion': 1, 'Guard Potion': 1, 'Mana Potion': 0, 'Health Potion': 0, 'Fragmento de Fenda': 2, 'Pó Arcano': 1, 'Isca Dourada': 1,
        'Raw Salmon': 0, 'Raw Eel': 1, 'Raw Moonfish': 2, 'Raw Golden Koi': 3, 'Cooked Salmon': 0, 'Cooked Eel': 1, 'Cooked Moonfish': 2, 'Cooked Golden Koi': 3,
        'Osso Sombrio': 1, 'Lodo Negro': 1, 'Essência Sombria': 2, 'Presa Abissal': 2, 'Lasca de Obsidiana': 3, 'Brasa Eterna': 3, 'Alma Aprisionada': 3,
        'Bone Blade': 4, 'Lich Crown': 4, 'Archmage Staff': 4, 'Dragon Bow': 4, 'Water Staff': 1, 'Earth Staff': 2, 'Fire Staff': 3, 'Gold Ring': 1, 'Gold Amulet': 1, 'Soul Pendant': 4
    };
    const clamp = (v) => Math.max(0, Math.min(4, v | 0));
    const byLevel = (l) => (l >= 60 ? 4 : l >= 40 ? 3 : l >= 20 ? 2 : l >= 10 ? 1 : 0);
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    function base(name, it) {
        if (it.fishId && root.Fishing && Fishing.BYID && Fishing.BYID[it.fishId]) return clamp(Fishing.BYID[it.fishId].rar);
        const pm = root.Pets && (it.petId ? Pets.PETS[it.petId] : it.mountId ? Pets.MOUNTS[it.mountId] : null); if (pm) return Math.max(0, Math.min(5, pm[1] | 0));
        if (root.Receitas && has(Receitas.T, name)) return Receitas.T[name][1]; if (it.mimic || it.mimicSkin) return 3; if (it.relic) return 4; if (it.horda) return 3;
        if (has(BY_NAME, name)) return BY_NAME[name];
        if (it.type === 'equipment') {
            let r = null; try { r = root.Econ && Econ.reqOf ? Econ.reqOf(it, typeof itemDB !== 'undefined' ? itemDB : null) : it.req; } catch (e) { }
            const k = byLevel((r && r.lvl) || 1); return it.slot === 'ammo' ? Math.max(0, k - 1) : it.slot === 'ring' || it.slot === 'amulet' ? Math.max(1, k) : k;
        }
        const v = Number(it.value) || (Number(it.sell) || 0) * 3; return v >= 600 ? 4 : v >= 300 ? 3 : v >= 120 ? 2 : v >= 50 ? 1 : 0;
    }
    function of(item) {   // nome ou objeto do item (o da mochila pode ter `rar` da reforja)
        const name = typeof item === 'string' ? item : item && item.name; if (!name) return 0; if (root.ItemLv && ItemLv.has(name)) return ItemLv.RAR[ItemLv.rdOf(item)].g;   // equipamento: a raridade é da peça (itemlevel.js), não do nome
        const it = (typeof itemDB !== 'undefined' && itemDB[name]) || (typeof item === 'object' ? item : null); if (!it) return 0;
        const b = base(name, it); return item && item.rar > 0 ? Math.max(b, clamp(item.rar)) : b;
    }

    /* ---------- luz no chão: uma imagem pequena por raridade, pronta em cache (nada de degradê por quadro) ---------- */
    const _g = [];
    const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };
    function sprite(r) {
        if (_g[r]) return _g[r]; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        q.addColorStop(0, rgba(COLORS[r], 0.95)); q.addColorStop(0.4, rgba(COLORS[r], 0.5)); q.addColorStop(1, rgba(COLORS[r], 0)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return (_g[r] = c);
    }
    let _ray = [];
    function ray(r) {   // facho fino que sobe do item (Épico em diante)
        if (_ray[r]) return _ray[r]; const c = document.createElement('canvas'); c.width = 16; c.height = 48; const g = c.getContext('2d');
        for (let x = 0; x < 16; x++) { const k = 1 - Math.abs(x - 7.5) / 8, q = g.createLinearGradient(0, 48, 0, 0); q.addColorStop(0, rgba(COLORS[r], 0.75 * k * k)); q.addColorStop(1, rgba(COLORS[r], 0)); g.fillStyle = q; g.fillRect(x, 0, 1, 48); } return (_ray[r] = c);
    }
    const ALPHA = [0.32, 0.64, 0.8, 0.8, 0.85, 0.9], RAD = [13, 16, 18, 20, 22, 24];
    /* desenha a luz ANTES do item. (x, y) = ponto do chão embaixo do item */
    function glow(ctx, r, x, y, t, seed) {
        const p = 0.88 + 0.12 * Math.sin(t * 2.2 + (seed || 0)), w = RAD[r], a0 = ctx.globalAlpha;
        ctx.globalAlpha = a0 * ALPHA[r] * p; ctx.drawImage(sprite(r), x - w, y - w * 0.62, w * 2, w * 1.24);
        if (r >= 3) { ctx.globalAlpha = a0 * (r >= 4 ? 0.62 : 0.42) * p; ctx.drawImage(ray(r), x - 8, y - (r >= 4 ? 46 : 36), 16, r >= 4 ? 46 : 36); }
        ctx.globalAlpha = a0;
    }
    /* faíscas DEPOIS do item (Raro em diante: 1, 2 e 3 pontinhos subindo devagar) */
    function sparks(ctx, r, x, y, t, seed) {
        if (r < 2 || (root.Quality && Quality.level === 0)) return; const a0 = ctx.globalAlpha; ctx.fillStyle = COLORS[r];
        for (let i = 0; i < r - 1; i++) { const k = (t * 0.45 + i / (r - 1) + (seed || 0) * 0.37) % 1, X = x + Math.sin((seed || 0) + i * 2.4 + Math.floor(t * 0.45 + i / (r - 1)) * 1.7) * 10, Y = y - 2 - k * 26; ctx.globalAlpha = a0 * Math.sin(k * Math.PI) * 0.85; ctx.fillRect(Math.round(X), Math.round(Y), 2, 2); }
        ctx.globalAlpha = a0;
    }
    root.Rarity = { NAMES, COLORS, of, glow, sparks, name: (i) => NAMES[of(i)], color: (i) => COLORS[of(i)] };
})(typeof window !== 'undefined' ? window : globalThis);
