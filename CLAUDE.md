# SIGDOC-SUMBE — notas para o Claude

Sistema de gestão documental e de RH da Direcção Municipal da Saúde do Sumbe (DMS Sumbe).
Desenvolvido por AFC CRIATIVA.

- **Stack:** páginas HTML estáticas + JavaScript sem framework + Firebase (Auth e Firestore, plano Spark).
- **Publicação:** GitHub (`afccriativa/sigdoc-sumbe`) → Cloudflare Pages (`sigdoc-sumbe.pages.dev`), automática a cada push.
- **Língua:** português de Angola, grafia pré-acordo ("Direcção", "actualização").
- **Trabalho:** analisar primeiro, propor, depois alterar. Mudanças cirúrgicas e aditivas, que preservem a lógica e os dados em produção.
- **Segurança:** a CSP em `_headers` é obrigatória. Qualquer domínio novo tem de entrar lá, e cada página é verificada sem violações.

## Performance — regras (Fases 27 a 33, Dezembro de 2026)

Estas regras vêm de uma auditoria de performance com medições de antes e depois.
Medição de laboratório: rede 4G lenta (1,6 Mbps, 150 ms) e processador 4× mais lento.
Não as quebrar sem medir de novo.

### Carregamento das páginas

1. **Nenhuma biblioteca externa bloqueia o `<head>`.**
   - Bibliotecas que só servem para uma acção carregam quando a pessoa clica. Exemplo: o SheetJS, só no botão «Exportar Excel» (ver `_carregarXlsx()` em `estatisticas.html`).
   - Bibliotecas de ícones (Lucide) usam `async` e `onload="window.lucide&&lucide.createIcons()"`.
   - Todo o código que chama o Lucide verifica primeiro `if (window.lucide)`.
2. **Fontes alojadas no próprio site** (`core/fontes.css` + `core/fontes/`).
   - Não voltar ao Google Fonts.
   - Não usar `<link rel="preload">` para fontes: medido, atrasava o primeiro desenho em rede lenta.
   - Declarar só os pesos que se usam. A Plus Jakarta Sans é variável: um só ficheiro serve todos os pesos.
3. **Não acrescentar ficheiros CSS pequenos a uma página.** Cada `<link rel="stylesheet">` é mais um pedido antes do primeiro desenho. Estilos comuns vão para `core/tokens.css`; foi para lá que foram os skeletons.

### Imagens e cache

4. **Imagens com o tamanho do ecrã, em WebP**, a cerca de 2× o tamanho mostrado e com `width`/`height` no HTML.
   - Nos ecrãs, a insígnia é `insignia-ui.webp` (98×112 px, 8 KB).
   - `insignia.jpeg` (525×600 px) é só para documentos impressos (builders, guias, declarações).
5. **Cache do navegador** (`_headers`):
   - HTML: `no-cache`.
   - JS e CSS das páginas: ficam com o padrão do Cloudflare (o navegador revalida), porque os nomes não levam versão.
   - Ficheiros que não mudam ficam 30 dias: insígnias, `Imagem1.png`, `core/vendor/*`, `core/fontes/*`.
   - **Se um destes ficheiros mudar, grava-se com OUTRO NOME** (ex.: `-v7`) e actualizam-se as referências.

### Firestore

6. **Pedidos independentes correm em paralelo** (`Promise.all`), nunca `await` um a seguir ao outro.
7. **Não ler a mesma colecção duas vezes no mesmo ecrã.**
   - No Dashboard, usar `lerColeccaoPartilhada(nome)` em `index-app.js`.
   - Reaproveitar o perfil já lido (ex.: `_perfilActual` em `aprovacao.html`).
