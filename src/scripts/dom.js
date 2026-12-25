export const $ = (s, en = document) => en.querySelector(s);
export const $$ = (s, en = document) => [...en.querySelectorAll(s)];
export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Todo texto que venga de una persona o de un archivo pasa por aquí antes de entrar al HTML */
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
