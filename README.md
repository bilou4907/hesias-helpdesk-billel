# Hesias Helpdesk

Outil de support pour l'école : chacun ouvre un ticket d'incident, un technicien le prend en charge, et ils échangent dans le ticket jusqu'à ce que le problème soit réglé. Les changements de statut, les nouveaux commentaires et les nouveaux tickets s'affichent **en direct**, sans recharger la page.

Projet d'examen 4NOD. Stack imposée : Node.js 24 (modules ES), Express 5 + EJS + API JSON, Prisma 7 + SQLite, Zod, Socket.IO.

---

## Lancer le projet

**Prérequis :** Node.js **24 ou plus** (`node -v` pour vérifier).

```bash
# 1. Installer les dépendances
npm install

# 2. Créer le fichier .env à partir du modèle
cp .env.example .env            # Windows (PowerShell) : Copy-Item .env.example .env

# 3. Générer un secret JWT et le coller dans .env (ligne JWT_SECRET=)
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"

# 4. Créer la base : client Prisma + migrations + données de démo
npm run setup

# 5. Démarrer (redémarre tout seul quand un fichier change)
npm run dev
```

Puis ouvrir **http://localhost:3000**.

> Sans `JWT_SECRET` (ou s'il fait moins de 32 caractères), l'application refuse de démarrer et indique quelle variable corriger.

## Comptes de démo

Créés par le seed (`npm run setup` ou `npm run db:seed`) :

| Rôle | Email | Mot de passe |
|---|---|---|
| Admin | `admin@hesias.fr` | `Admin2026!` |
| Technicien | `tech@hesias.fr` | `Tech2026!` |
| Technicien | `tech2@hesias.fr` | `Tech2026!` |
| Utilisateur | `etudiant@hesias.fr` | `Etudiant2026!` |
| Utilisateur | `etudiant2@hesias.fr` | `Etudiant2026!` |

Le seed crée aussi 6 tickets (un dans chaque statut) et quelques commentaires.

**Pour voir le temps réel :** ouvrir deux navigateurs (ou une fenêtre privée), se connecter en `etudiant@hesias.fr` d'un côté et en `tech@hesias.fr` de l'autre, puis créer un ticket, le prendre en charge, le commenter...

## Scripts npm

| Commande | Rôle |
|---|---|
| `npm run dev` | Démarre le serveur en mode développement (`node --watch`) |
| `npm start` | Démarre le serveur |
| `npm run setup` | `prisma generate` + `prisma migrate deploy` + `prisma db seed` |
| `npm run db:migrate` | Applique les migrations |
| `npm run db:seed` | Vide la base et recharge les données de démo |
| `npm run db:reset` | Supprime la base, rejoue les migrations et le seed |

---

## Organisation du code

```
prisma/
  schema.prisma          Modèles User, Ticket, Comment et enums
  migrations/            Migrations SQL générées par Prisma
  seed.js                Données de démo
prisma.config.js         Config de la CLI Prisma 7 (URL de la base, commande de seed)
src/
  server.js              Point d'entrée : serveur HTTP + Express + Socket.IO
  app.js                 Application Express : ordre des middlewares et des routes
  config/env.js          Lecture et validation (Zod) des variables d'environnement
  lib/                   Outils partagés : client Prisma, JWT, hachage, erreurs HTTP, Zod en français
  middlewares/           authenticate / requireAuth / requireRole, validate (Zod), rate-limit, erreurs
  schemas/               Schémas Zod de toutes les données qui arrivent
  policies/              Règles métier des tickets (qui a le droit de faire quoi)
  services/              Logique métier et accès à la base (utilisés par le web ET l'API)
  realtime/              Socket.IO : authentification des sockets, rooms, événements
  routes/web/            Pages EJS (formulaires)
  routes/api/            API JSON
views/                   Templates EJS
public/                  CSS et JavaScript du navigateur
```

**Chemin d'une requête** (exemple : un technicien prend un ticket via l'API)

