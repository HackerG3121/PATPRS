# Keep ProGuard rules clean for PATPRS WebView JavaScript interface
-keepclassmembers class com.hackerg.patprs.MainActivity$NativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
