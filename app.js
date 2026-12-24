const MODEL = 'mistral-small-latest';
const API_URL = 'https://api.mistral.ai/v1/chat/completions';
const STORAGE_KEY = 'fantacalcio_mistral_api_key';

const SYSTEM_PROMPT = `Sei un assistente esperto di fantacalcio classico. Riceverai:
- la rosa dei giocatori dell'utente;
- le news su infortuni, squalifiche e indisponibilità;
- le partite in programma nella giornata;
- note o vincoli personali opzionali.

Compito: proponi la formazione ottimale per la prossima giornata, considerando:
1. Segnala come "da nonTitolare" i giocatori infortunati, squalificati o altrimenti indisponibili.
2. Valuta la difficoltà dell'avversario di ogni squadra: ad esempio nonTitolare un portiere se la sua squadra gioca contro la capolista o una formazione molto forte.
3. Rispetta l'equilibrio dei ruoli (portiere, difensori, centrocampisti, attaccanti) e definisci la panchina.
4. Motiva brevemente ogni scelta usando solo i dati forniti, senza inventare fatti.

Rispondi in italiano, in Markdown, con questa struttura:
### Formazione consigliata
- Portiere: nome (motivo)
- Difensori: nomi (motivi)
- Centrocampisti: nomi (motivi)
- Attaccanti: nomi (motivi)
- Panchina: nomi
### Avvisi
- giocatori da evitare o dubbi
### Analisi partite chiave
- analisi degli scontri rilevanti
Se un dato manca o è ambiguo, dillo esplicitamente invece di inventarlo.`;

const apiKeyInput = document.getElementById('api-key-input');
const keyStatus = document.getElementById('key-status');
const formError = document.getElementById('form-error');
const suggestBtn = document.getElementById('suggest-btn');
const resultSection = document.getElementById('result-section');
const resultEl = document.getElementById('result');
const loadingEl = document.getElementById('loading');

function getApiKey() {
  return localStorage.getItem(STORAGE_KEY) || '';
}

function setKeyStatus(message, isError) {
  keyStatus.textContent = message;
  keyStatus.classList.toggle('error', Boolean(isError));
}

function showFormError(message) {
  formError.textContent = message;
}

document.getElementById('save-key-btn').addEventListener('click', function () {
  const key = apiKeyInput.value.trim();
  if (!key) {
    setKeyStatus('Incolla prima una API key valida.', true);
    return;
  }
  localStorage.setItem(STORAGE_KEY, key);
  setKeyStatus('Chiave salvata solo nel tuo browser ✓', false);
});

document.getElementById('clear-key-btn').addEventListener('click', function () {
  localStorage.removeItem(STORAGE_KEY);
  apiKeyInput.value = '';
  setKeyStatus('Chiave rimossa dal browser.', false);
});

suggestBtn.addEventListener('click', async function () {
  showFormError('');
  const apiKey = getApiKey();
  if (!apiKey) {
    showFormError('Salva prima la tua API key Mistral nella sezione 1.');
    return;
  }
  const rosa = document.getElementById('rosa').value.trim();
  const indisponibili = document.getElementById('indisponibili').value.trim();
  const partite = document.getElementById('partite').value.trim();
  const note = document.getElementById('note').value.trim();
  if (!rosa) {
    showFormError('Inserisci almeno la tua rosa nella sezione 2.');
    return;
  }

  const userPrompt = [
    'ROSA DEL GIOCATORE:',
    rosa,
    '',
    'INFORTUNI E INDISPONIBILI:',
    indisponibili || 'Nessuna news fornita.',
    '',
    'PARTITE DELLA GIORNATA:',
    partite || 'Non fornite.',
    '',
    'NOTE E VINCOLI PERSONALI:',
    note || 'Nessuna.'
  ].join('\n');

  resultSection.hidden = false;
  loadingEl.hidden = false;
  resultEl.textContent = '';
  suggestBtn.disabled = true;

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('API key non valida o non autorizzata (401). Controlla la chiave e i permessi del tuo piano.');
      }
      if (response.status === 429) {
        throw new Error('Troppe richieste (429 rate limit). Attendi qualche minuto e riprova.');
      }
      let detail = '';
      try {
        const body = await response.json();
        if (body && body.message) detail = ': ' + body.message;
      } catch (e) { /* risposta non JSON */ }
      throw new Error('Errore API (' + response.status + ')' + detail);
    }

    const data = await response.json();
    const content = data && data.choices && data.choices[0] &&
      data.choices[0].message && data.choices[0].message.content;
    if (!content) {
      throw new Error('Risposta API vuota o in formato inatteso.');
    }
    resultEl.textContent = content;
  } catch (err) {
    if (err instanceof TypeError) {
      showFormError('Impossibile contattare l\'API: controlla la connessione o eventuali blocchi del browser (CORS). Riprova più tardi.');
    } else {
      showFormError(err.message);
    }
  } finally {
    loadingEl.hidden = true;
    suggestBtn.disabled = false;
  }
});

const savedKey = getApiKey();
if (savedKey) {
  apiKeyInput.value = savedKey;
  setKeyStatus('Chiave salvata nel browser ✓ (clicca Cancella per rimuoverla).', false);
} else {
  setKeyStatus('Nessuna chiave salvata.', false);
}