`PATCH /api/tickets/7` → `helmet` → `cookieParser` → `authenticate` (vérifie le JWT, charge l'utilisateur) → `express.json` → `requireAuth` → `validate` (Zod : `id` et corps) → route → `ticketService.takeTicket` → `assertCanTake` (règles métier) → mise à jour Prisma → événement Socket.IO `ticket:updated` → réponse `200` en JSON. En cas d'erreur à n'importe quelle étape, le middleware d'erreur répond avec le bon code.

## Règles métier : où elles sont vérifiées

Toutes les règles sont dans `src/policies/ticket.policy.js` et appelées par les services, donc appliquées de la même façon pour les pages web, l'API et les sockets.

| Règle | Fonction |
|---|---|
| Un utilisateur ne voit et ne commente que ses tickets | `canView`, `assertCanView`, `assertCanComment` + filtre `authorId` dans `listTickets` |
| Seuls les techniciens et l'admin changent un statut ou assignent | `assertCanChangeStatus`, `assertCanTake` |
| Un ticket fermé ne se commente plus et ne change plus de statut | `assertCanComment`, `assertCanChangeStatus` |
| Seul l'auteur rouvre un ticket résolu ; un ticket fermé ne se rouvre pas | `assertCanChangeStatus` (cas `OUVERT`) |
| Un ticket assigné ne se reprend pas par un autre technicien, sauf par l'admin | `assertCanTake` |
| Cycle de vie OUVERT → EN_COURS → RESOLU → FERME | `STAFF_TRANSITIONS` + `takeTicket` |

## API JSON

Authentification par le même JWT que le site, dans un cookie `httpOnly`. On l'obtient avec `POST /api/auth/login` (le jeton n'est jamais renvoyé dans le corps de la réponse).

| Méthode et route | Rôle | Succès |
|---|---|---|
| `POST /api/auth/register` | Créer un compte (rôle USER) | `201` |
| `POST /api/auth/login` | Se connecter (dépose le cookie) | `200` |
| `POST /api/auth/logout` | Se déconnecter | `204` |
| `GET /api/auth/me` | L'utilisateur connecté | `200` |
| `GET /api/tickets?status=OUVERT` | Mes tickets, ou tous pour un technicien | `200` |
| `GET /api/tickets/:id` | Un ticket et ses commentaires | `200` |
| `POST /api/tickets` | Ouvrir un ticket `{ title, description, priority? }` | `201` + `Location` |
| `PATCH /api/tickets/:id` | `{ "status": "RESOLU" }` ou `{ "take": true }` | `200` |
| `POST /api/tickets/:id/comments` | Commenter `{ content }` | `201` |

**Codes d'erreur :** `400` données invalides · `401` pas connecté ou jeton invalide · `403` pas le droit · `404` introuvable · `409` action impossible dans l'état actuel du ticket (fermé, déjà pris...) · `429` trop de tentatives · `500` erreur serveur.

Les erreurs sont toujours en JSON :

```json
{ "error": { "status": 400, "message": "Données invalides.", "details": [{ "field": "title", "message": "Le titre doit contenir au moins 3 caractères." }] } }
```

Exemple avec curl :

```bash
curl -c cookies.txt -H "Content-Type: application/json" \
  -d '{"email":"tech@hesias.fr","password":"Tech2026!"}' http://localhost:3000/api/auth/login
curl -b cookies.txt http://localhost:3000/api/tickets?status=OUVERT
curl -b cookies.txt -X PATCH -H "Content-Type: application/json" -d '{"take":true}' http://localhost:3000/api/tickets/1
```

## Temps réel (Socket.IO)

Le socket est authentifié avec le même cookie JWT (vérifié à chaque connexion). Chaque socket rejoint des **rooms** :

| Room | Qui |
|---|---|
| `user:<id>` | tous les onglets d'un utilisateur |
| `staff` | techniciens et admins |
| `ticket:<id>` | les personnes sur la page du ticket (accès vérifié par `ticket:join`) |

