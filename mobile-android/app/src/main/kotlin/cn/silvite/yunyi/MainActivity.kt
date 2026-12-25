package cn.silvite.yunyi

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.LayerDrawable
import android.graphics.drawable.ClipDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.os.SystemClock
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : ComponentActivity() {

  companion object {
    private const val HOME_URL = "https://yunyi.silvite.cn"
    private const val APP_HOST = "yunyi.silvite.cn"
    private const val APP_VERSION = "1.0.0"
    private const val USER_AGENT_TAG = "YunYiApp/$APP_VERSION"
    private const val BG_DARK = 0xFF111215.toInt()
    private const val CMD_DARK = 0xFF0D0E11.toInt()
    private const val SIGNAL_YELLOW = 0xFFFFFA00.toInt()
    private const val INK_LIGHT = 0xFFEDEDED.toInt()
    private const val INK_MUTED = 0xFFA3A3A3.toInt()
  }

  private lateinit var webView: WebView
  private lateinit var progressBar: ProgressBar
  private lateinit var errorView: LinearLayout

  private var filePathCallback: ValueCallback<Array<Uri>>? = null
  private var lastBackPressedMs: Long = 0L
  private var mainFrameError = false

  private val fileChooserLauncher = registerForActivityResult(
    ActivityResultContracts.StartActivityForResult()
  ) { result ->
    val callback = filePathCallback ?: return@registerForActivityResult
    filePathCallback = null
    if (result.resultCode != RESULT_OK || result.data == null) {
      callback.onReceiveValue(null)
      return@registerForActivityResult
    }
    val data = result.data!!
    val clipData = data.clipData
    val uris = when {
      clipData != null && clipData.itemCount > 0 ->
        Array(clipData.itemCount) { i -> clipData.getItemAt(i).uri }
      data.data != null -> arrayOf(data.data!!)
      else -> null
    }
    callback.onReceiveValue(uris)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    // Edge-to-edge dark graphite chrome
    WindowCompat.setDecorFitsSystemWindows(window, false)
    window.statusBarColor = CMD_DARK
    window.navigationBarColor = BG_DARK
    WindowInsetsControllerCompat(window, window.decorView).apply {
      isAppearanceLightStatusBars = false
      isAppearanceLightNavigationBars = false
    }

    val root = FrameLayout(this).apply {
      setBackgroundColor(BG_DARK)
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }

    // Apply system bars + IME safe area insets so punch-hole, gesture bar, and soft keyboard fit smoothly
    ViewCompat.setOnApplyWindowInsetsListener(root) { view, windowInsets ->
      val sysBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars())
      val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
      view.setPadding(
        sysBars.left,
        sysBars.top,
        sysBars.right,
        maxOf(sysBars.bottom, ime.bottom)
      )
      windowInsets
    }

    webView = WebView(this).apply {
      setBackgroundColor(BG_DARK)
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }

    progressBar = buildProgressBar()
    errorView = buildErrorView()

    root.addView(webView)
    root.addView(progressBar)
    root.addView(errorView)
    setContentView(root)

    configureWebView(webView)
    registerBackHandler()

    if (savedInstanceState != null) {
      webView.restoreState(savedInstanceState)
    } else {
      webView.loadUrl(HOME_URL)
    }
  }

  private fun dp(value: Int): Int {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      resources.displayMetrics
    ).toInt()
  }

  private fun buildProgressBar(): ProgressBar {
    return ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
      max = 100
      progress = 0
      visibility = View.GONE
      val bg = ColorDrawable(Color.TRANSPARENT)
      val fg = ClipDrawable(ColorDrawable(SIGNAL_YELLOW), Gravity.START, ClipDrawable.HORIZONTAL)
      progressDrawable = LayerDrawable(arrayOf(bg, fg)).apply {
        setId(0, android.R.id.background)
        setId(1, android.R.id.progress)
      }
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        dp(2),
        Gravity.TOP
      )
    }
  }

  private fun buildErrorView(): LinearLayout {
    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(BG_DARK)
      setPadding(dp(28), dp(28), dp(28), dp(28))
      visibility = View.GONE
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }

    val eyebrow = TextView(this).apply {
      text = "// CONNECTION_ERROR"
      setTextColor(SIGNAL_YELLOW)
      typeface = Typeface.MONOSPACE
      textSize = 12f
      gravity = Gravity.CENTER
    }

    val title = TextView(this).apply {
      text = "网络连接失败"
      setTextColor(INK_LIGHT)
      typeface = Typeface.DEFAULT_BOLD
      textSize = 20f
      gravity = Gravity.CENTER
      setPadding(0, dp(10), 0, dp(6))
    }

    val subtitle = TextView(this).apply {
      text = "无法连接到云驿 API 服务器，请检查网络后重试。"
      setTextColor(INK_MUTED)
      textSize = 13f
      gravity = Gravity.CENTER
      setPadding(0, 0, 0, dp(22))
    }

    val retryBtn = Button(this).apply {
      text = "重新加载"
      setTextColor(BG_DARK)
      setBackgroundColor(SIGNAL_YELLOW)
      typeface = Typeface.DEFAULT_BOLD
      textSize = 13f
      setPadding(dp(28), dp(10), dp(28), dp(10))
      setOnClickListener {
        mainFrameError = false
        errorView.visibility = View.GONE
        webView.visibility = View.VISIBLE
        if (webView.url.isNullOrBlank()) {
          webView.loadUrl(HOME_URL)
        } else {
          webView.reload()
        }
      }
    }

    container.addView(eyebrow)
    container.addView(title)
    container.addView(subtitle)
    container.addView(retryBtn)
    return container
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun configureWebView(view: WebView) {
    val cookieManager = CookieManager.getInstance()
    cookieManager.setAcceptCookie(true)
    cookieManager.setAcceptThirdPartyCookies(view, true)

    view.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      databaseEnabled = true
      allowContentAccess = true
      allowFileAccess = true
      mediaPlaybackRequiresUserGesture = false
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      cacheMode = WebSettings.LOAD_DEFAULT
      useWideViewPort = true
      loadWithOverviewMode = true
      setSupportZoom(false)
      builtInZoomControls = false
      displayZoomControls = false
      userAgentString = "$userAgentString $USER_AGENT_TAG"
    }

    view.addJavascriptInterface(YunYiBridge(), "YunYiBridge")

    view.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest
      ): Boolean {
        val uri = request.url ?: return false
        val scheme = uri.scheme?.lowercase() ?: return false
        val host = uri.host?.lowercase() ?: ""

        if (scheme == "http" || scheme == "https") {
          if (host == APP_HOST || host.endsWith(".$APP_HOST")) {
            return false
          }
          openExternalUri(uri)
          return true
        }

        openExternalUri(uri)
        return true
      }

      override fun onPageFinished(view: WebView?, url: String?) {
        super.onPageFinished(view, url)
        CookieManager.getInstance().flush()
        if (!mainFrameError) {
          errorView.visibility = View.GONE
          webView.visibility = View.VISIBLE
        }
      }

      override fun onReceivedError(
        view: WebView?,
        request: WebResourceRequest?,
        error: WebResourceError?
      ) {
        super.onReceivedError(view, request, error)
        if (request?.isForMainFrame == true) {
          mainFrameError = true
          webView.visibility = View.INVISIBLE
          errorView.visibility = View.VISIBLE
        }
      }
    }

    view.webChromeClient = object : WebChromeClient() {
      override fun onProgressChanged(view: WebView?, newProgress: Int) {
        super.onProgressChanged(view, newProgress)
        if (newProgress >= 100) {
          progressBar.progress = 100
          progressBar.visibility = View.GONE
        } else {
          if (progressBar.visibility != View.VISIBLE) {
            progressBar.visibility = View.VISIBLE
          }
          progressBar.progress = newProgress
        }
      }

      override fun onShowFileChooser(
        webView: WebView?,
        filePathCallback: ValueCallback<Array<Uri>>?,
        fileChooserParams: FileChooserParams?
      ): Boolean {
        this@MainActivity.filePathCallback?.onReceiveValue(null)
        this@MainActivity.filePathCallback = filePathCallback

        val acceptTypes = fileChooserParams?.acceptTypes
          ?.filter { !it.isNullOrBlank() }
          ?.toTypedArray()
        val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
          addCategory(Intent.CATEGORY_OPENABLE)
          type = if (acceptTypes != null && acceptTypes.size == 1) acceptTypes[0] else "*/*"
          if (acceptTypes != null && acceptTypes.size > 1) {
            putExtra(Intent.EXTRA_MIME_TYPES, acceptTypes)
          }
          if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
          }
        }
        return try {
          fileChooserLauncher.launch(Intent.createChooser(intent, "选择文件"))
          true
        } catch (_: ActivityNotFoundException) {
          this@MainActivity.filePathCallback = null
          Toast.makeText(this@MainActivity, "未找到可用的文件选择器", Toast.LENGTH_SHORT).show()
          false
        }
      }
    }

    view.setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
      val uri = Uri.parse(url)
      if (uri.scheme == "http" || uri.scheme == "https") {
        try {
          val fileName = URLUtil.guessFileName(url, contentDisposition, mimetype)
          val request = DownloadManager.Request(uri).apply {
            setMimeType(mimetype)
            addRequestHeader("cookie", CookieManager.getInstance().getCookie(url))
            addRequestHeader("User-Agent", userAgent)
            setTitle(fileName)
            setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
          }
          val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
          dm.enqueue(request)
          Toast.makeText(this, "开始下载：$fileName", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
          openExternalUri(uri)
        }
      } else {
        openExternalUri(uri)
      }
    }
  }

  private fun openExternalUri(uri: Uri) {
    try {
      startActivity(Intent(Intent.ACTION_VIEW, uri))
    } catch (_: ActivityNotFoundException) {
      Toast.makeText(this, "未安装可打开此链接的应用", Toast.LENGTH_SHORT).show()
    }
  }

  private fun registerBackHandler() {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        if (webView.canGoBack()) {
          webView.goBack()
          return
        }
        val now = SystemClock.elapsedRealtime()
        if (now - lastBackPressedMs < 2000L) {
          finish()
        } else {
          lastBackPressedMs = now
          Toast.makeText(this@MainActivity, "再按一次退出云驿 API", Toast.LENGTH_SHORT).show()
        }
      }
    })
  }

  inner class YunYiBridge {
    @JavascriptInterface
    fun flushCookies() {
      CookieManager.getInstance().flush()
    }

    @JavascriptInterface
    fun isAppShell(): Boolean = true

    @JavascriptInterface
    fun getAppVersion(): String = APP_VERSION
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    webView.saveState(outState)
  }

  override fun onPause() {
    CookieManager.getInstance().flush()
    webView.onPause()
    super.onPause()
  }

  override fun onResume() {
    super.onResume()
    webView.onResume()
  }

  override fun onStop() {
    CookieManager.getInstance().flush()
    super.onStop()
  }

  override fun onDestroy() {
    webView.destroy()
    super.onDestroy()
  }
}
