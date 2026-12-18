const express = require("express");
const { createBouquetController } = require("../controllers/bouquetController");

function createBouquetRouter({ authentification, ...dependances }) {
  const router = express.Router();
  const controller = createBouquetController(dependances);

  router.get("/", controller.lister);
  router.post(
    "/",
    authentification.requise,
    authentification.requireRole("employe"),
    controller.ajouter
  );
  router.get(
    "/:id/likes/count",
    authentification.requise,
    controller.compterLikes
  );
  router.get(
    "/:id/likes",
    authentification.requise,
    controller.listerUtilisateursQuiAiment
  );
  router.put("/:id/likes", authentification.requise, controller.definirLike);
  router.get("/:id/image", controller.obtenirImage);
  router.get("/:id", controller.obtenir);
  router.put(
    "/:id",
    authentification.requise,
    authentification.requireRole("employe"),
    controller.modifier
  );
  router.delete(
    "/:id",
    authentification.requise,
    authentification.requireRole("employe"),
    controller.supprimer
  );

  return router;
}

module.exports = createBouquetRouter;
