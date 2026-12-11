// Floating DK chatbot widget + shared API helper (window.dkAsk).
(() => {
  window.dkAsk = async (message, history = []) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, history }), signal: ctl.signal });
      if (!r.ok) return null;
      const j = await r.json(); return j.reply || null;
    } finally { clearTimeout(t); }
  };
  const WA = 'Sorry, I could not connect right now. Please message us on WhatsApp: +91 78519 93075.';
  document.addEventListener('DOMContentLoaded', () => {
    const fab = document.createElement('button');
    fab.className = 'cw-fab'; fab.type = 'button'; fab.setAttribute('aria-label', 'Open chat'); fab.textContent = 'AI';
    const panel = document.createElement('div');
    panel.className = 'cw-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'DK Assistant chat');
    panel.innerHTML = '<div class="chat-head"><span><span class="dot"></span> DK Assistant</span><button class="cw-x" type="button" aria-label="Close chat">×</button></div><div class="chat-log" data-lenis-prevent aria-live="polite"></div><form class="chat-in"><input placeholder="Ask about Kartik, services, projects…" aria-label="Message" autocomplete="off" maxlength="500"><button class="btn"><span>Send</span></button></form>';
    document.body.append(panel, fab);
    const log = panel.querySelector('.chat-log'), form = panel.querySelector('form'), inp = panel.querySelector('input');
    const hist = []; let busy = false;
    const add = (t, who) => { const m = document.createElement('div'); m.className = 'msg ' + who; m.textContent = t; log.appendChild(m); log.scrollTop = log.scrollHeight; return m; };
    add('Hi! I am DK Assistant. Ask me about Kartik, our services or projects.', 'bot');
    const toggle = o => { panel.classList.toggle('open', o); if (o) inp.focus(); };
    fab.addEventListener('click', () => toggle(!panel.classList.contains('open')));
    panel.querySelector('.cw-x').addEventListener('click', () => toggle(false));
    form.addEventListener('submit', async e => {
      e.preventDefault(); const q = inp.value.trim(); if (!q || busy) return;
      busy = true; inp.value = ''; add(q, 'me');
      const ty = add('', 'bot typing'); ty.innerHTML = '<i></i><i></i><i></i>';
      let r = null; try { r = await window.dkAsk(q, hist); } catch {}
      ty.remove(); const t = r || WA; add(t, 'bot');
      hist.push({ role: 'user', text: q }, { role: 'bot', text: t }); busy = false;
    });
  });
})();
