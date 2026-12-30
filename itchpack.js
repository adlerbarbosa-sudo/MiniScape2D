'use strict';
/* Dragonmoor dentro do itch.io.
   No servidor (server.js): diz quem pode abrir o jogo em moldura e chamar a API. ITCH=0 desliga tudo e volta ao fechado de antes.
   Na linha de comando: monta o .zip que se envia ao itch.io.
       node itchpack.js https://dragonmoor.duckdns.org dragonmoor-itch.zip
   O pacote leva os arquivos do jogo (o itch.io pede o jogo de verdade, não um link) e uma página de abertura. Ela pergunta ao servidor a impressão digital dos arquivos dele (/healthz, campo pk):
   igual à do pacote, roda o jogo com os arquivos do itch.io, falando com o servidor; diferente (saiu versão nova), abre a página do servidor ali mesmo, na moldura.
   Assim ninguém joga versão velha, e reenviar o .zip a cada mudança é opcional. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');

const on = process.env.ITCH !== '0';
const TEST = String(process.env.ITCH_TEST_ORIGIN || '').split(' ').filter((o) => /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(o));   // só para os testes: endereços deste computador no papel do itch.io
const ANCESTORS = 'https://itch.io https://*.itch.io https://*.itch.zone' + TEST.map((o) => ' ' + o).join('');
const origin = (o) => on && typeof o === 'string' && (/^https:\/\/([a-z0-9-]+\.)*itch\.zone$/.test(o) || TEST.includes(o));   // itch.zone: onde o itch.io guarda os jogos de navegador

function files(dir) {   // caminhos relativos, sempre na mesma ordem
    const out = [], walk = (d, r) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.name[0] === '.') continue; const q = r + f.name; if (f.isDirectory()) walk(path.join(d, f.name), q + '/'); else out.push(q); } };
    walk(dir, ''); return out.sort();
}
function hash(dir) { const h = crypto.createHash('sha256'); for (const f of files(dir)) { h.update(f + '\0'); h.update(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest()); } return h.digest('base64url').slice(0, 16); }

/* ---------- pacote ---------- */
function opening(home, pk) {
    return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Dragonmoor</title>
<style>html,body{height:100%;margin:0;background:#120c07;color:#f0e2bd;font:16px Georgia,serif}body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}
img{width:min(560px,80vw);max-height:55vh;object-fit:contain;image-rendering:pixelated}p{margin:0 20px;line-height:1.5;min-height:3em}button{font:inherit;font-weight:700;color:#2a1808;background:linear-gradient(#f3d98a,#c9a24a);border:2px solid #7a5520;border-radius:8px;padding:12px 26px;cursor:pointer}[hidden]{display:none}</style></head>
<body><img src="login/marca.png" alt="Dragonmoor: As Terras do Dragão"><p id="t" role="status"></p><button id="b" hidden></button>
<script>
(function () {
    var HOME = ${JSON.stringify(home)}, PK = ${JSON.stringify(pk)}, pt = /^pt/i.test(navigator.language || ''), t = document.getElementById('t'), b = document.getElementById('b'), n = 0;
    function say(a, c) { t.textContent = pt ? a : c; }
    b.textContent = pt ? 'Tentar de novo' : 'Try again'; b.onclick = function () { n = 0; look(); };
    function look() {
        b.hidden = true; say('Abrindo os portões...', 'Opening the gates...'); var c = new AbortController(), to = setTimeout(function () { c.abort(); }, 8000);
        fetch(HOME + '/healthz', { cache: 'no-store', signal: c.signal }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (h) {
            clearTimeout(to); if (!h.ok || h.closing) throw 0;
            if (h.pk === PK) location.replace('jogo.html?b=' + encodeURIComponent(h.ver) + (h.xr ? '&x=' + encodeURIComponent(h.xr) : '')); else location.replace(HOME + '/');
        }).catch(function () {
            clearTimeout(to); if (++n < 4) return setTimeout(look, 2500);
            say('O servidor do jogo não respondeu. Espera um pouquinho e tenta de novo.', 'The game server did not answer. Please wait a moment and try again.'); b.hidden = false;
        });
    }
    look();
})();
</script></body></html>
`;
}
function game(html, home) {   // o index.html do jogo, sabendo onde o servidor mora
    const head = `<head><script>(function () { var q = new URLSearchParams(location.search), b = q.get('b'), x = +q.get('x'); if (!b) return location.replace('index.html'); window.MS_HOME = ${JSON.stringify(home)}; window.__BUILD = b; if (x > 0) window.MS_XP_RATE = x; })();</script>`;
    if (html.split('<head>').length !== 2) throw new Error('index.html sem <head> único'); return html.replace('<head>', () => head);
}
function zip(list) {   // [nome, Buffer] -> Buffer
    const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = (b) => { let c = -1; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
    const body = [], dir = []; let at = 0;
    for (const [name, raw] of list) {
        const nm = Buffer.from(name), z = zlib.deflateRawSync(raw, { level: 9 }), pack = z.length < raw.length, data = pack ? z : raw, h = Buffer.alloc(26);
        h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(pack ? 8 : 0, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(0x5C21, 8); h.writeUInt32LE(crc(raw), 10); h.writeUInt32LE(data.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(nm.length, 22);
        const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 0, 26); c.writeUInt32LE(at, 42); dir.push(c, nm);
        const s = Buffer.from([0x50, 0x4b, 3, 4]); body.push(s, h, nm, data); at += 30 + nm.length + data.length;
    }
    const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
    return Buffer.concat([...body, d, e]);
}
function build(dir, home) {
    if (!/^https:\/\/[a-z0-9.-]+$/.test(home) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(home)) throw new Error('Endereço do servidor inválido: ' + home + ' (use https:// sem barra no fim)');
    const list = files(dir).filter((f) => f !== 'index.html').map((f) => [f, fs.readFileSync(path.join(dir, f))]);
    list.push(['jogo.html', Buffer.from(game(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), home))], ['index.html', Buffer.from(opening(home, hash(dir)))]);
    const big = list.reduce((a, f) => a + f[1].length, 0); if (list.length > 1000 || big > 500e6 || list.some((f) => f[1].length > 200e6 || f[0].length > 240)) throw new Error('O pacote passou dos limites do itch.io (1000 arquivos, 500 MB, 200 MB por arquivo)');
    return list;
}
module.exports = { on, ANCESTORS, origin, hash, build, zip };

if (require.main === module) {
    const [home, out] = process.argv.slice(2); if (!home || !out) { console.error('Uso: node itchpack.js https://endereco-do-servidor saida.zip'); process.exit(1); }
    const list = build(path.join(__dirname, 'public'), home); fs.writeFileSync(out, zip(list));
    console.log(out + ': ' + list.length + ' arquivos, ' + (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
}
