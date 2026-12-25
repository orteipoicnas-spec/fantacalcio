# fantacalcio

Webapp per **fantacalcio classico**: recupera automaticamente le news recenti da feed RSS affidabili, le analizza con un'AI (API **Groq**, piano gratuito) insieme alla tua rosa e ti suggerisce la formazione ideale per ogni giornata, con motivazione e fonti.

## Architettura (costo 0 €)

- **Frontend**: pagina statica su **GitHub Pages** (`index.html`, `app.js`, `styles.css`)
- **Backend**: **Cloudflare Workers** serverless (`worker.js`) — piano Free, 100.000 richieste/giorno, nessun addebito automatico
- **AI**: **Groq** piano Free — chiave API gratuita **senza carta di credito**, limiti free (circa 10 req/min, 100 req/giorno per modello), più che sufficienti per uso personale
- **Fonti news**: feed RSS di [Calcio e Finanza](https://www.calcioefinanza.it/feed/) e [Corriere](https://www.corriere.it/rss/homepage.xml) (lista modificabile in `FEEDS` in `worker.js`)
- **Chiave API**: salvata come **segreto server-side** nel worker (`GROQ_API_KEY`): non tocca mai il browser e non è nel repository

> Nota: l'API Mistral non è più inclusa nel piano gratuito per i nuovi account (richiede sottoscrizione). Per questo la webapp usa Groq.

## Deploy del backend (Cloudflare)

1. Crea la **chiave API Groq gratuita**: [console.groq.com](https://console.groq.com) → *API Keys → Create API Key* (nessuna carta richiesta per il piano Free)
2. Nel dashboard [Cloudflare](https://dash.cloudflare.com): **Workers & Pages → il tuo worker → editor** → incolla il contenuto di [`worker.js`](worker.js) → **Deploy**
3. **Settings → Variables and Secrets → Add**: nome `GROQ_API_KEY`, tipo *Secret*, incolla la chiave Groq (puoi eliminare il vecchio `MISTRAL_API_KEY`)
4. Il worker prova automaticamente i modelli free in ordine (`llama-3.3-70b-versatile`, `qwen/qwen3-32b`, ...): se serve forzare un modello, aggiungi la variabile `AI_MODEL`
5. Verifica: aprendo l'URL `workers.dev` del worker nel browser dovresti vedere `{"ok":true,...}`

## Uso della webapp

1. Attiva **GitHub Pages**: *Settings → Pages → Deploy from a branch → `main` / `(root)` → Save* → sito su `https://<utente>.github.io/fantacalcio/`
2. Nell'app incolla l'URL `workers.dev` del worker nel campo *Connessione al server* e salva (resta solo nel tuo browser)
3. Inserisci la tua **rosa**; facoltativi: partite in programma, note/vincoli/info extra
4. Clicca **Suggerisci la formazione**: il server recupera le news, l'AI analizza tutto e restituisce formazione, panchina, avvisi e fonti

## Limiti noti

- Le **statistiche dettagliate** dei singoli giocatori non sono disponibili da un'API gratuita: l'AI le ricava dalle news e lo signalerò se mancano dati
- Alcuni siti bloccano i bot: se un feed non funziona, il worker continua con gli altri (fonti modificabili in `worker.js`)
- I consigli dell'AI **non sono una garanzia di punti**: usali come supporto alla decisione
