const { DataTypes } = require("sequelize");

function definirFleur(sequelize) {
  return sequelize.define(
    "Fleur",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      nom: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      prix_unitaire: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: { min: 0 },
      },
    },
    { tableName: "fleurs", timestamps: false }
  );
}

module.exports = definirFleur;
