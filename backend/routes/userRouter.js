const express = require("express");
const createUserController = require("../controllers/userController");

function createUserRouter({ models, jwtSecret, authentification }) {
  const router = express.Router();
  const controller = createUserController({ models, jwtSecret });

  router.post("/", controller.authentifier);
  router.get("/", authentification.requise, controller.profil);
  router.get("/me", authentification.requise, controller.profil);
  router.get("/achats", authentification.requise, controller.historique);
  router.post("/logout", authentification.requise, controller.deconnecter);

  return router;
}

module.exports = createUserRouter;
