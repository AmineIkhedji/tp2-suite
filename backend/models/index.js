const definirBouquet = require("./Bouquet");
const definirFleur = require("./Fleur");
const definirUser = require("./User");
const definirBouquetFleur = require("./BouquetFleur");
const definirBouquetLike = require("./BouquetLike");
const definirAchat = require("./Achat");
const definirAchatBouquet = require("./AchatBouquet");
const definirBrouillonBouquet = require("./BrouillonBouquet");

function definirModeles(sequelize) {
  const Bouquet = definirBouquet(sequelize);
  const Fleur = definirFleur(sequelize);
  const User = definirUser(sequelize);
  const BouquetFleur = definirBouquetFleur(sequelize);
  const BouquetLike = definirBouquetLike(sequelize);
  const Achat = definirAchat(sequelize);
  const AchatBouquet = definirAchatBouquet(sequelize);
  const BrouillonBouquet = definirBrouillonBouquet(sequelize);

  Bouquet.belongsToMany(Fleur, {
    through: BouquetFleur,
    as: "fleurs",
    foreignKey: "bouquet_id",
    otherKey: "fleur_id",
  });
  Fleur.belongsToMany(Bouquet, {
    through: BouquetFleur,
    as: "bouquets",
    foreignKey: "fleur_id",
    otherKey: "bouquet_id",
  });

  User.belongsToMany(Bouquet, {
    through: BouquetLike,
    as: "bouquetsAimes",
    foreignKey: "utilisateur_id",
    otherKey: "bouquet_id",
  });
  Bouquet.belongsToMany(User, {
    through: BouquetLike,
    as: "utilisateursQuiAiment",
    foreignKey: "bouquet_id",
    otherKey: "utilisateur_id",
  });

  User.hasMany(Achat, { as: "achats", foreignKey: "utilisateur_id" });
  Achat.belongsTo(User, { as: "utilisateur", foreignKey: "utilisateur_id" });
  Achat.belongsToMany(Bouquet, {
    through: AchatBouquet,
    as: "bouquets",
    foreignKey: "achat_id",
    otherKey: "bouquet_id",
  });
  Bouquet.belongsToMany(Achat, {
    through: AchatBouquet,
    as: "transactions",
    foreignKey: "bouquet_id",
    otherKey: "achat_id",
  });
  User.hasOne(BrouillonBouquet, {
    as: "brouillonBouquet",
    foreignKey: "utilisateur_id",
  });
  BrouillonBouquet.belongsTo(User, {
    as: "utilisateur",
    foreignKey: "utilisateur_id",
  });

  return {
    Bouquet,
    Fleur,
    User,
    BouquetFleur,
    BouquetLike,
    Achat,
    AchatBouquet,
    BrouillonBouquet,
  };
}

module.exports = definirModeles;
