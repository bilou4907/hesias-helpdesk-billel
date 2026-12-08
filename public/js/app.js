// Petits comportements communs à toutes les pages.
// Ce code est dans un fichier à part car la Content-Security-Policy (helmet) interdit le JavaScript
// écrit directement dans le HTML (onclick="...", <script>...</script>) : c'est une protection contre le XSS.

// Formulaires avec data-confirm="..." : on demande une confirmation avant l'envoi
document.addEventListener('submit', (event) => {
  const message = event.target.dataset?.confirm;
  if (message && !window.confirm(message)) event.preventDefault();
});

// Liens "Retour" : reviennent à la page précédente quand il y en a une
for (const link of document.querySelectorAll('[data-back]')) {
  link.addEventListener('click', (event) => {
    if (window.history.length > 1) {
      event.preventDefault();
      window.history.back();
    }
  });
}
