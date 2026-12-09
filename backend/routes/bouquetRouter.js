const express = require("express");
const { createBouquetController } = require("../controllers/bouquetController");

function createBouquetRouter(dependances) {
  const router = express.Router();
  const controller = createBouquetController(dependances);

  router.get("/", controller.lister);
  router.post("/", controller.ajouter);
  router.get("/:id/likes/count", controller.compterLikes);
  router.get("/:id/likes", controller.listerUtilisateursQuiAiment);
  router.put("/:id/likes", controller.definirLike);
  router.get("/:id/image", controller.obtenirImage);
  router.get("/:id", controller.obtenir);
  router.put("/:id", controller.modifier);
  router.delete("/:id", controller.supprimer);

  return router;
}

module.exports = createBouquetRouter;
