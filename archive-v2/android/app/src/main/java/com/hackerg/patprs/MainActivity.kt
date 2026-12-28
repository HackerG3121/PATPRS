package com.hackerg.patprs

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import java.io.File

/**
 * PATPRS 2.0 — Native Android Shell (Dual-Mode)
 *
 * Mode 1 (Default): Loads the complete 19-module app offline from
 *   file:///android_asset/www/index.html (persistent localStorage DB).
 * Mode 2 (Optional): Loads the user's private Live Google Sheets Web App URL
 *   with Google sign-in cookies enabled.
 *
 * Tap the small top-right mode badge ("LOCAL" / "CLOUD") anytime to switch.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var modePill: TextView
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val prefs by lazy { getSharedPreferences("patprs_prefs", Context.MODE_PRIVATE) }

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = fileUploadCallback ?: return@registerForActivityResult
            fileUploadCallback = null
            if (result.resultCode == RESULT_OK && result.data != null) {
                val uri = result.data?.data
                callback.onReceiveValue(if (uri != null) arrayOf(uri) else emptyArray())
            } else {
                callback.onReceiveValue(emptyArray())
            }
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#0A0E14")
        window.navigationBarColor = Color.parseColor("#10161F")

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0A0E14"))
        }

        // Open synced Live Google Sheets Web App by default (real Google login in Chrome),
        // keeping the full 19-module Local Offline app one tap away via "LOCAL ▾".
        if (prefs.getBoolean("cloud_mode_v2", true) && !intent.getBooleanExtra("force_local", false)) {
            openCloudInTrustedBrowser()
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0A0E14"))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = true
                allowContentAccess = true
                cacheMode = WebSettings.LOAD_DEFAULT
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                setSupportMultipleWindows(false)
                useWideViewPort = true
                loadWithOverviewMode = true
                textZoom = 100
            }

            // Enable cookies for optional Live Google Sheets Web App sign-in
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            addJavascriptInterface(NativeBridge(this@MainActivity), "PatprsNative")

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    val host = uri.host ?: ""
                    val scheme = uri.scheme ?: ""
                    // Keep app assets and Google auth/Apps Script flows inside WebView
                    if (scheme == "file" ||
                        host.endsWith("script.google.com") ||
                        host.endsWith("script.googleusercontent.com") ||
                        host.endsWith("accounts.google.com") ||
                        host.endsWith("google.com")
                    ) {
                        return false
                    }
                    // Open external reference links (e.g., GitHub, docs) in browser
                    if (scheme == "https" || scheme == "http") {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        return true
                    }
                    return true
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    fileUploadCallback?.onReceiveValue(emptyArray())
                    fileUploadCallback = filePathCallback
                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                    }
                    return try {
                        fileChooserLauncher.launch(Intent.createChooser(intent, "Select Backup or CSV File"))
                        true
                    } catch (_e: Exception) {
                        fileUploadCallback = null
                        false
                    }
                }
            }
        }

        // Subtle draggable-free native pill to switch Local <-> Live Cloud Web App
        modePill = TextView(this).apply {
            textSize = 10f
            setTextColor(Color.parseColor("#22D3EE"))
            setBackgroundColor(Color.parseColor("#CC10161F"))
            setPadding(20, 8, 20, 8)
            elevation = 8f
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                gravity = Gravity.TOP or Gravity.END
                setMargins(0, 12, 16, 0)
            }
            setOnClickListener { showModeDialog() }
        }

        root.addView(webView)
        root.addView(modePill)
        setContentView(root)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        loadCurrentMode()
    }

    private fun isCloudMode(): Boolean = prefs.getBoolean("cloud_mode_v2", true)

    /**
     * Opens the private Google Apps Script Web App in the phone's trusted browser (Chrome)
     * so Google Sign-In works cleanly without WebView disallowed_useragent errors,
     * keeping phone and laptop 100% synced to the exact same Google Sheet.
     */
    private fun openCloudInTrustedBrowser() {
        val url = prefs.getString("cloud_url", DEFAULT_CLOUD_URL) ?: DEFAULT_CLOUD_URL
        try {
            val browserIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(browserIntent)
            Toast.makeText(
                this,
                "Opening synced PATPRS Cloud (same Google Sheet as laptop)",
                Toast.LENGTH_SHORT
            ).show()
        } catch (e: Exception) {
            Toast.makeText(this, "No browser found: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun loadCurrentMode() {
        modePill.text = if (isCloudMode()) "CLOUD ▾" else "LOCAL ▾"
        modePill.setTextColor(
            Color.parseColor(if (isCloudMode()) "#10B981" else "#22D3EE")
        )
        // WebView stays loaded with the fast offline 19-module app as fallback/offline companion
        webView.loadUrl(LOCAL_BUNDLE_URL)
    }

    private fun showModeDialog() {
        val items = arrayOf(
            "Open Live Google Sheets Sync (Recommended — Same as Laptop)",
            "Use Local Offline Mode (On-Device Only)",
            "Reload Offline View"
        )
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("PATPRS 2.0 Sync Mode")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> {
                        prefs.edit().putBoolean("cloud_mode_v2", true).apply()
                        modePill.text = "CLOUD ▾"
                        modePill.setTextColor(Color.parseColor("#10B981"))
                        openCloudInTrustedBrowser()
                    }
                    1 -> {
                        prefs.edit().putBoolean("cloud_mode_v2", false).apply()
                        modePill.text = "LOCAL ▾"
                        modePill.setTextColor(Color.parseColor("#22D3EE"))
                        webView.loadUrl(LOCAL_BUNDLE_URL)
                    }
                    2 -> webView.reload()
                }
            }
            .show()
    }

    /**
     * Safe native bridge allowing Backup JSON & CSV exports to open Android's Share/Save sheet.
     */
    inner class NativeBridge(private val ctx: Context) {
        @JavascriptInterface
        fun saveFile(filename: String, content: String, mime: String) {
            runOnUiThread {
                try {
                    val safeName = filename.replace(Regex("[^A-Za-z0-9._\\-]"), "_")
                    val dir = File(ctx.cacheDir, "exports").apply { mkdirs() }
                    val out = File(dir, safeName)
                    out.writeText(content, Charsets.UTF_8)

                    val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", out)
                    val share = Intent(Intent.ACTION_SEND).apply {
                        type = if (mime.contains("csv")) "text/csv" else "application/json"
                        putExtra(Intent.EXTRA_STREAM, uri)
                        putExtra(Intent.EXTRA_SUBJECT, safeName)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    ctx.startActivity(Intent.createChooser(share, "Save / Share $safeName"))
                } catch (e: Exception) {
                    Toast.makeText(ctx, "Export failed: ${e.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    companion object {
        private const val LOCAL_BUNDLE_URL = "file:///android_asset/www/index.html"
        // AccountChooser prevents Google Drive "page not found" errors when a phone
        // has multiple Google accounts and giriarumugam3121@gmail.com is not index 0.
        private const val DEFAULT_CLOUD_URL =
            "https://accounts.google.com/AccountChooser?Email=giriarumugam3121@gmail.com&continue=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FAKfycbyRM8vTlTlzqui6ugKxMEDemLJTZ8nSA-Y_UQc-6QF7xBzN7JHuG2UGpiOoPrxH0WYCUg%2Fexec"
    }
}
