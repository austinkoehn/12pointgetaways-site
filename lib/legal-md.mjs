// Turns the legal pages' markdown (content/legal/*.md) into HTML for /privacy and /terms.
// Supports only what those files use: front matter, ## and ### headings, paragraphs (single line breaks kept),
// "- " bullets with one nested level ("  - "), a "> " draft note, **bold**, *italic*, [text](url) links and <!-- comments -->.
// Text still waiting on an answer, like [CONFIRM: ...], is highlighted so nobody mistakes it for final wording.
// See docs/legal-pages.md.

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Brackets that still need an answer: [CONFIRM...], [WHO HAS ACCESS...], [OTHER PROVIDERS...], [COUNSEL TO CONFIRM...], etc.
// A bracket that starts with two capital letters and isn't a [link](...) counts.
export const OPEN_BRACKET = /\[([A-Z]{2}[^\]]*)\](?!\()/g;

export function inline(text) {
  const links = [];
  let s = String(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => { links.push([t, u]); return `\u0000${links.length - 1}\u0000`; });
  s = esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*]+)\*(?![\w*])/g, '$1<em>$2</em>')
    .replace(OPEN_BRACKET, (m) => (m === '[BRACKETS]' ? m : `<mark class="tbd${m.startsWith('[MUST FIX') ? ' must-fix' : ''}">${m}</mark>`));
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => {
    const [t, u] = links[i];
    const ext = /^https?:\/\//.test(u) && !u.startsWith('https://12pointgetaways.com');
    return `<a href="${esc(u.replace(/^https:\/\/12pointgetaways\.com(?=\/)/, ''))}"${ext ? ' rel="noopener"' : ''}>${esc(t)}</a>`;
  });
}

export function parseLegal(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n/);
  const meta = {};
  if (m) for (const line of m[1].split('\n')) { const i = line.indexOf(':'); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  const body = (m ? md.slice(m[0].length) : md).replace(/<!--[\s\S]*?-->/g, '');
  return { meta, html: render(body), openBrackets: [...body.matchAll(OPEN_BRACKET)].map((x) => x[0]).filter((x) => x !== '[BRACKETS]') };
}

function render(body) {
  const out = [];
  let para = [], list = null; // list = [{ text, sub: [] }]
  const flushPara = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; };
  const flushList = () => {
    if (list) out.push(`<ul>${list.map((li) => `<li>${inline(li.text)}${li.sub.length ? `<ul>${li.sub.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`);
    list = null;
  };
  const flush = () => { flushPara(); flushList(); };
  for (const line of body.split('\n')) {
    let x;
    if (!line.trim()) { flush(); continue; }
    if ((x = line.match(/^(#{2,3}) (.+)$/))) { flush(); const n = x[1].length; out.push(`<h${n}>${inline(x[2])}</h${n}>`); continue; }
    if ((x = line.match(/^> (.+)$/))) { flush(); out.push(`<p class="draft-note" role="note">${inline(x[1])}</p>`); continue; }
    if ((x = line.match(/^ {2,}- (.+)$/)) && list) { list[list.length - 1].sub.push(x[1]); continue; }
    if ((x = line.match(/^- (.+)$/))) { flushPara(); (list ||= []).push({ text: x[1], sub: [] }); continue; }
    flushList(); para.push(line.trim());
  }
  flush();
  return out.join('\n');
}
