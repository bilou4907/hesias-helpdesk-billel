// Données de démo : un compte de chaque rôle, des tickets et des commentaires
// Lancement : npx prisma db seed
import bcrypt from 'bcryptjs';
import { prisma } from '../src/prisma.js';

// 1. On vide la base (les commentaires d'abord, à cause des clés étrangères)
await prisma.comment.deleteMany();
await prisma.ticket.deleteMany();
await prisma.user.deleteMany();

// 2. Les comptes (mots de passe hachés avec bcrypt)
const admin = await prisma.user.create({
  data: { email: 'admin@hesias.fr', password: await bcrypt.hash('admin1234', 10), role: 'ADMIN' },
});
const tech = await prisma.user.create({
  data: { email: 'tech@hesias.fr', password: await bcrypt.hash('tech1234', 10), role: 'TECH' },
});
const user = await prisma.user.create({
  data: { email: 'user@hesias.fr', password: await bcrypt.hash('user1234', 10) }, // rôle USER par défaut
});

// 3. Les tickets
const imprimante = await prisma.ticket.create({
  data: {
    title: "L'imprimante ne marche plus",
    description: "L'imprimante du 1er étage affiche une erreur et n'imprime plus rien.",
    priority: 'NORMALE',
    authorId: user.id,
  },
});

const wifi = await prisma.ticket.create({
  data: {
    title: 'Wi-Fi de la salle Saint-Nectaire',
    description: 'Le Wi-Fi coupe toutes les dix minutes pendant les cours.',
    priority: 'HAUTE',
    status: 'EN_COURS',
    authorId: user.id,
    assigneeId: tech.id,
  },
});

const microsoft = await prisma.ticket.create({
  data: {
    title: 'Impossible de me connecter à mon compte Microsoft',
    description: 'Mon mot de passe est refusé depuis ce matin.',
    priority: 'HAUTE',
    status: 'RESOLU',
    authorId: user.id,
    assigneeId: tech.id,
  },
});

await prisma.ticket.create({
  data: {
    title: 'Souris cassée',
    description: 'La souris du poste 12 ne fonctionne plus.',
    priority: 'BASSE',
    status: 'FERME',
    authorId: user.id,
    assigneeId: admin.id,
  },
});

// 4. Quelques commentaires
await prisma.comment.createMany({
  data: [
    { ticketId: wifi.id, authorId: tech.id, content: "Je regarde la borne Wi-Fi de la salle aujourd'hui." },
    { ticketId: wifi.id, authorId: user.id, content: 'Merci ! Ça coupe encore ce matin.' },
    { ticketId: microsoft.id, authorId: tech.id, content: 'Mot de passe réinitialisé, vous pouvez réessayer.' },
    { ticketId: imprimante.id, authorId: user.id, content: "J'ai déjà essayé de l'éteindre et de la rallumer." },
  ],
});

console.log('Seed terminé : 3 comptes, 4 tickets, 4 commentaires');
await prisma.$disconnect();
