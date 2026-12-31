<!-- © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Android App (`v3.15.0`)

Lightweight native Android WebView wrapper (`com.hackerg.patprs.v3`, Android 7.0–15+ / API 24–35) bundling `web-app/web/` offline with all-in-one native Google Sign-In, Android 15 edge-to-edge safe insets, multi-file upload + `FileProvider` open/share, recurring check-in notifications, home-screen widget, and app shortcuts.

## Folder Structure
```text
android-app/
├── README.md
├── PATPRS-v3-final.apk           # Latest ready-to-install APK (v3.15.0)
├── build.gradle.kts / settings.gradle.kts
└── app/
    ├── build.gradle.kts          # versionCode = 30, versionName = "3.15.0"
    └── src/main/
        ├── AndroidManifest.xml   # Permissions, FileProvider, shortcuts, widget & receiver
        ├── assets/www/           # Synced automatically by `node dev/syncWebToAndroid.js`
        ├── java/com/hackerg/patprs/v3/
        │   ├── MainActivity.kt         # Insets, unified Google Sign-In, multi-file picker, FileProvider, haptics
        │   ├── ReminderReceiver.kt     # Periodic check-in notifications (default 3h, BOOT_COMPLETED)
        │   └── PatprsWidgetProvider.kt # Home-screen Quick Log widget
        └── res/
            ├── drawable/ic_stat_patprs.xml # Monochrome notification silhouette icon
            ├── layout/widget_patprs.xml
            ├── values/strings.xml
            └── xml/{file_paths,patprs_widget_info,shortcuts}.xml
```

## Build Workflow
```powershell
node dev/syncWebToAndroid.js
node dev/verifyV3.js
gradle -p android-app assembleDebug --no-daemon
```
Always install onto multi-user Android devices with `--user 0 -r`.
