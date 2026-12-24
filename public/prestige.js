/* MiniScape 2D — PRESTÍGIO. Duas camadas:
   1) Prestígio da PERÍCIA (aqui): perícia no nível 99 -> "Prestigiar": a perícia volta ao nível 1 (XP 0) e ganha 1 estrela (até 5). Cada estrela dá +10% de XP nessa perícia, para sempre.
      Se a perícia é de uma árvore (Combate/Arquearia/Magia), os pontos dessa árvore são zerados (os Prestígios de habilidade já conquistados ficam, mas só valem com o rank máximo de novo). Vitalidade não prestigia.
   2) Prestígio da HABILIDADE (skilltree.js): 1 ponto por estrela da perícia da árvore (ofícios e Defesa não dão ponto); rank máximo -> botão ✦ Prestigiar na árvore: efeitos em dobro, menos mana.
   Estado: player.prestige = { perícia: estrelas }. O servidor (security.js) só aceita +1 estrela por vez, com a perícia no 99 no save anterior. */
(function () {
    'use strict';
    const MAXS = 5, PCT = 0.10, $ = (id) => document.getElementById(id);
    const ok = () => typeof player !== 'undefined' && player && player.stats && player.stats.skills;
    const stars = (k) => { const p = ok() && player.prestige; return p && typeof p === 'object' ? Math.max(0, Math.min(MAXS, p[k] | 0)) : 0; };
    const xpMul = (k) => 1 + PCT * stars(k);
    const can = (k) => { if (!ok() || k === 'hp') return false; const s = player.stats.skills[k]; return !!s && s.level >= 99 && stars(k) < MAXS; };
    const TREE_OF = { combat: 'warrior', ranged: 'archer', magic: 'mage' };
    const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const nm = (k) => { try { return Labels.skill(k, player.stats.skills[k].name); } catch (e) { return (player.stats.skills[k] && player.stats.skills[k].name) || k; } };
    let busy = false;
    async function doPrestige(k) {
        const no = { ok: false, msg: 'Chegue ao nível 99 para prestigiar.' }; if (!can(k) || busy) return no;
        busy = true; let saved = false; try { saved = (await saveDataNow(false, { wait: true })) === true; } catch (e) { } finally { busy = false; }   // o servidor precisa ter o nível 99 salvo antes de aceitar a estrela
        if (!saved) { const msg = 'Não foi possível salvar agora. O Prestígio não foi feito e a perícia continua no 99. Tente de novo.'; try { setActionText(msg, '#e67e22'); } catch (e) { } return { ok: false, msg }; }
        if (!can(k)) return no;
        const sk = player.stats.skills[k], old = sk.level;
        if (!player.prestige || typeof player.prestige !== 'object') player.prestige = {};
        player.prestige[k] = stars(k) + 1; sk.xp = 0; sk.level = 1; sk.next = Balance.xpNext(1);
        if (k === 'magic') { player.stats.maxMp = Math.max(Balance.MIN_MP, player.stats.maxMp - Balance.MP_PER_LEVEL * (old - 1)); player.stats.mp = Math.min(player.stats.mp, player.stats.maxMp); }
        try { if (TREE_OF[k] && window.SkillTree) SkillTree.prestigeReset(TREE_OF[k]); } catch (e) { console.error(e); }
        try { Stats.invalidate(); updateUI(); Art.burst(player.x, player.y - 16, '#ffd24a', 24, 2); addFloatingText(player.x, player.y - 50, '✦ Prestígio!', '#ffd24a'); setActionText(nm(k) + ': Prestígio ' + player.prestige[k] + '! +' + Math.round(PCT * 100 * player.prestige[k]) + '% de XP.', '#ffd24a'); } catch (e) { }
        try { await saveDataNow(true); } catch (e) { }
        return { ok: true };
    }
    function render() {
        if (!ok()) return; const keys = Object.keys(player.stats.skills).filter((k) => k !== 'hp');
        const trees = window.SkillTree && SkillTree.prTotal ? SkillNodes.idsFor(!!player.draco) : [];
        const pts = trees.length ? '<b style="color:#ffd24a">Pontos livres: ' + trees.map((t) => esc(SkillNodes.TREES[t].name) + ' ' + SkillTree.prFree(t) + '/' + SkillTree.prTotal(t)).join(' · ') + '</b>' : '';
        const rows = keys.map((k) => { const s = player.stats.skills[k], st = stars(k); return `<div class="pr-row"><div><b>${esc(nm(k))}</b><small>nível ${s.level}</small></div><span class="pr-st">${'✦'.repeat(st)}<i>${'✦'.repeat(MAXS - st)}</i></span><button class="soc-b" data-pk="${esc(k)}" ${can(k) ? '' : 'disabled'}>Prestigiar</button></div>`; }).join('');
        openModal(UIWin.frame({ id: 'pr-box', title: 'Prestígio', icon: 'crown', sub: pts, body: '<p class="pr-tx">No nível 99 a perícia pode recomeçar do nível 1 e ganhar uma estrela: <b>+10% de XP</b> nela para sempre, até 5 estrelas. Se ela tiver árvore de habilidades, os pontos da árvore são zerados.</p><p class="pr-tx">Estrelas de <b>Combate</b>, <b>Arquearia</b> e <b>Magia</b> também dão <b>1 ponto de Prestígio</b> cada, só para a árvore da própria perícia (a draconiana usa as três). Na árvore, use o ponto numa habilidade com rank máximo para dobrar os efeitos e gastar menos mana. Dá para remover e usar em outra.</p><div class="pr-grid">' + rows + '</div>' }));
        const b = $('custom-modal-box'); if (!b) return; b.dataset.social = '1';
        b.onclick = (ev) => { const t = ev.target.closest('button[data-pk]'); if (!t || t.disabled) return; const k = t.dataset.pk; confirmBox(k); };
    }
    function confirmBox(k) {
        const tr = TREE_OF[k];
        openModal(`<h3 style="margin:0 0 6px;color:#ffd24a">Prestigiar ${esc(nm(k))}?</h3><p style="font-size:.85rem">A perícia volta ao <b>nível 1</b>${tr ? ' e os <b>pontos da árvore</b> são zerados (você escolhe de novo)' : ''}. Em troca: <b>+${Math.round(PCT * 100)}% de XP</b> nessa perícia para sempre (estrela ${stars(k) + 1} de ${MAXS}).</p><div style="text-align:right"><button class="soc-b ok" id="pr-yes">Prestigiar</button><button class="soc-b" id="pr-no">Cancelar</button></div>`);
        const b = $('custom-modal-box'); if (b) b.dataset.social = '1';
        $('pr-yes').onclick = async () => { closeModal(); await doPrestige(k); }; $('pr-no').onclick = () => { closeModal(); render(); };
    }
    function inject() {   // botão "Prestígio" no painel de perícias (o da árvore é fixo, em skilltree.js)
        try {
            const sl = $('skills-list'); if (sl && !$('pr-open')) { const b = document.createElement('button'); b.id = 'pr-open'; b.className = 'soc-b'; b.textContent = '✦ Prestígio'; b.style.cssText = 'margin:4px 0;color:#ffd24a;border-color:#ffd24a'; b.onclick = render; sl.parentNode.insertBefore(b, sl); }
        } catch (e) { }
    }
    setInterval(inject, 1500);
    window.Prestige = { stars, xpMul, can, open: render, doPrestige };
})();
