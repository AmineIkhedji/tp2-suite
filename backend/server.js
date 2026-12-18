const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const { Sequelize, Op, UniqueConstraintError } = require("sequelize");
const definirModeles = require("./models");
const seedDatabase = require("./seeders/seedDatabase");
const createBouquetRouter = require("./routes/bouquetRouter");
const { lireBouquet } = require("./controllers/bouquetController");
const createAuthentification = require("./middleware/authentification");
const createUserRouter = require("./routes/userRouter");

function utilisateurPublic(utilisateur) {
  return utilisateur
    ? {
        id: utilisateur.id,
        nom_complet: utilisateur.nom_complet,
        login: Boolean(utilisateur.login),
        role: utilisateur.role,
      }
    : null;
}

function createApplication(models, sequelize, jwtSecret) {
  const {
    Bouquet,
    Fleur,
    User,
    BouquetFleur,
    Achat,
    AchatBouquet,
    BrouillonBouquet,
  } = models;
  const app = express();
  const authentification = createAuthentification({ User, jwtSecret });
  const uploadImage = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter(req, file, callback) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
        const erreur = new Error("Choisissez une image JPEG, PNG ou WEBP.");
        erreur.status = 400;
        return callback(erreur);
      }
      callback(null, true);
    },
  });
  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000",
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(
    "/api/bouquets",
    authentification.facultative,
    createBouquetRouter({ models, sequelize, authentification })
  );
  app.use("/api/user", createUserRouter({ models, jwtSecret, authentification }));

  function employeConnecte(req, utilisateurId) {
    if (!req.authUser) {
      return { erreur: "Authentification requise.", statut: 401 };
    }
    if (!Number.isSafeInteger(utilisateurId) || utilisateurId < 1) {
      return { erreur: "Identifiant utilisateur invalide.", statut: 400 };
    }
    if (req.authUser.id !== utilisateurId) {
      return { erreur: "Accès interdit à ce compte.", statut: 403 };
    }
    if (req.authUser.role !== "employe") {
      return { erreur: "Cette fonctionnalité est réservée aux employés.", statut: 403 };
    }
    return { utilisateur: req.authUser };
  }

  function lireComposition(valeur) {
    let composition;
    try {
      composition = JSON.parse(valeur || "[]");
    } catch {
      return null;
    }
    if (!Array.isArray(composition)) {
      return null;
    }

    const quantites = new Map();
    for (const element of composition) {
      if (
        !element ||
        !Number.isSafeInteger(element.fleurId) ||
        element.fleurId < 1 ||
        !Number.isSafeInteger(element.quantite) ||
        element.quantite < 1
      ) {
        return null;
      }
      quantites.set(
        element.fleurId,
        (quantites.get(element.fleurId) || 0) + element.quantite
      );
    }
    return [...quantites].map(([fleurId, quantite]) => ({ fleurId, quantite }));
  }

  function brouillonPublic(brouillon) {
    return {
      id: brouillon.id,
      nom: brouillon.nom || "",
      description: brouillon.description || "",
      prix: brouillon.prix,
      composition: JSON.parse(brouillon.composition || "[]"),
      imageUrl: brouillon.image_mime_type
        ? `/api/backoffice/brouillons/${brouillon.utilisateur_id}/image`
        : null,
      dateModification: brouillon.date_modification,
    };
  }

  async function sauvegarderBrouillon(req, employe) {
    const composition = lireComposition(req.body.composition);
    if (!composition) {
      return { erreur: "La composition du brouillon est invalide.", statut: 400 };
    }
    const prix =
      req.body.prix === undefined || req.body.prix === "" ? null : Number(req.body.prix);
    if (prix !== null && (!Number.isFinite(prix) || prix < 0)) {
      return { erreur: "Le prix du bouquet est invalide.", statut: 400 };
    }

    if (composition.length > 0) {
      const fleurs = await Fleur.count({
        where: { id: { [Op.in]: composition.map((element) => element.fleurId) } },
      });
      if (fleurs !== composition.length) {
        return { erreur: "Une ou plusieurs fleurs sont inconnues.", statut: 400 };
      }
    }

    const [brouillon] = await BrouillonBouquet.findOrCreate({
      where: { utilisateur_id: employe.id },
      defaults: {
        utilisateur_id: employe.id,
        nom: "",
        description: "",
        prix: null,
        composition: "[]",
        image_data: null,
        image_mime_type: null,
        date_modification: new Date().toISOString(),
      },
    });
    const modifications = {
      nom: typeof req.body.nom === "string" ? req.body.nom.trim() : "",
      description:
        typeof req.body.description === "string" ? req.body.description.trim() : "",
      prix,
      composition: JSON.stringify(composition),
      date_modification: new Date().toISOString(),
    };
    if (req.file) {
      modifications.image_data = req.file.buffer;
      modifications.image_mime_type = req.file.mimetype;
    }
    await brouillon.update(modifications);
    return { brouillon };
  }

  app.get("/api/session", authentification.facultative, async (req, res) => {
    res.json(utilisateurPublic(req.authUser));
  });

  app.get(
    "/api/backoffice/brouillons/:utilisateurId",
    authentification.requise,
    async (req, res) => {
    const utilisateurId = Number(req.params.utilisateurId);
    const acces = employeConnecte(req, utilisateurId);
    if (acces.erreur) {
      return res.status(acces.statut).json({ erreur: acces.erreur });
    }
    const brouillon = await BrouillonBouquet.findOne({
      where: { utilisateur_id: utilisateurId },
    });
    res.json({ brouillon: brouillon ? brouillonPublic(brouillon) : null });
    }
  );

  app.get(
    "/api/backoffice/brouillons/:utilisateurId/image",
    authentification.requise,
    async (req, res) => {
      const utilisateurId = Number(req.params.utilisateurId);
      const acces = employeConnecte(req, utilisateurId);
      if (acces.erreur) {
        return res.status(acces.statut).json({ erreur: acces.erreur });
      }
      const brouillon = await BrouillonBouquet.findOne({
        where: { utilisateur_id: utilisateurId },
        attributes: ["image_data", "image_mime_type"],
      });
      if (!brouillon?.image_data) {
        return res.status(404).json({ erreur: "Image de brouillon introuvable." });
      }
      res.type(brouillon.image_mime_type).send(brouillon.image_data);
    }
  );

  app.post(
    "/api/backoffice/brouillons",
    authentification.requise,
    uploadImage.single("image"),
    async (req, res) => {
      const utilisateurId = Number(req.body.utilisateurId);
      const acces = employeConnecte(req, utilisateurId);
      if (acces.erreur) {
        return res.status(acces.statut).json({ erreur: acces.erreur });
      }
      const resultat = await sauvegarderBrouillon(req, acces.utilisateur);
      if (resultat.erreur) {
        return res.status(resultat.statut).json({ erreur: resultat.erreur });
      }
      res.json({ brouillon: brouillonPublic(resultat.brouillon) });
    }
  );

  app.post(
    "/api/backoffice/brouillons/:utilisateurId/finaliser",
    authentification.requise,
    uploadImage.single("image"),
    async (req, res) => {
      const utilisateurId = Number(req.params.utilisateurId);
      const acces = employeConnecte(req, utilisateurId);
      if (acces.erreur) {
        return res.status(acces.statut).json({ erreur: acces.erreur });
      }
      const resultat = await sauvegarderBrouillon(req, acces.utilisateur);
      if (resultat.erreur) {
        return res.status(resultat.statut).json({ erreur: resultat.erreur });
      }

      const brouillon = resultat.brouillon;
      const composition = JSON.parse(brouillon.composition);
      if (
        !brouillon.nom ||
        !brouillon.description ||
        brouillon.prix === null ||
        composition.length === 0 ||
        !brouillon.image_data ||
        !brouillon.image_mime_type
      ) {
        return res.status(400).json({
          erreur: "Renseignez le nom, la description, le prix, les fleurs et une image.",
        });
      }

      const id = await sequelize.transaction(async (transaction) => {
        const bouquet = await Bouquet.create(
          {
            nom: brouillon.nom,
            description: brouillon.description,
            prix: brouillon.prix,
            image_data: brouillon.image_data,
            image_mime_type: brouillon.image_mime_type,
          },
          { transaction }
        );
        for (const element of composition) {
          await BouquetFleur.create(
            {
              bouquet_id: bouquet.id,
              fleur_id: element.fleurId,
              quantite: element.quantite,
            },
            { transaction }
          );
        }
        await brouillon.destroy({ transaction });
        return bouquet.id;
      });
      res.status(201).json(await lireBouquet(id, utilisateurId, models));
    }
  );

  app.post("/api/utilisateurs", async (req, res) => {
    const { nomComplet, motDePasse } = req.body || {};
    if (
      typeof nomComplet !== "string" ||
      !nomComplet.trim() ||
      typeof motDePasse !== "string" ||
      !motDePasse
    ) {
      return res.status(400).json({ erreur: "Nom complet et mot de passe obligatoires." });
    }

    try {
      const utilisateur = await sequelize.transaction(async (transaction) => {
        await User.update({ login: false }, { where: {}, transaction });
        return User.create(
          {
            nom_complet: nomComplet.trim(),
            mot_de_passe: motDePasse,
            login: true,
          },
          { transaction }
        );
      });
      res.status(201).json(utilisateurPublic(utilisateur));
    } catch (erreur) {
      if (erreur instanceof UniqueConstraintError) {
        return res.status(409).json({ erreur: "Ce nom complet est déjà utilisé." });
      }
      throw erreur;
    }
  });

  app.post("/api/connexion", async (req, res) => {
    const { nomComplet, motDePasse } = req.body || {};
    if (typeof nomComplet !== "string" || typeof motDePasse !== "string") {
      return res.status(400).json({ erreur: "Nom complet et mot de passe obligatoires." });
    }

    const utilisateur = await User.findOne({
      where: { nom_complet: nomComplet.trim() },
    });
    if (!utilisateur || utilisateur.mot_de_passe !== motDePasse) {
      return res.status(401).json({ erreur: "Nom complet ou mot de passe incorrect." });
    }

    await sequelize.transaction(async (transaction) => {
      await User.update({ login: false }, { where: {}, transaction });
      await utilisateur.update({ login: true }, { transaction });
    });
    res.json(utilisateurPublic(utilisateur));
  });

  app.post("/api/deconnexion", async (req, res) => {
    const utilisateurId = Number(req.body?.utilisateurId);
    if (!Number.isSafeInteger(utilisateurId) || utilisateurId < 1) {
      return res.status(400).json({ erreur: "Identifiant utilisateur invalide." });
    }
    const [nombreMisAJour] = await User.update(
      { login: false },
      { where: { id: utilisateurId } }
    );
    if (nombreMisAJour === 0) {
      return res.status(404).json({ erreur: "Utilisateur introuvable." });
    }
    res.json({ ok: true });
  });

  app.post("/api/transactions", authentification.requise, async (req, res) => {
    const utilisateurId = req.authUser.id;
    const { bouquets } = req.body || {};
    if (
      !Array.isArray(bouquets) ||
      bouquets.length === 0
    ) {
      return res.status(400).json({ erreur: "Utilisateur et bouquets obligatoires." });
    }

    const quantites = new Map();
    for (const element of bouquets) {
      if (
        !element ||
        typeof element !== "object" ||
        !Number.isSafeInteger(element.bouquetId) ||
        element.bouquetId < 1 ||
        !Number.isSafeInteger(element.quantite) ||
        element.quantite < 1
      ) {
        return res.status(400).json({ erreur: "La liste des bouquets est invalide." });
      }
      quantites.set(
        element.bouquetId,
        (quantites.get(element.bouquetId) || 0) + element.quantite
      );
    }

    const bouquetsEnBase = await Bouquet.findAll({
      where: { id: { [Op.in]: [...quantites.keys()] } },
      attributes: ["id", "nom", "prix"],
    });
    if (bouquetsEnBase.length !== quantites.size) {
      return res.status(400).json({ erreur: "Un ou plusieurs bouquets sont introuvables." });
    }
    const parId = new Map(bouquetsEnBase.map((bouquet) => [bouquet.id, bouquet]));
    const total = [...quantites].reduce(
      (somme, [bouquetId, quantite]) =>
        somme + parId.get(bouquetId).prix * quantite,
      0
    );
    const dateTransaction = new Date().toISOString();
    const achat = await sequelize.transaction(async (transaction) => {
      const nouvelAchat = await Achat.create(
        { utilisateur_id: utilisateurId, date_transaction: dateTransaction, total },
        { transaction }
      );
      for (const [bouquetId, quantite] of quantites) {
        await AchatBouquet.create(
          {
            achat_id: nouvelAchat.id,
            bouquet_id: bouquetId,
            quantite,
            prix_unitaire: parId.get(bouquetId).prix,
          },
          { transaction }
        );
      }
      return nouvelAchat;
    });

    res.status(201).json({
      id: achat.id,
      utilisateurId,
      dateTransaction,
      total,
      bouquets: [...quantites].map(([bouquetId, quantite]) => ({
        bouquetId,
        nom: parId.get(bouquetId).nom,
        quantite,
        prixUnitaire: parId.get(bouquetId).prix,
      })),
    });
  });

  app.get(
    "/api/utilisateurs/:utilisateurId/achats",
    authentification.requise,
    async (req, res) => {
    const utilisateurId = Number(req.params.utilisateurId);
    if (!Number.isSafeInteger(utilisateurId) || utilisateurId < 1) {
      return res.status(400).json({ erreur: "Identifiant utilisateur invalide." });
    }
    if (req.authUser.id !== utilisateurId) {
      return res.status(403).json({ erreur: "Accès interdit à cet historique." });
    }

    const achats = await Achat.findAll({
      where: { utilisateur_id: utilisateurId },
      order: [
        ["date_transaction", "DESC"],
        ["id", "DESC"],
      ],
      include: [
        {
          model: Bouquet,
          as: "bouquets",
          attributes: ["id", "nom"],
          through: { attributes: ["quantite", "prix_unitaire"] },
        },
      ],
    });
    res.json(
      achats.map((achat) => {
        const bouquets = achat.bouquets.map((bouquet) => ({
          bouquetId: bouquet.id,
          nom: bouquet.nom,
          quantite: bouquet.AchatBouquet.quantite,
          prixUnitaire: bouquet.AchatBouquet.prix_unitaire,
        }));
        return {
          id: achat.id,
          dateTransaction: achat.date_transaction,
          total: bouquets.reduce(
            (somme, bouquet) =>
              somme + bouquet.quantite * bouquet.prixUnitaire,
            0
          ),
          bouquets,
        };
      })
    );
    }
  );

  app.get("/api/fleurs", authentification.facultative, async (req, res) => {
    const fleurs = await Fleur.findAll({
      attributes: req.authUser
        ? ["id", "nom", "description", "prix_unitaire"]
        : ["id", "nom", "description"],
      order: [["nom", "ASC"]],
    });
    res.json(fleurs);
  });

  app.use((erreur, req, res, next) => {
    console.error(`Erreur API ${req.method} ${req.originalUrl}: ${erreur.message}`);
    if (res.headersSent) {
      return next(erreur);
    }
    const statut =
      Number.isInteger(erreur.status) && erreur.status >= 400 && erreur.status < 500
        ? erreur.status
        : erreur instanceof multer.MulterError
          ? 400
          : 500;
    res.status(statut).json({
      erreur:
        statut === 400
          ? "Corps de la requête invalide."
          : "Une erreur interne est survenue sur le serveur.",
    });
  });

  return app;
}

