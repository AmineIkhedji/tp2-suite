const { DataTypes } = require("sequelize");

function definirUser(sequelize) {
  return sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      nom_complet: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      mot_de_passe: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      login: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      token_version: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      role: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "client",
        validate: { isIn: [["client", "employe"]] },
      },
    },
    { tableName: "utilisateurs", timestamps: false }
  );
}

module.exports = definirUser;
