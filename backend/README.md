# Backend

Lancez l'API depuis ce dossier avec `npm start`. En développement, une clé JWT
temporaire est générée si `JWT_SECRET` n'est pas défini ; les jetons ne seront
donc plus valides après un redémarrage du serveur.

Pour conserver une clé entre les redémarrages, définissez `JWT_SECRET` avant le
lancement. Cette variable est obligatoire lorsque `NODE_ENV=production`.

Le champ « login » du formulaire correspond actuellement au nom complet du
compte, car le modèle utilisateur ne stocke pas d'identifiant distinct.

Les données de démonstration incluent `Employé Démo` et `Client Démo`
(mot de passe `tp2-demo`). Seuls les comptes `employe` peuvent créer,
modifier ou supprimer un bouquet ; ces routes renvoient `401` sans session
valide et `403` si le rôle ne convient pas.

`POST /api/user` ouvre une session : le JWT (valable une heure) est transmis
dans un cookie `jwt` httpOnly et la réponse JSON contient l'utilisateur et son
rôle, pas le jeton. `GET /api/user/me` réhydrate cette session après un
rafraîchissement et `GET /api/user/achats` renvoie les achats du compte
authentifié. Le serveur accepte également un JWT Bearer pour les clients API.

En développement, l'API autorise par défaut l'origine `http://localhost:3000`
avec les credentials CORS. Pour une autre origine, définissez
`FRONTEND_ORIGIN`. Le front-end doit utiliser `fetch` avec
`credentials: "include"`. En production, HTTPS est nécessaire afin que le
cookie soit marqué `Secure`.
