import { Request, Response } from "express";
import * as authService from "../services/authService";
import logger from "../config/logger";
import crypto from "crypto";
import { StorageFactory } from "../services/storage/StorageFactory";
import { sendDeveloperTestEmail } from "../services/emailService";
import { parseAndroidNotificationDevice } from "../services/androidNotificationPolicy";

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return String(error);
};

export const getUserStatistics = async (req: Request, res: Response): Promise<void> => {
  res.setHeader("Cache-Control", "no-store");
  if (!req.user?.isAdmin) {
    res.status(403).json({ message: "Access denied." });
    return;
  }

  const input = req.query.page;
  const page = input === undefined ? 1 : typeof input === "string" ? Number(input) : NaN;
  if (!Number.isInteger(page) || page < 1 || page > 2_147_483_647) {
    res.status(400).json({ message: "Invalid page number." });
    return;
  }

  try {
    res.json(await authService.getUserStatistics(page));
  } catch (error) {
    logger.error("Error fetching user statistics:", error);
    res.status(500).json({ message: "Failed to fetch user statistics." });
  }
};

export const recordUserActivity = async (req: Request, res: Response): Promise<void> => {
  try {
    await authService.recordUserActivity(req.user!.id);
    res.status(204).end();
  } catch (error) {
    logger.error("Error recording account activity:", error);
    res.status(500).json({ message: "Failed to record account activity." });
  }
};

// Получить профиль пользователя
export const getProfile = async (req: Request, res: Response) => {
  try {
    const user = await authService.getUserProfile(req.user!.id);
    res.json(user);
  } catch (error: any) {
    logger.error(`Error fetching profile for user ${req.user!.id}:`, error);
    res.status(404).json({ message: error.message });
  }
};

// Легковесный эндпоинт профиля с поддержкой ETag/Last-Modified для условных запросов
export const getMe = async (req: Request, res: Response) => {
  try {
    const user = await authService.getUserProfile(req.user!.id);
    // Сформируем компактный payload (без чувствительных полей)
    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      isVerified: user.isVerified,
      isAdmin: (user as { isAdmin?: boolean }).isAdmin ?? false,
      photoPath: user.photoPath ?? null,
      emailNotifications: user.emailNotifications,
      pushNotifications: user.pushNotifications,
      notificationMode: user.notificationMode,
      notificationTime: user.notificationTime,
      timezone: (user as any).timezone,
      preferredCurrency: (user as any).preferredCurrency,
      updatedAt:
        (user as any).updatedAt?.toISOString?.() ?? new Date().toISOString(),
    };

    const bodyString = JSON.stringify(payload);
    const weakEtag = `W/"${crypto
      .createHash("sha1")
      .update(bodyString)
      .digest("hex")}"`;

    // Устанавливаем заголовки
    res.setHeader("ETag", weakEtag);
    // Используем updatedAt, если доступен, иначе текущее время
    const lastModified =
      (user as any).updatedAt?.toUTCString?.() ?? new Date().toUTCString();
    res.setHeader("Last-Modified", lastModified);

    const inm = req.headers["if-none-match"];
    const ims = req.headers["if-modified-since"];

    const notModifiedByEtag =
      typeof inm === "string" && inm.replace(/^\s+|\s+$/g, "") === weakEtag;
    const notModifiedByTime =
      typeof ims === "string" && new Date(ims) >= new Date(lastModified);

    if (notModifiedByEtag || notModifiedByTime) {
      return res.status(304).end();
    }

    return res.status(200).json(payload);
  } catch (error: any) {
    logger.error(`Error fetching /me for user ${req.user!.id}:`, error);
    res.status(500).json({ message: "Failed to fetch user profile." });
  }
};

// Обновить профиль пользователя
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const updatedUser = await authService.updateUserProfile(
      req.user!.id,
      req.body
    );
    res.json(updatedUser);
  } catch (error: any) {
    logger.error(`Error updating profile for user ${req.user!.id}:`, error);
    res.status(400).json({ message: error.message });
  }
};

// Загрузить фото профиля
export const uploadProfilePhoto = async (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).send("No file uploaded.");
  }
  try {
    const result = await authService.attachPhotoToUser(req.user!.id, req.file);
    res.status(200).json(result);
  } catch (error: any) {
    logger.error(
      `Error uploading profile photo for user ${req.user!.id}:`,
      error
    );
    res.status(500).json({ message: "Error processing photo upload." });
  }
};

// Получить фото профиля
export const getProfilePhoto = async (req: Request, res: Response) => {
  const storage = StorageFactory.getStorage();

  try {
    const user = await authService.getUserProfile(req.user!.id);
    if (!user || !user.photoPath) {
      return res.status(404).send("Photo not found.");
    }

    const fileExists = await storage.exists(user.photoPath);
    if (!fileExists) {
      logger.warn(`User photo not found in storage: ${user.photoPath}`);
      return res.status(404).send("Photo not found.");
    }

    const downloadResult = await storage.download(user.photoPath);

    res.setHeader("Content-Type", downloadResult.mimeType || "image/jpeg");
    res.send(downloadResult.data);
  } catch (error: any) {
    logger.error(
      `Error getting profile photo for user ${req.user!.id}:`,
      error
    );
    res.status(500).send("Error retrieving photo.");
  }
};

// Удалить аккаунт
export const deleteAccount = async (req: Request, res: Response) => {
  try {
    const result = await authService.deleteUserAccount(req.user!.id);
    res.json(result);
  } catch (error: any) {
    logger.error(`Error deleting account for user ${req.user!.id}:`, error);
    res.status(500).json({ message: "Error deleting account." });
  }
};

export const sendTestEmailNotification = async (
  req: Request,
  res: Response
) => {
  try {
    const user = await authService.getUserProfile(req.user!.id);

    if (!user.email) {
      return res.status(400).json({ message: "Email пользователя не найден." });
    }

    await sendDeveloperTestEmail(user.email, user.name || "");
    res.json({ message: "Тестовое письмо отправлено." });
  } catch (error: any) {
    const errorMessage = getErrorMessage(error);
    logger.error(
      `Error sending developer test email for user ${req.user!.id}: ${errorMessage}`
    );
    res.status(500).json({
      message: "Не удалось отправить тестовое письмо.",
      details: errorMessage,
    });
  }
};

// Регистрация токена и возможностей Android-устройства.
export const registerFcmToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, device } = (req.body ?? {}) as { token?: unknown; device?: unknown };
    if (typeof token !== "string" || !token.trim() || token.length > 4096) {
      res.status(400).json({ message: "Invalid FCM token." });
      return;
    }

    const parsedDevice = parseAndroidNotificationDevice(device);
    if (device !== undefined && !parsedDevice) {
      res.status(400).json({ message: "Invalid Android notification registration." });
      return;
    }
    if (!(await authService.saveFcmRegistration(req.user!.id, token, parsedDevice ?? undefined))) {
      res.status(404).json({ message: "User not found." });
      return;
    }

    logger.info(`FCM token registered for user ${req.user!.id}`);
    res.json({ success: true, message: "FCM token registered successfully." });
  } catch (error: unknown) {
    logger.error(
      `Error registering FCM token for user ${req.user!.id}:`,
      error
    );
    res.status(500).json({ message: "Error registering FCM token." });
  }
};
