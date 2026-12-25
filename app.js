const STORAGE_KEY = 'fantacalcio_worker_url';

const workerUrlInput = document.getElementById('worker-url-input');
const urlStatus = document.getElementById('url-status');
const formError = document.getElementById('form-error');
const suggestBtn = document.getElementById('suggest-btn');
const resultSection = document.getElementById('result-section');
const resultEl = document.getElementById('result');
const loadingEl = document.getElementById('loading');
const resultMeta = document.getElementById('result-meta');
const sourcesEl = document.getElementById('sources');

function getWorkerUrl() {
  return (localStorage.getItem(STORAGE_KEY) || '').replace(/\/+$/, '');
}

function setUrlStatus(message, isError) {
  urlStatus.textContent = message;
  urlStatus.classList.toggle('error', Boolean(isError));
}

function showFormError(message) {
  formError.textContent = message;
}

document.getElementById('save-url-btn').addEventListener('click', function () {
  const url = workerUrlInput.value.trim().replace(/\/+$/, '');
  if (!/^https:\/\/.+/.test(url)) {
    setUrlStatus('Incolla un URL valido che inizia con https://', true);
    return;
  }
  localStorage.setItem(STORAGE_KEY, url);
  setUrlStatus('URL salvato solo nel tuo browser ✓', false);
});

function renderSources(sources) {
  sourcesEl.textContent = '';
  (sources || []).forEach(function (source) {
    const li = document.createElement('li');
    if (source.link && /^https?:\/\//i.test(source.link)) {
      const a = document.createElement('a');
      a.href = source.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = source.title;
      li.appendChild(a);
    } else {
      li.textContent = source.title;
    }
    li.textContent += ' — ' + source.feed + (source.date ? ' (' + source.date + ')' : '');
    sourcesEl.appendChild(li);
  });
}

suggestBtn.addEventListener('click', async function () {
  showFormError('');
  const workerUrl = getWorkerUrl();
  if (!workerUrl) {
    showFormError('Salva prima l\'URL del worker Cloudflare nella sezione 1.');
    return;
  }
  const rosa = document.getElementById('rosa').value.trim();
  if (!rosa) {
    showFormError('Inserisci almeno la tua rosa nella sezione 2.');
    return;
  }
  const partite = document.getElementById('partite').value.trim();
  const note = document.getElementById('note').value.trim();

  resultSection.hidden = false;
  loadingEl.hidden = false;
  resultEl.textContent = '';
  resultMeta.textContent = '';
  sourcesEl.textContent = '';
  suggestBtn.disabled = true;

  try {
    const response = await fetch(workerUrl + '/api/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rosa: rosa, partite: partite, note: note })
    });
    const data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      throw new Error(data.error || ('Errore del server (' + response.status + ')'));
    }
    resultEl.textContent = data.suggestion || '';
    const when = data.fetchedAt ? new Date(data.fetchedAt).toLocaleString('it-IT') : '';
    const modelInfo = data.aiModel ? ' · modello AI: ' + data.aiModel : '';
    resultMeta.textContent = 'News analizzate: ' + (data.newsCount || 0) + modelInfo + (when ? ' · aggiornamento: ' + when : '');
    renderSources(data.sources);
  } catch (err) {
    if (err instanceof TypeError) {
      showFormError('Impossibile contattare il server: controlla l\'URL del worker e la connessione. Riprova.');
    } else {
      showFormError(err.message);
    }
  } finally {
    loadingEl.hidden = true;
    suggestBtn.disabled = false;
  }
});

const savedUrl = getWorkerUrl();
if (savedUrl) {
  workerUrlInput.value = savedUrl;
  setUrlStatus('URL salvato nel browser ✓', false);
} else {
  setUrlStatus('Nessun URL salvato.', false);
}
