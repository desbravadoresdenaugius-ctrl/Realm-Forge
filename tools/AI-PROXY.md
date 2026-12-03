# Proxy de IA opcional — RealmForge (R4 / FB6 Opção B)

Este Worker permite que visitantes do RealmForge usem **Descrever seu mundo** com IA **sem precisar criar chave própria**, mantendo sua chave secreta do Google AI Studio protegida no servidor.

## Deploy em 2 minutos (Cloudflare Workers — plano gratuito)

1. Crie uma chave gratuita no [Google AI Studio](https://aistudio.google.com/apikey).
2. No painel do [Cloudflare Workers](https://dash.cloudflare.com/), crie um Worker novo e cole o conteúdo de [`tools/ai-proxy-worker.js`](ai-proxy-worker.js).
3. Em **Settings → Variables and Secrets**, adicione:
   - `GEMINI_API_KEY` *(Secret)*: sua chave do Google AI Studio.
   - `ALLOWED_ORIGIN` *(Text, opcional)*: `https://desbravadoresdenaugius-ctrl.github.io` (ou `*` para testar localmente).
4. Faça o deploy. Você receberá uma URL como `https://realmforge-ai.<sua-conta>.workers.dev`.
5. No RealmForge → **Mundo Vivo → Descrever seu mundo → Chave de IA gratuita opcional**, selecione **URL de Proxy de IA (sem chave)** e cole a URL do Worker.

> Se o limite gratuito da API acabar ou o Worker ficar indisponível, o RealmForge volta automaticamente para o parser offline por regras.
