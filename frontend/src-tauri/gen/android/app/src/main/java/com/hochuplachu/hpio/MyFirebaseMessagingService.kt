package com.hochuplachu.hpio

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.util.Log
import androidx.annotation.Keep
import androidx.core.app.NotificationCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject
import java.util.UUID

class MyFirebaseMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        getSharedPreferences("fcm_prefs", Context.MODE_PRIVATE)
            .edit().putString("fcm_token", token).apply()
    }

    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        AndroidNotificationSettings.post(this, remoteMessage.data)
    }
}

@Keep
object AndroidNotificationSettings {
    private const val TAG = "AndroidNotifications"
    private const val PREFS = "android_notification_settings"
    private const val REMINDER = "payment_notifications"
    private const val INSIGHT = "spending_insights"
    private const val UPDATE = "app_updates"
    private val versionPattern = Regex("""\d+\.\d+\.\d+""")

    @JvmStatic
    fun configure(context: Context, settings: String): String = synchronized(this) {
        val values = JSONObject(settings)
        val userId = values.getString("userId")
        val mode = values.getString("mode")
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val previousUser = prefs.getString("userId", "")
        val previousMode = prefs.getString("mode", "none")
        val installationId = prefs.getString("installationId", null) ?: UUID.randomUUID().toString()
        if (userId != previousUser || mode != previousMode || !prefs.contains("installationId")) {
            check(prefs.edit().putString("userId", userId).putString("mode", mode)
                .putString("installationId", installationId).commit())
        }

        if (userId != previousUser || (mode == "none" && previousMode != "none")) {
            manager.cancelAll()
        } else if (mode != previousMode) {
            manager.cancel(INSIGHT, 0)
        }
        // Убираем оставшееся системное уведомление об автоплатежах после обновления приложения.
        manager.cancel(1000)

        if (userId.isNotEmpty() && mode != "none" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val en = values.optString("language") == "en"
            manager.createNotificationChannels(listOf(
                NotificationChannel(REMINDER, if (en) "Payment reminders" else "Напоминания о платежах", NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(INSIGHT, if (en) "Spending summaries" else "Итоги расходов", NotificationManager.IMPORTANCE_LOW),
                NotificationChannel(UPDATE, if (en) "App updates" else "Обновления приложения", NotificationManager.IMPORTANCE_LOW),
            ))
        }
        JSONObject().put("installationId", installationId)
            .put("version", BuildConfig.VERSION_NAME)
            .put("arch", AppUpdateHelper.deviceArch())
            .put("allowed", JSONObject()
                .put("reminder", canPost(context, REMINDER))
                .put("insight", canPost(context, INSIGHT))
                .put("update", canPost(context, UPDATE)))
            .toString()
    }

    private fun canPost(context: Context, channel: String): Boolean {
        if (!NotificationPermissionHelper.checkAppNotificationPermission(context)) return false
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val settings = manager.getNotificationChannel(channel) ?: return false
        return settings.importance != NotificationManager.IMPORTANCE_NONE
    }

    @Synchronized
    fun post(context: Context, data: Map<String, String>) {
        val kind = data["kind"]
        val channel = when (kind) {
            "reminder" -> REMINDER
            "insight" -> INSIGHT
            "update" -> UPDATE
            else -> return
        }
        val userId = data["userId"] ?: return
        val key = data["key"] ?: return
        val title = data["title"] ?: return
        val body = data["body"] ?: return
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val mode = prefs.getString("mode", "none")
        if (userId != prefs.getString("userId", "") || mode == "none" || !canPost(context, channel)) return
        if (kind == "insight" && mode != data["mode"]) return

        val editor = prefs.edit()
        val previousUpdate = prefs.getString("last_update", "0.0.0").orEmpty()
        when (kind) {
            "update" -> {
                if (!isNewer(key, BuildConfig.VERSION_NAME) ||
                    !isNewer(key, previousUpdate)) return
                editor.putString("last_update", key)
            }
            "insight" -> {
                val saved = "last_insight_${userId}_$mode"
                if (key <= prefs.getString(saved, "").orEmpty()) return
                editor.putString(saved, key)
            }
            "reminder" -> {
                val saved = "last_reminders_$userId"
                val day = key.substringBefore('/')
                val lastDay = prefs.getString("${saved}_day", "").orEmpty()
                if (day < lastDay) return
                val reminders = if (day == lastDay) prefs.getStringSet(saved, emptySet()).orEmpty() else emptySet()
                if (key in reminders) return
                editor.putString("${saved}_day", day).putStringSet(saved, reminders + key)
            }
        }

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("click_action", if (kind == "update") "update" else "dashboard")
        }
        val pendingIntent = PendingIntent.getActivity(
            context, channel.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, channel)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setSmallIcon(R.drawable.ic_notification)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setPriority(if (kind == "reminder") NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_LOW)
            .addExtras(Bundle().apply { putBoolean(NotificationPermissionHelper.INTERNAL_SUMMARY_EXTRA, true) })
            .build()
        try {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            // Сохраняем версию до показа, чтобы повторная доставка после остановки процесса её не продублировала.
            if (kind == "update" && !editor.commit()) return
            manager.notify(if (kind == "reminder") key else channel, 0, notification)
            if (kind != "update") editor.commit()
        } catch (error: SecurityException) {
            if (kind == "update") prefs.edit().putString("last_update", previousUpdate).commit()
            Log.w(TAG, "Notification permission changed before posting", error)
        }
    }

    private fun isNewer(candidate: String, installed: String): Boolean {
        if (!versionPattern.matches(candidate) || !versionPattern.matches(installed)) return false
        val currentParts = installed.split('.')
        for ((index, part) in candidate.split('.').withIndex()) {
            val next = part.toLongOrNull() ?: return false
            val current = currentParts[index].toLongOrNull() ?: return false
            if (next != current) return next > current
        }
        return false
    }
}
