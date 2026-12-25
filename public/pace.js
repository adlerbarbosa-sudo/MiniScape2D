/* MiniScape 2D — ritmo da conversa com o servidor. O jogo confere a cada 100 ms se precisa enviar; quem está parado envia menos.
   10 por segundo: há outro jogador no mapa e a pessoa mexeu no jogo há pouco, ou este navegador move os monstros para os outros.
   3 por segundo: a pessoa está parada, ou está sozinha no mapa (ninguém vê ela andar). Parado, os outros são desenhados com um pouco mais de atraso (delay), para continuarem andando liso.
   Na hora, em qualquer caso: golpes, troca de mapa e teleporte. */
(function () {
    'use strict';
    const SLOW = 300, HOT = 1500, DELAY = 250, DELAY_SLOW = 600, SAVE_FIRST = 2500, SAVE_EVERY = 10000;
    let sentAt = 0, hotUntil = 0, delay = DELAY, delayAt = 0, alone = true, last = '', map = '', trade = false, savedAt = -SAVE_EVERY;
    window.Pace = {
        /* s: { map, acted, hits, tp, me } — o que mudou desde o último envio */
        due(s) {
            const now = performance.now();
            if (s.acted || s.me !== last) hotUntil = now + HOT;
            last = s.me;
            if (s.hits || s.tp || s.map !== map || trade || (!alone && now < hotUntil) || now - sentAt >= SLOW - 20) { map = s.map; sentAt = now; return true; }
            return false;
        },
        /* depois de cada resposta: tem mais alguém no mapa? há troca aberta? movi monstros que os outros veem? */
        note(payload, data) {
            alone = !data.players || !Object.keys(data.players).length; trade = !!(data.social && data.social.trade);
            if (payload.mobD) hotUntil = Math.max(hotUntil, performance.now() + HOT);
        },
        /* atraso (ms) com que os outros são desenhados: sobe para quem está parado e volta aos poucos, sem pulo */
        delay() {
            const now = performance.now(), step = Math.min(100, Math.max(0, now - delayAt)) * 0.2, to = !alone && now < hotUntil ? DELAY : DELAY_SLOW; delayAt = now;
            return delay += Math.max(-step, Math.min(step, to - delay));
        },
        /* salvar sozinho: a 1ª mudança depois de um tempo quieto sai em 2,5 s; jogando sem parar, 1 vez a cada 10 s. Fechar, minimizar, sair, trocar e vender continuam salvando na hora. */
        saveIn(worldChanged) { return worldChanged ? SAVE_FIRST : Math.max(SAVE_FIRST, savedAt + SAVE_EVERY - performance.now()); },
        saved() { savedAt = performance.now(); }
    };
})();
