const jwt = require("jsonwebtoken");

function createAuthentification({ User, jwtSecret }) {
  async function facultative(req, res, next) {
    const autorisation = req.get("authorization");
    if (!autorisation) {
      return next();
    }

    const correspondance = /^Bearer ([^\s]+)$/i.exec(autorisation);
    if (!correspondance) {
      return res.status(401).json({ erreur: "Jeton d'authentification invalide." });
    }

    let contenu;
    try {
      contenu = jwt.verify(correspondance[1], jwtSecret);
    } catch {
      return res.status(401).json({ erreur: "Jeton d'authentification invalide ou expiré." });
    }

    const utilisateurId = Number(contenu.sub);
    if (
      !Number.isSafeInteger(utilisateurId) ||
      utilisateurId < 1 ||
      !Number.isSafeInteger(contenu.version)
    ) {
      return res.status(401).json({ erreur: "Jeton d'authentification invalide." });
    }

    const utilisateur = await User.findByPk(utilisateurId);
    if (!utilisateur || utilisateur.token_version !== contenu.version) {
      return res.status(401).json({ erreur: "Jeton d'authentification invalide ou révoqué." });
    }
    req.authUser = utilisateur;
    return next();
  }

  function requise(req, res, next) {
    return facultative(req, res, () => {
      if (!req.authUser) {
        return res.status(401).json({ erreur: "Authentification requise." });
      }
      return next();
    });
  }

  return { facultative, requise };
}

module.exports = createAuthentification;
