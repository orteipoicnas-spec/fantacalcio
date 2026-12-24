# fantacalcio

Webapp statica (HTML/CSS/JS, zero dipendenze) che suggerisce la formazione ideale di **fantacalcio classico** per ogni giornata, usando un'AI tramite l'API Mistral.

## Come si usa

1. **Attiva GitHub Pages**: nel repository vai su *Settings → Pages → Build and deployment → Deploy from a branch* → branch `main`, cartella `/ (root)` → *Save*. Il sito sarà disponibile su `https://<utente>.github.io/fantacalcio/`.
2. Apri il sito e incolla la tua **API key Mistral** (piano gratuito Experiment da [console.mistral.ai](https://console.mistral.ai)) nel campo *Chiave API* e clicca *Salva chiave*. La chiave resta solo nel `localStorage` del tuo browser; puoi rimuoverla con *Cancella*.
3. Compila i campi della giornata:
   - i tuoi giocatori (rosa);
   - infortuni e indisponibili (puoi incollare il testo delle news dai siti);
   - partite in programma;
   - note o vincoli personali (facoltativo).
4. Clicca **Suggerisci la formazione**: l'AI restituisce formazione, panchina, avvisi e analisi degli scontri, con motivazioni.

## Sicurezza

- **Nessuna API key è nel repository o nel codice**: la inserisci tu direttamente nella pagina, e resta nel solo browser.
- La pagina è statica: i dati digitati non vengono salvati da nessun server. L'unica chiamata di rete parte dal browser ed è verso `api.mistral.ai`.

## Limiti noti

- **Niente scraping automatico** delle news: il CORS dei browser lo blocca. Incolla tu i testi aggiornati prima di ogni giornata.
- La chiamata API avviene **dal browser** e dipende dal supporto CORS di `api.mistral.ai`: se il browser la bloccasse, la webapp mostra un messaggio di errore invece del consiglio.
- Il modello usato è `mistral-small-latest` (costante `MODEL` in `app.js`): cambialo se il piano della tua API key non lo include.
- I consigli dell'AI **non sono una garanzia di punti**: usali come supporto alla decisione, non come verità.