8. **Colecções pequenas podem ser lidas inteiras:** `funcionarios` (cerca de 120), `unidades`, `utilizadores`.
   **Colecções que crescem levam sempre `limit()` ou um filtro por data** em código novo: `documentos`, `solicitacoes`, `sessoes`, `auditoria`, `pedidos_secretaria`, `reunioes`, `ferias_ausencias`.
   - Pendente (precisa de decisão do utilizador): o arquivo de Documentos e as Aprovações ainda lêem todos os documentos.
9. **Não activar a cache offline do Firestore** (`persistentLocalCache` ou IndexedDB). Os computadores da DMS são partilhados e os dados são de RH. Nunca guardar dados privados em cache partilhada; `sessionStorage` só para conveniências (ex.: pesquisas recentes).
10. **Pesquisa:** filtrar em memória os dados já carregados. Se tiver de ir ao servidor, esperar pelo menos 300 ms depois da última tecla.

### Estados de carregamento

11. **Skeletons em vez de «A carregar…»**: classe `.sk`, definida em `core/tokens.css`.
    - Incluir um `<span class="sk-sr">A carregar…</span>` para leitores de ecrã.
    - Se a leitura falhar, trocar o skeleton por «—» ou por uma mensagem; nunca deixar o skeleton para sempre.
    - Os critérios de teste «dados carregados» têm de ignorar `.sk` e `.sk-item`.

### O que NÃO acrescentar

12. **Não acrescentar Redis, filas, várias instâncias, tracing de servidor nem connection pooling.** A app não tem servidor próprio e serve algumas dezenas de pessoas. Optimistic UI também não, em documentos oficiais: só aparecem como feitos depois de o servidor confirmar.

### Medir

13. **Medir sempre antes e depois, nas mesmas condições.**
    - Ferramenta: Chrome DevTools, separador Network com «Slow 4G» e Performance com CPU 4× mais lento, ou Lighthouse em modo Mobile.
    - Dizer como se mediu, e não inventar números para o que não se mediu (Firestore real, gravações).
    - Comparar sempre em condições iguais. Exemplo do que correu mal: a primeira medição das fontes comparava uma versão sem fontes com outra com fontes.

### Fora do código (por confirmar pelo dono do projecto)

- Região do Firestore: Firebase Console → Definições do projecto → «Local padrão dos recursos».
- Medição de utilizadores reais: Cloudflare → Workers & Pages → `sigdoc-sumbe` → Metrics → Web Analytics (gratuito).

## Versão e painel da conta (Fase 41)

- A versão vive num só sítio: `VERSAO` e `VERSAO_DATA` em `sigdoc-nav.js`. Formato `1.<número da fase publicada>` (ex.: Fase 41 → `1.41`). Subir em cada fase publicada, junto com a data.
- O painel da conta (avatar no canto superior direito) é um só componente, `SIGDOC_NAV.montarConta()`, usado por todas as páginas. As páginas com menu recebem-no automaticamente em `SIGDOC_NAV.mount()`; o Dashboard chama-o no seu topo (`preencherPainelConta` em `index-app.js`). Não criar painéis de conta paralelos.
- «Pedir ajuda» abre o WhatsApp do suporte (`AJUDA_WHATSAPP` em `sigdoc-nav.js`) com a página e o utilizador já escritos.

## Arquivo e Aprovações (Fase 42)

- Não ler a colecção `documentos` inteira. O arquivo (documentos.html) e as Aprovações lêem em tempo real só os últimos 90 dias (`geradoEm >= corte`, `orderBy geradoEm desc`); os mais antigos vêm a pedido, 100 de cada vez («Ver mais antigos», `startAfter`).
- Nas Aprovações, os pendentes são lidos todos (`estado == "pendente"`), sem limite de data: nenhum pode ficar de fora. Os totais de aprovados e rejeitados vêm de `getCountFromServer`.
- Documentos antigos sem `geradoEm` não aparecem em consultas por data: o arquivo conta-os no fim e oferece «Carregar os sem data».

## Visual «Executivo» (Fase 43)

