const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createApp } = require("./server");
const seedDatabase = require("./seeders/seedDatabase");

async function demarrerServeur(t, dbPath = ":memory:") {
  const { app, sequelize, models } = await createApp({ dbPath });
  const serveur = app.listen(0);
  await new Promise((resolve) => serveur.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => {
      serveur.close((erreur) => (erreur ? reject(erreur) : resolve()));
    });
    await sequelize.close();
  });
  return {
    url: `http://127.0.0.1:${serveur.address().port}`,
    sequelize,
    models,
  };
}

async function creerUtilisateur(url, nomComplet) {
  const reponse = await fetch(`${url}/api/utilisateurs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nomComplet, motDePasse: "tp-password" }),
  });
  assert.equal(reponse.status, 201);
  return reponse.json();
}

async function authentifier(url, login, password = "tp-password") {
  const reponse = await fetch(`${url}/api/user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login, password }),
  });
  const contenu = await reponse.json();
  const jetonCookie = /(?:^|;\s*)jwt=([^;]+)/.exec(
    reponse.headers.get("set-cookie") || ""
  )?.[1];
  return {
    reponse,
    contenu,
    session: { ...contenu, token: jetonCookie },
  };
}

function entetesJwt(token, json = false) {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    Authorization: `Bearer ${token}`,
  };
}

async function definirLike(url, bouquetId, token, liked) {
  return fetch(`${url}/api/bouquets/${bouquetId}/likes`, {
    method: "PUT",
    headers: entetesJwt(token, true),
    body: JSON.stringify({ liked }),
  });
}

test("les modèles Sequelize exposent les associations du domaine", async (t) => {
  const { models } = await demarrerServeur(t);
  assert.equal(models.Bouquet.associations.fleurs.associationType, "BelongsToMany");
  assert.equal(models.Fleur.associations.bouquets.associationType, "BelongsToMany");
  assert.equal(models.User.associations.bouquetsAimes.associationType, "BelongsToMany");
  assert.equal(models.Bouquet.associations.utilisateursQuiAiment.associationType, "BelongsToMany");
  assert.equal(models.User.associations.achats.associationType, "HasMany");
});

test("les données de test remplissent chaque table sans écraser les données", async (t) => {
  const { models } = await demarrerServeur(t);
  const modeles = [
    models.Bouquet,
    models.Fleur,
    models.User,
    models.BouquetFleur,
    models.BouquetLike,
    models.Achat,
    models.AchatBouquet,
    models.BrouillonBouquet,
  ];
  const nombresAvant = await Promise.all(modeles.map((modele) => modele.count()));
  assert.ok(nombresAvant.every((nombre) => nombre > 0));

  const bouquet = await models.Bouquet.findOne({
    where: { nom: "Bouquet de roses" },
  });
  await bouquet.update({ description: "Description personnalisée" });
  await seedDatabase(models);

  const nombresApres = await Promise.all(modeles.map((modele) => modele.count()));
  assert.deepEqual(nombresApres, nombresAvant);
  assert.equal(
    (await models.Bouquet.findByPk(bouquet.id)).description,
    "Description personnalisée"
  );
});

test("les bouquets initiaux incluent composition et likes", async (t) => {
  const { url } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Camille Test");
  const { session } = await authentifier(url, utilisateur.nom_complet);
  const reponse = await fetch(
    `${url}/api/bouquets`,
    { headers: entetesJwt(session.token) }
  );
  const bouquets = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.equal(bouquets.length, 4);
  assert.equal(bouquets[0].liked, false);
  assert.equal(bouquets[0].totalLikes, 1);
  assert.deepEqual(
    bouquets[0].fleurs.map(({ nom, description, prix_unitaire, quantite }) => ({
      nom,
      description,
      prix_unitaire,
      quantite,
    })),
    [
      {
        nom: "Rose",
        description: "Rose rouge",
        prix_unitaire: 2.5,
        quantite: 12,
      },
    ]
  );
  assert.equal(bouquets[3].fleurs.length, 2);

  const reponseLike = await definirLike(url, bouquets[0].id, session.token, true);
  const bouquetAime = await reponseLike.json();
  assert.equal(reponseLike.status, 200);
  assert.equal(bouquetAime.liked, true);
  assert.equal(bouquetAime.totalLikes, 2);
});

