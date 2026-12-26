// SIGDOC-SUMBE · index-app.js
// Gerado em separação monolítico v1.0
// type="module" — importado por index.html via <script type="module" src="index-app.js">

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut,
         createUserWithEmailAndPassword, onAuthStateChanged,
         sendPasswordResetEmail,
         setPersistence, browserLocalPersistence }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, initializeFirestore, doc, setDoc, getDoc, getDocs, collection, addDoc,
         updateDoc, serverTimestamp, query, orderBy, limit, onSnapshot, where }
  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = window.SIGDOC_CONFIG.config;

// Fase 1: a sessão principal vem do núcleo comum. firebaseConfig e initializeApp
// continuam aqui só para a app secundária que cria contas sem trocar a sessão do admin.
import { app, auth, db } from "./core/firebase.js";

setPersistence(auth, browserLocalPersistence).catch(console.warn);

const etiquetasPerfil = {
  admin:"Administrador do Sistema", director:"Director Municipal",
  chefe:"Chefe de Secção", tecnico:"Técnico de RH",
  chefe_unidade:"Chefe de Unidade",
  secretaria:"Secretaria", funcionario:"Funcionário de Unidade"
};

let utilizadorActual = null, perfilActual = null;
let _chefeUnidadeActual = null;
let _carregamentoChefiaSeq = 0;

function normalizarPerfilDocLocal(doc) {
  return window.SIGDOC_AUTHZ
    ? window.SIGDOC_AUTHZ.normalizarPerfilDoc(doc)
    : (typeof doc === "string"
        ? { perfil: doc, perfilPrincipal: doc, roles: [doc], perfilBase: doc }
        : (doc || {}));
}

function criarPerfilUtilizadorLocal(dados) {
  return window.SIGDOC_AUTHZ
    ? window.SIGDOC_AUTHZ.criarPerfilUtilizador(dados)
    : (dados || {});
}

function payloadPerfilLocal(dados) {
  const perfil = criarPerfilUtilizadorLocal(dados);
  return {
    perfil: perfil.perfil,
    perfilBase: perfil.perfilBase,
    roles: perfil.roles
  };
}

function obterRolesPerfilLocal(doc) {
  return normalizarPerfilDocLocal(doc).roles || [];
}

function obterPerfilPrincipalLocal(doc) {
  const perfil = normalizarPerfilDocLocal(doc);
  return perfil.perfilPrincipal || perfil.perfil || "funcionario";
}

function temAlgumRoleLocal(doc, perfisPermitidos) {
  return window.SIGDOC_AUTHZ
    ? window.SIGDOC_AUTHZ.temAlgumRole(doc, perfisPermitidos)
    : [].concat(perfisPermitidos || []).includes(obterPerfilPrincipalLocal(doc));
}

function precisaMigracaoPerfilLocal(doc) {
  return window.SIGDOC_AUTHZ ? window.SIGDOC_AUTHZ.precisaMigracao(doc) : false;
}

function obterEtiquetaPerfilPrincipalLocal(doc) {
  return window.SIGDOC_AUTHZ
    ? window.SIGDOC_AUTHZ.obterEtiquetaPrincipal(doc, etiquetasPerfil)
    : (etiquetasPerfil[obterPerfilPrincipalLocal(doc)] || obterPerfilPrincipalLocal(doc));
}

function badgesRolesHtml(doc) {
  return obterRolesPerfilLocal(doc)
    .map(role => `<span class="badge-perfil perfil-${role}">${etiquetasPerfil[role] || role}</span>`)
    .join(" ");
}

// Guarda de perfil para funções administrativas expostas no window
function _exigirPerfil(perfisPermitidos) {
  if (!utilizadorActual || !perfilActual) return false;
  return temAlgumRoleLocal(perfilActual, perfisPermitidos);
}

import { esc as escaparHtml, toDate } from "./core/utils.js";

function textoNormalizado(valor) {
  return String(valor || "").trim().toLowerCase();
}

function obterEtiquetaPerfilVisual(d) {
  const perfil = normalizarPerfilDocLocal(d);
  if ((obterPerfilPrincipalLocal(perfil) === "funcionario" || obterPerfilPrincipalLocal(perfil) === "chefe_unidade") && _chefeUnidadeActual) {
    return "Chefe de Unidade";
  }
  return obterEtiquetaPerfilPrincipalLocal(perfil);
}

function obterTextoUnidadeVisual(d) {
  return _chefeUnidadeActual?.unidade?.nome || d?.unidade || d?.seccao || "—";
}

function actualizarCabecalhoPainel(u, d) {
  const lblPerfil = obterEtiquetaPerfilVisual(d);
  const perfilEl = document.getElementById("perfil-utilizador-topo");
  if (perfilEl) perfilEl.textContent = lblPerfil;

  const sub = document.getElementById("dash-subtitulo");
  if (sub && lblPerfil) {
    if (_chefeUnidadeActual?.unidade?.nome) sub.textContent = `${lblPerfil} · ${_chefeUnidadeActual.unidade.nome}`;
    else sub.textContent = `${lblPerfil} · Direcção Municipal da Saúde do Sumbe`;
  }

  // Chip de perfil visual — aparece junto ao nome para perfis não-admin
  const roles = Array.isArray(d?.roles) ? d.roles : [d?.perfil].filter(Boolean);
  const p = d?.perfil || "";
  const chipCores = {
    tecnico:     { bg:"#dbeafe", txt:"#1241a1", brd:"#1241a1" },
    chefe:       { bg:"#dcfce7", txt:"#166534", brd:"#166534" },
    director:    { bg:"#fef9c3", txt:"#713f12", brd:"#ca8a04" },
    secretaria:  { bg:"#f5f3ff", txt:"#5b21b6", brd:"#7c3aed" },
    chefe_unidade:{ bg:"#ccfbf1", txt:"#0f766e", brd:"#0d9488" },
  };
  let chipEl = document.getElementById("dash-perfil-chip");
  if (!chipEl && false) {   // Fase 35: sem chip junto à saudação; o perfil está no menu do avatar
    const hdr = document.getElementById("msg-boas-vindas");
    if (hdr) {
      chipEl = document.createElement("span");
      chipEl.id = "dash-perfil-chip";
      chipEl.className = "dash-perfil-chip";
      hdr.parentNode.insertBefore(chipEl, hdr.nextSibling);
    }
  }
  if (chipEl) {
    const cor = chipCores[p];
    if (cor && p !== "admin") {
      chipEl.textContent = lblPerfil;
      chipEl.style.cssText = `
        display:inline-flex;align-items:center;
        font-size:11px;font-weight:700;letter-spacing:.02em;
        background:${cor.bg};color:${cor.txt};
        border:1px solid ${cor.brd};
        padding:3px 10px;border-radius:20px;margin-top:4px;
      `;
    } else {
      chipEl.style.display = "none";
    }
  }
}

function pertenceAUnidade(funcionario, unidade) {
  if (!funcionario || !unidade) return false;
  const funcUnidadeId = String(funcionario.unidadeId || "").trim();
  const unidadeId = String(unidade.id || "").trim();
  if (funcUnidadeId && unidadeId && funcUnidadeId === unidadeId) return true;
  return textoNormalizado(funcionario.unidade) === textoNormalizado(unidade.nome);
}

function limparPainelChefeUnidade() {
  _chefeUnidadeActual = null;
  window.SIGDOC_CHEFIA = null;
  document.dispatchEvent(new CustomEvent("sigdoc:chefia-limpa"));
  const wrap = document.getElementById("painel-chefe-unidade");
  const lista = document.getElementById("chefia-lista-funcionarios");
  const total = document.getElementById("chefia-total-func");
  const badge = document.getElementById("chefia-lista-badge");
  const nome = document.getElementById("chefia-unidade-nome");
  const meta = document.getElementById("chefia-unidade-meta");
  const painelDefault = document.getElementById("painel-funcionario-default");

  if (wrap) wrap.style.display = "none";
  if (painelDefault) painelDefault.style.display = "";
  if (total) total.textContent = "0";
  if (badge) badge.textContent = "0 colaboradores";
  if (nome) nome.textContent = "—";
  if (meta) meta.textContent = "Sem unidade sob responsabilidade identificada.";
  if (lista) {
    lista.innerHTML = `<div class="vazio-estado" style="padding:32px 18px"><div class="icone" style="color:var(--pri)"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg></div><p style="color:var(--txt-2)">Nenhuma equipa carregada.</p></div>`;
  }
}

async function resolverFuncionarioAssociado(u, d) {
  const funcionarioId = d?.funcionarioId || "";
  if (funcionarioId) {
    try {
      const snapFunc = await getDoc(doc(db, "funcionarios", funcionarioId));
      if (snapFunc.exists()) return { id: snapFunc.id, ...snapFunc.data() };
    } catch(e) { console.warn("Funcionario associado:", e); }
  }

  try {
    const snapPorUid = await getDocs(query(collection(db, "funcionarios"), where("portalUid", "==", u.uid), limit(1)));
    if (!snapPorUid.empty) return { id: snapPorUid.docs[0].id, ...snapPorUid.docs[0].data() };
  } catch(e) { console.warn("Funcionario por portalUid:", e); }

  return null;
}

async function carregarPainelChefeUnidade(u, d) {
  limparPainelChefeUnidade();
  const reqId = ++_carregamentoChefiaSeq;
  if (!temAlgumRoleLocal(d, ["funcionario", "chefe_unidade"])) return false;

  const func = await resolverFuncionarioAssociado(u, d);
  if (!func || reqId !== _carregamentoChefiaSeq) return false;

  let unidadeSnap;
  try {
    unidadeSnap = await getDocs(query(
      collection(db, "unidades_sanitarias"),
      where("responsavel.funcionarioId", "==", func.id),
      limit(1)
    ));
  } catch(e) {
    console.warn("Chefia de unidade:", e);
    return false;
  }
  if (reqId !== _carregamentoChefiaSeq || unidadeSnap.empty) return false;

  const unidadeDoc = unidadeSnap.docs[0];
  const unidade = { id: unidadeDoc.id, ...unidadeDoc.data() };

  let equipa = [];
  try {
    const consultaUnidade = temAlgumRoleLocal(d, ["admin", "director", "chefe", "tecnico", "secretaria"])
      ? collection(db, "funcionarios")
      : query(collection(db, "funcionarios"), where("unidadeId", "==", unidade.id));
    const snapFuncs = await getDocs(consultaUnidade);
    equipa = snapFuncs.docs
      .map(docSnap => ({ id: docSnap.id, ...docSnap.data() }))
      .filter(f => pertenceAUnidade(f, unidade))
      .sort((a, b) => String(a.nomeCompleto || a.nome || "").localeCompare(String(b.nomeCompleto || b.nome || ""), "pt"));
  } catch(e) {
    console.warn("Funcionarios da unidade:", e);
    return false;
  }
  if (reqId !== _carregamentoChefiaSeq) return false;

  _chefeUnidadeActual = { funcionario: func, unidade, equipa };
  window.SIGDOC_CHEFIA = { db, utilizadorActual, perfilActual, unidade, equipa, funcionario: func };
  document.dispatchEvent(new CustomEvent("sigdoc:chefia-carregada", { detail: window.SIGDOC_CHEFIA }));

  const wrap = document.getElementById("painel-chefe-unidade");
  const painelDefault = document.getElementById("painel-funcionario-default");
  const nomeEl = document.getElementById("chefia-unidade-nome");
  const metaEl = document.getElementById("chefia-unidade-meta");
  const totalEl = document.getElementById("chefia-total-func");
  const badgeEl = document.getElementById("chefia-lista-badge");
  const listaEl = document.getElementById("chefia-lista-funcionarios");

  if (wrap) wrap.style.display = "block";
  if (painelDefault) painelDefault.style.display = "none";
  if (nomeEl) {
    const nomeTexto = unidade.nome || "Unidade sem nome";
    if (unidade.id) {
      nomeEl.innerHTML = `<a href="ficha-unidade.html?id=${encodeURIComponent(unidade.id)}"
        style="color:inherit;text-decoration:none;border-bottom:1.5px solid rgba(255,255,255,.35);padding-bottom:1px;transition:border-color .15s"
        onmouseover="this.style.borderColor='rgba(255,255,255,.8)'"
        onmouseout="this.style.borderColor='rgba(255,255,255,.35)'"
        title="Ver ficha da unidade">${nomeTexto}</a>`;
    } else {
      nomeEl.textContent = nomeTexto;
    }
  }
  if (metaEl) {
    const cargo = unidade.responsavel?.cargo ? ` · ${unidade.responsavel.cargo}` : "";
    metaEl.textContent = `Identificado a partir do responsavel da unidade${cargo}.`;
  }
  if (totalEl) totalEl.textContent = String(equipa.length);
  if (badgeEl) badgeEl.textContent = `${equipa.length} ${equipa.length === 1 ? "colaborador" : "colaboradores"}`;
  if (listaEl) {
    if (!equipa.length) {
      listaEl.innerHTML = `<div class="chefia-vazio">
        <div class="chefia-vazio-ic"><i class=sgi-pessoas aria-hidden=true></i></div>
        <div class="chefia-vazio-txt">Nenhum funcionário encontrado</div>
        <div class="chefia-vazio-sub">Nenhum funcionário desta unidade foi encontrado no cadastro.</div>
      </div>`;
    } else {
      let htmlGrupos = "";
      let letraActual = "";
      equipa.forEach(f => {
        const nome   = escaparHtml(f.nomeCompleto || f.nome || "Funcionário sem nome");
        const cargo  = escaparHtml(f.categoria || f.cargo || "Sem categoria definida");
        const numero = escaparHtml(f.numero || f.numeroBeneficiario || "");
        const inic   = String(f.nomeCompleto || f.nome || "?").trim().charAt(0).toUpperCase() || "?";
        const letra  = inic.match(/[A-ZÀ-Ü]/) ? inic : "#";
        if (letra !== letraActual) {
          letraActual = letra;
          htmlGrupos += `<div class="chefia-grupo-letra">${letraActual}</div>`;
        }
        htmlGrupos += `<div class="chefia-item">
          <div class="chefia-item-av">${escaparHtml(inic)}</div>
          <div class="chefia-item-info">
            <div class="chefia-item-nome">${nome}</div>
            <div class="chefia-item-meta">${cargo}</div>
          </div>
          <div class="chefia-item-num">${numero ? "Nº " + numero : "—"}</div>
        </div>`;
      });
      listaEl.innerHTML = htmlGrupos;
    }
  }

  actualizarCabecalhoPainel(u, d);
  return true;
}


const _SVG_OLHO_ABERTO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const _SVG_OLHO_FECHADO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`;

window.toggleSenha = function() {
  const i   = document.getElementById("senha-login");
  const btn = document.querySelector(".toggle-senha");
  const mostrar = i.type === "password";
  i.type = mostrar ? "text" : "password";
  if (btn) { btn.innerHTML = mostrar ? _SVG_OLHO_FECHADO : _SVG_OLHO_ABERTO; btn.setAttribute("aria-label", mostrar ? "Esconder senha" : "Mostrar senha"); }
};

onAuthStateChanged(auth, async u => {
  if (u) {
    utilizadorActual = u;
    const _ce = document.getElementById("cl-estado");
    if (_ce) _ce.textContent = "A preparar o seu painel…";
    await carregarPerfil(u);
  }
  else    { mostrarLogin(); }
  // Esconder loading DEPOIS do conteúdo estar pronto, sem animação
  const loading = document.getElementById("ecrã-loading");
  if (loading) loading.style.display = "none";
});

window.fazerLogin = async function() {
  const email = document.getElementById("email-login").value.trim();
  const senha = document.getElementById("senha-login").value;
  const btn   = document.getElementById("btn-entrar");
  const err   = document.getElementById("msg-erro");
  if (!email || !senha) { mostrarErro("Preencha o e-mail e a senha."); return; }
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> A entrar...';
  err.style.display = "none"; err.classList.remove("lg-ok");
  try {
    // Fase 17: um início de sessão escrito à mão é sempre uma entrada nova
    try { SIGDOC_SESSION.limparToken(); } catch (_) {}
    await signInWithEmailAndPassword(auth, email, senha);
    // Fase 10c: "Lembrar-me neste computador" (e-mail e nome abreviado; a senha nunca é guardada)
    try {
      if (document.getElementById("lg-lembrar")?.checked) localStorage.setItem("sigdoc.login.email", email);
      else { localStorage.removeItem("sigdoc.login.email"); localStorage.removeItem("sigdoc.login.nome"); }
    } catch (_) {}
  } catch(e) {
    btn.disabled = false; btn.innerHTML = "Entrar";
    const m = { "auth/user-not-found":"E-mail ou senha incorrectos.",
                "auth/wrong-password":"E-mail ou senha incorrectos.",
                "auth/invalid-credential":"E-mail ou senha incorrectos.",
                "auth/too-many-requests":"Muitas tentativas. Aguarde.",
                "auth/network-request-failed":"Sem ligação à Internet." };
    mostrarErro(m[e.code] || "Erro ao entrar. Verifique as credenciais.");
  }
};

// Fase 10: o formulário trata do Enter na senha (submit); no e-mail, Enter passa à senha.
document.getElementById("email-login").addEventListener("keydown", e => { if(e.key==="Enter") { e.preventDefault(); document.getElementById("senha-login").focus(); } });

// Aviso de Caps Lock (causa comum de "a senha não entra")
(function () {
  const senha = document.getElementById("senha-login"), aviso = document.getElementById("lg-caps");
  if (!senha || !aviso) return;
  const ver = (e) => { if (e.getModifierState) aviso.hidden = !e.getModifierState("CapsLock"); };
  senha.addEventListener("keydown", ver); senha.addEventListener("keyup", ver);
  senha.addEventListener("blur", () => { aviso.hidden = true; });
})();

// Fase 10c: conta lembrada neste computador (cartão com nome abreviado e e-mail mascarado)
function _lgNomeAbreviado(nome) {
  const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
  return p.length > 1 ? p[0] + " " + p[p.length - 1] : (p[0] || "");
}
function _lgIniciais(txt) {
  const p = String(txt || "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return ((p[0][0] || "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
function _lgMascararEmail(email) {
  const [loc, dom] = String(email || "").split("@");
  if (!dom) return email || "";
  const ver = Math.max(1, Math.min(7, Math.ceil(loc.length / 2)));
  return loc.slice(0, ver) + "•••@" + dom;
}
function aplicarContaLembrada() {
  let email = "", nome = "";
  try { email = localStorage.getItem("sigdoc.login.email") || ""; nome = localStorage.getItem("sigdoc.login.nome") || ""; } catch (_) {}
  const cartao = document.getElementById("lg-conta"), campo = document.getElementById("lg-campo-email");
  const outra = document.getElementById("lg-outra"), lembrar = document.getElementById("lg-lembrar");
  const inp = document.getElementById("email-login"), senha = document.getElementById("senha-login");
  if (!cartao || !campo || !inp) return;
  if (senha) senha.value = "";
  if (email) {
    inp.value = email;
    if (lembrar) lembrar.checked = true;
    document.getElementById("lg-conta-nome").textContent = nome || email.split("@")[0];
    document.getElementById("lg-conta-mail").textContent = _lgMascararEmail(email);
    document.getElementById("lg-conta-av").textContent = _lgIniciais(nome || email);
    cartao.hidden = false; campo.hidden = true; if (outra) outra.hidden = false;
  } else {
    cartao.hidden = true; campo.hidden = false; if (outra) outra.hidden = true;
  }
}
window.usarOutraConta = function () {
  try { localStorage.removeItem("sigdoc.login.email"); localStorage.removeItem("sigdoc.login.nome"); } catch (_) {}
  const inp = document.getElementById("email-login"), lembrar = document.getElementById("lg-lembrar");
  const err = document.getElementById("msg-erro");
  if (inp) inp.value = "";
  if (lembrar) lembrar.checked = false;
  if (err) { err.style.display = "none"; err.classList.remove("lg-ok"); }
  aplicarContaLembrada();
  inp?.focus();
};
aplicarContaLembrada();

// "Esqueci-me da senha": envia o link de redefinição do Firebase para o e-mail escrito.
// A resposta é sempre a mesma, exista ou não a conta (não revela quem está registado).
window.recuperarSenhaLogin = async function () {
  const email = document.getElementById("email-login").value.trim();
  const err = document.getElementById("msg-erro");
  err.classList.remove("lg-ok");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    mostrarErro("Escreva primeiro o seu e-mail no campo acima e volte a carregar em «Esqueci-me da senha».");
    document.getElementById("email-login").focus();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (e) {
    if (e?.code === "auth/network-request-failed") { mostrarErro("Sem ligação à Internet."); return; }
    if (e?.code === "auth/too-many-requests") { mostrarErro("Muitos pedidos seguidos. Aguarde alguns minutos."); return; }
    // outros erros (ex.: conta inexistente) recebem a mesma resposta neutra
  }
  err.textContent = "Se este e-mail tiver conta no SIGDOC, vai receber dentro de minutos um link para definir uma nova senha. Veja também a pasta de spam.";
  err.classList.add("lg-ok"); err.style.display = "block";
};

// Fase 23: confirmação compacta junto ao botão (a mesma das outras páginas)
window.fazerLogout = function(ancora) {
  const sair = async () => {
    if (utilizadorActual && perfilActual)
      await registarSessao(utilizadorActual, perfilActual, "saída");
    SIGDOC_SESSION.parar();
    SIGDOC_SESSION.limparToken();
    await signOut(auth);
  };
  if (window.SIGDOC_NAV && SIGDOC_NAV.confirmarSaida) {
    const btn = (ancora && ancora.nodeType === 1) ? ancora : document.querySelector(".sidebar-logout");
    SIGDOC_NAV.confirmarSaida(btn, sair);
    return;
  }
  mostrarNotif("Tem a certeza que deseja sair do sistema?", "aviso",
    { label: "Sair agora →", timeout: 7000, fn: sair });
};

// Retentativa para falhas de rede transitórias (ligação lenta ou instável)
async function lerComRetentativa(fn, tentativas = 2) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      const rede = e && (e.code === "unavailable" || /offline/i.test(e.message || ""));
      if (!rede || i >= tentativas) throw e;
      await new Promise(r => setTimeout(r, 2500));
    }
  }
}

async function carregarPerfil(u) {
  try {
    const snap = await lerComRetentativa(() => getDoc(doc(db, "utilizadores", u.uid)));
    if (snap.exists()) {
      const dadosBrutos = snap.data();
      const d = normalizarPerfilDocLocal(dadosBrutos);
      perfilActual = d;
      if (precisaMigracaoPerfilLocal(dadosBrutos)) {
        try {
          await updateDoc(doc(db, "utilizadores", u.uid), payloadPerfilLocal(d));
        } catch(eMig) { console.warn("Migracao de roles:", eMig); }
      }
      // ── Gestão de sessão concorrente ──
      // Fase 17: só é uma ENTRADA nova se este separador ainda não tiver a sessão
      // activa. Voltar ao Dashboard (ou recarregar) já não regista outra entrada
      // nem troca o token — evita escritas a mais, entradas repetidas em
      // «Acessos recentes» e a expulsão de outros separadores do mesmo utilizador.
      const _tokLocal = SIGDOC_SESSION.tokenLocal();
      const _mesmaSessao = !!_tokLocal && _tokLocal === dadosBrutos.sessaoToken;
      if (!_mesmaSessao) {
        const _sToken = SIGDOC_SESSION.gerarEPersistirToken();
        await Promise.all([
          registarSessao(u, d, "entrada"),
          SIGDOC_SESSION.registarLogin(db, u.uid, _sToken, { updateDoc, doc, serverTimestamp })
        ]);
      }
      await mostrarPainel(u, d);
    } else {
      utilizadorActual = null;
      perfilActual = null;
      await signOut(auth);
      mostrarLogin();
      setTimeout(() => mostrarErro("Conta sem perfil. Contacte o RH."), 100);
    }
  } catch(e) { console.error("carregarPerfil:",e); mostrarLogin(); setTimeout(()=>mostrarErro((e && (e.code === "unavailable" || /offline/i.test(e.message || ""))) ? "Sem ligação ao servidor. Verifique a internet e tente novamente." : "Erro ao carregar perfil. Contacte o administrador."),100); }
}

// Navegação entre secções do dashboard
window.mostrarSecção = function(id) {
  const secções = ["dashboard","utilizadores","sessoes","secretaria"];
  secções.forEach(s => {
    const el = document.getElementById("secção-" + s);
    if(el) el.style.display = s === id ? "block" : "none";
  });
  const titulos = { dashboard:"Dashboard", utilizadores:"Utilizadores", sessoes:"Acessos recentes", secretaria:"Secretaria" };   // Fase 35
  const tt = document.getElementById("topbar-titulo");
  if(tt) tt.textContent = titulos[id] || "Dashboard";
  document.querySelectorAll(".nav-item").forEach(n => { n.classList.remove("activo"); n.removeAttribute("aria-current"); });
  const _navAct = document.querySelector(`.nav-item[data-sec="${id}"]`);
  if (_navAct) { _navAct.classList.add("activo"); _navAct.setAttribute("aria-current", "page"); }
  try { history.replaceState(null, "", id === "dashboard" ? location.pathname : "#" + id); } catch (_) {}
  if(id === "sessoes") {
    carregarSessoes();
    carregarSessoesActivas();
  }
  if(id === "secretaria") {
    carregarPedidosSecretaria();
    actualizarKpisSecretariaPontual();
    // Se o chat inline estava aberto por outro item, fechar ao navegar para a secretaria de novo
    const overlay = document.getElementById('chat-sec-overlay');
    if (overlay && overlay.classList.contains('aberto') && window.innerWidth > 768) {
      // não fechar automaticamente — manter contexto se a secretária só refrescou
    }
  }
};

window.filtrarSecretaria = function(tipo, btn) {
  document.querySelectorAll('.btn-filtro-sec').forEach(b => b.classList.remove('activo'));
  if (btn) btn.classList.add('activo');
  document.getElementById('painel-pedidos-sec').style.display  = tipo === 'pedidos'  ? '' : 'none';
  document.getElementById('painel-reunioes-sec').style.display = tipo === 'reunioes' ? '' : 'none';
  // Ao mudar de aba, fechar o chat inline para evitar contexto errado no painel direito
  const overlay = document.getElementById('chat-sec-overlay');
  if (overlay && overlay.classList.contains('aberto') && window.innerWidth > 768) {
    fecharChatSecretaria();
  }
  if (tipo === 'pedidos')  carregarPedidosSecretaria();
  if (tipo === 'reunioes') carregarReunioesSecretaria();
};

// ── Fase 19: menu lateral do Dashboard (mesma lista das outras páginas) ──
const _SEC_DASH = ["dashboard","utilizadores","sessoes","secretaria"];
function desenharMenuDashboard(roles) {
  const nav = document.getElementById("sb-nav");
  if (!nav || !window.SIGDOC_NAV) return;
  const rotulo = l => l.charAt(0) + l.slice(1).toLowerCase();
  nav.innerHTML = SIGDOC_NAV.itens().map(g => {
    const itens = g.itens.filter(i => i.perfis.some(r => roles.includes(r))).map(i => {
      const sec = i.id === "index" ? "dashboard" : (i.href.startsWith("index.html#") ? i.href.slice(11) : "");
      const ic = `<span class="nav-ic">${SIGDOC_NAV.icone(i.icon)}</span>`;
      const dica = `<span class="sb-dica" aria-hidden="true">${escaparHtml(i.texto)}</span>`;   // Fase 39: aparece com o menu recolhido
      if (sec) return `<a class="nav-item" href="#${sec === "dashboard" ? "" : sec}" data-sec="${sec}" data-pagina="${i.id}">${ic}<span class="nav-txt">${escaparHtml(i.texto)}</span>${dica}</a>`;
      return `<a class="nav-item" href="${i.href}" data-pagina="${i.id}"${i.novo ? ' target="_blank" rel="noopener"' : ""}>${ic}<span class="nav-txt">${escaparHtml(i.texto)}</span>${dica}</a>`;
    }).join("");
    return itens ? `<div class="sidebar-section-label">${rotulo(g.label)}</div>${itens}` : "";
  }).join("");
  nav.querySelectorAll("[data-sec]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault(); mostrarSecção(a.dataset.sec);
  }));
  // Abrir já na secção pedida (ex.: index.html#secretaria vindo de outra página)
  const alvo = (location.hash || "").slice(1);
  if (alvo !== "dashboard" && _SEC_DASH.includes(alvo) && nav.querySelector(`[data-sec="${alvo}"]`)) setTimeout(() => mostrarSecção(alvo), 0);
  else { const d0 = nav.querySelector('[data-sec="dashboard"]'); if (d0) { d0.classList.add("activo"); d0.setAttribute("aria-current", "page"); } }
}
// ═════════════════════════════════════════════════════════════
//  Fase 40 — painel da conta (avatar da barra de topo)
// ═════════════════════════════════════════════════════════════
const SIGDOC_VERSAO = "2026.12";
function preencherPainelConta(u, d, ini) {
  const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  set("conta-av", ini); set("conta-nome", d.nome || u.email); set("conta-email", u.email || "");
  const unid = obterTextoUnidadeVisual(d);
  set("conta-perfil", [obterEtiquetaPerfilVisual(d), unid && unid !== "—" ? unid : ""].filter(Boolean).join(" · "));
  set("conta-pe", `SIGDOC-SUMBE · versão ${SIGDOC_VERSAO}`);
}
function _contaItens() { return [...document.querySelectorAll("#conta-painel .conta-item")].filter(el => el.offsetParent !== null); }
window.alternarPainelConta = function (e) {
  if (e) e.stopPropagation();
  const p = document.getElementById("conta-painel");
  if (!p) return;
  if (p.hidden) abrirPainelConta(); else fecharPainelConta(true);
};
function abrirPainelConta() {
  const p = document.getElementById("conta-painel"), b = document.getElementById("avatar-utilizador");
  try { window.fecharMenuNovo && fecharMenuNovo(); } catch (_) {}
  try { document.getElementById("notif-dropdown")?.classList.remove("aberto"); } catch (_) {}
  p.hidden = false; b.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => p.classList.add("aberto"));
  _contaItens()[0]?.focus();
  document.addEventListener("click", _contaFora, true);
  document.addEventListener("keydown", _contaTeclas);
}
window.fecharPainelConta = function (devolverFoco) {
  const p = document.getElementById("conta-painel"), b = document.getElementById("avatar-utilizador");
  if (!p || p.hidden) return;
  p.classList.remove("aberto"); p.hidden = true; b?.setAttribute("aria-expanded", "false");
  document.removeEventListener("click", _contaFora, true);
  document.removeEventListener("keydown", _contaTeclas);
  if (devolverFoco === true) b?.focus();
};
function _contaFora(e) {
  const w = document.getElementById("conta-wrap");
  if (w && !w.contains(e.target) && !e.target.closest?.(".sgs-pop")) fecharPainelConta();
}
function _contaTeclas(e) {
  const itens = _contaItens(), i = itens.indexOf(document.activeElement);
  if (e.key === "Escape") { if (document.querySelector(".sgs-pop")) return; e.preventDefault(); fecharPainelConta(true); }
  else if (e.key === "ArrowDown") { e.preventDefault(); itens[(i + 1) % itens.length]?.focus(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); itens[(i - 1 + itens.length) % itens.length]?.focus(); }
  else if (e.key === "Home") { e.preventDefault(); itens[0]?.focus(); }
  else if (e.key === "End") { e.preventDefault(); itens[itens.length - 1]?.focus(); }
  else if (e.key === "Tab") fecharPainelConta();
}
// «Alterar senha»: o Firebase envia um link para o e-mail da conta (o mesmo do «Esqueci-me da senha»)
window.pedirNovaSenha = async function (btn) {
  const email = utilizadorActual?.email;
  fecharPainelConta();
  if (!email) return;
  try {
    await sendPasswordResetEmail(auth, email);
    mostrarNotif(`Enviámos para ${email} um link para definir a nova senha. Veja também o spam.`, "sucesso");
  } catch (e) {
    console.error("Alterar senha:", e);
    mostrarNotif(e?.code === "auth/too-many-requests" ? "Muitos pedidos seguidos. Tente daqui a alguns minutos." : "Não foi possível enviar o link. Verifique a ligação e tente de novo.", "erro");
  }
};
let _contaModalOrigem = null;
window.abrirModalConta = function (qual) {
  const m = document.getElementById("conta-modal"), t = document.getElementById("conta-modal-tit"), c = document.getElementById("conta-modal-corpo");
  if (!m) return;
  _contaModalOrigem = document.getElementById("avatar-utilizador");
  if (qual === "atalhos") {
    t.textContent = "Atalhos de teclado";
    const k = (teclas, txt) => `<li><span>${txt}</span><span class="conta-teclas">${teclas.map(x => `<kbd>${x}</kbd>`).join(" ")}</span></li>`;
    c.innerHTML = `<ul class="conta-atalhos">
      ${k(["/"], "Procurar funcionário, unidade ou documento")}
      ${k(["Ctrl", "K"], "Procurar (alternativa)")}
      ${k(["Esc"], "Fechar janelas e menus")}
      ${k(["↑", "↓"], "Mover nos menus «Novo» e da conta")}
      ${k(["Enter"], "Abrir a opção escolhida")}
    </ul>`;
  } else {
    t.textContent = "Sobre o SIGDOC";
    c.innerHTML = `<p class="conta-sobre-nome">SIGDOC-SUMBE <span>versão ${escaparHtml(SIGDOC_VERSAO)}</span></p>
      <p>Sistema de gestão documental e de recursos humanos da Direcção Municipal de Saúde do Sumbe, Cuanza Sul.</p>
      <dl class="conta-sobre">
        <dt>Desenvolvido por</dt><dd>AFC CRIATIVA · Ibisner Solutions</dd>
        <dt>Instituição</dt><dd>Direcção Municipal de Saúde do Sumbe</dd>
      </dl>
      <p class="conta-sobre-links"><a href="termos.html" target="_blank" rel="noopener">Termos de utilização</a> · <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></p>`;
  }
  m.hidden = false;
  m.querySelector(".conta-modal-x")?.focus();
  document.addEventListener("keydown", _contaModalEsc);
};
function _contaModalEsc(e) { if (e.key === "Escape") fecharModalConta(); }
window.fecharModalConta = function () {
  const m = document.getElementById("conta-modal"); if (!m || m.hidden) return;
  m.hidden = true; document.removeEventListener("keydown", _contaModalEsc);
  _contaModalOrigem?.focus();
};
document.getElementById("conta-modal")?.addEventListener("click", e => { if (e.target.id === "conta-modal") fecharModalConta(); });

// Fase 39: recolher/expandir o menu — a mesma preferência das outras páginas
window.alternarMenuRecolhido = function () {
  const r = document.documentElement.classList.toggle("sb-recolhido-pref");
  try { localStorage.setItem("sigdoc-sidebar-colapsada", r ? "1" : "0"); } catch (_) {}
  const b = document.getElementById("sb-recolher");
  if (b) { b.setAttribute("aria-pressed", r ? "true" : "false"); b.title = r ? "Expandir menu" : "Recolher menu"; }
};
(() => { const b = document.getElementById("sb-recolher"); if (b && document.documentElement.classList.contains("sb-recolhido-pref")) { b.setAttribute("aria-pressed", "true"); b.title = "Expandir menu"; } })();

function _badgeMenuDashboard(idPagina, n) {
  const mb = document.querySelector(`#mobile-bottom-nav [data-pagina="${idPagina}"] .mbn-badge`);   // Fase 38
  if (mb) { mb.textContent = n > 0 ? (n > 99 ? "99+" : n) : ""; mb.style.display = n > 0 ? "flex" : "none"; }
  const a = document.querySelector(`#sb-nav .nav-item[data-pagina="${idPagina}"]`);
  if (!a) return;
  let b = a.querySelector(".sb-badge");
  if (n > 0) { if (!b) { b = document.createElement("span"); b.className = "sb-badge"; a.appendChild(b); } b.textContent = n; }
  else if (b) b.remove();
}

