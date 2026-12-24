/* Avisos do VIP com prazo (as regras ficam em vippromo.js, no servidor). O login e cada save trazem o cargo atual e { until } ou { promo, days }. */
(function () {
    'use strict';
    let cur = null;
    const day = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const say = (text) => { try { setActionText(text, '#f1c40f'); chatMessages.push({ sender: 'Sistema', msg: text, color: '#f1c40f' }); updateChatUI(); } catch (e) { console.error(e); } };
    function apply(data) {
        const before = cur; cur = data.vip || null; if (data.role && userRole !== 'admin' && data.role !== 'admin') userRole = data.role;
        if (cur && cur.until && !(before && before.until)) say((before ? 'Você ganhou VIP Lord! ' : '') + 'Seu VIP Lord (+' + Math.round((Balance.VIP.vip_full.xp - 1) * 100) + '% de XP) vale até ' + day(cur.until) + '.');
        else if (before && before.until && !cur) say('O prazo do seu VIP Lord terminou. Obrigado por jogar!');
        if (window.refreshQuestTracker) refreshQuestTracker();
    }
    /* linha extra no painel das primeiras missões */
    const hint = () => cur && cur.promo && cur.promo > Date.now() ? 'Termine as 8 até ' + day(cur.promo - 1) + ' e ganhe ' + cur.days + ' dias de VIP Lord!' : '';
    window.VipPromo = { apply, hint };
})();