test("les likes sont uniques par utilisateur et le compteur est partagé", async (t) => {
  const { url } = await demarrerServeur(t);
  const camille = await creerUtilisateur(url, "Camille Test");
  const sam = await creerUtilisateur(url, "Sam Test");
  const sessionCamille = (await authentifier(url, camille.nom_complet)).session;
  const sessionSam = (await authentifier(url, sam.nom_complet)).session;

  const premierLike = await definirLike(url, 1, sessionCamille.token, true);
  assert.equal((await premierLike.json()).totalLikes, 2);

  const likesDeSam = await fetch(
    `${url}/api/bouquets`,
    { headers: entetesJwt(sessionSam.token) }
  );
  const bouquetVuParSam = (await likesDeSam.json())[0];
  assert.equal(bouquetVuParSam.liked, false);
  assert.equal(bouquetVuParSam.totalLikes, 2);

  const deuxiemeLike = await definirLike(url, 1, sessionSam.token, true);
  assert.equal((await deuxiemeLike.json()).totalLikes, 3);

  const retraitLike = await definirLike(url, 1, sessionCamille.token, false);
  const resultatRetrait = await retraitLike.json();
  assert.equal(resultatRetrait.liked, false);
  assert.equal(resultatRetrait.totalLikes, 2);
});

test("la liste des likes renvoie les noms des utilisateurs sans données sensibles", async (t) => {
  const { url } = await demarrerServeur(t);
  const { session } = await authentifier(url, "Client Démo", "tp2-demo");
  const reponse = await fetch(`${url}/api/bouquets/1/likes`, {
    headers: entetesJwt(session.token),
  });
  const utilisateursLikes = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.deepEqual(utilisateursLikes, [
    { id: 2, nom_complet: "Client Démo" },
  ]);
  assert.equal(
    Object.prototype.hasOwnProperty.call(utilisateursLikes[0], "mot_de_passe"),
    false
  );
});

test("la liste des likes valide l'identifiant du bouquet", async (t) => {
  const { url } = await demarrerServeur(t);
  const { session } = await authentifier(url, "Client Démo", "tp2-demo");
  const headers = entetesJwt(session.token);
  const identifiantInvalide = await fetch(`${url}/api/bouquets/invalide/likes`, {
    headers,
  });
  const bouquetInconnu = await fetch(`${url}/api/bouquets/999/likes`, { headers });

  assert.equal(identifiantInvalide.status, 400);
  assert.equal(bouquetInconnu.status, 404);
});

test("les likes exigent un JWT valide", async (t) => {
  const { url } = await demarrerServeur(t);
  const reponse = await fetch(`${url}/api/bouquets/2/likes`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ liked: true }),
  });

  assert.equal(reponse.status, 401);
});

test("les utilisateurs s'inscrivent, se connectent et se déconnectent", async (t) => {
  const { url } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Morgan Test");
  assert.equal(utilisateur.nom_complet, "Morgan Test");
  assert.equal(utilisateur.login, true);
  assert.equal(Object.prototype.hasOwnProperty.call(utilisateur, "mot_de_passe"), false);

  const deconnexion = await fetch(`${url}/api/deconnexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ utilisateurId: utilisateur.id }),
  });
  assert.equal(deconnexion.status, 200);

  const connexionIncorrecte = await fetch(`${url}/api/connexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nomComplet: "Morgan Test",
      motDePasse: "incorrect",
    }),
  });
  assert.equal(connexionIncorrecte.status, 401);
});

test("l'API user émet un cookie de session, vérifie et révoque le JWT", async (t) => {
  const { url } = await demarrerServeur(t);
  const { reponse, session, contenu } = await authentifier(
    url,
    "Client Démo",
    "tp2-demo"
  );
  assert.equal(reponse.status, 200);
  assert.equal(session.utilisateur.nom_complet, "Client Démo");
  assert.equal(session.utilisateur.role, "client");
  assert.equal(typeof session.token, "string");
  assert.equal(Object.hasOwn(contenu, "token"), false);
  assert.match(reponse.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(reponse.headers.get("set-cookie"), /Max-Age=3600/i);
  assert.equal(
    JSON.parse(Buffer.from(session.token.split(".")[1], "base64url").toString())
      .role,
    "client"
  );

  const profil = await fetch(`${url}/api/user`, {
    headers: entetesJwt(session.token),
  });
  assert.equal((await profil.json()).nom_complet, "Client Démo");

  const profilCookie = await fetch(`${url}/api/user/me`, {
    headers: { Cookie: `jwt=${session.token}` },
  });
  assert.deepEqual(await profilCookie.json(), {
    id: session.utilisateur.id,
    nom_complet: "Client Démo",
    role: "client",
  });

  const deconnexion = await fetch(`${url}/api/user/logout`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: "{}",
  });
  assert.equal(deconnexion.status, 200);
  assert.match(
    deconnexion.headers.get("set-cookie"),
    /Expires=Thu, 01 Jan 1970/i
  );
  const profilApresDeconnexion = await fetch(`${url}/api/user`, {
    headers: entetesJwt(session.token),
  });
  assert.equal(profilApresDeconnexion.status, 401);
});

