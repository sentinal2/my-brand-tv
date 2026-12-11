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
import android.media.tv.TvContract;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.io.IOException;
import java.io.InputStream;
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
    private RemoteServer remote;
    private volatile boolean shown;   // between onResume and onPause
    private final Map<String, String> iconCache = new HashMap<>();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        readLang(getIntent());
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);          // the page is served from APP_ORIGIN below, never from file://
        s.setMediaPlaybackRequiresUserGesture(false);
        // The page lays out one fixed 1920x1080 stage and scales it to the screen itself. Don't let the WebView
        // pick its own zoom (wide viewport / overview mode) or enlarge text with the TV's font-size setting:
        // on 1080p TVs at 2x density that showed only the top-left quarter of the home screen.
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !req.getUrl().toString().startsWith(APP_ORIGIN);   // stay on our own page
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return asset(req.getUrl());
            }
        });
        // the phone remote is served by the TV itself; requests it can't answer alone go to the page
        remote = new RemoteServer(this, new RemoteServer.Page() {
            public void runJs(final String js) {
                runOnUiThread(new Runnable() {
                    public void run() { if (web != null) web.evaluateJavascript(js, null); }
                });
            }
            public void toFront() {
                if (shown) return;
                // not a HOME intent: that would send "home" and undo an "open:studio" that follows it
                final Intent i = new Intent(MainActivity.this, MainActivity.class)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
                runOnUiThread(new Runnable() {
                    public void run() {
                        try { startActivity(i); } catch (Exception ignored) { }
                    }
                });
            }
        });
        remote.start();
        web.addJavascriptInterface(new Bridge(), "MBTV");
        web.loadUrl(APP_ORIGIN + "www/tv/index.html");
        setContentView(web);
        web.requestFocus(View.FOCUS_DOWN);
        hideBars();
    }

    /*
     * The web UI is served from a private https address that only exists inside this app (the address
     * Android's own WebViewAssetLoader uses). Pages from file:// count as having no origin, so the browser
     * engine refuses CSS masks there, and the single-colour app logos (Netflix, YouTube, ...) came out invisible.
     */
    static final String APP_HOST = "appassets.androidplatform.net";
    static final String APP_ORIGIN = "https://" + APP_HOST + "/";
    private static final Pattern PHOTO = Pattern.compile("^www/photos/([0-9a-f]{16})(-t)?\\.jpg$");

    private WebResourceResponse asset(Uri u) {
        if (!"https".equals(u.getScheme()) || !APP_HOST.equals(u.getHost())) return null;   // anything else: the network
        String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", "");
        Matcher pm = PHOTO.matcher(path);
        if (pm.matches()) {                       // a photo sent from the phone (kept by the remote server)
            try {
                return new WebResourceResponse("image/jpeg", null, new FileInputStream(remote.photoFile(pm.group(1), pm.group(2) != null)));
            } catch (IOException e) {
                return notFound();
            }
        }
        int dot = path.lastIndexOf('.');
        String mime = dot < 0 ? null : RemoteServer.MIME.get(path.substring(dot + 1).toLowerCase());
        if (!path.startsWith("www/") || path.contains("..") || mime == null) return notFound();
        try {
            InputStream in = getAssets().open(path);
            boolean text = mime.startsWith("text/") || mime.equals("image/svg+xml") || mime.equals("application/json");
            return new WebResourceResponse(mime, text ? "utf-8" : null, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(),
                new ByteArrayInputStream(new byte[0]));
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
        readLang(intent);
        if (intent != null && intent.hasCategory(Intent.CATEGORY_HOME)) send("home");
    }

    @Override
    protected void onResume() {
        super.onResume();
        shown = true;
        hideBars();
        if (web != null) web.evaluateJavascript("window.mbtvResume && window.mbtvResume()", null);
    }

    @Override
    protected void onPause() {
        shown = false;
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (remote != null) remote.stop();
        if (web != null) web.destroy();
        super.onDestroy();
    }

    // ------------------------------------------------------------------ bridge

    // The installer opens the app with a language (am start ... --es lang he). The page picks it up once
    // through takeLang() and keeps it as its own setting.
    private volatile String pendingLang = null;

    private void readLang(Intent intent) {
        String l = intent == null ? null : intent.getStringExtra("lang");
        // only the shape of a language code here; the page checks it against its own list (tv/lang/languages.js)
        if (l != null && l.matches("[a-z]{2,3}")) pendingLang = l;
    }

    private class Bridge {
        @JavascriptInterface
        public String takeLang() { String l = pendingLang; pendingLang = null; return l == null ? "" : l; }

        /** The TV's HDMI and other external inputs as JSON: [{id, label, hdmi}]. Empty when the TV doesn't list them. */
        @JavascriptInterface
        public String inputs() {
            JSONArray out = new JSONArray();
            try {
                TvInputManager tim = (TvInputManager) getSystemService(TV_INPUT_SERVICE);
                if (tim == null) return "[]";
                for (TvInputInfo i : tim.getTvInputList()) {
                    if (!i.isPassthroughInput() || i.getParentId() != null) continue;      // tuners and HDMI-CEC sub-devices
                    if (Build.VERSION.SDK_INT >= 24 && i.isHidden(MainActivity.this)) continue;  // inputs the owner hid
                    CharSequence label = Build.VERSION.SDK_INT >= 24 ? i.loadCustomLabel(MainActivity.this) : null;
                    if (label == null || label.length() == 0) label = i.loadLabel(MainActivity.this);
                    out.put(new JSONObject().put("id", i.getId()).put("label", String.valueOf(label))
                            .put("hdmi", i.getType() == TvInputInfo.TYPE_HDMI));
                }
            } catch (Exception ignored) {
            }
            return out.toString();
        }

        /** Switches the TV to one input from inputs(). False if no app on this TV can show it. */
        @JavascriptInterface
        public boolean openInput(String id) {
            if (id == null) return false;
            final Intent i = new Intent(Intent.ACTION_VIEW, TvContract.buildChannelUriForPassthroughInput(id))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (getPackageManager().resolveActivity(i, 0) == null) return false;
            runOnUiThread(new Runnable() {
                public void run() {
                    try { startActivity(i); } catch (Exception ignored) { }
                }
            });
            return true;
        }

        /** Where a phone opens the remote (http://<TV address>:<port>/remote/), or "" without a network. */
        @JavascriptInterface
        public String remoteUrl() { return remote == null ? "" : remote.url(); }

        /** The page's settings and home-screen apps, for phones: {prefs, tv_apps}. */
        @JavascriptInterface
        public void publish(String json) { if (remote != null) remote.publish(json); }

        /** The page's answer to a request the remote server handed it. */
        @JavascriptInterface
        public void reply(int id, String json) { if (remote != null) remote.reply(id, json); }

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

        /** Opens the TV's Wi-Fi settings, or its main settings if it has no Wi-Fi screen apps can open. */
        @JavascriptInterface
        public boolean openWifi() {
            final Intent i = new Intent(Settings.ACTION_WIFI_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (getPackageManager().resolveActivity(i, 0) == null) return openSettings();
            runOnUiThread(new Runnable() {
                public void run() {
                    try { startActivity(i); } catch (Exception ignored) { }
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
