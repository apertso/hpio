import { DataTypes, Sequelize, Model, Optional } from "sequelize";

export type NotificationMode = "none" | "minimal" | "standard";

export interface AndroidNotificationDevice {
  installationId: string;
  version: string;
  arch: string;
  language: "ru" | "en";
  allowed: { reminder: boolean; insight: boolean; update: boolean };
}

export interface ScheduledNotificationDelivery {
  reminderDate?: string;
  reminderIds?: string[];
  emailReminderIds?: string[];
  insightDate?: string;
  insightPeriod?: string;
  release?: { installationId: string; version: string };
}

interface UserAttributes {
  id: string;
  email: string;
  name: string;
  password: string;
  photoPath?: string | null;
  isVerified: boolean;
  verificationToken?: string | null;
  verificationTokenExpires?: Date | null;
  emailNotifications: boolean;
  pushNotifications: boolean;
  notificationMode: NotificationMode;
  androidNotificationDevice?: AndroidNotificationDevice | null;
  scheduledNotificationDelivery?: ScheduledNotificationDelivery | null;
  notificationTime: string; // Format HH:mm
  timezone: string;
  preferredCurrency: string;
  fcmToken?: string | null;
  isAdmin: boolean;
  lastActiveAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // Add other user attributes here if needed
}

interface UserCreationAttributes
  extends Optional<
    UserAttributes,
    | "id"
    | "createdAt"
    | "updatedAt"
    | "photoPath"
    | "isVerified"
    | "verificationToken"
    | "verificationTokenExpires"
    | "emailNotifications"
    | "pushNotifications"
    | "notificationMode"
    | "notificationTime"
    | "timezone"
    | "preferredCurrency"
    | "isAdmin"
    | "lastActiveAt"
  > {}

export interface UserInstance
  extends Model<UserAttributes, UserCreationAttributes>,
    UserAttributes {}

export default (sequelize: Sequelize, dataTypes: typeof DataTypes) => {
  const User = sequelize.define<UserInstance, UserCreationAttributes>(
    "User",
    {
      id: {
        type: dataTypes.UUID,
        defaultValue: dataTypes.UUIDV4,
        primaryKey: true,
      },
      email: {
        type: dataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
          isEmail: true,
        },
      },
      name: {
        type: dataTypes.STRING,
        allowNull: false,
      },
      password: {
        type: dataTypes.STRING,
        allowNull: false,
      },
      // Добавьте другие поля пользователя по необходимости
      photoPath: {
        type: dataTypes.STRING,
        allowNull: true,
      },
      isVerified: {
        type: dataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      verificationToken: {
        type: dataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      verificationTokenExpires: {
        type: dataTypes.DATE,
        allowNull: true,
      },
      emailNotifications: {
        type: dataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      pushNotifications: {
        type: dataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      notificationMode: {
        type: dataTypes.STRING(8),
        allowNull: false,
        defaultValue: "none",
      },
      androidNotificationDevice: { type: dataTypes.JSONB, allowNull: true },
      scheduledNotificationDelivery: { type: dataTypes.JSONB, allowNull: true },
      notificationTime: {
        type: dataTypes.STRING(5), // HH:mm
        allowNull: false,
        defaultValue: "09:30",
      },
      timezone: {
        type: dataTypes.STRING,
        allowNull: false,
        defaultValue: "UTC",
      },
      preferredCurrency: {
        type: dataTypes.STRING(3),
        allowNull: false,
        defaultValue: "RUB",
      },
      fcmToken: {
        type: dataTypes.STRING,
        allowNull: true,
      },
      isAdmin: {
        type: dataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      lastActiveAt: {
        type: dataTypes.DATE,
        allowNull: true,
      },
      createdAt: {
        type: dataTypes.DATE,
        defaultValue: dataTypes.NOW,
      },
      updatedAt: {
        type: dataTypes.DATE,
        defaultValue: dataTypes.NOW,
      },
    },
    {
      tableName: "users", // Укажите имя таблицы
    }
  );

  // Ассоциации (один пользователь имеет много платежей)
  (User as any).associate = (models: any) => {
    User.hasMany(models.Payment, {
      foreignKey: "userId",
      as: "payments", // Название ассоциации
      onDelete: "CASCADE",
    });
    User.hasMany(models.RecurringSeries, {
      foreignKey: "userId",
      as: "series",
      onDelete: "CASCADE",
    });
    User.hasMany(models.Tag, {
      foreignKey: "userId",
      as: "tags",
      onDelete: "CASCADE",
    });
  };

  return User;
};