test("les mutations de bouquet exigent une authentification et le rôle employé", async (t) => {
  const { url } = await demarrerServeur(t);
  const donneesBouquet = {
    nom: "Bouquet réservé",
    description: "Test d'autorisation",
    prix: 10,
    fleurs: [{ fleurId: 1, quantite: 1 }],
  };
  const sansAuthentification = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donneesBouquet),
  });
  assert.equal(sansAuthentification.status, 401);
  const sansAuthentificationModification = await fetch(`${url}/api/bouquets/1`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(donneesBouquet),
  });
  assert.equal(sansAuthentificationModification.status, 401);
  const sansAuthentificationSuppression = await fetch(`${url}/api/bouquets/1`, {
    method: "DELETE",
  });
  assert.equal(sansAuthentificationSuppression.status, 401);

  const client = (await authentifier(url, "Client Démo", "tp2-demo")).session;
  const refusClient = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers: entetesJwt(client.token, true),
    body: JSON.stringify(donneesBouquet),
  });
  assert.equal(refusClient.status, 403);
  const refusModification = await fetch(`${url}/api/bouquets/1`, {
    method: "PUT",
    headers: entetesJwt(client.token, true),
    body: JSON.stringify(donneesBouquet),
  });
  assert.equal(refusModification.status, 403);
  const refusSuppression = await fetch(`${url}/api/bouquets/1`, {
    method: "DELETE",
    headers: entetesJwt(client.token),
  });
  assert.equal(refusSuppression.status, 403);

  const employe = (await authentifier(url, "Employé Démo", "tp2-demo")).session;
  const autorise = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers: entetesJwt(employe.token, true),
    body: JSON.stringify(donneesBouquet),
  });
  assert.equal(autorise.status, 201);
});

test("la session anonyme renvoie un JSON null valide", async (t) => {
  const { url } = await demarrerServeur(t);
  const reponse = await fetch(`${url}/api/session`);
  const prevol = await fetch(`${url}/api/user`, {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:3000",
      "Access-Control-Request-Method": "POST",
    },
  });

  assert.equal(reponse.status, 200);
  assert.match(reponse.headers.get("content-type"), /application\/json/);
  assert.equal(await reponse.json(), null);
  assert.equal(
    prevol.headers.get("access-control-allow-origin"),
    "http://localhost:3000"
  );
  assert.equal(prevol.headers.get("access-control-allow-credentials"), "true");
});

test("les fleurs ne révèlent leurs prix qu'avec un JWT", async (t) => {
  const { url } = await demarrerServeur(t);
  const fleursPubliques = await (await fetch(`${url}/api/fleurs`)).json();
  const { session } = await authentifier(url, "Client Démo", "tp2-demo");
  const fleursAuthentifiees = await (
    await fetch(`${url}/api/fleurs`, { headers: entetesJwt(session.token) })
  ).json();

  assert.deepEqual(Object.keys(fleursPubliques[0]), ["id", "nom", "description"]);
  assert.equal(fleursAuthentifiees[0].prix_unitaire !== undefined, true);
});

test("les bouquets ne révèlent ni prix ni likes sans JWT", async (t) => {
  const { url } = await demarrerServeur(t);
  const bouquets = await (await fetch(`${url}/api/bouquets`)).json();

  assert.equal(Object.hasOwn(bouquets[0], "prix"), false);
  assert.equal(Object.hasOwn(bouquets[0], "totalLikes"), false);
  assert.equal(Object.hasOwn(bouquets[0], "liked"), false);
  assert.equal(
    Object.hasOwn(bouquets[0].fleurs[0], "prix_unitaire"),
    false
  );
  assert.equal(
    (
      await fetch(`${url}/api/bouquets/1/likes/count`)
    ).status,
    401
  );
});

