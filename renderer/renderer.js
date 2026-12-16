(async function () {
  const $ = (id) => document.getElementById(id);
  const appInfo = await window.lanceur.appInfo();
  let info = { menus: [], cards: [] };
  const SVG = 'http://www.w3.org/2000/svg';

  // Icônes disponibles pour le champ "icon" d'un menu dans links.json.
  const ICONS = {
    home: 'M4 11l8-7 8 7M6 10v9h12v-9',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    book: 'M5 4h13v16H5zM9 4v16',
    users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.6-3.4 3.2-5 6.5-5s5.9 1.6 6.5 5M16 4.5a3.5 3.5 0 010 6.5M18.5 15.3c1.7.7 2.7 2.3 3 4.7',
    settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.900l2.1 2.100M17 17l2.1 2.100M4.9 19.100L7 17M17 7l2.1-2.1',
    play: 'M7 4l13 8-13 8z',
    server: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01',
    star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.3 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z',
    link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.700l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.700l1-1',
    back: 'M15 5l-7 7 7 7',
    forward: 'M9 5l7 7-7 7',
    reload: 'M20 12a8 8 0 11-2.3-5.7M20 4v5h-5',
    external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21',
    chevron: 'M6 9l6 6 6-6',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    check: 'M5 12l5 5 9-10'
  };
  function icon(name) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', ICONS[name] || ICONS.link);
    svg.append(p);
    return svg;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  let active = 0;
  let query = '';

  document.title = appInfo.title;
  $('brandName').textContent = appInfo.title;
  $('authName').textContent = appInfo.title;
  $('version').textContent = 'v' + appInfo.version;

  let items = [];
  let cardEls = [];
  // Reconstruit le menu et les cartes à partir de ce que le serveur a envoyé pour ce compte.
  function buildCatalog() {
  $('menu').replaceChildren();
  $('grid').replaceChildren();
  active = 0;
  query = '';
  $('search').value = '';

  // Menu latéral
  items = info.menus.map((m, i) => {
    const b = el('button', 'item');
    b.type = 'button';
    b.append(icon(m.icon), el('span', null, m.name), el('span', 'count', String(m.cardIds.length)));
    b.addEventListener('click', () => { active = i; closeSite(); closeProfile(); render(); });
    $('menu').append(b);
    return b;
  });

  // Les cartes sont construites une seule fois, puis affichées ou non selon le menu et la recherche.
  cardEls = info.cards.map((c) => {
    const card = el('article', 'card');
    const cover = el('div', 'cover');
    const letter = el('span', 'letter', (c.title.trim().charAt(0) || '?').toUpperCase());
    cover.append(letter);

    function showLogo() {
      const sources = c.logos.slice();
      const img = new Image();
      img.alt = '';
      img.className = 'logo';
      img.addEventListener('load', () => {
        if (img.naturalWidth < 2) { next(); return; }
        letter.remove();
        cover.append(img);
      });
      img.addEventListener('error', () => next());
      function next() { if (sources.length) img.src = sources.shift(); }
      next();
    }
    if (c.image) {
      const photo = new Image();
      photo.alt = '';
      photo.className = 'photo';
      photo.addEventListener('load', () => { letter.remove(); cover.append(photo); });
      photo.addEventListener('error', showLogo);
      photo.src = c.image;
    } else {
      showLogo();
    }

    card.append(cover, el('h2', null, c.title));
    if (c.description) card.append(el('p', 'desc', c.description));
    if (c.tag) card.append(el('span', 'tag', c.tag));

    const foot = el('div', 'foot');
    const copy = el('button', 'btn icon');
    copy.type = 'button';
    copy.title = 'Copier le lien';
    copy.setAttribute('aria-label', 'Copier le lien de ' + c.title);
    copy.append(icon('copy'));
    copy.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!(await window.lanceur.copy(c.id))) return;
      copy.replaceChildren(icon('check'));
      copy.classList.add('done');
      setTimeout(() => { copy.replaceChildren(icon('copy')); copy.classList.remove('done'); }, 1400);
    });
    const open = el('button', 'btn', 'Ouvrir');
    open.type = 'button';
    open.setAttribute('aria-label', 'Ouvrir ' + c.title);
    open.addEventListener('click', (e) => { e.stopPropagation(); openSite(c); });
    // Toute la carte est cliquable : le site s'affiche dans l'application.
    card.addEventListener('click', () => openSite(c));
    foot.append(el('span', 'host', c.host), copy, open);
    card.append(foot);

    card.dataset.search = [c.title, c.description, c.tag, c.host].join(' ').toLowerCase();
    $('grid').append(card);
    return card;
  });
  }

  // --- Site affiché dans l'application ---
  const host = $('viewHost');
  let siteOpen = false;
  function hostBounds() {
    const r = host.getBoundingClientRect();
    return { x: r.left, y: r.top + 1, width: r.width, height: r.height - 1 };
  }
  function openSite(c) {
    closeProfile();
    siteOpen = true;
    $('scroll').hidden = true;
    $('viewer').hidden = false;
    $('vTitle').textContent = c.title;
    $('vUrl').textContent = c.host;
    host.textContent = '';
    window.lanceur.openInApp(c.id, hostBounds());
  }
  function closeSite() {
    if (!siteOpen) return;
    siteOpen = false;
    window.lanceur.viewClose();
    $('viewer').hidden = true;
    $('scroll').hidden = false;
  }
  new ResizeObserver(() => { if (siteOpen) window.lanceur.viewBounds(hostBounds()); }).observe(host);
  window.addEventListener('resize', () => { if (siteOpen) window.lanceur.viewBounds(hostBounds()); });
  $('vBack').append(icon('back'));
  $('vForward').append(icon('forward'));
  $('vReload').append(icon('reload'));
  $('vExternal').append(icon('external'));
  $('vClose').addEventListener('click', closeSite);
  $('vBack').addEventListener('click', () => window.lanceur.viewNav('back'));
  $('vForward').addEventListener('click', () => window.lanceur.viewNav('forward'));
  $('vReload').addEventListener('click', () => window.lanceur.viewNav('reload'));
  $('vExternal').addEventListener('click', () => window.lanceur.viewNav('external'));
  window.lanceur.onViewState((st) => {
    if (!siteOpen) return;
    if (st.title) $('vTitle').textContent = st.title;
    if (st.url) { try { $('vUrl').textContent = new URL(st.url).host + new URL(st.url).pathname; } catch (e) { /* adresse inchangée */ } }
    $('vBack').disabled = !st.canGoBack;
    $('vForward').disabled = !st.canGoForward;
    $('viewbar').classList.toggle('loading', !!st.loading);
    if (st.error) {
      // La vue est réduite pour laisser voir le message.
      window.lanceur.viewBounds({ x: 0, y: 0, width: 0, height: 0 });
      host.textContent = 'Ce site ne répond pas. Vérifiez votre connexion, puis cliquez sur Recharger.';
    } else if (!st.loading) {
      window.lanceur.viewBounds(hostBounds());
    }
  });

  function render() {
    const menu = info.menus[active];
    items.forEach((b, i) => {
      if (i === active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('menuTitle').textContent = menu ? menu.name : info.title;
    const ids = new Set(menu ? menu.cardIds : []);
    const q = query.trim().toLowerCase();
    let shown = 0;
    cardEls.forEach((card, id) => {
      const ok = ids.has(id) && (!q || card.dataset.search.includes(q));
      card.hidden = !ok;
      if (ok) shown += 1;
    });
    $('empty').hidden = shown > 0;
    $('empty').textContent = !info.menus.length
      ? 'Aucun menu disponible pour votre compte.'
      : q ? 'Aucune carte ne correspond à « ' + query.trim() + ' » dans ce menu.' : 'Ce menu ne contient encore aucune carte.';
  }
  // La recherche est toujours disponible dans la barre du haut : elle ramène aux cartes.
  $('searchIcon').append(icon('search'));
  $('accChevron').append(icon('chevron'));
  $('search').addEventListener('input', (e) => { query = e.target.value; closeSite(); closeProfile(); render(); });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.body.classList.contains('locked')) {
      e.preventDefault();
      $('search').focus();
      $('search').select();
    } else if (e.key === 'Escape' && document.activeElement === $('search')) {
      $('search').value = '';
      query = '';
      render();
      $('search').blur();
    }
  });

  // --- Compte ---
  const ROLE_NAMES = { admin: 'Administrateur', membre: 'Membre' };
  let me = null;          // compte connecté
  let pendingAvatar;      // undefined = photo inchangée, null = retirée, texte = nouvelle image
  let profileOpen = false;

  function paintAvatar(node, username, avatar) {
    node.replaceChildren();
    if (avatar) {
      const img = new Image();
      img.alt = '';
      img.src = avatar;
      node.append(img);
    } else {
      node.textContent = (Array.from(username.trim())[0] || '?').toUpperCase();
    }
  }
  function paintAccount() {
    $('accName').textContent = me.username;
    $('accRole').textContent = ROLE_NAMES[me.role] || me.role;
    paintAvatar($('accAvatar'), me.username, me.avatar);
  }
  function say(id, text, bad) {
    $(id).textContent = text || '';
    $(id).classList.toggle('bad', !!bad);
  }

  function openProfile() {
    closeSite();
    profileOpen = true;
    pendingAvatar = undefined;
    $('scroll').hidden = true;
    $('profile').hidden = false;
    $('accountBtn').setAttribute('aria-current', 'page');
    $('pUser').value = me.username;
    $('pRole').textContent = ROLE_NAMES[me.role] || me.role;
    $('sEmail').value = me.email;
    $('sNew').value = '';
    $('sCurrent').value = '';
    $('pFile').value = '';
    paintAvatar($('pAvatar'), me.username, me.avatar);
    say('profileMsg', '');
    say('securityMsg', '');
  }
  function closeProfile() {
    if (!profileOpen) return;
    profileOpen = false;
    $('profile').hidden = true;
    $('accountBtn').removeAttribute('aria-current');
    $('scroll').hidden = false;
  }
  $('accountBtn').addEventListener('click', () => (profileOpen ? closeProfile() : openProfile()));
  $('pClose').addEventListener('click', closeProfile);

  // La photo choisie est recadrée au carré et réduite à 256 px avant l'envoi.
  $('pFile').addEventListener('change', () => {
    const file = $('pFile').files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { say('profileMsg', 'Choisissez une image JPEG, PNG ou WebP.', true); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#111114';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
        pendingAvatar = canvas.toDataURL('image/jpeg', 0.86);
        paintAvatar($('pAvatar'), me.username, pendingAvatar);
        say('profileMsg', 'Nouvelle photo prête : enregistrez le profil pour la garder.');
      };
      img.onerror = () => say('profileMsg', "Cette image n'a pas pu être lue.", true);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  $('pRemove').addEventListener('click', () => {
    pendingAvatar = null;
    $('pFile').value = '';
    paintAvatar($('pAvatar'), $('pUser').value || me.username, null);
    say('profileMsg', 'Photo retirée : enregistrez le profil pour confirmer.');
  });

  // Résultat d'une modification : compte à jour, session expirée ou message d'erreur.
  function afterSave(result, msgId, okText) {
    if (result.ok) {
      me = result.user;
      paintAccount();
      say(msgId, okText);
      return true;
    }
    if (result.expired) { closeProfile(); apply(result, 'login'); return false; }
    say(msgId, result.message, true);
    return false;
  }
  $('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('.primary');
    const form = { username: $('pUser').value.trim() };
    if (pendingAvatar !== undefined) form.avatar = pendingAvatar;
    button.disabled = true;
    say('profileMsg', '');
    try {
      if (afterSave(await window.lanceur.saveProfile(form), 'profileMsg', 'Profil enregistré.')) {
        pendingAvatar = undefined;
        $('pUser').value = me.username;
        paintAvatar($('pAvatar'), me.username, me.avatar);
      }
    } finally { button.disabled = false; }
  });
  $('securityForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('.primary');
    const form = { email: $('sEmail').value.trim(), newPassword: $('sNew').value, currentPassword: $('sCurrent').value };
    if (!form.currentPassword) { say('securityMsg', 'Saisissez votre mot de passe actuel.', true); return; }
    button.disabled = true;
    say('securityMsg', '');
    try {
      if (afterSave(await window.lanceur.saveSecurity(form), 'securityMsg', 'E-mail et mot de passe à jour.')) {
        $('sNew').value = '';
        $('sCurrent').value = '';
        $('sEmail').value = me.email;
      }
    } finally { button.disabled = false; }
  });

  function showAuth(which, message) {
    document.body.classList.add('locked');
    $('authWait').hidden = which !== 'wait';
    $('loginForm').hidden = which !== 'login';
    $('registerForm').hidden = which !== 'register';
    $('offline').hidden = which !== 'offline';
    if (which === 'login') { $('loginError').textContent = message || ''; $('loginId').focus(); }
    if (which === 'register') { $('registerError').textContent = message || ''; $('regUser').focus(); }
    if (which === 'offline') $('offlineMsg').textContent = message || '';
  }
  // Applique la réponse du processus principal : connecté, déconnecté ou serveur injoignable.
  function apply(result, from) {
    if (result.state === 'in') {
      info = { menus: result.menus, cards: result.cards };
      me = result.user;
      paintAccount();
      $('loginPass').value = '';
      $('regPass').value = '';
      buildCatalog();
      render();
      document.body.classList.remove('locked');
    } else if (result.state === 'offline') {
      showAuth('offline', result.message);
    } else {
      me = null;
      showAuth(from === 'register' ? 'register' : 'login', result.message);
    }
  }
  async function submit(form, from, call) {
    const button = form.querySelector('.primary');
    button.disabled = true;
    $(from + 'Error').textContent = '';
    try { apply(await call(), from); } finally { button.disabled = false; }
  }
  $('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const identifier = $('loginId').value.trim();
    const password = $('loginPass').value;
    if (!identifier || !password) { $('loginError').textContent = 'Saisissez votre pseudo ou e-mail et votre mot de passe.'; return; }
    submit(e.target, 'login', () => window.lanceur.login({ identifier, password }));
  });
  $('registerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const username = $('regUser').value.trim();
    const email = $('regEmail').value.trim();
    const password = $('regPass').value;
    if (!username || !email || !password) { $('registerError').textContent = 'Remplissez les trois champs.'; return; }
    submit(e.target, 'register', () => window.lanceur.register({ username, email, password }));
  });
  $('toRegister').addEventListener('click', () => showAuth('register'));
  $('toLogin').addEventListener('click', () => showAuth('login'));
  $('logout').addEventListener('click', async () => {
    closeSite();
    closeProfile();
    apply(await window.lanceur.logout(), 'login');
  });
  async function boot() {
    showAuth('wait');
    apply(await window.lanceur.boot(), 'login');
  }
  $('retry').addEventListener('click', boot);
  boot();

  const messages = {
    dev: 'Mode développement',
    checking: 'Recherche de mises à jour…',
    latest: 'Vous avez la dernière version.',
    error: 'Mises à jour injoignables pour le moment.'
  };
  window.lanceur.onUpdate((u) => {
    $('install').hidden = u.state !== 'ready';
    if (u.state === 'downloading') {
      $('update').textContent = 'Téléchargement' + (u.version ? ' de la ' + u.version : '') + (u.percent != null ? ' : ' + u.percent + ' %' : '…');
    } else if (u.state === 'ready') {
      $('update').textContent = 'La version ' + u.version + ' est prête.';
    } else {
      $('update').textContent = messages[u.state] || '';
    }
  });
  $('install').addEventListener('click', () => window.lanceur.installUpdate());
})();