- Menu lateral (todas as páginas): carvão `#182024`, superfície `#212C31`, linhas `#2A373D`, texto `#E7EEEC` / `#9BAEA8`; tampa da marca `#08543C`; item activo `#0B6E4F`. As regras estão no fim do CSS de `sigdoc-nav.js` (bloco «Fase 43») e, para o Dashboard, em `core/tema-index.css`.
- Dashboard: barra de topo `#0B6E4F`, fundo `#E4EAE7`, cartões brancos com risca de 2 px no topo, cantos de 6 px (4 px em botões e etiquetas).
- Cores dos números com significado: verde = documentos; vermelho `#A93226` só quando há pedidos à espera (classe `kpi-alerta`); o resto em carvão `#24343A`. Não introduzir cores decorativas.
- Não usar Tailwind, Google Fonts nem Material Symbols: o desenho foi reproduzido com o CSS e as fontes do próprio site.
- Fase 44: `core/executivo.css` leva o visual às páginas com menu (por agora Documentos, Cadastro e Aprovações). Liga-se em ÚLTIMO lugar no `<head>` e usa o prefixo `body.sigdoc-nav-ready` para ganhar às regras de cada página. O cabeçalho `.pag-cab` passa a faixa verde (`flex-shrink: 0`, senão encolhe dentro de `#sigdoc-page-content`). Para levar outra página ao visual: ligar o ficheiro e acrescentar as regras dela no fim.
- Fase 45: `core/executivo.css` passa também a Estatísticas, Painel RH, Unidades e Ficha da unidade. Muda os tokens `--sd-*` (fundo, linhas, verde, cantos) só nas páginas que o ligam. Em Unidades e na Ficha o cabeçalho está dentro de um bloco com largura máxima: a faixa chega à margem direita com `box-shadow` + `clip-path`. Regras de uma página só: dar-lhes um contentor próprio (ex.: `.kpi-row .kpi-card` no Cadastro), porque há classes com o mesmo nome noutras páginas.
- Fase 46: `core/executivo.css` ligado também em Relatórios, Férias/Ausências, Auditoria e Códigos de activação — todas as páginas com menu têm agora o visual executivo. Botões dentro da faixa: `.pag-cab .btn` (escuro) e `.pag-cab .btn-pri` (branco). Uma página nova com menu deve ligar `core/executivo.css` em último lugar e usar `<header class="pag-cab">`.

## Guias de férias — regras (Fase 47, `regrasFerias: "v1"`)

- Base legal: Lei 26/22 (LBFP) — 22 dias úteis + 3 por cada 10 anos de serviço (art. 79.º); no ano de admissão, 2 dias por mês completo, mínimo 6, e só depois de 6 meses de trabalho (art. 77.º); gozo no ano ou até 31 de Março do seguinte; no máximo 2 parcelas (art. 83.º).
- Feriados: `feriados(ano)` em documentos.html segue a Lei 10/11 alterada pela Lei 11/18, com pontes (feriado à terça → segunda; à quinta → sexta). As pontes contam como dias não úteis. Não voltar a listas fixas por ano.
- Decisões do RH (28/12/2026):
  - Os dias adicionais são inseridos À MÃO pelo RH (as datas de admissão ainda não estão verificadas). Direito = 22 + adicionais (os da guia ou, se maiores, os já gravados numa guia do mesmo ano). Não sugerir adicionais pela admissão.
  - A data de admissão só gera AVISOS (ano de admissão, 6 meses, proporcional), nunca bloqueios — até o Cadastro ter as datas confirmadas. Quando estiverem, estes avisos podem passar a bloqueios.
  - Emissão directa pelo RH, sem passo de autorização. Acima do saldo, só um admin força, com justificação (`excepcaoFerias`).
