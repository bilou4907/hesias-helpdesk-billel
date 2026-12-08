// Données de démonstration : un compte de chaque rôle, des tickets et des commentaires.
// Lancement : npx prisma db seed (la commande est déclarée dans prisma.config.js)
// Attention : le seed vide la base avant de la remplir.
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';

const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000);

async function createUser(email, password, role) {
  return prisma.user.create({
    data: { email, password: await hashPassword(password), role, createdAt: hoursAgo(24 * 30) },
  });
}

async function createTicket({ comments = [], ageInHours, ...data }) {
  const createdAt = hoursAgo(ageInHours);
  const ticket = await prisma.ticket.create({ data: { ...data, createdAt, updatedAt: createdAt } });

  // Chaque commentaire arrive un peu après le précédent
  for (const [index, comment] of comments.entries()) {
    await prisma.comment.create({
      data: {
        content: comment.content,
        authorId: comment.authorId,
        ticketId: ticket.id,
        createdAt: new Date(createdAt.getTime() + (index + 1) * 20 * 60 * 1000),
      },
    });
  }
  return ticket;
}

async function main() {
  // 1. On vide la base (les enfants avant les parents, à cause des clés étrangères)
  await prisma.comment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.user.deleteMany();
  // Les identifiants repartent de 1 (compteurs AUTOINCREMENT de SQLite)
  await prisma.$executeRaw`DELETE FROM sqlite_sequence`;

  // 2. Les comptes (mots de passe hachés avec Argon2id, comme à l'inscription)
  const admin = await createUser('admin@hesias.fr', 'Admin2026!', 'ADMIN');
  const tech = await createUser('tech@hesias.fr', 'Tech2026!', 'TECH');
  const tech2 = await createUser('tech2@hesias.fr', 'Tech2026!', 'TECH');
  const alice = await createUser('etudiant@hesias.fr', 'Etudiant2026!', 'USER');
  const bob = await createUser('etudiant2@hesias.fr', 'Etudiant2026!', 'USER');

  // 3. Les tickets, dans tous les statuts
  await createTicket({
    title: "L'imprimante du 1er étage ne marche plus",
    description: "L'imprimante affiche « Erreur 49 » et n'imprime plus rien depuis ce matin.\nJ'ai essayé de l'éteindre et de la rallumer, sans succès.",
    priority: 'HAUTE',
    status: 'OUVERT',
    authorId: alice.id,
    ageInHours: 3,
  });

  await createTicket({
    title: 'Le Wi-Fi coupe toutes les dix minutes en salle Saint-Nectaire',
    description: 'Pendant les cours, le Wi-Fi « HESIAS-Etudiants » se déconnecte environ toutes les dix minutes. Tous les étudiants de la salle sont touchés.',
    priority: 'HAUTE',
    status: 'EN_COURS',
    authorId: bob.id,
    assigneeId: tech.id,
    ageInHours: 26,
    comments: [
      { authorId: tech.id, content: 'Je passe en salle Saint-Nectaire cet après-midi pour vérifier la borne Wi-Fi.' },
      { authorId: bob.id, content: 'Merci ! Ça a encore coupé pendant le cours de 10h.' },
    ],
  });

  await createTicket({
    title: "Impossible de me connecter à mon compte Microsoft",
    description: "Quand je me connecte à Teams avec mon adresse étudiante, j'ai le message « Votre compte a été verrouillé ».",
    priority: 'NORMALE',
    status: 'RESOLU',
    authorId: alice.id,
    assigneeId: tech2.id,
    ageInHours: 50,
    comments: [
      { authorId: tech2.id, content: 'Votre compte était verrouillé après trop de tentatives. Je viens de le débloquer, pouvez-vous réessayer ?' },
      { authorId: alice.id, content: 'Ça marche, merci beaucoup !' },
    ],
  });

  await createTicket({
    title: 'Vidéoprojecteur de la salle Volvic : pas de signal HDMI',
    description: 'Le vidéoprojecteur ne détecte pas le PC branché en HDMI.',
    priority: 'NORMALE',
    status: 'FERME',
    authorId: bob.id,
    assigneeId: tech.id,
    ageInHours: 24 * 5,
    comments: [{ authorId: tech.id, content: 'Le câble HDMI était abîmé : il a été remplacé.' }],
  });

  await createTicket({
    title: "Badge d'accès refusé au bâtiment B",
    description: "Mon badge est refusé à l'entrée du bâtiment B depuis lundi, alors qu'il fonctionne au bâtiment A.",
    priority: 'NORMALE',
    status: 'OUVERT',
    authorId: bob.id,
    ageInHours: 1,
  });

  await createTicket({
    title: 'Installer Visual Studio Code sur le poste 12',
    description: "Pour le cours de développement, il faudrait VS Code sur le poste 12 de la salle informatique.",
    priority: 'BASSE',
    status: 'OUVERT',
    authorId: alice.id,
    ageInHours: 0.5,
  });

  console.log(`Seed terminé : 5 comptes (dont l'admin ${admin.email}), 6 tickets, 5 commentaires.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
