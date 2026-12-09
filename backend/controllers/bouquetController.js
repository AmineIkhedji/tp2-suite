const { Op } = require("sequelize");

function normaliserBouquet(donnees) {
  const { nom, description, prix, fleurs } = donnees || {};
  if (
    typeof nom !== "string" ||
    !nom.trim() ||
    typeof description !== "string" ||
    !description.trim() ||
    !Number.isFinite(prix) ||
    prix < 0 ||
    !Array.isArray(fleurs) ||
    fleurs.length === 0
  ) {
    return null;
  }

  const composition = new Map();
  for (const element of fleurs) {
    if (
      !element ||
      typeof element !== "object" ||
      !Number.isSafeInteger(element.fleurId) ||
      element.fleurId < 1 ||
      !Number.isSafeInteger(element.quantite) ||
      element.quantite < 1
    ) {
      return null;
    }
    composition.set(
      element.fleurId,
      (composition.get(element.fleurId) || 0) + element.quantite
    );
  }

  return {
    nom: nom.trim(),
    description: description.trim(),
    prix,
    fleurs: [...composition].map(([fleurId, quantite]) => ({
      fleurId,
      quantite,
    })),
  };
}

function lireUtilisateurId(valeur) {
  if (valeur === undefined) {
    return { utilisateurId: null };
  }
  const utilisateurId = Number(valeur);
  if (!Number.isSafeInteger(utilisateurId) || utilisateurId < 1) {
    return { erreur: "Identifiant utilisateur invalide." };
  }
  return { utilisateurId };
}

async function lireBouquet(id, utilisateurId, models) {
  const { Bouquet, BouquetLike, Fleur } = models;
  const bouquet = await Bouquet.findByPk(id, {
    attributes: ["id", "nom", "description", "prix", "image_mime_type"],
    include: [
      {
        model: Fleur,
        as: "fleurs",
        attributes: ["id", "nom", "description", "prix_unitaire"],
        through: { attributes: ["quantite"] },
      },
    ],
  });
  if (!bouquet) {
    return null;
  }

  const [totalLikes, likeUtilisateur] = await Promise.all([
    BouquetLike.count({ where: { bouquet_id: id } }),
    utilisateurId
      ? BouquetLike.findOne({
          where: { bouquet_id: id, utilisateur_id: utilisateurId },
        })
      : null,
  ]);
  const donnees = bouquet.get({ plain: true });

  return {
    id: donnees.id,
    nom: donnees.nom,
    description: donnees.description,
    prix: donnees.prix,
    imageUrl: donnees.image_mime_type ? `/api/bouquets/${id}/image` : null,
    totalLikes,
    liked: Boolean(likeUtilisateur),
    fleurs: donnees.fleurs.map((fleur) => ({
      id: fleur.id,
      nom: fleur.nom,
      description: fleur.description,
      prix_unitaire: fleur.prix_unitaire,
      quantite: fleur.BouquetFleur.quantite,
    })),
  };
}

