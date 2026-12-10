// Le temps réel côté navigateur.
// io() se connecte au serveur : le cookie avec le JWT est envoyé tout seul, le serveur le vérifie.
const socket = io();

// Le minuteur qui cache le bandeau (null tant qu'aucun message n'est affiché)
let notifTimer = null;

// Affiche un message dans le bandeau jaune en haut de la page.
// Le bandeau disparaît tout seul 6 secondes après le dernier message.
function showNotif(text) {
  const notif = document.getElementById('notif');
  notif.textContent = text;
  notif.style.display = 'block';

  // Si un message est déjà affiché, on annule son minuteur : on repart à 6 secondes
  clearTimeout(notifTimer);
  notifTimer = setTimeout(() => {
    notif.style.display = 'none';
  }, 6000);
}

// Écrit le statut dans un élément et change sa couleur de fond (classes statut-XXX dans header.ejs).
// classList garde les autres classes, comme "status" dont on se sert plus bas.
function showStatus(element, status) {
  element.textContent = status;
  element.classList.remove('statut-OUVERT', 'statut-EN_COURS', 'statut-RESOLU', 'statut-FERME');
  element.classList.add(`statut-${status}`);
}

// 1) Un nouveau ticket est créé (reçu seulement par les techniciens et admins)
socket.on('ticket:new', (ticket) => {
  showNotif(`Nouveau ticket n°${ticket.id} : ${ticket.title}`);

  const tbody = document.getElementById('tickets');
  if (!tbody) return; // on n'est pas sur la page de la liste

  // Si la liste est filtrée sur un autre statut, on ne l'ajoute pas
  const filter = new URLSearchParams(location.search).get('status');
  if (filter && filter !== ticket.status) return;

  // On crée la ligne du tableau. textContent (et pas innerHTML) : un titre ne peut pas injecter de HTML
  const tr = document.createElement('tr');
  tr.id = `ticket-${ticket.id}`;
  tr.innerHTML =
    '<td></td><td><a></a></td><td></td><td class="status"></td><td></td><td class="assignee">-</td><td class="count">0</td><td></td>';
  tr.children[0].textContent = ticket.id;
  tr.children[1].firstChild.textContent = ticket.title;
  tr.children[1].firstChild.href = `/tickets/${ticket.id}`;
  tr.children[2].textContent = ticket.priority;
  showStatus(tr.children[3], ticket.status);
  tr.children[4].textContent = ticket.author.email;
  // La date arrive en texte (le message est envoyé en JSON) : on la retransforme en Date
  tr.children[7].textContent = new Date(ticket.createdAt).toLocaleDateString('fr-FR');
  tbody.prepend(tr); // en haut de la liste : il n'est assigné à personne
});

// 2) Un ticket change de statut ou de technicien (reçu par son auteur et les techniciens)
socket.on('ticket:updated', (ticket) => {
  showNotif(`Le ticket n°${ticket.id} « ${ticket.title} » est maintenant ${ticket.status}`);
  const assignee = ticket.assignee ? ticket.assignee.email : '-';

  // Sur la page de la liste : on met à jour la ligne
  const row = document.getElementById(`ticket-${ticket.id}`);
  if (row) {
    showStatus(row.querySelector('.status'), ticket.status);
    row.querySelector('.assignee').textContent = assignee;
  }

  // Sur la page du ticket : on met à jour le statut et le technicien
  const comments = document.getElementById('comments');
  if (comments && Number(comments.dataset.ticketId) === ticket.id) {
    showStatus(document.getElementById('status'), ticket.status);
    document.getElementById('assignee').textContent = assignee;
  }
});

// 3) Un nouveau commentaire (reçu par l'auteur du ticket et les techniciens)
socket.on('comment:new', (comment) => {
  // Sur la page de la liste : on augmente le nombre de commentaires
  const count = document.querySelector(`#ticket-${comment.ticketId} .count`);
  if (count) count.textContent = Number(count.textContent) + 1;

  // Sur la page du ticket : on ajoute le commentaire en bas du fil
  const comments = document.getElementById('comments');
  if (comments && Number(comments.dataset.ticketId) === comment.ticketId) {
    const li = document.createElement('li');
    const author = document.createElement('b');
    author.textContent = comment.author.email;
    const date = new Date(comment.createdAt).toLocaleString('fr-FR');
    li.append(author, ` (${date}) : ${comment.content}`);
    comments.append(li);
  } else {
    showNotif(`Nouveau commentaire sur le ticket n°${comment.ticketId}`);
  }
});
