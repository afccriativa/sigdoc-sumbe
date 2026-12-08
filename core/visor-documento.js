/* ══ SIGDOC-SUMBE · Visor de documentos (partilhado) ═══════════════════════
   Criado na Fase 3i para Documentos; passou a módulo comum na Fase 3k
   (Documentos e Aprovações). Ajusta o documento à largura disponível e
   oferece zoom. É aditivo: observa a área e reage ao que o código de cada
   página lá coloca; não mexe na geração nem na impressão.

   Uso:
     SIGDOC_Visor.ligar({
       area:      elemento com scroll onde o documento aparece,
       alvo:      () => ({ fora, dentro }) | null   // fora = caixa que recebe o tamanho final
                                                   // dentro = elemento escalado
       observar:  [elementos cujo conteúdo muda]   // opcional (por omissão: area)
     });
   Medida natural da folha:
     - Guia Médica: cada .gm-pagina (A4)
     - Guia de Férias / Declaração: largura fixa do contentor (2 vias lado a lado);
       o conteúdo interno usa width:100%, por isso não se mede por max-content. ══ */
(function () {
  "use strict";
  const NIVEIS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];
  const CHAVE = "sigdoc.visor";

  function ligar(op) {
    const area = op && op.area;
    if (!area || !window.ResizeObserver || area.__visor) return;
    area.__visor = true;

    let modo = "ajustar", zoom = 1, escalaActual = 1, ultimaLargura = 0;
    try { const g = JSON.parse(localStorage.getItem(CHAVE) || "null"); if (g && g.modo === "manual") { modo = "manual"; zoom = +g.zoom || 1; } } catch (e) {}

    const barra = document.createElement("div");
    barra.className = "visor-barra"; barra.hidden = true;
    barra.setAttribute("role", "toolbar"); barra.setAttribute("aria-label", "Tamanho da pré-visualização");
    barra.innerHTML =
      '<button type="button" data-accao="ajustar">Ajustar à largura</button>' +
      '<button type="button" data-accao="real">Tamanho real</button>' +
      '<span class="visor-sep" aria-hidden="true"></span>' +
      '<button type="button" class="visor-icone" data-accao="menos" aria-label="Reduzir" title="Reduzir">−</button>' +
      '<output class="visor-pct" aria-live="polite">100%</output>' +
      '<button type="button" class="visor-icone" data-accao="mais" aria-label="Ampliar" title="Ampliar">+</button>' +
      '<span class="visor-info"></span>';
    area.parentNode.insertBefore(barra, area);
    const pct = barra.querySelector(".visor-pct"), info = barra.querySelector(".visor-info");
    const btn = n => barra.querySelector('[data-accao="' + n + '"]');
    const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify({ modo, zoom })); } catch (e) {} };

    function aplicar() {
      const a = op.alvo();
      area.classList.toggle("tem-documento", !!a);
      barra.hidden = !a;
      if (!a) return;
      const { fora, dentro } = a;
      dentro.style.transform = "none"; dentro.style.width = "";
      fora.style.width = ""; fora.style.height = "";
      const paginas = dentro.querySelectorAll(".gm-pagina");
      const W = paginas.length ? Math.max(...Array.from(paginas, p => p.offsetWidth)) : dentro.offsetWidth;
      if (paginas.length) dentro.style.width = W + "px";
      const H = dentro.offsetHeight;
      if (!W || !H) return;
      const cs = getComputedStyle(area);
      const disponivel = area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const ajuste = Math.min(1, Math.max(0.1, disponivel / W));
      const s = modo === "ajustar" ? ajuste : zoom;
      escalaActual = s;
      dentro.style.width = W + "px";
      dentro.style.transformOrigin = "top left";
      dentro.style.transform = "scale(" + s + ")";
      fora.style.width = Math.round(W * s) + "px";
      fora.style.height = Math.round(H * s) + "px";
      pct.textContent = Math.round(s * 100) + "%";
      btn("ajustar").setAttribute("aria-pressed", String(modo === "ajustar"));
      btn("real").setAttribute("aria-pressed", String(modo === "manual" && zoom === 1));
      btn("menos").disabled = s <= NIVEIS[0] + 0.001;
      btn("mais").disabled = s >= NIVEIS[NIVEIS.length - 1] - 0.001;
      info.textContent = paginas.length > 1 ? paginas.length + " páginas · role dentro do visor" : (s < 1 ? "Ampliar para ler os detalhes" : "");
    }

    let pedido = 0;
    const agendar = () => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(aplicar); };

    barra.addEventListener("click", e => {
      const b = e.target.closest("button[data-accao]"); if (!b || b.disabled) return;
      const accao = b.dataset.accao;
      if (accao === "ajustar") modo = "ajustar";
      else if (accao === "real") { modo = "manual"; zoom = 1; }
      else {
        const actual = escalaActual;
        const prox = accao === "mais" ? NIVEIS.find(n => n > actual + 0.001) : [...NIVEIS].reverse().find(n => n < actual - 0.001);
        if (!prox) return;
        modo = "manual"; zoom = prox;
      }
      guardar(); aplicar();
    });

    (op.observar || [area]).forEach(el => el && new MutationObserver(agendar).observe(el, { childList: true }));
    area.addEventListener("load", agendar, true);
    new ResizeObserver(ent => {
      const w = Math.round(ent[0].contentRect.width);
      if (w !== ultimaLargura) { ultimaLargura = w; agendar(); }
    }).observe(area);
    agendar();
    return { reajustar: agendar };
  }

  window.SIGDOC_Visor = { ligar };
})();
