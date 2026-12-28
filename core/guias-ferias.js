// ═══════════════════════════════════════════════════════════════
//  SIGDOC-SUMBE — Contas de uma guia de férias (Fase 49)
//  Fonte única para documentos.html, ferias.html e o Dashboard (index-app.js).
//
//  Uma guia de férias é um documento da colecção `documentos` com tipo "guia-ferias".
//  Campos de acompanhamento (Fase 49), gravados pelo RH em Férias e ausências:
//    regresso    {data, confirmadoPor, confirmadoPorNome, em}       — regresso efectivo
//    interrupcao {data, motivo, diasGozados, diasDevolvidos, por, porNome, em}
//  Reemissão (Fase 50): a versão nova traz  versao, substitui {id, numero, emitidaEm, motivo};
//    a antiga fica  substituida: true (estado "rejeitado"), substituidaPor, substituicao {…}.
//    Uma guia anulada pode ser reemitida: fica anulada e ganha substituidaPor.
//                — férias interrompidas por doença (LBFP art. 84.º): os dias não gozados
//                  voltam ao saldo e retomam-se numa nova guia.
// ═══════════════════════════════════════════════════════════════
import { periodoDiasUteis, chaveData } from "./feriados.js";

/** Estado administrativo: substituido | anulado | rejeitado | pendente | aprovado (emitida). */
export function estadoGuia(g) {
  if (g?.substituida) return "substituido";   // Fase 50: trocada por uma nova versão com o mesmo número
  if (g?.anulada) return "anulado";
  if (g?.estado === "rejeitado") return "rejeitado";
  if (g?.estado === "pendente") return "pendente";
  return "aprovado";
}
/** A guia conta para o saldo (não anulada nem rejeitada). */
export function guiaValida(g) { const e = estadoGuia(g); return e === "aprovado" || e === "pendente"; }
/**
 * Fase 50: pode ser reemitida com o mesmo número (alteração de datas)?
 * Guia em vigor, ou anulada e ainda não reemitida; de 2026 em diante; nunca uma já substituída.
 */
export function reemitivel(g) {
  if (!g || g.tipo && g.tipo !== "guia-ferias") return false;
  if (g.substituida || g.substituidaPor) return false;
  if ((refGuia(g) || 0) < 2026) return false;
  return guiaValida(g) || !!g.anulada;
}
/** Texto «2.ª versão» (ou vazio na 1.ª). */
export function rotuloVersao(g) { const v = Number(g?.versao) || 1; return v > 1 ? v + ".ª versão" : ""; }

/** Ano de referência: o gravado ou, nas guias antigas, o ano do início. */
export function refGuia(g) { return Number(g?.anoReferencia) || Number(String(g?.dataInicio || "").slice(0, 4)) || null; }

export function diaAnterior(iso) {
  const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - 1); return chaveData(d);
}
/** Dias que contam para o saldo: os gozados, se a guia foi interrompida. */
export function diasContados(g) {
  if (g?.interrupcao && Number.isFinite(Number(g.interrupcao.diasGozados))) return Number(g.interrupcao.diasGozados);
  return parseInt(g?.numDias, 10) || 0;
}
/** Uma guia interrompida não conta como parcela: a guia que retoma os dias é que conta. */
export function contaComoParcela(g) { return guiaValida(g) && !g?.interrupcao; }

/** Último dia previsto pela guia e regresso previsto. */
export function periodoPrevisto(g) {
  const p = periodoDiasUteis(g?.dataInicio, parseInt(g?.numDias, 10) || 0);
  return { fim: g?.dataFim || p.fim, regresso: g?.dataApresentacao || p.apresentacao };
}
/** Último dia em que o funcionário esteve (ou estará) de férias por esta guia. */
export function fimEfectivo(g) {
  const prev = periodoPrevisto(g).fim;
  let fim = prev;
  if (g?.interrupcao?.data) fim = diaAnterior(g.interrupcao.data);
  if (g?.regresso?.data && (!fim || diaAnterior(g.regresso.data) < fim)) fim = diaAnterior(g.regresso.data);   // regressou mais cedo
  return fim;
}

/**
 * Estado de acompanhamento numa data (por omissão, hoje):
 *   agendada | em-gozo | por-confirmar | regressou | interrompida | (null se não é válida)
 */
export function acompanhamento(g, hojeIso) {
  if (!guiaValida(g) || !g?.dataInicio) return null;
  const hoje = hojeIso || chaveData(new Date());
  if (g.interrupcao) return "interrompida";
  if (g.regresso) return "regressou";
  if (g.dataInicio > hoje) return "agendada";
  const prev = periodoPrevisto(g);
  if (prev.regresso && prev.regresso <= hoje) return "por-confirmar";
  return "em-gozo";
}
export const ROTULO_ACOMP = {
  "agendada": "Agendada", "em-gozo": "Em gozo", "por-confirmar": "Regresso por confirmar",
  "regressou": "Regressou", "interrompida": "Interrompida"
};