- Cada guia pertence a um **ano de referência** (`anoReferencia`); por omissão, o ano do início. Até 31 de Março, o RH pode escolher o ano anterior. Guias antigas sem o campo contam pelo ano de `dataInicio`. Saldo do ano = direito − soma de `numDias` das guias desse ano (excepto `rejeitado`/`anulado`).
- `FERIAS_ANO_ARRANQUE = 2027`: antes disso o histórico no sistema está incompleto (houve guias fora do sistema em 2026). Uma guia com ano de referência anterior exige que o técnico marque a confirmação de que os dias ainda não foram gozados; fica em `confirmacaoAnoAnterior {por, porEmail, em}`.
- Bloqueios ao guardar: funcionário não activo; início fora da janela do ano; 3.ª parcela; excede o saldo; sobrepõe outra guia de férias.
- Número da guia: único por tipo e ano (guia de férias e guia médica). Bloqueio sem excepção. `anoGuia` é lido como texto e como número, porque há registos dos dois tipos.
- Cada guia nova grava: `anoReferencia`, `parcela`, `diasBase`, `diasAdicionais`, `direitoDias`, `dataFim`, `regrasFerias`. Não remover — as fases seguintes (ficha de férias, mapa anual) leem estes campos.
- Regras do Firestore (rules_5): `documentos` só exige `podeOperar()` e `geradoPor` no create, sem lista de campos — os campos novos não precisam de mudança nas regras.

## Férias e ausências — fonte única, ficha e anulação (Fase 48)

- `core/feriados.js` é a ÚNICA lista de feriados e pontes (`feriadosDoAno`, `periodoDiasUteis`). documentos.html delega nela `feriados(ano)`; ferias.html usa-a para o último dia e o regresso das guias antigas sem `dataFim`. Mudanças na lei fazem-se só aí.
- ferias.html lê as guias de férias directamente de `documentos` (`tipo == "guia-ferias"`, `anoGuia in [...]`, texto e número). NÃO se criam registos em `ferias_ausencias` a partir das guias. A lista carrega o ano corrente (Jan–Mar também o anterior; Dezembro também o seguinte), porque cada guia traz o HTML arquivado e pesa; a ficha de um funcionário lê todas as épocas dele (`funcionarioId` + `tipo`, e `funcionarioNome` + `tipo` para guias antigas).
- Guia e registo manual de férias do mesmo funcionário com datas sobrepostas → etiqueta «Possível duplicado». Nada é apagado automaticamente.
- Anular guia: só admin e chefe (`PERFIS_ANULAR`), só guias de 2026 em diante, motivo ≥ 10 caracteres. Grava `estado: "rejeitado"`, `anulada: true`, `anulacao {motivo, por, porEmail, porNome, em, estadoAnterior}`; o QR (`verificacoes`) passa a `anulado`; fica um registo em `auditoria`. Os ecrãs mostram «Anulada» quando `anulada` é verdadeiro. O número de uma guia anulada ou rejeitada não volta a ser usado.
- ATENÇÃO: as regras do Firestore deixam qualquer `podeOperar()` (incluindo técnico) actualizar `documentos`. O limite «só admin e chefe anulam» é só do ecrã até as regras serem apertadas.
- Saldo de 2026: `funcionarios/{id}.feriasSaldoInicial2026 = {dias, registadoPor, registadoPorNome, registadoEm, anterior?}` — dias de 2026 por gozar a 1/1/2027, registados pelo RH na ficha. Técnico regista se vazio; corrigir só admin e chefe. Com saldo, as guias de 2026 contam contra ele (só as que começam a partir de 1/1/2027) e a caixa de confirmação deixa de ser pedida. O funcionário não pode alterar este campo pelo Portal (não está na lista fechada das regras).

## Acompanhamento das férias (Fase 49)

