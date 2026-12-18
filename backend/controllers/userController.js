const jwt = require("jsonwebtoken");

function utilisateurPublic(utilisateur) {
  return {
    id: utilisateur.id,
    nom_complet: utilisateur.nom_complet,
    role: utilisateur.role,
  };
}

function createUserController({ models, jwtSecret }) {
  const optionsCookie = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };

  return {
    async authentifier(req, res) {
      const { login, password } = req.body || {};
      if (
        typeof login !== "string" ||
        !login.trim() ||
        typeof password !== "string" ||
        !password
      ) {
        return res.status(400).json({ erreur: "Login et mot de passe obligatoires." });
      }

      const utilisateur = await models.User.findOne({
        where: { nom_complet: login.trim() },
      });
      if (!utilisateur || utilisateur.mot_de_passe !== password) {
        return res.status(401).json({ erreur: "Login ou mot de passe incorrect." });
      }

      const token = jwt.sign(
        {
          sub: String(utilisateur.id),
          version: utilisateur.token_version,
          role: utilisateur.role,
        },
        jwtSecret,
        { expiresIn: "1h" }
      );
      res.cookie("jwt", token, { ...optionsCookie, maxAge: 60 * 60 * 1000 });
      res.json({ utilisateur: utilisateurPublic(utilisateur) });
    },

    profil(req, res) {
      res.json(utilisateurPublic(req.authUser));
    },

    async historique(req, res) {
      const achats = await models.Achat.findAll({
        where: { utilisateur_id: req.authUser.id },
        order: [
          ["date_transaction", "DESC"],
          ["id", "DESC"],
        ],
        include: [
          {
            model: models.Bouquet,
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
              (total, bouquet) =>
                total + bouquet.quantite * bouquet.prixUnitaire,
              0
            ),
            bouquets,
          };
        })
      );
    },

    async deconnecter(req, res) {
      await req.authUser.increment("token_version");
      await req.authUser.update({ login: false });
      res.clearCookie("jwt", optionsCookie);
      res.json({ ok: true });
    },
  };
}

module.exports = createUserController;