async function mostrarPainel(u, d) {
  const perfilDoc = normalizarPerfilDocLocal(d);
  const p = perfilDoc.perfil;
  const roles = perfilDoc.roles || [];
  document.getElementById("ecrã-login").style.display = "none";
  document.getElementById("ecrã-painel").style.display = "flex";
  // Fase 34: este computador tem sessão aberta → no próximo arranque mostra a forma do painel
  try { localStorage.setItem("sigdoc.sessao.provavel", "1"); } catch (_) {}
  try {
    const _lem = localStorage.getItem("sigdoc.login.email");
    if (_lem && u.email && _lem.toLowerCase() === u.email.toLowerCase() && perfilDoc.nome)
      localStorage.setItem("sigdoc.login.nome", _lgNomeAbreviado(perfilDoc.nome));
  } catch (_) {}
  const _avatarInic = (perfilDoc.nome||u.email)[0].toUpperCase();
  // Fase 40: duas iniciais no avatar e dados no painel da conta
  const _ini2 = (perfilDoc.nome || u.email || "?").split(" ").filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();
  document.getElementById("avatar-utilizador").textContent = _ini2;
  preencherPainelConta(u, perfilDoc, _ini2);
  // Fase 39: duas iniciais no menu, como nas outras páginas
  document.getElementById("avatar-sb").textContent = (perfilDoc.nome || u.email || "?").split(" ").filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();
  document.getElementById("nome-utilizador-topo").textContent = perfilDoc.nome || u.email;
  limparPainelChefeUnidade();
  (()=>{
    const h=new Date().getHours();
    const s=h<12?"Bom dia":h<18?"Boa tarde":"Boa noite";
    const n=(perfilDoc.nome||"Utilizador").split(" ")[0];
    const el=document.getElementById("msg-boas-vindas");
    if(el) el.textContent=`${s}, ${n}`;
    // Subtítulo com perfil
    const sub=document.getElementById("dash-subtitulo");
    const etq=obterEtiquetaPerfilPrincipalLocal(perfilDoc);
    if(sub && etq) sub.textContent=`${etq} · Direcção Municipal da Saúde do Sumbe`;
  })();
  actualizarCabecalhoPainel(u, perfilDoc);
  actualizarDataHora(); setInterval(actualizarDataHora, 60000);

  // Mostrar/ocultar secções conforme perfil
  if (p==="admin") {
    carregarUtilizadores(); carregarSessoes(); carregarIndicadores(); carregarFilaAtencao(p);   // Fase 37: sessões activas vêm com a coluna lateral
  } else if (p==="chefe"||p==="director") {
    carregarSessoes(); carregarIndicadores(); carregarFilaAtencao(p);
  } else if (p==="tecnico") {
    carregarIndicadores(); carregarFilaAtencao(p); // sessoes: só gestão tem acesso
    // Esconder secção Acessos Recentes — tecnico não tem permissão na colecção sessoes
    const secSessoes = document.getElementById("secção-sessoes-mini");
    const secSessoesWrap = secSessoes?.closest(".sessoes-rodape-secção");
    if (secSessoes)     secSessoes.style.display = "none";
    if (secSessoesWrap) secSessoesWrap.style.display = "none";
  } else if (p==="secretaria") {
    // ── M1 fix: Secretaria vê imediatamente a sua fila de trabalho ──
    // Ocultar KPIs de sistema (métricas de admin sem relevância operacional)
    const kpiGrid = document.getElementById("indicadores");
    if (kpiGrid) kpiGrid.style.display = "none";
    // Ocultar grelha de módulos (módulos de admin não acessíveis)
    const menuMods = document.getElementById("menu-modulos");
    if (menuMods) menuMods.style.display = "none";
    // Ocultar card de sessões recentes
    const secSessoes2 = document.getElementById("secção-sessoes-mini");
    const secSessoesWrap2 = secSessoes2?.closest(".sessoes-rodape-secção");
    if (secSessoes2)     secSessoes2.style.display = "none";
    if (secSessoesWrap2) secSessoesWrap2.style.display = "none";
    // Mostrar o dashboard específico da secretaria
    const dashSec = document.getElementById("dash-home-secretaria");
    if (dashSec) dashSec.style.display = "block";
    // Arrancar os watchers (já inicializados em baixo) —
    // eles vão popular os KPIs e a fila via actualizarDashHomeSecretaria()
  } else {
    // funcionário
    // ── M1 fix: Funcionário sem chefia vê o portal em destaque ──
    const kpiGridF = document.getElementById("indicadores");
    if (kpiGridF) kpiGridF.style.display = "none";
    const menuModsF = document.getElementById("menu-modulos");
    if (menuModsF) menuModsF.style.display = "none";
    const secSessoesF = document.getElementById("secção-sessoes-mini");
    const secSessoesWrapF = secSessoesF?.closest(".sessoes-rodape-secção");
    if (secSessoesF)     secSessoesF.style.display = "none";
    if (secSessoesWrapF) secSessoesWrapF.style.display = "none";
    // O painel de chefia (chefe_unidade) usa secção-funcionario.
    // O funcionário simples usa dash-home-funcionario.
    document.getElementById("secção-funcionario").style.display="block";
    const ehChefeUnidade = await carregarPainelChefeUnidade(u, perfilDoc);
    if (!ehChefeUnidade) {
      // Não é chefe de unidade: mostrar CTA do portal em destaque
      const dashFunc = document.getElementById("dash-home-funcionario");
      if (dashFunc) dashFunc.style.display = "block";
      // Manter painel-funcionario-default oculto (substituído pelo hero)
      const pfDefault = document.getElementById("painel-funcionario-default");
      if (pfDefault) pfDefault.style.display = "none";
    }
  }

  const IC = {
    user:     `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    fileText: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`,
    search:   `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    barChart: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/></svg>`,
    checkCircle:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>`,
    mail:     `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
    calendar: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>`,
    smartphone:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>`,
  };
  // ── Acções Rápidas — filtradas por perfil ──
  const ACCOES_POR_PERFIL = {
    admin:    [
      { href:"cadastro.html",   ic:IC.user,      txt:"Novo Funcionário",  sub:"Adicionar ao sistema"     },
      { href:"documentos.html", ic:IC.fileText,  txt:"Gerar Documento",   sub:"Modelos pré-definidos"    },
      { href:"auditoria.html",  ic:IC.search,    txt:"Auditoria",         sub:"Rastreio de actividade"   },
      { href:"painel.html",     ic:IC.barChart,  txt:"Painel RH",         sub:"Indicadores de gestão"    },
    ],
    chefe:    [
      { href:"cadastro.html",   ic:IC.user,      txt:"Novo Funcionário",  sub:"Adicionar ao sistema"     },
      { href:"documentos.html", ic:IC.fileText,  txt:"Gerar Documento",   sub:"Modelos pré-definidos"    },
      { href:"auditoria.html",  ic:IC.search,    txt:"Auditoria",         sub:"Rastreio de actividade"   },
    ],
    tecnico:  [
      { href:"cadastro.html",   ic:IC.user,       txt:"Novo Funcionário", sub:"Adicionar ao sistema"     },
      { href:"documentos.html", ic:IC.fileText,   txt:"Gerar Documento",  sub:"Modelos pré-definidos"    },
      { href:"aprovacao.html",  ic:IC.checkCircle,txt:"Solicitações",     sub:"Aprovar pendentes"        },
      { onclick:"mostrarSecção('secretaria')", ic:IC.mail, txt:"Secretaria", sub:"Gestão de expediente"  },
    ],
    secretaria: [
      { href:"index.html#secretaria", ic:IC.mail,     txt:"Pedidos"   },
      { href:"index.html#reunioes",   ic:IC.calendar, txt:"Reuniões"  },
    ],
    director: [
      { href:"auditoria.html",  ic:IC.search,   txt:"Auditoria"        },
      { href:"painel.html",     ic:IC.barChart, txt:"Painel RH"        },
    ],
    chefe_unidade: [
      { href:"documentos.html", ic:IC.fileText,  txt:"Documentos"      },
      { href:"ferias.html",     ic:IC.calendar,  txt:"Férias/Ausências" },
      { href:"portal.html",     ic:IC.smartphone, txt:"Portal"         },
    ],
  };
  const grid = document.getElementById("quick-actions-grid");
  if (grid) {
    const accoes = roles.reduce((lista, role) => {
      (ACCOES_POR_PERFIL[role] || []).forEach(accao => {
        const chave = accao.href || accao.onclick || accao.txt;
        if (!lista.some(item => (item.href || item.onclick || item.txt) === chave)) lista.push(accao);
      });
      return lista;
    }, []);
    grid.innerHTML = accoes.map(a => {
      const dest  = a.href ? `href="${a.href}"` : `href="#"`;
      const click = a.onclick ? `onclick="${a.onclick};return false;"` : "";
      return `<a ${dest} ${click} class="qa-btn">
        <div class="qa-ic-wrap"><span class="qa-ic">${a.ic}</span></div>
        <div class="qa-txt-wrap">
          <span class="qa-txt">${a.txt}</span>
          ${a.sub ? `<span class="qa-sub">${a.sub}</span>` : ''}
        </div>
      </a>`;
    }).join("");
  }

  // Fase 19: menu lateral e cartões de módulos a partir da lista ÚNICA de páginas
  // (sigdoc-nav.js) — o Dashboard passa a mostrar o mesmo menu das outras páginas.
  desenharMenuDashboard(roles);
  construirNavMovel(roles);   // Fase 38
  const _pode = id => { const pf = window.SIGDOC_NAV && SIGDOC_NAV.perfisDe(id); return !!pf && pf.some(r => roles.includes(r)); };
  const _cards = { "mod-cadastro-card":"cadastro", "mod-documentos-card":"portal", "mod-aprovacao-card":"aprovacoes",
    "mod-auditoria-card":"auditoria", "mod-painel-card":"painel", "mod-unidades-card":"unidades",
    "mod-estatisticas-card":"estatisticas", "mod-relatorios-card":"relatorios", "mod-ferias-card":"ferias" };
  Object.entries(_cards).forEach(([idCard, idPag]) => {
    const el = document.getElementById(idCard);
    if (el) el.style.display = _pode(idPag) ? "" : "none";
  });

  // Fase 35: «Novo» com o que este perfil pode criar (antes: «+ Novo Registo», só utilizadores)
  construirMenuNovo(roles, _pode);

  // Grelha de módulos em 4 colunas para técnico (8 cards → 2 linhas em vez de 4)
  const modulosGrid = document.querySelector(".modulos-grid");
  if (modulosGrid) {
    if (p === "tecnico") modulosGrid.classList.add("modulos-grid-4col");
    else modulosGrid.classList.remove("modulos-grid-4col");
  }

  // Activar notificações em tempo real conforme perfil
  if (["admin","chefe","director"].includes(p)) {
    iniciarWatcherPendentes();
  } else if (p === "tecnico") {
    iniciarWatcherTecnico();
  } else if (p === "secretaria") {
    iniciarWatcherSecretaria();
  } else {
    // Esconder sino para perfis sem acesso
    const sino = document.getElementById("sino-btn");
    if (sino) sino.style.display = "none";
  }

  // ── Vigiar sessão concorrente ──
  SIGDOC_SESSION.vigiar(db, u.uid, auth, { onSnapshot, doc, signOut });
}

// ── NOTIFICAÇÕES EM TEMPO REAL ──
let _unsubPendentes = null;

let _unsubFormsRH = null;
let _docsRHPend = [], _formsRHPend = [];

function iniciarWatcherPendentes() {
  if (_unsubPendentes) _unsubPendentes();
  if (_unsubFormsRH)   _unsubFormsRH();

  // Watcher 1 — documentos pendentes de aprovação
  const q = query(collection(db, "documentos"), where("estado", "==", "pendente"));
  _unsubPendentes = onSnapshot(q, snap => {
    _docsRHPend = snap.docs.map(d => ({ id: d.id, ...d.data(), _categoria: "doc" }));
    actualizarSino();
  }, err => { console.error("Watcher documentos:", err); });

  // Watcher 2 — formulários submetidos por funcionários mas não revistos
  const qF = query(collection(db, "funcionarios"), where("formularioPendente", "==", true));
  _unsubFormsRH = onSnapshot(qF, snap => {
    _formsRHPend = snap.docs.map(d => ({ id: d.id, ...d.data(), _categoria: "form" }));
    actualizarSino();
  }, err => { console.error("Watcher formulários:", err); });
}

// ── WATCHER TÉCNICO — solicitações novas ──
let _unsubSolsNovas = null;
let _solsNovas = [];
// Histórico de IDs já anunciados via toast (persiste durante a sessão)
const _notifJaAnunciadas = new Set();

function iniciarWatcherTecnico() {
  if (_unsubSolsNovas) _unsubSolsNovas();
  // IMPORTANTE: sem orderBy para evitar índice composto no Firestore
  const q = query(collection(db, "solicitacoes"), where("estado", "==", "nova"));
  _unsubSolsNovas = onSnapshot(q, snap => {
    _solsNovas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    actualizarSinoTecnico();
  }, err => { console.error("Watcher solicitações técnico:", err); });
}

function actualizarSinoTecnico() {
  const total    = _solsNovas.length;
  const lista    = document.getElementById("notif-drop-lista");

  actualizarBadgeSino(total, 0); // solicitações novas = todas urgentes

  if (window.SIGDOC_NAV) SIGDOC_NAV.setBadges({ aprovacoes: total });
  _badgeMenuDashboard("aprovacoes", total);

  if (!lista) return;

  const items = _solsNovas.map(s => {
    const tipo = s.tipo || s.tipoDocumento || "Solicitação";
    const func = s.funcionarioNome || s.funcionarioEmail || "—";
    const hora = s.criadaEm?.toDate
      ? s.criadaEm.toDate().toLocaleDateString("pt-AO", { day:"2-digit", month:"short" })
      : "—";
    return {
      id:       s.id,
      tipo:     "urgente",
      icon:     "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg>",
      icClasse: "notif-ic-sol",
      titulo:   func,
      sub:      tipo + " · " + hora,
      href:     "aprovacao.html",
      ts:       s.criadaEm || null,
    };
  });

  lista.innerHTML = _renderNotifAgrupada(items);

  // Mostrar toast contextual para novas solicitações (apenas 1ª vez que aparece cada uma)
  _solsNovas.forEach(s => {
    if (!_notifJaAnunciadas.has(s.id)) {
      _notifJaAnunciadas.add(s.id);
      const func = s.funcionarioNome || "Funcionário";
      const tipo = s.tipo || "Solicitação";
      mostrarNotif(
        `${func} submeteu: ${tipo}`,
        "aviso",
        { label: "Ver agora →", fn: () => { window.location.href = "aprovacao.html"; } }
      );
    }
  });
} // fim actualizarSinoTecnico

function actualizarSino() {
  const totalDocs  = _docsRHPend.length;
  const totalForms = _formsRHPend.length;

  // Docs pendentes = urgente; forms = informativo
  actualizarBadgeSino(totalDocs, totalForms);

  // Badge sidebar — só documentos para aprovação
  if (window.SIGDOC_NAV) SIGDOC_NAV.setBadges({ aprovacoes: totalDocs });
  _badgeMenuDashboard("aprovacoes", totalDocs);

  const lista = document.getElementById("notif-drop-lista");
  if (!lista) return;

  const items = [];

  _docsRHPend.forEach(d => {
    const tipo = d.tipo || d.tipoDocumento || "Documento";
    const func = d.funcionarioNome || d.geradoPorEmail || "—";
    items.push({
      id:       d.id,
      tipo:     "urgente",
      icon:     "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z'/><polyline points='14 2 14 8 20 8'/><line x1='16' x2='8' y1='13' y2='13'/><line x1='16' x2='8' y1='17' y2='17'/><line x1='10' x2='8' y1='9' y2='9'/></svg>",
      icClasse: "notif-ic-pend",
      titulo:   func,
      sub:      tipo,
      href:     "aprovacao.html",
      ts:       d.geradoEm || null,
    });
  });

  _formsRHPend.forEach(f => {
    items.push({
      id:       f.id,
      tipo:     "info",
      icon:     "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg>",
      icClasse: "notif-ic-sol",
      titulo:   f.nome || "—",
      sub:      "Formulário submetido",
      href:     "cadastro.html",
      ts:       f.formularioPreenchidoEm || null,
    });
  });

  lista.innerHTML = _renderNotifAgrupada(items);
}

window.toggleDropdownNotif = function(e) {
  e.stopPropagation();
  document.getElementById("notif-dropdown").classList.toggle("aberto");
};

// Fechar dropdown ao clicar fora
document.addEventListener("click", () => {
  const dd = document.getElementById("notif-dropdown");
  if (dd) dd.classList.remove("aberto");
});

