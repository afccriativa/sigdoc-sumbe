/* ══ SIGDOC-SUMBE · Portal do Funcionário · cartão "Em curso" do Início (Fase 6a) ══
   Mostra o pedido mais recente que ainda não terminou, com as etapas reais:
     Enviado → Em análise → Pronto
   Estados usados pelo sistema (não se inventa nenhum passo):
     solicitações: nova → processando → concluida | rejeitada
     documentos:   gerado / pendente → aprovado | rejeitado
   Recebe os dados do portal-app.js pelo evento "sigdoc:portal-dados"
   (o mesmo conjunto que alimenta a Actividade recente). Não faz leituras ao Firestore. ══ */
(function () {
  "use strict";

  const TIPOS = {
    "guia-ferias": "Guia de Férias",
    "guia-medica": "Guia Médica",
    "declaracao-servico": "Declaração de Adiantamento Salarial",
    "oficio": "Ofício / Nota"
  };
  const ABERTOS = ["nova", "processando", "pendente", "gerado"];
  const ETAPAS = ["Enviado", "Em análise", "Pronto"];

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dataDe = s => {
    const t = s.criadaEm?.toDate ? s.criadaEm.toDate() : (s.geradoEm?.toDate ? s.geradoEm.toDate() : null);
    return t ? t.toLocaleDateString("pt-AO", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  };
  const nomeTipo = s => {
    const t = s.tipo || s.tipoDocumento || "";
    return TIPOS[t] || (t ? t.replace(/-/g, " ").replace(/^./, c => c.toUpperCase()) : "Pedido");
  };
  const detalhe = s => {
    const t = s.tipo || s.tipoDocumento || "";
    if (t === "guia-medica") return s.unidadeSanitariaFinal || s.unidadeSanitaria || "";
    return "";
  };

  // Etapa actual (0..2), se terminou e se foi rejeitado; e a frase que explica o momento
  function situacao(s) {
    const e = s.estado || "nova";
    const doc = s._origem === "documento";
    if (e === "rejeitada" || e === "rejeitado")
      return { etapa: 1, rejeitado: true, frase: s.motivoRejeicao ? "Motivo: " + s.motivoRejeicao : "O pedido foi rejeitado. Abra os detalhes para ver o motivo." };
    if (e === "concluida" || e === "aprovado")
      return { etapa: 3, frase: "O documento está pronto." };
    if (e === "processando")
      return { etapa: 1, frase: "O RH está a tratar o seu pedido." };
    if (doc) return { etapa: 1, frase: "O documento foi emitido e aguarda a aprovação da chefia." };
    return { etapa: 1, aguarda: true, frase: "O pedido chegou ao RH e aguarda ser tratado." };
  }

  function etapasHtml(sit) {
    return '<ol class="pv-etapas" aria-label="Progresso do pedido">' + ETAPAS.map((nome, i) => {
      let cls = "futura", marca = String(i + 1), estado = "por fazer";
      if (i < sit.etapa) { cls = "feita"; marca = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'; estado = "concluído"; }
      if (i === sit.etapa && sit.etapa < 3) {
        cls = sit.rejeitado ? "rejeitada" : (sit.aguarda ? "actual aguarda" : "actual");
        estado = sit.rejeitado ? "rejeitado" : "etapa actual";
        if (sit.rejeitado) marca = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
      }
      const rotulo = (sit.rejeitado && i === sit.etapa) ? "Rejeitado" : nome;
      return `<li class="pv-etapa ${cls}"><span class="pv-etapa-marca">${marca}</span><span class="pv-etapa-nome">${rotulo}<span class="pv-sr"> (${estado})</span></span></li>`;
    }).join("") + "</ol>";
  }

  function badge(sit) {
    if (sit.rejeitado) return '<span class="pv-pill pv-pill-erro">Rejeitado</span>';
    if (sit.etapa >= 3) return '<span class="pv-pill pv-pill-ok">Pronto</span>';
    if (sit.aguarda) return '<span class="pv-pill pv-pill-info">Enviado</span>';
    return '<span class="pv-pill pv-pill-atencao">Em análise</span>';
  }

  function desenhar(itens) {
    const el = document.getElementById("pv-curso");
    if (!el) return;
    const lista = Array.isArray(itens) ? itens : [];
    const abertos = lista.filter(s => ABERTOS.includes(s.estado || "nova"));
    // sem nada em curso: mostra o mais recente se mudou de estado nos últimos 7 dias, senão um convite
    let alvo = abertos[0];
    if (!alvo) {
      const recente = lista[0];
      const t = recente && ["concluidoEm", "rejeitadoEm", "aprovadoEm", "processadoEm", "criadaEm", "geradoEm"]
        .map(k => recente[k]?.toDate?.()).find(Boolean);
      if (recente && t && (Date.now() - t.getTime()) < 7 * 864e5) alvo = recente;
    }
    if (!alvo) {
      el.innerHTML =
        '<div class="pv-curso-vazio">' +
          '<div><h2 class="pv-h2">Nenhum pedido em curso</h2>' +
          '<p>Quando pedir um documento, vai acompanhar aqui cada etapa até ficar pronto.</p></div>' +
          '<button type="button" class="pv-btn pv-btn-prim" onclick="navegarAba(\'aba-solicitar\')">Pedir um documento</button>' +
        '</div>';
      return;
    }
    const sit = situacao(alvo);
    const num = alvo.numGuia && alvo.anoGuia ? ` · Guia nº <span class="pv-mono">${esc(alvo.numGuia + "/" + alvo.anoGuia)}</span>` : "";
    const det = detalhe(alvo);
    const data = dataDe(alvo);
    const outros = abertos.length > 1
      ? `<button type="button" class="pv-link" onclick="navegarAba('aba-meus-docs')">+${abertos.length - 1} em curso</button>` : "";
    const verDoc = (sit.etapa >= 3 && alvo._origem === "documento" && alvo.htmlArquivo)
      ? `<button type="button" class="pv-btn pv-btn-prim" onclick="abrirVisualizacaoPortal('${esc(alvo.id)}')">Ver documento</button>` : "";
    el.innerHTML =
      '<div class="pv-curso-cab">' +
        `<div><span class="pv-sobre">${abertos.length ? "Em curso" : "Último pedido"}</span>` +
        `<h2 class="pv-curso-titulo">${esc(nomeTipo(alvo))}${det ? " · " + esc(det) : ""}</h2>` +
        `<p class="pv-curso-meta">${data ? "Enviado em <span class=\"pv-mono\">" + esc(data) + "</span>" : ""}${num}</p></div>` +
        badge(sit) +
      "</div>" +
      etapasHtml(sit) +
      '<div class="pv-curso-rodape">' +
        `<p class="${sit.rejeitado ? "pv-erro-txt" : ""}">${esc(sit.frase)}</p>` +
        '<div class="pv-curso-accoes">' + outros + verDoc +
        `<button type="button" class="pv-link" onclick="abrirDetalheDoc('${esc(alvo.id)}','${esc(alvo._origem || "solicitacao")}')">Ver detalhes</button></div>` +
      "</div>";
  }

  window.addEventListener("sigdoc:portal-dados", e => desenhar(e.detail));
  // se os dados chegaram antes deste ficheiro
  document.addEventListener("DOMContentLoaded", () => { if (window._minhasSolicitacoes) desenhar(window._minhasSolicitacoes); });
  // funcionário sem ficha associada: o portal-app.js não envia dados; mostrar o convite
  setTimeout(() => { const el = document.getElementById("pv-curso"); if (el && el.querySelector(".pv-curso-carregar")) desenhar([]); }, 8000);
})();
