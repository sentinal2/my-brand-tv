package com.mybrandtv.launcher;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * My-Brand-TV home screen. The whole UI is the same web page the PC server shows (assets/www/tv),
 * running in a WebView. A small bridge (window.MBTV) lists the TV's apps and launches them.
 * The page itself never gets to start arbitrary intents: only apps that are installed and launchable.
 */
public class MainActivity extends Activity {
    private WebView web;
    private final Map<String, String> iconCache = new HashMap<>();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !req.getUrl().toString().startsWith("file:///android_asset/");   // stay on our own page
            }
        });
        web.addJavascriptInterface(new Bridge(), "MBTV");
        web.loadUrl("file:///android_asset/www/tv/index.html");
        setContentView(web);
        web.requestFocus(View.FOCUS_DOWN);
        hideBars();
    }

    private void hideBars() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    private void send(String cmd) {
        web.evaluateJavascript("window.mbtvCommand && window.mbtvCommand('" + cmd + "')", null);
    }

    @Override
    public void onBackPressed() {
        send("back");   // a home screen never closes itself
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && intent.hasCategory(Intent.CATEGORY_HOME)) send("home");
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideBars();
        if (web != null) web.evaluateJavascript("window.mbtvResume && window.mbtvResume()", null);
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    // ------------------------------------------------------------------ bridge

    private class Bridge {
        /** Launchable apps as JSON: [{pkg, label, banner}] (banner is a small PNG data URL). */
        @JavascriptInterface
        public String apps() {
            PackageManager pm = getPackageManager();
            JSONArray out = new JSONArray();
            Map<String, Boolean> seen = new HashMap<>();
            try {
                Intent tv = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER);
                Intent phone = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
                for (Intent i : new Intent[]{tv, phone}) {
                    List<ResolveInfo> list = pm.queryIntentActivities(i, 0);
                    for (ResolveInfo r : list) {
                        String pkg = r.activityInfo.packageName;
                        if (seen.containsKey(pkg) || pkg.equals(getPackageName())) continue;
                        seen.put(pkg, true);
                        JSONObject o = new JSONObject();
                        o.put("pkg", pkg);
                        o.put("label", String.valueOf(r.loadLabel(pm)));
                        o.put("banner", art(pm, r, pkg));
                        out.put(o);
                    }
                }
            } catch (Exception ignored) {
            }
            return out.toString();
        }

        @JavascriptInterface
        public boolean launch(String pkg) {
            if (pkg == null) return false;
            PackageManager pm = getPackageManager();
            Intent i = pm.getLeanbackLaunchIntentForPackage(pkg);
            if (i == null) i = pm.getLaunchIntentForPackage(pkg);
            if (i == null) return false;
            final Intent go = i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            runOnUiThread(new Runnable() {
                public void run() {
                    try { startActivity(go); } catch (Exception ignored) { }
                }
            });
            return true;
        }

        /** Opens the TV's own settings (Wi-Fi, picture, sound, apps). False if this TV has no settings screen apps can open. */
        @JavascriptInterface
        public boolean openSettings() {
            PackageManager pm = getPackageManager();
            Intent i = new Intent(Settings.ACTION_SETTINGS);
            if (pm.resolveActivity(i, 0) == null) i = pm.getLeanbackLaunchIntentForPackage("com.android.tv.settings");
            if (i == null) return false;
            final Intent go = i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            runOnUiThread(new Runnable() {
                public void run() {
                    try { startActivity(go); } catch (Exception ignored) { }
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean openInputs() {
            final Intent i = new Intent("com.android.tv.action.VIEW_INPUTS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (getPackageManager().resolveActivity(i, 0) == null) return false;
            runOnUiThread(new Runnable() {
                public void run() {
                    try { startActivity(i); } catch (ActivityNotFoundException ignored) { }
                }
            });
            return true;
        }
    }

    private String art(PackageManager pm, ResolveInfo r, String pkg) {
        String hit = iconCache.get(pkg);
        if (hit != null) return hit;
        Drawable d = null;
        try { d = r.activityInfo.loadBanner(pm); } catch (Exception ignored) { }
        try { if (d == null) d = pm.getApplicationBanner(pkg); } catch (Exception ignored) { }
        boolean banner = d != null;
        if (d == null) d = r.loadIcon(pm);
        if (d == null) return "";
        int w = banner ? 320 : 144, h = banner ? 180 : 144;
        Bitmap b;
        if (d instanceof BitmapDrawable && ((BitmapDrawable) d).getBitmap() != null) {
            b = Bitmap.createScaledBitmap(((BitmapDrawable) d).getBitmap(), w, h, true);
        } else {
            b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(b);
            d.setBounds(0, 0, w, h);
            d.draw(c);
        }
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, bytes);
        String url = "data:image/png;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP);
        iconCache.put(pkg, url);
        return url;
    }
}
