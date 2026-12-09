const { DataTypes } = require("sequelize");

function definirBouquet(sequelize) {
  return sequelize.define(
    "Bouquet",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      prix: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: { min: 0 },
      },
      image_data: {
        type: DataTypes.BLOB,
        allowNull: true,
      },
      image_mime_type: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    { tableName: "bouquets", timestamps: false }
  );
}

module.exports = definirBouquet;
