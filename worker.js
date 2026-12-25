const FEEDS = [
  { name: 'Calcio e Finanza', url: 'https://www.calcioefinanza.it/feed/' },
  { name: 'Corriere.it', url: 'https://www.corriere.it/rss/homepage.xml' }
];
const MAX_ITEMS_PER_FEED = 30;
const MAX_NEWS_FOR_AI = 10;
const NEWS_KEYWORDS = /calcio|serie ?a|fantacalcio|inter|juventus|milan|napoli|roma|lazio|atalanta|fiorentina|torino|udinese|genova|sampdoria|venezia|lecce|parma|cagliari|hellas|como|pisa|sassuolo|empoli|bologna|frosinone|infortun|squalific/i;

const AI_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL_CANDIDATES = [
  'llama-3.3-70b-versatile',
  'qwen/qwen3-32b',
  'llama-3.1-8b-instant',
  'gpt-oss-20b'
];

const SYSTEM_PROMPT = `Sei un assistente esperto di fantacalcio classico. Ti fornisco:
- la rosa dei giocatori dell'utente;
- le partite in programma (se fornite);
- note e vincoli personali (se forniti);
- news recenti recuperate da feed RSS affidabili, con data e fonte.

Compito: proponi la formazione ottimale per la prossima giornata:
1. Usa le news per individuare infortuni, squalifiche, dubbi da gioco e forma recente dei giocatori della rosa; segnala come "da nonTitolare" quelli indisponibili.
2. Valuta la difficoltà dell'avversario di ogni squadra: ad esempio nonTitolare un portiere se la sua squadra gioca contro la capolista o una formazione molto forte.
3. Rispetta l'equilibrio dei ruoli (portiere, difensori, centrocampisti, attaccanti) e definisci la panchina.
4. Motiva ogni scelta citando, quando possibile, la news usata (testata e data). Non inventare fatti o statistiche: se un dato non è presente nelle informazioni, dillo esplicitamente.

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
- analisi degli scontri rilevanti`;

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: corsHeaders()
  });
}

function pickTag(block, tag) {
  const re = new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i');
  const m = block.match(re);
  if (!m) return '';
  return m[1].replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim();
}

function stripHtml(text) {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseRss(xml, feedName) {
  const items = [];
  const itemRegex = /<item[\s>]([\s\S]*?)<\/item>/gi;
  let m;
  while ((m = itemRegex.exec(xml)) !== null && items.length < MAX_ITEMS_PER_FEED) {
    const block = m[1];
    const title = stripHtml(pickTag(block, 'title'));
    if (!title) continue;
    const rawDescription = pickTag(block, 'description') || pickTag(block, 'content:encoded') || '';
    items.push({
      feed: feedName,
      title: title,
      link: pickTag(block, 'link'),
      date: pickTag(block, 'pubDate') || pickTag(block, 'date'),
      description: stripHtml(rawDescription).slice(0, 400)
    });
  }
  return items;
}

async function fetchFeed(feed) {
  try {
    const response = await fetch(feed.url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'fantacalcio-bot/1.0' }
    });
    if (!response.ok) return [];
    const xml = await response.text();
    return parseRss(xml, feed.name);
  } catch (e) {
    return [];
  }
}

async function fetchNews() {
  const results = await Promise.all(FEEDS.map(fetchFeed));
  const all = results.flat();
  const relevant = all.filter(function (item) {
    return NEWS_KEYWORDS.test(item.title + ' ' + item.description);
  });
  return (relevant.length >= 5 ? relevant : all).slice(0, MAX_NEWS_FOR_AI);
}

async function callGroqModel(apiKey, model, userPrompt) {
  const response = await fetch(AI_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    body: JSON.stringify({
      model: model,
      temperature: 0.3,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ]
    })
  });
  const data = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    const message = (data && data.error && data.error.message) || ('Errore API Groq (' + response.status + ')');
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  const content = data && data.choices && data.choices[0] &&
    data.choices[0].message && data.choices[0].message.content;
  if (!content) {
    const err = new Error('Risposta API Groq vuota o in formato inatteso.');
    err.status = 502;
    throw err;
  }
  return content;
}

async function callAI(env, userPrompt) {
  const apiKey = env.GROQ_API_KEY;
  if (!apiKey) {
    const err = new Error('Chiave API Groq non configurata: aggiungi il segreto GROQ_API_KEY nelle impostazioni del worker Cloudflare.');
    err.status = 500;
    throw err;
  }
  const models = env.AI_MODEL ? [env.AI_MODEL] : MODEL_CANDIDATES;
  let lastError = null;
  for (const model of models) {
    try {
      const content = await callGroqModel(apiKey, model, userPrompt);
      return { content: content, model: model };
    } catch (err) {
      lastError = err;
      if (err.status === 401 || err.status === 403) throw err;
    }
  }
  if (lastError) {
    lastError.status = lastError.status === 429 ? 429 : 502;
    throw lastError;
  }
  const err = new Error('Nessun modello AI disponibile.');
  err.status = 502;
  throw err;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return json({ ok: true, service: 'fantacalcio-worker' });
    }
    if (url.pathname !== '/api/suggest' || request.method !== 'POST') {
      return json({ error: 'Endpoint non trovato.' }, 404);
    }

    try {
      const body = await request.json();
      const rosa = (body.rosa || '').trim();
      if (!rosa) {
        return json({ error: 'Rosa mancante: inserisci i tuoi giocatori.' }, 400);
      }
      const partite = (body.partite || '').trim();
      const note = (body.note || '').trim();

      const news = await fetchNews();
      const newsText = news.length
        ? news.map(function (item, i) {
            return '[' + (i + 1) + '] (' + item.feed + (item.date ? ', ' + item.date : '') + ') ' +
              item.title + (item.description ? ' — ' + item.description : '');
          }).join('\n')
        : 'Nessuna news disponibile al momento.';

      const userPrompt = [
        'ROSA DEL GIOCATORE:',
        rosa,
        '',
        'PARTITE IN PROGRAMMA:',
        partite || 'Non fornite: basa l\'analisi sulle news e segnalalo.',
        '',
        'NOTE E VINCOLI PERSONALI:',
        note || 'Nessuna.',
        '',
        'NEWS RECENTI (feed RSS):',
        newsText
      ].join('\n');

      const ai = await callAI(env, userPrompt);
      return json({
        suggestion: ai.content,
        aiModel: ai.model,
        newsCount: news.length,
        sources: news.map(function (item) {
          return { title: item.title, link: item.link, date: item.date, feed: item.feed };
        }),
        fetchedAt: new Date().toISOString()
      });
    } catch (err) {
      return json({ error: err.message || 'Errore interno del worker.' }, err.status || 500);
    }
  }
};