// ── Badge dual SVG: atualiza os dois arcos (urgente+info) ──────
function actualizarBadgeSino(nUrgente, nInfo) {
  const svg    = document.getElementById("sino-badge-svg");
  const arcU   = document.getElementById("sino-arco-urgente");
  const arcI   = document.getElementById("sino-arco-info");
  const numEl  = document.getElementById("sino-badge-num");
  const dot    = document.getElementById("notif-dot");
  const total  = nUrgente + nInfo;

  if (total === 0) {
    if (svg) svg.classList.remove("visivel");
    if (dot) dot.classList.remove("visivel");
    return;
  }

  if (svg) svg.classList.add("visivel");
  if (dot) { if (nUrgente > 0) dot.classList.add("visivel"); else dot.classList.remove("visivel"); }

  // Circunferência do círculo r=8 → C = 2π×8 ≈ 50.27
  const C = 50.27;
  const dashU = C * (nUrgente / total);
  const dashI = C * (nInfo    / total);

  if (arcU) {
    arcU.setAttribute("stroke-dasharray",  `${dashU} ${C - dashU}`);
    arcU.setAttribute("stroke-dashoffset", "0");
    arcU.style.opacity = nUrgente > 0 ? "1" : "0";
  }
  if (arcI) {
    arcI.setAttribute("stroke-dasharray",  `${dashI} ${C - dashI}`);
    // Offset: deslocar o início do arco azul para logo após o laranja
    arcI.setAttribute("stroke-dashoffset", `${-dashU}`);
    arcI.style.opacity = nInfo > 0 ? "1" : "0";
  }
  if (numEl) numEl.textContent = total > 99 ? "99" : String(total);
  // C13 fix: sincronizar badges mobile de forma reactiva (sem polling)
  sincronizarBadgesMobile();
}

// ── Dispensar notificação individual ───────────────────────────
// Guarda IDs dispensados em memória (reset ao recarregar — comportamento intencional)
const _notifDispensadas = new Set();

window.dispensarNotif = function(e, id) {
  e.stopPropagation();
  e.preventDefault();
  _notifDispensadas.add(id);
  // Remover o item do DOM com micro-animação
  const item = e.target.closest(".notif-item");
  if (item) {
    item.style.transition = "opacity .18s, transform .18s, max-height .22s";
    item.style.opacity    = "0";
    item.style.transform  = "translateX(12px)";
    item.style.maxHeight  = item.offsetHeight + "px";
    setTimeout(() => {
      item.style.maxHeight  = "0";
      item.style.padding    = "0";
      item.style.borderWidth = "0";
    }, 170);
    setTimeout(() => {
      item.remove();
      // Limpar labels de secção sem filhos
      document.querySelectorAll(".notif-secao-temporal, .notif-secao-tipo").forEach(lbl => {
        // Verificar se tem itens irmãos após ele
        let next = lbl.nextElementSibling;
        if (!next || next.classList.contains("notif-secao-temporal") || next.classList.contains("notif-secao-tipo")) {
          lbl.remove();
        }
      });
    }, 400);
  }
};

// Dispensar todas (marcar todas como lidas)
window.dispensarTodasNotif = function(e) {
  e.preventDefault();
  const lista = document.getElementById("notif-drop-lista");
  if (!lista) return;
  lista.querySelectorAll(".notif-item[data-notif-id]").forEach(el => {
    _notifDispensadas.add(el.dataset.notifId);
  });
  lista.innerHTML = '<div class="notif-drop-vazio"><i class=sgi-verificar aria-hidden=true></i> Todas as notificações lidas</div>';
  actualizarBadgeSino(0, 0);
  document.getElementById("notif-dot")?.classList.remove("visivel");
};

// ── Classificar timestamp numa categoria temporal ──────────────
function _categoriaTemporalNotif(ts) {
  if (!ts?.toDate) return "antigas";
  const d     = ts.toDate();
  const agora = new Date();
  const hoje  = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const semana = new Date(hoje); semana.setDate(hoje.getDate() - 6);
  if (d >= hoje)   return "hoje";
  if (d >= semana) return "semana";
  return "antigas";
}

// ── Construir HTML agrupado (tipo + tempo) ─────────────────────
// items: [{ id, icon, classe, titulo, sub, href, onclick, ts, tipo:"urgente"|"info" }]
function _renderNotifAgrupada(items) {
  if (!items || items.length === 0) {
    return '<div class="notif-drop-vazio"><i class=sgi-verificar aria-hidden=true></i> Sem pendentes</div>';
  }

  // Filtrar dispensadas
  const visiveis = items.filter(it => !_notifDispensadas.has(it.id));
  if (visiveis.length === 0) {
    return '<div class="notif-drop-vazio"><i class=sgi-verificar aria-hidden=true></i> Todas as notificações lidas</div>';
  }

  // Separar urgentes / informativas
  const urgentes = visiveis.filter(it => it.tipo === "urgente");
  const infos    = visiveis.filter(it => it.tipo !== "urgente");

  let html = "";

  const _renderGrupoTemporal = (lista, classeBase) => {
    // Agrupar por tempo
    const grupos = { hoje: [], semana: [], antigas: [] };
    lista.forEach(it => { grupos[_categoriaTemporalNotif(it.ts)].push(it); });

    const labels = { hoje: "Hoje", semana: "Esta semana", antigas: "Mais antigas" };
    ["hoje", "semana", "antigas"].forEach(cat => {
      if (grupos[cat].length === 0) return;
      html += `<div class="notif-secao-temporal">${labels[cat]}</div>`;
      grupos[cat].forEach(it => { html += _itemHtml(it, classeBase); });
    });
  };

  if (urgentes.length > 0) {
    html += `<div class="notif-secao-tipo urgente" style="display:flex;align-items:center;gap:5px"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z'/></svg> Requer acção (${urgentes.length})</div>`;
    _renderGrupoTemporal(urgentes, "urgente");
  }
  if (infos.length > 0) {
    html += `<div class="notif-secao-tipo info">Informativas (${infos.length})</div>`;
    _renderGrupoTemporal(infos, "info");
  }

  return html;
}

function _itemHtml(it, classeBase) {
  const onclickAttr = it.href && it.href !== "#"
    ? `href="${it.href}"`
    : `href="#" onclick="${it.onclick || ''};return false;"`;
  return `<a class="notif-item ${classeBase}" ${onclickAttr} data-notif-id="${it.id}">
    <div class="notif-ic ${it.icClasse || 'notif-ic-sol'}">${it.icon}</div>
    <div class="notif-corpo">
      <div class="notif-titulo">${escaparHtml(it.titulo)}</div>
      <div class="notif-sub">${escaparHtml(it.sub)}</div>
    </div>
    <button class="notif-dismiss" onclick="dispensarNotif(event,'${it.id}')" title="Marcar como lida">✕</button>
  </a>`;
}

function mostrarLogin() {
  document.getElementById("ecrã-painel").style.display="none";
  try { localStorage.removeItem("sigdoc.sessao.provavel"); } catch (_) {}   // Fase 34
  document.getElementById("ecrã-login").style.display="flex";
  try { window.fecharMaisMovel && fecharMaisMovel(); } catch (_) {}   // Fase 39: a folha «Mais» não fica por cima do login
  try { window.fecharPainelConta && fecharPainelConta(); window.fecharModalConta && fecharModalConta(); } catch (_) {}   // Fase 40
  const b = document.getElementById("btn-entrar");
  b.disabled=false; b.innerHTML="Entrar";
  aplicarContaLembrada();
  utilizadorActual=null; perfilActual=null;
  limparPainelChefeUnidade();
}


// ── Indicadores do Dashboard ────────────────────────────────
// Números reais, calculados a partir das leituras que já eram feitas
// (utilizadores e funcionarios). Não acrescenta leituras ao Firestore.
const _KPI_DIA = 86400000;
function _kpiTendencia(id, texto, tipo) {
  const el = document.getElementById(id); if (!el) return;
  if (!texto) { el.hidden = true; return; }
  el.textContent = texto; el.className = "kpi-trend " + (tipo || "trend-stable"); el.hidden = false;
}
function _kpiTexto(id, texto) { const el = document.getElementById(id); if (el) el.textContent = texto; }
// Fase 38 — calculados com os documentos dos últimos 90 dias que a fila já leu
// (o início do mês passado está sempre dentro desses 90 dias)
function _kpiDaFila(docs, nPedidosPortal, nParaAprovar) {
  const num = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  if (Array.isArray(docs)) {
    const h = new Date(), iniMes = new Date(h.getFullYear(), h.getMonth(), 1).getTime();
    const iniAnt = new Date(h.getFullYear(), h.getMonth() - 1, 1).getTime();
    const mesmoDiaAnt = new Date(h.getFullYear(), h.getMonth() - 1, Math.min(h.getDate(), new Date(h.getFullYear(), h.getMonth(), 0).getDate()), 23, 59, 59).getTime();
    let esteMes = 0, antAteHoje = 0, antTotal = 0;
    docs.forEach(d => {
      const t = _filaData(d.geradoEm)?.getTime(); if (!t || d.estado === "rejeitado") return;
      if (t >= iniMes) esteMes++;
      else if (t >= iniAnt) { antTotal++; if (t <= mesmoDiaAnt) antAteHoje++; }
    });
    num("total-docmes", esteMes);
    const dif = esteMes - antAteHoje;
    _kpiTendencia("kpi-tend-docmes", (antAteHoje || esteMes) && dif ? (dif > 0 ? "+" + dif : String(dif)) : "", dif > 0 ? "trend-up" : "trend-stable");
    _kpiTexto("kpi-sub-docmes", `${antAteHoje} à mesma data do mês passado · ${antTotal} no total`);
  } else { num("total-docmes", "—"); _kpiTexto("kpi-sub-docmes", "Não foi possível contar"); }
  if (nPedidosPortal == null && nParaAprovar == null) { num("total-pedidos", "—"); _kpiTexto("kpi-sub-pedidos", "Não foi possível contar"); return; }
  // nParaAprovar = -1: este perfil não aprova, conta só os pedidos do Portal
  const aprova = nParaAprovar !== -1, a = aprova ? (nParaAprovar || 0) : 0, b = nPedidosPortal || 0;
  num("total-pedidos", a + b);
  _kpiTendencia("kpi-tend-pedidos", (a + b) ? "a tratar" : "", "trend-warn");
  _kpiTexto("kpi-sub-pedidos", !(a + b) ? "Nada à espera" : aprova ? `${a} para aprovar · ${b} do Portal` : `${b} do Portal`);
}
// Mini-gráfico de barras: novos registos por mês, últimos 6 meses
function _kpiBarrasMensais(id, datas, cor) {
  const el = document.getElementById(id); if (!el) return;
  if (!datas.length) { el.innerHTML = ""; return; }
  const agora = new Date(), meses = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1); meses.push({ a: d.getFullYear(), m: d.getMonth(), n: 0 }); }
  datas.forEach(d => { const x = meses.find(z => z.a === d.getFullYear() && z.m === d.getMonth()); if (x) x.n++; });
  const max = Math.max(1, ...meses.map(z => z.n)), w = 100 / 6;
  el.innerHTML = meses.map((z, i) => {
    const alt = z.n ? Math.max(3, (z.n / max) * 26) : 1.5;
    return `<rect x="${(i * w + 2).toFixed(1)}" y="${(30 - alt).toFixed(1)}" width="${(w - 4).toFixed(1)}" height="${alt.toFixed(1)}" rx="1.5" fill="${cor}" opacity="${i === 5 ? 1 : .45}"><title>${z.n}</title></rect>`;
  }).join("");
}
// Barra de proporção (parte / total)
function _kpiProporcao(id, parte, total, cor) {
  const el = document.getElementById(id); if (!el) return;
  const p = total ? Math.min(1, parte / total) : 0;
  el.innerHTML = `<rect x="0" y="12" width="100" height="6" rx="3" fill="var(--sd-superficie-alt, #EEF0EC)"/><rect x="0" y="12" width="${(p * 100).toFixed(1)}" height="6" rx="3" fill="${cor}"/>`;
}

// Performance (Fase 30): leituras partilhadas.
// Se duas partes do Dashboard pedem a mesma colecção ao mesmo tempo, faz-se um só pedido.
// Depois de responder, o pedido seguinte volta a ler do servidor (dados sempre frescos).
const _leiturasEmCurso = {};
function lerColeccaoPartilhada(nome) {
  if (!_leiturasEmCurso[nome]) {
    _leiturasEmCurso[nome] = getDocs(collection(db, nome))
      .then(snap => { if (nome === "funcionarios") _ultimoSnapFuncionarios = { snap, em: Date.now() }; return snap; })
      .finally(() => { delete _leiturasEmCurso[nome]; });
  }
  return _leiturasEmCurso[nome];
}
// Funcionários lidos pelos indicadores: a pesquisa reaproveita-os se tiverem menos de 10 minutos
let _ultimoSnapFuncionarios = null;

async function carregarIndicadores() {
  const limite30 = Date.now() - 30 * _KPI_DIA;
  // utilizadores e funcionários ao mesmo tempo, em vez de um a seguir ao outro
  // Fase 38: «Utilizadores» e «Contas activas» saíram do Dashboard — já não se lê a colecção aqui
  const pFunc = lerColeccaoPartilhada("funcionarios");
  pFunc.catch(() => {});
  try {
    const snapF = await pFunc;
    const uns = new Set(); const datas = []; let emServico = 0;
    snapF.forEach(d => {
      const f = d.data(); const u = f.unidade; if (u) uns.add(u);
      if (!f.estado || f.estado === "activo") emServico++;
      const c = toDate(f.criadoEm); if (c) datas.push(c);
    });
    const novos = datas.filter(d => d.getTime() >= limite30).length;
    document.getElementById("total-funcionarios").textContent = snapF.size;
    document.getElementById("total-unidades").textContent = uns.size;
    _kpiTendencia("kpi-tend-funcionarios", novos ? `+${novos} em 30 dias` : "", "trend-up");
    _kpiTexto("kpi-sub-funcionarios", `${emServico} em serviço activo`);
    const limite6mF = new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1).getTime();
    _kpiBarrasMensais("kpi-graf-funcionarios", datas.filter(d => d.getTime() >= limite6mF), "#6D28D9");
    const media = uns.size ? Math.round(snapF.size / uns.size) : 0;
    _kpiTexto("kpi-sub-unidades", uns.size ? `com funcionários · média de ${media} por unidade` : "Sem funcionários registados");
  } catch(e) { console.error(e); }
  // Fase 31: se algum número não pôde ser lido (ex.: sem permissão), o skeleton dá lugar a «—»
  document.querySelectorAll(".kpi-card .kpi-num").forEach(el => { if (el.querySelector(".sk")) el.textContent = "—"; });
  document.querySelectorAll(".kpi-card .kpi-sub").forEach(el => { if (el.querySelector(".sk")) el.innerHTML = "&nbsp;"; });
}

async function carregarUtilizadores() {
  const tb = document.getElementById("corpo-tabela-utilizadores");
  // Fase 31: skeleton com a forma das linhas, em vez de «A carregar...»
  tb.innerHTML = `<tr class="sk-item" aria-hidden="true"><td><span class="sk" style="width:70%"></span><span class="sk" style="width:40%;height:10px"></span></td><td><span class="sk" style="width:80%"></span></td><td><span class="sk" style="width:60px"></span></td><td><span class="sk" style="width:60px"></span></td><td><span class="sk" style="width:70px"></span></td><td><span class="sk" style="width:90px;height:26px"></span></td></tr><tr class="sk-item" aria-hidden="true"><td><span class="sk" style="width:70%"></span><span class="sk" style="width:40%;height:10px"></span></td><td><span class="sk" style="width:80%"></span></td><td><span class="sk" style="width:60px"></span></td><td><span class="sk" style="width:60px"></span></td><td><span class="sk" style="width:70px"></span></td><td><span class="sk" style="width:90px;height:26px"></span></td></tr><tr class="sk-item" aria-hidden="true"><td><span class="sk" style="width:70%"></span><span class="sk" style="width:40%;height:10px"></span></td><td><span class="sk" style="width:80%"></span></td><td><span class="sk" style="width:60px"></span></td><td><span class="sk" style="width:60px"></span></td><td><span class="sk" style="width:70px"></span></td><td><span class="sk" style="width:90px;height:26px"></span></td></tr><tr class="sk-item"><td colspan="6"><span class="sk-sr">A carregar utilizadores…</span></td></tr>`;
  try {
    const snap = await lerColeccaoPartilhada("utilizadores");
    if(snap.empty){ tb.innerHTML=`<tr><td colspan="6"><div class="vazio-estado"><div class="icone"><i class=sgi-pessoas aria-hidden=true></i></div><p>Nenhum utilizador.</p></div></td></tr>`; return; }
    let html="";
    snap.forEach(d=>{
      const u=normalizarPerfilDocLocal(d.data()), uid=d.id;
      const bge = u.activo?`<span class="b-activo">● Activo</span>`:`<span class="b-inactivo">○ Inactivo</span>`;
      const acs = u.ultimoAcesso?.toDate ? fmtData(u.ultimoAcesso.toDate()) : "—";
      const btn = !temAlgumRoleLocal(u, ["admin"])
        ? `<button class="btn-acao-ln ${u.activo?"btn-desat":"btn-ativar"}" onclick="toggleUser('${uid}',${u.activo})">${u.activo?"Desactivar":"Activar"}</button>`
        : `<span style="font-size:11px;color:var(--neu-300)">—</span>`;
      const btnRoles = `<button class="btn-acao-ln" style="margin-left:6px" onclick="abrirModalEditarRoles('${uid}')">Editar roles</button>`;
      html+=`<tr>
        <td><strong>${escaparHtml(u.nome||"—")}</strong><br><small style="color:var(--neu-400)">${escaparHtml(u.unidade||"")}</small></td>
        <td style="font-family:var(--mono);font-size:12px">${escaparHtml(u.email||"—")}</td>
        <td>${badgesRolesHtml(u) || `<span class="badge-perfil perfil-funcionario">${etiquetasPerfil.funcionario}</span>`}</td>
        <td>${bge}</td>
        <td style="font-size:12px;color:var(--neu-400)">${acs}</td>
        <td>${btn}${btnRoles}</td>
      </tr>`;
    });
    tb.innerHTML=html;
  } catch(e){ tb.innerHTML=`<tr><td colspan="6"><div class="vazio-estado"><p>Erro ao carregar.</p></div></td></tr>`; }
}

window.toggleUser = async function(uid, actual) {
  if(!_exigirPerfil(["admin"])){console.warn("Acesso negado: toggleUser");return;}
  if(!confirm(actual?"Desactivar?":"Activar?")) return;
  try{
    await updateDoc(doc(db,"utilizadores",uid),{activo:!actual});
    mostrarNotif(!actual?"Utilizador activado!":"Utilizador desactivado.");
    carregarUtilizadores(); carregarIndicadores();
  }catch(e){ console.error(e); mostrarNotif("Erro ao actualizar o utilizador.","erro"); }
};

// ── Edição de roles de um utilizador existente (admin) ──────────────────
let _uidEditandoRoles = null;

window.abrirModalEditarRoles = async function(uid) {
  if(!_exigirPerfil(["admin"])){console.warn("Acesso negado: abrirModalEditarRoles");return;}
  try {
    const snap = await getDoc(doc(db,"utilizadores",uid));
    if (!snap.exists()) { mostrarNotif("Utilizador não encontrado.","erro"); return; }
    const u = normalizarPerfilDocLocal(snap.data());
    _uidEditandoRoles = uid;
    document.getElementById("editar-roles-nome").textContent = u.nome || u.email || uid;
    document.querySelectorAll("[data-role-editar]").forEach(el => {
      el.checked = u.roles.includes(el.value);
    });
    document.getElementById("overlay-editar-roles").classList.add("activo");
  } catch(e) {
    console.error("abrirModalEditarRoles:",e);
    mostrarNotif("Erro ao carregar utilizador.","erro");
  }
};

window.fecharModalEditarRoles = function() {
  document.getElementById("overlay-editar-roles").classList.remove("activo");
  _uidEditandoRoles = null;
};

window.guardarRolesEditados = async function() {
  if(!_exigirPerfil(["admin"])){console.warn("Acesso negado: guardarRolesEditados");return;}
  if (!_uidEditandoRoles) return;
  const rolesSelecionados = Array.from(document.querySelectorAll("[data-role-editar]:checked")).map(el => el.value);
  // 'funcionario' é sempre o perfil base — mantém-se mesmo que nenhuma checkbox extra esteja marcada.
  try {
    await updateDoc(doc(db,"utilizadores",_uidEditandoRoles), {
      ...payloadPerfilLocal({ roles: rolesSelecionados }),
      actualizadoEm: serverTimestamp()
    });
    mostrarNotif("Roles actualizados com sucesso!");
    fecharModalEditarRoles();
    carregarUtilizadores();
  } catch(e) {
    console.error("guardarRolesEditados:",e);
    mostrarNotif("Erro ao actualizar roles: " + (e.code||e.message),"erro");
  }
};

// Manter compatibilidade com chamadas antigas
window.toggleEstadoUtilizador = window.toggleUser;

// ── Abas do painel de Chefe de Unidade (Equipa / Efectividade) ──────────
window.trocarAbaChefia = function(aba) {
  document.querySelectorAll("[data-chefia-tab]").forEach(btn => {
    btn.classList.toggle("activo", btn.dataset.chefiaTab === aba);
  });
  document.querySelectorAll("[data-chefia-painel]").forEach(painel => {
    painel.style.display = painel.dataset.chefiaPainel === aba ? "" : "none";
  });
};


const COMUNS = ['12345678','123456789','senha123','password','admin123','sumbe2026','angola2026','qwerty123'];
function senhaFraca(s, ctx = {}) {
  const l = s.toLowerCase();
  if (COMUNS.some(p => l.includes(p))) return 'Senha demasiado comum.';
  if (/^(.)\1+$/.test(s)) return 'Não repita o mesmo carácter.';
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer)/i.test(s)) return 'Evite sequências como 1234.';
  if (/(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])((19|20)\d{2}|\d{2})/.test(s) ||
      /(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/.test(s)) return 'Não use datas.';
  const e = (ctx.email || '').split('@')[0].toLowerCase();
  if (e.length >= 4 && l.includes(e)) return 'Não use o seu email.';
  if ((ctx.numero && s.includes(ctx.numero)) || (ctx.bi && l.includes(ctx.bi.toLowerCase()))) return 'Não use o seu BI ou n.º de agente.';
  return '';
}

function gerarSenhaTemporaria(tamanho = 14) {
  const mai = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const min = "abcdefghijkmnopqrstuvwxyz";
  const num = "23456789";
  const esp = "!@#$%&*?";
  const todos = mai + min + num + esp;
  const rnd = (max) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  };
  for (let tentativa = 0; tentativa < 20; tentativa++) {
    const chars = [
      mai[rnd(mai.length)],
      min[rnd(min.length)],
      num[rnd(num.length)],
      esp[rnd(esp.length)]
    ];
    while (chars.length < Math.max(12, tamanho)) {
      chars.push(todos[rnd(todos.length)]);
    }
    for (let i = chars.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const candidata = chars.join("");
    if (!senhaFraca(candidata)) return candidata;
  }
  return "Sg#" + Date.now().toString(36).toUpperCase() + "!9Km";
}

