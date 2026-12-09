const { DataTypes } = require("sequelize");

function definirBouquetLike(sequelize) {
  return sequelize.define(
    "BouquetLike",
    {
      utilisateur_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: "utilisateurs", key: "id" },
      },
      bouquet_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: "bouquets", key: "id" },
      },
    },
    { tableName: "bouquet_likes", timestamps: false }
  );
}

module.exports = definirBouquetLike;
