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

async function definirLike(url, bouquetId, utilisateurId, liked) {
  return fetch(`${url}/api/bouquets/${bouquetId}/likes`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ utilisateurId, liked }),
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
  const reponse = await fetch(
    `${url}/api/bouquets?utilisateurId=${utilisateur.id}`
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

  const reponseLike = await definirLike(
    url,
    bouquets[0].id,
    utilisateur.id,
    true
  );
  const bouquetAime = await reponseLike.json();
  assert.equal(reponseLike.status, 200);
  assert.equal(bouquetAime.liked, true);
  assert.equal(bouquetAime.totalLikes, 2);
});

test("les likes sont uniques par utilisateur et le compteur est partagé", async (t) => {
  const { url } = await demarrerServeur(t);
  const camille = await creerUtilisateur(url, "Camille Test");
  const sam = await creerUtilisateur(url, "Sam Test");

  const premierLike = await definirLike(url, 1, camille.id, true);
  assert.equal((await premierLike.json()).totalLikes, 2);

  const likesDeSam = await fetch(
    `${url}/api/bouquets?utilisateurId=${sam.id}`
  );
  const bouquetVuParSam = (await likesDeSam.json())[0];
  assert.equal(bouquetVuParSam.liked, false);
  assert.equal(bouquetVuParSam.totalLikes, 2);

  const deuxiemeLike = await definirLike(url, 1, sam.id, true);
  assert.equal((await deuxiemeLike.json()).totalLikes, 3);

  const retraitLike = await definirLike(url, 1, camille.id, false);
  const resultatRetrait = await retraitLike.json();
  assert.equal(resultatRetrait.liked, false);
  assert.equal(resultatRetrait.totalLikes, 2);
});

test("la liste des likes renvoie les noms des utilisateurs sans données sensibles", async (t) => {
  const { url } = await demarrerServeur(t);
  const reponse = await fetch(`${url}/api/bouquets/1/likes`);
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
  const identifiantInvalide = await fetch(`${url}/api/bouquets/invalide/likes`);
  const bouquetInconnu = await fetch(`${url}/api/bouquets/999/likes`);

  assert.equal(identifiantInvalide.status, 400);
  assert.equal(bouquetInconnu.status, 404);
});

test("les likes ne nécessitent pas une session utilisateur", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Utilisateur hors session");
  await models.User.update({ login: false }, { where: { id: utilisateur.id } });

  const reponse = await definirLike(url, 2, utilisateur.id, true);
  const bouquetModifie = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.equal(bouquetModifie.liked, true);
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

  const connexion = await fetch(`${url}/api/connexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nomComplet: "Morgan Test",
      motDePasse: "tp-password",
    }),
  });
  assert.equal(connexion.status, 200);
  assert.equal((await connexion.json()).login, true);
});

test("la session anonyme renvoie un JSON null valide", async (t) => {
  const { url } = await demarrerServeur(t);
  const reponse = await fetch(`${url}/api/session`);

  assert.equal(reponse.status, 200);
  assert.match(reponse.headers.get("content-type"), /application\/json/);
  assert.equal(await reponse.json(), null);
});

test("les fleurs exposent leur nom, description et prix unitaire", async (t) => {
  const { url } = await demarrerServeur(t);
  const reponse = await fetch(`${url}/api/fleurs`);
  const fleurs = await reponse.json();

  assert.equal(reponse.status, 200);
  assert.deepEqual(Object.keys(fleurs[0]), [
    "id",
    "nom",
    "description",
    "prix_unitaire",
  ]);
  assert.equal(typeof fleurs[0].description, "string");
  assert.equal(typeof fleurs[0].prix_unitaire, "number");
});

test("la création enregistre le bouquet et ses fleurs via Sequelize", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const fleurs = await (await fetch(`${url}/api/fleurs`)).json();
  const rose = fleurs.find((fleur) => fleur.nom === "Rose");

  const reponse = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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
    headers: { "Content-Type": "application/json" },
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
  const fleurs = await (await fetch(`${url}/api/fleurs`)).json();
  const rose = fleurs.find((fleur) => fleur.nom === "Rose");
  const tulipe = fleurs.find((fleur) => fleur.nom === "Tulipe");
  const creation = await fetch(`${url}/api/bouquets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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
    headers: { "Content-Type": "application/json" },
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

  const lecture = await fetch(`${url}/api/bouquets/${cree.id}`);
  assert.equal((await lecture.json()).description, "Après modification");
  assert.deepEqual(
    await (await fetch(`${url}/api/bouquets/1/likes/count`)).json(),
    { totalLikes: 1 }
  );

  const suppression = await fetch(`${url}/api/bouquets/${cree.id}`, {
    method: "DELETE",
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
  const reponse = await fetch(`${url}/api/bouquets/1`, { method: "DELETE" });

  assert.equal(reponse.status, 409);
  assert.match((await reponse.json()).erreur, /historique d'achats/);
});

test("une transaction datée enregistre plusieurs bouquets et leurs quantités", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Acheteur Test");

  const reponse = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      utilisateurId: utilisateur.id,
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
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      utilisateurId: utilisateur.id,
      bouquets: [
        { bouquetId: 1, quantite: 1 },
        { bouquetId: 999, quantite: 1 },
      ],
    }),
  });
  assert.equal(invalide.status, 400);
  assert.equal(await models.Achat.count(), 2);
});