function mostrarSenhaUnicaAdmin(nome, email, senhaTemp, resetEnviado) {
  const antigo = document.getElementById("modal-senha-unica-admin");
  if (antigo) antigo.remove();
  const overlay = document.createElement("div");
  overlay.id = "modal-senha-unica-admin";
  overlay.className = "overlay activo";
  overlay.style.cssText = "display:flex;align-items:center;justify-content:center;z-index:10000;";
  overlay.innerHTML = `
    <div class="modal-card" style="max-width:440px;">
      <div class="modal-titulo"><i class=sgi-chave aria-hidden=true></i> Credenciais Temporárias (Exibição Única)</div>
      <p style="font-size:13px;color:var(--txt-2);line-height:1.5;margin-bottom:14px;">
        O utilizador <strong>${escaparHtml(nome)}</strong> (<code>${escaparHtml(email)}</code>) foi criado.
        ${resetEnviado ? "Foi também enviado um e-mail automático de redefinição de senha." : "Não foi possível enviar o e-mail de redefinição; entregue a senha abaixo."}
      </p>
      <div style="background:var(--neu-50);border:1.5px dashed var(--border);border-radius:10px;padding:12px 14px;margin-bottom:14px;">
        <div style="font-size:11px;font-weight:700;color:var(--txt-3);text-transform:uppercase;margin-bottom:4px;">Senha Temporária (guarde agora — não voltará a ser mostrada)</div>
        <div id="texto-senha-unica-admin" style="font-family:var(--mono,monospace);font-size:16px;font-weight:800;letter-spacing:1px;color:var(--txt-1);user-select:all;">${escaparHtml(senhaTemp)}</div>
      </div>
      <div class="modal-footer" style="display:flex;gap:10px;">
        <button type="button" class="btn-cancelar" id="btn-copiar-senha-unica" style="flex:1;"><i class=sgi-copiar aria-hidden=true></i> Copiar Senha</button>
        <button type="button" class="btn-guardar" id="btn-fechar-senha-unica" style="flex:1;">Entendi e Guardei</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector("#btn-copiar-senha-unica")?.addEventListener("click", () => {
    navigator.clipboard?.writeText(senhaTemp).catch(() => {});
    mostrarNotif("Senha temporária copiada para a área de transferência.");
  });
  overlay.querySelector("#btn-fechar-senha-unica")?.addEventListener("click", () => {
    overlay.remove();
  });
}

window.abrirModalNovoUtilizador = ()=>{
  if(!_exigirPerfil(["admin"])){console.warn("Acesso negado: abrirModalNovoUtilizador");return;}
  const campoSenha = document.getElementById("novo-senha");
  if (campoSenha) {
    if (campoSenha.value === "Sumbe2026!") campoSenha.value = "";
    campoSenha.placeholder = "Deixe em branco para gerar senha forte (>=12 caract.)";
  }
  document.getElementById("overlay-novo-utilizador").classList.add("activo");
};
window.fecharModal = ()=>{
  document.getElementById("overlay-novo-utilizador").classList.remove("activo");
  const campoSenha = document.getElementById("novo-senha");
  if (campoSenha) campoSenha.value = "";
  limparRolesNovoUtilizador();
};

function obterRolesNovoUtilizador() {
  return Array.from(document.querySelectorAll("[data-role-novo]:checked")).map(el => el.value);
}

function limparRolesNovoUtilizador() {
  document.querySelectorAll("[data-role-novo]").forEach(el => { el.checked = false; });
}

window.criarNovoUtilizador = async function() {
  if(!_exigirPerfil(["admin"])){console.warn("Acesso negado: criarNovoUtilizador");return;}
  const nome=document.getElementById("novo-nome").value.trim();
  const email=document.getElementById("novo-email").value.trim();
  const campoSenha=document.getElementById("novo-senha");
  const senhaDigitada=(campoSenha ? campoSenha.value.trim() : "");
  const senha = (!senhaDigitada || senhaDigitada === "Sumbe2026!")
    ? gerarSenhaTemporaria(14)
    : senhaDigitada;
  const roles=obterRolesNovoUtilizador();
  const perfilPrincipal=obterEtiquetaPerfilPrincipalLocal({ roles:["funcionario"].concat(roles), perfilBase:"funcionario" });
  const perfil=perfilPrincipal;
  const unidade=document.getElementById("novo-unidade").value;
  if(!nome||!email){mostrarNotif("Preencha o nome e o e-mail obrigatórios.","aviso");return;}
  if(senha.length<8){mostrarNotif("A senha deve ter pelo menos 8 caracteres.","aviso");return;}
  const erroPolitica = senhaFraca(senha, { email });
  if(erroPolitica){mostrarNotif(`${erroPolitica}`,"aviso");return;}
  try{
    // Usar app secundária para NÃO substituir a sessão do admin
    const appSec = initializeApp(firebaseConfig, `criar-user-${Date.now()}`);
    const authSec = getAuth(appSec);
    const cred = await createUserWithEmailAndPassword(authSec, email, senha);
    const novoUid = cred.user.uid;
    let resetEnviado = false;
    try {
      await sendPasswordResetEmail(authSec, email);
      resetEnviado = true;
    } catch(eReset) {
      console.warn("sendPasswordResetEmail:", eReset);
    }
    // Fazer sign out da app secundária imediatamente
    await authSec.signOut();
    // Escrever o documento usando a sessão do admin (db principal)
    await setDoc(doc(db,"utilizadores",novoUid),{
      nome, email, unidade, activo:true,
      criadoEm:serverTimestamp(), ultimoAcesso:null,
      criadoPor:utilizadorActual.uid,
      ...payloadPerfilLocal({ roles })
    });
    fecharModal();
    mostrarNotif(`Utilizador "${nome}" (${perfil}) criado com sucesso!`);
    mostrarSenhaUnicaAdmin(nome, email, senha, resetEnviado);
    carregarUtilizadores(); carregarIndicadores();
    document.getElementById("novo-nome").value="";
    document.getElementById("novo-email").value="";
    if (campoSenha) campoSenha.value="";
    limparRolesNovoUtilizador();
  }catch(e){
    console.error("criarNovoUtilizador:",e);
    const m={"auth/email-already-in-use":"E-mail já está registado.","auth/invalid-email":"E-mail inválido.","auth/weak-password":"Senha fraca (mínimo 8 caracteres)."};
    mostrarNotif(m[e.code]||`Erro: ${e.message}`,"erro");
  }
};

async function registarSessao(u,d,tipo){
  try{ await setDoc(doc(db,"sessoes",`${u.uid}_${Date.now()}`),{uid:u.uid,nome:d.nome||u.email,perfil:d.perfil,email:u.email,tipo,timestamp:serverTimestamp()}); }catch(e){ console.warn("Sessão não registada:",e); }
}

async function carregarSessoes(){
  const lista=document.getElementById("lista-sessoes");
  try{
    const q=query(collection(db,"sessoes"),orderBy("timestamp","desc"),limit(15));
    const snap=await getDocs(q);
    if(snap.empty){lista.innerHTML=`<div class="vazio-estado"><div class="icone"><i class=sgi-prancheta aria-hidden=true></i></div><p>Nenhum registo.</p></div>`;return;}
    let html="", htmlMini=""; let mini=0;
    snap.forEach(d=>{
      const s=d.data(), ent=s.tipo==="entrada";
      const h=s.timestamp?.toDate?fmtData(s.timestamp.toDate()):"—";
      const item=`<div class="sessao-item">
        <div class="sessao-dot ${ent?"dot-in":"dot-out"}"></div>
        <div class="sessao-info">
          <div class="sessao-nome">${escaparHtml(s.nome||s.email||'—')}</div>
          <div class="sessao-det">${etiquetasPerfil[s.perfil]||escaparHtml(s.perfil||'—')} · ${ent?"Entrou":"Saiu"}</div>
        </div>
        <div class="sessao-hora">${h}</div>
      </div>`;
      html+=item;
      if(mini<4){htmlMini+=item;mini++;}
    });
    lista.innerHTML=html;
    const mini_el=document.getElementById("lista-sessoes-mini");
    if(mini_el) mini_el.innerHTML=htmlMini;
  }catch(e){ console.error(e); lista.innerHTML=`<div class="vazio-estado"><p><i class=sgi-aviso aria-hidden=true></i> Erro ao carregar sessões.</p></div>`; mostrarNotif("Não foi possível carregar os acessos recentes.","erro"); }
}

window.abrirModalPerfil=function(){
  if(!utilizadorActual||!perfilActual) return;
  const d=perfilActual, nome=d.nome||utilizadorActual.email;
  document.getElementById("perfil-avatar-grande").textContent=nome[0].toUpperCase();
  document.getElementById("perfil-nome-modal").textContent=nome;
  document.getElementById("perfil-cargo-modal").textContent=obterEtiquetaPerfilVisual(d);
  document.getElementById("perfil-email-modal").textContent=utilizadorActual.email;
  document.getElementById("perfil-unidade-modal").textContent=d.unidade||d.seccao||"—";
  document.getElementById("perfil-unidade-modal").textContent=obterTextoUnidadeVisual(d);
  document.getElementById("overlay-perfil").style.display="flex";
};
window.fecharModalPerfil=()=>{document.getElementById("overlay-perfil").style.display="none";};
document.getElementById("overlay-perfil").addEventListener("click",function(e){if(e.target===this)window.fecharModalPerfil();});
document.getElementById("overlay-novo-utilizador").addEventListener("click",function(e){if(e.target===this)window.fecharModal();});

function mostrarErro(msg){const e=document.getElementById("msg-erro");e.textContent=msg;e.style.display="block";}

// ─────────────────────────────────────────────────────────────
//  mostrarNotif — Toast contextual com botão de acção opcional
//  Uso: mostrarNotif("Mensagem", "sucesso")
//       mostrarNotif("João pediu reunião", "aviso", { label:"Ver agora →", fn: ()=>mostrarSecção('secretaria') })
// ─────────────────────────────────────────────────────────────
let _toastTimer = null;

window.fecharToast = function() {
  const e = document.getElementById("notificacao");
  if (!e) return;
  e.classList.remove("visivel");
  e.style.display = "none";
  if (_toastTimer) { clearTimeout(_toastTimer); _toastTimer = null; }
};

function mostrarNotif(msg, tipo="sucesso", accao=null) {
  const icones = { sucesso:"<i class=sgi-verificar aria-hidden=true></i>", aviso:"<i class=sgi-aviso aria-hidden=true></i>", erro:"<i class=sgi-rejeitar aria-hidden=true></i>", info:"<i class=sgi-info aria-hidden=true></i>" };
  const e      = document.getElementById("notificacao");
  const icEl   = document.getElementById("toast-ic");
  const txtEl  = document.getElementById("toast-txt");
  const rowEl  = document.getElementById("toast-accao-row");
  const btnEl  = document.getElementById("toast-btn-accao");

  if (!e) return;

  // Texto e ícone
  icEl.innerHTML   = icones[tipo] || icones.info;
  txtEl.textContent = msg;

  // Botão de acção opcional
  if (accao && accao.label && accao.fn) {
    btnEl.textContent  = accao.label;
    btnEl.onclick      = () => { accao.fn(); fecharToast(); };
    rowEl.style.display = "";
  } else {
    rowEl.style.display = "none";
  }

  // Classe de tipo + animação
  e.className  = `toast toast-${tipo}`;
  e.style.display = "flex";
  // Forçar reflow para reiniciar animação
  void e.offsetWidth;
  e.classList.add("visivel");

  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(fecharToast, accao ? (accao.timeout || 7000) : 4500);
}
// ══════════════════════════════════════════════════════════
//  Fase 36 — «Precisa da sua atenção» e «Documentos recentes»
//  Leituras únicas ao abrir (sem escuta contínua) para poupar o plano Spark.
//  «Por levantar»: documentos dos últimos 90 dias, nem pendentes nem rejeitados, sem «levantamento».
// ══════════════════════════════════════════════════════════
const _FILA_DIAS = 90;
const _FILA_TIPOS = { "guia-medica": "Guia médica", "guia-ferias": "Guia de férias", "declaracao-servico": "Declaração de adiantamento", "oficio": "Ofício" };
const _FILA_IC = {
  aprov:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg>',
  pedido:   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M9 15h6"/></svg>',
  levantar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg>',
  ferias:   '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>',
  contas:   '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>',
  ok:       '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'
};
const _FILA_CAT = { aprov: "Aprovações", pedido: "Pedidos", levantar: "Por levantar", ferias: "Férias", contas: "Contas" };
let _filaItens = [], _filaFiltro = "tudo", _filaTodos = false, _filaPerfil = null, _filaFalhas = 0;

function _filaData(v) { try { return v?.toDate ? v.toDate() : (v instanceof Date ? v : (v ? new Date(v) : null)); } catch (_) { return null; } }
function _filaHa(d) {
  if (!d) return "";
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 3600) return "há " + Math.max(1, Math.round(s / 60)) + " min";
  if (s < 86400) { const h = Math.round(s / 3600); return "há " + h + (h === 1 ? " hora" : " horas"); }
  const dias = Math.floor(s / 86400);
  if (dias === 1) return "ontem";
  if (dias < 31) return "há " + dias + " dias";
  const m = Math.round(dias / 30); return "há " + m + (m === 1 ? " mês" : " meses");
}
function _filaRef(d) { return (d.numGuia && d.anoGuia) ? d.numGuia + "/" + d.anoGuia : ""; }
function _filaDataCurta(d) {
  if (!d) return "—";
  const mes = d.toLocaleDateString("pt-PT", { month: "short" }).replace(".", "");
  return d.getDate() + " " + mes.charAt(0).toUpperCase() + mes.slice(1) + " " + d.getFullYear();
}
function _filaHoje() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

async function carregarFilaAtencao(perfil) {
  const sec = document.getElementById("fila-atencao"), secDocs = document.getElementById("docs-recentes");
  if (!sec || !secDocs) return;
  _filaPerfil = perfil;
  sec.hidden = false; secDocs.hidden = false;
  const podeAprovar = ["admin", "director", "chefe"].includes(perfil);
  const desde = new Date(Date.now() - _FILA_DIAS * 86400000);
  const [rPend, rSols, rDocs, rCods] = await Promise.allSettled([
    podeAprovar ? getDocs(query(collection(db, "documentos"), where("estado", "==", "pendente"))) : Promise.resolve(null),
    getDocs(query(collection(db, "solicitacoes"), where("estado", "==", "nova"))),
    getDocs(query(collection(db, "documentos"), where("geradoEm", ">=", desde))),
    perfil === "admin" ? getDocs(query(collection(db, "codigos_activacao"), where("usado", "==", false))) : Promise.resolve(null)
  ]);
  const itens = [];
  _filaFalhas = [rPend, rSols, rDocs, rCods].filter(r => r.status === "rejected").length;
  [rPend, rSols, rDocs, rCods].forEach(r => { if (r.status === "rejected") console.warn("Fila de atenção:", r.reason); });

  if (rPend.status === "fulfilled" && rPend.value) rPend.value.docs.forEach(s => {
    const d = s.data(), quando = _filaData(d.geradoEm);
    itens.push({ cat: "aprov", id: s.id, ordem: quando ? quando.getTime() : 0,
      titulo: (_FILA_TIPOS[d.tipo] || "Documento") + (_filaRef(d) ? " " + _filaRef(d) : "") + " para aprovar",
      meta: [d.funcionarioNome, _filaHa(quando)].filter(Boolean).join(" · "),
      chip: ["Pendente", "aviso"], accoes: [{ txt: "Rever", href: "aprovacao.html", prim: true }] });
  });
  if (rSols.status === "fulfilled") rSols.value.docs.forEach(s => {
    const d = s.data(), quando = _filaData(d.criadaEm);
    const tipo = _FILA_TIPOS[d.tipo || d.tipoDocumento] || (d.tipo || "documento");
    itens.push({ cat: "pedido", id: s.id, ordem: quando ? quando.getTime() : 0,
      titulo: "Pedido de " + tipo.charAt(0).toLowerCase() + tipo.slice(1) + " (Portal)",
      meta: [d.funcionarioNome || d.funcionarioEmail, _filaHa(quando)].filter(Boolean).join(" · "),
      chip: ["Pedido", "info"], accoes: [{ txt: "Gerar documento", href: "aprovacao.html", prim: !podeAprovar }] });
  });
  let docsRecentes = [];
  if (rDocs.status === "fulfilled") {
    docsRecentes = rDocs.value.docs.map(s => ({ id: s.id, ...s.data() }));
    const hoje = _filaHoje(), daqui7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    docsRecentes.forEach(d => {
      const quando = _filaData(d.geradoEm);
      if (_FILA_TIPOS[d.tipo] && d.estado !== "rejeitado" && d.estado !== "pendente" && !d.levantamento) {
        itens.push({ cat: "levantar", id: d.id, ordem: quando ? quando.getTime() : 0,
          titulo: (_FILA_TIPOS[d.tipo]) + (_filaRef(d) ? " " + _filaRef(d) : "") + " por levantar",
          meta: [d.funcionarioNome, "emitido " + _filaHa(quando)].filter(Boolean).join(" · "),
          chip: d.aviso ? ["Avisado", "info"] : ["Por avisar", "aviso"],
          accoes: [ ...(d.aviso ? [] : [{ txt: "Avisar", href: "documentos.html#avisar=" + encodeURIComponent(d.id) }]), { txt: "Levantado", levantar: d.id, prim: !!d.aviso } ] });
      }
      if (d.tipo === "guia-ferias" && d.estado !== "rejeitado" && d.dataInicio && d.dataInicio >= hoje && d.dataInicio <= daqui7) {
        const ini = new Date(d.dataInicio + "T12:00:00");
        const dia = ini.toLocaleDateString("pt-PT", { weekday: "long" });
        const mes = ini.toLocaleDateString("pt-PT", { month: "short" }).replace(".", "");
        itens.push({ cat: "ferias", id: d.id + "-f", ordem: ini.getTime(),
          titulo: "Férias começam " + (d.dataInicio === hoje ? "hoje" : dia + " (" + ini.getDate() + " " + mes.charAt(0).toUpperCase() + mes.slice(1) + ")"),
          meta: [d.funcionarioNome, d.numDias ? d.numDias + " dias úteis" : ""].filter(Boolean).join(" · "),
          chip: ["Esta semana", "ok"], accoes: [] });
      }
    });
  }
  if (rCods.status === "fulfilled" && rCods.value && rCods.value.size) {
    const n = rCods.value.size;
    itens.push({ cat: "contas", id: "contas", ordem: 0,
      titulo: n + (n === 1 ? " conta do Portal por activar" : " contas do Portal por activar"),
      meta: "Códigos entregues que ainda não foram usados",
      chip: null, accoes: [{ txt: "Ver códigos", href: "codigos-activacao.html" }] });
  }
  // Ordem: aprovações e pedidos (mais antigos primeiro), por levantar (mais antigos primeiro), férias (mais próximas), contas
  const pos = { aprov: 0, pedido: 1, levantar: 2, ferias: 3, contas: 4 };
  itens.sort((a, b) => (pos[a.cat] - pos[b.cat]) || (a.cat === "ferias" ? a.ordem - b.ordem : a.ordem - b.ordem));
  _filaItens = itens;
  if (!itens.some(i => i.cat === _filaFiltro)) _filaFiltro = "tudo";
  desenharFilaAtencao(_filaFalhas === 4);
  desenharDocsRecentes(docsRecentes, rDocs.status === "rejected");
  // Fase 38: números «Documentos este mês» e «Pedidos pendentes», sem leituras extra
  _kpiDaFila(rDocs.status === "fulfilled" ? docsRecentes : null,
    rSols.status === "fulfilled" ? rSols.value.size : null,
    (rPend.status === "fulfilled" && rPend.value) ? rPend.value.size : (podeAprovar ? null : -1));
  // Fase 37: a coluna lateral carrega uma vez e reaproveita os documentos já lidos
  if (!_latIniciada) { _latIniciada = true; carregarColunaLateral(perfil, rDocs.status === "fulfilled" ? docsRecentes : null); }
}

function desenharFilaAtencao(tudoFalhou) {
  const lista = document.getElementById("fila-lista"), tabs = document.getElementById("fila-tabs"), pe = document.getElementById("fila-pe");
  if (!lista) return;
  if (tudoFalhou) {
    tabs.innerHTML = ""; pe.hidden = true;
    lista.innerHTML = `<li class="fila-estado fila-erro"><p>Não foi possível carregar esta lista. O resto do Dashboard continua a funcionar.</p><button type="button" class="btn-sec" onclick="recarregarFila()">Tentar de novo</button></li>`;
    return;
  }
  const cont = {}; _filaItens.forEach(i => cont[i.cat] = (cont[i.cat] || 0) + 1);
  const cats = Object.keys(_FILA_CAT).filter(c => cont[c]);
  tabs.innerHTML = _filaItens.length ? [["tudo", "Tudo", _filaItens.length], ...cats.map(c => [c, _FILA_CAT[c], cont[c]])].map(([c, t, n]) =>
    `<button type="button" class="fila-tab" data-cat="${c}" aria-pressed="${_filaFiltro === c}">${t}<span>${n}</span></button>`).join("") : "";
  tabs.querySelectorAll(".fila-tab").forEach(b => b.addEventListener("click", () => { _filaFiltro = b.dataset.cat; _filaTodos = false; desenharFilaAtencao(); }));

  const vis = _filaItens.filter(i => _filaFiltro === "tudo" || i.cat === _filaFiltro);
  if (!vis.length) {
    lista.innerHTML = `<li class="fila-estado"><span class="fila-ok">${_FILA_IC.ok}</span><p class="fila-estado-tit">Está tudo em dia. Não há nada à espera de si.</p><a class="bloco-link" href="documentos.html">Ver documentos</a></li>`;
  } else {
    const mostrar = _filaTodos ? vis : vis.slice(0, 8);
    lista.innerHTML = mostrar.map(i => `
      <li class="fila-linha" data-id="${escaparHtml(i.id)}">
        <span class="fila-ic">${_FILA_IC[i.cat]}</span>
        <div class="fila-txt">
          <div class="fila-tit">${escaparHtml(i.titulo)}</div>
          <div class="fila-meta">${escaparHtml(i.meta)}</div>
        </div>
        <div class="fila-dir">
          ${i.chip ? `<span class="chip chip-${i.chip[1]}">${escaparHtml(i.chip[0])}</span>` : ""}
          ${i.accoes.map(a => a.href
            ? `<a class="${a.prim ? "btn-prim" : "btn-sec"}" href="${a.href}">${escaparHtml(a.txt)}</a>`
            : `<button type="button" class="${a.prim ? "btn-prim" : "btn-sec"}" data-levantar="${escaparHtml(a.levantar)}">${escaparHtml(a.txt)}</button>`).join("")}
        </div>
      </li>`).join("");
    lista.querySelectorAll("[data-levantar]").forEach(b => b.addEventListener("click", () => marcarLevantado(b.dataset.levantar, b)));
  }
  const resto = vis.length - (_filaTodos ? vis.length : Math.min(vis.length, 8));
  let peHtml = resto > 0 ? `<button type="button" class="bloco-link" id="fila-ver-mais">Ver mais ${resto}</button>` : "";
  if (_filaFalhas) peHtml += `<span class="fila-aviso-parcial">Parte da lista não carregou. <button type="button" class="bloco-link" onclick="recarregarFila()">Tentar de novo</button></span>`;
  pe.innerHTML = peHtml; pe.hidden = !peHtml;
  document.getElementById("fila-ver-mais")?.addEventListener("click", () => { _filaTodos = true; desenharFilaAtencao(); });
}

async function marcarLevantado(docId, btn) {
  if (btn) { btn.disabled = true; btn.textContent = "A guardar…"; }
  try {
    await updateDoc(doc(db, "documentos", docId), {
      levantamento: { em: serverTimestamp(), por: utilizadorActual?.uid || null, porEmail: utilizadorActual?.email || null }
    });
    const item = _filaItens.find(i => i.id === docId);
    _filaItens = _filaItens.filter(i => i.id !== docId);
    desenharFilaAtencao();
    mostrarNotif("Levantado: " + (item ? item.titulo.replace(/ por levantar$/, "") : "documento") + ".", "sucesso", {
      label: "Desfazer", timeout: 7000,
      fn: async () => {
        try { await updateDoc(doc(db, "documentos", docId), { levantamento: null }); } catch (e) { console.error(e); }
        carregarFilaAtencao(_filaPerfil);
      }
    });
    const linha = document.querySelector(`#docs-rec-corpo tr[data-id="${CSS.escape(docId)}"] .chip`);
    if (linha) { linha.className = "chip chip-ok"; linha.textContent = "Levantado"; }
  } catch (e) {
    console.error("Levantamento:", e);
    if (btn) { btn.disabled = false; btn.textContent = "Levantado"; }
    mostrarNotif("Não foi possível marcar como levantado (sem permissão ou sem ligação).", "erro");
  }
}

function desenharDocsRecentes(docs, falhou) {
  const corpo = document.getElementById("docs-rec-corpo");
  if (!corpo) return;
  if (falhou) { corpo.innerHTML = `<tr><td colspan="5" class="docs-rec-estado">Não foi possível carregar os documentos. <button type="button" class="bloco-link" onclick="recarregarFila()">Tentar de novo</button></td></tr>`; return; }
  const ult = docs.slice().sort((a, b) => (_filaData(b.geradoEm)?.getTime() || 0) - (_filaData(a.geradoEm)?.getTime() || 0)).slice(0, 6);
  if (!ult.length) { corpo.innerHTML = `<tr><td colspan="5" class="docs-rec-estado">Ainda não há documentos nos últimos ${_FILA_DIAS} dias. <a class="bloco-link" href="documentos.html">Gerar documento</a></td></tr>`; return; }
  corpo.innerHTML = ult.map(d => {
    let chip = ["Por levantar", "info"];
    if (d.estado === "rejeitado") chip = ["Rejeitado", "erro"];
    else if (d.estado === "pendente") chip = ["Pendente", "aviso"];
    else if (d.levantamento) chip = ["Levantado", "ok"];
    else if (!_FILA_TIPOS[d.tipo]) chip = ["Emitido", "ok"];
    return `<tr data-id="${escaparHtml(d.id)}">
      <td class="mono">${escaparHtml(_filaRef(d) || "—")}</td>
      <td>${escaparHtml(_FILA_TIPOS[d.tipo] || d.tipo || "Documento")}</td>
      <td>${escaparHtml(d.funcionarioNome || "—")}${d.paraFilho && d.beneficiarioNome ? `<span class="docs-rec-sub">para ${escaparHtml(d.beneficiarioNome)}</span>` : ""}</td>
      <td class="docs-rec-data">${escaparHtml(_filaDataCurta(_filaData(d.geradoEm)))}</td>
      <td><span class="chip chip-${chip[1]}">${chip[0]}</span></td>
    </tr>`;
  }).join("");
}
window.carregarFilaAtencao = carregarFilaAtencao;

// ═════════════════════════════════════════════════════════════
//  Fase 37 — coluna lateral do Dashboard
//  · Equipa hoje — quem está de férias ou ausente hoje (sem motivo)
//  · Agenda — reuniões confirmadas ou remarcadas, de hoje a 7 dias
//  · Actividade — últimos registos da auditoria (admin, director, chefe)
//  · Sessões activas — quem tem sessão aberta (admin, director, chefe)
//  Cada bloco só aparece se a leitura correr bem: um perfil sem permissão
//  não vê um bloco vazio nem uma mensagem de erro.
// ═════════════════════════════════════════════════════════════
let _latIniciada = false;
const _LAT_GESTAO = ["admin", "director", "chefe"];
const _LAT_MAX = 5;

