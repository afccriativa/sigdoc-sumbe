/**
 * SIGDOC-SUMBE — core/registo-relatorios.js  (Fase 5d · Dez/2026)
 * Regista na colecção "auditoria" cada relatório exportado ou impresso:
 * quem, quando, que relatório, em que formato, com que filtros e quantos registos.
 *
 * Uso (em qualquer página, módulo ou script clássico):
 *   import("./core/registo-relatorios.js").then(m => m.registarRelatorio({
 *     relatorio: "Mapa Geral de Pessoal", formato: "Excel", registos: 118,
 *     filtros: { Estado: "Activo" }, pagina: "relatorios"
 *   }));
 *
 * Nunca interrompe a exportação: se a escrita falhar (sem rede, perfil sem
 * permissão de auditoria), fica só um aviso na consola.
 * Regras: auditoria.create exige isStaff() e uidUtilizador == request.auth.uid (já em vigor).
 */
import { addDoc, collection, doc, getDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { auth, db } from "./firebase.js";

let _perfilCache = null; // { uid, nome, perfil } — 1 leitura por sessão da página

async function quemSou(u) {
  if (_perfilCache && _perfilCache.uid === u.uid) return _perfilCache;
  let nome = u.email || "—", perfil = "—";
  try {
    const s = await getDoc(doc(db, "utilizadores", u.uid));
    if (s.exists()) {
      const d = s.data();
      nome = d.nome || nome;
      perfil = d.perfil || (Array.isArray(d.roles) && d.roles[0]) || perfil;
    }
  } catch (_) { /* sem perfil: fica o e-mail */ }
  _perfilCache = { uid: u.uid, nome, perfil };
  return _perfilCache;
}

/** Lê os filtros visíveis de um contentor (selects e inputs com valor), com o texto do rótulo. */
export function lerFiltros(contentor) {
  const out = {};
  if (!contentor) return out;
  contentor.querySelectorAll("select, input").forEach(el => {
    if (el.type === "hidden" || el.type === "button" || el.type === "submit" || el.disabled) return;
    if (el.offsetParent === null) return; // escondido
    let valor = "";
    if (el.tagName === "SELECT") {
      if (!el.value) return; // "Todos"
      valor = el.options[el.selectedIndex]?.text?.trim() || el.value;
    } else if (el.type === "checkbox" || el.type === "radio") {
      if (!el.checked) return;
      valor = "sim";
    } else {
      valor = String(el.value || "").trim();
      if (!valor) return;
    }
    let rotulo = "";
    if (el.id) rotulo = contentor.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent || "";
    if (!rotulo) rotulo = el.closest("label")?.textContent || el.parentElement?.querySelector("label")?.textContent || el.getAttribute("aria-label") || el.id || "filtro";
    rotulo = rotulo.replace(/\s+/g, " ").replace(/[*:]/g, "").trim();
    out[rotulo.slice(0, 40)] = valor.slice(0, 80);
  });
  return out;
}

export async function registarRelatorio({ relatorio, formato, registos = null, filtros = {}, pagina = "", visado = "" } = {}) {
  try {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return;
    const eu = await quemSou(u);
    const pares = Object.entries(filtros || {}).filter(([, v]) => v !== "" && v != null);
    const txtFiltros = pares.length ? pares.map(([k, v]) => `${k}: ${v}`).join("; ") : "sem filtros";
    const partes = [formato, registos != null ? `${registos} registo${registos === 1 ? "" : "s"}` : null, `Filtros — ${txtFiltros}`].filter(Boolean);
    await addDoc(collection(db, "auditoria"), {
      timestamp:         serverTimestamp(),
      accao:             "RELATORIO",
      uidUtilizador:     u.uid,
      emailUtilizador:   u.email || "—",
      nomeUtilizador:    eu.nome,
      perfilUtilizador:  eu.perfil,
      tipoDocumento:     String(relatorio || "Relatório").slice(0, 120),
      referencia:        String(formato || "").slice(0, 20),
      funcionarioVisado: visado ? String(visado).slice(0, 120) : "—",
      observacao:        partes.join(" · ").slice(0, 500),
      registos:          registos,
      filtros:           Object.fromEntries(pares),
      pagina:            pagina
    });
  } catch (e) {
    console.warn("Registo de relatório não gravado:", e?.code || e);
  }
}
