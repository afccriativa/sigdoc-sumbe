// ═══════════════════════════════════════════════════════════════
//  SIGDOC-SUMBE — Feriados nacionais e contagem de dias úteis (Fase 48)
//  Fonte única para documentos.html (guias) e ferias.html (ficha e lista).
//
//  Lei n.º 10/11, alterada pela Lei n.º 11/18 (art. 2.º), com a «ponte» do art. 6.º:
//  feriado à terça → ponte na segunda anterior; feriado à quinta → ponte na sexta seguinte.
//  As pontes contam como dias não úteis (decisão do RH, 28/12/2026).
// ═══════════════════════════════════════════════════════════════

function _pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}
function _mais(data, dias) { const d = new Date(data); d.setDate(d.getDate() + dias); return d; }

export function chaveData(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

const _cache = {};
/** Conjunto de datas "AAAA-MM-DD" de feriados e pontes do ano. */
export function feriadosDoAno(ano) {
  if (_cache[ano]) return _cache[ano];
  const p = _pascoa(ano);
  const nacionais = [
    new Date(ano, 0, 1),    // 1 de Janeiro — Dia do Ano Novo
    new Date(ano, 1, 4),    // 4 de Fevereiro — Início da Luta Armada
    new Date(ano, 2, 8),    // 8 de Março — Dia Internacional da Mulher
    new Date(ano, 2, 23),   // 23 de Março — Libertação da África Austral
    _mais(p, -47),          // Carnaval (terça-feira)
    new Date(ano, 3, 4),    // 4 de Abril — Paz e Reconciliação Nacional
    _mais(p, -2),           // Sexta-Feira Santa
    new Date(ano, 4, 1),    // 1 de Maio — Dia do Trabalhador
    new Date(ano, 8, 17),   // 17 de Setembro — Fundador da Nação e Herói Nacional
    new Date(ano, 10, 2),   // 2 de Novembro — Dia dos Finados
    new Date(ano, 10, 11),  // 11 de Novembro — Dia da Independência
    new Date(ano, 11, 25)   // 25 de Dezembro — Natal e da Família
  ];
  const conj = new Set();
  nacionais.forEach(d => {
    conj.add(chaveData(d));
    const w = d.getDay();
    if (w === 2) conj.add(chaveData(_mais(d, -1)));   // ponte à segunda
    if (w === 4) conj.add(chaveData(_mais(d, 1)));    // ponte à sexta
  });
  _cache[ano] = conj;
  return conj;
}

function _naoUtil(d) {
  const w = d.getDay();
  return w === 0 || w === 6 || feriadosDoAno(d.getFullYear()).has(chaveData(d));
}

/**
 * Conta numDias úteis a partir de inicioIso (o próprio dia conta, se for útil).
 * Devolve { fim: último dia de gozo, apresentacao: 1.º dia útil seguinte } em "AAAA-MM-DD".
 */
export function periodoDiasUteis(inicioIso, numDias) {
  if (!inicioIso || !numDias) return { fim: null, apresentacao: null };
  const d = new Date(inicioIso + "T12:00:00");
  let n = 0, fim = null;
  if (!_naoUtil(d)) { n = 1; fim = chaveData(d); }
  while (n < numDias) {
    d.setDate(d.getDate() + 1);
    if (_naoUtil(d)) continue;
    n++; fim = chaveData(d);
  }
  do { d.setDate(d.getDate() + 1); } while (_naoUtil(d));
  return { fim, apresentacao: chaveData(d) };
}

/** Dias úteis d com inicioIso <= d < fimExclIso (fins-de-semana, feriados e pontes não contam). Fase 49. */
export function diasUteisEntre(inicioIso, fimExclIso) {
  if (!inicioIso || !fimExclIso || fimExclIso <= inicioIso) return 0;
  const d = new Date(inicioIso + "T12:00:00");
  let n = 0;
  while (chaveData(d) < fimExclIso) { if (!_naoUtil(d)) n++; d.setDate(d.getDate() + 1); }
  return n;
}