function _latIsoLocal(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function _latDeIso(iso) { const [a, m, d] = String(iso || "").split("-").map(Number); return (a && m && d) ? new Date(a, m - 1, d) : null; }
// Último dia de uma guia de férias: conta «numDias» dias úteis (seg–sex) a partir de dataInicio.
// Não conhece os feriados — o fim pode sair um ou dois dias mais cedo do que o real.
function _latFimFerias(inicioIso, numDias) {
  const d = _latDeIso(inicioIso); const n = Number(numDias) || 0;
  if (!d || n <= 0) return null;
  let conta = 0;
  while (true) { const w = d.getDay(); if (w !== 0 && w !== 6) { conta++; if (conta >= n) break; } d.setDate(d.getDate() + 1); }
  return _latIsoLocal(d);
}
const _LAT_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const _LAT_SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
function _latDiaCurto(iso) {
  const d = _latDeIso(iso); if (!d) return "";
  return d.getDate() + " " + _LAT_MES[d.getMonth()];
}
function _latQuando(iso) {
  const hoje = _filaHoje(), amanha = _latIsoLocal(new Date(Date.now() + 86400000));
  if (iso === hoje) return "Hoje";
  if (iso === amanha) return "Amanhã";
  const d = _latDeIso(iso); if (!d) return "";
  return _LAT_SEM[d.getDay()] + ", " + d.getDate() + " " + _LAT_MES[d.getMonth()];
}
function _latIniciais(nome) {
  const p = String(nome || "?").trim().split(/\s+/);
  return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
function _latMostrar(id, html) {
  const sec = document.getElementById(id), lista = document.getElementById(id + "-lista");
  if (!sec || !lista) return;
  lista.innerHTML = html; sec.hidden = false;
  const lat = document.getElementById("dash-lateral"); if (lat) lat.hidden = false;
}
function _latEsconder(id) { const sec = document.getElementById(id); if (sec) sec.hidden = true; }
function _latVazio(txt) { return `<li class="lat-vazio">${escaparHtml(txt)}</li>`; }
function _latMais(n, txt) { return n > 0 ? `<li class="lat-mais">${escaparHtml("+ " + n + " " + txt)}</li>` : ""; }

async function carregarColunaLateral(perfil, docsJaLidos) {
  const gestao = _LAT_GESTAO.includes(perfil);
  const lat = document.getElementById("dash-lateral");
  if (lat) lat.hidden = false;
  // mostra já os blocos que este perfil vai ver (com a forma a carregar)
  ["lat-equipa"].concat(gestao ? ["lat-agenda", "lat-actividade", "lat-sessoes"] : [])
    .forEach(id => { const el = document.getElementById(id); if (el) el.hidden = false; });
  await Promise.allSettled([
    _latEquipa(docsJaLidos),
    gestao ? _latAgenda() : null,
    gestao ? _latActividade() : null,
    gestao ? carregarSessoesActivas() : null   // a mesma leitura serve a secção «Acessos» e este bloco
  ]);
  // se nenhum bloco ficou visível, a coluna desaparece e o principal ocupa a largura toda
  if (lat && ![...lat.querySelectorAll(".lat-bloco")].some(b => !b.hidden)) lat.hidden = true;
}

async function _latEquipa(docsJaLidos) {
  const hoje = _filaHoje();
  const fora = new Map();   // chave: nome do funcionário → { nome, estado, ate }
  const juntar = (nome, estado, ate) => {
    if (!nome) return;
    const k = nome.trim().toLowerCase(), ant = fora.get(k);
    if (!ant || (ate && (!ant.ate || ate > ant.ate))) fora.set(k, { nome: nome.trim(), estado, ate });
  };
  let leu = false;
  // 1) registos do módulo Férias/Ausências, aprovados, que cobrem hoje
  try {
    const snap = await getDocs(query(collection(db, "ferias_ausencias"), where("dataFim", ">=", hoje)));
    leu = true;
    snap.forEach(s => {
      const r = s.data();
      if (r.estado !== "aprovado" || !r.dataInicio || r.dataInicio > hoje) return;
      const ferias = String(r.tipo || "").toLowerCase().startsWith("feria") || String(r.tipo || "").toLowerCase().startsWith("féria");
      juntar(r.funcionarioNome, ferias ? "Férias" : "Ausente", r.dataFim);
    });
  } catch (e) { console.warn("Equipa hoje (férias/ausências):", e); }
  // 2) guias de férias emitidas (já lidas pela fila — sem leituras extra)
  if (Array.isArray(docsJaLidos)) {
    leu = true;
    docsJaLidos.forEach(d => {
      if (d.tipo !== "guia-ferias" || d.estado === "rejeitado" || d.estado === "pendente" || !d.dataInicio || d.dataInicio > hoje) return;
      const fim = _latFimFerias(d.dataInicio, d.numDias);
      if (fim && fim >= hoje) juntar(d.funcionarioNome, "Férias", fim);
    });
  }
  if (!leu) { _latEsconder("lat-equipa"); return; }
  const lista = [...fora.values()].sort((a, b) => (a.ate || "").localeCompare(b.ate || "") || a.nome.localeCompare(b.nome, "pt"));
  if (!lista.length) { _latMostrar("lat-equipa", _latVazio("Ninguém de férias nem ausente hoje.")); return; }
  const tit = document.getElementById("lat-equipa-tit");
  if (tit) tit.innerHTML = `Equipa hoje <span class="lat-conta">${lista.length} fora</span>`;
  _latMostrar("lat-equipa", lista.slice(0, _LAT_MAX).map(f => `<li class="lat-linha">
      <span class="lat-av" aria-hidden="true">${escaparHtml(_latIniciais(f.nome))}</span>
      <div class="lat-txt"><div class="lat-tit">${escaparHtml(f.nome)}</div>${f.ate ? `<div class="lat-meta">até ${escaparHtml(_latDiaCurto(f.ate))}</div>` : ""}</div>
      <span class="chip ${f.estado === "Férias" ? "chip-info" : "chip-aviso"}">${f.estado}</span>
    </li>`).join("") + _latMais(lista.length - _LAT_MAX, "na lista de férias e ausências"));
}

async function _latAgenda() {
  try {
    const snap = await getDocs(query(collection(db, "reunioes"), where("estado", "in", ["confirmada", "remarcada"])));
    const hoje = _filaHoje(), ate = _latIsoLocal(new Date(Date.now() + 7 * 86400000));
    const per = { manha: "Manhã", tarde: "Tarde", qualquer: "Qualquer hora" };
    const itens = [];
    snap.forEach(s => {
      const r = s.data();
      const data = r.estado === "remarcada" ? (r.dataSugerida || r.dataPreferida) : r.dataPreferida;
      if (!data || data < hoje || data > ate) return;
      itens.push({ data, r });
    });
    itens.sort((a, b) => a.data.localeCompare(b.data) || String(a.r.periodo || "").localeCompare(String(b.r.periodo || "")));
    if (!itens.length) { _latMostrar("lat-agenda", _latVazio("Sem reuniões marcadas para os próximos 7 dias.")); return; }
    _latMostrar("lat-agenda", itens.slice(0, _LAT_MAX).map(({ data, r }) => {
      const quando = [_latQuando(data), per[r.periodo] || ""].filter(Boolean).join(" · ");
      const com = [r.funcionarioNome, r.destinatarioNome ? "com " + r.destinatarioNome : ""].filter(Boolean).join(" · ");
      return `<li class="lat-linha">
        <div class="lat-data${data === hoje ? " hoje" : ""}" aria-hidden="true"><b>${escaparHtml(String(_latDeIso(data).getDate()))}</b><span>${_LAT_MES[_latDeIso(data).getMonth()]}</span></div>
        <div class="lat-txt"><div class="lat-tit">${escaparHtml(r.assunto || "Reunião")}</div><div class="lat-meta">${escaparHtml(quando)}${r.local ? " · " + escaparHtml(r.local) : ""}</div>${com ? `<div class="lat-meta">${escaparHtml(com)}</div>` : ""}</div>
        ${r.estado === "remarcada" ? '<span class="chip chip-aviso">Remarcada</span>' : ""}
      </li>`;
    }).join("") + _latMais(itens.length - _LAT_MAX, "na Secretaria"));
  } catch (e) { console.warn("Agenda:", e); _latEsconder("lat-agenda"); }
}

async function _latActividade() {
  try {
    const snap = await getDocs(query(collection(db, "auditoria"), orderBy("timestamp", "desc"), limit(_LAT_MAX)));
    if (snap.empty) { _latMostrar("lat-actividade", _latVazio("Ainda não há actividade registada.")); return; }
    _latMostrar("lat-actividade", snap.docs.map(s => {
      const a = s.data(), quem = a.nomeUtilizador || a.emailUtilizador || "—";
      const o_que = a.accao || a.acao || "Acção registada";
      return `<li class="lat-linha">
        <span class="lat-av" aria-hidden="true">${escaparHtml(_latIniciais(quem))}</span>
        <div class="lat-txt"><div class="lat-tit"><b>${escaparHtml(String(quem).split(/\s+/)[0])}</b> · ${escaparHtml(o_que)}</div><div class="lat-meta">${escaparHtml(_filaHa(_filaData(a.timestamp)) || "")}</div></div>
      </li>`;
    }).join(""));
  } catch (e) { console.warn("Actividade:", e); _latEsconder("lat-actividade"); }
}

// Chamado por carregarSessoesActivas com o resultado da mesma leitura
function desenharSessoesLateral(snap) {
  if (!document.getElementById("lat-sessoes")) return;
  if (!snap) { _latEsconder("lat-sessoes"); return; }
  const us = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (_filaData(b.ultimoAcesso)?.getTime() || 0) - (_filaData(a.ultimoAcesso)?.getTime() || 0));
  if (!us.length) { _latMostrar("lat-sessoes", _latVazio("Ninguém com sessão aberta.")); return; }
  const tit = document.getElementById("lat-sessoes-tit");
  if (tit) tit.innerHTML = `Sessões activas <span class="lat-conta">${us.length}</span>`;
  _latMostrar("lat-sessoes", us.slice(0, _LAT_MAX).map(u => {
    const nome = u.nome || u.email || "—", eu = u.id === utilizadorActual?.uid;
    const disp = u.dispositivo ? (String(u.dispositivo).includes("Mobile") ? "telemóvel" : "computador") : "";
    return `<li class="lat-linha">
      <span class="lat-av lat-av-on" aria-hidden="true">${escaparHtml(_latIniciais(nome))}</span>
      <div class="lat-txt"><div class="lat-tit">${escaparHtml(nome)}${eu ? ' <span class="lat-eu">(você)</span>' : ""}</div><div class="lat-meta">${escaparHtml([_filaHa(_filaData(u.ultimoAcesso)), disp, etiquetasPerfil[u.perfil] || u.perfil].filter(Boolean).join(" · "))}</div></div>
    </li>`;
  }).join("") + _latMais(us.length - _LAT_MAX, "em Acessos"));
}
window.recarregarFila = () => carregarFilaAtencao(_filaPerfil);

// ══════════════════════════════════════════════════════════
//  Fase 35 — botão «Novo» (barra de topo)
// ══════════════════════════════════════════════════════════
const _NOVO_IC = {
  pessoa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  doc:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>',
  cal:    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>',
  chave:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/></svg>'
};
function construirMenuNovo(roles, pode) {
  const wrap = document.getElementById("novo-wrap");
  const menu = document.getElementById("novo-menu");
  if (!wrap || !menu) return;
  const itens = [];
  if (pode("cadastro")) itens.push({ href: "cadastro.html?novo=1", ic: _NOVO_IC.pessoa, txt: "Funcionário" });
  if (pode("portal")) {
    itens.push({ href: "documentos.html?novo=guia-medica",        ic: _NOVO_IC.doc, txt: "Guia médica" });
    itens.push({ href: "documentos.html?novo=guia-ferias",        ic: _NOVO_IC.cal, txt: "Guia de férias" });
    itens.push({ href: "documentos.html?novo=declaracao-servico", ic: _NOVO_IC.doc, txt: "Declaração de adiantamento" });
  }
  if (roles.includes("admin")) itens.push({ accao: "utilizador", ic: _NOVO_IC.chave, txt: "Utilizador do sistema", sep: true });
  if (!itens.length) { wrap.hidden = true; return; }
  menu.innerHTML = itens.map(it =>
    (it.sep ? '<div class="novo-menu-sep" role="separator"></div>' : "") +
    (it.href
      ? `<a role="menuitem" href="${it.href}" class="novo-menu-item">${it.ic}<span>${it.txt}</span></a>`
      : `<button type="button" role="menuitem" class="novo-menu-item" data-accao="${it.accao}">${it.ic}<span>${it.txt}</span></button>`)
  ).join("");
  menu.querySelector('[data-accao="utilizador"]')?.addEventListener("click", () => { fecharMenuNovo(); mostrarSecção("utilizadores"); });
  wrap.hidden = false;
}
function fecharMenuNovo(devolverFoco) {
  const menu = document.getElementById("novo-menu"), btn = document.getElementById("btn-novo");
  if (!menu || menu.hidden) return;
  menu.hidden = true; btn?.setAttribute("aria-expanded", "false");
  if (devolverFoco) btn?.focus();
}
window.alternarMenuNovo = function(ev) {
  ev?.stopPropagation();
  const menu = document.getElementById("novo-menu"), btn = document.getElementById("btn-novo");
  if (!menu) return;
  if (!menu.hidden) { fecharMenuNovo(); return; }
  menu.hidden = false; btn?.setAttribute("aria-expanded", "true");
  menu.querySelector(".novo-menu-item")?.focus();
};
document.addEventListener("click", (e) => { if (!e.target.closest?.("#novo-wrap")) fecharMenuNovo(); });
document.addEventListener("keydown", (e) => {
  const menu = document.getElementById("novo-menu");
  if (!menu || menu.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); fecharMenuNovo(true); return; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const itens = [...menu.querySelectorAll(".novo-menu-item")];
    const i = itens.indexOf(document.activeElement);
    const n = e.key === "ArrowDown" ? (i + 1) % itens.length : (i - 1 + itens.length) % itens.length;
    itens[n]?.focus();
  }
});

function fmtData(d){if(!d)return"—";return d.toLocaleDateString("pt-AO",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});}
function actualizarDataHora(){
  // Fase 35: «sábado, 26 de Dezembro» na linha discreta por baixo do título
  const el = document.getElementById("data-hora-actual"); if (!el) return;
  const a = new Date();
  const dia = a.toLocaleDateString("pt-PT", { weekday: "long" });
  const mes = a.toLocaleDateString("pt-PT", { month: "long" });
  el.textContent = `${dia}, ${a.getDate()} de ${mes.charAt(0).toUpperCase() + mes.slice(1)}`;
}

// ══════════════════════════════════════════════════════════
//  PESQUISA — Fase 18 (09/12/2026)
//  • Lê funcionários e unidades UMA vez por sessão (na primeira abertura) e
//    procura no próprio computador: instantâneo e sem leituras por tecla.
//  • Documentos: só por código de verificação (1 leitura, colecção pública
//    «verificacoes») ou por número de guia «45/2026» (1 consulta).
//  • Ignora acentos e maiúsculas; várias palavras; nomes que começam primeiro.
//  • Cada resultado leva a algum lado (ficha, página, verificação).
//  • Só mostra o que o perfil pode abrir.
// ══════════════════════════════════════════════════════════

// Fase 19: perfis lidos da lista única de páginas (sigdoc-nav.js)
const _psNav = (id, alt) => (window.SIGDOC_NAV && SIGDOC_NAV.perfisDe(id)) || alt;
const PS_PERFIS_CADASTRO = _psNav("cadastro", ["admin","director","chefe","tecnico","secretaria"]);
const PS_PERFIS_UNIDADES = ["admin","director","chefe","chefe_unidade","tecnico","secretaria"];
const PS_PERFIS_DOCS     = _psNav("portal", ["admin","director","chefe","tecnico"]);
const PS_RECENTES = "sigdoc.pesquisa.recentes";
const PS_ALFA_COD = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/;

// Páginas e acções (mesmos perfis do menu lateral)
const PS_PAGINAS = [
  { n:"cadastro", t:"Novo funcionário",       s:"Cadastro · registar um funcionário", k:"novo registo cadastrar adicionar funcionario", ic:"utilizador", href:"cadastro.html", p:PS_PERFIS_CADASTRO },
  { n:"cadastro", t:"Cadastro de funcionários", s:"Lista, fichas e edição",          k:"cadastro funcionarios lista pessoal", ic:"pessoas", href:"cadastro.html", p:PS_PERFIS_CADASTRO },
  { n:"portal", t:"Gerar documento",        s:"Guia de férias, guia médica, declaração", k:"documentos guia ferias medica declaracao oficio gerar emitir", ic:"documento", href:"documentos.html", p:["admin","director","chefe","tecnico","chefe_unidade","secretaria"] },
  { n:"aprovacoes", t:"Aprovações",             s:"Pedidos à espera de decisão",        k:"aprovacoes aprovar pendentes pedidos", ic:"verificar", href:"aprovacao.html", p:["admin","director","chefe"] },
  { n:"unidades", t:"Unidades sanitárias",    s:"Directório e fichas das unidades",   k:"unidades sanitarias centros postos hospital", ic:"unidade", href:"unidades.html", p:PS_PERFIS_UNIDADES },
  { n:"ferias", t:"Férias e ausências",     s:"Mapa e plano de férias",             k:"ferias ausencias licencas mapa plano", ic:"ferias", href:"ferias.html", p:["admin","director","chefe","tecnico","chefe_unidade","secretaria"] },
  { n:"estatisticas", t:"Estatísticas",           s:"Indicadores de pessoal",             k:"estatisticas indicadores graficos", ic:"grafico", href:"estatisticas.html", p:["admin","director","chefe","tecnico"] },
  { n:"relatorios", t:"Relatórios",             s:"Relatórios e mapas para exportar",   k:"relatorios mapas exportar pdf excel efectividade", ic:"prancheta", href:"relatorios.html", p:["admin","director","chefe","tecnico"] },
  { n:"auditoria", t:"Auditoria",              s:"Registo de actividade",              k:"auditoria registo actividade historico", ic:"pesquisa", href:"auditoria.html", p:["admin","director","chefe"] },
  { n:"painel", t:"Painel RH",              s:"Visão de gestão de recursos humanos", k:"painel rh gestao", ic:"grafico", href:"painel.html", p:["admin","director"] },
  { n:"utilizadores", t:"Utilizadores",           s:"Contas de acesso ao SIGDOC",         k:"utilizadores contas acesso perfis", ic:"pessoas", sec:"utilizadores", p:["admin","tecnico"] },
  { t:"Acessos recentes",       s:"Quem entrou e saiu",                 k:"acessos sessoes entradas saidas", ic:"calendario", sec:"sessoes", p:["admin"] },
  { n:"secretaria", t:"Secretaria",             s:"Pedidos e reuniões",                 k:"secretaria pedidos reunioes mensagens", ic:"mensagem", sec:"secretaria", p:["admin","tecnico","secretaria"] },
  { n:"codigos", t:"Códigos de activação",   s:"Portal do Funcionário",              k:"codigos activacao portal contas", ic:"chave", href:"codigos-activacao.html", p:["admin"] },
  { t:"Verificar documento",    s:"Confirmar um documento pelo código", k:"verificar autenticidade qr codigo", ic:"verificar", href:"verificar.html", p:null },
  { n:"portalfunc", t:"Portal do Funcionário",  s:"Abre noutro separador",              k:"portal funcionario", ic:"casa", href:"portal.html", novo:true, p:null }
];

let _ps = { func: null, unid: null, carregando: null, itens: [], foco: -1, timerDoc: null, ultimo: "" };

