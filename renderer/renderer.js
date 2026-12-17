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
    lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
    shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
    pulse: 'M3 12h4l3-8 4 16 3-8h4',
    layout: 'M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z',
    cards: 'M4 5h16v11H4zM8 20h8',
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
  // Icônes des menus : la bibliothèque Lucide (renderer/icons.js), avec repli sur les icônes ci-dessus
  // pour les anciens noms enregistrés (home, grid…).
  const LIB = window.IRIS_ICONS || {};
  const LIB_TAGS = window.IRIS_ICON_TAGS || {};
  const LIB_NAMES = Object.keys(LIB);
  function menuIcon(name) {
    const nodes = LIB[name];
    if (!nodes) return icon(name);
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    nodes.forEach(([tag, attrs]) => {
      const node = document.createElementNS(SVG, tag);
      Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
      svg.append(node);
    });
    return svg;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  const TIER_NAMES = { 1: 'Premium', 2: 'Premium+' };
  let active = 0;
  let query = '';

  document.title = appInfo.title;
  $('brandName').textContent = appInfo.title;
  $('authName').textContent = appInfo.title;
  $('version').textContent = 'v' + appInfo.version;
  $('versionFull').textContent = appInfo.version;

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
    // Menu Premium ou Premium+ : violet translucide ; verrouillé (cadenas) pour les comptes qui n'y ont pas accès.
    if (m.tier) b.classList.add('vip');
    if (m.tier === 2) b.classList.add('plus');
    if (m.locked) b.classList.add('lockedMenu');
    const tail = el('span', 'count');
    if (m.locked) { tail.classList.add('lockIcon'); tail.append(icon('lock')); tail.title = 'Réservé ' + TIER_NAMES[m.tier]; }
    else tail.textContent = String(m.cardIds.length);
    const label = el('span', 'itemLabel', m.name);
    b.append(menuIcon(m.icon), label);
    if (m.tier) b.append(el('span', 'vipTag', m.tier === 2 ? 'Premium+' : 'Premium'));
    b.append(tail);
    b.addEventListener('click', () => { active = i; closeSite(); closeProfile(); closeAdmin(); closeShop(); render(); });
    $('menu').append(b);
    return b;
  });

  // Les cartes sont construites une seule fois, puis affichées ou non selon le menu et la recherche.
  // Carte réservée que ce compte ne peut pas ouvrir : entièrement floutée, sans nom ni image (le serveur ne les
  // envoie pas). Le flou couvre un contenu factice ; seuls le cadenas, le niveau demandé et le bouton restent nets.
  function lockedCard(c) {
    const need = TIER_NAMES[Math.min(...c.tiers)] || 'Premium';
    const plus = Math.min(...c.tiers) === 2;
    const card = el('article', 'card lockedCard' + (plus ? ' plus' : ''));
    card.style.setProperty('--hue', plus ? '42' : '255');
    const veil = el('div', 'veil');
    veil.setAttribute('aria-hidden', 'true');
    const cover = el('div', 'cover');
    cover.append(el('span', 'letter', '?'));
    const foot = el('div', 'foot');
    foot.append(el('span', 'host', 'contenu.reserve'), el('span', 'btn', 'Ouvrir'));
    veil.append(cover, el('h2', null, 'Contenu réservé'), el('p', 'desc', 'Cette carte est réservée aux comptes ' + need + '.'), foot);
    const over = el('div', 'lockOver');
    const mark = el('span', 'coverLock');
    mark.append(icon('lock'));
    const unlock = el('button', 'btn accent', 'Débloquer');
    unlock.type = 'button';
    unlock.setAttribute('aria-label', 'Débloquer cette carte ' + need + ' dans la boutique');
    unlock.addEventListener('click', (e) => { e.stopPropagation(); openShop(); });
    over.append(mark, el('strong', null, 'Réservé ' + need), unlock);
    card.append(veil, over);
    // Un clic n'importe où sur la carte mène à la boutique, où le rôle s'obtient.
    card.addEventListener('click', () => openShop());
    card.dataset.search = '';
    return card;
  }

  cardEls = info.cards.map((c) => {
    if (c.locked) return lockedCard(c);
    const card = el('article', 'card');
    // Teinte propre à chaque site, tirée de son nom : elle colore l'image et la lueur de la carte.
    let hue = 0;
    for (const ch of c.host || c.title) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    card.style.setProperty('--hue', String(hue));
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
    // Une carte réservée porte d'office la ou les pastilles de son niveau, avant son étiquette.
    // Une étiquette saisie à la main qui dirait la même chose n'est pas répétée.
    const tierNames = c.tiers.map((t) => TIER_NAMES[t]);
    const ownTag = c.tag && !tierNames.some((n) => n.toLowerCase() === c.tag.trim().toLowerCase()) ? c.tag : '';
    if (c.tiers.length || ownTag) {
      const tags = el('div', 'tags');
      c.tiers.forEach((t) => tags.append(el('span', 'vipTag' + (t === 2 ? ' plus' : ''), TIER_NAMES[t])));
      if (ownTag) tags.append(el('span', 'tag', ownTag));
      card.append(tags);
    }

    const foot = el('div', 'foot');
    {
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
    }
    card.append(foot);

    card.dataset.search = [c.title, c.description, c.tag, c.host].join(' ').toLowerCase();
    return card;
  });
  // Ordre d'affichage, toujours le même : d'abord les cartes ouvertes à tous, puis les Premium, puis les Premium+.
  // À l'intérieur de chaque groupe, l'ordre des menus puis celui des cartes réglé dans l'administration.
  const rank = (c) => (c.tiers.length ? Math.min(...c.tiers) : 0);
  info.cards.map((c, id) => id)
    .sort((a, b) => rank(info.cards[a]) - rank(info.cards[b]) || a - b)
    .forEach((id) => $('grid').append(cardEls[id]));
  }

  // --- Site affiché dans l'application ---
  const host = $('viewHost');
  let siteOpen = false;
  function hostBounds() {
    const r = host.getBoundingClientRect();
    // Le site est une vue posée par-dessus la page : on lui retire le bas tant que l'annonce de mise à jour est affichée.
    const toast = $('autoToast');
    const keep = toast.hidden ? 0 : toast.offsetHeight + 32;
    return { x: r.left, y: r.top + 1, width: r.width, height: Math.max(0, r.height - 1 - keep) };
  }
  function openSite(c) {
    closeProfile();
    closeAdmin();
    closeShop();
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
    $('menuCount').textContent = !menu || menu.locked ? '' : shown + (shown > 1 ? ' liens' : ' lien');
    const locked = !!(menu && menu.locked);
    $('vipLock').hidden = !locked;
    if (locked) {
      const tierName = TIER_NAMES[menu.tier] || 'Premium';
      $('vipLockTitle').textContent = 'Menu réservé ' + tierName;
      $('vipLockText').textContent = 'Ce menu est visible par tous, mais seuls les comptes ' + tierName +
        (menu.tier === 1 ? ' et Premium+' : '') + " peuvent l'ouvrir. Le rôle s'obtient dans la boutique.";
    }
    $('empty').hidden = shown > 0 || locked;
    $('empty').textContent = !info.menus.length
      ? 'Aucun menu disponible pour votre compte.'
      : q ? 'Aucune carte ne correspond à « ' + query.trim() + ' » dans ce menu.' : 'Ce menu ne contient encore aucune carte.';
  }
  // La recherche est toujours disponible dans la barre du haut : elle ramène aux cartes.
  $('searchIcon').append(icon('search'));
  $('accChevron').append(icon('chevron'));
  $('search').addEventListener('input', (e) => { query = e.target.value; closeSite(); closeProfile(); closeAdmin(); closeShop(); render(); });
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

  // --- Boutique : achat des rôles Premium et Premium+ ---
  let shopOpen = false;
  let shopWaiting = false; // un paiement est ouvert dans le navigateur
  function dateFr(value) {
    return new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function money(amount, currency) {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);
  }
  function paintShop(d) {
    const tier = { premium: 1, 'premium-plus': 2 }[d.role] || 0;
    const active = d.expiresAt && new Date(d.expiresAt) > new Date();
    $('shopStatus').textContent = me.developer ? 'Votre compte Développeur a déjà accès à tous les menus.'
      : tier && active ? 'Votre rôle ' + TIER_NAMES[tier] + " est actif jusqu'au " + dateFr(d.expiresAt) + '.'
        : "Vous n'avez pas de rôle Premium pour l'instant.";
    const box = $('shopOffers');
    box.replaceChildren();
    d.offers.forEach((o) => {
      const card = el('div', 'offer' + (o.tier === 2 ? ' plus' : ''));
      card.append(el('span', 'vipTag', o.tier === 2 ? 'Premium+' : 'Premium'), el('h2', null, o.name));
      const priceLine = el('div', 'offerPrice');
      priceLine.append(el('span', 'num', money(o.price, d.currency)), el('span', 'per', 'pour ' + d.days + ' jours'));
      card.append(priceLine);
      const list = el('ul', 'offerList');
      (o.tier === 2
        ? ['Accès aux menus Premium+', 'Accès aux menus Premium', 'Sans renouvellement automatique']
        : ['Accès aux menus Premium', 'Sans renouvellement automatique'])
        .forEach((line) => list.append(el('li', null, line)));
      card.append(list);
      const sameActive = tier === o.tier && active;
      const buy = el('button', 'primary', sameActive ? 'Prolonger de ' + d.days + ' jours' : 'Acheter avec PayPal');
      buy.type = 'button';
      const higher = tier > o.tier && active;
      buy.disabled = !d.enabled || me.developer || higher;
      if (higher) buy.textContent = 'Inclus dans votre rôle';
      buy.addEventListener('click', async () => {
        buy.disabled = true;
        say('shopMsg', '');
        const r = await window.lanceur.shopCheckout(o.id);
        buy.disabled = false;
        if (!r.ok) { say('shopMsg', r.message, true); return; }
        shopWaiting = true;
        say('shopMsg', "Le paiement est ouvert dans votre navigateur. Une fois validé chez PayPal, votre rôle s'active ici tout seul.");
      });
      card.append(buy);
      box.append(card);
    });
    $('shopNote').textContent = !d.enabled ? "Le paiement en ligne n'est pas encore activé. Contactez un administrateur pour obtenir un rôle."
      : d.sandbox ? 'Mode test : les paiements passent par le bac à sable PayPal, aucun argent réel ne circule.'
        : 'Paiement sécurisé par PayPal, dans votre navigateur. Le rôle dure ' + d.days + " jours et n'est pas renouvelé automatiquement.";
  }
  async function loadShop() {
    const r = await window.lanceur.shop();
    if (!shopOpen) return;
    if (r.expired) { closeShop(); apply(r, 'login'); return; }
    if (!r.ok) { $('shopOffers').replaceChildren(); $('shopStatus').textContent = ''; $('shopNote').textContent = ''; say('shopMsg', r.message, true); return; }
    paintShop(r.data);
  }
  function openShop() {
    closeSite();
    closeProfile();
    closeAdmin();
    shopOpen = true;
    $('scroll').hidden = true;
    $('shop').hidden = false;
    $('shopBtn').setAttribute('aria-current', 'page');
    items.forEach((b) => b.removeAttribute('aria-current'));
    say('shopMsg', '');
    $('shopStatus').textContent = 'Chargement…';
    $('shopOffers').replaceChildren();
    $('shopNote').textContent = '';
    loadShop();
  }
  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false;
    shopWaiting = false;
    $('shop').hidden = true;
    $('shopBtn').removeAttribute('aria-current');
    $('scroll').hidden = false;
    render();
  }
  $('shopIcon').append(menuIcon('shopping-bag'));
  $('shopBtn').addEventListener('click', () => (shopOpen ? closeShop() : openShop()));
  $('shopClose').addEventListener('click', closeShop);

  // --- Administration (réservée au rôle développeur) ---
  const adm = { tab: 'dashboard', roles: [], users: [], menus: [], icons: [], open: false, dirty: false, editing: null, mon: null, monApi: [], monDb: [], monTimer: null, payments: null };
  // Sections de l'administration : ce sont elles qui remplacent le menu de gauche.
  const SECTIONS = [['dashboard', 'Tableau de bord', 'layout'], ['monitor', 'Monitoring', 'pulse'], ['logs', 'Journal', 'scroll-text'], ['users', 'Comptes', 'users'], ['roles', 'Rôles', 'shield'], ['menus', 'Menus', 'grid'], ['cards', 'Cartes', 'cards'], ['payments', 'Paiements', 'wallet']];

  async function adminCall(method, pathname, body, okText) {
    const r = await window.lanceur.admin(method, pathname, body);
    if (r.ok) {
      if (okText) {
        say('adminMsg', okText);
        // Une confirmation s'efface d'elle-même ; un refus reste affiché jusqu'à l'action suivante.
        setTimeout(() => { if ($('adminMsg').textContent === okText) say('adminMsg', ''); }, 4000);
      }
      return r.data;
    }
    if (r.expired) { closeAdmin(true); apply(r, 'login'); return null; }
    say('adminMsg', r.message, true);
    return null;
  }
  // Une modification réussie : on relit tout depuis le serveur, puis on redessine l'onglet.
  async function mutate(method, pathname, body, okText) {
    const data = await adminCall(method, pathname, body, okText);
    if (!data) return false;
    adm.dirty = true;
    await loadAdmin();
    return true;
  }
  async function loadAdmin() {
    const [r, u, m] = await Promise.all([
      window.lanceur.admin('GET', '/admin/roles'),
      window.lanceur.admin('GET', '/admin/users'),
      window.lanceur.admin('GET', '/admin/menus')
    ]);
    const bad = [r, u, m].find((x) => !x.ok);
    if (bad) {
      if (bad.expired) { closeAdmin(true); apply(bad, 'login'); return; }
      say('adminMsg', bad.message, true);
      return;
    }
    adm.roles = r.data.roles;
    adm.users = u.data.users;
    adm.menus = m.data.menus;
    adm.icons = m.data.icons;
    renderAdmin();
  }

  function abtn(label, cls, onClick) {
    const b = el('button', 'btn small' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  // Suppression en deux clics : le premier arme le bouton, le second confirme.
  function deleteBtn(onConfirm) {
    const b = abtn('Supprimer', 'danger', () => {
      if (b.dataset.armed) { onConfirm(); return; }
      b.dataset.armed = '1';
      b.textContent = 'Confirmer la suppression';
      setTimeout(() => { delete b.dataset.armed; b.textContent = 'Supprimer'; }, 4000);
    });
    return b;
  }
  function input(value, placeholder, max) {
    const i = el('input', 'ain');
    i.type = 'text';
    i.value = value || '';
    i.spellcheck = false;
    if (placeholder) i.placeholder = placeholder;
    if (max) i.maxLength = max;
    return i;
  }
  function select(options, value) {
    const s = el('select', 'asel');
    options.forEach(([v, label]) => {
      const o = el('option', null, label);
      o.value = v;
      s.append(o);
    });
    s.value = String(value);
    return s;
  }
  function field(label, control) {
    const f = el('label', 'afield');
    f.append(el('span', null, label), control);
    return f;
  }
  function check(label, checked) {
    const l = el('label', 'check');
    const c = el('input');
    c.type = 'checkbox';
    c.checked = !!checked;
    l.append(c, el('span', null, label));
    return { node: l, input: c };
  }
  // Choix des rôles autorisés : aucun coché = visible par tous les comptes.
  function rolePicker(selected) {
    const box = el('div', 'afield');
    box.append(el('span', null, 'Visible par (rien de coché = tous les comptes)'));
    const chips = el('div', 'chips');
    const inputs = adm.roles.map((r) => {
      const l = el('label', 'chip');
      const c = el('input');
      c.type = 'checkbox';
      c.value = r.slug;
      c.checked = selected.includes(r.slug);
      l.append(c, el('span', null, r.name));
      chips.append(l);
      return c;
    });
    box.append(chips);
    return { node: box, get: () => inputs.filter((c) => c.checked).map((c) => c.value) };
  }
  function moveBtns(list, index, save) {
    const up = abtn('↑', null, () => save(index, -1));
    up.setAttribute('aria-label', 'Monter');
    up.disabled = index === 0;
    const down = abtn('↓', null, () => save(index, 1));
    down.setAttribute('aria-label', 'Descendre');
    down.disabled = index === list.length - 1;
    return [up, down];
  }
  function swapped(list, index, delta) {
    const ids = list.map((x) => x.id);
    const j = index + delta;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    return ids;
  }

  // Une photo reçue du serveur n'est affichée que si c'est bien une image encodée.
  function safeAvatar(value) {
    return typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : null;
  }
  function userAvatar(u, cls) {
    const node = el('span', 'avatar' + (cls ? ' ' + cls : ''));
    node.setAttribute('aria-hidden', 'true');
    paintAvatar(node, u.username, safeAvatar(u.avatar));
    return node;
  }
  // --- Listes de l'administration (Rôles, Menus, Cartes) ---
  // Une barre de recherche et de filtres, des lignes compactes, et une seule fiche ouverte à la fois :
  // « Modifier » déplie la ligne, « Nouveau » ouvre la fiche vide en haut de la liste.
  const PAGE = 60; // lignes affichées d'un coup ; « Afficher la suite » en ajoute autant
  adm.f = { roles: { q: '' }, menus: { q: '' }, cards: { q: '', menu: 'all', access: 'all', limit: PAGE } };
  const PREMIUM_ROLES = { premium: 1, 'premium-plus': 2 };
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  // Tous les mots tapés doivent se trouver dans la ligne, sans tenir compte des accents ni des majuscules.
  function matches(q, ...parts) {
    const words = norm(q).trim().split(/\s+/).filter(Boolean);
    const hay = norm(parts.join(' '));
    return words.every((w) => hay.includes(w));
  }
  function countText(shown, total, one, many) {
    const word = total > 1 ? many : one;
    return shown === total ? total + ' ' + word : shown + ' sur ' + total + ' ' + word;
  }
  function roleName(slug) { return (adm.roles.find((r) => r.slug === slug) || { name: slug }).name; }
  // La barre du haut d'une liste. La recherche ne redessine que la liste, pour garder le curseur dans le champ.
  function tools(state, placeholder, onChange) {
    const bar = el('div', 'atools');
    const box = el('label', 'asearch');
    const q = input(state.q, placeholder, 80);
    q.type = 'search';
    q.setAttribute('aria-label', placeholder);
    q.addEventListener('input', () => { state.q = q.value; onChange(); });
    box.append(icon('search'), q);
    const count = el('span', 'meta acount');
    bar.append(box);
    return { bar, count };
  }
  function toggleEdit(key) { adm.editing = adm.editing === key ? null : key; renderAdmin(); }
  function closeEdit() { adm.editing = null; renderAdmin(); }
  // Enregistre la fiche ouverte. Réussi : elle se referme. Refusé : elle reste ouverte avec ce qui a été saisi.
  async function saveEdit(method, pathname, data, okText) {
    const keep = adm.editing;
    adm.editing = null;
    const ok = await mutate(method, pathname, data, okText);
    if (!ok) adm.editing = keep;
    return ok;
  }
  function nothing(list, q, what) {
    list.append(el('p', 'anote', q.trim() ? 'Aucun résultat pour « ' + q.trim() + ' ».' : what));
  }
  function tierPill(t) { return el('span', 'vipTag' + (t === 2 ? ' plus' : ''), TIER_NAMES[t]); }

  // --- Rôles : couleur, description, niveau d'accès, usage, et aperçu de l'application vue par ce rôle ---
  const ROLE_COLORS = ['#8f7bff', '#d58cff', '#5eb4ff', '#38d6c4', '#62d694', '#eac467', '#ff9f5a', '#ff8a80', '#f472b6', '#a3a9c2'];
  const ROLE_TIERS = { 0: 'Contenu ouvert à tous', 1: 'Ouvre aussi le contenu Premium', 2: 'Ouvre le contenu Premium et Premium+' };
  adm.roleDetail = null; // { slug, data } : comptes, menus et cartes du rôle dont la fiche est ouverte
  function roleInfo(slug) { return adm.roles.find((r) => r.slug === slug) || { slug, name: slug, color: '' }; }
  // Pastille d'un rôle, dans sa couleur quand il en a une.
  function roleBadge(slug) {
    const r = roleInfo(slug);
    const b = el('span', 'badge roleBadge', r.name);
    if (/^#[0-9a-f]{6}$/i.test(r.color || '')) { b.style.color = r.color; b.style.borderColor = r.color + '66'; }
    return b;
  }
  function roleDot(color) {
    const d = el('span', 'roleDot');
    if (/^#[0-9a-f]{6}$/i.test(color || '')) d.style.background = color;
    return d;
  }
  function tierLabel(t) { return t >= 99 ? 'Accès à tout' : t === 2 ? 'Accès Premium+' : t === 1 ? 'Accès Premium' : ''; }
  function colorPicker(current) {
    let value = /^#[0-9a-f]{6}$/i.test(current || '') ? current.toLowerCase() : '';
    const box = el('div', 'afield');
    box.append(el('span', null, 'Couleur de la pastille'));
    const row = el('div', 'swatches');
    const paint = () => [...row.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === value)));
    ['', ...ROLE_COLORS].forEach((c) => {
      const b = el('button', 'swatch' + (c ? '' : ' none'));
      b.type = 'button';
      b.dataset.color = c;
      b.title = c ? c : 'Sans couleur';
      b.setAttribute('aria-label', c ? 'Couleur ' + c : 'Sans couleur');
      if (c) b.style.background = c;
      b.addEventListener('click', () => { value = c; paint(); });
      row.append(b);
    });
    paint();
    box.append(row);
    return { node: box, get: () => value };
  }
  function roleForm(r, onSave, saveLabel, extra) {
    const row = el('div', 'arow col open');
    const grid = el('div', 'agrid');
    const name = input(r.name, 'Nom du rôle', 48);
    const description = input(r.description, 'À quoi sert ce rôle (facultatif)', 160);
    const tier = select(Object.entries(ROLE_TIERS), r.locked ? (r.tier >= 99 ? 2 : r.tier) : (r.tier || 0));
    // Les rôles créés par l'API gardent leur niveau.
    tier.disabled = !!r.locked;
    grid.append(field('Nom', name), field('Description', description),
      field(r.locked ? "Niveau d'accès (fixe pour ce rôle)" : "Niveau d'accès", tier));
    const color = colorPicker(r.color);
    const btns = el('div', 'abtns');
    (extra || []).forEach((b) => btns.append(b));
    btns.append(abtn(saveLabel, 'accent', () => onSave({ name: name.value, description: description.value, color: color.get(), tier: Number(tier.value) })));
    row.append(grid, color.node);
    return { row, btns, name };
  }
  async function loadRoleDetail(slug, redraw) {
    const r = await window.lanceur.admin('GET', '/admin/roles/' + slug);
    if (adm.editing !== 'role:' + slug) return;
    if (r.expired) { closeAdmin(true); apply(r, 'login'); return; }
    adm.roleDetail = { slug, data: r.ok && r.data && Array.isArray(r.data.users) ? r.data : null };
    redraw();
  }
  // Ce que le rôle touche : ses comptes, et les menus et cartes qui lui sont réservés.
  function roleUsage(r, redraw) {
    const d = adm.roleDetail && adm.roleDetail.slug === r.slug ? adm.roleDetail : null;
    if (!d) { loadRoleDetail(r.slug, redraw); return el('p', 'anote', 'Chargement des comptes, menus et cartes de ce rôle…'); }
    if (!d.data) return el('p', 'anote', "Le détail d'un rôle demande l'API 1.5.0 ou plus récente.");
    const cols = el('div', 'sheetCols');
    const box = (title, items, empty, make) => {
      const b = el('div', 'sheetBox');
      b.append(el('h3', null, title + ' (' + items.length + ')'));
      if (!items.length) { b.append(el('p', 'anote', empty)); return b; }
      const chips = el('div', 'chips');
      items.slice(0, 40).forEach((x) => chips.append(make(x)));
      b.append(chips);
      if (items.length > 40) b.append(el('p', 'anote', 'Et ' + (items.length - 40) + ' de plus.'));
      return b;
    };
    cols.append(
      box('Comptes', d.data.users, 'Aucun compte ne porte ce rôle.', (x) => {
        const b = abtn(x.username + (x.disabled ? ' (verrouillé)' : ''), 'ghost', () => { adm.fu = { q: '', role: 'all', state: 'all' }; adm.detail = null; adm.tab = 'users'; adm.editing = 'user:' + x.id; say('adminMsg', ''); $('admin').scrollTop = 0; renderAdmin(); });
        b.title = 'Ouvrir la fiche de ' + x.username;
        return b;
      }),
      box('Menus réservés', d.data.menus, 'Aucun menu réservé à ce rôle.', (x) => el('span', 'badge', x.name)),
      box('Cartes réservées', d.data.cards, 'Aucune carte réservée à ce rôle.', (x) => { const s = el('span', 'badge', x.title); s.title = 'Menu ' + x.menu; return s; })
    );
    return cols;
  }
  async function startPreview(r) {
    const res = await window.lanceur.previewStart(r.slug);
    if (res.expired) { closeAdmin(true); apply(res, 'login'); return; }
    if (res.state !== 'in') { say('adminMsg', res.message || "L'aperçu demande l'API 1.5.0 ou plus récente.", true); return; }
    closeAdmin(true);
    info = { menus: res.menus, cards: res.cards };
    preview = res.preview || null;
    active = 0;
    buildCatalog();
    render();
    paintPreview();
  }
  function renderRoles(body) {
    const st = adm.f.roles;
    const t = tools(st, 'Rechercher un rôle', draw);
    t.bar.append(t.count, abtn('Nouveau rôle', 'accent', () => toggleEdit('new')));
    body.append(t.bar);
    if (adm.editing === 'new') {
      const f = roleForm({ name: '', description: '', color: '', tier: 0 }, (data) => saveEdit('POST', '/admin/roles', data, 'Rôle créé.'), 'Créer le rôle', [abtn('Annuler', null, closeEdit)]);
      f.row.append(f.btns);
      body.append(f.row);
      setTimeout(() => f.name.focus());
    }
    const list = el('div', 'alist');
    body.append(list, el('p', 'anote', "Développeur voit tout et accède à cette administration. Membre est le rôle des nouveaux comptes. « Aperçu » montre l'application telle qu'un compte de ce rôle la voit. Supprimer un rôle remet ses comptes en Membre."));
    function draw() {
      list.replaceChildren();
      const rows = adm.roles.filter((r) => matches(st.q, r.name, r.slug, r.description));
      t.count.textContent = countText(rows.length, adm.roles.length, 'rôle', 'rôles');
      rows.forEach((r) => {
        const key = 'role:' + r.slug;
        if (adm.editing === key) {
          const extra = [];
          if (!r.locked) extra.push(deleteBtn(() => saveEdit('DELETE', '/admin/roles/' + r.slug, null, 'Rôle supprimé.')));
          extra.push(abtn('Annuler', null, closeEdit));
          const f = roleForm(r, (data) => { adm.roleDetail = null; return saveEdit('PATCH', '/admin/roles/' + r.slug, data, 'Rôle enregistré.'); }, 'Enregistrer', extra);
          f.row.append(roleUsage(r, draw), f.btns);
          list.append(f.row);
          return;
        }
        const row = el('div', 'arow slim');
        const who = el('div', 'grow aname');
        who.append(roleDot(r.color), el('strong', null, r.name), el('span', 'mono', r.slug));
        if (r.locked) who.append(el('span', 'badge', 'Rôle fixe'));
        if (tierLabel(r.tier)) who.append(r.tier >= 99 ? el('span', 'badge', 'Accès à tout') : tierPill(r.tier));
        if (r.description) { const d = el('span', 'meta roleDesc', r.description); d.title = r.description; who.append(d); }
        const marks = el('div', 'amarks');
        const used = [];
        if (r.menus) used.push(r.menus + (r.menus > 1 ? ' menus' : ' menu'));
        if (r.cards) used.push(r.cards + (r.cards > 1 ? ' cartes' : ' carte'));
        marks.append(el('span', 'meta', [r.users + (r.users > 1 ? ' comptes' : ' compte'), ...used].join(', ')));
        const btns = el('div', 'abtns');
        const see = abtn('Aperçu', 'ghost', () => startPreview(r));
        see.title = "Voir l'application comme un compte " + r.name;
        btns.append(see, abtn('Modifier', null, () => { adm.roleDetail = null; toggleEdit(key); }));
        row.append(who, marks, btns);
        list.append(row);
      });
      if (!rows.length) nothing(list, st.q, 'Aucun rôle.');
    }
    draw();
  }

  // Choix visuel de l'icône d'un menu : un bouton montre l'icône actuelle, et ouvre une grille avec recherche.
  const ICONS_SHOWN = 400;
  function iconPicker(current) {
    let value = current;
    const box = el('div', 'afield');
    box.append(el('span', null, 'Icône'));
    const toggle = el('button', 'btn iconToggle');
    toggle.type = 'button';
    const panel = el('div', 'iconPanel');
    panel.hidden = true;
    const search = input('', 'Rechercher une icône (en anglais : game, server, music, shield…)', 40);
    search.setAttribute('aria-label', 'Rechercher une icône');
    const count = el('p', 'anote');
    const grid = el('div', 'iconGrid');
    function paintToggle() {
      toggle.replaceChildren(menuIcon(value), el('span', 'mono', value), el('span', null, panel.hidden ? 'Changer' : 'Fermer'));
    }
    function fill() {
      const q = search.value.trim().toLowerCase();
      const found = q ? LIB_NAMES.filter((n) => n.includes(q) || (LIB_TAGS[n] || '').includes(q)) : LIB_NAMES;
      grid.replaceChildren();
      found.slice(0, ICONS_SHOWN).forEach((n) => {
        const b = el('button', 'iconBtn');
        b.type = 'button';
        b.title = n;
        b.setAttribute('aria-label', n);
        if (n === value) b.setAttribute('aria-pressed', 'true');
        b.append(menuIcon(n));
        b.addEventListener('click', () => { value = n; panel.hidden = true; paintToggle(); });
        grid.append(b);
      });
      count.textContent = !found.length ? 'Aucune icône ne correspond.'
        : found.length > ICONS_SHOWN ? found.length + ' icônes : les ' + ICONS_SHOWN + ' premières sont affichées, précisez la recherche pour voir les autres.'
          : found.length + (found.length > 1 ? ' icônes' : ' icône');
    }
    toggle.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      paintToggle();
      if (!panel.hidden) { fill(); search.focus(); }
    });
    search.addEventListener('input', fill);
    panel.append(search, count, grid);
    paintToggle();
    box.append(toggle);
    return { node: box, panel, get: () => value };
  }
  function menuForm(m, onSave, saveLabel, extra) {
    const row = el('div', 'arow col open');
    const grid = el('div', 'agrid');
    const name = input(m.name, 'Nom du menu', 64);
    const picker = iconPicker(m.icon || 'link');
    const tier = select([[0, 'Ouvert à tous'], [1, 'Réservé Premium (et Premium+)'], [2, 'Réservé Premium+']], m.tier || 0);
    grid.append(field('Nom', name), picker.node, field('Accès (un menu réservé reste visible, mais verrouillé)', tier));
    const all = check('Affiche aussi les cartes de tous les autres menus', m.all);
    const roles = rolePicker(m.roles || []);
    const btns = el('div', 'abtns');
    (extra || []).forEach((b) => btns.append(b));
    btns.append(abtn(saveLabel, 'accent', () => onSave({ name: name.value, icon: picker.get(), all: all.input.checked, tier: Number(tier.value), roles: roles.get() })));
    row.append(grid, picker.panel, all.node, roles.node, btns);
    return row;
  }
  function renderMenus(body) {
    const st = adm.f.menus;
    const t = tools(st, 'Rechercher un menu', draw);
    t.bar.append(t.count, abtn('Nouveau menu', 'accent', () => toggleEdit('new')));
    body.append(t.bar);
    if (adm.editing === 'new') {
      body.append(menuForm({ name: '', icon: 'link', all: false, tier: 0, roles: [] },
        (data) => saveEdit('POST', '/admin/menus', data, 'Menu ajouté.'), 'Ajouter le menu', [abtn('Annuler', null, closeEdit)]));
    }
    const list = el('div', 'alist');
    body.append(list, el('p', 'anote', 'Ce sont les boutons du panneau de gauche, dans cet ordre. Les flèches changent l\'ordre ; elles sont en pause pendant une recherche.'));
    function draw() {
      list.replaceChildren();
      const searching = !!st.q.trim();
      const rows = adm.menus.map((m, i) => ({ m, i })).filter(({ m }) => matches(st.q, m.name, m.icon));
      t.count.textContent = countText(rows.length, adm.menus.length, 'menu', 'menus');
      rows.forEach(({ m, i }) => {
        const key = 'menu:' + m.id;
        if (adm.editing === key) {
          list.append(menuForm(m, (data) => saveEdit('PATCH', '/admin/menus/' + m.id, data, 'Menu enregistré.'), 'Enregistrer', [
            deleteBtn(() => saveEdit('DELETE', '/admin/menus/' + m.id, null, 'Menu supprimé, avec ses ' + m.cards.length + ' cartes.')),
            abtn('Annuler', null, closeEdit)
          ]));
          return;
        }
        const row = el('div', 'arow slim');
        const who = el('div', 'grow aname');
        const ic = el('span', 'aicon');
        ic.append(menuIcon(m.icon || 'link'));
        who.append(ic, el('strong', null, m.name));
        if (m.tier) who.append(tierPill(m.tier));
        (m.roles || []).forEach((s) => who.append(el('span', 'badge', roleName(s))));
        if (m.all) who.append(el('span', 'badge', 'Regroupe tous les menus'));
        // Le nombre de cartes mène à la liste des cartes de ce menu.
        const cards = abtn(m.cards.length + (m.cards.length > 1 ? ' cartes' : ' carte'), 'ghost', () => {
          adm.f.cards = { q: '', menu: String(m.id), access: 'all', limit: PAGE };
          goSection('cards');
        });
        cards.title = 'Voir les cartes de ' + m.name;
        const order = (index, delta) => mutate('POST', '/admin/menus/order', { ids: swapped(adm.menus, index, delta) }, 'Ordre des menus enregistré.');
        const moves = moveBtns(adm.menus, i, order);
        if (searching) moves.forEach((b) => { b.disabled = true; });
        const btns = el('div', 'abtns');
        btns.append(cards, ...moves, abtn('Modifier', null, () => toggleEdit(key)));
        row.append(who, btns);
        list.append(row);
      });
      if (!rows.length) nothing(list, st.q, 'Aucun menu pour le moment : créez le premier avec « Nouveau menu ».');
    }
    draw();
  }

  function cardForm(c, onSave, saveLabel, extra) {
    const row = el('div', 'arow col open');
    const grid = el('div', 'agrid');
    const title = input(c.title, 'Titre', 120);
    const url = input(c.url, 'https://exemple.fr', 2048);
    const description = input(c.description, 'Une phrase de description', 255);
    const tag = input(c.tag, 'Étiquette', 48);
    const image = input(c.image, 'https://… ou images/nom.png', 512);
    const logo = input(c.icon, 'https://… ou icons/nom.png', 512);
    const menu = select(adm.menus.map((m) => [m.id, m.name]), c.menuId);
    grid.append(field('Titre', title), field('Adresse du lien', url), field('Description', description), field('Étiquette', tag),
      field('Image (facultative)', image), field('Logo (facultatif)', logo), field('Menu', menu));
    const roles = rolePicker(c.roles || []);
    const btns = el('div', 'abtns');
    (extra || []).forEach((b) => btns.append(b));
    btns.append(abtn(saveLabel, 'accent', () => onSave({
      menuId: Number(menu.value), title: title.value, url: url.value, description: description.value,
      tag: tag.value, image: image.value, icon: logo.value, roles: roles.get()
    })));
    row.append(grid, roles.node, btns);
    return row;
  }
  // Niveaux Premium d'une carte, comme le serveur les calcule : ses rôles, sinon ceux de son menu, sinon le niveau du menu.
  function cardTiers(c, m) {
    const pick = (list) => (list || []).filter((s) => PREMIUM_ROLES[s]).map((s) => PREMIUM_ROLES[s]).sort();
    const own = pick(c.roles);
    if (own.length) return own;
    const fromMenu = pick(m.roles);
    if (fromMenu.length) return fromMenu;
    return m.tier ? [m.tier] : [];
  }
  function hostOf(url) { try { return new URL(url).host.replace(/^www\./, ''); } catch (e) { return String(url || ''); } }
  function renderCards(body) {
    if (!adm.menus.length) { body.append(el('p', 'anote', 'Créez d\'abord un menu dans l\'onglet Menus.')); return; }
    const st = adm.f.cards;
    // Le menu choisi est gardé sous forme de texte, comme la valeur de la liste déroulante.
    const sameMenu = (m) => String(m.id) === st.menu;
    if (st.menu !== 'all' && !adm.menus.some(sameMenu)) st.menu = 'all';
    const total = adm.menus.reduce((n, m) => n + m.cards.length, 0);
    const t = tools(st, 'Rechercher une carte : titre, adresse, étiquette', () => { st.limit = PAGE; draw(); });
    const pick = select([['all', 'Tous les menus (' + total + ')'], ...adm.menus.map((m) => [m.id, m.name + ' (' + m.cards.length + ')'])], st.menu);
    pick.setAttribute('aria-label', 'Menu affiché');
    pick.addEventListener('change', () => { st.menu = pick.value; st.limit = PAGE; draw(); });
    const access = select([['all', 'Tous les accès'], ['open', 'Ouvertes à tous'], ['premium', 'Premium'], ['plus', 'Premium+']], st.access);
    access.setAttribute('aria-label', 'Accès');
    access.addEventListener('change', () => { st.access = access.value; st.limit = PAGE; draw(); });
    t.bar.append(pick, access, t.count, abtn('Nouvelle carte', 'accent', () => toggleEdit('new')));
    body.append(t.bar);
    if (adm.editing === 'new') {
      body.append(cardForm({ menuId: (adm.menus.find(sameMenu) || adm.menus[0]).id, title: '', url: '', description: '', tag: '', image: '', icon: '', roles: [] },
        (data) => saveEdit('POST', '/admin/cards', data, 'Carte ajoutée.'), 'Ajouter la carte', [abtn('Annuler', null, closeEdit)]));
    }
    const list = el('div', 'alist');
    const note = el('p', 'anote');
    body.append(list, note);
    function draw() {
      list.replaceChildren();
      if (st.menu !== 'all' && !adm.menus.some(sameMenu)) { st.menu = 'all'; pick.value = 'all'; }
      const oneMenu = st.menu !== 'all';
      const rows = [];
      adm.menus.forEach((m) => {
        if (oneMenu && !sameMenu(m)) return;
        m.cards.forEach((c, i) => {
          const tiers = cardTiers(c, m);
          const fits = st.access === 'all' || (st.access === 'open' && !tiers.length && !(c.roles || []).length && !(m.roles || []).length) ||
            (st.access === 'premium' && tiers.includes(1)) || (st.access === 'plus' && tiers.includes(2));
          if (fits && matches(st.q, c.title, c.url, c.tag, c.description)) rows.push({ c, m, i, tiers });
        });
      });
      const base = oneMenu ? adm.menus.find(sameMenu).cards.length : total;
      t.count.textContent = countText(rows.length, base, 'carte', 'cartes');
      // L'ordre ne se règle que dans un seul menu, sans recherche ni filtre : sinon les voisines affichées ne sont pas les vraies.
      const canMove = oneMenu && !st.q.trim() && st.access === 'all';
      note.textContent = canMove ? 'Les flèches règlent l\'ordre des cartes dans ce menu.'
        : 'Pour changer l\'ordre des cartes, choisissez un seul menu, sans recherche ni filtre d\'accès.';
      rows.slice(0, st.limit).forEach(({ c, m, i, tiers }) => {
        const key = 'card:' + c.id;
        if (adm.editing === key) {
          list.append(cardForm({ ...c, menuId: m.id }, (data) => saveEdit('PATCH', '/admin/cards/' + c.id, data, 'Carte enregistrée.'), 'Enregistrer', [
            deleteBtn(() => saveEdit('DELETE', '/admin/cards/' + c.id, null, 'Carte supprimée.')),
            abtn('Annuler', null, closeEdit)
          ]));
          return;
        }
        const row = el('div', 'arow slim');
        const who = el('div', 'grow aname');
        who.append(el('strong', null, c.title), el('span', 'mono', hostOf(c.url)));
        who.title = c.url;
        const marks = el('div', 'amarks');
        if (!oneMenu) marks.append(el('span', 'meta', m.name));
        if (c.tag) marks.append(el('span', 'badge', c.tag));
        tiers.forEach((x) => marks.append(tierPill(x)));
        (c.roles || []).filter((s) => !PREMIUM_ROLES[s]).forEach((s) => marks.append(el('span', 'badge', roleName(s))));
        const btns = el('div', 'abtns');
        if (canMove) {
          const order = (index, delta) => mutate('POST', '/admin/menus/' + m.id + '/order', { ids: swapped(m.cards, index, delta) }, 'Ordre des cartes enregistré.');
          btns.append(...moveBtns(m.cards, i, order));
        }
        btns.append(abtn('Modifier', null, () => toggleEdit(key)));
        row.append(who, marks, btns);
        list.append(row);
      });
      if (rows.length > st.limit) {
        const rest = rows.length - st.limit;
        const more = abtn('Afficher la suite (' + rest + (rest > 1 ? ' cartes restantes)' : ' carte restante)'), null, () => { st.limit += PAGE; draw(); });
        more.classList.add('amore');
        list.append(more);
      }
      if (!rows.length) nothing(list, st.q, st.access === 'all' ? 'Ce menu ne contient encore aucune carte.' : 'Aucune carte avec cet accès.');
    }
    draw();
  }

  function goSection(key) {
    adm.tab = key;
    if (key === 'payments') { adm.payments = null; loadPayments(); }
    adm.editing = null;
    say('adminMsg', '');
    $('admin').scrollTop = 0;
    renderAdmin();
  }
  // Le panneau de gauche en mode administration.
  function buildAdminNav() {
    const nav = $('menu');
    nav.replaceChildren(el('div', 'navLabel', 'Administration'));
    SECTIONS.forEach(([key, label, ic]) => {
      const b = el('button', 'item');
      b.type = 'button';
      b.append(menuIcon(ic), el('span', null, label));
      if (adm.tab === key) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', () => goSection(key));
      nav.append(b);
    });
  }

  function ago(value) {
    if (!value) return 'jamais';
    const min = Math.round((Date.now() - new Date(value).getTime()) / 60000);
    if (!Number.isFinite(min)) return '';
    if (min < 1) return "à l'instant";
    if (min < 60) return 'il y a ' + min + ' min';
    if (min < 1440) return 'il y a ' + Math.round(min / 60) + ' h';
    return 'il y a ' + Math.round(min / 1440) + ' j';
  }
  function dashPanel(title, rows, emptyText) {
    const panel = el('div', 'panel');
    panel.append(el('h2', null, title));
    if (!rows.length) { panel.append(el('p', 'anote', emptyText)); return panel; }
    const list = el('div', 'dashList');
    rows.forEach(([u, when]) => {
      const row = el('div', 'dashRow');
      const who = el('span', 'who');
      who.append(userAvatar(u, 'tiny'), el('span', null, u.username));
      row.append(who, el('span', 'when', when));
      list.append(row);
    });
    panel.append(list);
    return panel;
  }
  function renderDashboard(body) {
    const users = adm.users;
    const known = users.some((u) => typeof u.online === 'boolean');
    const cards = adm.menus.reduce((n, m) => n + m.cards.length, 0);
    const tiles = el('div', 'tiles');
    [
      [users.length, 'Comptes', 'users', ''],
      [known ? users.filter((u) => u.online).length : '—', 'En ligne maintenant', 'users', 'live'],
      [users.filter((u) => u.disabled).length, 'Verrouillés', 'users', users.some((u) => u.disabled) ? 'warn' : ''],
      [adm.roles.length, 'Rôles', 'roles', ''],
      [adm.menus.length, 'Menus', 'menus', ''],
      [cards, 'Cartes', 'cards', '']
    ].forEach(([num, label, target, cls]) => {
      const t = el('button', 'tile' + (cls ? ' ' + cls : ''));
      t.type = 'button';
      t.append(el('span', 'num', String(num)), el('span', 'lab', label));
      t.addEventListener('click', () => goSection(target));
      tiles.append(t);
    });
    body.append(tiles);

    const byDate = (key) => users.filter((u) => u[key]).sort((a, b) => new Date(b[key]) - new Date(a[key])).slice(0, 6);
    const cols = el('div', 'dashCols');
    cols.append(
      dashPanel('Derniers inscrits', byDate('createdAt').map((u) => [u, ago(u.createdAt)]), 'Aucun compte pour l\'instant.'),
      dashPanel('Dernières connexions', byDate('lastLoginAt').map((u) => [u, ago(u.lastLoginAt)]), 'Aucune connexion enregistrée.')
    );
    body.append(cols);

    const roles = el('div', 'panel');
    roles.append(el('h2', null, 'Comptes par rôle'));
    const bars = el('div', 'bars');
    const max = Math.max(1, ...adm.roles.map((r) => r.users));
    adm.roles.forEach((r) => {
      const row = el('div', 'barRow');
      const track = el('div', 'track');
      const fill = el('div', 'fill');
      fill.style.width = Math.round((r.users / max) * 100) + '%';
      track.append(fill);
      row.append(el('span', null, r.name), track, el('span', 'n', String(r.users)));
      bars.append(row);
    });
    roles.append(bars);
    body.append(roles);
  }

  // --- Paiements de la boutique ---
  const PAY_STATUS = { created: 'En attente', capturing: 'En cours', captured: 'Payé', failed: 'Échoué' };
  async function loadPayments() {
    const data = await adminCall('GET', '/admin/payments');
    adm.payments = data ? data.payments : [];
    if (adm.open && adm.tab === 'payments') renderAdmin();
  }
  function renderPayments(body) {
    body.append(el('p', 'anote', 'Les 100 derniers achats de la boutique. Seul un paiement « Payé » a donné un rôle.'));
    if (!adm.payments) { body.append(el('p', 'anote', 'Chargement…')); return; }
    if (!adm.payments.length) { body.append(el('p', 'anote', 'Aucun paiement pour l\'instant.')); return; }
    adm.payments.forEach((p) => {
      const row = el('div', 'arow');
      const who = el('div', 'grow');
      who.append(el('strong', null, p.username), document.createElement('br'),
        el('span', 'meta', (p.offer === 'premium-plus' ? 'Premium+' : 'Premium') + ' · ' + new Date(p.createdAt).toLocaleString('fr-FR')));
      const badge = el('span', 'badge pay-' + p.status, PAY_STATUS[p.status] || p.status);
      row.append(who, el('strong', null, money(p.amount, p.currency)), badge);
      body.append(row);
    });
  }

  // --- Journal d'activité : tout ce qui se passe, du plus récent au plus ancien ---
  // Recherche et filtre sont faits par le serveur ; les nouvelles lignes arrivent seules toutes les 10 secondes.
  const LOG_PAGE = 100;
  const LOG_CATS = { auth: 'Connexion', compte: 'Compte', admin: 'Administration', boutique: 'Boutique', app: 'Utilisation', systeme: 'Système' };
  adm.logs = { rows: null, more: false, q: '', category: '', error: '', timer: null, wait: null, run: 0 };
  function logParams(extra) {
    const p = { limit: LOG_PAGE, ...extra };
    if (adm.logs.q.trim()) p.q = adm.logs.q.trim();
    if (adm.logs.category) p.category = adm.logs.category;
    return p;
  }
  // mode : 'reset' (première page), 'older' (suite), 'newer' (ce qui est arrivé depuis)
  async function loadLogs(mode) {
    const L = adm.logs;
    const run = mode === 'newer' ? L.run : (L.run += 1);
    const extra = {};
    if (mode === 'older' && L.rows && L.rows.length) extra.before = L.rows[L.rows.length - 1].id;
    if (mode === 'newer') {
      if (!L.rows || !L.rows.length) return;
      extra.after = L.rows[0].id;
    }
    const r = await window.lanceur.adminLogs(logParams(extra));
    // Une réponse arrivée après un changement de recherche ou de filtre est ignorée.
    if (run !== L.run) return;
    if (!r.ok) {
      if (r.expired) { closeAdmin(true); apply(r, 'login'); return; }
      if (mode !== 'newer') { L.error = r.message; L.rows = L.rows || []; drawLogs(); }
      return;
    }
    L.error = '';
    if (mode === 'reset') { L.rows = r.data.logs; L.more = r.data.more; }
    else if (mode === 'older') { L.rows = L.rows.concat(r.data.logs); L.more = r.data.more; }
    else if (r.data.logs.length) { L.rows = r.data.logs.concat(L.rows); }
    else return;
    drawLogs();
  }
  function logWhen(value) {
    const d = new Date(value);
    const today = new Date().toDateString() === d.toDateString();
    return (today ? '' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ') +
      d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  function drawLogs() {
    const list = $('logList');
    const L = adm.logs;
    if (!list || adm.tab !== 'logs') return;
    list.replaceChildren();
    $('logCount').textContent = !L.rows ? '' : L.rows.length + (L.rows.length > 1 ? ' lignes' : ' ligne') + (L.more ? ' affichées' : '');
    if (!L.rows) { list.append(el('p', 'anote', 'Chargement…')); return; }
    if (L.error) { const p = el('p', 'formMsg bad', L.error); list.append(p); }
    L.rows.forEach((l) => {
      const row = el('div', 'arow slim logRow cat-' + l.category);
      const when = el('span', 'mono logWhen', logWhen(l.at));
      when.title = new Date(l.at).toLocaleString('fr-FR');
      const who = el('strong', 'logWho', l.username || (l.category === 'systeme' ? 'Serveur' : 'Inconnu'));
      const detail = el('span', 'grow logDetail', l.detail || l.action);
      detail.title = l.action;
      row.append(when, el('span', 'badge logCat', LOG_CATS[l.category] || l.category), who, detail);
      if (l.ip) row.append(el('span', 'mono logIp', l.ip));
      list.append(row);
    });
    if (!L.rows.length && !L.error) {
      list.append(el('p', 'anote', L.q.trim() || L.category ? 'Aucune ligne ne correspond à cette recherche.' : 'Le journal est vide pour le moment.'));
    }
    if (L.more) {
      const more = abtn('Afficher la suite', null, () => loadLogs('older'));
      more.classList.add('amore');
      list.append(more);
    }
  }
  function renderLogs(body) {
    const L = adm.logs;
    const bar = el('div', 'atools');
    const box = el('label', 'asearch');
    const q = input(L.q, 'Rechercher : pseudo, action, adresse IP', 80);
    q.type = 'search';
    q.setAttribute('aria-label', 'Rechercher dans le journal');
    // La recherche part vers le serveur quand la frappe s'arrête.
    q.addEventListener('input', () => {
      L.q = q.value;
      clearTimeout(L.wait);
      L.wait = setTimeout(() => loadLogs('reset'), 300);
    });
    box.append(icon('search'), q);
    const cat = select([['', 'Toutes les catégories'], ...Object.entries(LOG_CATS)], L.category);
    cat.setAttribute('aria-label', 'Catégorie');
    cat.addEventListener('change', () => { L.category = cat.value; loadLogs('reset'); });
    const count = el('span', 'meta acount');
    count.id = 'logCount';
    bar.append(box, cat, count, abtn('Actualiser', null, () => loadLogs('reset')));
    const list = el('div', 'alist');
    list.id = 'logList';
    body.append(bar, list, el('p', 'anote', "Chaque connexion, changement de profil, action d'administration, achat et ouverture de carte laisse une ligne ici, avec l'adresse IP. Les nouvelles lignes s'ajoutent seules. Le journal ne se modifie pas ; les lignes anciennes sont effacées par le serveur (90 jours par défaut, réglage LOG_DAYS)."));
    drawLogs();
  }
  function syncLogTimer() {
    const wanted = adm.open && adm.tab === 'logs';
    if (wanted && !adm.logs.timer) { loadLogs('reset'); adm.logs.timer = setInterval(() => loadLogs('newer'), 10000); }
    if (!wanted && adm.logs.timer) { clearInterval(adm.logs.timer); adm.logs.timer = null; adm.logs.rows = null; }
  }

  // --- Comptes : liste compacte avec recherche et filtres ; « Détails » ouvre la fiche complète d'un compte ---
  adm.fu = { q: '', role: 'all', state: 'all' };
  adm.detail = null; // { id, data } : fiche chargée (adresses IP, comptes liés, activité, achats)
  const dash = (v) => (v ? String(v) : '—');
  function seenText(u) {
    if (u.online) return 'En ligne';
    const at = u.lastSeenAt || u.lastLoginAt;
    return at ? 'Vu ' + ago(at) : 'Jamais connecté';
  }
  function fact(label, value, mono) {
    const f = el('div', 'fact');
    f.append(el('span', 'meta', label), el(mono ? 'span' : 'strong', mono ? 'mono' : null, value));
    return f;
  }
  // Bouton à confirmer : le premier clic l'arme, le second agit.
  function armBtn(label, confirmLabel, onConfirm) {
    const b = abtn(label, 'danger', () => {
      if (b.dataset.armed) { onConfirm(); return; }
      b.dataset.armed = '1';
      b.textContent = confirmLabel;
      setTimeout(() => { delete b.dataset.armed; b.textContent = label; }, 4000);
    });
    return b;
  }
  async function loadDetail(id, redraw) {
    const r = await window.lanceur.admin('GET', '/admin/users/' + id);
    if (adm.editing !== 'user:' + id) return;
    if (r.expired) { closeAdmin(true); apply(r, 'login'); return; }
    adm.detail = { id, data: r.ok && r.data && Array.isArray(r.data.logs) ? r.data : null,
      error: r.ok ? '' : "La fiche détaillée demande l'API 1.4.0 ou plus récente." };
    redraw();
  }
  function userSheet(u, redraw) {
    const sheet = el('div', 'arow col open userSheet');
    const head = el('div', 'sheetHead');
    const who = el('div', 'grow');
    who.append(el('strong', 'sheetName', u.username), document.createElement('br'), el('span', 'meta', u.email));
    head.append(userAvatar(u, 'mid'), who, el('span', 'badge' + (u.online ? ' live' : ''), seenText(u)), abtn('Fermer', null, closeEdit));
    const facts = el('div', 'facts');
    facts.append(
      fact('Inscription', new Date(u.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })),
      fact("Adresse IP à l'inscription", dash(u.createdIp), true),
      fact('Dernière connexion', u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('fr-FR') : 'jamais'),
      fact('Dernière activité', u.lastSeenAt ? new Date(u.lastSeenAt).toLocaleString('fr-FR') : '—'),
      fact('Dernière adresse IP', dash(u.lastIp), true),
      fact("Version de l'application", dash(u.appVersion), true),
      fact('Sessions ouvertes', u.sessions === undefined ? '—' : String(u.sessions)),
      fact('Fin du rôle', u.roleExpiresAt ? dateFr(u.roleExpiresAt) : 'sans date de fin')
    );
    // Actions : rôle, verrouillage, fermeture des sessions.
    const acts = el('div', 'sheetActs');
    const role = select(adm.roles.map((r) => [r.slug, r.name]), u.role);
    role.setAttribute('aria-label', 'Rôle de ' + u.username);
    const off = check('Verrouillé', u.disabled);
    acts.append(field('Rôle', role), off.node);
    if (u.protected) {
      role.disabled = true;
      off.input.disabled = true;
      off.node.classList.add('disabledCheck');
      acts.append(el('span', 'anote', 'Compte défini dans le fichier .env du serveur : il ne peut pas être modifié ici.'));
    } else {
      const send = () => { adm.detail = null; return mutate('PATCH', '/admin/users/' + u.id, { role: role.value, disabled: off.input.checked }, 'Compte ' + u.username + ' mis à jour.')
        .then((ok) => { if (!ok) { role.value = u.role; off.input.checked = u.disabled; } }); };
      role.addEventListener('change', send);
      off.input.addEventListener('change', send);
      const kick = armBtn('Fermer ses sessions', 'Confirmer : il devra se reconnecter', () => { adm.detail = null; mutate('POST', '/admin/users/' + u.id + '/logout', {}, 'Sessions de ' + u.username + ' fermées.'); });
      kick.title = 'Déconnecte ce compte de tous ses appareils';
      acts.append(kick);
    }
    sheet.append(head, facts, acts);

    const d = adm.detail && adm.detail.id === u.id ? adm.detail : null;
    if (!d) { sheet.append(el('p', 'anote', 'Chargement de la fiche…')); loadDetail(u.id, redraw); return sheet; }
    if (!d.data) { sheet.append(el('p', 'anote', d.error)); return sheet; }
    const cols = el('div', 'sheetCols');
    // Adresses IP vues dans le journal
    const ipBox = el('div', 'sheetBox');
    ipBox.append(el('h3', null, 'Adresses IP vues'));
    if (!d.data.ips.length) ipBox.append(el('p', 'anote', 'Aucune adresse dans le journal pour ce compte.'));
    d.data.ips.forEach((i) => {
      const line = el('div', 'dashRow');
      line.append(el('span', 'mono', i.ip), el('span', 'when', i.count + (i.count > 1 ? ' lignes' : ' ligne') + ', ' + ago(i.lastAt)));
      ipBox.append(line);
    });
    // Autres comptes vus sur les mêmes adresses
    const sameBox = el('div', 'sheetBox');
    sameBox.append(el('h3', null, 'Autres comptes sur ces adresses'));
    if (!d.data.shared.length) sameBox.append(el('p', 'anote', 'Aucun autre compte vu sur ces adresses.'));
    const chips = el('div', 'chips');
    d.data.shared.forEach((x) => {
      const b = abtn(x.username + (x.disabled ? ' (verrouillé)' : ''), 'ghost', () => { adm.fu = { q: '', role: 'all', state: 'all' }; adm.detail = null; adm.editing = 'user:' + x.id; renderAdmin(); });
      b.title = 'Ouvrir la fiche de ' + x.username + ' (' + roleName(x.role) + ')';
      chips.append(b);
    });
    if (d.data.shared.length) sameBox.append(chips, el('p', 'anote', 'Une adresse partagée ne prouve pas que ce soit la même personne : foyer, bureau ou réseau mobile commun.'));
    // Achats
    const payBox = el('div', 'sheetBox');
    payBox.append(el('h3', null, 'Achats'));
    if (!d.data.payments.length) payBox.append(el('p', 'anote', 'Aucun achat.'));
    d.data.payments.forEach((p) => {
      const line = el('div', 'dashRow');
      const left = el('span', 'who');
      left.append(el('span', null, (p.offer === 'premium-plus' ? 'Premium+' : 'Premium') + ', ' + money(p.amount, p.currency)));
      line.append(left, el('span', 'badge pay-' + p.status, PAY_STATUS[p.status] || p.status), el('span', 'when', new Date(p.createdAt).toLocaleDateString('fr-FR')));
      payBox.append(line);
    });
    cols.append(ipBox, sameBox, payBox);
    // Activité récente
    const actBox = el('div', 'sheetBox');
    const actHead = el('div', 'sheetHead');
    const all = abtn('Voir tout dans le journal', 'ghost', () => { adm.logs.q = u.username; adm.logs.category = ''; goSection('logs'); });
    actHead.append(el('h3', 'grow', 'Activité récente'), all);
    actBox.append(actHead);
    if (!d.data.logs.length) actBox.append(el('p', 'anote', 'Aucune ligne dans le journal pour ce compte.'));
    const lines = el('div', 'alist');
    d.data.logs.forEach((l) => {
      const row = el('div', 'arow slim logRow cat-' + l.category);
      // Une action faite par un administrateur sur ce compte porte le nom de celui qui l'a faite.
      const by = l.username && l.username !== u.username ? ' (par ' + l.username + ')' : '';
      const detail = el('span', 'grow logDetail', (l.detail || l.action) + by);
      row.append(el('span', 'mono logWhen', logWhen(l.at)), el('span', 'badge logCat', LOG_CATS[l.category] || l.category), detail);
      if (l.ip) row.append(el('span', 'mono logIp', l.ip));
      lines.append(row);
    });
    actBox.append(lines);
    sheet.append(cols, actBox);
    return sheet;
  }
  function renderUsers(body) {
    const st = adm.fu;
    const t = tools(st, 'Rechercher un compte : pseudo, e-mail, adresse IP', draw);
    const role = select([['all', 'Tous les rôles'], ...adm.roles.map((r) => [r.slug, r.name])], st.role);
    role.setAttribute('aria-label', 'Rôle');
    role.addEventListener('change', () => { st.role = role.value; draw(); });
    const state = select([['all', 'Tous les états'], ['online', 'En ligne'], ['locked', 'Verrouillés'], ['never', 'Jamais connectés']], st.state);
    state.setAttribute('aria-label', 'État');
    state.addEventListener('change', () => { st.state = state.value; draw(); });
    t.bar.append(role, state, t.count);
    const list = el('div', 'alist');
    body.append(t.bar, list, el('p', 'anote', 'Un compte verrouillé est bloqué immédiatement, même si l\'application est ouverte, et ne peut plus se connecter. Premium et Premium+ accordés ici durent 30 jours, comme un achat. Les adresses IP et la dernière activité sont enregistrées depuis l\'API 1.4.0.'));
    function draw() {
      list.replaceChildren();
      if (st.role !== 'all' && !adm.roles.some((r) => r.slug === st.role)) { st.role = 'all'; role.value = 'all'; }
      const rows = adm.users.filter((u) => (st.role === 'all' || u.role === st.role) &&
        (st.state === 'all' || (st.state === 'online' && u.online) || (st.state === 'locked' && u.disabled) || (st.state === 'never' && !u.lastLoginAt)) &&
        matches(st.q, u.username, u.email, u.lastIp, u.createdIp));
      // Une fiche ouverte reste affichée même si le filtre ne retient plus son compte.
      const open = adm.users.find((u) => adm.editing === 'user:' + u.id);
      if (open && !rows.includes(open)) rows.unshift(open);
      t.count.textContent = countText(rows.length, adm.users.length, 'compte', 'comptes');
      rows.forEach((u) => {
        if (adm.editing === 'user:' + u.id) { list.append(userSheet(u, draw)); return; }
        const row = el('div', 'arow slim ' + (u.online ? 'online' : 'offline'));
        if (u.protected) row.classList.add('protected');
        const who = el('div', 'grow aname');
        who.append(userAvatar(u, 'tiny'), el('strong', null, u.username), roleBadge(u.role));
        if (u.disabled) who.append(el('span', 'badge pay-failed', 'Verrouillé'));
        if (u.protected) who.append(el('span', 'badge', 'Protégé (.env)'));
        const marks = el('div', 'amarks');
        marks.append(el('span', 'meta', seenText(u)));
        if (u.lastIp) marks.append(el('span', 'mono', u.lastIp));
        const btns = el('div', 'abtns');
        btns.append(abtn('Détails', null, () => { adm.detail = null; toggleEdit('user:' + u.id); }));
        row.append(who, marks, btns);
        list.append(row);
      });
      if (!rows.length) nothing(list, st.q, 'Aucun compte ne correspond à ces filtres.');
    }
    draw();
  }

  // --- Monitoring ---
  function upFor(seconds) {
    if (seconds < 60) return seconds + ' s';
    if (seconds < 3600) return Math.round(seconds / 60) + ' min';
    if (seconds < 86400) return Math.floor(seconds / 3600) + ' h ' + Math.round((seconds % 3600) / 60) + ' min';
    return Math.floor(seconds / 86400) + ' j ' + Math.round((seconds % 86400) / 3600) + ' h';
  }
  function statusCard(title, state, headline, lines) {
    const card = el('div', 'mon ' + state);
    const head = el('div', 'monHead');
    head.append(el('span', 'monDot'), el('span', 'monTitle', title));
    card.append(head, el('div', 'monValue', headline));
    lines.forEach((line) => card.append(el('div', 'meta', line)));
    return card;
  }
  // Historique des temps de réponse : une barre par mesure, la plus récente à droite.
  function latencyChart(title, values) {
    const panel = el('div', 'panel');
    const last = values.length ? values[values.length - 1] : null;
    panel.append(el('h2', null, title + (last != null ? ' : ' + last + ' ms' : '')));
    const chart = el('div', 'spark');
    const max = Math.max(50, ...values.filter((v) => v != null));
    values.forEach((v) => {
      const bar = el('span', v == null ? 'bad' : '');
      bar.style.height = (v == null ? 100 : Math.max(6, Math.round((v / max) * 100))) + '%';
      bar.title = v == null ? 'Pas de réponse' : v + ' ms';
      chart.append(bar);
    });
    panel.append(chart, el('p', 'anote', 'Les ' + values.length + ' dernières mesures, une toutes les 5 secondes. Échelle : ' + max + ' ms.'));
    return panel;
  }
  async function pollMonitor() {
    const r = await window.lanceur.monitor();
    if (r.expired) { closeAdmin(true); apply(r, 'login'); return; }
    adm.mon = r;
    const d = r.details && !r.details.failed ? r.details : null;
    adm.monApi.push(r.api.ok ? r.api.ms : null);
    adm.monDb.push(d && d.db.ok ? d.db.ms : null);
    if (adm.monApi.length > 40) { adm.monApi.shift(); adm.monDb.shift(); }
    if (adm.open && adm.tab === 'monitor') renderAdmin();
  }
  function renderMonitor(body) {
    const r = adm.mon;
    if (!r) { body.append(el('p', 'anote', 'Première mesure en cours…')); return; }
    const d = r.details && !r.details.failed ? r.details : null;
    const cards = el('div', 'monGrid');
    cards.append(
      r.api.ok
        ? statusCard('Application → API', 'ok', 'Connectée', ['Réponse en ' + r.api.ms + ' ms', 'Version ' + (r.api.version || 'inconnue')])
        : statusCard('Application → API', 'bad', 'Injoignable', ['Le serveur ne répond pas.', 'Vérifiez qu\'il est démarré.']),
      d && d.db.ok
        ? statusCard('API → Base de données', 'ok', 'Connectée', ['Réponse en ' + d.db.ms + ' ms', (d.db.engine + ' ' + d.db.version).trim()])
        : statusCard('API → Base de données', r.api.ok ? 'bad' : 'unknown', r.api.ok ? 'En erreur' : 'Inconnue',
          [r.api.ok ? 'L\'API répond, mais pas la base.' : 'L\'API ne répond pas : état de la base inconnu.']),
      r.live
        ? statusCard('Flux en direct', 'ok', 'Connecté', d ? [d.live.connections + (d.live.connections > 1 ? ' applications ouvertes' : ' application ouverte'), d.live.users + (d.live.users > 1 ? ' comptes en ligne' : ' compte en ligne')] : ['Mises à jour en temps réel actives.'])
        : statusCard('Flux en direct', 'warn', 'Reconnexion…', ['Les changements arriveront avec un léger retard.'])
    );
    body.append(cards);
    if (d) {
      const sys = el('div', 'panel');
      sys.append(el('h2', null, 'Serveur de l\'API'));
      const list = el('div', 'dashList');
      [['Version de l\'API', d.api.version], ['En route depuis', upFor(d.api.uptime)], ['Node.js', d.api.node], ['Mémoire utilisée', d.api.memoryMb + ' Mo']]
        .forEach(([k, v]) => { const row = el('div', 'dashRow'); row.append(el('span', 'who', k), el('span', 'when', String(v))); list.append(row); });
      sys.append(list);
      body.append(sys);
    }
    const charts = el('div', 'dashCols');
    charts.append(latencyChart('Temps de réponse de l\'API', adm.monApi), latencyChart('Temps de réponse de la base', adm.monDb));
    body.append(charts);
    const at = new Date(r.at).toLocaleTimeString('fr-FR');
    body.append(el('p', 'anote', 'Dernière mesure à ' + at + '. Actualisation automatique toutes les 5 secondes.'));
  }
  // Les mesures ne tournent que pendant que la page Monitoring est affichée.
  function syncMonitorTimer() {
    const wanted = adm.open && adm.tab === 'monitor';
    if (wanted && !adm.monTimer) { pollMonitor(); adm.monTimer = setInterval(pollMonitor, 5000); }
    if (!wanted && adm.monTimer) { clearInterval(adm.monTimer); adm.monTimer = null; }
  }

  function renderAdmin() {
    const section = SECTIONS.find((x) => x[0] === adm.tab) || SECTIONS[0];
    $('adminTitle').textContent = section[1];
    buildAdminNav();
    const body = $('adminBody');
    const top = $('admin').scrollTop;
    body.replaceChildren();
    ({ dashboard: renderDashboard, users: renderUsers, roles: renderRoles, menus: renderMenus, cards: renderCards, monitor: renderMonitor, payments: renderPayments, logs: renderLogs })[adm.tab](body);
    syncMonitorTimer();
    syncLogTimer();
    $('admin').scrollTop = top;
  }
  // Remet le menu de gauche de l'application, en gardant le menu qui était ouvert et la recherche.
  function refreshCatalog() {
    const menuName = info.menus[active] ? info.menus[active].name : null;
    const keepQuery = query;
    buildCatalog();
    const again = info.menus.findIndex((m) => m.name === menuName);
    active = again >= 0 ? again : 0;
    query = keepQuery;
    $('search').value = keepQuery;
  }
  // Entrer dans l'administration : le panneau de gauche change de contenu.
  function openAdmin() {
    closeSite();
    closeProfile();
    closeShop();
    adm.open = true;
    adm.tab = 'dashboard';
    adm.editing = null;
    document.body.classList.add('adminMode');
    $('scroll').hidden = true;
    $('admin').hidden = false;
    $('adminLabel').textContent = "Retour à l'application";
    $('adminIcon').replaceChildren(icon('back'));
    say('adminMsg', '');
    $('adminTitle').textContent = 'Tableau de bord';
    buildAdminNav();
    $('adminBody').replaceChildren(el('p', 'anote', 'Chargement…'));
    loadAdmin();
  }
  // Quitter l'administration : le menu de l'application revient, déjà à jour.
  function closeAdmin(skipRender) {
    if (!adm.open) return;
    adm.open = false;
    adm.dirty = false;
    syncMonitorTimer();
    syncLogTimer();
    document.body.classList.remove('adminMode');
    $('admin').hidden = true;
    $('adminLabel').textContent = 'Administration';
    $('adminIcon').replaceChildren(icon('settings'));
    $('scroll').hidden = false;
    refreshCatalog();
    if (!skipRender) render();
  }
  $('adminIcon').append(icon('settings'));
  $('adminBtn').addEventListener('click', async () => {
    // Entrer dans l'administration met fin à l'aperçu d'un rôle.
    if (preview) { await stopPreview(true); return; }
    if (adm.open) closeAdmin(); else openAdmin();
  });
  $('previewStop').addEventListener('click', () => stopPreview(true));

  // --- Compte ---
  let me = null;          // compte connecté
  let preview = null;     // { slug, name } quand l'application est affichée comme la voit un rôle (aperçu)
  function paintPreview() {
    $('previewBar').hidden = !preview;
    document.body.classList.toggle('previewMode', !!preview);
    if (preview) $('previewText').textContent = "Aperçu : vous voyez l'application comme un compte " + preview.name + '.';
  }
  // Fin de l'aperçu : retour à son propre compte, dans la section Rôles de l'administration.
  async function stopPreview(backToRoles) {
    if (!preview) return;
    const res = await window.lanceur.previewStop();
    preview = null;
    paintPreview();
    closeSite();
    if (res.state !== 'in') { apply(res, 'login'); return; }
    info = { menus: res.menus, cards: res.cards };
    me = res.user;
    paintAccount();
    refreshCatalog();
    render();
    if (backToRoles && me.developer) { openAdmin(); adm.tab = 'roles'; }
  }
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
    $('accRole').textContent = me.roleName;
    $('accRole').style.color = me.roleColor || '';
    $('adminEntry').hidden = !me.developer;
    paintAvatar($('accAvatar'), me.username, me.avatar);
  }
  function say(id, text, bad) {
    $(id).textContent = text || '';
    $(id).classList.toggle('bad', !!bad);
  }

  function openProfile() {
    closeSite();
    closeAdmin();
    closeShop();
    profileOpen = true;
    pendingAvatar = undefined;
    $('scroll').hidden = true;
    $('profile').hidden = false;
    $('accountBtn').setAttribute('aria-current', 'page');
    $('pUser').value = me.username;
    $('pRole').textContent = me.roleName;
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
      preview = result.preview || null;
      paintPreview();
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
      preview = null;
      paintPreview();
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
    closeShop();
    closeAdmin(true);
    apply(await window.lanceur.logout(), 'login');
  });
  // --- Mises à jour en direct ---
  // Le serveur signale les changements de menus, de cartes ou de rôle, et le verrouillage du compte.
  $('lockIcon').append(icon('lock'));
  $('vipLockIcon').append(icon('lock'));
  $('vipLockShop').addEventListener('click', () => openShop());
  window.lanceur.onLive((state) => {
    if (state.state === 'locked') {
      closeSite();
      closeProfile();
      closeAdmin(true);
      closeShop();
      me = null;
      showAuth('login', '');
      $('lock').hidden = false;
      $('lockOk').focus();
      return;
    }
    if (state.state !== 'in') { closeSite(); closeProfile(); closeAdmin(true); closeShop(); apply(state, 'login'); return; }
    // Même compte, contenu à jour : on garde le menu ouvert et la recherche en cours.
    info = { menus: state.menus, cards: state.cards };
    me = state.user;
    preview = state.preview || null;
    paintPreview();
    paintAccount();
    if (adm.open) {
      // En administration, le panneau de gauche reste celui de l'administration ; ses données sont relues.
      if (me.developer) loadAdmin();
      else closeAdmin();
      return;
    }
    refreshCatalog();
    if (shopOpen) {
      // Le rôle vient de changer pendant que la boutique est ouverte : c'est l'achat qui vient d'aboutir.
      const bought = shopWaiting && state.user.roleExpiresAt;
      shopWaiting = false;
      $('shopBtn').setAttribute('aria-current', 'page');
      items.forEach((b) => b.removeAttribute('aria-current'));
      loadShop().then(() => { if (bought) say('shopMsg', 'Paiement confirmé : votre rôle ' + state.user.roleName + ' est actif.'); });
      return;
    }
    render();
  });
  $('lockOk').addEventListener('click', () => { $('lock').hidden = true; showAuth('login', 'Ce compte est verrouillé par un administrateur.'); });

  async function boot() {
    showAuth('wait');
    try { apply(await window.lanceur.boot(), 'login'); }
    finally { window.lanceur.ready(); } // l'écran de démarrage laisse la place à l'application
  }
  $('retry').addEventListener('click', boot);
  boot();

  // --- Mises à jour de l'application ---
  // L'état vient du processus principal : il vérifie au lancement, toutes les 5 minutes et sur demande.
  // Une mise à jour disponible s'annonce par un bouton dans la barre du haut ;
  // la vérification manuelle et l'état détaillé sont dans la page « Mon profil ».
  // --- Boutons de la fenêtre (réduire, agrandir ou restaurer, fermer) ---
  function paintWin(st) {
    const max = !!(st && st.maximized);
    // Fenêtre agrandie : deux carrés décalés, comme le bouton « Restaurer » de Windows.
    $('winMaxIcon').setAttribute('d', max ? 'M2.5 4.5h5v5h-5zM4.5 4.5v-2h5v5h-2' : 'M2.5 2.5h7v7h-7z');
    $('winMax').title = max ? 'Restaurer' : 'Agrandir';
    $('winMax').setAttribute('aria-label', $('winMax').title);
  }
  $('winMin').addEventListener('click', () => window.lanceur.winMinimize());
  $('winMax').addEventListener('click', () => window.lanceur.winToggleMax());
  $('winClose').addEventListener('click', () => window.lanceur.winClose());
  window.lanceur.onWinState(paintWin);
  window.lanceur.winState().then(paintWin);

  // --- Mises à jour automatiques (réglage du profil, désactivé par défaut) ---
  // Quand une version est disponible, une annonce en bas à droite laisse 30 secondes pour annuler, puis installe.
  const AUTO_DELAY = 30;
  let autoOn = false;
  let lastUpdate = { state: 'idle' };
  let autoTimer = null;
  let autoLeft = 0;
  let autoSkipped = null; // version dont l'installation automatique a été annulée : on ne la repropose pas
  function fitSite() { if (siteOpen) window.lanceur.viewBounds(hostBounds()); }
  function stopAuto() {
    clearInterval(autoTimer);
    autoTimer = null;
    if ($('autoToast').hidden) return;
    $('autoToast').hidden = true;
    fitSite();
  }
  function paintAuto(version) {
    $('autoText').textContent = 'La version ' + version + " s'installera automatiquement dans " + autoLeft +
      (autoLeft > 1 ? ' secondes' : ' seconde') + ". L'application redémarrera.";
    $('autoFill').style.transform = 'scaleX(' + (autoLeft / AUTO_DELAY) + ')';
  }
  function installNow() {
    stopAuto();
    window.lanceur.installUpdate();
  }
  function watchAuto() {
    const u = lastUpdate;
    if (!autoOn || u.state !== 'available' || autoSkipped === u.version) { stopAuto(); return; }
    if (autoTimer) return;
    autoLeft = AUTO_DELAY;
    $('autoToast').hidden = false;
    $('autoFill').style.transform = 'scaleX(1)';
    paintAuto(u.version);
    fitSite();
    autoTimer = setInterval(() => {
      autoLeft -= 1;
      if (autoLeft <= 0) { installNow(); return; }
      paintAuto(u.version);
    }, 1000);
  }
  $('autoNow').addEventListener('click', installNow);
  $('autoCancel').addEventListener('click', () => { autoSkipped = lastUpdate.version; stopAuto(); });
  $('autoUpdate').addEventListener('change', async () => {
    const saved = await window.lanceur.saveSettings({ autoUpdate: $('autoUpdate').checked });
    autoOn = saved.autoUpdate;
    $('autoUpdate').checked = autoOn;
    // Activer le réglage relance l'annonce, même pour une version qu'on avait annulée.
    if (autoOn) autoSkipped = null;
    watchAuto();
  });
  window.lanceur.settings().then((st) => { autoOn = st.autoUpdate; $('autoUpdate').checked = autoOn; watchAuto(); });

  function paintUpdate(u) {
    lastUpdate = u;
    watchAuto();
    const text = $('update');
    const install = $('install');
    const check = $('checkUpdate');
    const busy = u.state === 'downloading' || u.state === 'installing';
    install.hidden = !(u.state === 'available' || busy);
    install.disabled = busy;
    install.classList.toggle('busy', busy);
    $('updateBar').hidden = u.state !== 'downloading';
    check.disabled = ['checking', 'dev', 'available', 'downloading', 'installing'].includes(u.state);
    text.classList.remove('bad');
    $('version').classList.toggle('hasUpdate', u.state === 'available');
    if (u.state === 'available') {
      $('installLabel').textContent = 'Mettre à jour vers ' + u.version;
      install.title = 'Télécharger et installer la version ' + u.version;
      text.textContent = 'La version ' + u.version + ' est disponible : utilisez le bouton « Mettre à jour » en haut de la fenêtre.';
    } else if (u.state === 'downloading') {
      $('installLabel').textContent = 'Téléchargement ' + (u.percent || 0) + ' %';
      $('updateFill').style.width = (u.percent || 0) + '%';
      text.textContent = 'Téléchargement de la version ' + u.version + ' : ' + (u.percent || 0) + ' %';
    } else if (u.state === 'installing') {
      $('installLabel').textContent = 'Installation…';
      text.textContent = 'Installation… l\'application va redémarrer.';
    } else if (u.state === 'checking') {
      text.textContent = 'Recherche de mises à jour…';
    } else if (u.state === 'latest') {
      const at = u.checkedAt ? new Date(u.checkedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
      text.textContent = 'Vous avez la dernière version.' + (at ? ' Vérifié à ' + at + '.' : '');
    } else if (u.state === 'error') {
      text.textContent = 'Vérification impossible pour le moment.';
      text.classList.add('bad');
    } else if (u.state === 'dev') {
      text.textContent = 'Mode développement : les mises à jour sont désactivées.';
    } else {
      text.textContent = '';
    }
  }
  $('installIcon').append(menuIcon('download'));
  window.lanceur.onUpdate(paintUpdate);
  window.lanceur.updateState().then(paintUpdate);
  $('checkUpdate').addEventListener('click', () => window.lanceur.checkUpdate());
  $('install').addEventListener('click', () => window.lanceur.installUpdate());
})();
