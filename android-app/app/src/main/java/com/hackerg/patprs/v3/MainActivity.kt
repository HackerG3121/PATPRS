/* © 2026 HackerG · PATPRS v3.9.1 · https://github.com/HackerG3121/PATPRS */
package com.hackerg.patprs.v3

import android.Manifest
import android.accounts.Account
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.UserRecoverableAuthException
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInAccount
import com.google.android.gms.auth.api.signin.GoogleSignInClient
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.Scope
import org.json.JSONObject
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    companion object {
        private const val DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file"
        private const val OAUTH_DRIVE_SCOPE = "oauth2:$DRIVE_FILE_SCOPE"
        private const val CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly"
        private const val OAUTH_CALENDAR_SCOPE = "oauth2:$CALENDAR_EVENTS_SCOPE"
        private const val GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"
        private const val OAUTH_GMAIL_SEND_SCOPE = "oauth2:$GMAIL_SEND_SCOPE"
    }

    private lateinit var webView: WebView
    private lateinit var googleSignInClient: GoogleSignInClient
    private val bgExecutor = Executors.newSingleThreadExecutor()
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingAccount: GoogleSignInAccount? = null
    private var pendingLaunchAction: String? = null

    private val notifPermLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            val prefs = getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE)
            ReminderReceiver.schedule(
                this,
                prefs.getBoolean(ReminderReceiver.KEY_ENABLED, true),
                prefs.getInt(ReminderReceiver.KEY_INTERVAL_MIN, 180)
            )
        }
    }

    private fun ensureNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private val filePickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult
        if (result.resultCode == RESULT_OK) {
            val uri = result.data?.data
            callback.onReceiveValue(if (uri != null) arrayOf(uri) else emptyArray())
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val googleSignInLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val task = GoogleSignIn.getSignedInAccountFromIntent(result.data)
        try {
            val account = task.getResult(ApiException::class.java)
            if (account != null && !account.email.isNullOrBlank()) {
                pendingAccount = account
                fetchDriveTokenInBackground(account, isRefresh = false)
            } else {
                sendAuthCallback(JSONObject().put("error", "No Google account was returned."))
            }
        } catch (e: ApiException) {
            val msg = when (e.statusCode) {
                12501 -> "Google sign-in was cancelled."
                10 -> "Google Sign-In not linked in Cloud Console yet (add Android OAuth Client ID for com.hackerg.patprs.v3 and SHA-1 fingerprint)."
                7 -> "Network error. Check your internet connection and try again."
                else -> "Google sign-in failed (code ${e.statusCode})."
            }
            sendAuthCallback(JSONObject().put("error", msg).put("code", e.statusCode))
        }
    }

    private val driveConsentLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val account = pendingAccount
        if (result.resultCode == RESULT_OK && account != null) {
            fetchDriveTokenInBackground(account, isRefresh = false)
        } else {
            sendAuthCallback(JSONObject().put("error", "Google Drive permission was not granted."))
        }
    }

    private val calendarConsentLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val account = pendingAccount ?: GoogleSignIn.getLastSignedInAccount(this)
        if (result.resultCode == RESULT_OK && account != null) {
            fetchCalendarTokenInBackground(account)
        } else {
            sendCalendarTokenCallback(JSONObject().put("error", "Google Calendar permission was not granted."))
        }
    }

    private val gmailConsentLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val account = pendingAccount ?: GoogleSignIn.getLastSignedInAccount(this)
        if (result.resultCode == RESULT_OK && account != null) {
            fetchGmailTokenInBackground(account)
        } else {
            sendGmailTokenCallback(JSONObject().put("error", "Gmail send permission was not granted."))
        }
    }

    private fun fetchGmailTokenInBackground(account: GoogleSignInAccount) {
        val email = account.email ?: return
        bgExecutor.execute {
            try {
                val androidAccount = Account(email, "com.google")
                val token = GoogleAuthUtil.getToken(this, androidAccount, OAUTH_GMAIL_SEND_SCOPE)
                val payload = JSONObject()
                    .put("email", email)
                    .put("accessToken", token)
                    .put("expiresIn", 3000)
                sendGmailTokenCallback(payload)
            } catch (recoverable: UserRecoverableAuthException) {
                val intent = recoverable.intent
                if (intent != null) {
                    pendingAccount = account
                    runOnUiThread { gmailConsentLauncher.launch(intent) }
                } else {
                    sendGmailTokenCallback(JSONObject().put("error", "Gmail send access needs one-time approval."))
                }
            } catch (e: Exception) {
                sendGmailTokenCallback(JSONObject().put("error", e.message ?: "Failed to obtain Gmail send token."))
            }
        }
    }

    private fun fetchCalendarTokenInBackground(account: GoogleSignInAccount) {
        val email = account.email ?: return
        bgExecutor.execute {
            try {
                val androidAccount = Account(email, "com.google")
                val token = GoogleAuthUtil.getToken(this, androidAccount, OAUTH_CALENDAR_SCOPE)
                val payload = JSONObject()
                    .put("email", email)
                    .put("accessToken", token)
                    .put("expiresIn", 3000)
                sendCalendarTokenCallback(payload)
            } catch (recoverable: UserRecoverableAuthException) {
                val intent = recoverable.intent
                if (intent != null) {
                    pendingAccount = account
                    runOnUiThread { calendarConsentLauncher.launch(intent) }
                } else {
                    sendCalendarTokenCallback(JSONObject().put("error", "Google Calendar access needs one-time approval."))
                }
            } catch (e: Exception) {
                sendCalendarTokenCallback(JSONObject().put("error", e.message ?: "Failed to obtain Google Calendar token."))
            }
        }
    }

    private fun fetchDriveTokenInBackground(account: GoogleSignInAccount, isRefresh: Boolean) {
        val email = account.email ?: return
        bgExecutor.execute {
            try {
                val androidAccount = Account(email, "com.google")
                val token = GoogleAuthUtil.getToken(this, androidAccount, OAUTH_DRIVE_SCOPE)
                val payload = JSONObject()
                    .put("sub", account.id ?: email)
                    .put("email", email)
                    .put("name", account.displayName ?: email.substringBefore("@"))
                    .put("picture", account.photoUrl?.toString() ?: "")
                    .put("accessToken", token)
                    .put("expiresIn", 3000)
                if (isRefresh) {
                    sendTokenCallback(payload)
                } else {
                    sendAuthCallback(payload)
                }
            } catch (recoverable: UserRecoverableAuthException) {
                val intent = recoverable.intent
                if (intent != null && !isRefresh) {
                    pendingAccount = account
                    runOnUiThread { driveConsentLauncher.launch(intent) }
                } else {
                    val err = JSONObject().put("error", "Google Drive access needs one-time approval.")
                    if (isRefresh) sendTokenCallback(err) else sendAuthCallback(err)
                }
            } catch (e: Exception) {
                val err = JSONObject().put("error", e.message ?: "Failed to obtain Google Drive token.")
                if (isRefresh) sendTokenCallback(err) else sendAuthCallback(err)
            }
        }
    }

    private fun sendAuthCallback(json: JSONObject) {
        val js = "window.__patprsNativeAuthCallback && window.__patprsNativeAuthCallback(${json});"
        runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    private fun sendTokenCallback(json: JSONObject) {
        val js = "window.__patprsNativeTokenCallback && window.__patprsNativeTokenCallback(${json});"
        runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    private fun sendCalendarTokenCallback(json: JSONObject) {
        val js = "window.__patprsNativeCalendarTokenCallback && window.__patprsNativeCalendarTokenCallback(${json});"
        runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    private fun sendGmailTokenCallback(json: JSONObject) {
        val js = "window.__patprsNativeGmailTokenCallback && window.__patprsNativeGmailTokenCallback(${json});"
        runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    inner class NativeBridge {
        @JavascriptInterface
        fun saveFile(filename: String, mime: String, content: String) {
            runOnUiThread {
                val share = Intent(Intent.ACTION_SEND).apply {
                    type = if (mime.isNotBlank()) mime else "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, filename)
                    putExtra(Intent.EXTRA_TEXT, content)
                }
                startActivity(Intent.createChooser(share, "Export $filename"))
            }
        }

        @JavascriptInterface
        fun startNativeGoogleSignIn() {
            runOnUiThread {
                // Force the account picker sheet so user chooses whichever Gmail they want
                googleSignInClient.signOut().addOnCompleteListener {
                    googleSignInLauncher.launch(googleSignInClient.signInIntent)
                }
            }
        }

        @JavascriptInterface
        fun refreshNativeGoogleToken(email: String) {
            val last = GoogleSignIn.getLastSignedInAccount(this@MainActivity)
            if (last != null && last.email.equals(email, ignoreCase = true)) {
                fetchDriveTokenInBackground(last, isRefresh = true)
            } else {
                sendTokenCallback(JSONObject().put("error", "Please reconnect your Google account."))
            }
        }

        @JavascriptInterface
        fun requestCalendarToken(email: String) {
            val last = GoogleSignIn.getLastSignedInAccount(this@MainActivity)
            if (last != null && last.email.equals(email, ignoreCase = true)) {
                fetchCalendarTokenInBackground(last)
            } else {
                sendCalendarTokenCallback(JSONObject().put("error", "Please sign in with Google first."))
            }
        }

        @JavascriptInterface
        fun requestGmailSendToken(email: String) {
            val last = GoogleSignIn.getLastSignedInAccount(this@MainActivity)
            if (last != null && last.email.equals(email, ignoreCase = true)) {
                fetchGmailTokenInBackground(last)
            } else {
                sendGmailTokenCallback(JSONObject().put("error", "Please sign in with Google first."))
            }
        }

        @JavascriptInterface
        fun nativeGoogleSignOut() {
            runOnUiThread {
                googleSignInClient.signOut()
                pendingAccount = null
            }
        }

        @JavascriptInterface
        fun scheduleReminder(enabled: Boolean, intervalMinutes: Int) {
            runOnUiThread {
                if (enabled) ensureNotificationPermission()
                ReminderReceiver.schedule(this@MainActivity, enabled, intervalMinutes)
            }
        }

        @JavascriptInterface
        fun sendTestNotification() {
            runOnUiThread {
                ensureNotificationPermission()
                val prefs = getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE)
                ReminderReceiver.showNotification(
                    this@MainActivity,
                    prefs.getInt(ReminderReceiver.KEY_INTERVAL_MIN, 180),
                    isTest = true
                )
            }
        }

        @JavascriptInterface
        fun updateWidget(todayText: String, streakText: String, tasksText: String) {
            getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE).edit()
                .putString(PatprsWidgetProvider.KEY_TODAY, todayText)
                .putString(PatprsWidgetProvider.KEY_STREAK, streakText)
                .putString(PatprsWidgetProvider.KEY_TASKS, tasksText)
                .apply()
            runOnUiThread { PatprsWidgetProvider.updateAll(this@MainActivity) }
        }

        @JavascriptInterface
        fun consumeLaunchAction(): String {
            val action = pendingLaunchAction ?: ""
            pendingLaunchAction = null
            return action
        }

        @JavascriptInterface
        fun setSystemBarTheme(isLight: Boolean) {
            runOnUiThread { applySystemBars(isLight) }
        }

        @JavascriptInterface
        fun triggerHaptic() {
            runOnUiThread {
                webView.performHapticFeedback(
                    HapticFeedbackConstants.CLOCK_TICK,
                    HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
                )
            }
        }
    }

    private fun applySystemBars(isLight: Boolean) {
        val bg = if (isLight) Color.parseColor("#f8fafc") else Color.parseColor("#090d14")
        window.statusBarColor = bg
        window.navigationBarColor = bg
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = isLight
        controller.isAppearanceLightNavigationBars = isLight
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val action = intent.getStringExtra("launch_action") ?: return
        runOnUiThread {
            webView.evaluateJavascript("window.__patprsHandleLaunch && window.__patprsHandleLaunch('$action');", null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pendingLaunchAction = intent?.getStringExtra("launch_action")
        ReminderReceiver.ensureChannel(this)
        val prefs = getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE)
        if (!prefs.contains(ReminderReceiver.KEY_ENABLED)) {
            ReminderReceiver.schedule(this, true, 180)
        }

        val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestEmail()
            .requestProfile()
            .requestScopes(Scope(DRIVE_FILE_SCOPE))
            .build()
        googleSignInClient = GoogleSignIn.getClient(this, gso)

        webView = WebView(this)
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.setBackgroundColor(Color.parseColor("#090d14"))
        setContentView(webView)
        applySystemBars(false)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false)
        }

        webView.addJavascriptInterface(NativeBridge(), "PATPRS_NATIVE")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("file:///android_asset/")) return false
                if (url.startsWith("https://") || url.startsWith("mailto:")) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    } catch (_: Exception) {}
                    return true
                }
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    filePickerLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
        }

        webView.loadUrl("file:///android_asset/www/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.__patprsHandleBack ? window.__patprsHandleBack() : 'exit';") { result ->
                    if (result != "\"handled\"") {
                        runOnUiThread {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                        }
                    }
                }
            }
        })
    }

    override fun onDestroy() {
        bgExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }
}
