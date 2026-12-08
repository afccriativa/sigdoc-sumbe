/**
 * SIGDOC-SUMBE — core/verificacao.js  (Fase 5 · Dez/2026)
 * Código de verificação + QR impresso nos documentos.
 *
 * Fluxo: ao clicar "Guardar Documento", documentos.html gera um código,
 * coloca o QR no documento (antes de arquivar o HTML) e grava
 * verificacoes/{codigo} com dados mínimos e públicos. A página
 * verificar.html lê esse registo sem login.
 *
 * Requer core/vendor/qrcode-generator.js (MIT, Kazuhiko Arase) carregado antes.
 */
(function () {
  "use strict";

  // Sempre o endereço de produção: um documento impresso a partir de uma
  // pré-visualização do Cloudflare continua a apontar para o site oficial.
  var BASE = "https://sigdoc-sumbe.pages.dev";
  // Sem 0/O, 1/I/L: o código também se escreve à mão.
  var ALFABETO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  var TAMANHO = 10;

  function novoCodigo() {
    var bytes = new Uint8Array(TAMANHO);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    var c = "";
    for (var i = 0; i < TAMANHO; i++) c += ALFABETO[bytes[i] % ALFABETO.length];
    return c;
  }

  function normalizarCodigo(txt) {
    return String(txt || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  }

  function codigoValido(c) {
    if (c.length !== TAMANHO) return false;
    for (var i = 0; i < c.length; i++) if (ALFABETO.indexOf(c[i]) < 0) return false;
    return true;
  }

  function formatarCodigo(c) {
    c = normalizarCodigo(c);
    return c.length === TAMANHO ? c.slice(0, 5) + "-" + c.slice(5) : c;
  }

  function urlVerificacao(c) {
    return BASE + "/verificar?c=" + encodeURIComponent(normalizarCodigo(c));
  }

  // "AUGUSTO FAZTUDO CHINJILA" -> "Augusto F. C."
  var PARTICULAS = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };
  function abreviarNome(nome) {
    var partes = String(nome || "").trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return "";
    var cap = function (p) { p = p.toLowerCase(); return p.charAt(0).toUpperCase() + p.slice(1); };
    var out = [cap(partes[0])];
    for (var i = 1; i < partes.length; i++) {
      if (PARTICULAS[partes[i].toLowerCase()]) continue;
      out.push(partes[i].charAt(0).toUpperCase() + ".");
    }
    return out.join(" ");
  }

  function qrDataURL(texto) {
    if (typeof window.qrcode !== "function") throw new Error("qrcode-generator não carregado");
    var qr = window.qrcode(0, "M");
    qr.addData(texto);
    qr.make();
    return qr.createDataURL(4, 0); // GIF a preto e branco; o tamanho final é dado em mm
  }

  // Bloco impresso. Estilos inline (com !important, porque os modelos têm regras
  // de impressão fortes): o HTML vai para o arquivo e para a impressão.
  function blocoHTML(codigo, ladoMm, emLinha) {
    var lado = ladoMm || 18;
    var t = "font-family:Arial,Helvetica,sans-serif !important;color:#000 !important;line-height:1.2 !important;margin:0 !important;";
    var img = '<img src="' + qrDataURL(urlVerificacao(codigo)) + '" alt="Código QR de verificação" style="display:block;flex:none;' +
        'width:' + lado + 'mm !important;height:' + lado + 'mm !important;image-rendering:pixelated;' + (emLinha ? '' : 'margin:0 auto 1mm !important;') + '"/>';
    var txt =
      '<div style="' + t + 'font-size:6.5pt !important;font-weight:normal !important;">Verificar autenticidade</div>' +
      '<div style="' + t + 'font-size:7pt !important;font-weight:bold !important;letter-spacing:.3pt;">' + formatarCodigo(codigo) + '</div>' +
      '<div style="' + t + 'font-size:5.5pt !important;font-weight:normal !important;">sigdoc-sumbe.pages.dev/verificar</div>';
    if (emLinha) {
      return '<div class="sigdoc-verif" data-codigo="' + normalizarCodigo(codigo) + '" style="' + t +
        'display:flex !important;align-items:center;gap:2mm;margin-top:3mm !important;text-align:left !important;">' +
        img + '<div>' + txt + '</div></div>';
    }
    return '<div class="sigdoc-verif" data-codigo="' + normalizarCodigo(codigo) + '" style="' + t +
        'position:absolute;z-index:5;width:' + (lado + 14) + 'mm;text-align:center !important;">' + img + txt + '</div>';
  }

  // Onde fica o QR em cada modelo (sítio que não toca em texto nem assinaturas).
  var POSICOES = [
    { sel: ".gm-pagina",  primeira: true,  css: "right:12mm;top:10mm;",   lado: 18 }, // Guia Médica: canto superior direito da 1.ª página, longe da assinatura e do carimbo do médico
    { sel: ".ds-pagina",  primeira: true,  css: "right:12mm;bottom:8mm;", lado: 18 }, // Declaração
    { sel: ".doc-metade .doc-ass-col.esquerda", primeira: false, emLinha: true, lado: 14 } // Guia de Férias: por baixo da data de apresentação, nas duas vias
  ];

  function inserirNoDocumento(area, codigo) {
    if (!area) return 0;
    area.querySelectorAll(".sigdoc-verif").forEach(function (n) { n.remove(); });
    var postos = 0;
    for (var i = 0; i < POSICOES.length; i++) {
      var p = POSICOES[i];
      var alvos = area.querySelectorAll(p.sel);
      if (!alvos.length) continue;
      var lista = p.primeira ? [alvos[0]] : Array.prototype.slice.call(alvos);
      lista.forEach(function (el) {
        if (!p.emLinha && getComputedStyle(el).position === "static") el.style.position = "relative";
        var tmp = document.createElement("div");
        tmp.innerHTML = blocoHTML(codigo, p.lado, p.emLinha);
        var bloco = tmp.firstChild;
        if (p.css) bloco.setAttribute("style", bloco.getAttribute("style") + p.css);
        el.appendChild(bloco);
        postos++;
      });
      break;
    }
    return postos;
  }

  window.SIGDOC_VERIF = {
    novoCodigo: novoCodigo,
    normalizarCodigo: normalizarCodigo,
    codigoValido: codigoValido,
    formatarCodigo: formatarCodigo,
    urlVerificacao: urlVerificacao,
    abreviarNome: abreviarNome,
    inserirNoDocumento: inserirNoDocumento
  };
})();
