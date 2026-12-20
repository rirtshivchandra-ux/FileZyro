const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const esc = (s: string): string => s.replace(/[&<>]/g, (c) => ESC[c] ?? c);

/** Above this size highlighting is skipped so typing stays fast. */
export const HIGHLIGHT_LIMIT = 300_000;

const TOKEN = /("(?:\\.|[^"\\\n])*")(\s*:)?|\b(?:true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

/** Returns HTML-escaped JSON wrapped in <span class="j-…"> tokens. Every piece of user text is escaped first. */
export function highlightJson(text: string): string {
  if (text.length > HIGHLIGHT_LIMIT) return esc(text) + '\n';
  let out = '';
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    out += esc(text.slice(last, i));
    const tok = m[0];
    if (m[1] !== undefined) {
      out += m[2] !== undefined ? `<span class="j-key">${esc(m[1])}</span>${esc(m[2])}` : `<span class="j-str">${esc(m[1])}</span>`;
    } else if (tok === 'true' || tok === 'false') {
      out += `<span class="j-bool">${tok}</span>`;
    } else if (tok === 'null') {
      out += `<span class="j-null">null</span>`;
    } else {
      out += `<span class="j-num">${tok}</span>`;
    }
    last = i + tok.length;
  }
  return out + esc(text.slice(last)) + '\n';
}