function psNorm(v) {
  return String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
function psPode(perfis) { return !perfis || _exigirPerfil(perfis); }
function psPerfisPag(p) { return (p.n && window.SIGDOC_NAV && SIGDOC_NAV.perfisDe(p.n)) || p.p; }

async function psCarregarDados() {
  if (_ps.carregando) return _ps.carregando;
  _ps.carregando = (async () => {
    const tarefas = [];
    if (psPode(PS_PERFIS_CADASTRO)) {
      const recente = _ultimoSnapFuncionarios && (Date.now() - _ultimoSnapFuncionarios.em < 10 * 60 * 1000);
      tarefas.push((recente ? Promise.resolve(_ultimoSnapFuncionarios.snap) : lerColeccaoPartilhada("funcionarios")).then(s => {
        _ps.func = [];
        s.forEach(d => {
          const f = d.data();
          const nome = f.nome || f.nomeCompleto || "";
          _ps.func.push({ id: d.id, nome, numero: f.numero || "", bi: f.bi || "", categoria: f.categoria || "", unidade: f.unidade || "", estado: f.estado || "",
            n: psNorm(nome), chave: psNorm([nome, f.numero, f.bi, f.categoria, f.unidade, f.email].join(" ")) });
        });
      }).catch(e => { console.warn("Pesquisa (funcionários):", e); _ps.func = []; }));
    } else _ps.func = [];
    if (psPode(PS_PERFIS_UNIDADES)) {
      tarefas.push(getDocs(collection(db, "unidades")).then(s => {
        _ps.unid = [];
        s.forEach(d => {
          const u = d.data(); if (u.activa === false) return;
          const nome = u.nome || d.id;
          const loc = u.localizacao || {};
          _ps.unid.push({ id: d.id, nome, tipo: u.tipo || "", bairro: loc.bairro || "", n: psNorm(nome),
            chave: psNorm([nome, u.nomeAbreviado, u.codigo, loc.bairro, loc.comuna, u.responsavel?.nome].join(" ")) });
        });
      }).catch(e => { console.warn("Pesquisa (unidades):", e); _ps.unid = []; }));
    } else _ps.unid = [];
    await Promise.all(tarefas);
  })();
  return _ps.carregando;
}

// Pontuação: todas as palavras têm de aparecer; nome a começar pelo termo vale mais
function psPontuar(item, palavras, frase) {
  for (const p of palavras) if (!item.chave.includes(p)) return 0;
  let pts = 1;
  if (item.n.startsWith(frase)) pts += 6;
  else if (item.n.split(" ").some(w => w.startsWith(palavras[0]))) pts += 3;
  if (item.n.includes(frase)) pts += 2;
  return pts;
}
function psProcurar(lista, palavras, frase, max) {
  return (lista || []).map(i => ({ i, p: psPontuar(i, palavras, frase) })).filter(x => x.p > 0)
    .sort((a, b) => b.p - a.p || a.i.nome.localeCompare(b.i.nome, "pt")).slice(0, max).map(x => x.i);
}

function psDestacar(texto, palavras) {
  const t = String(texto ?? "");
  if (!palavras.length) return escaparHtml(t);
  const base = psNorm(t), marcas = new Array(t.length).fill(false);
  // psNorm preserva o comprimento para letras latinas com acento (NFD + remoção de marcas)
  if (base.length === t.length) {
    for (const p of palavras) { let i = base.indexOf(p); while (i >= 0 && p) { for (let k = i; k < i + p.length; k++) marcas[k] = true; i = base.indexOf(p, i + p.length); } }
  }
  let out = "", dentro = false;
  for (let k = 0; k < t.length; k++) {
    if (marcas[k] && !dentro) { out += "<mark>"; dentro = true; }
    if (!marcas[k] && dentro) { out += "</mark>"; dentro = false; }
    out += escaparHtml(t[k]);
  }
  return out + (dentro ? "</mark>" : "");
}

function psIc(nome) { return `<span class="ps-ic"><i class=sgi-${nome} aria-hidden=true></i></span>`; }

// ── Recentes ──
function psRecentes() { try { return JSON.parse(sessionStorage.getItem(PS_RECENTES) || "[]"); } catch (_) { return []; } }
function psGuardarRecente(it) {
  try {
    const r = psRecentes().filter(x => x.chave !== it.chave);
    r.unshift({ chave: it.chave, t: it.t, s: it.s, ic: it.ic, href: it.href || "", sec: it.sec || "", novo: !!it.novo });
    sessionStorage.setItem(PS_RECENTES, JSON.stringify(r.slice(0, 5)));
  } catch (_) {}
}
window.limparRecentesPesquisa = function () { try { sessionStorage.removeItem(PS_RECENTES); } catch (_) {} psRender(""); document.getElementById("sp-input").focus(); };

// ── Abrir / fechar ──
window.abrirPesquisa = function () {
  const ov = document.getElementById("sp-overlay");
  ov.classList.add("activo");
  document.body.style.overflow = "hidden";
  const inp = document.getElementById("sp-input");
  inp.value = ""; inp.focus();
  psRender("");
  psCarregarDados().then(() => { if (ov.classList.contains("activo")) psRender(inp.value); });
};
window.fecharPesquisa = function () {
  document.getElementById("sp-overlay").classList.remove("activo");
  document.body.style.overflow = "";
};
document.addEventListener("keydown", e => {
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  const aEscrever = ["INPUT","TEXTAREA","SELECT"].includes(tag) || document.activeElement?.isContentEditable;
  if ((e.key === "/" && !aEscrever) || ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K"))) {
    if (!utilizadorActual) return;
    e.preventDefault(); abrirPesquisa();
  }
  if (e.key === "Escape" && document.getElementById("sp-overlay")?.classList.contains("activo")) fecharPesquisa();
});

window.pesquisarGlobal = function (termo) { psRender(termo); };

// ── Desenho dos resultados ──
function psGrupo(titulo, itensHtml, extra) {
  return `<div class="ps-grupo" role="presentation"><div class="ps-grupo-tit">${titulo}${extra || ""}</div>${itensHtml}</div>`;
}
function psLinha(it, palavras, idx) {
  const acc = it.accao ? `<button type="button" class="ps-accao" tabindex="-1" data-ps-accao="${idx}">${escaparHtml(it.accao.t)}</button>` : "";
  const est = it.estado ? `<span class="ps-estado ${it.estadoCls || ""}">${escaparHtml(it.estado)}</span>` : "";
  return `<div class="ps-item" role="option" id="ps-op-${idx}" aria-selected="false" data-ps="${idx}">
    ${psIc(it.ic)}
    <span class="ps-txt"><span class="ps-t">${psDestacar(it.t, palavras)}</span>${it.s ? `<span class="ps-s">${psDestacar(it.s, palavras)}</span>` : ""}</span>
    ${est}${acc}
  </div>`;
}

function psRender(termo) {
  const el = document.getElementById("sp-resultados");
  const frase = psNorm(termo);
  const palavras = frase.split(/\s+/).filter(Boolean);
  _ps.itens = []; _ps.foco = -1; _ps.ultimo = frase;
  const add = it => { _ps.itens.push(it); return psLinha(it, palavras, _ps.itens.length - 1); };
  let html = "";

  if (!frase) {
    const rec = psRecentes();
    if (rec.length) html += psGrupo("Abertos recentemente", rec.map(r => add({ ...r })).join(""),
      `<button type="button" class="ps-limpar" onclick="limparRecentesPesquisa()">Limpar</button>`);
    const atalhos = PS_PAGINAS.filter(p => psPode(psPerfisPag(p))).slice(0, 6);
    html += psGrupo("Ir para", atalhos.map(p => add({ chave: "p:" + p.t, t: p.t, s: p.s, ic: p.ic, href: p.href, sec: p.sec, novo: p.novo })).join(""));
    html += `<p class="ps-dica">Escreva um nome, um N.º de agente, uma unidade ou uma página. Para um documento, escreva o código de verificação (ex.: <span class="ps-mono">K7MQ3-XPA2B</span>) ou o número da guia (ex.: <span class="ps-mono">45/2026</span>).</p>`;
    el.innerHTML = html; psAtivarAria(); return;
  }

  // Documentos: código de verificação ou número de guia
  const codigo = String(termo).toUpperCase().replace(/[^0-9A-Z]/g, "");
  const guia = String(termo).trim().match(/^(\d{1,5})\s*\/\s*(\d{4})$/);
  const ehCodigo = PS_ALFA_COD.test(codigo);
  if (ehCodigo || guia) {
    html += psGrupo("Documento", `<div class="ps-doc" id="ps-doc"><span class="ps-roda" aria-hidden="true"></span> A procurar o documento…</div>`);
    clearTimeout(_ps.timerDoc);
    _ps.timerDoc = setTimeout(() => psProcurarDocumento(ehCodigo ? codigo : null, guia), 250);
  }

  if (_ps.func === null || _ps.unid === null) {
    html += `<div class="ps-carregando"><span class="ps-roda" aria-hidden="true"></span> A preparar a pesquisa…</div>`;
  } else {
    const fs = psProcurar(_ps.func, palavras, frase, 6);
    if (fs.length) html += psGrupo("Funcionários", fs.map(f => add({
      chave: "f:" + f.id, t: f.nome || "(sem nome)", ic: "utilizador",
      s: [f.categoria, f.unidade, f.numero ? "N.º " + f.numero : ""].filter(Boolean).join(" · "),
      estado: f.estado && f.estado !== "activo" ? f.estado : "", estadoCls: "ps-estado-neutro",
      href: "cadastro.html?abrir=" + encodeURIComponent(f.id),
      accao: psPode(PS_PERFIS_DOCS) ? { t: "Gerar documento", href: "documentos.html?origem=pesquisa&func=" + encodeURIComponent(f.id) + "&nome=" + encodeURIComponent(f.nome) } : null
    })).join(""));
    const us = psProcurar(_ps.unid, palavras, frase, 5);
    if (us.length) html += psGrupo("Unidades", us.map(u => add({
      chave: "u:" + u.id, t: u.nome, ic: "unidade", s: [u.bairro].filter(Boolean).join(" · ") || "Unidade sanitária",
      href: "ficha-unidade.html?id=" + encodeURIComponent(u.id)
    })).join(""));
  }
  const ps = PS_PAGINAS.filter(p => psPode(psPerfisPag(p))).map(p => ({ p, n: psNorm(p.t), k: psNorm(p.t + " " + p.k) }))
    .filter(x => palavras.every(w => x.k.includes(w))).sort((a, b) => (b.n.startsWith(frase) ? 1 : 0) - (a.n.startsWith(frase) ? 1 : 0)).slice(0, 5);
  if (ps.length) html += psGrupo("Páginas e acções", ps.map(({ p }) => add({ chave: "p:" + p.t, t: p.t, s: p.s, ic: p.ic, href: p.href, sec: p.sec, novo: p.novo })).join(""));

  if (!_ps.itens.length && !(ehCodigo || guia) && _ps.func !== null) {
    html += `<div class="ps-vazio"><b>Nada encontrado para «${escaparHtml(termo)}».</b><span>Experimente parte do nome, o N.º de agente ou o nome da unidade.${psPode(PS_PERFIS_CADASTRO) ? " Se a pessoa ainda não estiver registada, use «Novo funcionário»." : ""}</span></div>`;
  }
  el.innerHTML = html; psAtivarAria();
}

async function psProcurarDocumento(codigo, guia) {
  const alvo = () => document.getElementById("ps-doc");
  const termoAntes = _ps.ultimo;
  const mostrar = (htmlDoc) => { if (_ps.ultimo === termoAntes && alvo()) alvo().outerHTML = htmlDoc; psAtivarAria(); };
  const linhaDoc = (it) => { _ps.itens.push(it); return psLinha(it, [], _ps.itens.length - 1); };
  try {
    if (codigo) {
      const s = await getDoc(doc(db, "verificacoes", codigo));
      if (!s.exists()) return mostrar(`<div class="ps-doc ps-doc-falha">Não existe nenhum documento com o código <span class="ps-mono">${escaparHtml(codigo.slice(0,5) + "-" + codigo.slice(5))}</span>. Confira as letras e os algarismos.</div>`);
      const v = s.data();
      return mostrar(linhaDoc({ chave: "v:" + codigo, ic: "verificar", t: (v.tipoNome || "Documento") + (v.numero ? " n.º " + v.numero : ""),
        s: [v.funcionario, v.dataEmissao, "código " + codigo.slice(0,5) + "-" + codigo.slice(5)].filter(Boolean).join(" · "),
        estado: v.anulado ? "Anulado" : "Autêntico", estadoCls: v.anulado ? "ps-estado-critico" : "ps-estado-ok",
        href: "verificar.html?c=" + codigo }));
    }
    if (!psPode(PS_PERFIS_DOCS)) return mostrar(`<div class="ps-doc ps-doc-falha">O seu perfil não pode consultar documentos pelo número.</div>`);
    const [, num, ano] = guia;
    let snap = await getDocs(query(collection(db, "documentos"), where("numGuia", "==", num)));
    if (snap.empty && /^\d+$/.test(num)) snap = await getDocs(query(collection(db, "documentos"), where("numGuia", "==", Number(num))));
    const docs = []; snap.forEach(d => { const x = d.data(); if (!x.anoGuia || String(x.anoGuia) === ano) docs.push(x); });
    if (!docs.length) return mostrar(`<div class="ps-doc ps-doc-falha">Não encontrei nenhuma guia n.º ${escaparHtml(num + "/" + ano)}.</div>`);
    const nomes = { "guia-ferias":"Guia de Férias", "guia-medica":"Guia Médica", "declaracao-servico":"Declaração de Adiantamento Salarial", "oficio":"Ofício" };
    mostrar(docs.slice(0, 3).map(x => linhaDoc({ chave: "g:" + (x.codigoVerificacao || num + "/" + ano + x.funcionarioNome), ic: "documento",
      t: (nomes[x.tipo] || "Documento") + " n.º " + num + "/" + ano, s: [x.funcionarioNome, x.dataEmissao].filter(Boolean).join(" · "),
      href: x.codigoVerificacao ? "verificar.html?c=" + x.codigoVerificacao : "documentos.html" })).join(""));
  } catch (e) {
    console.warn("Pesquisa (documento):", e);
    mostrar(`<div class="ps-doc ps-doc-falha">Não foi possível procurar o documento. Verifique a ligação.</div>`);
  }
}

function psAtivarAria() {
  const inp = document.getElementById("sp-input");
  inp.setAttribute("aria-expanded", _ps.itens.length ? "true" : "false");
  inp.removeAttribute("aria-activedescendant");
}
function psFocar(i) {
  const els = document.querySelectorAll("#sp-resultados [data-ps]");
  if (!els.length) return;
  _ps.foco = Math.max(0, Math.min(i, els.length - 1));
  els.forEach((el, k) => { const on = k === _ps.foco; el.classList.toggle("foco", on); el.setAttribute("aria-selected", on ? "true" : "false"); });
  const alvo = els[_ps.foco];
  document.getElementById("sp-input").setAttribute("aria-activedescendant", alvo.id);
  alvo.scrollIntoView({ block: "nearest" });
}
function psAbrir(it, viaAccao) {
  if (!it) return;
  const destino = viaAccao && it.accao ? it.accao : it;
  psGuardarRecente(it);
  fecharPesquisa();
  if (destino.sec) { mostrarSecção(destino.sec); return; }
  if (destino.novo) { window.open(destino.href, "_blank", "noopener"); return; }
  window.location.href = destino.href;
}

window.navegarResultados = function (e) {
  if (e.key === "ArrowDown") { e.preventDefault(); psFocar(_ps.foco + 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); psFocar(_ps.foco - 1); }
  else if (e.key === "Enter") {
    e.preventDefault();
    const idx = _ps.foco >= 0 ? _ps.foco : 0;
    const el = document.querySelectorAll("#sp-resultados [data-ps]")[idx];
    if (el) psAbrir(_ps.itens[+el.dataset.ps], e.ctrlKey || e.metaKey);
  }
};
document.addEventListener("click", e => {
  const box = e.target.closest("#sp-resultados"); if (!box) return;
  const acc = e.target.closest("[data-ps-accao]");
  if (acc) { e.stopPropagation(); psAbrir(_ps.itens[+acc.dataset.psAccao], true); return; }
  const it = e.target.closest("[data-ps]");
  if (it) psAbrir(_ps.itens[+it.dataset.ps], false);
});


// ══════════════════════════════════════════════════════════
//  SECRETARIA — pedidos e reuniões
// ══════════════════════════════════════════════════════════

const BADGE_PEDIDO = {
  novo:       '<span class="badge-sec-novo">Novo</span>',
  em_analise: '<span class="badge-sec-analise">Em análise</span>',
  respondido: '<span class="badge-sec-resp">Respondido</span>',
  fechado:    '<span class="badge-sec-fechado">Fechado</span>'
};
const BADGE_REUNIAO = {
  pendente:   '<span class="badge-sec-pend">Pendente</span>',
  confirmada: '<span class="badge-sec-conf">Confirmada</span>',
  recusada:   '<span class="badge-sec-rec">Recusada</span>',
  remarcada:  '<span class="badge-sec-remapc">Remarcada</span>',
  realizada:  '<span class="badge-sec-fechado">✔ Realizada</span>'
};
const ASSUNTOS_SEC = {
  'ferias-licencas':'Férias e Licenças','abonos-salarios':'Abonos e Salários',
  'documentacao':'Documentação Pessoal','transferencias':'Transferências',
  'escalas':'Escalas de Serviço','outro':'Outro'
};
const DEST_REUNIAO = {
  'director':   'Director Municipal de Saúde',
  'chefe-sperh':'Chefe da Secção de Planeamento, Estatística e RH',
  'chefe-sp':   'Chefe da Secção de Saúde Pública',
  'chefe-is':   'Chefe da Secção de Inspecção Sanitária',
  'chefe-lhm':  'Chefe da Secção de Logística Hospitalar e Medicamentos'
};

// ── helpers de filtro de data ──
function _dentroDoIntervalo(ts, de, ate) {
  if (!ts?.toDate) return true;
  const d = ts.toDate();
  if (de  && d < new Date(de))  return false;
  if (ate && d > new Date(ate + 'T23:59:59')) return false;
  return true;
}

window.limparFiltrosPedidos = function() {
  document.getElementById('filtro-estado-pedidos').value = '';
  document.getElementById('filtro-data-de-pedidos').value  = '';
  document.getElementById('filtro-data-ate-pedidos').value = '';
  carregarPedidosSecretaria();
};
window.limparFiltrosReunioes = function() {
  document.getElementById('filtro-estado-reunioes').value = '';
  document.getElementById('filtro-data-de-reunioes').value  = '';
  document.getElementById('filtro-data-ate-reunioes').value = '';
  carregarReunioesSecretaria();
};

// ── Agendamentos de Reunião ─────────────────────────────────
window.carregarReunioesSecretaria = async function() {
  const el = document.getElementById('lista-reunioes-secretaria');
  const ctr = document.getElementById('sec-reunioes-contador');
  if (!el) return;
  el.innerHTML = '<div class="vazio-estado"><div class="icone"><i class=sgi-calendario aria-hidden=true></i></div><p><i class=sgi-pendente aria-hidden=true></i> A carregar…</p></div>';

  try {
    const filtroEstado = document.getElementById('filtro-estado-reunioes')?.value || '';
    const filtroDe     = document.getElementById('filtro-data-de-reunioes')?.value  || '';
    const filtroAte    = document.getElementById('filtro-data-ate-reunioes')?.value || '';

    const snap = await getDocs(query(collection(db,'reunioes'), orderBy('criadoEm','desc')));
    let docs = snap.docs.map(d => ({id:d.id, ...d.data()}));

    if (filtroEstado) docs = docs.filter(r => r.estado === filtroEstado);
    if (filtroDe)     docs = docs.filter(r => { const d = r.dataPreferida; return d && d >= filtroDe; });
    if (filtroAte)    docs = docs.filter(r => { const d = r.dataPreferida; return d && d <= filtroAte; });

    if (ctr) ctr.textContent = docs.length > 0 ? `${docs.length} agendamento${docs.length!==1?'s':''}` : '0';

    if (docs.length === 0) {
      const temFiltros = filtroEstado || filtroDe || filtroAte;
      if (temFiltros) {
        el.innerHTML = `<div class="vazio-estado-filtros">
          <div class="icone"><i class=sgi-calendario aria-hidden=true></i></div>
          <p>Nenhum agendamento com este estado ou período.</p>
          <button class="btn-limpar-filtros" onclick="limparFiltrosReunioes()">✕ Limpar filtros</button>
        </div>`;
      } else {
        el.innerHTML = `<div class="vazio-estado-verde">
          <div class="icone"><i class=sgi-calendario aria-hidden=true></i></div>
          <p>Tudo em dia!</p>
          <div class="sub">Sem reuniões pendentes por agora.</div>
        </div>`;
      }
      return;
    }

    const corEstado = { pendente:'#B45309', confirmada:'#067647', recusada:'#B42318', remarcada:'#1D4ED8', realizada:'#5B6660' };
    const labelEstado = { pendente:'Pendente', confirmada:'Confirmado', recusada:'Recusado', remarcada:'Remarcado', realizada:'Realizado' };
    const labelPeriodo = { manha:'Manhã', tarde:'Tarde', qualquer:'Qualquer hora' };

    el.innerHTML = docs.map(r => {
      const estado  = String(r.estado || 'pendente').replace(/[^a-z_]/gi,'');
      const cor     = corEstado[estado] || '#8b5cf6';
      const dest    = DEST_REUNIAO[r.destinatario] || r.destinatario || '—';
      const data    = r.dataPreferida || '—';
      const periodo = labelPeriodo[r.periodo] || r.periodo || '—';
      const criado  = r.criadoEm?.toDate ? r.criadoEm.toDate().toLocaleDateString('pt-AO') : '—';

      // v4: acções rápidas inline — confirmar não abre modal; recusar/remarcar abrem só quando necessário
      const icCheck = `<svg xmlns='http://www.w3.org/2000/svg' width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><polyline points='20 6 9 17 4 12'/></svg>`;
      const icX     = `<svg xmlns='http://www.w3.org/2000/svg' width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><line x1='18' y1='6' x2='6' y2='18'/><line x1='6' y1='6' x2='18' y2='18'/></svg>`;
      const icRem   = `<svg xmlns='http://www.w3.org/2000/svg' width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'/><path d='M3 3v5h5'/></svg>`;
      let acoes = '';
      if (estado === 'pendente') {
        acoes = `<div class="reu-acoes-rapidas">
          <button class="btn-reu-acao btn-reu-conf"
            onclick="event.stopPropagation();confirmarReuniaoRapido('${r.id}',this)"
            title="Confirmar imediatamente (sem campos adicionais)">${icCheck} Confirmar</button>
          <button class="btn-reu-acao btn-reu-recus"
            onclick="event.stopPropagation();recusarReuniaoRapido('${r.id}')"
            title="Recusar (pede motivo)">${icX} Recusar</button>
          <button class="btn-reu-acao btn-reu-mais"
            onclick="event.stopPropagation();abrirModalReuniaoAcao('${r.id}','remarcar')"
            title="Sugerir nova data">${icRem} Remarcar</button>
        </div>`;
      } else if (estado === 'confirmada') {
        acoes = `<div style="margin-top:8px">
          ${r.local ? `<div style="font-size:12px;color:var(--txt-2);margin-bottom:8px"><i class=sgi-local aria-hidden=true></i> Local: <strong style="color:var(--txt-1)">${escaparHtml(r.local)}</strong></div>` : ''}
          <div class="reu-acoes-rapidas">
            <button class="btn-reu-acao btn-reu-real"
              onclick="event.stopPropagation();abrirModalReuniaoAcao('${r.id}','realizada')">${icCheck} Realizada</button>
            <button class="btn-reu-acao btn-reu-recus"
              onclick="event.stopPropagation();recusarReuniaoRapido('${r.id}')">${icX} Cancelar</button>
          </div>
        </div>`;
      } else if (estado === 'remarcada') {
        acoes = `<div style="margin-top:8px">
          ${r.dataSugerida ? `<div style="font-size:12px;color:var(--txt-2);margin-bottom:6px"><i class=sgi-marcador aria-hidden=true></i> Nova data sugerida: <strong style="color:var(--txt-1)">${r.dataSugerida}</strong></div>` : ''}
          ${r.observacoes  ? `<div style="font-size:12px;color:var(--txt-2);margin-bottom:8px"><i class=sgi-conversa aria-hidden=true></i> ${escaparHtml(r.observacoes)}</div>` : ''}
          <div class="reu-acoes-rapidas">
            <button class="btn-reu-acao btn-reu-conf"
              onclick="event.stopPropagation();confirmarReuniaoRapido('${r.id}',this)">${icCheck} Confirmar nova data</button>
            <button class="btn-reu-acao btn-reu-recus"
              onclick="event.stopPropagation();recusarReuniaoRapido('${r.id}')">${icX} Recusar</button>
          </div>
        </div>`;
      } else {
        acoes = `<div style="margin-top:6px">
          ${r.motivoRecusa ? `<div style="font-size:12px;color:#f87171;margin-top:4px">✕ Motivo: ${escaparHtml(r.motivoRecusa)}</div>` : ''}
          ${r.observacoes && estado === 'realizada' ? `<div style="font-size:12px;color:var(--txt-2);margin-top:4px"><i class=sgi-editar aria-hidden=true></i> ${escaparHtml(r.observacoes)}</div>` : ''}
        </div>`;
      }

      return `<div class="reu-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div>
            <div style="font-size:14px;font-weight:700;color:var(--txt-1)">${escaparHtml(r.funcionarioNome||'—')}</div>
            <div style="font-size:12px;color:var(--txt-2);margin-top:2px">${escaparHtml(r.unidade||'—')}</div>
          </div>
          <span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:${cor}22;color:${cor};border:1px solid ${cor}33;white-space:nowrap">${escaparHtml(labelEstado[estado]||estado)}</span>
        </div>
        <div style="margin-top:8px;font-size:13px;color:var(--txt-2)">
          <div style="display:flex;align-items:center;gap:4px"><svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' aria-hidden='true' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg> <strong style="color:var(--txt-1)">${escaparHtml(r.assunto||'—')}</strong></div>
          <div style="margin-top:3px;display:flex;align-items:center;gap:4px"><svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' aria-hidden='true' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/></svg> Destinatário: ${escaparHtml(dest)}</div>
          <div style="margin-top:3px;display:flex;align-items:center;gap:4px"><svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' aria-hidden='true' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M8 2v4'/><path d='M16 2v4'/><rect width='18' height='18' x='3' y='4' rx='2'/><path d='M3 10h18'/></svg> Preferência: ${escaparHtml(data)} · ${escaparHtml(periodo)}</div>
          <div style="margin-top:3px;font-size:11px;color:var(--txt-3)">Submetido em ${criado}</div>
        </div>
        ${acoes}
      </div>`;
    }).join('');
  } catch(e) {
    console.error('carregarReunioesSecretaria:', e);
    el.innerHTML = '<div class="vazio-estado"><p><i class=sgi-aviso aria-hidden=true></i> Erro ao carregar.</p></div>';
  }
};

// ── Modal acções de reunião ─────────────────────────────────
let _reuniaoModalId   = null;
let _reuniaoModalModo = null;

window.abrirModalReuniaoAcao = async function(id, modo) {
  _reuniaoModalId   = id;
  _reuniaoModalModo = modo;

  // Limpar erros e campos
  ['mra-local','mra-obs','mra-motivo','mra-obs-realizada'].forEach(i => {
    const el = document.getElementById(i); if (el) el.value = '';
  });
  ['mra-remarcar-erro','mra-recusar-erro'].forEach(i => {
    const el = document.getElementById(i); if (el) el.textContent = '';
  });
  // Data mínima = amanhã
  const dataInput = document.getElementById('mra-data-nova');
  if (dataInput) {
    const amanha = new Date(); amanha.setDate(amanha.getDate()+1);
    dataInput.min   = amanha.toISOString().slice(0,10);
    dataInput.value = '';
  }

  // Carregar info da reunião para o painel de contexto
  try {
    const snap = await getDoc(doc(db,'reunioes',id));
    const r    = snap.exists() ? snap.data() : {};
    const dest = DEST_REUNIAO[r.destinatario] || r.destinatario || '—';
    document.getElementById('mra-info').innerHTML =
      `<strong>${escaparHtml(r.funcionarioNome||'—')}</strong> · ${escaparHtml(r.unidade||'—')}<br>` +
      `<span style="opacity:.75;display:inline-flex;align-items:center;gap:3px"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg> ${escaparHtml(r.assunto||'—')}</span><br>` +
      `<span style="opacity:.75;display:inline-flex;align-items:center;gap:3px"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/></svg> ${escaparHtml(dest)} · <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M8 2v4'/><path d='M16 2v4'/><rect width='18' height='18' x='3' y='4' rx='2'/><path d='M3 10h18'/></svg> ${escaparHtml(r.dataPreferida||'—')}</span>`;
  } catch(e) {
    document.getElementById('mra-info').textContent = '—';
  }

  // Títulos e visibilidade dos painéis
  const configs = {
    confirmar: { titulo:'✔ Confirmar Reunião',       painel:'mra-confirmar' },
    remarcar:  { titulo:'↷ Sugerir Nova Data',        painel:'mra-remarcar'  },
    recusar:   { titulo:'✕ Recusar Reunião',          painel:'mra-recusar'   },
    realizada: { titulo:'✔ Marcar como Realizada',    painel:'mra-realizada' },
  };
  const cfg = configs[modo];
  if (!cfg) return;
  document.getElementById('mra-titulo').textContent = cfg.titulo;
  ['mra-confirmar','mra-remarcar','mra-recusar','mra-realizada'].forEach(p => {
    document.getElementById(p).style.display = p === cfg.painel ? '' : 'none';
  });

  document.getElementById('modal-reuniao-acao').style.display = 'flex';
  // Foco no primeiro campo do modo activo
  setTimeout(() => {
    const primeiro = document.querySelector(`#${cfg.painel} input, #${cfg.painel} textarea`);
    if (primeiro) primeiro.focus();
  }, 80);
};

window.fecharModalReuniaoAcao = function() {
  document.getElementById('modal-reuniao-acao').style.display = 'none';
  _reuniaoModalId = null; _reuniaoModalModo = null;
};

window.submeterModalReuniaoAcao = async function() {
  if (!_reuniaoModalId || !_reuniaoModalModo) return;
  const id   = _reuniaoModalId;
  const modo = _reuniaoModalModo;
  const btn  = document.querySelector(`#mra-${modo} button:last-child`);
  if (btn) { btn.disabled = true; btn.textContent = 'A guardar…'; }

  try {
    if (modo === 'confirmar') {
      const local = document.getElementById('mra-local').value.trim();
      await updateDoc(doc(db,'reunioes',id), {
        estado:'confirmada', local,
        geridoPor:utilizadorActual?.uid, actualizadoEm:serverTimestamp()
      });
      mostrarNotif('Reunião confirmada!');

    } else if (modo === 'remarcar') {
      const dataNova = document.getElementById('mra-data-nova').value;
      const erroEl   = document.getElementById('mra-remarcar-erro');
      if (!dataNova) {
        erroEl.textContent = 'Indique a nova data.';
        if (btn) { btn.disabled=false; btn.textContent='↷ Sugerir nova data'; }
        return;
      }
      if (dataNova <= new Date().toISOString().slice(0,10)) {
        erroEl.textContent = 'A data tem de ser futura.';
        if (btn) { btn.disabled=false; btn.textContent='↷ Sugerir nova data'; }
        return;
      }
      erroEl.textContent = '';
      const periodo = document.getElementById('mra-periodo-novo').value;
      const obs     = document.getElementById('mra-obs').value.trim();
      await updateDoc(doc(db,'reunioes',id), {
        estado:'remarcada', dataSugerida:dataNova, periodo, observacoes:obs,
        geridoPor:utilizadorActual?.uid, actualizadoEm:serverTimestamp()
      });
      mostrarNotif('Nova data sugerida!');

    } else if (modo === 'recusar') {
      const motivo = document.getElementById('mra-motivo').value.trim();
      const erroEl = document.getElementById('mra-recusar-erro');
      if (!motivo) {
        erroEl.textContent = 'O motivo é obrigatório.';
        if (btn) { btn.disabled=false; btn.textContent='✕ Recusar reunião'; }
        return;
      }
      erroEl.textContent = '';
      await updateDoc(doc(db,'reunioes',id), {
        estado:'recusada', motivoRecusa:motivo,
        geridoPor:utilizadorActual?.uid, actualizadoEm:serverTimestamp()
      });
      // Toast com desfazer — janela de 5 segundos
      mostrarNotif('Reunião recusada.', 'aviso', {
        label: '↩ Desfazer', timeout: 5000,
        fn: async () => {
          try {
            await updateDoc(doc(db,'reunioes',id), { estado:'pendente', motivoRecusa:null, geridoPor:null, actualizadoEm:serverTimestamp() });
            mostrarNotif('↩ Acção revertida com sucesso.', 'sucesso');
            carregarReunioesSecretaria();
          } catch(e) { mostrarNotif('Erro ao desfazer.', 'erro'); }
        }
      });

    } else if (modo === 'realizada') {
      const obs = document.getElementById('mra-obs-realizada').value.trim();
      await updateDoc(doc(db,'reunioes',id), {
        estado:'realizada', observacoes:obs,
        geridoPor:utilizadorActual?.uid, realizadaEm:serverTimestamp(),
        actualizadoEm:serverTimestamp()
      });
      mostrarNotif('✔ Reunião marcada como realizada.');
    }

    fecharModalReuniaoAcao();
    addDoc(collection(db,'auditoria'),{
      coleccao:'reunioes', docId:id, acao:modo,
      por:utilizadorActual?.uid, em:serverTimestamp()
    }).catch(()=>{});
    carregarReunioesSecretaria();

  } catch(e) {
    mostrarNotif('Erro: '+e.message, 'erro');
    if (btn) { btn.disabled=false; }
  }
};

// ── Helper: timestamp relativo ─────────────────────────────
function tempoRelativo(ts) {
  if (!ts?.toDate) return '—';
  const d = ts.toDate();
  const agora = new Date();
  const diff  = (agora - d) / 1000; // segundos
  if (diff < 60)    return 'agora mesmo';
  if (diff < 3600)  return `há ${Math.floor(diff/60)}min`;
  if (diff < 86400) return `há ${Math.floor(diff/3600)}h`;
  const dias = Math.floor(diff/86400);
  if (dias === 1)   return 'ontem';
  if (dias < 7)     return `há ${dias} dias`;
  return d.toLocaleDateString('pt-AO', { day:'2-digit', month:'short' });
}

// ── Fechar todos os menus contextuais abertos ────────────────
document.addEventListener('click', function(e) {
  if (!e.target.closest('.ped-ctx-wrap')) {
    document.querySelectorAll('.ped-ctx-menu.aberto').forEach(m => m.classList.remove('aberto'));
  }
});

// ── Helper: spinner inline no botão primário do item ────────
window._pedBtnClick = function(btnEl, id, idx) {
  if (btnEl && !btnEl.disabled) {
    const orig = btnEl.innerHTML;
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="spinner"></span>';
    // O onSnapshot vai actualizar o painel; restaurar após breve instante
    setTimeout(() => { if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; } }, 900);
  }
  abrirChatSecretaria(id, idx);
};

window.toggleCtxMenu = function(event, menuId) {
  event.stopPropagation();
  const menu = document.getElementById(menuId);
  if (!menu) return;
  const estaAberto = menu.classList.contains('aberto');
  document.querySelectorAll('.ped-ctx-menu.aberto').forEach(m => m.classList.remove('aberto'));
  if (!estaAberto) menu.classList.add('aberto');
};

