const { DataTypes } = require("sequelize");

function definirAchat(sequelize) {
  return sequelize.define(
    "Achat",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      utilisateur_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: "utilisateurs", key: "id" },
      },
      date_transaction: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      total: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: { min: 0 },
      },
    },
    { tableName: "achats", timestamps: false }
  );
}

module.exports = definirAchat;
