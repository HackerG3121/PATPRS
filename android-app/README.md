<!-- © 2026 HackerG · PATPRS v3.9.1 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Android App (`v3.9.1`)

Lightweight native Android WebView wrapper (`com.hackerg.patprs.v3`, Android 7.0+ / API 24–35) bundling `web-app/web/` offline with native Google Sign-In, Google Calendar OAuth, recurring check-in notifications, home-screen widget, and app shortcuts.

## Folder Structure
```text
android-app/
├── README.md
├── PATPRS-v3-final.apk           # Latest ready-to-install APK (v3.9.1)
├── build.gradle.kts / settings.gradle.kts
└── app/
    ├── build.gradle.kts          # versionCode = 23, versionName = "3.9.1"
    └── src/main/
        ├── AndroidManifest.xml
        ├── assets/www/           # Synced automatically by `node dev/syncWebToAndroid.js`
        ├── java/com/hackerg/patprs/v3/
        │   ├── MainActivity.kt         # Native Google Sign-In, Drive & Calendar tokens, haptics, system bars
        │   ├── ReminderReceiver.kt     # Periodic check-in notifications (default 3h, BOOT_COMPLETED)
        │   └── PatprsWidgetProvider.kt # Home-screen Quick Log widget
        └── res/
            ├── layout/widget_patprs.xml
            ├── values/strings.xml
            └── xml/{patprs_widget_info,shortcuts}.xml
```

## Build Workflow
```powershell
node dev/syncWebToAndroid.js
node dev/verifyV3.js
gradle -p android-app --offline assembleDebug
```
Always install onto multi-user Android devices with `--user 0 -r`.
