# Hesias Helpdesk (version simple)

Un outil de support : chacun ouvre un ticket, un technicien le prend en charge, et ils échangent dans le ticket jusqu'à ce que le problème soit réglé. Les changements s'affichent en direct.

Stack : Node.js 24 (modules ES), Express 5 + EJS + API JSON, Prisma 7 + SQLite, Zod, Socket.IO.

## Lancer le projet

Prérequis : **Node.js 24 ou plus** (vérifier avec `node -v`).

```bash
# 1. Installer les dépendances
npm install

# 2. Créer le fichier .env à partir du modèle
cp .env.example .env              # Windows PowerShell : Copy-Item .env.example .env

# 3. Générer un secret, puis le coller dans .env après JWT_SECRET=
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"

# 4. Créer la base : client Prisma + migrations + données de démo
npm run setup

# 5. Démarrer le serveur
npm run dev
```

Puis ouvrir http://localhost:3000

## Comptes de démo

| Rôle | Email | Mot de passe |
|---|---|---|
| Admin | admin@hesias.fr | admin1234 |
| Technicien | tech@hesias.fr | tech1234 |
| Utilisateur | user@hesias.fr | user1234 |

Le seed crée aussi 4 tickets (un dans chaque statut) et quelques commentaires. Pour le remettre à zéro : `npx prisma db seed`.

**Pour voir le temps réel :** ouvrir un navigateur normal et une fenêtre privée. Se connecter en `user@hesias.fr` d'un côté, en `tech@hesias.fr` de l'autre, puis créer un ticket, le prendre, le commenter...

## Organisation du code

```
prisma/
  schema.prisma       les modèles User, Ticket, Comment
  migrations/         la migration qui crée les tables
  seed.js             les données de démo
src/
  server.js           point d'entrée : Express, middlewares, routes, Socket.IO
  prisma.js           le client Prisma (connexion à SQLite)
  schemas.js          les schémas Zod (validation de toutes les entrées)
  middlewares.js      lecture du JWT, requireLogin, requireRole, rate-limit
  errors.js           la classe HttpError et le middleware d'erreur
  tickets.js          service des tickets : toutes les règles métier
  users.js            service des comptes : inscription, connexion, admin
  socket.js           le temps réel (vérification du JWT, rooms, envois)
  routes/pages.js     les pages EJS
  routes/api.js       l'API JSON
views/                les pages EJS
public/client.js      le temps réel côté navigateur
```

Le chemin d'une requête : **route** (lit et valide les données avec Zod) → **service** (vérifie les règles et parle à la base avec Prisma) → réponse (page EJS ou JSON). Si quelque chose échoue, l'erreur part dans le **middleware d'erreur** qui choisit le code HTTP.

## Les règles métier (toutes dans `src/tickets.js`)

| Règle | Fonction |
|---|---|
| Un utilisateur ne voit et ne commente que ses tickets | `getTicket` (utilisée aussi par `addComment`) |
| Seuls les techniciens et l'admin changent un statut ou prennent un ticket | `changeStatus`, `takeTicket` |
| Le cycle de vie OUVERT → EN_COURS → RESOLU → FERME | l'objet `TRANSITIONS` dans `changeStatus` |
| Un ticket fermé ne se commente plus et ne change plus | `addComment`, `changeStatus` |
| Seul l'auteur rouvre un ticket résolu | `changeStatus` |
| Un ticket pris ne se reprend pas, sauf par l'admin | `takeTicket` |

## L'API JSON

On se connecte d'abord avec le formulaire `/login` : le JWT est rangé dans un cookie `httpOnly`, envoyé ensuite avec chaque requête.

| Route | Rôle | Codes |
|---|---|---|
| `GET /api/tickets?status=OUVERT` | mes tickets, ou tous pour un technicien | 200, 400, 401 |
| `GET /api/tickets/:id` | un ticket et ses commentaires | 200, 403, 404 |
| `POST /api/tickets` | ouvrir un ticket | 201, 400 |
| `PATCH /api/tickets/:id` | `{"status":"RESOLU"}` ou `{"assignToMe":true}` | 200, 400, 403, 409 |
| `POST /api/tickets/:id/comments` | commenter | 201, 400, 403, 409 |

Exemple avec curl :

```bash
curl -c cookies.txt -d "email=tech@hesias.fr&password=tech1234" http://localhost:3000/login
curl -b cookies.txt http://localhost:3000/api/tickets
curl -b cookies.txt -X PATCH -H "Content-Type: application/json" -d '{"assignToMe":true}' http://localhost:3000/api/tickets/1
```

Les erreurs sont toujours en JSON : `{ "error": "message" }`.

## La sécurité

- Mots de passe hachés avec **bcrypt**. Le hash n'est jamais renvoyé : `omit` dans `src/prisma.js`.
- JWT signé avec le secret du `.env`, rangé dans un cookie **httpOnly** et vérifié à chaque requête (`loadUser`) et à chaque connexion de socket (`socket.js`).
- **Zod** valide tout ce qui arrive : formulaires, JSON, paramètres d'URL.
- **Rate-limit** sur `/login` et `/register` : 10 essais par 15 minutes.
- En cas d'erreur imprévue, le client reçoit seulement « Erreur serveur », sans détail.
- `.env`, la base et `node_modules` ne sont pas dans le dépôt (`.gitignore`).

## Dépannage

**Node.js trop ancien.** `node -v` doit afficher `v24` ou plus. Sinon, installer Node.js 24, supprimer le dossier `node_modules`, puis relancer `npm install`.

**Au démarrage : « JWT_SECRET manquant dans le fichier .env ».** Le serveur s'arrête tout de suite : le fichier `.env` n'existe pas ou la ligne `JWT_SECRET=` est vide. Refaire les étapes 2 et 3 de « Lancer le projet », et lancer les commandes depuis le dossier du projet (là où se trouve `.env`).

**Port 3000 déjà utilisé (erreur `EADDRINUSE`).** Un autre programme occupe le port, souvent un serveur oublié dans un autre terminal. Changer la ligne `PORT=` dans `.env` (par exemple `PORT=3001`), redémarrer le serveur, puis ouvrir http://localhost:3001.

**Remettre les données de démo à zéro.** Lancer `npx prisma db seed`. Le seed vide d'abord la base, puis la remplit : les comptes et tickets créés à la main sont donc effacés.

**Message « Trop de tentatives, réessayez dans 15 minutes. »** Le rate-limit bloque après 10 essais en 15 minutes, `/login` et `/register` comptés ensemble. Attendre 15 minutes, ou redémarrer le serveur (`Ctrl + C` puis `npm run dev`) : le compteur est gardé en mémoire, il repart donc à zéro.
