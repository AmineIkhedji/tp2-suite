const jwt = require("jsonwebtoken");

function createAuthentification({ User, jwtSecret }) {
  const JWT_COOKIE_NAME = "jwt";

  function lireCookie(req) {
    const cookie = (req.headers.cookie || "")
      .split(";")
      .map((element) => element.trim())
      .find((element) => element.startsWith(`${JWT_COOKIE_NAME}=`));
    return cookie ? cookie.slice(JWT_COOKIE_NAME.length + 1) : null;
  }

  async function facultative(req, res, next) {
    const autorisation = req.get("authorization");
    const tokenCookie = lireCookie(req);
    if (!autorisation && !tokenCookie) {
      return next();
    }

    const correspondance = autorisation
      ? /^Bearer ([^\s]+)$/i.exec(autorisation)
      : null;
    const token = correspondance ? correspondance[1] : tokenCookie;
    if (!token || (autorisation && !correspondance)) {
      return res.status(401).json({ erreur: "Jeton d'authentification invalide." });
    }

    let contenu;
    try {
      contenu = jwt.verify(token, jwtSecret);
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

  function requireRole(role) {
    return function roleRequis(req, res, next) {
      if (!req.authUser) {
        return res.status(401).json({ erreur: "Authentification requise." });
      }
      if (req.authUser.role !== role) {
        return res.status(403).json({ erreur: "Rôle insuffisant." });
      }
      return next();
    };
  }

  return { facultative, requise, requireRole };
}

module.exports = createAuthentification;
