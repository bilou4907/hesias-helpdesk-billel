// Temps réel côté navigateur avec Socket.IO.
// io() se connecte au serveur ; le cookie httpOnly contenant le JWT est envoyé automatiquement
// par le navigateur, et le serveur le vérifie avant d'accepter la connexion.
// Sécurité : tout le texte venant du serveur est inséré avec textContent (jamais innerHTML),
// donc un titre contenant du HTML s'affiche comme du texte et ne s'exécute pas.
(() => {
  const body = document.body;
  const me = { id: Number(body.dataset.userId), role: body.dataset.userRole };
  const page = body.dataset.page;
  const currentTicketId = Number(body.dataset.ticketId) || null;
  const socket = io();

  const STATUS_LABELS = { OUVERT: 'Ouvert', EN_COURS: 'En cours', RESOLU: 'Résolu', FERME: 'Fermé' };
  const PRIORITY_LABELS = { BASSE: 'Basse', NORMALE: 'Normale', HAUTE: 'Haute' };
  const ROLE_LABELS = { USER: 'Utilisateur', TECH: 'Technicien', ADMIN: 'Admin' };
  const PRIORITY_RANK = { HAUTE: 0, NORMALE: 1, BASSE: 2 };
  const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  });
  const formatDate = (iso) => dateFormatter.format(new Date(iso));

  // Crée un élément HTML : el('span', { className: 'badge', textContent: 'Ouvert' })
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    node.append(...children);
    return node;
  }

  function statusBadge(status) {
    return el('span', { className: `badge status-${status}`, textContent: STATUS_LABELS[status] });
  }

  // Petite notification en haut à droite, avec un lien vers le ticket
  function toast(message, ticketId) {
    const node = el('div', { className: 'toast' }, [
      el('span', { textContent: message }),
      el('a', { href: `/tickets/${ticketId}`, textContent: 'Voir' }),
    ]);
    document.getElementById('toasts').append(node);
    setTimeout(() => node.remove(), 7000);
  }

  // ---------------------------------------------------------------------------
  // 1. Notifications, sur toutes les pages
  // ---------------------------------------------------------------------------

  // Reçu seulement par les techniciens (room "staff")
  socket.on('ticket:created', ({ ticket }) => {
    if (ticket.authorId !== me.id) toast(`Nouveau ticket #${ticket.id} : ${ticket.title}`, ticket.id);
  });

  socket.on('ticket:updated', ({ ticket, actor }) => {
    if (actor.id === me.id) return; // pas de notification pour ses propres actions
    const watching = page === 'ticket' && ticket.id === currentTicketId;
    if (ticket.authorId === me.id || watching) {
      toast(`Ticket #${ticket.id} : ${STATUS_LABELS[ticket.status]} (par ${actor.email})`, ticket.id);
    }
  });

  socket.on('comment:created', ({ ticketId, ticketAuthorId, comment }) => {
    if (comment.author.id === me.id) return;
    const watching = page === 'ticket' && ticketId === currentTicketId;
    if (ticketAuthorId === me.id || watching) {
      toast(`Nouveau commentaire de ${comment.author.email} sur le ticket #${ticketId}`, ticketId);
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Page d'un ticket : statut et commentaires mis à jour en direct
  // ---------------------------------------------------------------------------
  if (page === 'ticket') {
    // On demande à rejoindre la room du ticket (le serveur vérifie qu'on a le droit de le voir).
    // À refaire après chaque reconnexion : le serveur oublie les rooms d'un socket déconnecté.
    socket.on('connect', () => {
      socket.emit('ticket:join', { ticketId: currentTicketId });
    });

    socket.on('comment:created', ({ ticketId, comment }) => {
      if (ticketId !== currentTicketId) return;
      if (document.getElementById(`comment-${comment.id}`)) return; // déjà affiché
      appendComment(comment);
    });

    socket.on('ticket:updated', async ({ ticket }) => {
      if (ticket.id !== currentTicketId) return;
      document.getElementById('ticket-status').replaceWith(
        Object.assign(statusBadge(ticket.status), { id: 'ticket-status' }),
      );
      document.getElementById('ticket-assignee').textContent = ticket.assignee?.email ?? 'Non assigné';
      document.getElementById('ticket-updated').textContent = formatDate(ticket.updatedAt);

      // Un ticket fermé ne se commente plus : on retire le formulaire
      if (ticket.status === 'FERME') {
        document.getElementById('comment-form')?.replaceWith(
          el('p', { className: 'muted', textContent: 'Ticket fermé : les commentaires sont désactivés.' }),
        );
      }

      // Les boutons possibles ont changé : on redemande au serveur le morceau de page à jour.
      // (C'est le serveur qui décide des droits ; ce HTML est généré et échappé par EJS.)
      const response = await fetch(`/tickets/${currentTicketId}/actions`);
      if (response.ok) document.getElementById('ticket-actions').innerHTML = await response.text();
    });
  }

  function appendComment(comment) {
    const item = el('li', { id: `comment-${comment.id}`, className: 'comment comment-new' }, [
      el('div', { className: 'comment-meta' }, [
        el('strong', { textContent: comment.author.email }),
        el('span', {
          className: `badge role-${comment.author.role}`,
          textContent: ROLE_LABELS[comment.author.role],
        }),
        el('span', { className: 'muted', textContent: formatDate(comment.createdAt) }),
      ]),
      el('p', { textContent: comment.content }),
    ]);
    document.getElementById('comments').append(item);
    document.getElementById('no-comments').hidden = true;
    const counter = document.getElementById('comment-count');
    counter.textContent = Number(counter.textContent) + 1;
  }

  // ---------------------------------------------------------------------------
  // 3. Liste des tickets : nouvelles lignes, statuts et compteurs en direct
  // ---------------------------------------------------------------------------
  if (page === 'ticket-list') {
    const tbody = document.getElementById('tickets-body');
    const filter = tbody.dataset.filter; // filtre de statut actif ('' = tous)
    const staff = tbody.dataset.staff === 'true';
    const matchesFilter = (ticket) => !filter || ticket.status === filter;
    const findRow = (ticketId) => tbody.querySelector(`tr[data-ticket-id="${ticketId}"]`);

    socket.on('ticket:created', ({ ticket }) => {
      if (!matchesFilter(ticket) || findRow(ticket.id)) return;
      addRow(ticket);
    });

    socket.on('ticket:updated', ({ ticket }) => {
      const row = findRow(ticket.id);
      if (!row) {
        // Le ticket entre dans le filtre (ex : filtre "Résolu" et il vient d'être résolu)
        if (matchesFilter(ticket)) addRow(ticket);
        return;
      }
      if (!matchesFilter(ticket)) {
        row.remove(); // il ne correspond plus au filtre
        updateEmptyMessage();
        return;
      }
      row.querySelector('[data-cell="status"]').replaceChildren(statusBadge(ticket.status));
      row.querySelector('[data-cell="assignee"]').textContent = ticket.assignee?.email ?? '—';
      row.dataset.assigned = ticket.assigneeId ? '1' : '0';
      highlight(row);
      sortRows();
    });

    socket.on('comment:created', ({ ticketId }) => {
      const row = findRow(ticketId);
      if (!row) return;
      const cell = row.querySelector('[data-cell="comments"]');
      cell.textContent = Number(cell.textContent) + 1;
      highlight(row);
    });

    function addRow(ticket) {
      const cells = [
        el('td', { textContent: `#${ticket.id}` }),
        el('td', {}, [el('a', { href: `/tickets/${ticket.id}`, textContent: ticket.title })]),
        el('td', {}, [
          el('span', {
            className: `badge priority-${ticket.priority}`,
            textContent: PRIORITY_LABELS[ticket.priority],
          }),
        ]),
        cell('status', [statusBadge(ticket.status)]),
        ...(staff ? [el('td', { textContent: ticket.author.email })] : []),
        cell('assignee', ticket.assignee?.email ?? '—'),
        cell('comments', String(ticket.commentCount)),
        el('td', { textContent: formatDate(ticket.createdAt) }),
      ];
      const row = el('tr', {}, cells);
      row.dataset.ticketId = ticket.id;
      row.dataset.assigned = ticket.assigneeId ? '1' : '0';
      row.dataset.priority = ticket.priority;
      row.dataset.created = new Date(ticket.createdAt).getTime();
      tbody.append(row);
      highlight(row);
      sortRows();
      updateEmptyMessage();
    }

    function cell(name, content) {
      const td = el('td', {}, Array.isArray(content) ? content : [content]);
      td.dataset.cell = name;
      return td;
    }

    // Même ordre que le serveur : utilisateurs → plus récents d'abord ;
    // techniciens → non assignés, puis priorité, puis plus anciens d'abord.
    function sortRows() {
      const rows = [...tbody.rows];
      rows.sort((a, b) => {
        if (!staff) return b.dataset.created - a.dataset.created;
        if (a.dataset.assigned !== b.dataset.assigned) return a.dataset.assigned - b.dataset.assigned;
        const byPriority = PRIORITY_RANK[a.dataset.priority] - PRIORITY_RANK[b.dataset.priority];
        return byPriority || a.dataset.created - b.dataset.created;
      });
      tbody.append(...rows); // append() déplace les lignes existantes dans le nouvel ordre
    }

    function updateEmptyMessage() {
      document.getElementById('empty-list').hidden = tbody.rows.length > 0;
    }
  }

  function highlight(row) {
    row.classList.remove('row-flash');
    void row.offsetWidth; // relance l'animation CSS
    row.classList.add('row-flash');
  }
})();