test("une transaction exige une session active et une quantité positive", async (t) => {
  const { url } = await demarrerServeur(t);
  const utilisateur = await creerUtilisateur(url, "Acheteur Test");

  const quantiteInvalide = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      utilisateurId: utilisateur.id,
      bouquets: [{ bouquetId: 1, quantite: 0 }],
    }),
  });
  assert.equal(quantiteInvalide.status, 400);

  await fetch(`${url}/api/deconnexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ utilisateurId: utilisateur.id }),
  });
  const deconnecte = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      utilisateurId: utilisateur.id,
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

  const connexion = await fetch(`${url}/api/connexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nomComplet: "Employé Démo", motDePasse: "tp2-demo" }),
  });
  assert.equal(connexion.status, 200);
  assert.equal((await connexion.json()).role, "employe");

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
    body: donneesBrouillon,
  });
  assert.equal(sauvegarde.status, 200);
  const brouillon = (await sauvegarde.json()).brouillon;
  assert.equal(brouillon.nom, "Bouquet de reprise");
  assert.ok(brouillon.imageUrl);

  await fetch(`${url}/api/deconnexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ utilisateurId: employe.id }),
  });
  await fetch(`${url}/api/connexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nomComplet: "Employé Démo", motDePasse: "tp2-demo" }),
  });
  const brouillonRepris = await fetch(
    `${url}/api/backoffice/brouillons/${employe.id}`
  );
  assert.equal((await brouillonRepris.json()).brouillon.nom, "Bouquet de reprise");

  const imageBrouillon = await fetch(`${url}${brouillon.imageUrl}`);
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
    { method: "POST", body: donneesFinalisation }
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

  const imageBouquet = await fetch(`${url}${bouquetCree.imageUrl}`);
  assert.equal(imageBouquet.status, 200);
  assert.equal(imageBouquet.headers.get("content-type"), "image/png");
});

test("un compte client ne peut pas accéder au backoffice", async (t) => {
  const { url, models } = await demarrerServeur(t);
  const client = await models.User.findOne({ where: { nom_complet: "Client Démo" } });
  const connexion = await fetch(`${url}/api/connexion`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nomComplet: "Client Démo", motDePasse: "tp2-demo" }),
  });
  assert.equal(connexion.status, 200);

  const reponse = await fetch(
    `${url}/api/backoffice/brouillons/${client.id}`
  );
  assert.equal(reponse.status, 403);
});

test("un utilisateur peut consulter son historique d'achats seulement connecté", async (t) => {
  const { url } = await demarrerServeur(t);
  const acheteur = await creerUtilisateur(url, "Acheteur historique");

  const achat = await fetch(`${url}/api/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      utilisateurId: acheteur.id,
      bouquets: [{ bouquetId: 1, quantite: 2 }],
    }),
  });
  assert.equal(achat.status, 201);

  const historique = await fetch(
    `${url}/api/utilisateurs/${acheteur.id}/achats`
  );
  const achats = await historique.json();
  assert.equal(historique.status, 200);
  assert.equal(achats.length, 1);
  assert.equal(achats[0].total, 60);
  assert.equal(achats[0].bouquets[0].nom, "Bouquet de roses");
  assert.equal(achats[0].bouquets[0].quantite, 2);
  assert.equal(typeof achats[0].dateTransaction, "string");

  await creerUtilisateur(url, "Autre utilisateur");
  const historiquePrive = await fetch(
    `${url}/api/utilisateurs/${acheteur.id}/achats`
  );
  assert.equal(historiquePrive.status, 401);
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
