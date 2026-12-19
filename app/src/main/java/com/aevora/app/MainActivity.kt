package com.aevora.app

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private lateinit var loadingView: FrameLayout
    private lateinit var errorScrollView: ScrollView
    private lateinit var errorTitleView: TextView
    private lateinit var errorMessageView: TextView
    private lateinit var urlInput: EditText
    private lateinit var urlHintView: TextView

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var hasMainFrameError: Boolean = false
    private lateinit var activeUrl: String

    private val prefs by lazy {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
    }

    private val allowedHost: String?
        get() = Uri.parse(activeUrl).host

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        filePathCallback?.onReceiveValue(uris)
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        activeUrl = normalizeHttpsUrl(prefs.getString(KEY_SERVER_URL, null))
            ?: BuildConfig.WEB_APP_URL

        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(COLOR_OBSIDIAN)
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
            windowInsets
        }

        webView = WebView(this).apply {
            setBackgroundColor(COLOR_OBSIDIAN)
            visibility = View.INVISIBLE
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = false
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                mediaPlaybackRequiresUserGesture = true
                useWideViewPort = true
                loadWithOverviewMode = true
                cacheMode = WebSettings.LOAD_DEFAULT
            }

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    if (uri.scheme == "https" && uri.host == allowedHost) {
                        return false
                    }
                    if (uri.scheme == "https" || uri.scheme == "http") {
                        return try {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                            true
                        } catch (_: Exception) {
                            true
                        }
                    }
                    return true
                }

                override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                    super.onPageStarted(view, url, favicon)
                    hasMainFrameError = false
                    loadingView.visibility = View.VISIBLE
                    errorScrollView.visibility = View.GONE
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    loadingView.visibility = View.GONE
                    if (!hasMainFrameError) {
                        errorScrollView.visibility = View.GONE
                        webView.visibility = View.VISIBLE
                    }
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true) {
                        val desc = error?.description?.toString()?.takeIf { it.isNotBlank() }
                            ?: "Unable to reach the server."
                        showErrorState(
                            title = "Unable to connect",
                            message = "$desc\n\nTarget URL:\n$activeUrl"
                        )
                    }
                }

                override fun onReceivedHttpError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    errorResponse: WebResourceResponse?
                ) {
                    if (request?.isForMainFrame == true) {
                        val code = errorResponse?.statusCode ?: 0
                        if (code >= 400) {
                            val detail = when (code) {
                                404 -> "This AEVORA URL returned HTTP 404 (not deployed or not shared yet). Publish or share your app first, or enter your live HTTPS URL below."
                                401, 403 -> "This server URL requires sign-in or access permission (HTTP $code). Use your public published HTTPS URL below."
                                in 500..599 -> "The server is temporarily unavailable (HTTP $code). Please retry in a moment."
                                else -> "The server returned HTTP $code."
                            }
                            showErrorState(
                                title = "Server returned HTTP $code",
                                message = "$detail\n\nTarget URL:\n$activeUrl"
                            )
                        }
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    val intent = fileChooserParams?.createIntent()
                    if (intent == null) {
                        this@MainActivity.filePathCallback = null
                        return false
                    }
                    this@MainActivity.filePathCallback = filePathCallback
                    return try {
                        fileChooserLauncher.launch(intent)
                        true
                    } catch (_: Exception) {
                        this@MainActivity.filePathCallback?.onReceiveValue(null)
                        this@MainActivity.filePathCallback = null
                        false
                    }
                }
            }
        }

        loadingView = FrameLayout(this).apply {
            setBackgroundColor(COLOR_OBSIDIAN)
            addView(
                ProgressBar(this@MainActivity).apply {
                    isIndeterminate = true
                },
                FrameLayout.LayoutParams(dp(40), dp(40), Gravity.CENTER)
            )
        }

        errorScrollView = buildErrorView()

        root.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        root.addView(
            errorScrollView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        root.addView(
            loadingView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        setContentView(root)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.visibility == View.VISIBLE && webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        loadTargetUrl(activeUrl)
    }

    private fun buildErrorView(): ScrollView {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundColor(COLOR_OBSIDIAN)
            setPadding(dp(28), dp(48), dp(28), dp(48))

            addView(TextView(this@MainActivity).apply {
                text = "AEVORA"
                textSize = 26f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                setTextColor(COLOR_IVORY)
                letterSpacing = 0.24f
                gravity = Gravity.CENTER
            })

            addView(TextView(this@MainActivity).apply {
                text = "BEYOND CONNECTION"
                textSize = 11f
                setTextColor(COLOR_GOLD)
                letterSpacing = 0.18f
                gravity = Gravity.CENTER
                setPadding(0, dp(6), 0, dp(28))
            })

            errorTitleView = TextView(this@MainActivity).apply {
                textSize = 18f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                setTextColor(COLOR_IVORY)
                gravity = Gravity.CENTER
            }
            addView(errorTitleView)

            errorMessageView = TextView(this@MainActivity).apply {
                textSize = 13.5f
                setTextColor(COLOR_MUTED)
                gravity = Gravity.CENTER
                setLineSpacing(dp(4).toFloat(), 1f)
                setPadding(0, dp(12), 0, dp(28))
            }
            addView(errorMessageView)

            val retryButton = Button(this@MainActivity).apply {
                text = "Retry Connection"
                isAllCaps = false
                textSize = 14.5f
                typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
                setTextColor(COLOR_OBSIDIAN)
                background = roundedBox(COLOR_GOLD, Color.TRANSPARENT, dp(10))
                setPadding(dp(24), dp(14), dp(24), dp(14))
                setOnClickListener {
                    loadTargetUrl(activeUrl)
                }
            }
            addView(
                retryButton,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            addView(TextView(this@MainActivity).apply {
                text = "Server URL (HTTPS)"
                textSize = 12f
                setTextColor(COLOR_MUTED)
                setPadding(0, dp(32), 0, dp(8))
            }, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ))

            urlInput = EditText(this@MainActivity).apply {
                setText(activeUrl)
                hint = "https://your-aevora-url.run.app"
                setHintTextColor(COLOR_MUTED)
                setTextColor(COLOR_IVORY)
                textSize = 13f
                inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
                isSingleLine = true
                background = roundedBox(COLOR_SURFACE, COLOR_BORDER, dp(10))
                setPadding(dp(14), dp(12), dp(14), dp(12))
            }
            addView(
                urlInput,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            urlHintView = TextView(this@MainActivity).apply {
                text = "Paste your published HTTPS URL and tap Connect."
                textSize = 12f
                setTextColor(COLOR_MUTED)
                setPadding(0, dp(8), 0, dp(14))
            }
            addView(
                urlHintView,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            val saveButton = Button(this@MainActivity).apply {
                text = "Connect to URL"
                isAllCaps = false
                textSize = 14f
                setTextColor(COLOR_IVORY)
                background = roundedBox(COLOR_SURFACE, COLOR_BORDER, dp(10))
                setPadding(dp(24), dp(12), dp(24), dp(12))
                setOnClickListener {
                    val normalized = normalizeHttpsUrl(urlInput.text?.toString())
                    if (normalized == null) {
                        urlHintView.text = "Please enter a valid https:// URL."
                        urlHintView.setTextColor(COLOR_ERROR)
                        return@setOnClickListener
                    }
                    urlHintView.text = "Saved. Connecting..."
                    urlHintView.setTextColor(COLOR_GOLD)
                    activeUrl = normalized
                    prefs.edit().putString(KEY_SERVER_URL, normalized).apply()
                    loadTargetUrl(normalized)
                }
            }
            addView(
                saveButton,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
            )

            val resetButton = Button(this@MainActivity).apply {
                text = "Reset to Default URL"
                isAllCaps = false
                textSize = 12.5f
                setTextColor(COLOR_MUTED)
                setBackgroundColor(Color.TRANSPARENT)
                setPadding(0, dp(14), 0, 0)
                setOnClickListener {
                    prefs.edit().remove(KEY_SERVER_URL).apply()
                    activeUrl = BuildConfig.WEB_APP_URL
                    urlInput.setText(activeUrl)
                    urlHintView.text = "Reset to default URL."
                    urlHintView.setTextColor(COLOR_MUTED)
                    loadTargetUrl(activeUrl)
                }
            }
            addView(resetButton)
        }

        return ScrollView(this).apply {
            isFillViewport = true
            setBackgroundColor(COLOR_OBSIDIAN)
            visibility = View.GONE
            addView(container)
        }
    }

    private fun showErrorState(title: String, message: String) {
        hasMainFrameError = true
        loadingView.visibility = View.GONE
        webView.visibility = View.GONE
        errorTitleView.text = title
        errorMessageView.text = message
        urlInput.setText(activeUrl)
        errorScrollView.visibility = View.VISIBLE
    }

    private fun loadTargetUrl(url: String) {
        hasMainFrameError = false
        errorScrollView.visibility = View.GONE
        webView.visibility = View.INVISIBLE
        loadingView.visibility = View.VISIBLE
        webView.loadUrl(url)
    }

    private fun normalizeHttpsUrl(raw: String?): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return null
        val uri = Uri.parse(trimmed)
        if (!"https".equals(uri.scheme, ignoreCase = true)) return null
        if (uri.host.isNullOrBlank()) return null
        return trimmed
    }

    private fun roundedBox(fillColor: Int, strokeColor: Int, radiusPx: Int): GradientDrawable {
        return GradientDrawable().apply {
            setColor(fillColor)
            cornerRadius = radiusPx.toFloat()
            if (strokeColor != Color.TRANSPARENT) {
                setStroke(dp(1), strokeColor)
            }
        }
    }

    private fun dp(value: Int): Int {
        return (value * resources.displayMetrics.density).toInt()
    }

    override fun onDestroy() {
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView.destroy()
        super.onDestroy()
    }

    companion object {
        private const val PREFS_NAME = "aevora_prefs"
        private const val KEY_SERVER_URL = "server_url"

        private val COLOR_OBSIDIAN = Color.parseColor("#0B0B0D")
        private val COLOR_SURFACE = Color.parseColor("#141418")
        private val COLOR_BORDER = Color.parseColor("#2A2A32")
        private val COLOR_IVORY = Color.parseColor("#F4F0E8")
        private val COLOR_MUTED = Color.parseColor("#A69F93")
        private val COLOR_GOLD = Color.parseColor("#C6A769")
        private val COLOR_ERROR = Color.parseColor("#D97A7A")
    }
}
