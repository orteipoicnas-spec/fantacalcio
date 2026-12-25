# fantacalcio

Webapp per **fantacalcio classico**: recupera automaticamente le news recenti da feed RSS affidabili, le analizza con un'AI (API Mistral) insieme alla tua rosa e ti suggerisce la formazione ideale per ogni giornata, con motivazioni e fonti.

## Architettura (costo 0 €)

- **Frontend**: pagina statica su **GitHub Pages** (`index.html`, `app.js`, `styles.css`)
- **Backend**: **Cloudflare Workers** serverless (`worker.js`) — piano Free, 100.000 richieste/giorno, nessun addebito automatico
- **Fonti news**: feed RSS di [Calcio e Finanza](https://www.calcioefinanza.it/feed/) e [Corriere](https://www.corriere.it/rss/homepage.xml) (lista modificabile in `FEEDS` in `worker.js`)
- **API key Mistral**: salvata come **segreto server-side** nel worker (`MISTRAL_API_KEY`): non tocca mai il browser e non è nel repository

## Deploy del backend (Cloudflare)

1. Nel dashboard [Cloudflare](https://dash.cloudflare.com): **Workers & Pages → Create → Worker**
2. Con l'editor online, incolla il contenuto di [`worker.js`](worker.js) del repository e clicca **Deploy** (oppure connetti il repository GitHub per deploy automatici: è presente `wrangler.toml`)
3. **Settings → Variables and Secrets → Add**: nome `MISTRAL_API_KEY`, tipo *Secret*, incolla la tua chiave API Mistral (gratuita da [console.mistral.ai](https://console.mistral.ai))
4. **Settings → Domains & Routes**: copia l'URL `https://....workers.dev` del worker
5. Verifica che risponda: aprendo l'URL del worker nel browser dovresti vedere `{"ok":true,...}`

## Uso della webapp

1. Attiva **GitHub Pages**: *Settings → Pages → Deploy from a branch → `main` / `(root)` → Save* → sito su `https://<utente>.github.io/fantacalcio/`
2. Nell'app incolla l'URL `workers.dev` del worker nel campo *Connessione al server* e salva (resta solo nel tuo browser)
3. Inserisci la tua **rosa**; facoltativi: partite in programma, note/vincoli/info extra
4. Clicca **Suggerisci la formazione**: il server recupera le news, l'AI analizza tutto e restituisce formazione, panchina, avvisi e fonti

## Limiti noti

- Le **statistiche dettagliate** dei singoli giocatori non sono disponibili da un'API gratuita: l'AI le ricava dalle news e lo segnali se mancano dati
- Alcuni siti bloccano i bot: se un feed non funziona, il worker continua con gli altri (fonti modificabili in `worker.js`)
- Il modello AI è `mistral-small-latest` (variabile `MISTRAL_MODEL` o costante in `worker.js`)
- I consigli dell'AI **non sono una garanzia di punti**: usali come supporto alla decisione
