/* ==========================================================================
   NEXORA Core & Unified Navigation Shell (nexora-core.js)
   Configure supabase-config.js before enabling auth.
   ========================================================================== */
(function () {
  // Prevent the unified shell from being initialized twice if a page or builder
  // accidentally includes nexora-core.js more than once.
  if (window.__NEXORA_CORE_INITIALIZED__) return;
  window.__NEXORA_CORE_INITIALIZED__ = true;

  const cfg = window.NEXORA_CONFIG || {};
  const configured = !!(
    cfg.supabaseUrl &&
    cfg.supabaseAnonKey &&
    !String(cfg.supabaseUrl).includes('YOUR_') &&
    !String(cfg.supabaseAnonKey).includes('YOUR_')
  );
  const sb =
    configured && window.supabase
      ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        })
      : null;

  window.NEXORA = {
    sb,
    supabase: sb,
    configured,
    user: null,
    profile: null,
    toast(msg) {
      let t = document.getElementById('toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'toast';
        t.className = 'nx-toast';
        document.body.append(t);
      }
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
    },
    async session() {
      if (!sb) return null;
      const { data } = await sb.auth.getSession();
      return data.session || null;
    },
    async requireLogin(returnTo) {
      const s = await this.session();
      if (!s) {
        location.href =
          'auth.html?next=' + encodeURIComponent(returnTo || location.pathname + location.search);
        return false;
      }
      return true;
    },
    async signOut() {
      if (!sb) {
        this.toast('Autentikasi belum dikonfigurasi.');
        return;
      }
      const { error } = await sb.auth.signOut({ scope: 'global' });
      if (error) this.toast(error.message);
      else location.href = 'index.html';
    },
    async profileLoad() {
      const s = await this.session();
      this.user = s?.user || null;
      if (this.user && sb) {
        const { data } = await sb
          .from('profiles')
          .select('*')
          .eq('id', this.user.id)
          .maybeSingle();
        this.profile = data || null;
      } else {
        this.profile = null;
      }
      return this.user;
    },
    async activity(resourceId, action = 'opened') {
      if (!sb || !this.user) return;
      await sb.from('activity_history').insert({
        user_id: this.user.id,
        resource_id: resourceId,
        action,
      });
    },
    async favorite(resourceId) {
      if (!sb || !this.user) return false;
      const { data } = await sb
        .from('favorites')
        .select('resource_id')
        .eq('resource_id', resourceId)
        .maybeSingle();
      if (data) {
        await sb.from('favorites').delete().eq('resource_id', resourceId);
        return false;
      }
      await sb.from('favorites').insert({ user_id: this.user.id, resource_id: resourceId });
      return true;
    },
    async resourceAccess(id) {
      if (!sb) return { allowed: true, reason: 'preview' };
      const { data, error } = await sb.rpc('check_resource_access', {
        resource_id: String(id),
      });
      if (error || !data) return { allowed: false, reason: 'unavailable' };
      return data;
    },
  };

  function currentPage() {
    const p = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    return p === '' ? 'index.html' : p;
  }

  function applyPrefs(prefs) {
    if (!prefs) return;
    const root = document.documentElement;
    const accents = { purple: '#a27bff', blue: '#62aaff', pink: '#ff8fc7' };
    if (prefs.accent_color && accents[prefs.accent_color]) {
      root.style.setProperty('--purple', accents[prefs.accent_color]);
      root.style.setProperty('--nx-accent', accents[prefs.accent_color]);
    }
    const mode = prefs.theme || 'dark';
    const useLight =
      mode === 'light' ||
      (mode === 'system' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: light)').matches);
    document.body.classList.toggle('nx-theme-light', useLight);
  }

  function navIcon(type) {
    const icons = {
      profile: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 14.5-4 16 0"/></svg>',
      converter: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v14H4z"/><path d="m8 9-2 3 2 3m8-6 2 3-2 3m-3-7-2 8"/></svg>',
      business: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
      dashboard: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
      favorites: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
      activity: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
      settings: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
      help: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 5.8 1c0 2-3 2-3 4"/><circle cx="12" cy="17" r="0.6" fill="currentColor"/></svg>',
      about: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
      privacy: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z"/></svg>',
      terms: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
      admin: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 4v6c0 4-3 7-8 8-5-1-8-4-8-8V7l8-4z"/><path d="M9 12l2 2 4-4"/></svg>',
      login: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/></svg>',
      logout: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>',
      menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>',
    };
    return icons[type] || '';
  }

  function renderShell() {
    if (document.getElementById('nxUnifiedHeader')) return;
    document.body.classList.add('nx-unified-active');

    // Short branded intro on every page, matching the NEXORA reference video.
    if (!document.getElementById('nxIntro')) {
      const intro = document.createElement('div');
      intro.id = 'nxIntro';
      intro.className = 'nx-intro';
      intro.setAttribute('aria-hidden', 'true');
      intro.innerHTML = '<div class="nx-intro-brand">NEXORA<span>.</span><i class="nx-intro-mark"></i></div>';
      document.body.appendChild(intro);
      window.setTimeout(() => intro.classList.add('is-leaving'), 850);
      window.setTimeout(() => intro.remove(), 1450);
    }

    const page = currentPage();
    const pageTitles = {
      'index.html': 'PERSONAL PROFILE',
      'business.html': 'BUSINESS CENTER',
      'dashboard.html': 'MY DASHBOARD',
      'favorites.html': 'MY FAVORITES',
      'activity.html': 'ACTIVITY HISTORY',
      'settings.html': 'SETTINGS',
      'help.html': 'HELP CENTER',
      'about.html': 'ABOUT NEXORA',
      'auth.html': 'LOGIN / REGISTER',
      'reset-password.html': 'RESET PASSWORD',
      'admin.html': 'ADMIN CENTER',
      'privacy.html': 'PRIVACY POLICY',
      'terms.html': 'TERMS & CONDITIONS',
      'converter.html': 'HTML CONVERTER'
    };
    const pageTitle = pageTitles[page] || 'NEXORA';
    const user = window.NEXORA.user;
    const profile = window.NEXORA.profile;
    const displayName = user
      ? profile?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Member'
      : 'Guest';
    const userEmail = user ? user.email || '' : 'Belum masuk';
    const avatarChar = (displayName || 'G').trim().charAt(0).toUpperCase();
    const isAdmin = profile?.role === 'admin';

    // Header
    const header = document.createElement('header');
    header.id = 'nxUnifiedHeader';
    header.className = 'nx-header';
    header.innerHTML = `
      <div class="nx-header-left">
        <a href="index.html" class="nx-brand">
          <span>NEXORA<span class="nx-brand-dot">.</span></span>
        </a>
      </div>
      <div class="nx-header-title" aria-label="Halaman saat ini">${pageTitle}</div>
      <div class="nx-header-right">
        <a href="${user ? 'dashboard.html' : 'auth.html'}" class="nx-header-pill ${user ? '' : 'is-guest'}" id="nxAuthPill">
          <span class="nx-dot"></span>
          <span class="nx-header-pill-text" data-nx-auth-status>${displayName}</span>
        </a>
        <button type="button" class="nx-hamburger" id="nxMenuBtn" aria-label="Buka menu navigasi" aria-controls="nxSidebar" aria-expanded="false">${navIcon('menu')}</button>
      </div>
    `;
    document.body.prepend(header);

    // Overlay + Sidebar Drawer
    const overlay = document.createElement('div');
    overlay.id = 'nxOverlay';
    overlay.className = 'nx-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    const link = (href, label, icon) => {
      const active = page === href.toLowerCase() ? ' active' : '';
      return `<a class="nx-nav-link${active}" href="${href}"><span class="nx-nav-ico">${navIcon(icon)}</span><span>${label}</span></a>`;
    };

    const sidebar = document.createElement('aside');
    sidebar.id = 'nxSidebar';
    sidebar.className = 'nx-sidebar';
    sidebar.setAttribute('role', 'dialog');
    sidebar.setAttribute('aria-modal', 'true');
    sidebar.setAttribute('aria-hidden', 'true');
    sidebar.setAttribute('aria-label', 'Navigasi NEXORA');
    sidebar.innerHTML = `
      <div class="nx-sidebar-head">
        <a href="index.html" class="nx-brand">
          <span class="nx-brand-mark">N</span>
          <span>NEXORA</span>
        </a>
        <button type="button" class="nx-sidebar-close" id="nxCloseBtn" aria-label="Tutup menu">&times;</button>
      </div>
      <nav class="nx-sidebar-scroll">
        <div class="nx-nav-group">
          <div class="nx-nav-label">MAIN</div>
          ${link('index.html', 'Personal Profile', 'profile')}
          ${link('business.html', 'Business Center', 'business')}
          ${link('converter.html', 'HTML Converter', 'converter')}
        </div>
        <div class="nx-nav-group">
          <div class="nx-nav-label">MY ACCOUNT</div>
          ${link('dashboard.html', 'My Dashboard', 'dashboard')}
          ${link('favorites.html', 'My Favorites', 'favorites')}
          ${link('activity.html', 'Activity History', 'activity')}
          ${link('settings.html', 'Settings', 'settings')}
          ${isAdmin ? link('admin.html', 'Admin Dashboard', 'admin') : ''}
        </div>
        <div class="nx-nav-group">
          <div class="nx-nav-label">SUPPORT</div>
          ${link('help.html', 'Help Center', 'help')}
          ${link('about.html', 'About NEXORA', 'about')}
        </div>
        <div class="nx-nav-group">
          <div class="nx-nav-label">LEGAL</div>
          ${link('privacy.html', 'Privacy Policy', 'privacy')}
          ${link('terms.html', 'Terms of Service', 'terms')}
        </div>
      </nav>
      <div class="nx-sidebar-foot" id="nxSidebarFoot">
        <div class="nx-user-card">
          <div class="nx-avatar" id="nxAvatar">${avatarChar}</div>
          <div class="nx-user-meta">
            <div class="nx-user-name" id="nxUserName">${displayName}</div>
            <div class="nx-user-email" id="nxUserEmail">${userEmail}</div>
          </div>
        </div>
        ${
          user
            ? `<a href="#" class="nx-nav-link nx-nav-danger" id="nxLogoutBtn"><span class="nx-nav-ico">${navIcon('logout')}</span><span>Logout</span></a>`
            : `<a href="auth.html" class="nx-btn nx-btn-primary nx-btn-block">${navIcon('login')}<span>Login / Register</span></a>`
        }
      </div>
    `;

    document.body.append(overlay, sidebar);

    // Unified Footer for subpages
    if (document.body.classList.contains('nx-subpage') && !document.querySelector('.nx-footer')) {
      const footer = document.createElement('footer');
      footer.className = 'nx-footer';
      footer.innerHTML = `
        <div class="nx-footer-inner">
          <span>&copy; ${new Date().getFullYear()} NEXORA Ecosystem. All rights reserved.</span>
          <div class="nx-footer-links">
            <a href="help.html">Help Center</a>
            <a href="about.html">About</a>
            <a href="privacy.html">Privacy</a>
            <a href="terms.html">Terms</a>
          </div>
        </div>
      `;
      document.body.append(footer);
    }

    const menuBtn = document.getElementById('nxMenuBtn');
    const closeBtn = document.getElementById('nxCloseBtn');

    function setOpen(open) {
      sidebar.classList.toggle('open', open);
      overlay.classList.toggle('open', open);
      document.body.classList.toggle('nx-nav-open', open);
      overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
      sidebar.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) closeBtn?.focus({ preventScroll: true });
      else menuBtn?.focus({ preventScroll: true });
    }

    if (menuBtn) menuBtn.addEventListener('click', () => setOpen(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
    overlay.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) setOpen(false);
    });

    const lo = document.getElementById('nxLogoutBtn');
    if (lo) {
      lo.addEventListener('click', (e) => {
        e.preventDefault();
        window.NEXORA.signOut();
      });
    }
  }

  function updateAuthUI() {
    const user = window.NEXORA.user;
    const profile = window.NEXORA.profile;
    const displayName = user
      ? profile?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Member'
      : 'Guest';
    const userEmail = user ? user.email || '' : 'Belum masuk';

    document.querySelectorAll('[data-nx-auth-status]').forEach((el) => {
      el.textContent = displayName;
    });
    const pill = document.getElementById('nxAuthPill');
    if (pill) {
      pill.href = user ? 'dashboard.html' : 'auth.html';
      pill.classList.toggle('is-guest', !user);
    }
    const avatar = document.getElementById('nxAvatar');
    if (avatar) avatar.textContent = displayName.trim().charAt(0).toUpperCase();
    const nameEl = document.getElementById('nxUserName');
    if (nameEl) nameEl.textContent = displayName;
    const emailEl = document.getElementById('nxUserEmail');
    if (emailEl) emailEl.textContent = userEmail;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const page = currentPage();
    // Apply saved theme immediately to avoid flash
    applyPrefs({
      theme: localStorage.getItem('nexora-theme') || localStorage.getItem('nx_theme') || 'dark',
      accent_color: localStorage.getItem('nexora-accent_color') || 'purple',
    });

    // Render shell immediately so hamburger never waits on network
    renderShell();

    await window.NEXORA.profileLoad();
    updateAuthUI();

    if (window.NEXORA.sb && window.NEXORA.user) {
      const { data: prefs } = await window.NEXORA.sb
        .from('user_settings')
        .select('theme,accent_color,language')
        .eq('user_id', window.NEXORA.user.id)
        .maybeSingle();
      if (prefs) {
        applyPrefs(prefs);
        if (prefs.language) document.documentElement.lang = prefs.language;
      }
      window.NEXORA.sb.auth.onAuthStateChange(async () => {
        await window.NEXORA.profileLoad();
        updateAuthUI();
      });
    }
  });
})();
