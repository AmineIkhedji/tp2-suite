const { DataTypes } = require("sequelize");

function definirAchatBouquet(sequelize) {
  return sequelize.define(
    "AchatBouquet",
    {
      achat_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: "achats", key: "id" },
      },
      bouquet_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: "bouquets", key: "id" },
      },
      quantite: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1 },
      },
      prix_unitaire: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: { min: 0 },
      },
    },
    { tableName: "achat_bouquets", timestamps: false }
  );
}

module.exports = definirAchatBouquet;
