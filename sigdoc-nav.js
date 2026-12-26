/**
 * SIGDOC-SUMBE — Navegação Lateral Partilhada
 * Inclui este ficheiro em qualquer página e chama:
 *   SIGDOC_NAV.mount({ pagina: 'painel', nome: 'Nome', perfil: 'admin' })
 *
 * Páginas válidas: 'index' | 'cadastro' | 'portal' | 'aprovacoes' |
 *                  'auditoria' | 'painel' | 'unidades' | 'utilizadores'
 */

window.SIGDOC_NAV = (function () {

  /* ─────────────────────────────────────────
     ESTRUTURA DE NAVEGAÇÃO
  ───────────────────────────────────────── */
  // Fase 19 (09/12/2026): lista ÚNICA de páginas do sistema. O menu lateral de
  // todas as páginas, o menu do Dashboard e a pesquisa lêem daqui. Os perfis
  // seguem a verificação de acesso de cada página (quem a página recusa não vê
  // a ligação). 'index.html#secção' = secção dentro do Dashboard.
  const GRUPOS = [
    {
      label: 'PRINCIPAL',
      itens: [
        { id: 'index',       icon: 'dashboard', texto: 'Dashboard',    href: 'index.html',       perfis: ['admin','director','chefe','tecnico','funcionario','chefe_unidade','secretaria'] },
        { id: 'cadastro',    icon: 'user', texto: 'Cadastro',     href: 'cadastro.html',    perfis: ['admin','director','chefe','tecnico','secretaria'] },
        { id: 'portal',      icon: 'file', texto: 'Documentos',   href: 'documentos.html',  perfis: ['admin','director','chefe','tecnico'] },
        { id: 'aprovacoes',  icon: 'check', texto: 'Aprovações',   href: 'aprovacao.html',  perfis: ['admin','director','chefe','tecnico'] },
        { id: 'secretaria',  icon: 'mensagem', texto: 'Secretaria', href: 'index.html#secretaria', perfis: ['admin','tecnico','secretaria'] },
      ]
    },
    {
      label: 'GESTÃO',
      itens: [
        { id: 'auditoria',   icon: 'search', texto: 'Auditoria',    href: 'auditoria.html',   perfis: ['admin','director','chefe'] },
        { id: 'painel',      icon: 'trend', texto: 'Painel RH',    href: 'painel.html',      perfis: ['admin','director'] },
        { id: 'unidades',    icon: 'building', texto: 'Unidades',     href: 'unidades.html',    perfis: ['admin','director','chefe','tecnico','secretaria'] },
        { id: 'estatisticas', icon: 'chart', texto: 'Estatísticas',  href: 'estatisticas.html', perfis: ['admin','director','chefe','tecnico'] },
        { id: 'relatorios',  icon: 'clipboard', texto: 'Relatórios',   href: 'relatorios.html',  perfis: ['admin','director','chefe','tecnico'] },
        { id: 'ferias',      icon: 'calendar', texto: 'Férias/Ausências', href: 'ferias.html', perfis: ['admin','director','chefe','tecnico'] },
        { id: 'utilizadores',icon: 'users', texto: 'Utilizadores', href: 'index.html#utilizadores', perfis: ['admin','tecnico'] },
        { id: 'codigos',     icon: 'chave', texto: 'Códigos de activação', href: 'codigos-activacao.html', perfis: ['admin'] },
        { id: 'portalfunc',  icon: 'casa', texto: 'Portal do Funcionário', href: 'portal.html', novo: true, perfis: ['admin','chefe','tecnico'] },
      ]
    }
  ];

  const PERFIL_LABEL = {
    admin:       'Administrador',
    director:    'Director Municipal',
    chefe:       'Chefe de Secção',
    chefe_unidade: 'Chefe de Unidade',
    tecnico:     'Técnico de RH',
    secretaria:  'Secretaria',
    funcionario: 'Funcionário'
  };

  /* ─────────────────────────────────────────
     CSS
  ───────────────────────────────────────── */
  const CSS = `
    /* SIGDOC-SUMBE · menu lateral — design aprovado em 07/12/2026 (Fase 3a).
       Cores e medidas = core/tokens.css (repetidas aqui porque o menu injecta o seu CSS). */
    html, body { height: 100%; }
    body.sigdoc-nav-ready { display: flex; min-height: 100vh; }

    #sigdoc-sidebar {
      width: 248px; min-width: 248px;
      background: #0B3B2C;
      display: flex; flex-direction: column;
      position: fixed; top: 0; left: 0; bottom: 0;
      z-index: 200;
      overflow-y: auto; overflow-x: hidden;
      scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.15) transparent;
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      transition: width .2s ease-out, min-width .2s ease-out, transform .25s ease-out;
    }
    #sigdoc-sidebar::-webkit-scrollbar { width: 4px; }
    #sigdoc-sidebar::-webkit-scrollbar-thumb { background: rgba(255,255,255,.15); border-radius: 2px; }
    #sigdoc-sidebar svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2;
      stroke-linecap: round; stroke-linejoin: round; flex-shrink: 0; }

    #sigdoc-page-content {
      flex: 1; margin-left: 248px; min-width: 0; min-height: 100vh;
      display: flex; flex-direction: column;
      transition: margin-left .2s ease-out;
    }

    /* Marca */
    .snav-brand { display: flex; align-items: center; gap: 12px; padding: 22px 20px 18px; }
    .snav-brand-icon {
      width: 36px; height: 36px; border-radius: 10px; background: #146C4E; color: #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 13px; font-weight: 800; letter-spacing: .3px; flex-shrink: 0;
    }
    .snav-brand-nome { font-size: 14px; font-weight: 800; color: #fff; line-height: 1.15; letter-spacing: -.1px; }
    .snav-brand-sub  { font-size: 12px; font-weight: 500; color: #C4D6CE; margin-top: 2px; }

    /* Grupos e itens */
    .snav-body { flex: 1; padding: 4px 0 12px; }
    .snav-grupo { margin-bottom: 10px; }
    .snav-grupo-label {
      font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase;
      color: #8FB0A0; padding: 12px 24px 6px;
    }
    .snav-item {
      display: flex; align-items: center; gap: 12px;
      min-height: 40px; padding: 0 12px; margin: 2px 12px;
      border-radius: 10px;
      font-size: 14px; font-weight: 500; color: #C4D6CE;
      text-decoration: none; cursor: pointer; position: relative;
      transition: background .12s ease-out, color .12s ease-out;
    }
    .snav-item:hover { background: rgba(22,80,61,.6); color: #fff; }
    .snav-item:focus-visible { outline: 2px solid #F5C451; outline-offset: 2px; }
    .snav-item.snav-activo { background: #16503D; color: #fff; font-weight: 700; }
    .snav-item-icon { display: flex; align-items: center; justify-content: center; width: 20px; flex-shrink: 0; }
    .snav-item-texto { line-height: 1.2; white-space: nowrap; }

    .snav-badge {
      margin-left: auto; min-width: 22px; height: 22px; padding: 0 7px; border-radius: 999px;
      background: #F5C451; color: #17201B;
      font-family: 'DM Mono', ui-monospace, monospace; font-size: 12px; font-weight: 500;
      display: inline-flex; align-items: center; justify-content: center;
    }

    .snav-divider { height: 1px; background: #16503D; margin: 4px 20px; }

    /* Utilizador */
    .snav-footer { padding: 14px 16px 18px 20px; display: flex; align-items: center; gap: 12px; }
    .snav-avatar {
      width: 36px; height: 36px; border-radius: 50%; background: #D7E5DD; color: #0B3B2C;
      display: flex; align-items: center; justify-content: center;
      font-weight: 800; font-size: 13px; flex-shrink: 0;
    }
    .snav-user-info { flex: 1; min-width: 0; }
    .snav-user-nome { font-size: 13px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .snav-user-perfil { font-size: 12px; color: #C4D6CE; margin-top: 2px; }
    .snav-logout-btn {
      background: none; border: none; color: #C4D6CE; cursor: pointer;
      width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center;
      transition: background .12s ease-out, color .12s ease-out;
    }
    .snav-logout-btn:hover { color: #fff; background: rgba(180,35,24,.55); }
    .snav-logout-btn[aria-expanded="true"] { color: #fff; background: rgba(180,35,24,.55); }
    .snav-logout-btn:focus-visible, .snav-collapse-btn:focus-visible { outline: 2px solid #F5C451; outline-offset: 2px; }

    /* Botão do menu (telemóvel) */
    #sigdoc-nav-toggle {
      display: none; position: fixed; top: 12px; left: 12px; z-index: 300;
      width: 44px; height: 44px; border-radius: 12px;
      background: #0B3B2C; color: #fff; border: 1px solid rgba(255,255,255,.14);
      align-items: center; justify-content: center; cursor: pointer;
      box-shadow: 0 4px 14px rgba(11,59,44,.35);
    }
    #sigdoc-nav-toggle svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
    #sigdoc-nav-overlay { display: none; position: fixed; inset: 0; background: rgba(11,59,44,.55); z-index: 190; }

    /* Dica no modo recolhido */
    .snav-tooltip {
      position: absolute; left: calc(100% + 10px); top: 50%; transform: translateY(-50%);
      background: #17201B; color: #fff; font-size: 12px; font-weight: 600;
      padding: 5px 10px; border-radius: 6px; white-space: nowrap; pointer-events: none;
      opacity: 0; transition: opacity .12s; z-index: 999;
    }

    /* Menu recolhido (desktop) */
    #sigdoc-sidebar.snav-colapsado { width: 72px; min-width: 72px; }
    #sigdoc-page-content.snav-conteudo-colapsado { margin-left: 72px; }
    #sigdoc-sidebar.snav-colapsado .snav-brand-nome,
    #sigdoc-sidebar.snav-colapsado .snav-brand-sub,
    #sigdoc-sidebar.snav-colapsado .snav-grupo-label,
    #sigdoc-sidebar.snav-colapsado .snav-item-texto,
    #sigdoc-sidebar.snav-colapsado .snav-badge,
    #sigdoc-sidebar.snav-colapsado .snav-user-info,
    #sigdoc-sidebar.snav-colapsado .snav-logout-btn {
      opacity: 0; width: 0; min-width: 0; overflow: hidden; pointer-events: none; padding: 0; margin: 0;
    }
    #sigdoc-sidebar.snav-colapsado .snav-brand  { justify-content: center; padding: 22px 0 18px; }
    #sigdoc-sidebar.snav-colapsado .snav-item   { justify-content: center; padding: 0; margin: 2px 12px; gap: 0; }
    #sigdoc-sidebar.snav-colapsado .snav-brand, #sigdoc-sidebar.snav-colapsado .snav-footer { gap: 0; }
    #sigdoc-sidebar.snav-colapsado .snav-user-info { flex: 0 0 0; }
    #sigdoc-sidebar.snav-colapsado .snav-footer { justify-content: center; padding: 14px 0 18px; }
    #sigdoc-sidebar.snav-colapsado .snav-divider { margin: 4px 12px; }
    #sigdoc-sidebar.snav-colapsado .snav-item:hover .snav-tooltip,
    #sigdoc-sidebar.snav-colapsado .snav-item:focus-visible .snav-tooltip { opacity: 1; }

    .snav-collapse-wrap { display: flex; justify-content: flex-end; padding: 0 14px 4px; }
    #sigdoc-sidebar.snav-colapsado .snav-collapse-wrap { justify-content: center; padding: 0 0 4px; }
    .snav-collapse-btn {
      background: rgba(255,255,255,.06); border: none; color: #C4D6CE;
      width: 32px; height: 32px; border-radius: 8px; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: background .12s, color .12s, transform .2s;
    }
    .snav-collapse-btn:hover { background: #16503D; color: #fff; }
    #sigdoc-sidebar.snav-colapsado .snav-collapse-btn { transform: rotate(180deg); }

    @media (max-width: 768px) {
      .snav-collapse-wrap { display: none; }
      .snav-brand { padding: 18px 20px 14px 72px; min-height: 44px; }
      .snav-brand-icon { display: none; }
      #sigdoc-sidebar { transform: translateX(-100%); box-shadow: 4px 0 32px rgba(0,0,0,.35); width: 280px; min-width: 280px; }
      #sigdoc-sidebar.snav-aberto { transform: translateX(0); }
      #sigdoc-page-content { margin-left: 0 !important; }
      #sigdoc-nav-toggle { display: flex; }
      #sigdoc-nav-overlay.snav-aberto { display: block; }
    }
    @media (prefers-reduced-motion: reduce) {
      #sigdoc-sidebar, #sigdoc-page-content, .snav-item, .snav-collapse-btn { transition: none; }
    }
    @media print {
      #sigdoc-sidebar, #sigdoc-nav-toggle, #sigdoc-nav-overlay { display: none !important; }
      #sigdoc-page-content { margin-left: 0 !important; }
    }
  `;

  /* ─────────────────────────────────────────
     RENDER HTML
  ───────────────────────────────────────── */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; });
  }

  const ICONES = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    user:      '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    file:      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    check:     '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    search:    '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    trend:     '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    building:  '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M3 21h18"/><path d="M10 7v4M8 9h4"/>',
    chart:     '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-3"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h6"/>',
    calendar:  '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    users:     '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3"/>',
    chave:     '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    mensagem:  '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    casa:      '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    sair:      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    menu:      '<path d="M4 6h16M4 12h16M4 18h16"/>',
    fechar:    '<path d="M18 6 6 18M6 6l12 12"/>',
    recolher:  '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>'
  };
  function svg(nome) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONES[nome] || '') + '</svg>';
  }

  function buildSidebar(config) {
    const authz = window.SIGDOC_AUTHZ;
    const perfilInfo = authz
      ? authz.normalizarPerfilDoc(config.roles || config.perfil || 'funcionario')
      : { perfilPrincipal: config.perfil || 'funcionario', roles: [config.perfil || 'funcionario'] };
    const perfil = perfilInfo.perfilPrincipal || 'funcionario';
    const roles = perfilInfo.roles || [perfil];
    const perfilLabel = authz
      ? authz.obterEtiquetaPrincipal(perfilInfo, PERFIL_LABEL)
      : (PERFIL_LABEL[perfil] || perfil);
    const iniciais = (config.nome || '?').split(' ').slice(0,2).map(p => p[0]).join('').toUpperCase();

    // Grupos filtrados por roles
    const gruposHtml = GRUPOS.map(grupo => {
      const itensHtml = grupo.itens
        .filter(item => item.perfis.some(role => roles.includes(role)))
        .map(item => {
          // Fase 39: documentos.html identifica-se como 'documentos'; no menu chama-se 'portal'
          const activo = item.id === (config.pagina === 'documentos' ? 'portal' : config.pagina) ? ' snav-activo' : '';
          const badge = (config.badges && config.badges[item.id])
            ? `<span class="snav-badge">${esc(config.badges[item.id])}</span>` : '';
          return `
            <a class="snav-item${activo}" href="${item.href}" data-pagina="${item.id}"${item.novo ? ' target="_blank" rel="noopener"' : ''}${activo ? ' aria-current="page"' : ''}>
              <span class="snav-item-icon">${svg(item.icon)}</span>
              <span class="snav-item-texto">${item.texto}</span>
              ${badge}
              <span class="snav-tooltip" aria-hidden="true">${item.texto}</span>
            </a>`;
        }).join('');

      if (!itensHtml.trim()) return '';
      return `
        <div class="snav-grupo">
          <div class="snav-grupo-label">${grupo.label}</div>
          ${itensHtml}
        </div>`;
    }).join('');

    return `
      <!-- TOGGLE MOBILE -->
      <button id="sigdoc-nav-toggle" onclick="SIGDOC_NAV.toggle()" aria-label="Abrir menu" aria-expanded="false" aria-controls="sigdoc-sidebar">${svg('menu')}</button>
      <div id="sigdoc-nav-overlay" onclick="SIGDOC_NAV.toggle()"></div>

      <!-- SIDEBAR -->
      <aside id="sigdoc-sidebar" role="navigation" aria-label="Navegação SIGDOC">

        <!-- Brand -->
        <div class="snav-brand">
          <div class="snav-brand-icon" aria-hidden="true">SD</div>
          <div>
            <div class="snav-brand-nome">SIGDOC-SUMBE</div>
            <div class="snav-brand-sub">DMS · Sumbe</div>
          </div>
        </div>

        <!-- Botão de colapso (desktop) -->
        <div class="snav-collapse-wrap">
          <button class="snav-collapse-btn" onclick="SIGDOC_NAV.toggleColapso()"
                  aria-label="Recolher ou expandir o menu" title="Recolher menu">
            ${svg('recolher')}
          </button>
        </div>

        <!-- Nav items -->
        <nav class="snav-body">
          ${gruposHtml}
        </nav>

        <!-- Divider -->
        <div class="snav-divider"></div>

        <!-- Footer utilizador -->
        <div class="snav-footer">
          <div class="snav-avatar" id="snav-avatar">${esc(iniciais)}</div>
          <div class="snav-user-info">
            <div class="snav-user-nome" id="snav-nome">${esc(config.nome || '—')}</div>
            <div class="snav-user-perfil" id="snav-perfil">${perfilLabel}</div>
          </div>
          <button class="snav-logout-btn" onclick="SIGDOC_NAV.logout(this)" title="Terminar sessão" aria-label="Terminar sessão" aria-haspopup="dialog" aria-expanded="false">${svg('sair')}</button>
        </div>

      </aside>`;
  }

  /* ─────────────────────────────────────────
     API PÚBLICA
  ───────────────────────────────────────── */
  let _config = {};
  let _aberto = false;


  /* ─────────────────────────────────────────
     CONFIRMAÇÃO DE SAÍDA (Fase 23)
     Pequeno cartão ancorado ao botão de sair, igual em todas as páginas.
     Esc, clique fora ou «Cancelar» fecham; Enter confirma.
  ───────────────────────────────────────── */
  const CSS_SAIDA = `
    .sgs-pop {
      position: fixed; z-index: 10050; width: 252px;
      background: #fff; color: #17201B; border: 1px solid #E2E6E2; border-radius: 12px;
      box-shadow: 0 12px 32px rgba(11,59,44,.18), 0 2px 6px rgba(11,59,44,.08);
      padding: 14px 14px 12px; font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      opacity: 0; transform: translateY(6px) scale(.97); transform-origin: var(--sgs-origem, bottom left);
      transition: opacity .14s ease-out, transform .16s cubic-bezier(.2,.8,.2,1);
    }
    .sgs-pop.sgs-abaixo { transform: translateY(-6px) scale(.97); }
    .sgs-pop.sgs-visivel { opacity: 1; transform: none; }
    .sgs-cab { display: flex; align-items: flex-start; gap: 10px; }
    .sgs-ic {
      width: 30px; height: 30px; border-radius: 8px; flex-shrink: 0;
      background: #FDECEA; color: #B42318; display: flex; align-items: center; justify-content: center;
    }
    .sgs-ic svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .sgs-tit { font-size: 14px; font-weight: 700; line-height: 1.25; margin: 1px 0 2px; }
    .sgs-txt { font-size: 12.5px; color: #5B6660; line-height: 1.4; margin: 0; }
    .sgs-accoes { display: flex; gap: 8px; margin-top: 12px; }
    .sgs-btn {
      flex: 1; height: 34px; border-radius: 8px; font: 600 13px/1 'Plus Jakarta Sans', system-ui, sans-serif;
      cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      transition: background .12s ease-out, border-color .12s ease-out, color .12s ease-out;
    }
    .sgs-btn:focus-visible { outline: 2px solid #146C4E; outline-offset: 2px; }
    .sgs-cancelar { background: #fff; color: #17201B; border: 1px solid #D5DBD6; }
    .sgs-cancelar:hover { background: #F4F5F2; }
    .sgs-sair { background: #B42318; color: #fff; border: 1px solid #B42318; }
    .sgs-sair:hover { background: #912018; border-color: #912018; }
    .sgs-sair[disabled] { opacity: .85; cursor: progress; }
    .sgs-roda {
      width: 12px; height: 12px; border-radius: 50%;
      border: 2px solid rgba(255,255,255,.45); border-top-color: #fff;
      animation: sgs-gira .7s linear infinite;
    }
    @keyframes sgs-gira { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) {
      .sgs-pop, .sgs-pop.sgs-abaixo { transition: opacity .1s; transform: none; }
      .sgs-roda { animation-duration: 1.6s; }
    }
  `;

  let _saida = null; // { pop, ancora, fechar }

  function _fecharSaida(devolverFoco) {
    if (!_saida) return;
    const { pop, ancora, limpar } = _saida;
    _saida = null;
    limpar();
    if (ancora) ancora.setAttribute('aria-expanded', 'false');
    pop.classList.remove('sgs-visivel');
    setTimeout(() => pop.remove(), 160);
    if (devolverFoco && ancora && document.contains(ancora)) ancora.focus({ preventScroll: true });
  }

  function confirmarSaida(ancora, aoConfirmar) {
    // Segundo clique no mesmo botão fecha
    if (_saida) { const mesma = _saida.ancora === ancora; _fecharSaida(true); if (mesma) return; }

    if (!document.getElementById('sigdoc-saida-style')) {
      const st = document.createElement('style');
      st.id = 'sigdoc-saida-style'; st.textContent = CSS_SAIDA;
      document.head.appendChild(st);
    }

    const pop = document.createElement('div');
    pop.className = 'sgs-pop';
    pop.setAttribute('role', 'alertdialog');
    pop.setAttribute('aria-labelledby', 'sgs-tit');
    pop.setAttribute('aria-describedby', 'sgs-txt');
    pop.innerHTML =
      '<div class="sgs-cab"><span class="sgs-ic">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>' +
      '</span><div><p class="sgs-tit" id="sgs-tit">Terminar sessão?</p>' +
      '<p class="sgs-txt" id="sgs-txt">Terá de entrar de novo.</p></div></div>' +
      '<div class="sgs-accoes"><button type="button" class="sgs-btn sgs-cancelar">Cancelar</button>' +
      '<button type="button" class="sgs-btn sgs-sair">Sair</button></div>';
    document.body.appendChild(pop);

    // Posição: por cima do botão (menu lateral está em baixo); se não couber, por baixo
    const W = pop.offsetWidth, H = pop.offsetHeight, M = 8;
    const r = ancora ? ancora.getBoundingClientRect()
                     : { left: (innerWidth - W) / 2, right: (innerWidth + W) / 2, top: innerHeight / 2 + H / 2, bottom: innerHeight / 2 - H / 2 };
    let left = r.right - W + 6;              // alinhado à direita do botão
    if (left < M) left = Math.min(r.left - 6, innerWidth - W - M);
    left = Math.max(M, Math.min(left, innerWidth - W - M));
    let top = r.top - H - 10, abaixo = false;
    if (top < M) { top = r.bottom + 10; abaixo = true; }
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(Math.min(top, innerHeight - H - M)) + 'px';
    const ox = ancora ? Math.max(12, Math.min(W - 12, (r.left + r.right) / 2 - left)) : W / 2;
    pop.style.setProperty('--sgs-origem', ox + 'px ' + (abaixo ? 'top' : 'bottom'));
    if (abaixo) pop.classList.add('sgs-abaixo');

    const bCanc = pop.querySelector('.sgs-cancelar');
    const bSair = pop.querySelector('.sgs-sair');

    const aoTeclar = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); _fecharSaida(true); }
      else if (e.key === 'Tab') {             // foco fica nos dois botões
        e.preventDefault();
        (document.activeElement === bSair ? bCanc : bSair).focus();
      }
    };
    const aoClicarFora = (e) => {
      if (pop.contains(e.target) || (ancora && ancora.contains(e.target))) return;
      _fecharSaida(false);
    };
    const aoMudar = () => _fecharSaida(false);
    document.addEventListener('keydown', aoTeclar, true);
    document.addEventListener('pointerdown', aoClicarFora, true);
    window.addEventListener('resize', aoMudar);

    _saida = {
      pop, ancora,
      limpar() {
        document.removeEventListener('keydown', aoTeclar, true);
        document.removeEventListener('pointerdown', aoClicarFora, true);
        window.removeEventListener('resize', aoMudar);
      }
    };
    if (ancora) { ancora.setAttribute('aria-haspopup', 'dialog'); ancora.setAttribute('aria-expanded', 'true'); }

    bCanc.addEventListener('click', () => _fecharSaida(true));
    bSair.addEventListener('click', async () => {
      bSair.disabled = true; bCanc.disabled = true;
      bSair.innerHTML = '<span class="sgs-roda" aria-hidden="true"></span>A sair…';
      try {
        await aoConfirmar();
        _fecharSaida(false);   // ex.: no Dashboard o ecrã de entrada aparece no mesmo sítio
      } catch (e) {
        console.error('[SIGDOC] Falha ao terminar sessão:', e);
        bSair.disabled = false; bCanc.disabled = false; bSair.textContent = 'Tentar de novo';
      }
    });

    requestAnimationFrame(() => { pop.classList.add('sgs-visivel'); bSair.focus({ preventScroll: true }); });
  }

  return {

    /** Fase 19: lista única de páginas (cópia), para o Dashboard e a pesquisa */
    itens() {
      return GRUPOS.map(g => ({ label: g.label, itens: g.itens.map(i => Object.assign({}, i, { perfis: i.perfis.slice() })) }));
    },
    /** Perfis que podem abrir a página com este id (ou null se não existir) */
    perfisDe(id) {
      for (const g of GRUPOS) for (const i of g.itens) if (i.id === id) return i.perfis.slice();
      return null;
    },
    /** Ícone SVG do menu, para reutilizar noutros menus */
    icone(nome) { return svg(nome); },

    /**
     * Inicializa a navegação.
     * @param {Object} config
     * @param {string} config.pagina   - ID da página actual (ex: 'painel')
     * @param {string} config.nome     - Nome do utilizador
     * @param {string} config.perfil   - Perfil: admin|director|chefe|tecnico|funcionario
     * @param {string[]} [config.roles] - Lista de roles do utilizador
     * @param {Object} [config.badges] - Ex: { aprovacoes: 3 }
     * @param {Function} [config.onLogout] - Callback de logout personalizado
     */
    mount(config) {
      _config = config;

      // Injectar CSS
      if (!document.getElementById('sigdoc-nav-style')) {
        const style = document.createElement('style');
        style.id = 'sigdoc-nav-style';
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      // Envolver conteúdo existente do body num wrapper
      const bodyChildren = Array.from(document.body.childNodes);
      const pageContent = document.createElement('div');
      pageContent.id = 'sigdoc-page-content';
      bodyChildren.forEach(node => pageContent.appendChild(node));
      document.body.appendChild(pageContent);

      // Injectar sidebar antes do content wrapper
      const navContainer = document.createElement('div');
      navContainer.innerHTML = buildSidebar(config);
      while (navContainer.firstChild) {
        document.body.insertBefore(navContainer.firstChild, pageContent);
      }

      // Preparar layout body
      document.body.classList.add('sigdoc-nav-ready');

      // Restaurar estado de colapso guardado
      if (localStorage.getItem('sigdoc-sidebar-colapsada') === '1') {
        const sidebar = document.getElementById('sigdoc-sidebar');
        const content = document.getElementById('sigdoc-page-content');
        if (sidebar) sidebar.classList.add('snav-colapsado');
        if (content) content.classList.add('snav-conteudo-colapsado');
      }

      // Fechar sidebar ao clicar num link (mobile)
      document.querySelectorAll('.snav-item').forEach(el => {
        el.addEventListener('click', () => {
          if (window.innerWidth <= 768) this.fechar();
        });
      });

      // Atalho de teclado: Alt+M para abrir/fechar
      document.addEventListener('keydown', e => {
        if (e.altKey && e.key === 'm') this.toggle();
      });
    },

    /** Actualiza dados do utilizador sem re-renderizar tudo */
    setUser(nome, perfil, roles) {
      const authz = window.SIGDOC_AUTHZ;
      const perfilInfo = authz
        ? authz.normalizarPerfilDoc(roles ? { perfil, roles } : perfil)
        : { perfilPrincipal: perfil };
      const el_nome   = document.getElementById('snav-nome');
      const el_perfil = document.getElementById('snav-perfil');
      const el_avatar = document.getElementById('snav-avatar');
      if (el_nome)   el_nome.textContent   = nome;
      if (el_perfil) {
        el_perfil.textContent = authz
          ? authz.obterEtiquetaPrincipal(perfilInfo, PERFIL_LABEL)
          : (PERFIL_LABEL[perfil] || perfil);
      }
      if (el_avatar) el_avatar.textContent = nome.split(' ').slice(0,2).map(p => p[0]).join('').toUpperCase();
    },

    /** Actualiza badges de notificação */
    setBadges(badges) {
      Object.entries(badges).forEach(([paginaId, count]) => {
        const item = document.querySelector(`.snav-item[data-pagina="${paginaId}"]`);
        if (!item) return;
        let badge = item.querySelector('.snav-badge');
        if (count > 0) {
          if (!badge) {
            badge = document.createElement('span');
            badge.className = 'snav-badge';
            item.appendChild(badge);
          }
          badge.textContent = count;
        } else if (badge) {
          badge.remove();
        }
      });
    },

    toggle() {
      const sidebar  = document.getElementById('sigdoc-sidebar');
      const overlay  = document.getElementById('sigdoc-nav-overlay');
      const toggle   = document.getElementById('sigdoc-nav-toggle');
      _aberto = !_aberto;
      sidebar.classList.toggle('snav-aberto', _aberto);
      overlay.classList.toggle('snav-aberto', _aberto);
      if (toggle) {
        toggle.innerHTML = svg(_aberto ? 'fechar' : 'menu');
        toggle.setAttribute('aria-expanded', _aberto ? 'true' : 'false');
        toggle.setAttribute('aria-label', _aberto ? 'Fechar menu' : 'Abrir menu');
      }
    },

    fechar() {
      const sidebar  = document.getElementById('sigdoc-sidebar');
      const overlay  = document.getElementById('sigdoc-nav-overlay');
      const toggle   = document.getElementById('sigdoc-nav-toggle');
      _aberto = false;
      sidebar.classList.remove('snav-aberto');
      overlay.classList.remove('snav-aberto');
      if (toggle) {
        toggle.innerHTML = svg('menu');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Abrir menu');
      }
    },

    /** Colapsa/expande a sidebar em desktop. Estado persiste via localStorage. */
    toggleColapso() {
      const sidebar = document.getElementById('sigdoc-sidebar');
      const content = document.getElementById('sigdoc-page-content');
      if (!sidebar) return;
      const estaColapsado = sidebar.classList.toggle('snav-colapsado');
      if (content) content.classList.toggle('snav-conteudo-colapsado', estaColapsado);
      localStorage.setItem('sigdoc-sidebar-colapsada', estaColapsado ? '1' : '0');
    },

    /** Colapsa a sidebar programaticamente. */
    colapsar() {
      const sidebar = document.getElementById('sigdoc-sidebar');
      const content = document.getElementById('sigdoc-page-content');
      if (!sidebar) return;
      sidebar.classList.add('snav-colapsado');
      if (content) content.classList.add('snav-conteudo-colapsado');
      localStorage.setItem('sigdoc-sidebar-colapsada', '1');
    },

    /** Expande a sidebar programaticamente. */
    expandir() {
      const sidebar = document.getElementById('sigdoc-sidebar');
      const content = document.getElementById('sigdoc-page-content');
      if (!sidebar) return;
      sidebar.classList.remove('snav-colapsado');
      if (content) content.classList.remove('snav-conteudo-colapsado');
      localStorage.setItem('sigdoc-sidebar-colapsada', '0');
    },

    // Fase 23: pede confirmação antes de sair (antes saía logo nas páginas com este menu)
    confirmarSaida,

    logout(ancora) {
      const btn = (ancora && ancora.nodeType === 1) ? ancora : document.querySelector('.snav-logout-btn');
      confirmarSaida(btn, () => SIGDOC_NAV._sairJa());
    },

    _sairJa() {
      if (_config.onLogout) {
        return _config.onLogout();
      } else {
        // Comportamento padrão: tentar usar Firebase signOut se disponível
        if (window._sigdocAuth) {
          import('https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js')
            .then(({ signOut }) => signOut(window._sigdocAuth))
            .then(() => { window.location.href = 'index.html'; })
            .catch(() => { window.location.href = 'index.html'; });
        } else {
          window.location.href = 'index.html';
        }
      }
    }
  };

})();


