const { DataTypes } = require("sequelize");

function definirBrouillonBouquet(sequelize) {
  return sequelize.define(
    "BrouillonBouquet",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      utilisateur_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
        references: { model: "utilisateurs", key: "id" },
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      prix: {
        type: DataTypes.FLOAT,
        allowNull: true,
        validate: { min: 0 },
      },
      composition: {
        type: DataTypes.TEXT,
        allowNull: false,
        defaultValue: "[]",
      },
      image_data: {
        type: DataTypes.BLOB,
        allowNull: true,
      },
      image_mime_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      date_modification: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    { tableName: "brouillons_bouquet", timestamps: false }
  );
}

module.exports = definirBrouillonBouquet;