function createBouquetController({ models, sequelize }) {
  const { Bouquet, BouquetLike, Fleur, User, BouquetFleur, AchatBouquet } = models;

  async function validerFleurs(fleurs) {
    const fleursEnBase = await Fleur.findAll({
      where: { id: { [Op.in]: fleurs.map(({ fleurId }) => fleurId) } },
      attributes: ["id"],
    });
    return fleursEnBase.length === fleurs.length;
  }

  return {
    async lister(req, res) {
      const { utilisateurId, erreur } = lireUtilisateurId(req.query.utilisateurId);
      if (erreur) {
        return res.status(400).json({ erreur });
      }

      const bouquets = await Bouquet.findAll({
        attributes: ["id"],
        order: [["id", "ASC"]],
      });
      res.json(
        await Promise.all(
          bouquets.map(({ id }) => lireBouquet(id, utilisateurId, models))
        )
      );
    },

    async obtenir(req, res) {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }
      const { utilisateurId, erreur } = lireUtilisateurId(req.query.utilisateurId);
      if (erreur) {
        return res.status(400).json({ erreur });
      }
      const bouquet = await lireBouquet(id, utilisateurId, models);
      if (!bouquet) {
        return res.status(404).json({ erreur: "Bouquet introuvable." });
      }
      res.json(bouquet);
    },

    async ajouter(req, res) {
      const donnees = normaliserBouquet(req.body);
      if (!donnees) {
        return res.status(400).json({ erreur: "Informations du bouquet invalides." });
      }
      if (!(await validerFleurs(donnees.fleurs))) {
        return res.status(400).json({
          erreur: "Une ou plusieurs fleurs sont inconnues.",
        });
      }

      const id = await sequelize.transaction(async (transaction) => {
        const bouquet = await Bouquet.create(
          {
            nom: donnees.nom,
            description: donnees.description,
            prix: donnees.prix,
          },
          { transaction }
        );
        await BouquetFleur.bulkCreate(
          donnees.fleurs.map(({ fleurId, quantite }) => ({
            bouquet_id: bouquet.id,
            fleur_id: fleurId,
            quantite,
          })),
          { transaction }
        );
        return bouquet.id;
      });
      res.status(201).json(await lireBouquet(id, null, models));
    },

    async modifier(req, res) {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }
      const donnees = normaliserBouquet(req.body);
      if (!donnees) {
        return res.status(400).json({ erreur: "Informations du bouquet invalides." });
      }
      const bouquetExiste = await Bouquet.findByPk(id);
      if (!bouquetExiste) {
        return res.status(404).json({ erreur: "Bouquet introuvable." });
      }
      if (!(await validerFleurs(donnees.fleurs))) {
        return res.status(400).json({
          erreur: "Une ou plusieurs fleurs sont inconnues.",
        });
      }

      await sequelize.transaction(async (transaction) => {
        await bouquetExiste.update(
          {
            nom: donnees.nom,
            description: donnees.description,
            prix: donnees.prix,
          },
          { transaction }
        );
        await BouquetFleur.destroy({
          where: { bouquet_id: id },
          transaction,
        });
        await BouquetFleur.bulkCreate(
          donnees.fleurs.map(({ fleurId, quantite }) => ({
            bouquet_id: id,
            fleur_id: fleurId,
            quantite,
          })),
          { transaction }
        );
      });
      res.json(await lireBouquet(id, null, models));
    },

    async supprimer(req, res) {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }
      const bouquet = await Bouquet.findByPk(id);
      if (!bouquet) {
        return res.status(404).json({ erreur: "Bouquet introuvable." });
      }
      const supprime = await sequelize.transaction(async (transaction) => {
        if (
          await AchatBouquet.count({
            where: { bouquet_id: id },
            transaction,
          })
        ) {
          return false;
        }

        await BouquetLike.destroy({
          where: { bouquet_id: id },
          transaction,
        });
        await BouquetFleur.destroy({
          where: { bouquet_id: id },
          transaction,
        });
        await bouquet.destroy({ transaction });
        return true;
      });
      if (!supprime) {
        return res.status(409).json({
          erreur: "Ce bouquet figure dans un historique d'achats et ne peut pas être supprimé.",
        });
      }
      res.status(204).end();
    },

    async compterLikes(req, res) {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }
      if (!(await Bouquet.findByPk(id, { attributes: ["id"] }))) {
        return res.status(404).json({ erreur: "Bouquet introuvable." });
      }
      res.json({ totalLikes: await BouquetLike.count({ where: { bouquet_id: id } }) });
    },

    async listerUtilisateursQuiAiment(req, res) {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }

      const bouquet = await Bouquet.findByPk(id, {
        attributes: ["id"],
        include: [
          {
            model: User,
            as: "utilisateursQuiAiment",
            attributes: ["id", "nom_complet"],
            through: { attributes: [] },
          },
        ],
        order: [
          [{ model: User, as: "utilisateursQuiAiment" }, "nom_complet", "ASC"],
        ],
      });
      if (!bouquet) {
        return res.status(404).json({ erreur: "Bouquet introuvable." });
      }
      res.json(
        bouquet.utilisateursQuiAiment.map(({ id: utilisateurId, nom_complet }) => ({
          id: utilisateurId,
          nom_complet,
        }))
      );
    },

    async definirLike(req, res) {
      const id = Number(req.params.id);
      const utilisateurId = Number(req.body?.utilisateurId);
      const { liked } = req.body || {};
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }
      if (!Number.isSafeInteger(utilisateurId) || utilisateurId < 1) {
        return res.status(400).json({ erreur: "Identifiant utilisateur invalide." });
      }
      if (typeof liked !== "boolean") {
        return res.status(400).json({ erreur: "Valeur du like invalide." });
      }
      if (!(await Bouquet.findByPk(id, { attributes: ["id"] }))) {
        return res.status(404).json({ erreur: "Bouquet introuvable." });
      }
      if (!(await User.findByPk(utilisateurId, { attributes: ["id"] }))) {
        return res.status(404).json({ erreur: "Utilisateur introuvable." });
      }

      if (liked) {
        await BouquetLike.findOrCreate({
          where: { utilisateur_id: utilisateurId, bouquet_id: id },
          defaults: { utilisateur_id: utilisateurId, bouquet_id: id },
        });
      } else {
        await BouquetLike.destroy({
          where: { utilisateur_id: utilisateurId, bouquet_id: id },
        });
      }
      res.json(await lireBouquet(id, utilisateurId, models));
    },

    async obtenirImage(req, res) {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ erreur: "Identifiant de bouquet invalide." });
      }
      const bouquet = await Bouquet.findByPk(id, {
        attributes: ["image_data", "image_mime_type"],
      });
      if (!bouquet?.image_data || !bouquet.image_mime_type) {
        return res.status(404).json({ erreur: "Image de bouquet introuvable." });
      }
      res.type(bouquet.image_mime_type).send(bouquet.image_data);
    },
  };
}

module.exports = { createBouquetController, lireBouquet };