test("la création enregistre le bouquet et ses fleurs via Sequelize", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const { session } = await authentifier(url, "Employé Démo", "tp2-demo");
  const headers = entetesJwt(session.token, true);
  const fleurs = await (
    await fetch(`${url}/api/fleurs`, { headers: entetesJwt(session.token) })
  ).json();
  const rose = fleurs.find((fleur) => fleur.nom === "Rose");

  const reponse = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      nom: "Bouquet test",
      description: "Deux roses",
      prix: 12,
      fleurs: [{ fleurId: rose.id, quantite: 2 }],
    }),
  });
  const cree = await reponse.json();

  assert.equal(reponse.status, 201);
  assert.equal(cree.nom, "Bouquet test");
  assert.equal(cree.liked, false);
  assert.equal(cree.fleurs[0].quantite, 2);
  assert.equal(await models.BouquetFleur.count({ where: { bouquet_id: cree.id } }), 1);

  const reponseInvalide = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      nom: "Composition invalide",
      description: "Fleur inexistante",
      prix: 10,
      fleurs: [{ fleurId: 999, quantite: 1 }],
    }),
  });
  assert.equal(reponseInvalide.status, 400);
});

test("le routeur gère la lecture, la modification et la suppression d'un bouquet", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const { session } = await authentifier(url, "Employé Démo", "tp2-demo");
  const headers = entetesJwt(session.token, true);
  const fleurs = await (await fetch(`${url}/api/fleurs`)).json();
  const rose = fleurs.find((fleur) => fleur.nom === "Rose");
  const tulipe = fleurs.find((fleur) => fleur.nom === "Tulipe");
  const creation = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      nom: "Bouquet CRUD",
      description: "Avant modification",
      prix: 15,
      fleurs: [{ fleurId: rose.id, quantite: 2 }],
    }),
  });
  const cree = await creation.json();

  const modification = await fetch(`${url}/api/bouquets/${cree.id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      nom: "Bouquet modifié",
      description: "Après modification",
      prix: 20,
      fleurs: [{ fleurId: tulipe.id, quantite: 3 }],
    }),
  });
  const modifie = await modification.json();
  assert.equal(modification.status, 200);
  assert.equal(modifie.nom, "Bouquet modifié");
  assert.equal(modifie.fleurs.length, 1);
  assert.equal(modifie.fleurs[0].nom, "Tulipe");
  assert.equal(modifie.fleurs[0].quantite, 3);

  const lecture = await fetch(`${url}/api/bouquets/${cree.id}`, {
    headers: entetesJwt(session.token),
  });
  assert.equal((await lecture.json()).description, "Après modification");
  assert.deepEqual(
    await (
      await fetch(`${url}/api/bouquets/1/likes/count`, {
        headers: entetesJwt(session.token),
      })
    ).json(),
    { totalLikes: 1 }
  );

  const suppression = await fetch(`${url}/api/bouquets/${cree.id}`, {
    method: "DELETE",
    headers: entetesJwt(session.token),
  });
  assert.equal(suppression.status, 204);
  assert.equal(await models.Bouquet.findByPk(cree.id), null);
  assert.equal(
    await models.BouquetFleur.count({ where: { bouquet_id: cree.id } }),
    0
  );
});

test("la suppression préserve les bouquets référencés par les achats", async (t) => {
  const { url } = await demarrerServeur(t);
  const { session } = await authentifier(url, "Employé Démo", "tp2-demo");
  const reponse = await fetch(`${url}/api/bouquets/1`, {
    method: "DELETE",
    headers: entetesJwt(session.token),
  });

  assert.equal(reponse.status, 409);
  assert.match((await reponse.json()).erreur, /historique d'achats/);
});

test("une transaction datée enregistre plusieurs bouquets et leurs quantités", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Acheteur Test");
  const { session } = await authentifier(url, utilisateur.nom_complet);

  const reponse = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: JSON.stringify({
      bouquets: [
        { bouquetId: 1, quantite: 2 },
        { bouquetId: 2, quantite: 1 },
      ],
    }),
  });
  const achat = await reponse.json();

  assert.equal(reponse.status, 201);
  assert.equal(achat.utilisateurId, utilisateur.id);
  assert.equal(Number.isNaN(Date.parse(achat.dateTransaction)), false);
  assert.equal(achat.total, 85);
  assert.deepEqual(
    achat.bouquets.map(({ bouquetId, quantite }) => ({ bouquetId, quantite })),
    [
      { bouquetId: 1, quantite: 2 },
      { bouquetId: 2, quantite: 1 },
    ]
  );
  const achatEnBase = await models.Achat.findByPk(achat.id, {
    include: [{ model: models.Bouquet, as: "bouquets" }],
  });
  assert.equal(achatEnBase.utilisateur_id, utilisateur.id);
  assert.equal(achatEnBase.bouquets.length, 2);

  const invalide = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: JSON.stringify({
      bouquets: [
        { bouquetId: 1, quantite: 1 },
        { bouquetId: 999, quantite: 1 },
      ],
    }),
  });
  assert.equal(invalide.status, 400);
  assert.equal(await models.Achat.count(), 2);
});

test("une transaction exige un JWT valide et une quantité positive", async (t) => {
  const { url } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Acheteur Test");
  const { session } = await authentifier(url, utilisateur.nom_complet);

  const quantiteInvalide = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: JSON.stringify({
      bouquets: [{ bouquetId: 1, quantite: 0 }],
    }),
  });
  assert.equal(quantiteInvalide.status, 400);

  await fetch(`${url}/api/user/logout`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: "{}",
  });
  const deconnecte = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: JSON.stringify({
      bouquets: [{ bouquetId: 1, quantite: 1 }],
    }),
  });
  assert.equal(deconnecte.status, 401);
});

test("le backoffice sauvegarde, reprend et finalise un brouillon avec son image", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const employe = await models.User.findOne({
    where: { nom_complet: "Employé Démo" },
  });

  const session1 = (
    await authentifier(url, "Employé Démo", "tp2-demo")
  ).session;
  assert.equal(session1.utilisateur.role, "employe");

  const fleur = await models.Fleur.findOne({ where: { nom: "Rose" } });
  const donneesBrouillon = new FormData();
  donneesBrouillon.append("utilisateurId", String(employe.id));
  donneesBrouillon.append("nom", "Bouquet de reprise");
  donneesBrouillon.append("description", "Un bouquet enregistré en brouillon.");
  donneesBrouillon.append("prix", "48");
  donneesBrouillon.append(
    "composition",
    JSON.stringify([{ fleurId: fleur.id, quantite: 5 }])
  );
  donneesBrouillon.append(
    "image",
    new Blob([Buffer.from("fake-png-data")], { type: "image/png" }),
    "bouquet.png"
  );
  const sauvegarde = await fetch(`${url}/api/backoffice/brouillons`, {
    method: "POST",
    headers: entetesJwt(session1.token),
    body: donneesBrouillon,
  });
  assert.equal(sauvegarde.status, 200);
  const brouillon = (await sauvegarde.json()).brouillon;
  assert.equal(brouillon.nom, "Bouquet de reprise");
  assert.ok(brouillon.imageUrl);

  await fetch(`${url}/api/user/logout`, {
    method: "POST",
    headers: entetesJwt(session1.token, true),
    body: "{}",
  });
  const session2 = (
    await authentifier(url, "Employé Démo", "tp2-demo")
  ).session;
  const brouillonRepris = await fetch(
    `${url}/api/backoffice/brouillons/${employe.id}`,
    { headers: entetesJwt(session2.token) }
  );
  assert.equal((await brouillonRepris.json()).brouillon.nom, "Bouquet de reprise");

  const imageBrouillon = await fetch(`${url}${brouillon.imageUrl}`, {
    headers: entetesJwt(session2.token),
  });
  assert.equal(imageBrouillon.status, 200);
  assert.equal(imageBrouillon.headers.get("content-type"), "image/png");

  const donneesFinalisation = new FormData();
  donneesFinalisation.append("nom", "Bouquet de reprise");
  donneesFinalisation.append("description", "Un bouquet enregistré en brouillon.");
  donneesFinalisation.append("prix", "48");
  donneesFinalisation.append(
    "composition",
    JSON.stringify([{ fleurId: fleur.id, quantite: 5 }])
  );
  const finalisation = await fetch(
    `${url}/api/backoffice/brouillons/${employe.id}/finaliser`,
    {
      method: "POST",
      headers: entetesJwt(session2.token),
      body: donneesFinalisation,
    }
  );
  const bouquetCree = await finalisation.json();
  assert.equal(finalisation.status, 201);
  assert.equal(bouquetCree.nom, "Bouquet de reprise");
  assert.equal(bouquetCree.fleurs[0].quantite, 5);
  assert.ok(bouquetCree.imageUrl);
  assert.equal(
    await models.BrouillonBouquet.count({ where: { utilisateur_id: employe.id } }),
    0
  );

  const imageBouquet = await fetch(`${url}${bouquetCree.imageUrl}`, {
    headers: entetesJwt(session2.token),
  });
  assert.equal(imageBouquet.status, 200);
  assert.equal(imageBouquet.headers.get("content-type"), "image/png");
});

test("un compte client ne peut pas accéder au backoffice", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const client = await models.User.findOne({ where: { nom_complet: "Client Démo" } });
  const { session } = await authentifier(url, "Client Démo", "tp2-demo");

  const reponse = await fetch(
    `${url}/api/backoffice/brouillons/${client.id}`,
    { headers: entetesJwt(session.token) }
  );
  assert.equal(reponse.status, 403);
});

test("un utilisateur peut consulter son historique d'achats seulement connecté", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const historiqueAnonyme = await fetch(`${url}/api/user/achats`);
  assert.equal(historiqueAnonyme.status, 401);

  const acheteur = await creerUtilisateur(url, "Acheteur historique");
  const { session } = await authentifier(url, acheteur.nom_complet);

  const achat = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: entetesJwt(session.token, true),
    body: JSON.stringify({
      bouquets: [{ bouquetId: 1, quantite: 2 }],
    }),
  });
  assert.equal(achat.status, 201);

  await models.Achat.update(
    { total: 999 },
    { where: { id: (await achat.json()).id } }
  );
  const historique = await fetch(
    `${url}/api/utilisateurs/${acheteur.id}/achats`,
    { headers: entetesJwt(session.token) }
  );
  const achats = await historique.json();
  assert.equal(historique.status, 200);
  assert.equal(achats.length, 1);
  assert.equal(achats[0].total, 60);
  assert.equal(achats[0].bouquets[0].nom, "Bouquet de roses");
  assert.equal(achats[0].bouquets[0].quantite, 2);
  assert.equal(typeof achats[0].dateTransaction, "string");

  const historiqueSansId = await fetch(`${url}/api/user/achats`, {
    headers: entetesJwt(session.token),
  });
  assert.equal((await historiqueSansId.json())[0].total, 60);

  const autreUtilisateur = await creerUtilisateur(url, "Autre utilisateur");
  const historiquePrive = await fetch(
    `${url}/api/utilisateurs/${autreUtilisateur.id}/achats`,
    { headers: entetesJwt(session.token) }
  );
  assert.equal(historiquePrive.status, 403);
});

test("les erreurs de requête restent des réponses JSON", async (t) => {
  const { url } = await demarrerServeur(t);
  const reponse = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });

  assert.equal(reponse.status, 400);
  assert.match(reponse.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await reponse.json(), {
    erreur: "Corps de la requête invalide.",
  });
});

test("les données restent présentes après réouverture de la base SQLite", async () => {
  const dossierTemporaire = fs.mkdtempSync(path.join(os.tmpdir(), "sequelize-bouquets-"));
  const dbPath = path.join(dossierTemporaire, "bouquets.sqlite");
  let premiereConnexion;
  let secondeConnexion;

  try {
    premiereConnexion = await createApp({ dbPath });
    const utilisateur = await premiereConnexion.models.User.create({
      nom_complet: "Utilisateur persistant",
      mot_de_passe: "tp-password",
      login: true,
    });
    const achat = await premiereConnexion.models.Achat.create({
      utilisateur_id: utilisateur.id,
      date_transaction: new Date().toISOString(),
      total: 30,
    });
    await premiereConnexion.models.AchatBouquet.create({
      achat_id: achat.id,
      bouquet_id: 1,
      quantite: 1,
      prix_unitaire: 30,
    });
    await premiereConnexion.sequelize.close();
    premiereConnexion = null;

    secondeConnexion = await createApp({ dbPath });
    const utilisateurPersistant =
      await secondeConnexion.models.User.findOne({
        where: { nom_complet: "Utilisateur persistant" },
      });
    const achatPersistant = await secondeConnexion.models.Achat.findOne({
      where: { utilisateur_id: utilisateurPersistant.id },
      include: [{ model: secondeConnexion.models.Bouquet, as: "bouquets" }],
    });

    assert.ok(achatPersistant);
    assert.equal(achatPersistant.bouquets[0].AchatBouquet.quantite, 1);
    const [erreursClesEtrangeres] = await secondeConnexion.sequelize.query(
      "PRAGMA foreign_key_check"
    );
    assert.deepEqual(erreursClesEtrangeres, []);
  } finally {
    if (premiereConnexion) {
      await premiereConnexion.sequelize.close();
    }
    if (secondeConnexion) {
      await secondeConnexion.sequelize.close();
    }
    fs.rmSync(dossierTemporaire, { recursive: true, force: true });
  }
});