/* ═══════════════════════════════════════════════════════════════
   INSTRUÇÕES DE INTEGRAÇÃO — Como usar em qualquer página
   ═══════════════════════════════════════════════════════════════

   1. Copiar sigdoc-nav.js para a mesma pasta das páginas HTML.

   2. Adicionar no <head> da página, ANTES dos outros scripts:
      <script src="sigdoc-nav.js"></script>

   3. No bloco de autenticação Firebase, após confirmar o perfil,
      chamar SIGDOC_NAV.mount(). Exemplo para auditoria.html:

      // Mostrar painel
      document.getElementById("ecra-carregando").style.display = "none";
      document.getElementById("ecra-principal").style.display = "block";

      // Montar navegação
      SIGDOC_NAV.mount({
        pagina:   'auditoria',          // id da página actual
        nome:     nome,                 // nome do utilizador
        perfil:   perfil,               // perfil Firebase
        onLogout: async () => {
          const { signOut } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js");
          await signOut(auth);
          window.location.href = "index.html";
        }
      });

   4. Remover o botão "← Painel" / "← Voltar" das topbars
      (a sidebar já substitui essa navegação).

   5. IDs das páginas disponíveis:
      'index'       → index.html        (Dashboard)
      'cadastro'    → cadastro.html     (Cadastro)
      'portal'      → portal.html       (Documentos)
      'aprovacoes'  → aprovacoes.html   (Aprovações)
      'auditoria'   → auditoria.html    (Auditoria)
      'painel'      → painel.html       (Painel RH)
      'utilizadores'→ index.html        (Utilizadores)
      'codigos'     → codigos-activacao.html (Códigos de activação; só admin)

   6. Para mostrar badges (ex: 3 aprovações pendentes):
      SIGDOC_NAV.setBadges({ aprovacoes: 3 });

═══════════════════════════════════════════════════════════════ */