async function carregarPedidosSecretaria() {
  const el = document.getElementById('lista-pedidos-secretaria');
  if (!el) return;
  el.innerHTML = '<div class="vazio-estado"><p><i class=sgi-pendente aria-hidden=true></i> A carregar…</p></div>';
  try {
    const filtroEstado = document.getElementById('filtro-estado-pedidos')?.value || '';
    const filtroDe  = document.getElementById('filtro-data-de-pedidos')?.value  || '';
    const filtroAte = document.getElementById('filtro-data-ate-pedidos')?.value || '';
    let q = filtroEstado
      ? query(collection(db,'pedidos_secretaria'), where('estado','==',filtroEstado))
      : query(collection(db,'pedidos_secretaria'));
    const snap = await getDocs(q);
    let docs = snap.docs.map(d=>({id:d.id,...d.data()}))
      .filter(p => _dentroDoIntervalo(p.criadoEm, filtroDe, filtroAte))
      .sort((a,b)=>(b.ultimaMensagemEm?.toDate?.()?.getTime()||b.criadoEm?.toDate?.()?.getTime()||0)
                  -(a.ultimaMensagemEm?.toDate?.()?.getTime()||a.criadoEm?.toDate?.()?.getTime()||0));

    // Actualizar contador no header v2
    const ctr = document.getElementById('sec-pedidos-contador');
    if (ctr) ctr.textContent = docs.length > 0 ? `${docs.length} encontrado${docs.length!==1?'s':''}` : '0';

    if (docs.length===0) {
      const temFiltros = filtroEstado || filtroDe || filtroAte;
      if (temFiltros) {
        el.innerHTML = `<div class="vazio-estado-filtros">
          <div class="icone"><i class=sgi-pesquisa aria-hidden=true></i></div>
          <p>Nenhum pedido com este estado ou período.</p>
          <button class="btn-limpar-filtros" onclick="limparFiltrosPedidos()">✕ Limpar filtros</button>
        </div>`;
      } else {
        el.innerHTML = `<div class="vazio-estado-verde">
          <div class="icone"><i class=sgi-verificar aria-hidden=true></i></div>
          <p>Tudo em dia!</p>
          <div class="sub">Sem pedidos pendentes por agora.</div>
        </div>`;
      }
      return;
    }

    const LABELS_ESTADO = { novo:'● Novo', em_analise:'● Em análise', respondido:'● Respondido', fechado:'● Fechado' };

    // v4: guardar lista de IDs para navegação sequencial
    _secListaIds = docs.map(d => d.id);
    // Se há um pedido activo e ainda está na lista, manter o índice; senão resetar
    if (_chatSecId) {
      const idxActual = _secListaIds.indexOf(_chatSecId);
      _secIdxActual = idxActual >= 0 ? idxActual : -1;
      // C8 fix: sincronizar a barra de navegação com a lista actualizada
      _actualizarNavSeq();
    }

    el.innerHTML = docs.map((p, idx) => {
      const estado   = String(p.estado || 'novo').replace(/[^a-z_]/gi,'');
      const assunto  = ASSUNTOS_SEC[p.assunto] || p.assunto || '—';
      const msgs     = p.mensagens || [];
      const ultima   = msgs[msgs.length - 1];
      // Preview da mensagem: última msg ou campo legado
      const previewTexto = ultima
        ? ultima.texto
        : (p.mensagem || '');
      const previewAutor = ultima
        ? (ultima.autor === 'secretaria' ? 'Você: ' : '')
        : '';
      const preview = (previewAutor + previewTexto).substring(0, 72) + (previewTexto.length > 72 ? '…' : '');

      const ts       = tempoRelativo(p.ultimaMensagemEm || p.criadoEm);
      const novas    = p.naoLidasSecretaria || 0;
      const aberto   = estado !== 'fechado';
      const initials = (p.funcionarioNome || '?').split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
      const menuId   = `ctx-${p.id}`;
      const isActivo = p.id === _chatSecId;

      // Botão primário — muda com o estado
      let btnLabel, btnClass;
      if (estado === 'novo' || estado === 'em_analise') {
        btnLabel = 'Responder →'; btnClass = 'responder';
      } else if (estado === 'respondido') {
        btnLabel = 'Ver conversa →'; btnClass = 'ver';
      } else {
        btnLabel = 'Ver conversa'; btnClass = 'fechado';
      }

      // Badge de novas mensagens não lidas
      const badgeNovas = novas > 0
        ? `<span style="background:var(--warn);color:#fff;font-size:10px;font-weight:800;padding:1px 7px;border-radius:99px;flex-shrink:0">${novas}</span>`
        : '';

      return `<div class="ped-item${isActivo ? ' activo' : ''}" id="ped-item-${p.id}" onclick="abrirChatSecretaria('${p.id}', ${idx})">
        <div class="ped-item-bar ${estado}"></div>
        <div class="ped-item-inner">
          <div class="ped-item-av">${escaparHtml(initials)}</div>
          <div class="ped-item-body">
            <div class="ped-item-top">
              <div class="ped-item-top-left">
                <span class="ped-item-nome">${escaparHtml(p.funcionarioNome||'—')}</span>
                <span class="ped-item-badge ${estado}">${escaparHtml(LABELS_ESTADO[estado]||estado)}</span>
                ${badgeNovas}
              </div>
              <span class="ped-item-ts">${ts}</span>
            </div>
            <div class="ped-item-subject">
              ${escaparHtml(assunto)}
              <span class="ped-dot">●</span>
              <span style="font-size:11px;color:var(--txt-3)">${escaparHtml(p.unidade||'—')}</span>
            </div>
            <div class="ped-item-preview">${escaparHtml(preview || 'Sem mensagem')}</div>
            <div class="ped-item-footer" onclick="event.stopPropagation()">
              <button class="ped-btn-primario ${btnClass}"
                onclick="event.stopPropagation();_pedBtnClick(this,'${p.id}',${idx})">
                ${btnLabel}
              </button>
              <div class="ped-ctx-wrap">
                <button class="ped-ctx-btn" title="Mais acções"
                  onclick="toggleCtxMenu(event,'${menuId}')">⋯</button>
                <div class="ped-ctx-menu" id="${menuId}">
                  ${estado === 'novo' ? `<button class="ped-ctx-item" onclick="event.stopPropagation();marcarEmAnalise('${p.id}',this)">
                    <span class="ctx-ic"><i class=sgi-pesquisa aria-hidden=true></i></span> Marcar Em Análise
                  </button>` : ''}
                  ${estado !== 'respondido' && estado !== 'fechado' ? `<button class="ped-ctx-item" onclick="event.stopPropagation();abrirChatSecretaria('${p.id}', ${idx})">
                    <span class="ctx-ic"><i class=sgi-conversa aria-hidden=true></i></span> Abrir Conversa
                  </button>` : ''}
                  <button class="ped-ctx-item" onclick="event.stopPropagation();verHistoricoPedido('${p.id}')">
                    <span class="ctx-ic"><i class=sgi-pendente aria-hidden=true></i></span> Ver Histórico
                  </button>
                  ${aberto ? `<button class="ped-ctx-item danger" onclick="event.stopPropagation();fecharPedidoDirecto('${p.id}',this)">
                    <span class="ctx-ic"><i class=sgi-fechar aria-hidden=true></i></span> Fechar Pedido
                  </button>` : ''}
                </div>
              </div>
            </div><!-- /ped-item-footer -->
          </div><!-- /ped-item-body -->
        </div><!-- /ped-item-inner -->
        <span class="ped-item-hover-arrow" aria-hidden="true">→</span>
      </div>`;
    }).join('');
  } catch(e) { console.error(e); el.innerHTML = '<div class="vazio-estado"><p><i class=sgi-aviso aria-hidden=true></i> Erro ao carregar.</p></div>'; }
}

// ── Acções rápidas do menu contextual ───────────────────────
// C2 fix: exposta aqui para que os onchange dos filtros HTML a encontrem no scope global
window.carregarPedidosSecretaria = carregarPedidosSecretaria;
window.marcarEmAnalise = async function(id, btnEl) {
  if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<span class="ctx-ic"><span class="spinner" style="width:11px;height:11px;border-width:2px;border-top-color:var(--warn)"></span></span> A marcar…'; }
  try {
    const nome = perfilActual?.nome || utilizadorActual?.email || 'Secretaria';
    const snap = await getDoc(doc(db,'pedidos_secretaria',id));
    if (!snap.exists()) return;
    const p = snap.data();
    const hist = [...(p.historico||[]), { acao:'Em análise', detalhe:'Marcado em análise pela secretaria', por:nome, em:new Date().toISOString() }];
    await updateDoc(doc(db,'pedidos_secretaria',id), { estado:'em_analise', historico:hist, actualizadoEm:serverTimestamp() });
    mostrarNotif('Marcado em análise.');
    carregarPedidosSecretaria();
  } catch(e) {
    console.error(e); mostrarNotif('Erro ao actualizar estado.', 'erro');
    if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '<span class="ctx-ic"><i class=sgi-pesquisa aria-hidden=true></i></span> Marcar Em Análise'; }
  }
};

window.fecharPedidoDirecto = async function(id, btnEl) {
  if (!confirm('Fechar este pedido? O funcionário não poderá enviar mais mensagens.')) return;
  // Guardar estado anterior para poder desfazer
  let estadoAnterior = 'respondido';
  try {
    const snapAtual = await getDoc(doc(db,'pedidos_secretaria',id));
    if (snapAtual.exists()) estadoAnterior = snapAtual.data().estado || 'respondido';
  } catch(e) {}
  // Spinner no botão enquanto processa
  if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<span class="spinner" style="width:11px;height:11px;border-width:2px"></span>'; }
  try {
    await updateDoc(doc(db,'pedidos_secretaria',id),{estado:'fechado',fechadoEm:serverTimestamp()});
    addDoc(collection(db,'auditoria'),{coleccao:'pedidos_secretaria',docId:id,acao:'Fechado',detalhe:'Pedido encerrado pela secretaria',por:utilizadorActual?.uid,em:serverTimestamp()}).catch(()=>{});
    // Toast com botão Desfazer — janela de 5 segundos
    mostrarNotif('Pedido fechado.', 'aviso', {
      label: '↩ Desfazer', timeout: 5000,
      fn: async () => {
        try {
          await updateDoc(doc(db,'pedidos_secretaria',id), { estado: estadoAnterior, fechadoEm: null, actualizadoEm: serverTimestamp() });
          mostrarNotif('↩ Acção revertida com sucesso.', 'sucesso');
          carregarPedidosSecretaria();
        } catch(e) { mostrarNotif('Erro ao desfazer.', 'erro'); }
      }
    });
    carregarPedidosSecretaria();
  } catch(e){
    console.error(e); mostrarNotif('Erro ao fechar.', 'erro');
    if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = '<span class="ctx-ic"><i class=sgi-fechar aria-hidden=true></i></span> Fechar Pedido'; }
  }
};

// ── Chat da secretaria ────────────────────────────────────
let _chatSecId   = null;
let _unsubChatSec = null;
let _chatSecFuncUid  = null;
let _chatSecFuncNome = null;
// v4: navegação sequencial — lista de IDs de pedidos visíveis e índice actual
let _secListaIds = [];
let _secIdxActual = -1;
// v5: rastrear estado anterior para animações in-place
let _prevEstadoChat = null;

window.abrirChatSecretaria = async function(pedidoId, idx) {
  _chatSecId = pedidoId;
  _prevEstadoChat = null; // reset ao abrir novo pedido
  // v4: actualizar índice de navegação
  if (typeof idx === 'number') {
    _secIdxActual = idx;
  } else {
    const found = _secListaIds.indexOf(pedidoId);
    _secIdxActual = found >= 0 ? found : -1;
  }
  // Destacar item activo na lista e remover dos restantes
  document.querySelectorAll('.ped-item.activo').forEach(el => el.classList.remove('activo'));
  const itemEl = document.getElementById('ped-item-' + pedidoId);
  if (itemEl) itemEl.classList.add('activo');

  if (_unsubChatSec) _unsubChatSec();
  document.getElementById('chat-sec-overlay').classList.add('aberto');
  const msgsEl = document.getElementById('chat-sec-msgs');
  msgsEl.innerHTML = '<div style="text-align:center;padding:24px;opacity:.5"><i class=sgi-pendente aria-hidden=true></i> A carregar…</div>';
  // v4: injectar/actualizar barra de navegação sequencial
  _actualizarNavSeq();
  _unsubChatSec = onSnapshot(doc(db,'pedidos_secretaria',pedidoId), snap => {
    if (!snap.exists()) return;
    const p = snap.data();
    // Guardar identificadores do funcionário para o atalho de documentos
    _chatSecFuncUid  = p.funcionarioUid  || null;
    _chatSecFuncNome = p.funcionarioNome || '';
    const btnDoc = document.getElementById('chat-sec-btn-doc');
    if (btnDoc) btnDoc.style.display = _chatSecFuncUid ? '' : 'none';
    const assunto = ASSUNTOS_SEC[p.assunto]||p.assunto||'—';
    document.getElementById('chat-sec-titulo').textContent = assunto;
    document.getElementById('chat-sec-sub').textContent = (p.funcionarioNome||'—') + ' · ' + (p.unidade||'—');
    const aberto = p.estado !== 'fechado';

    // ── v5: animação in-place ao mudar estado (badge + barra lateral) ──
    const estadoActual = p.estado || 'novo';
    if (_prevEstadoChat && _prevEstadoChat !== estadoActual) {
      const itemEl = document.getElementById('ped-item-' + pedidoId);
      if (itemEl) {
        // Actualizar barra lateral com transição de cor
        const barEl = itemEl.querySelector('.ped-item-bar');
        if (barEl) barEl.className = 'ped-item-bar ' + estadoActual;
        // Actualizar badge com transição de cor
        const badgeEl = itemEl.querySelector('.ped-item-badge');
        const LABELS_ESTADO_LOCAL = { novo:'● Novo', em_analise:'● Em análise', respondido:'● Respondido', fechado:'● Fechado' };
        if (badgeEl) {
          badgeEl.className = 'ped-item-badge ' + estadoActual;
          badgeEl.textContent = LABELS_ESTADO_LOCAL[estadoActual] || estadoActual;
        }
        // Slide out suave se o filtro activo excluir o novo estado
        const filtroActivo = document.getElementById('filtro-estado-pedidos')?.value || '';
        if (filtroActivo && filtroActivo !== estadoActual) {
          itemEl.classList.add('saindo');
          setTimeout(() => carregarPedidosSecretaria(), 380);
        }
      }
    }
    _prevEstadoChat = estadoActual;
    const fechaRow = document.getElementById('chat-sec-fechar-row');
    if (fechaRow) fechaRow.style.display = aberto ? '' : 'none';
    document.querySelector('.chat-sec-input-row').style.display = aberto ? '' : 'none';
    const bar = document.getElementById('chat-sec-estado-bar');
    if (bar) {
      bar.textContent = aberto ? '● Conversa aberta' : '○ Conversa encerrada';
      bar.className = 'chat-estado-bar-sec ' + (aberto ? 'aberto' : 'fechado');
    }
    // ── Novos elementos v3 ──
    // Dot + texto de estado inline no header
    const dot = document.getElementById('chat-sec-estado-dot');
    const estadoTxt = document.getElementById('chat-sec-estado-txt');
    if (dot) { dot.className = 'chat-estado-dot ' + (aberto ? 'aberto' : 'fechado'); }
    if (estadoTxt) {
      estadoTxt.textContent = aberto ? 'Conversa aberta' : 'Conversa encerrada';
      estadoTxt.className = 'chat-estado-txt ' + (aberto ? 'aberto' : 'fechado');
    }
    // Botão encerrar — visível só se aberto
    const btnEncerrar = document.getElementById('chat-sec-btn-encerrar');
    if (btnEncerrar) btnEncerrar.style.display = aberto ? '' : 'none';
    // Chips de resposta rápida — visíveis só se aberto
    const chips = document.getElementById('chat-respostas-rapidas');
    if (chips) chips.classList.toggle('fechada', !aberto);
    // Painel de detalhes do pedido (mobile) — preencher info
    const detalhesInner = document.getElementById('chat-pedido-detalhes-inner');
    if (detalhesInner) {
      const dest = p.destinatario ? '' : '';
      detalhesInner.innerHTML = `
        <div class="chat-ped-detalhe-row">
          <span class="chat-ped-detalhe-ic"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/></svg></span>
          <div class="chat-ped-detalhe-txt"><strong>${escaparHtml(p.funcionarioNome||'—')}</strong></div>
        </div>
        <div class="chat-ped-detalhe-row">
          <span class="chat-ped-detalhe-ic"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z'/><path d='M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2'/><path d='M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2'/><path d='M10 6h4'/><path d='M10 10h4'/><path d='M10 14h4'/><path d='M10 18h4'/></svg></span>
          <div class="chat-ped-detalhe-txt">${escaparHtml(p.unidade||'—')}</div>
        </div>
        <div class="chat-ped-detalhe-row">
          <span class="chat-ped-detalhe-ic"><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg></span>
          <div class="chat-ped-detalhe-txt">${escaparHtml(ASSUNTOS_SEC[p.assunto]||p.assunto||'—')}</div>
        </div>
        ${p.mensagem ? `<div class="chat-ped-detalhe-row">
          <span class="chat-ped-detalhe-ic"><i class=sgi-conversa aria-hidden=true></i></span>
          <div class="chat-ped-detalhe-txt" style="opacity:.75;font-style:italic">${escaparHtml(p.mensagem.substring(0,120))}</div>
        </div>` : ''}
      `;
    }
    // Construir mensagens — sempre mostrar legacy + array
    const msgs = [];
    if (p.mensagem) {
      const dup = (p.mensagens||[]).some(x => x.texto === p.mensagem && x.autor === 'funcionario');
      if (!dup) msgs.push({ texto:p.mensagem, autor:'funcionario', nomeAutor:p.funcionarioNome||'—', em:p.criadoEm?.toDate?.()?.toISOString()||null });
    }
    if (p.respostaTexto) {
      const dup = (p.mensagens||[]).some(x => x.texto === p.respostaTexto && x.autor === 'secretaria');
      if (!dup) msgs.push({ texto:p.respostaTexto, autor:'secretaria', nomeAutor:'Secretaria', em:p.respondidoEm?.toDate?.()?.toISOString()||null });
    }
    (p.mensagens||[]).forEach(m => msgs.push(m));
    const lido = (p.naoLidasFuncionario||0) === 0;
    if (msgs.length===0) {
      msgsEl.innerHTML = '<div style="text-align:center;padding:32px;opacity:.4;font-size:13px">Sem mensagens ainda</div>';
    } else {
      let lastData = '';
      msgsEl.innerHTML = msgs.map((m,i) => {
        const isSec = m.autor==='secretaria';
        const dt    = m.em ? new Date(m.em) : null;
        const hora  = dt ? dt.toLocaleTimeString('pt-AO',{hour:'2-digit',minute:'2-digit'}) : '';
        const dataStr = dt ? dt.toLocaleDateString('pt-AO',{day:'2-digit',month:'short',year:'numeric'}) : '';
        let dataSep = '';
        if (dataStr && dataStr !== lastData) { lastData = dataStr; dataSep = `<div class="chat-data-sep"><span>${dataStr}</span></div>`; }
        const isUltimaSec = isSec && i === msgs.map((mm,ii)=>mm.autor==='secretaria'?ii:-1).filter(ii=>ii>=0).pop();
        const visto = isUltimaSec
          ? `<i class="chat-sec-tick ${lido?'lido':'enviado'}">${lido?'✓✓':'✓'}</i>`
          : '';
        const initials = isSec ? 'S' : (m.nomeAutor||'F').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();
        return `${dataSep}<div class="chat-msg-row ${isSec?'enviada':'recebida'}">
          <div class="chat-msg-av ${isSec?'sec':'func'}">${escaparHtml(initials)}</div>
          <div class="chat-sec-balao">
            ${escaparHtml(m.texto)}
            <div class="chat-sec-meta">
              <span class="chat-sec-hora">${hora}</span>
              ${visto}
            </div>
          </div>
        </div>`;
      }).join('');
    }
    setTimeout(()=>{ msgsEl.scrollTop=msgsEl.scrollHeight; },50);
    // Marcar como lidas
    if ((p.naoLidasSecretaria||0)>0) updateDoc(doc(db,'pedidos_secretaria',pedidoId),{naoLidasSecretaria:0}).catch(()=>{});
  }, err=>{ console.error(err); msgsEl.innerHTML='<div style="padding:16px;color:#f87171"><i class=sgi-aviso aria-hidden=true></i> Erro</div>'; });
};

// ── v4: Navegação sequencial entre pedidos ──────────────────
function _actualizarNavSeq() {
  // Garantir que o contentor da barra existe no painel de detalhe
  let navBar = document.getElementById('sec-nav-seq');
  if (!navBar) {
    // Inserir antes do chat-sec-msgs
    const ref = document.getElementById('chat-sec-msgs');
    if (!ref) return;
    navBar = document.createElement('div');
    navBar.id = 'sec-nav-seq';
    navBar.className = 'sec-nav-seq';
    ref.parentNode.insertBefore(navBar, ref);
  }
  const total = _secListaIds.length;
  const idx   = _secIdxActual;
  if (total <= 1) { navBar.style.display = 'none'; return; }
  navBar.style.display = 'flex';
  navBar.innerHTML = `
    <button class="sec-nav-seq-btn" ${idx <= 0 ? 'disabled' : ''}
      onclick="navegarPedidoSeq(-1)" title="Pedido anterior">
      ← Anterior
    </button>
    <span class="sec-nav-seq-pos">${idx + 1} / ${total}</span>
    <button class="sec-nav-seq-btn" ${idx >= total - 1 ? 'disabled' : ''}
      onclick="navegarPedidoSeq(1)" title="Próximo pedido">
      Próximo →
    </button>`;
}

window.navegarPedidoSeq = function(delta) {
  const novoIdx = _secIdxActual + delta;
  if (novoIdx < 0 || novoIdx >= _secListaIds.length) return;
  const novoId = _secListaIds[novoIdx];
  abrirChatSecretaria(novoId, novoIdx);
  // Fazer scroll do item na lista para ficar visível
  const itemEl = document.getElementById('ped-item-' + novoId);
  if (itemEl) itemEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

// ── v4: Confirmar reunião sem modal ─────────────────────────
window.confirmarReuniaoRapido = async function(id, btnEl) {
  if (!id) return;
  if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '<span class="spinner" style="width:12px;height:12px;border-width:2px;border-color:rgba(5,150,105,.2);border-top-color:var(--ok)"></span> A confirmar…'; }
  try {
    await updateDoc(doc(db, 'reunioes', id), {
      estado: 'confirmada',
      local: '',
      geridoPor: utilizadorActual?.uid,
      actualizadoEm: serverTimestamp()
    });
    addDoc(collection(db,'auditoria'),{
      coleccao:'reunioes', docId:id, acao:'confirmar',
      por:utilizadorActual?.uid, em:serverTimestamp()
    }).catch(()=>{});
    mostrarNotif('Reunião confirmada!');
    carregarReunioesSecretaria();
  } catch(e) {
    mostrarNotif('Erro ao confirmar: ' + e.message, 'erro');
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = '✔ Confirmar'; }
  }
};

// ── v4: Recusar reunião rápido — abre modal só com campo motivo ──
window.recusarReuniaoRapido = function(id) {
  abrirModalReuniaoAcao(id, 'recusar');
};

window.fecharChatSecretaria = function() {
  document.getElementById('chat-sec-overlay').classList.remove('aberto');
  if (_unsubChatSec) { _unsubChatSec(); _unsubChatSec=null; }
  // v4: limpar estado activo na lista
  document.querySelectorAll('.ped-item.activo').forEach(el => el.classList.remove('activo'));
  _chatSecId=null; _chatSecFuncUid=null; _chatSecFuncNome=null;
  _secIdxActual = -1;
  // Colapsar painel de detalhes (mobile) ao fechar
  const detPainel = document.getElementById('chat-pedido-detalhes');
  const detBtn    = document.getElementById('chat-btn-ver-pedido');
  if (detPainel) detPainel.classList.remove('expandido');
  if (detBtn)    detBtn.innerHTML = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg> Ver pedido`;
  carregarPedidosSecretaria();
};

window.enviarMensagemSecretaria = async function() {
  const input = document.getElementById('chat-sec-input');
  const texto = input.value.trim();
  if (!texto || !_chatSecId) return;
  const btn = document.getElementById('btn-chat-sec-enviar');
  if (btn) btn.disabled = true;
  try {
    const ref  = doc(db, 'pedidos_secretaria', _chatSecId);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error('Documento não encontrado');
    const p    = snap.data();
    const agora = new Date().toISOString();
    const nome  = perfilActual?.nome || utilizadorActual?.email || 'Secretaria';

    // Construir array completo — inclui campos legacy se ainda não migrados
    const arr = [];
    if (p.mensagem) {
      const dup = (p.mensagens||[]).some(x => x.texto === p.mensagem && x.autor === 'funcionario');
      if (!dup) arr.push({ texto:p.mensagem, autor:'funcionario', nomeAutor:p.funcionarioNome||'—', em: p.criadoEm?.toDate?.()?.toISOString() || agora });
    }
    if (p.respostaTexto) {
      const dup = (p.mensagens||[]).some(x => x.texto === p.respostaTexto && x.autor === 'secretaria');
      if (!dup) arr.push({ texto:p.respostaTexto, autor:'secretaria', nomeAutor:'Secretaria', em: p.respondidoEm?.toDate?.()?.toISOString() || agora });
    }
    (p.mensagens||[]).forEach(x => arr.push(x));
    arr.push({ texto, autor:'secretaria', nomeAutor:nome, em:agora });

    // Novo registo de histórico no próprio documento
    const novoHist = { acao:'Respondido', detalhe:texto.substring(0,80), por:nome, em:agora };
    const hist = [...(p.historico||[]), novoHist];

    await updateDoc(ref, {
      mensagens:           arr,
      historico:           hist,
      estado:              'respondido',
      ultimaMensagem:      texto.substring(0,80),
      ultimaMensagemEm:    serverTimestamp(),
      naoLidasFuncionario: (p.naoLidasFuncionario||0) + 1,
      naoLidasSecretaria:  0,
      respondidoEm:        serverTimestamp(),
      respondidoPor:       utilizadorActual?.uid
    });

    // Limpar input só após escrita confirmada
    input.value = '';
    // Auditoria separada — não crítica
    addDoc(collection(db,'auditoria'),{coleccao:'pedidos_secretaria',docId:_chatSecId,acao:'Respondido',detalhe:texto.substring(0,80),por:utilizadorActual?.uid,em:serverTimestamp()}).catch(()=>{});
    mostrarNotif('Mensagem enviada!');
  } catch(e) {
    console.error('enviarMensagemSecretaria:', e);
    mostrarNotif('Erro ao enviar: ' + e.message, 'erro');
  }
  if (btn) btn.disabled = false;
};
// Atalho: abrir documentos.html pré-seleccionado com o funcionário do chat activo
window.abrirDocumentosParaFuncionario = async function() {
  if (!_chatSecFuncUid) return;
  const btn = document.getElementById('chat-sec-btn-doc');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class=sgi-pendente aria-hidden=true></i>'; }
  try {
    // Resolver Auth UID → Firestore doc ID via portalUid
    const snap = await getDocs(
      query(collection(db,'funcionarios'), where('portalUid','==',_chatSecFuncUid))
    );
    if (snap.empty) {
      mostrarNotif('Funcionário sem registo activo no sistema.', 'aviso');
      if (btn) { btn.disabled=false; btn.innerHTML=`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z'/><polyline points='14 2 14 8 20 8'/><line x1='16' x2='8' y1='13' y2='13'/><line x1='16' x2='8' y1='17' y2='17'/><line x1='10' x2='8' y1='9' y2='9'/></svg> Gerar doc`; }
      return;
    }
    const docId = snap.docs[0].id;
    const nome  = encodeURIComponent(_chatSecFuncNome || '');
    window.open(`documentos.html?func=${docId}&origem=secretaria&nome=${nome}`, '_blank');
  } catch(e) {
    mostrarNotif('Erro ao abrir documentos: ' + e.message, 'erro');
  }
  if (btn) { btn.disabled=false; btn.innerHTML=`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z'/><polyline points='14 2 14 8 20 8'/><line x1='16' x2='8' y1='13' y2='13'/><line x1='16' x2='8' y1='17' y2='17'/><line x1='10' x2='8' y1='9' y2='9'/></svg> Gerar doc`; }
};

