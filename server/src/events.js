// Diffusion en direct vers les applications ouvertes (Server-Sent Events).
// Chaque application garde une connexion ouverte sur /events et reçoit un signal
// quand les menus, les cartes, son rôle ou l'état de son compte changent.
const MAX_PER_USER = 5;

function createHub() {
  const clients = new Set();

  function write(client, event) {
    try { client.res.write('event: ' + event + '\ndata: {}\n\n'); } catch (e) { clients.delete(client); }
  }

  // Un signal vide toutes les 20 s garde la connexion ouverte à travers le reverse proxy.
  const beat = setInterval(() => {
    for (const client of clients) {
      try { client.res.write(': ping\n\n'); } catch (e) { clients.delete(client); }
    }
  }, 20000);
  beat.unref();

  return {
    // Ouvre le flux pour un compte connecté.
    attach(req, res) {
      const mine = [...clients].filter((c) => c.userId === req.user.id);
      if (mine.length >= MAX_PER_USER) { mine[0].res.end(); clients.delete(mine[0]); }
      res.status(200).set({
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no' // demande à Nginx de ne pas retenir les messages
      });
      res.flushHeaders();
      res.write(': connecté\n\n');
      const client = { userId: req.user.id, res };
      clients.add(client);
      req.on('close', () => clients.delete(client));
    },
    // Menus, cartes ou rôles modifiés : tout le monde recharge.
    toAll(event) {
      for (const client of clients) write(client, event);
    },
    // Rôle d'un compte modifié : seul ce compte recharge.
    toUser(userId, event) {
      for (const client of clients) if (client.userId === userId) write(client, event);
    },
    // Compte verrouillé : il est prévenu, puis sa connexion est coupée.
    lockUser(userId) {
      for (const client of clients) {
        if (client.userId !== userId) continue;
        write(client, 'locked');
        try { client.res.end(); } catch (e) { /* déjà fermée */ }
        clients.delete(client);
      }
    },
    // Comptes dont au moins une application est ouverte en ce moment.
    onlineIds() { return new Set([...clients].map((c) => c.userId)); },
    count() { return clients.size; }
  };
}

module.exports = { createHub };
