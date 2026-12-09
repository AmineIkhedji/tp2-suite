# Backend

Lancez l'API depuis ce dossier avec `npm start`. En développement, une clé JWT
temporaire est générée si `JWT_SECRET` n'est pas défini ; les jetons ne seront
donc plus valides après un redémarrage du serveur.

Pour conserver une clé entre les redémarrages, définissez `JWT_SECRET` avant le
lancement. Cette variable est obligatoire lorsque `NODE_ENV=production`.

Le champ « login » du formulaire correspond actuellement au nom complet du
compte, car le modèle utilisateur ne stocke pas d'identifiant distinct.