window.fecharConversaSecretaria = async function() {
  if (!_chatSecId) return;
  if (!confirm('Fechar esta conversa? O funcionário não poderá enviar mais mensagens.')) return;
  try {
    await updateDoc(doc(db,'pedidos_secretaria',_chatSecId),{estado:'fechado',fechadoEm:serverTimestamp()});
    addDoc(collection(db,'auditoria'),{coleccao:'pedidos_secretaria',docId:_chatSecId,acao:'Fechado',detalhe:'Conversa encerrada pela secretaria',por:utilizadorActual?.uid,em:serverTimestamp()}).catch(()=>{});
    mostrarNotif('Conversa fechada.');
    fecharChatSecretaria();
  } catch(e){ console.error(e); }
};

// ── Chips de resposta rápida ────────────────────────────────
window.preencherResposta = function(texto) {
  const input = document.getElementById('chat-sec-input');
  if (!input) return;
  input.value = texto;
  input.focus();
  // Seleccionar todo o texto para o operador poder editar facilmente
  input.setSelectionRange(0, texto.length);
  // Auto-resize se textarea
  input.dispatchEvent(new Event('input'));
};

// ── Painel de detalhes do pedido — toggle mobile ────────────
window.toggleDetalhesPedido = function() {
  const painel = document.getElementById('chat-pedido-detalhes');
  const btn    = document.getElementById('chat-btn-ver-pedido');
  if (!painel) return;
  const expandido = painel.classList.toggle('expandido');
  if (btn) btn.innerHTML = expandido ? '✕ Fechar' : `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='8' height='4' x='8' y='2' rx='1' ry='1'/><path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><path d='M12 11h4'/><path d='M12 16h4'/><path d='M8 11h.01'/><path d='M8 16h.01'/></svg> Ver pedido`;
};

// ── Indicador "a escrever…" (para activar quando backend suportar) ──
window.mostrarEscrevendo = function(visivel) {
  const el = document.getElementById('chat-typing-indicator');
  if (el) el.style.display = visivel ? 'flex' : 'none';
};

// ── Histórico de pedido ──────────────────────────────────
window.verHistoricoPedido = async function(id) {
  const modal = document.getElementById('modal-historico-sec');
  const info  = document.getElementById('modal-historico-sec-info');
  const lista = document.getElementById('modal-historico-sec-lista');
  info.textContent = 'A carregar…';
  lista.innerHTML  = '';
  modal.style.display = 'flex';
  try {
    const snap = await getDoc(doc(db,'pedidos_secretaria',id));
    const p = snap.data();
    const assunto = ASSUNTOS_SEC[p.assunto]||p.assunto||'—';
    info.innerHTML = `<strong>${escaparHtml(p.funcionarioNome||'—')}</strong> · ${escaparHtml(assunto)}<br>
      <span style="opacity:.7;font-size:12px">${escaparHtml(p.unidade||'—')} · ${p.criadoEm?.toDate?p.criadoEm.toDate().toLocaleDateString('pt-AO',{day:'2-digit',month:'short',year:'numeric'}):''}</span>`;
    const hist = p.historico || [];
    const ICONES = {'Em análise':'<i class=sgi-pesquisa aria-hidden=true></i>','Respondido':'<i class=sgi-conversa aria-hidden=true></i>','Fechado':'<i class=sgi-fechar aria-hidden=true></i>','Confirmada':'<i class=sgi-verificar aria-hidden=true></i>','Recusada':'<i class=sgi-rejeitar aria-hidden=true></i>','Remarcada':'<i class=sgi-actualizar aria-hidden=true></i>'};
    lista.innerHTML = (hist.length === 0
      ? '<div style="text-align:center;padding:24px;opacity:.5;font-size:13px">Sem registos de alterações ainda</div>'
      : hist.slice().reverse().map(h => {
          const dt = h.em ? new Date(h.em).toLocaleDateString('pt-AO',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—';
          return `<div style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.06)">
            <div style="font-size:18px;line-height:1.2">${ICONES[h.acao]||'•'}</div>
            <div style="flex:1">
              <div style="font-size:13px;font-weight:700;color:var(--txt-pri)">${h.acao}</div>
              ${h.detalhe?`<div style="font-size:12px;color:var(--txt-sec);margin-top:3px">${escaparHtml(h.detalhe.substring(0,120))}</div>`:''}
              <div style="font-size:11px;color:rgba(255,255,255,.3);margin-top:4px">${escaparHtml(h.por||'—')} · ${dt}</div>
            </div>
          </div>`;
        }).join('')
    ) + `<div style="display:flex;gap:12px;padding:12px 0">
      <div style="font-size:18px;line-height:1.2"><i class=sgi-caixa aria-hidden=true></i></div>
      <div>
        <div style="font-size:13px;font-weight:700;color:var(--txt-pri)">Pedido criado</div>
        <div style="font-size:12px;color:var(--txt-sec);margin-top:3px">${escaparHtml((p.mensagem||'').substring(0,80))}</div>
        <div style="font-size:11px;color:rgba(255,255,255,.3);margin-top:4px">${escaparHtml(p.funcionarioNome||'—')} · ${p.criadoEm?.toDate?p.criadoEm.toDate().toLocaleDateString('pt-AO',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):''}</div>
      </div>
    </div>`;
  } catch(e){ console.error(e); info.textContent='Erro ao carregar histórico.'; }
};

// ── WATCHER SECRETARIA — pedidos novos + reuniões pendentes ──
let _unsubPedidosSec = null, _unsubReunioesSec = null, _unsubReunioesConf = null;
let _pedidosNovos = [], _reunioesPend = [], _reunioesConfirmadas = [];

// Para perfis sem o watcher da secretaria (admin, chefe…), os cartões do topo
// da Secretaria eram deixados em "—". Conta uma vez ao abrir a secção.
async function actualizarKpisSecretariaPontual() {
  if (_unsubPedidosSec) return; // a secretaria já recebe estes números em tempo real
  try {
    const [ped, reu] = await Promise.all([
      getDocs(query(collection(db,'pedidos_secretaria'), where('naoLidasSecretaria','>',0))),
      getDocs(query(collection(db,'reunioes'), where('estado','==','pendente')))
    ]);
    const pôr = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    pôr('sec-sb-novos', ped.size); pôr('sec-sb-pend', reu.size); pôr('sec-sb-total', ped.size + reu.size);
  } catch (e) { console.error('KPIs secretaria:', e); }
}

function iniciarWatcherSecretaria() {
  if (_unsubPedidosSec) _unsubPedidosSec();
  if (_unsubReunioesSec) _unsubReunioesSec();
  if (_unsubReunioesConf) _unsubReunioesConf();

  _unsubPedidosSec = onSnapshot(
    query(collection(db,'pedidos_secretaria'), where('naoLidasSecretaria','>',0)),
    snap => { _pedidosNovos = snap.docs.map(d=>({id:d.id,...d.data()})); actualizarSinoSecretaria(); },
    err => console.error('Watcher pedidos sec:',err)
  );
  _unsubReunioesSec = onSnapshot(
    query(collection(db,'reunioes'), where('estado','==','pendente')),
    snap => { _reunioesPend = snap.docs.map(d=>({id:d.id,...d.data()})); actualizarSinoSecretaria(); },
    err => console.error('Watcher reunioes sec:',err)
  );
  // Watcher para reuniões confirmadas (para calcular agenda de hoje)
  _unsubReunioesConf = onSnapshot(
    query(collection(db,'reunioes'), where('estado','==','confirmada')),
    snap => { _reunioesConfirmadas = snap.docs.map(d=>({id:d.id,...d.data()})); actualizarDashHomeSecretaria(); },
    err => console.error('Watcher reunioes conf:',err)
  );
}

function actualizarSinoSecretaria() {
  const nUrgente = _pedidosNovos.length;   // requerem acção
  const nInfo    = _reunioesPend.length;   // pendentes (a gerir)
  const total    = nUrgente + nInfo;
  const lista    = document.getElementById('notif-drop-lista');

  // Badge dual SVG
  actualizarBadgeSino(nUrgente, nInfo);

  // ── Actualizar KPIs da barra de status da Secretaria ──
  const sbNovos = document.getElementById('sec-sb-novos');
  const sbPend  = document.getElementById('sec-sb-pend');
  const sbTotal = document.getElementById('sec-sb-total');
  if (sbNovos) sbNovos.textContent = nUrgente;
  if (sbPend)  sbPend.textContent  = nInfo;
  if (sbTotal) sbTotal.textContent = total;

  if (!lista) return;

  // Construir lista de items normalizada para o renderizador genérico
  const items = [];

  _pedidosNovos.forEach(p => {
    if (_notifDispensadas.has(p.id)) return;
    const assunto = ASSUNTOS_SEC[p.assunto] || p.assunto || '—';
    items.push({
      id:       p.id,
      tipo:     'urgente',
      icon:     `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='20' height='16' x='2' y='4' rx='2'/><path d='m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'/></svg>`,
      icClasse: 'notif-ic-pend',
      titulo:   p.funcionarioNome || '—',
      sub:      assunto + (p.naoLidasSecretaria > 1 ? ` · ${p.naoLidasSecretaria} msgs` : ''),
      href:     '#',
      onclick:  `mostrarSecção('secretaria');filtrarSecretaria('pedidos',document.getElementById('tab-sec-pedidos'))`,
      ts:       p.ultimaMensagemEm || p.criadoEm || null,
    });
  });

  _reunioesPend.forEach(r => {
    if (_notifDispensadas.has(r.id)) return;
    const dest = DEST_REUNIAO[r.destinatario] || r.destinatario || '—';
    items.push({
      id:       r.id,
      tipo:     'urgente',
      icon:     `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M8 2v4'/><path d='M16 2v4'/><rect width='18' height='18' x='3' y='4' rx='2'/><path d='M3 10h18'/></svg>`,
      icClasse: 'notif-ic-pend',
      titulo:   r.funcionarioNome || '—',
      sub:      dest,
      href:     '#',
      onclick:  `mostrarSecção('secretaria');filtrarSecretaria('reunioes',document.getElementById('tab-sec-reunioes'))`,
      ts:       r.criadoEm || null,
    });
  });

  lista.innerHTML = _renderNotifAgrupada(items);

  // Sincronizar também o dashboard home da secretaria
  actualizarDashHomeSecretaria();
}

// ── M1 fix: população em tempo real do dashboard home da secretaria ──
function actualizarDashHomeSecretaria() {
  const dashEl = document.getElementById('dash-home-secretaria');
  if (!dashEl || dashEl.style.display === 'none') return;

  const nPed = _pedidosNovos.length;
  const nReu = _reunioesPend.length;
  const total = nPed + nReu;

  // Reuniões confirmadas para hoje
  const hoje = new Date().toISOString().split('T')[0]; // "YYYY-MM-DD"
  const nConf = _reunioesConfirmadas.filter(r => {
    if (!r.dataPreferida) return false;
    if (r.dataPreferida?.toDate) {
      return r.dataPreferida.toDate().toISOString().split('T')[0] === hoje;
    }
    return r.dataPreferida === hoje;
  }).length;

  // KPIs — números
  const elPed  = document.getElementById('sh-kpi-pedidos-novos');
  const elReu  = document.getElementById('sh-kpi-reunioes-pend');
  const elConf = document.getElementById('sh-kpi-reunioes-conf');
  const elTot  = document.getElementById('sh-kpi-total-aberto');
  if (elPed)  elPed.textContent  = nPed;
  if (elReu)  elReu.textContent  = nReu;
  if (elConf) elConf.textContent = nConf;
  if (elTot)  elTot.textContent  = total;

  // Urgência contextual: fundo âmbar + número âmbar quando há pedidos novos
  const kpiPedCard = document.getElementById('sh-kpi-card-pedidos');
  if (kpiPedCard) kpiPedCard.classList.toggle('kpi-urgente', nPed > 0);

  // Verde "hoje": só quando há reuniões confirmadas para hoje
  const kpiConfCard = document.getElementById('sh-kpi-card-conf');
  if (kpiConfCard) kpiConfCard.classList.toggle('kpi-hoje', nConf > 0);

  // Badge pedidos
  const badgePed = document.getElementById('sh-fila-pedidos-badge');
  if (badgePed) badgePed.textContent = nPed;

  // Fila pedidos (máx 5)
  const listaPed = document.getElementById('sh-fila-pedidos-lista');
  if (listaPed) {
    if (nPed === 0) {
      listaPed.innerHTML = '<div class="sec-home-fila-vazio"><i class=sgi-verificar aria-hidden=true></i> Sem pedidos novos</div>';
    } else {
      listaPed.innerHTML = _pedidosNovos.slice(0, 5).map(p => {
        const assunto = ASSUNTOS_SEC[p.assunto] || p.assunto || '—';
        const data = p.criadoEm?.toDate
          ? p.criadoEm.toDate().toLocaleDateString('pt-AO', { day:'2-digit', month:'short' })
          : '—';
        return `<div class="sec-home-item"
          onclick="mostrarSecção('secretaria');filtrarSecretaria('pedidos',document.getElementById('tab-sec-pedidos'))">
          <div class="sec-home-item-ic"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></div>
          <div class="sec-home-item-corpo">
            <div class="sec-home-item-nome">${escaparHtml(p.funcionarioNome || '—')}</div>
            <div class="sec-home-item-meta">${escaparHtml(assunto)} · ${escaparHtml(data)}</div>
          </div>
          <span class="sec-home-item-estado estado-novo">Novo</span>
        </div>`;
      }).join('');
    }
  }

  // Badge reuniões
  const badgeReu = document.getElementById('sh-fila-reunioes-badge');
  if (badgeReu) badgeReu.textContent = nReu;

  // Fila reuniões (máx 4)
  const listaReu = document.getElementById('sh-fila-reunioes-lista');
  if (listaReu) {
    if (nReu === 0) {
      listaReu.innerHTML = '<div class="sec-home-fila-vazio"><i class=sgi-verificar aria-hidden=true></i> Sem reuniões pendentes</div>';
    } else {
      listaReu.innerHTML = _reunioesPend.slice(0, 4).map(r => {
        const dest = DEST_REUNIAO[r.destinatario] || r.destinatario || '—';
        const data = r.dataPreferida || (r.criadoEm?.toDate
          ? r.criadoEm.toDate().toLocaleDateString('pt-AO', { day:'2-digit', month:'short' })
          : '—');
        return `<div class="sec-home-item"
          onclick="mostrarSecção('secretaria');filtrarSecretaria('reunioes',document.getElementById('tab-sec-reunioes'))">
          <div class="sec-home-item-ic reuniao"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg></div>
          <div class="sec-home-item-corpo">
            <div class="sec-home-item-nome">${escaparHtml(r.funcionarioNome || '—')}</div>
            <div class="sec-home-item-meta">${escaparHtml(dest)} · ${escaparHtml(data)}</div>
          </div>
          <span class="sec-home-item-estado estado-pendente">Pendente</span>
        </div>`;
      }).join('');
    }
  }
}

// ══════════════════════════════════════════════════════════
//  SESSÕES ACTIVAS — leitura e expulsão remota
// ══════════════════════════════════════════════════════════
window.carregarSessoesActivas = async function() {
  if (!_exigirPerfil(['admin','chefe','director'])) return;
  const el = document.getElementById('lista-sessoes-activas');
  el.innerHTML = '<div class="vazio-estado"><p><i class=sgi-pendente aria-hidden=true></i> A carregar…</p></div>';
  try {
    // Utilizadores com sessaoToken definido (não null) = sessão activa
    const snap = await getDocs(query(
      collection(db,'utilizadores'),
      where('sessaoToken','!=',null)
    ));
    desenharSessoesLateral(snap);   // Fase 37
    if (snap.empty) {
      el.innerHTML = '<div class="vazio-estado"><div class="icone"><i class=sgi-ponto aria-hidden=true></i></div><p>Nenhuma sessão activa.</p></div>';
      return;
    }
    let html = '';
    snap.forEach(d => {
      const u = d.data(), uid = d.id;
      const acesso = u.ultimoAcesso?.toDate ? fmtData(u.ultimoAcesso.toDate()) : '—';
      const disp = u.dispositivo
        ? u.dispositivo.includes('Mobile') ? `<svg width="14" height="14" xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='14' height='20' x='5' y='2' rx='2' ry='2'/><path d='M12 18h.01'/></svg> Móvel` : `<svg width="14" height="14" xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='20' height='14' x='2' y='3' rx='2'/><path d='M8 21h8'/><path d='M12 17v4'/></svg> Computador`
        : '—';
      const isSelf = uid === utilizadorActual?.uid;
      const btnExpulsar = isSelf
        ? `<span style="font-size:11px;color:var(--neu-400)">Tu</span>`
        : `<button class="btn-expulsar"
             data-uid="${uid}"
             data-nome="${escaparHtml(u.nome||u.email||'—')}"
             onclick="expulsarSessao(this.dataset.uid, this.dataset.nome)"
             style="display:inline-flex;align-items:center;gap:5px"><svg width="13" height="13" xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4'/><polyline points='16 17 21 12 16 7'/><line x1='21' x2='9' y1='12' y2='12'/></svg> Expulsar</button>`;
      html += `<div class="sa-item">
        <div class="sa-pulse"></div>
        <div class="sa-info">
          <div class="sa-nome">${escaparHtml(u.nome||u.email||uid)}</div>
          <div class="sa-det">${etiquetasPerfil[u.perfil]||escaparHtml(u.perfil||'—')} · ${disp} · ${acesso}</div>
        </div>
        ${btnExpulsar}
      </div>`;
    });
    el.innerHTML = html;
  } catch(e) {
    console.error(e);
    el.innerHTML = '<div class="vazio-estado"><p><i class=sgi-aviso aria-hidden=true></i> Erro ao carregar sessões activas.</p></div>';
    desenharSessoesLateral(null);   // Fase 37
  }
};

window.expulsarSessao = async function(uid, nome) {
  if (!_exigirPerfil(['admin','chefe','director'])) return;
  if (!confirm(`Expulsar a sessão de ${nome}?\nO utilizador será desligado em segundos.`)) return;
  try {
    // Anular o sessaoToken — o listener no portal detecta e faz logout
    await updateDoc(doc(db,'utilizadores',uid), { sessaoToken: null });
    mostrarNotif(`⏏ Sessão de ${nome} encerrada.`, 'sucesso');
    setTimeout(carregarSessoesActivas, 1500);
  } catch(e) {
    console.error(e);
    mostrarNotif('Erro ao expulsar sessão.', 'erro');
  }
};


// ── Fase 38: barra inferior por perfil + folha «Mais» ─────────
//  Aprovar (admin, director, chefe, técnico): Início · Aprovações · Documentos · Mais
//  Secretaria: Início · Secretaria · Cadastro · Mais
//  Restantes (funcionário, chefe de unidade): Início · Alertas
const _MBN_SVG = {
  mais: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'
};
let _mbnRoles = [];
function _mbnSec(i) { return i.id === "index" ? "dashboard" : (i.href.startsWith("index.html#") ? i.href.slice(11) : ""); }
function construirNavMovel(roles) {
  const nav = document.getElementById("mobile-bottom-nav");
  if (!nav || !window.SIGDOC_NAV) return;
  _mbnRoles = roles;
  const todos = SIGDOC_NAV.itens().flatMap(g => g.itens).filter(i => i.perfis.some(r => roles.includes(r)));
  const tem = id => todos.find(i => i.id === id);
  const fav = tem("aprovacoes") ? ["aprovacoes", "portal"] : (tem("secretaria") ? ["secretaria", "cadastro"] : []);
  const botoes = [tem("index") || { id: "index", icon: "casa", texto: "Início", href: "index.html", perfis: [] }]
    .concat(fav.map(tem).filter(Boolean));
  const sobram = todos.filter(i => !botoes.includes(i)).length;
  let html = botoes.map((i, k) => {
    const sec = _mbnSec(i);
    const txt = k === 0 ? "Início" : i.texto;
    const ic = k === 0 ? SIGDOC_NAV.icone("casa") : SIGDOC_NAV.icone(i.icon);
    const idBtn = sec ? `mbn-${sec}` : `mbn-p-${i.id}`;
    const badge = i.id === "secretaria" ? '<span class="mbn-badge" id="mbn-badge-sec" style="display:none"></span>'
                : i.id === "aprovacoes" ? '<span class="mbn-badge" style="display:none"></span>' : "";
    const attr = sec ? `onclick="mbnIr('${sec}')"` : `onclick="location.href='${i.href}'"`;
    return `<button type="button" class="mbn-item${k === 0 ? " activo" : ""}" id="${idBtn}" data-pagina="${escaparHtml(i.id)}" ${attr}><span class="mbn-ic" aria-hidden="true">${ic}</span><span class="mbn-txt">${escaparHtml(txt)}</span>${badge}</button>`;
  }).join("");
  if (sobram > 0) html += `<button type="button" class="mbn-item" id="mbn-mais" aria-haspopup="dialog" aria-controls="mais-folha" onclick="abrirMaisMovel()"><span class="mbn-ic" aria-hidden="true"><svg viewBox="0 0 24 24">${_MBN_SVG.mais}</svg></span><span class="mbn-txt">Mais</span></button>`;
  else html += `<button type="button" class="mbn-item" id="mbn-notif" onclick="toggleDropdownNotif(event)"><span class="mbn-ic" aria-hidden="true"><svg viewBox="0 0 24 24">${_MBN_SVG.sino}</svg></span><span class="mbn-txt">Alertas</span><span class="mbn-badge" id="mbn-badge-notif" style="display:none"></span></button>`;
  nav.innerHTML = html;
  nav.classList.add("mbn-v2");
  try { sincronizarBadgesMobile(); } catch (_) {}
  // Aprovações: reaproveita o número já mostrado no menu lateral
  const sb = document.querySelector('#sb-nav .nav-item[data-pagina="aprovacoes"] .sb-badge');
  if (sb) _badgeMenuDashboard("aprovacoes", parseInt(sb.textContent) || 0);
}
window.abrirMaisMovel = function () {
  const folha = document.getElementById("mais-folha"), fundo = document.getElementById("mais-fundo"), lista = document.getElementById("mais-lista");
  if (!folha || !lista || !window.SIGDOC_NAV) return;
  const rotulo = l => l.charAt(0) + l.slice(1).toLowerCase();
  lista.innerHTML = SIGDOC_NAV.itens().map(g => {
    const itens = g.itens.filter(i => i.perfis.some(r => _mbnRoles.includes(r)) && i.id !== "index").map(i => {
      const sec = _mbnSec(i);
      const ic = `<span class="mais-ic" aria-hidden="true">${SIGDOC_NAV.icone(i.icon)}</span>`;
      return sec
        ? `<a class="mais-item" href="#${sec}" data-sec="${sec}">${ic}<span>${escaparHtml(i.texto)}</span></a>`
        : `<a class="mais-item" href="${escaparHtml(i.href)}"${i.novo ? ' target="_blank" rel="noopener"' : ""}>${ic}<span>${escaparHtml(i.texto)}</span></a>`;
    }).join("");
    return itens ? `<div class="mais-grupo">${escaparHtml(rotulo(g.label))}</div>${itens}` : "";
  }).join("");   // Fase 40: «Terminar sessão» passou para o painel da conta (avatar), também no telemóvel
  lista.querySelectorAll("[data-sec]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); fecharMaisMovel(); mbnIr(a.dataset.sec); }));
  folha.hidden = false; fundo.hidden = false;
  requestAnimationFrame(() => { folha.classList.add("aberta"); fundo.classList.add("aberto"); });
  document.getElementById("mbn-mais")?.setAttribute("aria-expanded", "true");
  folha.querySelector(".mais-fechar")?.focus();
  document.addEventListener("keydown", _maisEsc);
};
function _maisEsc(e) { if (e.key === "Escape") fecharMaisMovel(); }
window.fecharMaisMovel = function () {
  const folha = document.getElementById("mais-folha"), fundo = document.getElementById("mais-fundo");
  if (!folha || folha.hidden) return;
  folha.classList.remove("aberta"); fundo.classList.remove("aberto");
  document.removeEventListener("keydown", _maisEsc);
  const b = document.getElementById("mbn-mais"); if (b) { b.setAttribute("aria-expanded", "false"); b.focus(); }
  setTimeout(() => { folha.hidden = true; fundo.hidden = true; }, 180);
};
document.getElementById("mais-fundo")?.addEventListener("click", () => fecharMaisMovel());

// ── Bottom nav mobile ────────────────────────────────────────
window.mbnIr = function(seccao) {
  mostrarSecção(seccao);
  document.querySelectorAll('.mbn-item').forEach(b => b.classList.remove('activo'));
  const btn = document.getElementById('mbn-' + seccao);
  if (btn) btn.classList.add('activo');
};

function sincronizarBadgesMobile() {
  const secBadge   = document.getElementById('mbn-badge-sec');
  const badgeSvg   = document.getElementById('sino-badge-svg');
  if (secBadge && badgeSvg) {
    const numEl = document.getElementById('sino-badge-num');
    const n = numEl ? parseInt(numEl.textContent) || 0 : 0;
    secBadge.textContent = n > 0 ? n : '';
    secBadge.style.display = n > 0 ? 'flex' : 'none';
  }
  const notifBadge = document.getElementById('mbn-badge-notif');
  const dot        = document.getElementById('notif-dot');
  if (notifBadge && dot) {
    const vis = dot.style.display !== 'none' && dot.className.includes('visivel');
    notifBadge.style.display = vis ? 'flex' : 'none';
  }
}
// C13 fix: polling removido — sincronizarBadgesMobile() é agora chamada
// directamente em actualizarBadgeSino(), reagindo a cada mudança real.
sincronizarBadgesMobile(); // chamada inicial para estado de arranque