- `core/guias-ferias.js` é a ÚNICA fonte das contas de uma guia: `estadoGuia`, `guiaValida`, `refGuia`, `diasContados`, `contaComoParcela`, `periodoPrevisto`, `fimEfectivo`, `acompanhamento`. Usado por documentos.html, ferias.html e index-app.js. Não voltar a escrever estas contas em cada página.
- Estados de acompanhamento (calculados, não gravados): agendada · em gozo · regresso por confirmar (a partir do dia do regresso previsto) · regressou · interrompida.
- Regresso: o RH (admin, chefe, técnico) confirma em Férias e ausências → `regresso {data, confirmadoPor, confirmadoPorNome, em}`. Atraso mostra-se em dias úteis; não gera falta automática.
- Doença durante as férias (art. 84.º): «Interromper por doença» → `interrupcao {data, motivo, diasGozados, diasDevolvidos, por, porNome, em}`. Os dias úteis antes da data contam como gozados; os restantes voltam ao saldo. A guia interrompida não conta como parcela (a guia que retoma os dias é que conta). A licença médica regista-se à parte; a retoma é uma nova guia no Documentos.
- Desfazer regresso/interrupção: só admin e chefe (`deleteField`), com registo na Auditoria.
- Cobertura (Documentos, ao emitir): aviso se, com a guia, ficam fora mais de 25% dos funcionários activos da unidade; em unidades com menos de 4, logo que haja outro fora. Lê as guias do ano (`anoGuia in`) e `ferias_ausencias` (`dataFim >=` há 31 dias) UMA vez por sessão. Unidade = `unidadeId`, ou o nome da unidade.
- Dashboard (fila de atenção, categoria Férias): «Regresso de férias por confirmar» (até 30 dias depois do previsto, liga a `ferias.html#guia=<id>`) e, só de 1/1 a 31/3/2027, «férias de 2026 por gozar» (consulta `funcionarios` com `feriasSaldoInicial2026.dias > 0`; desconta as guias de 2026 lidas nos 90 dias da fila).

## Reemitir guia de férias com o mesmo número (Fase 50)

- Uma guia emitida NUNCA é editada no sítio (o papel assinado e o QR ficariam a dizer coisas diferentes). Alteração de datas = «Reemitir com novas datas»: em Férias e ausências (detalhe da guia e ficha) → `documentos.html#reemitir=<id>`.
- Pode reemitir quem emite guias (admin, chefe, técnico). Condição: `reemitivel(g)` em `core/guias-ferias.js` — guia em vigor, ou anulada e ainda não reemitida; de 2026 em diante; nunca uma já substituída.
- Na reemissão ficam presos: tipo, funcionário, número, ano da guia e ano de referência. Mudam: data de início e dias. Motivo obrigatório (≥ 10 caracteres). As regras de saldo, parcelas, sobreposição e cobertura valem, mas sem contar a guia original.
- A versão nova grava `versao` (2, 3…) e `substitui {id, numero, emitidaEm, dataInicio, numDias, motivo}`, e o papel só leva a linha «N.ª versão — substitui a guia emitida em dd/mm/aaaa (alteração de datas)» se o técnico marcar a opção no aviso da reemissão (Fase 51: por omissão NÃO vai; `notaVersao` em guia-ferias-builder.js). No sistema e no QR a ligação fica sempre.
- A original: se estava em vigor → `estado: "rejeitado"`, `substituida: true`, `substituidaPor`, `substituicao {…}`, e o QR passa a «anulado» (as regras de `verificacoes` só aceitam aprovado/anulado); se estava anulada → fica anulada e ganha `substituidaPor`. `estadoGuia` devolve «substituido»; os ecrãs mostram «Substituída». Fica registo na Auditoria.
- Número único: o número só se repete dentro da cadeia da própria guia (a original e as versões já substituídas).

## Férias e ausências — lista (Fase 52)

