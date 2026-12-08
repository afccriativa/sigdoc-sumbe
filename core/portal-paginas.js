/* ══ SIGDOC-SUMBE · Portal do Funcionário v2 · Documentos, Novo pedido, Secretaria e Perfil (Fases 6b e 6c) ══
   Aditivo: não altera a lógica do portal-app.js. Observa o que ele desenha e acrescenta
     - Documentos: filtros (Todos / Em análise / Disponíveis / Rejeitados) e pesquisa,
       aplicados à lista que o portal-app.js já desenha em #lista-docs-meus;
     - Novo pedido: indicador de etapas (Escolher · Preencher · Confirmar), título do
       formulário conforme o tipo e os dados do funcionário em modo só de leitura. ══ */
(function () {
  "use strict";

  /* ───────── Documentos: filtros e pesquisa ───────── */
  const GRUPO = { // classe do estado (portal-app.js) → filtro
    "est-nova": "analise", "est-processando": "analise",
    "est-aprovado": "disponivel", "est-rejeitado": "rejeitado"
  };
  let filtro = "todos";
  const norm = t => (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function aplicarFiltro() {
    const lista = document.getElementById("lista-docs-meus");
    const vazio = document.getElementById("pv-filtro-vazio");
    if (!lista) return;
    const termo = norm(document.getElementById("pv-docs-pesquisa")?.value.trim());
    const itens = lista.querySelectorAll(".item-doc-portal");
    let visiveis = 0;
    itens.forEach(it => {
      const badge = it.querySelector(".badge-est-portal");
      const grupo = badge ? (Object.keys(GRUPO).find(c => badge.classList.contains(c)) || "") : "";
      const okFiltro = filtro === "todos" || GRUPO[grupo] === filtro;
      const okTermo = !termo || norm(it.textContent).includes(termo);
      const mostra = okFiltro && okTermo;
      it.hidden = !mostra;
      if (mostra) visiveis++;
    });
    if (vazio) vazio.hidden = !(itens.length && !visiveis);
  }

  function ligarDocumentos() {
    const chips = document.querySelectorAll(".pv-chip[data-filtro]");
    chips.forEach(ch => ch.addEventListener("click", () => {
      filtro = ch.dataset.filtro;
      chips.forEach(c => c.setAttribute("aria-pressed", String(c === ch)));
      aplicarFiltro();
    }));
    const pesq = document.getElementById("pv-docs-pesquisa");
    if (pesq) pesq.addEventListener("input", aplicarFiltro);
    const lista = document.getElementById("lista-docs-meus");
    if (lista) new MutationObserver(aplicarFiltro).observe(lista, { childList: true });
  }

  /* ───────── Novo pedido: etapas, título e dados fixos ───────── */
  const TITULOS = {
    "guia-ferias": "Dados da Guia de Férias",
    "declaracao-servico": "Dados da Declaração de Adiantamento",
    "guia-medica": "Dados da Guia Médica",
    "oficio": "Dados do Ofício / Nota"
  };

  function etapaActual() {
    const rev = document.getElementById("overlay-revisao-pedido");
    if (rev && rev.classList.contains("activo")) return 2;
    const form = document.getElementById("form-solicitacao-extra");
    if (form && form.style.display !== "none") return 1;
    return 0;
  }

  function actualizarPedido() {
    const passos = document.querySelectorAll("#pv-passos li");
    const e = etapaActual();
    passos.forEach((li, i) => {
      li.classList.toggle("activo", i === e);
      li.classList.toggle("feito", i < e);
      if (i === e) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    // título conforme o tipo seleccionado
    const sel = document.querySelector("#tipos-doc-grid .tipo-card.seleccionado");
    const tit = document.getElementById("pv-form-titulo");
    if (sel && tit) {
      const m = (sel.getAttribute("onclick") || "").match(/seleccionarTipo\('([^']+)'/);
      tit.textContent = (m && TITULOS[m[1]]) || "Dados do pedido";
    }
    // dados do funcionário (os mesmos que o Início já mostra)
    [["pv-fx-nome", "pcv-nome"], ["pv-fx-numero", "pcv-numero"], ["pv-fx-unidade", "pcv-unidade"]].forEach(([dst, src]) => {
      const d = document.getElementById(dst), o = document.getElementById(src);
      if (d && o && o.textContent.trim()) d.textContent = o.textContent.trim();
    });
  }

  function ligarPedido() {
    const form = document.getElementById("form-solicitacao-extra");
    const rev = document.getElementById("overlay-revisao-pedido");
    const grelha = document.getElementById("tipos-doc-grid");
    const obs = new MutationObserver(actualizarPedido);
    if (form) obs.observe(form, { attributes: true, attributeFilter: ["style"] });
    if (rev) obs.observe(rev, { attributes: true, attributeFilter: ["class"] });
    if (grelha) obs.observe(grelha, { attributes: true, subtree: true, attributeFilter: ["class"] });
    // os cartões de tipo passam a ser operáveis por teclado
    document.querySelectorAll("#tipos-doc-grid .tipo-card").forEach(c => {
      c.setAttribute("role", "button");
      c.setAttribute("tabindex", "0");
      c.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); c.click(); } });
    });
    actualizarPedido();
  }

  /* ───────── Secretaria e Perfil (Fase 6c) ───────── */
  function ligarSecretaria() {
    const tabs = document.querySelectorAll(".subtab-sec");
    const sinc = () => tabs.forEach(t => t.setAttribute("aria-pressed", String(t.classList.contains("activo"))));
    tabs.forEach(t => new MutationObserver(sinc).observe(t, { attributes: true, attributeFilter: ["class"] }));
    sinc();
  }
  function marcarEmFalta() {
    document.querySelectorAll("#perfil-grelha .perf-campo .valor").forEach(v => {
      const t = v.textContent.trim();
      if (t === "—" || t === "-" || t === "") { v.textContent = "Em falta"; v.classList.add("pv-falta"); }
    });
  }
  function esconderVazios() {
    ["perf-vinculo", "perf-estado", "perf-sub"].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      el.classList.toggle("pv-vazio", /^[\s—·-]*$/.test(el.textContent));
    });
  }
  function ligarPerfil() {
    const g = document.getElementById("perfil-grelha");
    if (g) new MutationObserver(marcarEmFalta).observe(g, { childList: true });
    ["perf-vinculo", "perf-estado", "perf-sub"].forEach(id => {
      const el = document.getElementById(id);
      if (el) new MutationObserver(esconderVazios).observe(el, { childList: true, characterData: true, subtree: true });
    });
    marcarEmFalta(); esconderVazios();
  }

  function iniciar() { ligarDocumentos(); ligarPedido(); ligarSecretaria(); ligarPerfil(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
