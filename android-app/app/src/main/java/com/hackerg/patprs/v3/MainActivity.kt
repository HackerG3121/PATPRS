/* © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS */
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
import android.util.Base64
import android.view.HapticFeedbackConstants
import java.io.File
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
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
import java.util.concurrent.RejectedExecutionException

class MainActivity : AppCompatActivity() {

    companion object {
        private const val DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file"
        private const val CALENDAR_EVENTS_ONLY = "https://www.googleapis.com/auth/calendar.events"
        private const val CALENDAR_LIST_SCOPE = "https://www.googleapis.com/auth/calendar.calendarlist.readonly"
        private const val CALENDAR_EVENTS_SCOPE = "$CALENDAR_EVENTS_ONLY $CALENDAR_LIST_SCOPE"
        private const val OAUTH_CALENDAR_SCOPE = "oauth2:$CALENDAR_EVENTS_SCOPE"
        private const val GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send"
        private const val OAUTH_GMAIL_SEND_SCOPE = "oauth2:$GMAIL_SEND_SCOPE"
        private const val ALL_GOOGLE_SCOPES = "$DRIVE_FILE_SCOPE $CALENDAR_EVENTS_SCOPE $GMAIL_SEND_SCOPE"
        private const val OAUTH_ALL_SCOPES = "oauth2:$ALL_GOOGLE_SCOPES"
        private const val OAUTH_DRIVE_SCOPE = "oauth2:$DRIVE_FILE_SCOPE"
        private const val KEY_PENDING_EMAIL = "pending_google_email"
        private val ALLOWED_LAUNCH_ACTIONS = setOf("quick_log", "timer", "tasks")
    }

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var googleSignInClient: GoogleSignInClient
    private val bgExecutor = Executors.newSingleThreadExecutor()
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingAccount: GoogleSignInAccount? = null
    private var pendingEmail: String? = null
    private var pendingLaunchAction: String? = null

    private fun safeRunBg(block: () -> Unit) {
        if (isFinishing || isDestroyed) return
        try {
            bgExecutor.execute(block)
        } catch (_: RejectedExecutionException) {
            // Activity shutting down
        }
    }

    private fun safeEvalJs(js: String) {
        runOnUiThread {
            if (!isFinishing && !isDestroyed && ::webView.isInitialized) {
                try {
                    webView.evaluateJavascript(js, null)
                } catch (_: Exception) {}
            }
        }
    }

    private fun resolveTargetAccount(fallbackEmail: String? = null): GoogleSignInAccount? {
        val last = GoogleSignIn.getLastSignedInAccount(this)
        if (last != null) {
            if (fallbackEmail.isNullOrBlank() || last.email.equals(fallbackEmail, ignoreCase = true)) {
                return last
            }
        }
        return pendingAccount
    }