async function ajouterColonnesManquantes(sequelize, tableName, colonnes) {
  const interfaceQuery = sequelize.getQueryInterface();
  const colonnesExistantes = await interfaceQuery.describeTable(tableName);
  for (const [nom, definition] of Object.entries(colonnes)) {
    if (!colonnesExistantes[nom]) {
      await interfaceQuery.addColumn(tableName, nom, definition);
    }
  }
}

async function createApp({
  dbPath = path.join(__dirname, "data", "bouquets.sqlite"),
  jwtSecret = process.env.JWT_SECRET,
} = {}) {
  if (!jwtSecret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET doit être défini en production.");
    }
    jwtSecret = crypto.randomBytes(32).toString("hex");
  }
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sequelize = new Sequelize({
    dialect: "sqlite",
    storage: dbPath,
    logging: false,
    define: { timestamps: false, freezeTableName: true },
  });
  const models = definirModeles(sequelize);

  await sequelize.authenticate();
  await sequelize.sync();
  await ajouterColonnesManquantes(sequelize, "utilisateurs", {
    role: {
      type: Sequelize.STRING,
      allowNull: false,
      defaultValue: "client",
    },
    token_version: {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  });
  await ajouterColonnesManquantes(sequelize, "bouquets", {
    image_data: { type: Sequelize.BLOB, allowNull: true },
    image_mime_type: { type: Sequelize.STRING, allowNull: true },
  });
  await seedDatabase(models);

  return {
    app: createApplication(models, sequelize, jwtSecret),
    sequelize,
    models,
  };
}

if (require.main === module) {
  createApp()
    .then(({ app }) => {
      app.listen(5000, () => console.log("Serveur sur le port 5000"));
    })
    .catch((erreur) => {
      console.error("Impossible de démarrer le backend:", erreur.message);
      process.exitCode = 1;
    });
}

module.exports = { createApp };
