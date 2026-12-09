const { DataTypes } = require("sequelize");

function definirBouquetFleur(sequelize) {
  return sequelize.define(
    "BouquetFleur",
    {
      bouquet_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: "bouquets", key: "id" },
      },
      fleur_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: "fleurs", key: "id" },
      },
      quantite: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1 },
      },
    },
    { tableName: "bouquet_fleurs", timestamps: false }
  );
}

module.exports = definirBouquetFleur;