| Événement | Envoyé à | Effet dans le navigateur |
|---|---|---|
| `ticket:created` | `staff` | Nouvelle ligne dans la liste des techniciens + notification |
| `ticket:updated` | `staff`, `user:<auteur>`, `ticket:<id>` | Statut et technicien mis à jour, boutons d'action rechargés, notification de l'auteur |
| `comment:created` | `staff`, `user:<auteur>`, `ticket:<id>` | Commentaire ajouté en direct, compteur mis à jour, notification de l'auteur |

## Sécurité

- Mots de passe hachés avec **Argon2id**. Le hash est exclu de toutes les requêtes Prisma par défaut (`omit` global) : il n'est lu qu'à la connexion.
- JWT signé en HS256 (algorithme imposé à la vérification), stocké dans un cookie `httpOnly`, `SameSite=Lax`, `Secure` en production.
- JWT vérifié à chaque requête HTTP et à chaque connexion de socket ; l'utilisateur est relu en base (un compte supprimé ou un rôle modifié est pris en compte immédiatement).
- Toutes les entrées validées par Zod : corps, paramètres d'URL, query string, événements socket et variables d'environnement. Les champs inconnus sont ignorés (impossible de s'inscrire avec `role: "ADMIN"`).
- Rate-limit sur la connexion et l'inscription : 10 échecs par IP toutes les 15 minutes.
- Aucune fuite : message générique pour les erreurs 500, pas de stack trace envoyée, erreurs Prisma journalisées sans leur contenu, même message que l'email existe ou non à la connexion.
- En-têtes de sécurité avec `helmet` (Content-Security-Policy : aucun JavaScript inline) ; textes échappés par EJS et insérés avec `textContent` côté navigateur (protection XSS).
- Secrets dans `.env` (non versionné), modèle dans `.env.example`.

## Bibliothèques ajoutées

| Bibliothèque | Pourquoi |
|---|---|
| `@prisma/adapter-better-sqlite3` | Prisma 7 se connecte à la base via un « driver adapter » : celui-ci pour SQLite |
| `jsonwebtoken` | Créer et vérifier les JWT |
| `argon2` | Hacher les mots de passe (Argon2id, recommandé par l'OWASP) |
| `cookie-parser` | Lire le cookie du JWT (requêtes HTTP et connexion des sockets) |
| `express-rate-limit` | Limiter les tentatives de connexion (brute-force) |
| `helmet` | En-têtes HTTP de sécurité |
| `dotenv` | Charger le fichier `.env` (aussi utilisé par `prisma.config.js`) |

Dans `package.json`, la section `overrides` force une version corrigée de `effect`, une dépendance interne de la CLI Prisma signalée par `npm audit` (faille ReDoS). Elle ne concerne que l'outil en ligne de commande, pas l'application.

## Choix techniques

- **Tri de la liste des techniciens en JavaScript** : SQLite stocke les enums comme du texte, un `ORDER BY priority` donnerait l'ordre alphabétique (BASSE, HAUTE, NORMALE). Chaque priorité reçoit un rang (`compareForStaff` dans `ticket.service.js`).
- **Mises à jour protégées contre les accès simultanés** : la modification d'un ticket ne s'applique que s'il n'a pas changé depuis sa lecture (`updateMany` avec le statut et le technicien lus). Si deux techniciens cliquent sur « Prendre » en même temps, le second reçoit un `409`.
- **403 pour le ticket d'un autre** : le ticket existe mais l'utilisateur n'a pas le droit de le voir. (Un `404` cacherait aussi son existence ; les deux choix se défendent.)
- **Réouverture** : le ticket rouvert garde son technicien, qui connaît déjà le problème et peut le reprendre.
- **Suppression d'un compte** : ses tickets et commentaires sont supprimés (`onDelete: Cascade`) ; les tickets qui lui étaient assignés redeviennent non assignés (`SetNull`), et ceux qui étaient EN_COURS repassent OUVERT pour qu'un autre technicien les prenne.
- **Client Prisma importé en `.ts`** : Prisma 7 génère le client en TypeScript ; Node 24 exécute ces fichiers directement (il retire les types), le reste du projet reste en JavaScript.
- **Formulaires HTML en POST** : un formulaire ne sait envoyer que GET et POST ; l'API, elle, utilise `PATCH` pour les modifications.
