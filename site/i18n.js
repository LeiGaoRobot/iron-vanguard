// Language layer. Every Chinese string literal in the game modules is wrapped as T_('…') and every Chinese
// template literal is tagged T_`…` (scratchpad tool wrap_l.js did the wrapping; new code should do the same).
// Chinese: T_ returns the text unchanged. English: it is looked up in EN_DICT (i18n_en.js); template keys
// replace each ${…} with {0}, {1}, … in order, and the English value may use them in any order.
// A missing entry falls back to the Chinese text. The language is fixed at load; switching reloads the page.
import { EN_DICT } from './i18n_en.js';

function pickLang() {
  try { const q = /[?&]lang=(zh|en)\b/.exec(location.search); if (q) return q[1]; } catch (e) { /* no location */ }
  try { const c = JSON.parse(localStorage.getItem('ironvanguard.cfg.v1') || '{}'); if (c.lang === 'zh' || c.lang === 'en') return c.lang; } catch (e) { /* no storage */ }
  try { if (typeof wx !== 'undefined') return 'zh'; } catch (e) { /* not WeChat */ }
  try { const n = (navigator.languages && navigator.languages[0]) || navigator.language || ''; if (/^zh(?:[-_]|$)/i.test(n)) return 'zh'; } catch (e) { /* no navigator */ }
  return 'en';
}
export const LANG = pickLang();
const isEN = LANG === 'en';
const tcache = new WeakMap();
export const MISSING = new Set();   // English keys asked for but not in the dictionary (inspect in the console)

export function T_(s, ...v) {
  if (typeof s === 'string') {
    if (!isEN) return s;
    const t = EN_DICT[s];
    if (t === undefined) { MISSING.add(s); return s; }
    return t;
  }
  if (!isEN) { let o = s[0]; for (let i = 1; i < s.length; i++) o += String(v[i - 1]) + s[i]; return o; }
  let t = tcache.get(s);
  if (t === undefined) {
    let k = s[0]; for (let i = 1; i < s.length; i++) k += `{${i - 1}}` + s[i];
    t = EN_DICT[k];
    if (t === undefined) { MISSING.add(k); t = k; }
    tcache.set(s, t);
  }
  return t.replace(/\{(\d+)\}/g, (m, i) => String(v[+i]));
}
