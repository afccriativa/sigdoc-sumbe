/**
 * SIGDOC-SUMBE — core/firebase.js
 * Ponto único de arranque do Firebase (Fase 1, Dez/2026).
 *
 * Uso numa página (dentro de <script type="module">):
 *   import { app, auth, db } from "./core/firebase.js";
 *
 * As funções do SDK (collection, getDocs, onAuthStateChanged…) continuam a ser
 * importadas pela página a partir do MESMO URL abaixo — o browser carrega cada
 * URL uma só vez, por isso partilham as mesmas instâncias.
 *
 * Para actualizar o SDK: muda a versão nos 3 URLs abaixo e nas importações das
 * páginas (um "procurar e substituir" de 10.7.1 em todo o repositório).
 *
 * Requer que sigdoc-config.js tenha sido carregado antes (fornece as credenciais).
 */
import { initializeApp, getApps, getApp }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { initializeFirestore, getFirestore }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

export const SDK_VERSION = "10.7.1";

const cfg = window.SIGDOC_CONFIG && window.SIGDOC_CONFIG.config;
if (!cfg) {
  throw new Error("SIGDOC: sigdoc-config.js tem de ser carregado antes de core/firebase.js");
}

export const app = getApps().length ? getApp() : initializeApp(cfg);
export const auth = getAuth(app);

// Long-polling automático: mesmo comportamento que estatisticas.html e formulario.html
// já usavam (útil em redes que bloqueiam WebChannel). Se o Firestore já tiver sido
// iniciado nesta página, reutiliza-o.
let _db;
try {
  _db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
} catch (e) {
  _db = getFirestore(app);
}
export const db = _db;
