# TP3 — Exercice 4 : rôles, achats et session

1. **Rôles et connexion** — Chaque utilisateur a le rôle `client` ou `employe`. Le JWT contient le rôle ; la réponse de connexion renvoie le profil et Redux conserve le rôle.

2. **Protection des routes** — `requireRole("employe")` protège l’ajout, la modification et la suppression des bouquets. Réponse **401** sans authentification ; **403** si l’utilisateur est authentifié mais n’a pas le rôle requis.

3. **Boutons employés** — React affiche les actions de gestion uniquement si `utilisateur.role === "employe"`. Ce contrôle ne sécurise pas l’API : un client peut envoyer une requête directement ; le serveur doit alors répondre **403** (ou **401** sans session).

4. **Historique des achats** — `GET /api/user/achats` renvoie les achats du compte authentifié et calcule chaque total côté serveur. Un utilisateur ne peut pas consulter l’historique d’un autre : le compte est déterminé par la session, pas par un identifiant fourni par le client.

5. **Session persistante** — Le serveur place le JWT dans un cookie `httpOnly` valable une heure, l’efface au logout, et `/api/user/me` réhydrate Redux au chargement. Le front doit utiliser `fetch` avec `credentials: "include"` et le CORS doit autoriser l’origine du front avec `credentials: true` ; `httpOnly` empêche JavaScript de lire et voler le cookie, notamment en cas de XSS.
