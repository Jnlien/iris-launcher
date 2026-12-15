(async function () {
  const $ = (id) => document.getElementById(id);
  const info = await window.lanceur.info();

  document.title = info.title;
  $('title').textContent = info.title;
  $('version').textContent = 'v' + info.version;
  $('empty').hidden = info.links.length > 0;

  info.links.forEach((link, index) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.style.background = link.color;
    badge.textContent = (link.name.trim().charAt(0) || '?').toUpperCase();
    badge.setAttribute('aria-hidden', 'true');
    const txt = document.createElement('span');
    txt.className = 'txt';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = link.name;
    const host = document.createElement('span');
    host.className = 'host';
    host.textContent = link.host;
    txt.append(name, host);
    btn.append(badge, txt);
    btn.addEventListener('click', () => window.lanceur.open(index));
    li.append(btn);
    $('grid').append(li);
  });

  const messages = {
    dev: 'Mode développement : mises à jour désactivées.',
    checking: 'Recherche de mises à jour…',
    latest: 'Vous avez la dernière version.',
    error: 'Impossible de vérifier les mises à jour pour le moment.'
  };
  window.lanceur.onUpdate((u) => {
    $('install').hidden = u.state !== 'ready';
    if (u.state === 'downloading') {
      $('update').textContent = 'Téléchargement de la mise à jour' + (u.version ? ' ' + u.version : '') + (u.percent != null ? ' : ' + u.percent + ' %' : '…');
    } else if (u.state === 'ready') {
      $('update').textContent = 'La version ' + u.version + ' est prête.';
    } else {
      $('update').textContent = messages[u.state] || '';
    }
  });
  $('install').addEventListener('click', () => window.lanceur.installUpdate());
})();
