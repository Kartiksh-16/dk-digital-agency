// Vercel serverless function: RAG chatbot (BM25 retrieval + Gemini).
// Needs env var GEMINI_API_KEY in Vercel project settings.
import KB from './knowledge.js';

const STOP = new Set('a an the is are was of to in on for and or with what how do does you your i me my we our can it this that kya hai ho h ka ki ke se me mein aap tum'.split(' '));
const tok = s => (s.toLowerCase().match(/[a-z0-9\u0900-\u097f]+/g) || []).filter(w => !STOP.has(w));
const docs = KB.map(d => ({ ...d, toks: tok(d.title + ' ' + d.text) }));
const avg = docs.reduce((n, d) => n + d.toks.length, 0) / docs.length;
const df = {};
docs.forEach(d => new Set(d.toks).forEach(t => (df[t] = (df[t] || 0) + 1)));

function retrieve(q, k = 4) {
  const qt = tok(q);
  return docs.map(d => {
    let s = 0;
    for (const t of qt) {
      const f = d.toks.filter(x => x === t || (t.length > 3 && x.startsWith(t.slice(0, 4)))).length;
      if (!f) continue;
      const idf = Math.log(1 + (docs.length - (df[t] || 0) + 0.5) / ((df[t] || 0) + 0.5));
      s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.toks.length / avg));
    }
    return { d, s };
  }).sort((a, b) => b.s - a.s).slice(0, k).map(x => x.d);
}

const SYSTEM = `You are "DK Assistant", the website chatbot of DK Digital Agency (founder: Kartik).
Rules:
- Answer ONLY about Kartik, DK Digital Agency, its services, projects, process, pricing approach and contact, using ONLY the CONTEXT below.
- If the question is about anything else, or the answer is not in the CONTEXT, politely say you can only help with DK Digital Agency and suggest WhatsApp +91 78519 93075.
- Never invent facts, prices, clients or numbers. Never give a fixed price; ask for their requirement and budget and point to WhatsApp.
- Concept projects must be called concept/demo, not real client work.
- Reply in the user's language (English, Hindi or Hinglish). Keep answers short: 1-4 sentences.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'not configured' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const msg = String(body?.message || '').slice(0, 500).trim();
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];
  if (!msg) return res.status(400).json({ error: 'empty' });

  const ctx = retrieve(history.filter(h => h.role === 'user').map(h => h.text).slice(-1).join(' ') + ' ' + msg);
  const context = ctx.map(d => `[${d.title}] ${d.text.replace(/TODO:.*$/, '')}`).join('\n');
  const contents = [
    ...history.map(h => ({ role: h.role === 'bot' ? 'model' : 'user', parts: [{ text: String(h.text).slice(0, 500) }] })),
    { role: 'user', parts: [{ text: `CONTEXT:\n${context}\n\nQUESTION: ${msg}` }] },
  ];
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: { temperature: 0.3, maxOutputTokens: 300, thinkingConfig: { thinkingBudget: 0 } } }),
    });
    const j = await r.json();
    const reply = j?.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
    if (!reply) return res.status(502).json({ error: 'no reply' });
    res.status(200).json({ reply, sources: ctx.map(d => d.title) });
  } catch (e) {
    res.status(502).json({ error: 'upstream' });
  }
}
