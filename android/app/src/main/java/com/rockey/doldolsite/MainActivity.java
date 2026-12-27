package com.rockey.doldolsite;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.content.SharedPreferences;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceResponse;
import android.webkit.SslErrorHandler;
import android.net.http.SslError;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.util.Collections;
import android.webkit.DownloadListener;

public class MainActivity extends Activity {
    private static final String HOME_URL = "https://rockey-jason.github.io/doldol-site/";
    private static final String SITE_HOST = "rockey-jason.github.io";
    private static final String SITE_PATH = "/doldol-site/";
    private WebView webView;
    private WidgetAuthBridge widgetAuthBridge;
    private boolean widgetBridgeAvailable;
    private ValueCallback<Uri[]> uploadCallback;
    private static final int FILE_CHOOSER_REQUEST = 4102;
    private final Handler widgetSyncHandler = new Handler(Looper.getMainLooper());
    private final Runnable widgetSyncRunnable = new Runnable() {
        @Override public void run() {
            syncWidgetSessionFromPage();
            widgetSyncHandler.postDelayed(this, 25000L);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        configureSystemBars();

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(0, 0, 51));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }

        webView = new WebView(this);
        widgetAuthBridge = new WidgetAuthBridge(this);
        widgetBridgeAvailable = configureWidgetBridge(webView);
        if (!widgetBridgeAvailable) {
            Toast.makeText(this,
                    "위젯 로그인 연동을 위해 Android System WebView 업데이트가 필요합니다.",
                    Toast.LENGTH_LONG).show();
        }
        webView.setBackgroundColor(Color.rgb(0, 0, 16));
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            // Android WebView uses the website's Cache Storage for the
            // versioned Dori Life texture and the rest of the offline app shell.
            ServiceWorkerController.getInstance()
                    .getServiceWorkerWebSettings()
                    .setCacheMode(WebSettings.LOAD_DEFAULT);
        }
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setUserAgentString(settings.getUserAgentString() + " DoldolAndroidApp/1.0");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (isFirstPartySiteUrl(url)) syncWidgetSessionFromPage();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return routeUrl(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return routeUrl(Uri.parse(url));
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) showOfflinePage();
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                super.onReceivedHttpError(view, request, response);
                if (request.isForMainFrame() && response.getStatusCode() >= 500) showOfflinePage();
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback,
                                              FileChooserParams fileChooserParams) {
                if (uploadCallback != null) uploadCallback.onReceiveValue(null);
                uploadCallback = filePathCallback;
                try {
                    Intent intent = fileChooserParams.createIntent();
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException exception) {
                    uploadCallback = null;
                    return false;
                }
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                startActivity(intent);
            } catch (ActivityNotFoundException ignored) {
                // Leave the current page open if no compatible app can handle the download.
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(initialUrl());
        }
        WidgetPinCoordinator.updatePickerPreviews(this);
        WidgetWorkScheduler.ensurePeriodic(this);
        WidgetWorkScheduler.enqueueNow(this);
        handleWidgetSetupIntent(getIntent(), true);
    }

    @Override
    protected void onResume() {
        super.onResume();
        widgetSyncHandler.removeCallbacks(widgetSyncRunnable);
        widgetSyncHandler.postDelayed(widgetSyncRunnable, 2000L);
    }

    @Override
    protected void onPause() {
        widgetSyncHandler.removeCallbacks(widgetSyncRunnable);
        super.onPause();
    }

    private String initialUrl() {
        Uri uri = getIntent() == null ? null : getIntent().getData();
        return isFirstPartySiteUri(uri) ? uri.toString() : HOME_URL;
    }

    private boolean isFirstPartySiteUrl(String value) {
        try { return isFirstPartySiteUri(Uri.parse(value)); }
        catch (Exception ignored) { return false; }
    }

    private boolean isFirstPartySiteUri(Uri uri) {
        return uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && SITE_HOST.equalsIgnoreCase(uri.getHost())
                && uri.getPath() != null
                && uri.getPath().startsWith(SITE_PATH);
    }

    private boolean configureWidgetBridge(WebView target) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            return false;
        }
        WebViewCompat.addWebMessageListener(
                target,
                "DoriWidgetBridge",
                Collections.singleton("https://" + SITE_HOST),
                (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                    // Reject every iframe and every origin except the exact first-party HTTPS origin.
                    if (!isMainFrame || !isFirstPartySiteOrigin(sourceOrigin)
                            || !isFirstPartySiteUrl(view.getUrl())) return;
                    handleWidgetBridgeMessage(message.getData(), replyProxy);
                }
        );
        return true;
    }

    private boolean isFirstPartySiteOrigin(Uri uri) {
        if (uri == null || !"https".equalsIgnoreCase(uri.getScheme())
                || !SITE_HOST.equalsIgnoreCase(uri.getHost())) return false;
        int port = uri.getPort();
        return port == -1 || port == 443;
    }

    private void handleWidgetBridgeMessage(String rawMessage, JavaScriptReplyProxy replyProxy) {
        if (widgetAuthBridge == null || rawMessage == null || rawMessage.length() > 40000) return;
        try {
            JSONObject request = new JSONObject(rawMessage);
            String type = request.optString("type", "");
            switch (type) {
                case "getSession": {
                    String session = widgetAuthBridge.getSession();
                    JSONObject response = new JSONObject();
                    response.put("type", "session");
                    response.put("session", session == null || session.isEmpty()
                            ? JSONObject.NULL : new JSONObject(session));
                    replyProxy.postMessage(response.toString());
                    break;
                }
                case "updateSession": {
                    String session = request.optString("session", "");
                    widgetAuthBridge.updateSession(session);
                    break;
                }
                case "clearSession":
                    widgetAuthBridge.clearSession();
                    break;
                case "setCalendarRoom":
                    widgetAuthBridge.setCalendarRoom(
                            request.optString("roomId", ""),
                            request.optString("roomName", "로키 캘린더")
                    );
                    break;
                default:
                    // Unknown bridge messages are ignored.
                    break;
            }
        } catch (Exception ignored) {
            // Malformed or unexpected page messages are never persisted.
        }
    }

    private void syncWidgetSessionFromPage() {
        if (!widgetBridgeAvailable || webView == null || !isFirstPartySiteUrl(webView.getUrl())) return;
        String script = "(function(){try{"
                + "var b=window.DoriWidgetBridge;if(!b||typeof b.postMessage!=='function')return;"
                + "var k='sb-scttowfhygcpdirrekqm-auth-token';"
                + "if(!window.__doriWidgetAuthHooked){"
                + "window.__doriWidgetAuthHooked=true;"
                + "b.onmessage=function(event){try{"
                + "var packet=JSON.parse(event.data);if(packet.type!=='session')return;"
                + "var nativeSession=packet.session;var local=localStorage.getItem(k);"
                + "var web=local?JSON.parse(local):null;"
                + "if(nativeSession&&nativeSession.access_token&&(!web||Number(nativeSession.expires_at||0)>Number(web.expires_at||0)+10)){"
                + "localStorage.setItem(k,JSON.stringify(nativeSession));location.reload();return;}"
                + "if(local){b.postMessage(JSON.stringify({type:'updateSession',session:local}));}"
                + "else{b.postMessage(JSON.stringify({type:'clearSession'}));}"
                + "}catch(e){}};"
                + "if(window.doriSupabase&&window.doriSupabase.auth){"
                + "window.doriSupabase.auth.onAuthStateChange(function(event,session){"
                + "if(event==='SIGNED_OUT'||!session){b.postMessage(JSON.stringify({type:'clearSession'}));}"
                + "else{b.postMessage(JSON.stringify({type:'updateSession',session:JSON.stringify(session)}));}"
                + "});}"
                + "}"
                + "b.postMessage(JSON.stringify({type:'getSession'}));"
                + "}catch(e){}})();";
        webView.evaluateJavascript(script, null);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (handleWidgetSetupIntent(intent, false)) return;
        Uri target = intent == null ? null : intent.getData();
        if (webView != null && isFirstPartySiteUri(target)) {
            webView.loadUrl(target.toString());
        }
    }

    private boolean handleWidgetSetupIntent(Intent intent, boolean freshLaunch) {
        if (intent != null && WidgetPinCoordinator.ACTION_CALENDAR_PINNED.equals(intent.getAction())) {
            widgetSyncHandler.postDelayed(
                    () -> WidgetPinCoordinator.requestNewsIfMissing(this),
                    700L
            );
            return true;
        }
        if (intent != null && WidgetPinCoordinator.ACTION_WIDGETS_PINNED.equals(intent.getAction())) {
            Toast.makeText(this, "로키 캘린더와 돌이신문 위젯 추가가 끝났어요.", Toast.LENGTH_LONG).show();
            return true;
        }
        if (isWidgetInstallRequest(intent)) {
            scheduleWidgetPinFlow(true);
            return true;
        }
        if (freshLaunch) scheduleWidgetPinFlow(false);
        return false;
    }

    private boolean isWidgetInstallRequest(Intent intent) {
        if (intent == null || intent.getData() == null) return false;
        Uri uri = intent.getData();
        return "doldolsite".equalsIgnoreCase(uri.getScheme())
                && "install-widgets".equalsIgnoreCase(uri.getHost());
    }

    private void scheduleWidgetPinFlow(boolean explicitRequest) {
        SharedPreferences preferences = getSharedPreferences("doldol_widget_setup", MODE_PRIVATE);
        String key = "initial_widget_pin_prompt_requested";
        if (!explicitRequest && preferences.getBoolean(key, false)) return;
        if (!explicitRequest) preferences.edit().putBoolean(key, true).apply();

        // Keep the activity in the foreground long enough for the launcher request.
        widgetSyncHandler.postDelayed(() -> {
            if (!isFinishing()) WidgetPinCoordinator.requestMissingWidgets(this);
        }, 1200L);
    }

    private void configureSystemBars() {
        Window window = getWindow();
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        window.getDecorView().setSystemUiVisibility(0);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
    }

    private boolean routeUrl(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if ("https".equals(scheme) && SITE_HOST.equalsIgnoreCase(uri.getHost())
                && (uri.getPath() == null || uri.getPath().startsWith(SITE_PATH))) {
            return false;
        }

        if ("http".equals(scheme) || "https".equals(scheme)
                || "tel".equals(scheme) || "mailto".equals(scheme)) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException ignored) {
                // Unsupported external URL.
            }
            return true;
        }
        return true;
    }

    private void showOfflinePage() {
        String html = "<!doctype html><html lang='ko'><meta charset='utf-8'>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<body style='margin:0;min-height:100vh;display:grid;place-items:center;"
                + "background:#000033;color:#eef3ff;font-family:sans-serif;text-align:center'>"
                + "<main style='padding:28px'><h2>연결을 확인해 주세요</h2>"
                + "<p style='color:#aebbd0;line-height:1.8'>돌이사이트 서버에 연결할 수 없어요.<br>"
                + "인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p>"
                + "<button onclick='location.href=\"" + HOME_URL + "\"' "
                + "style='padding:13px 22px;border-radius:12px;border:1px solid #bda76c;"
                + "background:#17233c;color:#f1dfac'>다시 연결하기</button></main></body></html>";
        webView.loadDataWithBaseURL(HOME_URL, html, "text/html", "UTF-8", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && uploadCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            uploadCallback.onReceiveValue(results);
            uploadCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        widgetSyncHandler.removeCallbacks(widgetSyncRunnable);
        if (uploadCallback != null) {
            uploadCallback.onReceiveValue(null);
            uploadCallback = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