- Desenho inspirado numa proposta do Stitch, ADAPTADO ao sistema: mesmas cores, letras e ícones SVG; sem Tailwind, Google Fonts nem Material Symbols (a CSP não os permite e pesam em ligações fracas); sem desfoque «glass» (lento em computadores modestos) — só fundos brancos com sombra suave.
- Separadores em pílula com contagens; filtros em grelha; cada registo é um cartão (nome e dias; etiquetas; datas e unidade).
- Paginação de 10 em 10 (`PAGINA_TAM`). Mudar de separador ou de filtro volta à página 1; uma ligação `ferias.html#guia=<id>` abre a página onde está essa guia.
- `aplicarFiltros` tem de estar em `window` (os filtros chamam-na no onchange; dentro do módulo não é visível — estava avariado até à Fase 52).
- Etiqueta «Número repetido»: duas ou mais guias EM VIGOR com o mesmo número/ano (gravadas duas vezes). Não se corrige sozinho: o RH confirma no Arquivo e anula a que estiver a mais.

## Saldos de 2026 em série (Fase 56)

- Botão «Saldos de 2026» em Férias e ausências (só gestão): quadro com todos os funcionários activos (`estado` vazio ou `activo`), filtros Sem saldo · Com dias por gozar · Registados · Todos, unidade e pesquisa por nome/BI.
- Grava o MESMO campo da ficha (`funcionarios/{id}.feriasSaldoInicial2026`) pela função partilhada `_gravarSaldo2026(f, valor)`; as regras não mudam: técnico regista se vazio, corrigir só admin e chefe (na ficha). Cada gravação vai para a Auditoria.
- Não lê nada novo do Firestore: usa os funcionários e as guias já carregados pela lista. «Emitido desde 1/1/2027» = guias válidas com ano de referência 2026 e início a partir de 1/1/2027 (as mesmas contas da ficha e do Dashboard).
- Enter grava e passa ao campo seguinte, para o RH registar em série sem rato. O modal dos saldos fica antes da ficha no HTML, para a ficha abrir por cima ao clicar no nome.

## Férias só por guia; leitura limitada de ferias_ausencias (Fase 57)

- O formulário manual de Férias e ausências deixou de oferecer «Férias Anuais»: as férias emitem-se por guia no Documentos (saldo, parcelas, sobreposição). O formulário serve para licenças e faltas. Os registos manuais de férias antigos continuam a aparecer, a contar como «Possível duplicado» e a poder ser aprovados; o detalhe de um pendente avisa que não passou pelas regras.
- A gestão lê `ferias_ausencias` com `dataFim >= 1/1 do primeiro ano da lista` (os mesmos anos das guias) e, à parte, TODOS os pendentes (`estado == "pendente"`); junta por id e ordena em memória por `criadoEm`. Só índices de um campo: não é preciso índice composto.
- A ficha lê o histórico manual do funcionário (`funcionarioId ==`) em paralelo com as guias e junta o que a lista já tem (registos antigos sem `funcionarioId`).

## Quem está fora; Dashboard vê guias antigas (Fase 58)

- Férias e ausências tem o cartão «Quem está fora» (só gestão): hoje e nos próximos 14 dias (`FORA_DIAS`), agrupado por unidade, com «N de M fora» e o mesmo critério de alerta do aviso de cobertura (>25%; em unidades com menos de 4, 2 ou mais). Usa só o que a lista carregou; segue o filtro de unidade; corre no início de `renderLista()`. Guia conta como fora só «em gozo» (regresso previsto passado não entra); registos manuais só aprovados.
- Dashboard: além dos documentos dos últimos 90 dias, lê as guias de férias com `dataFim >= hoje − 45 dias` (`tipo == "guia-ferias"`), para «Equipa hoje», «regresso por confirmar», «férias começam» e o saldo de 2026 não perderem guias emitidas com muita antecedência. PRECISA do índice composto `documentos`: `tipo` ASC + `dataFim` ASC. Sem o índice a consulta falha (aviso na consola, não conta como falha da fila) e o Dashboard fica como antes. As guias antigas sem `dataFim` (antes da Fase 47) não entram nesta consulta.
