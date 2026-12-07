/**
 * SIGDOC-SUMBE — core/utils.js
 * Utilitários partilhados (Fase 1, Dez/2026). Só entra aqui o que é
 * comprovadamente idêntico entre páginas: nada muda de comportamento ao migrar.
 *
 * Uso:  import { esc, sanitizarHtmlDoc, toDate } from "./core/utils.js";
 */

const MAPA_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapa texto para inserir em HTML (conteúdo e atributos). Substitui escA, escF, escAud, escHtml, escapeHtml, escaparHtml… */
export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => MAPA_ESC[c]);
}

/** Como esc(), mas converte quebras de linha em <br>. */
export function escMultiline(v) {
  return esc(v).replace(/\n/g, "<br>");
}

/**
 * Limpa HTML guardado no Firestore antes de o mostrar (remove scripts, iframes,
 * handlers on*, e URLs javascript:/vbscript:/data: que não sejam imagens).
 * Cópia exacta da função que existia em aprovacao.html e documentos.html.
 */
export function sanitizarHtmlDoc(html) {
  const t = document.createElement("template");
  t.innerHTML = String(html ?? "");
  t.content.querySelectorAll("script,iframe,object,embed,link,meta,base,form,frame,frameset").forEach(n => n.remove());
  t.content.querySelectorAll("*").forEach(el => {
    [...el.attributes].forEach(a => {
      const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]/g, "").toLowerCase();
      if (n.startsWith("on")) el.removeAttribute(a.name);
      else if (["href", "src", "xlink:href", "action", "formaction", "srcdoc"].includes(n) &&
        (v.startsWith("javascript:") || v.startsWith("vbscript:") || (v.startsWith("data:") && !v.startsWith("data:image/")))) el.removeAttribute(a.name);
    });
  });
  return t.innerHTML;
}

/** Converte Timestamp do Firestore, {seconds}, string ou número em Date (ou null). */
export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === "function") return v.toDate();
  if (typeof v.seconds === "number") return new Date(v.seconds * 1000);
  const d = new Date(v);
  return isNaN(d) ? null : d;
}
