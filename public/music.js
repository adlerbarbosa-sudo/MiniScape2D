/* MiniScape 2D — trilha sonora medieval com faixas reais (domínio público / CC0, ver public/audio/music/CREDITS.md).
   Cada contexto (cidade, casa, ermos, terras altas, deserto, masmorra, lugares sombrios, combate) tem uma pequena playlist.
   As faixas tocam por streaming (<audio> ligado ao WebAudio), então passam pelos controles de Música/Geral/Sem som do menu.
   Troca de contexto = crossfade suave; ao voltar para um contexto, a faixa continua de onde parou.
   A música só muda quando o tipo de lugar muda ou quando um combate começa/termina — hora do dia e clima não mexem nela. */
(function () {
    'use strict';
    const DIR = 'audio/music/';
    const PLAYLISTS = {
        town:    ['town_dancing_at_the_inn.mp3', 'town_celebration.mp3', 'town_blacksmith.mp3'],
        home:    ['home_bonfire.mp3', 'town_dancing_at_the_inn.mp3'],
        wild:    ['wild_la_citadelle.mp3', 'wild_royal_coupling.mp3', 'wild_the_britons.mp3'],
        high:    ['high_the_crown.mp3', 'wild_the_britons.mp3'],
        desert:  ['desert_nomadic_sunset.mp3', 'wild_la_citadelle.mp3'],
        dungeon: ['dungeon_night_in_the_castle.mp3', 'dungeon_ancient_rite.mp3'],
        dark:    ['dark_consecrated_ground.mp3', 'dungeon_ancient_rite.mp3'],
        forge:   ['town_blacksmith.mp3', 'home_bonfire.mp3'],
        combat:  ['combat_rulers_of_our_lands.mp3', 'combat_black_knight.mp3']
    };
    /* bioma (como o jogo classifica o mapa) -> playlist */
    const SONG2LIST = { village: 'town', forge: 'forge', home: 'home', forest: 'wild', river: 'wild', sea: 'wild', oasis: 'wild', swamp: 'dungeon', mountain: 'high', snow: 'high', desert: 'desert', mine: 'dungeon', lair: 'dungeon', grave: 'dark', volcano: 'dark', combat: 'combat', combat_dark: 'combat' };
    const REG2SONG = { temperado: 'village', floresta: 'forest', rio: 'river', litoral: 'sea', pantano: 'swamp', serra: 'mountain', gelo: 'snow', estrada_areias: 'desert', deserto: 'desert', oasis: 'oasis', sombria: 'grave', cemiterio: 'grave', fortaleza: 'grave', vulcao: 'volcano', selva: 'forest', encosta: 'volcano', canion: 'desert', savana: 'oasis', estepe: 'mountain' };
    const GAIN = 2.0;             // as faixas foram normalizadas (-20 LUFS); este é o nível delas dentro do canal de música
    const FADE_IN = 2.5, FADE_OUT = 2.5, FADE_COMBAT = 0.9;
    const MAX_TRACKS = 4;         // quantos <audio> mantemos vivos (para retomar de onde parou) antes de liberar o mais antigo

    let X = null, ctx, musBus, S;
    let cur = null, curList = null, combatUntil = 0, forced = false;
    const tracks = {};            // arquivo -> { el, src, g, used }
    const listPos = {};           // playlist -> índice da faixa atual
    let active = null;            // faixa tocando agora

    function makeTrack(file) {
        let t = tracks[file]; if (t) { t.used = performance.now(); return t; }
        const el = new Audio(); el.preload = 'auto'; el.crossOrigin = 'anonymous'; el.src = DIR + file;
        const src = ctx.createMediaElementSource(el), g = ctx.createGain(); g.gain.value = 0.0001; src.connect(g); g.connect(musBus);
        t = tracks[file] = { file, el, src, g, used: performance.now() };
        el.addEventListener('ended', () => { if (active === t) nextInList(); });
        const keys = Object.keys(tracks);
        if (keys.length > MAX_TRACKS) {   // libera a faixa parada usada há mais tempo
            let old = null; keys.forEach((k) => { const o = tracks[k]; if (o !== t && o !== active && (!old || o.used < old.used)) old = o; });
            if (old) { try { old.el.pause(); old.el.removeAttribute('src'); old.el.load(); old.src.disconnect(); old.g.disconnect(); } catch (e) { } delete tracks[old.file]; }
        }
        return t;
    }
    function fadeTo(t, v, dur) { const n = ctx.currentTime, g = t.g.gain; g.cancelScheduledValues(n); g.setValueAtTime(Math.max(0.0001, g.value), n); g.linearRampToValueAtTime(Math.max(0.0001, v), n + dur); }
    function playEl(t) { if (S && S.muted) return; const p = t.el.play(); if (p && p.catch) p.catch(() => { }); }
    function switchTo(t, fadeIn) {
        if (active === t) return;
        const old = active; active = t; t.used = performance.now();
        if (old) { fadeTo(old, 0.0001, FADE_OUT); setTimeout(() => { if (active !== old) old.el.pause(); }, FADE_OUT * 1000 + 150); }
        if (t.el.ended) t.el.currentTime = 0;
        fadeTo(t, GAIN, fadeIn); playEl(t);
    }
    function startList(name) {
        const list = PLAYLISTS[name]; if (!list || !ctx) return;
        curList = name; if (listPos[name] == null) listPos[name] = 0;
        switchTo(makeTrack(list[listPos[name] % list.length]), name === 'combat' ? FADE_COMBAT : FADE_IN);
    }
    function nextInList() {
        const list = PLAYLISTS[curList]; if (!list) return;
        listPos[curList] = (listPos[curList] + 1) % list.length;
        const t = makeTrack(list[listPos[curList]]);
        if (t === active) { t.el.currentTime = 0; playEl(t); return; }
        t.el.currentTime = 0; switchTo(t, 1.2);
    }
    function startSong(key) {
        const list = SONG2LIST[key]; if (!list) return; cur = key;
        if (list === curList && active) return;
        if (list === 'combat') listPos.combat = ((listPos.combat == null ? -1 : listPos.combat) + 1) % PLAYLISTS.combat.length;   // alterna a música de combate a cada luta
        startList(list);
    }

    /* ---------- qual música? (só muda por bioma ou combate) ---------- */
    function biomeSong() {
        try {
            const m = gameMaps[currentMap]; if (!m) return 'village'; if (m.music && SONG2LIST[m.music]) return m.music;   // mapa com música própria
            const mk = Env.mapKind(m), rg = Env.regionOf(m);
            if (mk === 'home') return 'home';
            if (mk === 'dark') return rg === 'cemiterio' || rg === 'sombria' ? 'grave' : (rg === 'vulcao' ? 'volcano' : 'lair');
            if (mk === 'dim') return 'mine';
            return REG2SONG[rg] || 'village';
        } catch (e) { return 'village'; }
    }
    function inCombat(now) {
        if (now < combatUntil) return true;
        try {
            const es = gameMaps[currentMap] && gameMaps[currentMap].entities; if (!es || !player || !(player.stats.hp > 0)) return false;
            for (let i = 0; i < es.length; i++) { const o = es[i]; if (o.type === 'enemy' && o.active && o.aggroTarget === currentUser && Math.hypot(o.x - player.x, o.y - player.y) < 520) { combatUntil = now + 6000; return true; } }
        } catch (e) { }
        return false;
    }
    function decide() {
        const now = performance.now(); const b = biomeSong(); let k = b;
        if (inCombat(now)) k = 'combat';
        if (!forced && k !== cur) startSong(k);
    }
    function boot() {
        if (X) return true; if (!window.Sfx || !Sfx.ready || !Sfx.ready()) return false; X = Sfx._bus(); ({ ctx, musBus, S } = X); if (!ctx || !musBus) { X = null; return false; }
        return true;
    }
    /* sem som ou música no zero: pausa o streaming (economiza dados); ao voltar, retoma */
    function silent() { return !S || S.muted || !(S.music > 0) || !(S.master > 0); }
    setInterval(() => {
        try {
            if (!boot()) return; if (ctx.state !== 'running') return;
            if (silent()) { if (active && !active.el.paused) active.el.pause(); return; }
            decide();
            if (active && active.el.paused && !active.el.ended) playEl(active);
        } catch (e) { }
    }, 250);
    /* iOS/Safari só deixam o <audio> tocar a partir de um toque/tecla: aproveita qualquer interação para destravar */
    ['pointerdown', 'keydown', 'touchend'].forEach((ev) => window.addEventListener(ev, () => { try { if (active && active.el.paused && !silent()) playEl(active); } catch (e) { } }, { passive: true }));
    function hit() { combatUntil = performance.now() + 7000; }
    window.addEventListener('load', () => {
        const w = (n) => { const o = window[n]; if (typeof o === 'function') window[n] = function (t, d) { const r = o.apply(this, arguments); try { if (n === 'applyDamage') { if (t && t.type === 'enemy' && d > 0) hit(); } else hit(); } catch (e) { } return r; }; };
        w('applyDamage');
        let hp0 = null; setInterval(() => { try { if (player && player.stats) { if (hp0 != null && player.stats.hp < hp0 && gameMaps[currentMap] && Env.mapKind(gameMaps[currentMap]) !== 'home') hit(); hp0 = player.stats.hp; } } catch (e) { } }, 200);
    });
    window.Music = {
        current: () => cur, playlist: () => curList, track: () => active && active.file, songs: Object.keys(SONG2LIST), PLAYLISTS,
        force(k) { if (SONG2LIST[k]) { forced = true; startSong(k); } }, auto() { forced = false; cur = null; }, next: nextInList
    };
})();
