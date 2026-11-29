import { DataTypes, QueryInterface } from "sequelize";
import { config } from "../config/appConfig";

const usersTable = { schema: config.database.schema ?? "dbo", tableName: "users" };

export default {
  async up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(usersTable, "notificationMode", {
        type: DataTypes.STRING(8),
        allowNull: false,
        defaultValue: "none",
      }, { transaction });
      const schema = queryInterface.quoteIdentifier(usersTable.schema);
      await queryInterface.sequelize.query(
        `UPDATE ${schema}."users" SET "notificationMode" = 'minimal' WHERE "pushNotifications" = true`,
        { transaction },
      );
      for (const field of ["androidNotificationDevice", "scheduledNotificationDelivery"]) {
        await queryInterface.addColumn(usersTable, field, {
          type: DataTypes.JSONB,
          allowNull: true,
        }, { transaction });
      }
    });
  },

  async down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const field of ["notificationMode", "androidNotificationDevice", "scheduledNotificationDelivery"]) {
        await queryInterface.removeColumn(usersTable, field, { transaction });
      }
    });
  },
};
