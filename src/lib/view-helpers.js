// Petites aides pour l'affichage dans les vues EJS.

// Libellés français des valeurs stockées en base
export const labels = {
  status: { OUVERT: 'Ouvert', EN_COURS: 'En cours', RESOLU: 'Résolu', FERME: 'Fermé' },
  priority: { BASSE: 'Basse', NORMALE: 'Normale', HAUTE: 'Haute' },
  role: { USER: 'Utilisateur', TECH: 'Technicien', ADMIN: 'Admin' },
};

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
});

export function formatDate(date) {
  return dateFormatter.format(new Date(date));
}
