// Lecture d'un fichier links.json et filtrage des menus et cartes selon le rôle du compte.

function rolesToText(value) {
  const list = (Array.isArray(value) ? value : String(value || '').split(','))
    .map((r) => String(r).trim().toLowerCase()).filter(Boolean);
  return list.length ? list.join(',') : null;
}

function isWebUrl(value) {
  try {
    const u = new URL(String(value));
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch (e) {
    return false;
  }
}

// Transforme le contenu d'un links.json en menus prêts à enregistrer.
function menusFromLinks(raw) {
  return (Array.isArray(raw && raw.menus) ? raw.menus : [])
    .filter((m) => m && m.name)
    .map((m) => ({
      name: String(m.name).slice(0, 64),
      icon: String(m.icon || 'link').slice(0, 32),
      showAll: m.all === true,
      roles: rolesToText(m.roles),
      cards: (Array.isArray(m.cards) ? m.cards : [])
        .filter((c) => c && c.title && isWebUrl(c.url))
        .map((c) => ({
          title: String(c.title).slice(0, 120),
          description: String(c.description || '').slice(0, 255),
          tag: String(c.tag || '').slice(0, 48),
          url: String(c.url),
          image: c.image ? String(c.image).slice(0, 512) : null,
          icon: c.icon ? String(c.icon).slice(0, 512) : null,
          roles: rolesToText(c.roles)
        }))
    }));
}

// Un menu ou une carte sans rôle est visible par tous les comptes ; « developpeur » voit tout.
function allowed(roles, userRole) {
  if (userRole === 'developpeur') return true;
  const list = String(roles || '').split(',').map((r) => r.trim()).filter(Boolean);
  return !list.length || list.includes(userRole);
}

// Ce que l'application reçoit : seulement ce que ce rôle a le droit de voir.
function catalogFor(menus, userRole) {
  return menus
    .filter((m) => allowed(m.roles, userRole))
    .map((m) => ({
      name: m.name,
      icon: m.icon,
      all: !!m.showAll,
      cards: m.cards.filter((c) => allowed(c.roles, userRole)).map((c) => ({
        title: c.title,
        description: c.description || '',
        tag: c.tag || '',
        url: c.url,
        image: c.image || undefined,
        icon: c.icon || undefined
      }))
    }));
}

// Cherche le links.json à importer : LINKS_FILE, puis à côté de package.json, puis à la racine du dépôt.
function findLinksFile(env) {
  const fs = require('fs');
  const path = require('path');
  const candidates = [
    env.LINKS_FILE,
    path.join(__dirname, '..', 'links.json'),
    path.join(__dirname, '..', '..', 'links.json')
  ].filter(Boolean);
  return candidates.find((file) => fs.existsSync(file)) || null;
}

module.exports = { menusFromLinks, catalogFor, allowed, findLinksFile };
