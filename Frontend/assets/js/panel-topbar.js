/* Controles compartidos de la barra superior para las secciones privadas LEXIM */
(() => {
  'use strict';

  const topbar = document.querySelector('.topbar');
  if (!topbar || document.getElementById('user-menu-shared')) return;

  const userPill = topbar.querySelector('.user-pill');
  if (userPill) {
    const menu = document.createElement('div');
    menu.className = 'user-menu user-menu-shared';
    menu.id = 'user-menu-shared';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = userPill.className + ' user-menu-toggle-shared';
    toggle.id = 'user-menu-toggle-shared';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-haspopup', 'true');
    toggle.setAttribute('aria-label', 'Abrir menú de usuario');

    while (userPill.firstChild) toggle.appendChild(userPill.firstChild);
    const chevron = document.createElement('i');
    chevron.className = 'fas fa-chevron-down user-menu-chevron-shared';
    chevron.setAttribute('aria-hidden', 'true');
    toggle.appendChild(chevron);

    const dropdown = document.createElement('div');
    dropdown.className = 'user-menu-dropdown-shared';
    dropdown.id = 'user-menu-dropdown-shared';
    dropdown.hidden = true;
    dropdown.innerHTML = '<button class="user-menu-logout-shared" type="button"><i class="fas fa-sign-out-alt" aria-hidden="true"></i><span>Cerrar sesión</span></button>';

    menu.append(toggle, dropdown);
    userPill.replaceWith(menu);

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      dropdown.hidden = open;
    });

    document.addEventListener('click', event => {
      if (!menu.contains(event.target)) {
        dropdown.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    dropdown.querySelector('.user-menu-logout-shared').addEventListener('click', openLogoutConfirmation);
  }

  const style = document.createElement('style');
  style.textContent = `
    .user-menu-shared{position:relative;display:flex;align-items:center}
    .user-menu-toggle-shared{display:flex;align-items:center;gap:9px;cursor:pointer;font:inherit;padding:0;border:0;background:transparent;color:inherit;appearance:none}
    .user-menu-toggle-shared .u-name{white-space:nowrap}
    .user-menu-chevron-shared{font-size:.62rem;color:#71858b;margin-left:2px}
    .user-menu-dropdown-shared{position:absolute;right:0;top:calc(100% + 8px);z-index:100;min-width:180px;padding:6px;background:#fff;border:1px solid rgba(35,76,88,.14);border-radius:10px;box-shadow:0 8px 24px rgba(18,42,48,.16)}
    .user-menu-dropdown-shared[hidden]{display:none}
    .user-menu-logout-shared{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:7px;background:transparent;color:#a33b3b;font:600 .82rem Montserrat,sans-serif;text-align:left;cursor:pointer}
    .user-menu-logout-shared:hover{background:rgba(163,59,59,.08)}
    #btnRefresh.is-loading i{animation:lexim-shared-spin .8s linear infinite}
    @keyframes lexim-shared-spin{to{transform:rotate(360deg)}}
    @media(max-width:540px){.user-menu-toggle-shared .u-name{max-width:105px;overflow:hidden;text-overflow:ellipsis}}
  `;
  document.head.appendChild(style);

  const refreshButton = document.getElementById('btnRefresh');
  if (refreshButton) {
    refreshButton.addEventListener('click', () => {
      refreshButton.classList.add('is-loading');
      window.setTimeout(() => refreshButton.classList.remove('is-loading'), 1100);
    }, true);
  }

  function openLogoutConfirmation() {
    const overlay = document.getElementById('sharedLogoutConfirm');
    if (overlay) { overlay.classList.add('active'); overlay.setAttribute('aria-hidden', 'false'); }
  }

  const confirmOverlay = document.createElement('div');
  confirmOverlay.className = 'session-overlay';
  confirmOverlay.id = 'sharedLogoutConfirm';
  confirmOverlay.setAttribute('aria-hidden', 'true');
  confirmOverlay.innerHTML = `
    <div class="session-modal" role="dialog" aria-modal="true" aria-labelledby="sharedLogoutTitle">
      <i class="fas fa-sign-out-alt" aria-hidden="true"></i>
      <h3 id="sharedLogoutTitle">¿Cerrar sesión?</h3>
      <p>¿Estás seguro de que deseas salir del sistema LEXIM?</p>
      <div class="session-actions">
        <button type="button" class="session-btn cancel" id="sharedCancelLogout">Cancelar</button>
        <button type="button" class="session-btn confirm" id="sharedConfirmLogout">Cerrar sesión</button>
      </div>
    </div>`;
  const loadingOverlay = document.createElement('div');
  loadingOverlay.className = 'session-overlay';
  loadingOverlay.id = 'sharedLogoutLoading';
  loadingOverlay.innerHTML = `
    <div class="logout-loader">
      <div class="logout-spinner" id="sharedLogoutSpinner"></div>
      <div class="logout-status" id="sharedLogoutStatus">Cerrando sesión...</div>
      <div class="logout-note" id="sharedLogoutNote">Por favor espera un momento.</div>
    </div>`;
  document.body.append(confirmOverlay, loadingOverlay);

  const closeConfirmation = () => { confirmOverlay.classList.remove('active'); confirmOverlay.setAttribute('aria-hidden', 'true'); };
  document.getElementById('sharedCancelLogout').addEventListener('click', closeConfirmation);
  confirmOverlay.addEventListener('click', event => {
    if (event.target === confirmOverlay) closeConfirmation();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeConfirmation();
  });

  document.getElementById('sharedConfirmLogout').addEventListener('click', async () => {
    closeConfirmation();
    const token = localStorage.getItem('token');
    if (token) {
      try {
        await fetch('/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
        });
      } catch (_) {}
    }

    ['usuario', 'tipo_usuario', 'rol', 'token'].forEach(key => localStorage.removeItem(key));
    loadingOverlay.classList.add('active');
    loadingOverlay.setAttribute('aria-hidden', 'false');
    const spinner = document.getElementById('sharedLogoutSpinner');
    const status = document.getElementById('sharedLogoutStatus');
    const note = document.getElementById('sharedLogoutNote');
    spinner.style.display = 'block';
    status.textContent = 'Cerrando sesión...';
    note.textContent = 'Por favor espera un momento.';
    window.setTimeout(() => {
      spinner.style.display = 'none';
      status.textContent = 'Sesión cerrada exitosamente';
      note.textContent = 'Redirigiendo al inicio...';
    }, 1400);
    window.setTimeout(() => { window.location.href = 'login.html'; }, 2400);
  });
})();