    private fun resolveEmail(account: GoogleSignInAccount?): String? {
        return account?.email ?: pendingEmail
    }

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
            val data = result.data
            val clip = data?.clipData
            val uris = when {
                clip != null && clip.itemCount > 0 -> Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                data?.data != null -> arrayOf(data.data!!)
                else -> emptyArray()
            }
            callback.onReceiveValue(uris)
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
                pendingEmail = account.email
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
        val account = resolveTargetAccount(pendingEmail)
        if (result.resultCode == RESULT_OK && account != null) {
            fetchDriveTokenInBackground(account, isRefresh = false)
        } else {
            sendAuthCallback(JSONObject().put("error", "Google Drive permission was not granted."))
        }
    }

    private val calendarConsentLauncher: ActivityResultLauncher<Intent> = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val account = resolveTargetAccount(pendingEmail)
        val email = resolveEmail(account)
        if (result.resultCode == RESULT_OK && !email.isNullOrBlank()) {
            fetchScopedTokenInBackground(
                email = email,
                account = account,
                scope = OAUTH_CALENDAR_SCOPE,
                label = "Google Calendar",
                onResult = ::sendCalendarTokenCallback,
                onConsent = { intent -> calendarConsentLauncher.launch(intent) }
            )
        } else {
            sendCalendarTokenCallback(JSONObject().put("error", "Google Calendar permission was not granted."))
        }
    }

    private val gmailConsentLauncher: ActivityResultLauncher<Intent> = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val account = resolveTargetAccount(pendingEmail)
        val email = resolveEmail(account)
        if (result.resultCode == RESULT_OK && !email.isNullOrBlank()) {
            fetchScopedTokenInBackground(
                email = email,
                account = account,
                scope = OAUTH_GMAIL_SEND_SCOPE,
                label = "Gmail send",
                onResult = ::sendGmailTokenCallback,
                onConsent = { intent -> gmailConsentLauncher.launch(intent) }
            )
        } else {
            sendGmailTokenCallback(JSONObject().put("error", "Gmail send permission was not granted."))
        }
    }

    private fun fetchScopedTokenInBackground(
        email: String,
        account: GoogleSignInAccount?,
        scope: String,
        label: String,
        onResult: (JSONObject) -> Unit,
        onConsent: (Intent) -> Unit
    ) {
        safeRunBg {
            try {
                val androidAccount = account?.account ?: Account(email, "com.google")
                val token = GoogleAuthUtil.getToken(this, androidAccount, scope)
                val payload = JSONObject()
                    .put("email", email)
                    .put("accessToken", token)
                    .put("expiresIn", 3000)
                onResult(payload)
            } catch (recoverable: UserRecoverableAuthException) {
                val intent = recoverable.intent
                if (intent != null) {
                    pendingAccount = account
                    pendingEmail = email
                    runOnUiThread {
                        if (!isFinishing && !isDestroyed) onConsent(intent)
                    }
                } else {
                    onResult(JSONObject().put("error", "$label access needs one-time approval."))
                }
            } catch (e: Exception) {
                onResult(JSONObject().put("error", e.message ?: "Failed to obtain $label token."))
            }
        }
    }

    private fun fetchDriveTokenInBackground(account: GoogleSignInAccount, isRefresh: Boolean) {
        val email = account.email ?: return
        safeRunBg {
            try {
                val androidAccount = account.account ?: Account(email, "com.google")
                // Request ALL Google APIs (Drive + Calendar + Gmail Send) in ONE single consent prompt.
                // Gracefully fall back to Drive-only if Calendar/Gmail scopes aren't approved yet.
                var grantedScope = ALL_GOOGLE_SCOPES
                val token = try {
                    GoogleAuthUtil.getToken(this, androidAccount, OAUTH_ALL_SCOPES)
                } catch (recoverable: UserRecoverableAuthException) {
                    throw recoverable
                } catch (_: Exception) {
                    grantedScope = DRIVE_FILE_SCOPE
                    GoogleAuthUtil.getToken(this, androidAccount, OAUTH_DRIVE_SCOPE)
                }
                val payload = JSONObject()
                    .put("sub", account.id ?: email)
                    .put("email", email)
                    .put("name", account.displayName ?: email.substringBefore("@"))
                    .put("picture", account.photoUrl?.toString() ?: "")
                    .put("accessToken", token)
                    .put("scope", grantedScope)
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
                    pendingEmail = email
                    runOnUiThread {
                        if (!isFinishing && !isDestroyed) driveConsentLauncher.launch(intent)
                    }
                } else {
                    val err = JSONObject().put("error", "Google permissions need one-time approval.")
                    if (isRefresh) sendTokenCallback(err) else sendAuthCallback(err)
                }
            } catch (e: Exception) {
                val err = JSONObject().put("error", e.message ?: "Failed to obtain Google token.")
                if (isRefresh) sendTokenCallback(err) else sendAuthCallback(err)
            }
        }
    }

    private fun sendAuthCallback(json: JSONObject) {
        safeEvalJs("window.__patprsNativeAuthCallback && window.__patprsNativeAuthCallback(${json});")
    }

    private fun sendTokenCallback(json: JSONObject) {
        safeEvalJs("window.__patprsNativeTokenCallback && window.__patprsNativeTokenCallback(${json});")
    }

    private fun sendCalendarTokenCallback(json: JSONObject) {
        safeEvalJs("window.__patprsNativeCalendarTokenCallback && window.__patprsNativeCalendarTokenCallback(${json});")
    }

    private fun sendGmailTokenCallback(json: JSONObject) {
        safeEvalJs("window.__patprsNativeGmailTokenCallback && window.__patprsNativeGmailTokenCallback(${json});")
    }

    inner class NativeBridge {
        @JavascriptInterface
        fun saveFile(filename: String, mime: String, content: String) {
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                val share = Intent(Intent.ACTION_SEND).apply {
                    type = if (mime.isNotBlank()) mime else "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, filename)
                    putExtra(Intent.EXTRA_TEXT, content)
                }
                try {
                    startActivity(Intent.createChooser(share, "Export $filename"))
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun openBinaryFile(filename: String, mime: String, base64Data: String) {
            if (base64Data.isBlank()) return
            safeRunBg {
                try {
                    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                    if (bytes.isEmpty() || bytes.size > 5 * 1024 * 1024) return@safeRunBg
                    val safeName = filename.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]+"), "_").trim().ifBlank { "attachment" }.take(120)
                    val dir = File(cacheDir, "attachments").apply { mkdirs() }
                    dir.listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 24 * 60 * 60 * 1000L }?.forEach { it.delete() }
                    val outFile = File(dir, safeName)
                    outFile.writeBytes(bytes)
                    val uri = FileProvider.getUriForFile(this@MainActivity, "${packageName}.fileprovider", outFile)
                    val resolvedMime = mime.ifBlank { "application/octet-stream" }
                    runOnUiThread {
                        if (isFinishing || isDestroyed) return@runOnUiThread
                        val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                            setDataAndType(uri, resolvedMime)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        try {
                            startActivity(Intent.createChooser(viewIntent, "Open $safeName"))
                        } catch (_: Exception) {
                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                type = resolvedMime
                                putExtra(Intent.EXTRA_STREAM, uri)
                                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            }
                            try {
                                startActivity(Intent.createChooser(shareIntent, "Share $safeName"))
                            } catch (_: Exception) {}
                        }
                    }
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun shareEmailWithPdf(to: String, cc: String, subject: String, body: String, filename: String, base64Pdf: String) {
            if (base64Pdf.isBlank()) return
            safeRunBg {
                try {
                    val bytes = Base64.decode(base64Pdf, Base64.DEFAULT)
                    if (bytes.isEmpty() || bytes.size > 5 * 1024 * 1024) return@safeRunBg
                    val safeName = filename.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f]+"), "_").trim().ifBlank { "patprs_report.pdf" }.take(120)
                    val dir = File(cacheDir, "attachments").apply { mkdirs() }
                    val outFile = File(dir, safeName)
                    outFile.writeBytes(bytes)
                    val uri = FileProvider.getUriForFile(this@MainActivity, "${packageName}.fileprovider", outFile)
                    runOnUiThread {
                        if (isFinishing || isDestroyed) return@runOnUiThread
                        val emailIntent = Intent(Intent.ACTION_SEND).apply {
                            type = "application/pdf"
                            if (to.isNotBlank()) putExtra(Intent.EXTRA_EMAIL, arrayOf(to.trim()))
                            if (cc.isNotBlank()) putExtra(Intent.EXTRA_CC, arrayOf(cc.trim()))
                            putExtra(Intent.EXTRA_SUBJECT, subject)
                            putExtra(Intent.EXTRA_TEXT, body)
                            putExtra(Intent.EXTRA_STREAM, uri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        try {
                            startActivity(Intent.createChooser(emailIntent, "Share Report PDF"))
                        } catch (_: Exception) {}
                    }
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun startNativeGoogleSignIn() {
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                googleSignInClient.signOut().addOnCompleteListener {
                    if (!isFinishing && !isDestroyed) {
                        googleSignInLauncher.launch(googleSignInClient.signInIntent)
                    }
                }
            }
        }

        @JavascriptInterface
        fun clearNativeToken(token: String) {
            if (token.isBlank()) return
            safeRunBg {
                try {
                    GoogleAuthUtil.clearToken(this@MainActivity, token)
                } catch (_: Exception) {}
            }
        }

        @JavascriptInterface
        fun refreshNativeGoogleToken(email: String) {
            val last = resolveTargetAccount(email)
            if (last != null && last.email.equals(email, ignoreCase = true)) {
                fetchDriveTokenInBackground(last, isRefresh = true)
            } else {
                sendTokenCallback(JSONObject().put("error", "Please reconnect your Google account."))
            }
        }

        @JavascriptInterface
        fun requestCalendarToken(email: String) {
            val last = resolveTargetAccount(email)
            if (last != null && last.email.equals(email, ignoreCase = true)) {
                pendingEmail = email
                fetchScopedTokenInBackground(
                    email = email,
                    account = last,
                    scope = OAUTH_CALENDAR_SCOPE,
                    label = "Google Calendar",
                    onResult = ::sendCalendarTokenCallback,
                    onConsent = { intent -> calendarConsentLauncher.launch(intent) }
                )
            } else {
                sendCalendarTokenCallback(JSONObject().put("error", "Please sign in with Google first."))
            }
        }

        @JavascriptInterface
        fun requestGmailSendToken(email: String) {
            val last = resolveTargetAccount(email)
            if (last != null && last.email.equals(email, ignoreCase = true)) {
                pendingEmail = email
                fetchScopedTokenInBackground(
                    email = email,
                    account = last,
                    scope = OAUTH_GMAIL_SEND_SCOPE,
                    label = "Gmail send",
                    onResult = ::sendGmailTokenCallback,
                    onConsent = { intent -> gmailConsentLauncher.launch(intent) }
                )
            } else {
                sendGmailTokenCallback(JSONObject().put("error", "Please sign in with Google first."))
            }
        }

        @JavascriptInterface
        fun nativeGoogleSignOut() {
            runOnUiThread {
                googleSignInClient.signOut()
                pendingAccount = null
                pendingEmail = null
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
                if (::webView.isInitialized) {
                    webView.performHapticFeedback(
                        HapticFeedbackConstants.CLOCK_TICK,
                        HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
                    )
                }
            }
        }
    }

    private fun applySystemBars(isLight: Boolean) {
        val bg = if (isLight) Color.parseColor("#f8fafc") else Color.parseColor("#090d14")
        if (::rootContainer.isInitialized) rootContainer.setBackgroundColor(bg)
        if (::webView.isInitialized) webView.setBackgroundColor(bg)
        @Suppress("DEPRECATION")
        window.statusBarColor = bg
        @Suppress("DEPRECATION")
        window.navigationBarColor = bg
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = isLight
        controller.isAppearanceLightNavigationBars = isLight
    }

    private fun sanitizeLaunchAction(raw: String?): String? {
        return if (raw != null && ALLOWED_LAUNCH_ACTIONS.contains(raw)) raw else null
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        if (!pendingEmail.isNullOrBlank()) {
            outState.putString(KEY_PENDING_EMAIL, pendingEmail)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val action = sanitizeLaunchAction(intent.getStringExtra("launch_action")) ?: return
        pendingLaunchAction = action
        val quoted = JSONObject.quote(action)
        safeEvalJs("if (window.__patprsHandleLaunch) { if (window.PATPRS_NATIVE && window.PATPRS_NATIVE.consumeLaunchAction) window.PATPRS_NATIVE.consumeLaunchAction(); window.__patprsHandleLaunch($quoted); }")
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pendingEmail = savedInstanceState?.getString(KEY_PENDING_EMAIL)
        pendingLaunchAction = sanitizeLaunchAction(intent?.getStringExtra("launch_action"))
        ReminderReceiver.ensureChannel(this)
        val prefs = getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE)
        if (!prefs.contains(ReminderReceiver.KEY_ENABLED)) {
            ReminderReceiver.schedule(this, true, 180)
        }

        val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestEmail()
            .requestProfile()
            .requestScopes(
                Scope(DRIVE_FILE_SCOPE),
                Scope(CALENDAR_EVENTS_ONLY),
                Scope(CALENDAR_LIST_SCOPE),
                Scope(GMAIL_SEND_SCOPE)
            )
            .build()
        googleSignInClient = GoogleSignIn.getClient(this, gso)

        // Android 15 (targetSdk 35) edge-to-edge safe inset container
        WindowCompat.setDecorFitsSystemWindows(window, false)
        rootContainer = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#090d14"))
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            overScrollMode = View.OVER_SCROLL_NEVER
            setBackgroundColor(Color.parseColor("#090d14"))
        }
        rootContainer.addView(webView)
        setContentView(rootContainer)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
            )
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
            windowInsets
        }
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
                    if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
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
                if (isFinishing || isDestroyed || !::webView.isInitialized) return
                webView.evaluateJavascript("window.__patprsHandleBack ? window.__patprsHandleBack() : 'exit';") { result ->
                    if (isFinishing || isDestroyed) return@evaluateJavascript
                    if (result != "\"handled\"") {
                        runOnUiThread {
                            try {
                                isEnabled = false
                                onBackPressedDispatcher.onBackPressed()
                            } finally {
                                if (!isFinishing && !isDestroyed) isEnabled = true
                            }
                        }
                    }
                }
            }
        })
    }

    override fun onDestroy() {
        bgExecutor.shutdown()
        if (::webView.isInitialized) {
            webView.destroy()
        }
        super.onDestroy()
    }
}
