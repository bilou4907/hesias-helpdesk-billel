// Toutes les règles métier sur les tickets, au même endroit.
// Ce sont des fonctions "pures" : elles ne touchent pas à la base, elles reçoivent
// l'utilisateur connecté et le ticket, et lancent une erreur HTTP si l'action est interdite.
// Les services les appellent AVANT chaque modification : les règles sont donc vérifiées
// côté serveur, aussi bien pour les pages web que pour l'API et les sockets.
import { conflict, forbidden } from '../lib/errors.js';

// Technicien ou admin : l'admin peut tout ce que fait un technicien
export function isStaff(user) {
  return user.role === 'TECH' || user.role === 'ADMIN';
}

export function isAuthor(user, ticket) {
  return ticket.authorId === user.id;
}

// Règle : un utilisateur ne voit que ses propres tickets ; les techniciens voient tout.
export function canView(user, ticket) {
  return isStaff(user) || isAuthor(user, ticket);
}

export function assertCanView(user, ticket) {
  if (!canView(user, ticket)) throw forbidden("Vous n'avez pas accès à ce ticket.");
}

// Règles : seuls l'auteur et les techniciens commentent, et un ticket fermé ne se commente plus.
export function assertCanComment(user, ticket) {
  assertCanView(user, ticket);
  if (ticket.status === 'FERME') {
    throw conflict('Ce ticket est fermé : il ne peut plus être commenté.');
  }
}

// Règles de la prise en charge (OUVERT → EN_COURS, le ticket est assigné au technicien) :
// - seuls les techniciens et l'admin prennent un ticket ;
// - un ticket résolu ou fermé ne se prend plus ;
// - un ticket assigné à un autre technicien ne se reprend pas, sauf par l'admin.
export function assertCanTake(user, ticket) {
  if (!isStaff(user)) {
    throw forbidden('Seuls les techniciens peuvent prendre un ticket en charge.');
  }
  if (ticket.status === 'RESOLU' || ticket.status === 'FERME') {
    throw conflict('Ce ticket est déjà résolu ou fermé.');
  }
  if (ticket.assigneeId === user.id && ticket.status === 'EN_COURS') {
    throw conflict('Ce ticket vous est déjà assigné.');
  }
  const assignedToSomeoneElse = ticket.assigneeId !== null && ticket.assigneeId !== user.id;
  if (assignedToSomeoneElse && user.role !== 'ADMIN') {
    throw conflict('Ce ticket est déjà pris en charge par un autre technicien.');
  }
}

// Changements de statut possibles pour un technicien (le passage EN_COURS se fait par la prise en charge).
// Cycle de vie : OUVERT → EN_COURS → RESOLU → FERME, et RESOLU → OUVERT par l'auteur.
const STAFF_TRANSITIONS = {
  OUVERT: [],
  EN_COURS: ['RESOLU'],
  RESOLU: ['FERME'],
  FERME: [],
};

export function assertCanChangeStatus(user, ticket, newStatus) {
  // Règle : un ticket fermé ne change plus de statut (et ne se rouvre donc pas)
  if (ticket.status === 'FERME') {
    throw conflict('Un ticket fermé ne change plus de statut.');
  }
  if (newStatus === ticket.status) {
    throw conflict(`Le ticket est déjà au statut ${newStatus}.`);
  }

  // Règle : seul l'auteur rouvre un ticket, et seulement s'il est résolu
  if (newStatus === 'OUVERT') {
    if (!isAuthor(user, ticket)) throw forbidden("Seul l'auteur du ticket peut le rouvrir.");
    if (ticket.status !== 'RESOLU') throw conflict('Seul un ticket résolu peut être rouvert.');
    return;
  }

  // Règle : seuls les techniciens et l'admin changent un statut
  if (!isStaff(user)) {
    throw forbidden("Seuls les techniciens peuvent changer le statut d'un ticket.");
  }
  if (newStatus === 'EN_COURS') {
    throw conflict('Pour passer un ticket EN_COURS, un technicien doit le prendre en charge.');
  }
  if (!STAFF_TRANSITIONS[ticket.status].includes(newStatus)) {
    throw conflict(`Changement de statut impossible : ${ticket.status} → ${newStatus}.`);
  }
}

// Ce que l'utilisateur a le droit de faire sur ce ticket, pour afficher les bons boutons.
// On réutilise les mêmes règles : la vue et le serveur ne peuvent pas être en désaccord.
// (Cacher un bouton ne protège rien : le serveur revérifie chaque action.)
export function getAvailableActions(user, ticket) {
  return {
    canTake: passes(() => assertCanTake(user, ticket)),
    canComment: passes(() => assertCanComment(user, ticket)),
    canReopen: passes(() => assertCanChangeStatus(user, ticket, 'OUVERT')),
    nextStatuses: ['RESOLU', 'FERME'].filter((status) =>
      passes(() => assertCanChangeStatus(user, ticket, status)),
    ),
  };
}

function passes(check) {
  try {
    check();
    return true;
  } catch {
    return false;
  }
}
