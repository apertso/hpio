import { DataTypes, QueryInterface } from "sequelize";

const usersTable = { schema: "dbo", tableName: "users" };

export default {
  up: async (queryInterface: QueryInterface): Promise<void> => {
    await queryInterface.addColumn(usersTable, "lastActiveAt", {
      type: DataTypes.DATE,
      allowNull: true,
    });
  },

  down: async (queryInterface: QueryInterface): Promise<void> => {
    await queryInterface.removeColumn(usersTable, "lastActiveAt");
  },
};
