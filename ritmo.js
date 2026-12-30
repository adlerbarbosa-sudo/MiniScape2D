'use strict';
/* Ritmo do servidor (par de public/pace.js): de quanto em quanto tempo quem está jogando perto de outros manda a sua posição.
   Com pouca gente nada muda: 100 ms, 10 vezes por segundo. Enchendo, o intervalo cresce em degraus de 50 ms para o total de envios caber em ALVO por segundo,
   em vez de o servidor atrasar todo mundo. Se mesmo assim ele se atrasar (máquina ocupada ou segurada pela hospedagem), sobe mais um degrau de cada vez e volta sozinho.
   Golpes, troca de mapa e teleporte continuam indo na hora, e o navegador desenha os outros com um pouco mais de atraso para andarem lisos. */
const STEP = 50, MIN = 100, MAX = 300, TICK = 100, WIN = 20, LATE = 25, CALM = 8, REST = 5;

function createRitmo({ online, alvo, now }) {
    alvo = alvo > 0 ? alvo : 600; now = now || (() => performance.now());
    let extra = 0, last = 0, sum = 0, n = 0, calm = 0;
    const base = () => Math.min(MAX - STEP, Math.max(MIN, Math.ceil(online() * 1000 / alvo / STEP) * STEP));
    function beat() {   // chamado a cada TICK ms: quanto o relógio atrasou diz se o servidor está dando conta
        const t = now(); if (last) { sum += Math.max(0, t - last - TICK); n++; } last = t; if (n < WIN) return;
        const late = sum / n; sum = n = 0;
        if (late > LATE) { calm = 0; if (base() + extra < MAX) extra += STEP; }
        else if (late < CALM && extra && ++calm >= REST) { calm = 0; extra -= STEP; }
    }
    return { every: () => Math.min(MAX, base() + extra), beat, TICK };
}
module.exports = { createRitmo };
