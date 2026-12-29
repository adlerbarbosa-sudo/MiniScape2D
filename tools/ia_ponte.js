'use strict';
/* Roda no computador que tem o modelo. Não abre porta nenhuma: liga para o servidor do jogo e pergunta se tem fala para escrever.
   Uso: IA_JOGO=https://endereco-do-jogo IA_PONTE_CHAVE=<32 letras ou mais> [IA_LOCAL=http://127.0.0.1:8080/v1] [IA_MODELO=nome] node tools/ia_ponte.js
   Só fala com esses dois endereços, não lê nem grava arquivo e não executa nada do que recebe. */
const E = process.env, JOGO = String(E.IA_JOGO || '').replace(/\/$/, ''), LOCAL = E.IA_LOCAL || 'http://127.0.0.1:8080/v1', F = require('../iafala.js');
if (!/^https:\/\//.test(JOGO) && !/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(JOGO)) { console.error('IA_JOGO precisa começar com https://'); process.exit(1); }
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(LOCAL)) { console.error('O modelo tem de estar neste computador.'); process.exit(1); }
const m = F.porHttp({ url: LOCAL, modelo: E.IA_MODELO || 'local' }), post = (b) => fetch(JOGO + '/api/ia/ponte', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(35000), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + E.IA_PONTE_CHAVE }, body: JSON.stringify(b) });
const okMsg = (p) => p && Number.isInteger(p.id) && Array.isArray(p.messages) && p.messages.length < 14 && p.messages.every((x) => x && ['system', 'user', 'assistant'].includes(x.role) && typeof x.content === 'string' && x.content.length < 8000);
const VEZES = Math.min(4, Math.max(1, +E.IA_JUNTOS || 2)); let nestes = 0, dorme = 1000;
(async () => {
    for (; ;) {
        try {
            const r = await post({}); if (r.status === 403) { console.error('Chave recusada.'); process.exit(1); } if (!r.ok) throw new Error('http ' + r.status); dorme = 1000; const p = await r.json();
            if (okMsg(p)) { nestes++; m.pergunte(p.messages, p.schema, 60000).then((x) => post({ id: p.id, texto: String(x.texto).slice(0, 3900) })).catch((e) => console.error('modelo:', e.message)).finally(() => { nestes--; }); while (nestes >= VEZES) await new Promise((o) => setTimeout(o, 50)); }
        } catch (e) { console.error('sem ligação com o jogo:', e.message); await new Promise((o) => setTimeout(o, dorme)); dorme = Math.min(60000, dorme * 2); }
    }
})();
