package app.deskdex;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Full screen, without system bars, showing the dashboard from the assets. */
public class MainActivity extends Activity {
    private WebView web;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // The orientation is kept by the app, so it survives reboots whatever the system rotation setting.
        prefs = getSharedPreferences("deskdex", MODE_PRIVATE);
        applyOrientation(prefs.getString("orientation", "auto"));
        // Always-on dashboard: the screen never turns off while the app is in front.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // The page can be inspected from Chrome on the computer (chrome://inspect) to see where the time goes.
        WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.addJavascriptInterface(new Bridge(), "DeskDexAndroid");
        web.setBackgroundColor(Color.parseColor("#0b0d12"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // file:///android_asset is always readable; any other file access stays off (the default).
        // Ignore the system text size: the layout scales itself to the screen (see index.html).
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient());
        // Without a WebChromeClient the WebView cancels confirm() dialogs without showing them.
        web.setWebChromeClient(new Chrome());
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        // restoreState gives null when there is nothing to restore: then load the page, or the screen stays blank.
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl("file:///android_asset/index.html");
    }

    private void applyOrientation(String o) {
        setRequestedOrientation("landscape".equals(o) ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
            : "portrait".equals(o) ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            : ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            // Android 7-10: "old style" immersive mode.
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** confirm() as a plain dialog (no "The page at file:// says"), and page errors in logcat. */
    private class Chrome extends WebChromeClient {
        @Override
        public boolean onJsConfirm(WebView view, String url, String message, final JsResult result) {
            new AlertDialog.Builder(MainActivity.this)
                .setMessage(message)
                .setPositiveButton(android.R.string.ok, (d, w) -> result.confirm())
                .setNegativeButton(android.R.string.cancel, (d, w) -> result.cancel())
                .setOnCancelListener(d -> result.cancel())
                .show();
            return true;
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            Log.i("DeskDex", m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
            return true;
        }
    }

    /** Called by the page. */
    private class Bridge {
        /** Minimum brightness at night, the system brightness by day. */
        @JavascriptInterface
        public void setNight(final boolean night) {
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.screenBrightness = night ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                getWindow().setAttributes(lp);
            });
        }

        /** Screen orientation: "auto" (follows the system), "landscape" or "portrait". */
        @JavascriptInterface
        public String getOrientation() {
            return prefs.getString("orientation", "auto");
        }

        @JavascriptInterface
        public void setOrientation(String o) {
            if (!"landscape".equals(o) && !"portrait".equals(o)) o = "auto";
            final String v = o;
            prefs.edit().putString("orientation", v).apply();
            runOnUiThread(() -> applyOrientation(v));
        }
    }

    @Override
    public void onBackPressed() {
        // Kiosk: the Back key only closes what is open in the page (see deskdexBack in app.js).
        web.evaluateJavascript("window.deskdexBack && window.deskdexBack()", null);
    }
}
